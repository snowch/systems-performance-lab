#!/usr/bin/env python3
"""Bounded Linux performance probes. Local files and localhost only; no root."""
import argparse
import datetime
import hashlib
import json
import os
import pathlib
import platform
import random
import queue
import resource
import shutil
import socket
import subprocess
import sys
sys.dont_write_bytecode = True
import tempfile
import threading
import time
import uuid
from capture import (BASE, FLAGS, command, tool_version, probe, cpu_model,
                     read_board, memory_available, trace_access, observed_clock_step_ns)

C_PROBES = ("checksum", "clock", "cpu", "memory", "syscall", "threads", "lock", "sharing", "scale", "copy")
PY_PROBES = ("storage", "metadata", "durability", "network", "survey", "pipeline", "pipeline-workers")
DEFAULTS = dict(checksum=32, clock=64, cpu=64, memory=64, syscall=256, threads=64,
                lock=64, sharing=64, scale=4, copy=64, storage=16, metadata=16,
                durability=4, network=64, survey=1, pipeline=2, **{"pipeline-workers":2})
MAXIMUM = {**dict.fromkeys(C_PROBES, 256), **dict.fromkeys(PY_PROBES, 256), "scale":8,
           "metadata":32, "durability":32, "survey":1, "pipeline":8, "pipeline-workers":8}
INPUT_UNITS = dict(checksum="records", clock="operations", cpu="records", memory="pages",
                   syscall="calls", threads="records per thread", lock="increments per thread",
                   sharing="512 increments per thread per unit", scale="workers", copy="records",
                   storage="4096-byte blocks", metadata="128-byte records", durability="records per sync",
                   network="bytes per message", survey="snapshot", pipeline="output service ms", **{"pipeline-workers":"workers"})
SEED=173
def read_int(path):
    try:
        value=pathlib.Path(path).read_text().strip()
        return int(value) if value != "max" else None
    except (OSError, ValueError):
        return None

def proc_io(key):
    try:
        for line in pathlib.Path("/proc/self/io").read_text().splitlines():
            if line.startswith(key+":"): return int(line.split(":")[1])
    except (OSError, ValueError): pass
    return None

def delta(before,after):
    return after-before if before is not None and after is not None and after>=before else None

def write_all(fd,data):
    view=memoryview(data)
    while view:
        n=os.write(fd,view)
        if n<=0: raise OSError("short write")
        view=view[n:]

def storage(n,directory):
    data=bytes((i%251 for i in range(4096)))*n
    name=directory/"data.bin"
    fd=os.open(name,os.O_CREAT|os.O_EXCL|os.O_RDWR,0o600)
    try:
        start=time.monotonic_ns()
        write_all(fd,data);write_return=time.monotonic_ns()
        os.fsync(fd);sync_return=time.monotonic_ns()
        before=proc_io("read_bytes")
        rstart=time.monotonic_ns()
        first=os.pread(fd,len(data),0)
        first_ns=time.monotonic_ns()-rstart
        mid=proc_io("read_bytes")
        rstart=time.monotonic_ns()
        second=os.pread(fd,len(data),0)
        second_ns=time.monotonic_ns()-rstart
        after=proc_io("read_bytes")
        indices=list(range(n));random.Random(SEED).shuffle(indices)
        rstart=time.monotonic_ns()
        blocks=[(i,os.pread(fd,4096,i*4096)) for i in indices]
        shuffled_ns=time.monotonic_ns()-rstart
        if first!=data or second!=data or b"".join(v for _,v in sorted(blocks))!=data: raise ValueError("file contents differ")
        return dict(blocks=n,useful_bytes=len(data),write_return_ns=write_return-start,
                    sync_return_ns=sync_return-start,sync_interval_ns=sync_return-write_return,
                    first_read_ns=first_ns,repeat_read_ns=second_ns,shuffled_read_ns=shuffled_ns,
                    first_process_read_bytes=delta(before,mid),repeat_process_read_bytes=delta(mid,after),
                    checksum=sum(data))
    finally: os.close(fd);name.unlink(missing_ok=True)

def metadata(n,directory):
    data=[bytes([i%251])*128 for i in range(n)]
    start=time.monotonic_ns()
    for i,d in enumerate(data):
        with (directory/f"item-{i}").open("xb") as f: f.write(d)
    small_ns=time.monotonic_ns()-start
    start=time.monotonic_ns()
    with (directory/"packed").open("xb") as f:
        for d in data: f.write(d)
    packed_ns=time.monotonic_ns()-start
    individual=b"".join((directory/f"item-{i}").read_bytes() for i in range(n))
    packed=(directory/"packed").read_bytes()
    if individual!=packed or packed!=b"".join(data):raise ValueError("metadata outputs differ")
    return dict(records=n,useful_bytes=len(packed),individual_files=n,packed_files=1,
                individual_write_ns=small_ns,packed_write_ns=packed_ns,checksum=sum(packed))

def durability(n,directory):
    data=[bytes([i])*128 for i in range(32)]
    def run(group,name):
        start=time.monotonic_ns();syncs=0
        with (directory/name).open("xb",buffering=0) as f:
            for i,d in enumerate(data):
                write_all(f.fileno(),d)
                if (i+1)%group==0 or i==31: os.fsync(f.fileno());syncs+=1
        elapsed=time.monotonic_ns()-start
        if (directory/name).read_bytes()!=b"".join(data):raise ValueError("sync outputs differ")
        return elapsed,syncs
    a,sa=run(1,"each");b,sb=run(n,"group")
    return dict(records=32,useful_bytes=4096,each_syncs=sa,group_syncs=sb,each_elapsed_ns=a,group_elapsed_ns=b,group_size=n)

def recv_exact(conn,n):
    result=bytearray()
    while len(result)<n:
        block=conn.recv(n-len(result))
        if not block:raise OSError("early EOF")
        result.extend(block)
    return bytes(result)

def network(n,_directory):
    # Only ephemeral loopback, one connection, 16 messages, finite timeouts.
    messages=16;data=bytes(i%251 for i in range(n));errors=[]
    with socket.socket(socket.AF_INET,socket.SOCK_STREAM) as server:
        server.settimeout(2);server.bind(("127.0.0.1",0));server.listen(1)
        address=server.getsockname()
        def echo():
            try:
                conn,_=server.accept()
                with conn:
                    conn.settimeout(2)
                    for _ in range(messages): conn.sendall(recv_exact(conn,n))
            except OSError as e:errors.append(type(e).__name__)
        thread=threading.Thread(target=echo,daemon=True);thread.start()
        with socket.socket(socket.AF_INET,socket.SOCK_STREAM) as client:
            client.settimeout(2);begin=time.monotonic_ns();client.connect(address)
            connect_ns=time.monotonic_ns()-begin
            cpu0=time.process_time_ns();begin=time.monotonic_ns();rtts=[]
            for _ in range(messages):
                start=time.monotonic_ns();client.sendall(data);returned=recv_exact(client,n)
                if returned!=data:raise ValueError("echo differs")
                rtts.append(time.monotonic_ns()-start)
            elapsed=time.monotonic_ns()-begin;cpu=time.process_time_ns()-cpu0
        thread.join(3)
        if thread.is_alive() or errors:raise OSError("echo thread failed")
    # Do not store address/port/hostname.
    return dict(messages=messages,payload_bytes_each=n,returned_bytes=n*messages,
                connect_ns=connect_ns,total_echo_ns=elapsed,process_cpu_ns=cpu,
                **{f"rtt_{i+1:02}_ns":v for i,v in enumerate(rtts)})

def pipeline_run(n,directory,worker_sweep=False):
    """24 scheduled records, bounded queues, finite owned threads, disposable sink.
    Wall service includes deliberate wait, not an assumption of CPU time.
    Ack is buffered file-write return, not durable acknowledgement."""
    count=24; workers=n if worker_sweep else 2
    output_ms=2 if worker_sweep else n
    worker_ms=2 if worker_sweep else 1
    spacing_ns=1_000_000
    ready=queue.Queue(maxsize=8);outgoing=queue.Queue(maxsize=count)
    records=[];checked=[];errors=[];epoch=time.monotonic_ns()
    def now():return time.monotonic_ns()-epoch
    def sleep_to(t):
        remaining=t-now()
        if remaining>0:time.sleep(remaining/1e9)
    def work():
        while True:
            r=ready.get()
            if r is None:return
            r["start"]=now()
            checksum=sum((r["id"]*17+j)%251 for j in range(128))
            sleep_to(r["start"]+worker_ms*1_000_000)
            r["finish"]=now();r["checksum"]=checksum
            outgoing.put(r,timeout=2)
    def writer():
        try:
            with (directory/"telemetry.bin").open("xb",buffering=0) as f:
                while True:
                    r=outgoing.get(timeout=2)
                    if r is None:return
                    r["output_start"]=now();sleep_to(r["output_start"]+output_ms*1_000_000)
                    value=f"{r['id']},{r['checksum']}\n".encode()
                    write_all(f.fileno(),value)
                    r["ack"]=now();r["outcome"]="success";checked.append((r["id"],r["checksum"]))
        except Exception as e:errors.append(type(e).__name__)
    threads=[threading.Thread(target=work,daemon=True) for _ in range(workers)]
    sink=threading.Thread(target=writer,daemon=True)
    for th in threads:th.start()
    sink.start()
    # Epoch is reset before any request is enqueued, so every event uses one domain.
    epoch=time.monotonic_ns()
    for i in range(count):
        scheduled=i*spacing_ns;sleep_to(scheduled)
        row=dict(id=i+1,scheduled=scheduled,arrival=now(),start=None,finish=None,output_start=None,ack=None,checksum=None,outcome="accepted")
        records.append(row)
        try:ready.put_nowait(row)
        except queue.Full:row["outcome"]="rejected";continue
    for _ in threads:ready.put(None,timeout=2)
    for th in threads:th.join(3)
    outgoing.put(None,timeout=2);sink.join(3)
    if errors or sink.is_alive() or any(th.is_alive() for th in threads):raise RuntimeError("pipeline worker failed")
    success=[r for r in records if r["outcome"]=="success"]
    if any(r["outcome"] not in ("success","rejected") for r in records):raise ValueError("unfinished request")
    expected={r["id"]:sum((r["id"]*17+j)%251 for j in range(128)) for r in success}
    if not success or dict(checked)!=expected or len(checked)!=len(success):raise ValueError("pipeline checksum/outcome mismatch")
    readback={int(a):int(b) for a,b in (line.split(",") for line in (directory/"telemetry.bin").read_text().splitlines())}
    if readback!=expected:raise ValueError("pipeline file readback mismatch")
    waits=[r["start"]-r["arrival"] for r in success]
    output_waits=[r["output_start"]-r["finish"] for r in success]
    latencies=[r["ack"]-r["arrival"] for r in success]
    metrics=dict(offered=count,successful=len(success),rejected=count-len(success),workers=workers,
                 scheduled_interval_ns=spacing_ns,worker_service_target_ns=worker_ms*1_000_000,
                 output_service_target_ns=output_ms*1_000_000,max_worker_wait_ns=max(waits),
                 max_output_wait_ns=max(output_waits),max_latency_ns=max(latencies),
                 sum_worker_wait_ns=sum(waits),sum_output_wait_ns=sum(output_waits),
                 completed_checksum=sum(expected.values()))
    return metrics,records

def pipeline(n,directory):return pipeline_run(n,directory)
def pipeline_workers(n,directory):return pipeline_run(n,directory,True)

def cgroup_root():
    try:
        for line in pathlib.Path("/proc/self/cgroup").read_text().splitlines():
            if line.startswith("0::"):
                root=pathlib.Path("/sys/fs/cgroup").resolve()
                path=(root/line[3:].lstrip("/")).resolve()
                if path.is_relative_to(root) and path.is_dir():return path
    except (OSError,ValueError):pass
    return pathlib.Path("/sys/fs/cgroup")

def key_int(path,key):
    try:
        for line in pathlib.Path(path).read_text().splitlines():
            fields=line.split()
            if fields and fields[0]==key:return int(fields[1])
    except (OSError,ValueError,IndexError):pass
    return None

def read_limit(path):
    try:
        text=pathlib.Path(path).read_text().strip()
        return (None,1) if text=="max" else (int(text),0)
    except (OSError,ValueError):return None,None

def cpu_quota(root):
    try:
        q,period=(root/"cpu.max").read_text().split()
        return (None if q=="max" else int(q)),int(period),int(q=="max")
    except (OSError,ValueError):return None,None,None

def pressure_total(path,scope="some"):
    try:
        for line in pathlib.Path(path).read_text().splitlines():
            if line.startswith(scope+" "):
                for field in line.split()[1:]:
                    if field.startswith("total="):return int(field[6:])
    except (OSError,ValueError):pass
    return None

def survey(_n,_directory):
    root=cgroup_root()
    rss=key_int("/proc/self/status","VmRSS:")
    usage=resource.getrusage(resource.RUSAGE_SELF)
    limit,unlimited=read_limit(root/"memory.max")
    quota,period,quota_unlimited=cpu_quota(root)
    return dict(host_available_memory_bytes=memory_available(),process_rss_bytes=rss*1024 if rss is not None else None,
                cgroup_memory_current_bytes=read_int(root/"memory.current"),cgroup_memory_max_bytes=limit,cgroup_memory_unlimited=unlimited,
                cgroup_cpu_quota_us=quota,cgroup_cpu_period_us=period,cgroup_cpu_unlimited=quota_unlimited,
                cgroup_memory_some_pressure_total_us=pressure_total(root/"memory.pressure"),host_memory_some_pressure_total_us=pressure_total("/proc/pressure/memory"),
                cgroup_cpu_usage_us=key_int(root/"cpu.stat","usage_usec"),cgroup_throttled_us=key_int(root/"cpu.stat","throttled_usec"),
                cgroup_throttle_count=key_int(root/"cpu.stat","nr_throttled"),cgroup_oom_events=key_int(root/"memory.events","oom"),
                process_minor_faults=usage.ru_minflt,process_major_faults=usage.ru_majflt,
                host_runnable_tasks=key_int("/proc/stat","procs_running"),logical_cpus=os.cpu_count())

def metric_units(key):
    if key.endswith("_ns"):return "ns"
    if key.endswith("_us"):return "µs"
    if key.endswith("_bytes"):return "bytes"
    if key.endswith("_khz"):return "kHz"
    if key.endswith("_millic"):return "millidegrees C"
    if key=="checksum" or key.endswith("_checksum"):return "dimensionless checksum"
    if key.endswith("_faults"):return "faults"
    return "count"

def optional_sensors():
    # Numeric only. Missing sensors remain null; no device paths/identifiers.
    frequency=read_int("/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq")
    temps=[]
    for path in pathlib.Path("/sys/class/thermal").glob("thermal_zone*/temp"):
        n=read_int(path)
        if n is not None:temps.append(n)
    return dict(cpu0_freq_khz=frequency,max_thermal_millic=max(temps) if temps else None)

def run_c(binary,kind,n):
    p=subprocess.run([binary,kind,str(n)],capture_output=True,text=True,check=True,timeout=4)
    row=json.loads(p.stdout)
    if not isinstance(row,dict) or not row:raise ValueError("invalid C probe result")
    return row

def capability(perf,binary,tmp):
    if not perf:return {k:{"status":"unavailable","exit_code":127} for k in ("event_counting","event_sampling","hardware_event_counting","hardware_event_sampling")}
    return {"event_counting":probe([perf,"stat","-e","task-clock","--",binary,"checksum","64"]),
            "event_sampling":probe([perf,"record","-e","cpu-clock","-F","99","-o",str(tmp/"sample.data"),"--",binary,"cpu","64"]),
            "hardware_event_counting":probe([perf,"stat","-e","cycles","--",binary,"checksum","64"]),
            "hardware_event_sampling":probe([perf,"record","-e","cycles","-F","99","-o",str(tmp/"pmu.data"),"--",binary,"cpu","64"])}

def perf_events(perf,binary,n):
    events=[dict(name=name,status="unavailable",value=None,unit="events") for name in ("cycles","instructions")]
    if not perf:return events
    rc,_,err=command([perf,"stat","-x,","-e","cycles,instructions","--",binary,"cpu",str(n)],timeout=6)
    if rc!=0:return events
    for line in err.splitlines():
        columns=line.split(",")
        if len(columns)<5:continue
        for event in events:
            if columns[2].strip().split(":")[0]!=event["name"]:continue
            try:
                value=float(columns[0]);percent=float(columns[4].strip("%"))
                if value<0 or not 0<percent<=100:continue
                event.update(status="multiplexed" if percent<100 else "available",value=value,running_fraction=percent/100)
            except ValueError:pass
    return events

def tool_evidence(perf,binary,tmp,n):
    # Only symbols for our owned binary. Remove temp path from raw output.
    result={}
    objdump=shutil.which("objdump")
    if objdump:
        rc,out,_=command([objdump,"-d","--disassemble=cpu_probe",binary])
        result["objdump_cpu_probe"]={"status":"available" if rc==0 and out else "unavailable",
                                     "text":out.replace(binary,"native_probes")[:20000] if rc==0 else ""}
    else:result["objdump_cpu_probe"]={"status":"unavailable","text":""}
    # Capture actual sampling success or unavailable; never fabricate a profile.
    if perf:
        sample=tmp/"cpu-profile.data"
        rc,_,_=command([perf,"record","-e","cpu-clock","-F","99","-o",str(sample),"--",binary,"cpu",str(n)],timeout=6)
        if rc==0:
            r,out,_=command([perf,"report","--stdio","--no-children","-i",str(sample)],timeout=6)
            result["perf_report"]={"status":"available" if r==0 and out else "unavailable","text":out.replace(str(tmp),"<temporary>")[:12000] if r==0 else ""}
        else:result["perf_report"]={"status":"unavailable","text":""}
    else:result["perf_report"]={"status":"unavailable","text":""}
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--probe",choices=[*C_PROBES,*PY_PROBES],required=True)
    p.add_argument("--input",type=int)
    p.add_argument("--repetitions",type=int,default=5,choices=range(1,11),metavar="1..10")
    p.add_argument("--output",required=True,type=pathlib.Path)
    p.add_argument("--cc",default="cc")
    a=p.parse_args();kind=a.probe;n=DEFAULTS[kind] if a.input is None else a.input
    if not 1<=n<=MAXIMUM[kind]:p.error(f"input for {kind} is 1..{MAXIMUM[kind]}")
    source=BASE/"native_probes.c"
    available=memory_available()
    if available is not None and available<64*1024*1024:p.error("at least 64 MiB reported available required")
    with tempfile.TemporaryDirectory(prefix="lab-probes-") as temp:
        tmp=pathlib.Path(temp);binary=str(tmp/"native_probes")
        if shutil.disk_usage(tmp).free<32*1024*1024:p.error("at least 32 MiB free required")
        subprocess.run([a.cc,*FLAGS,"-g","-fno-inline",str(source),"-o",binary],check=True,timeout=30)
        perf=shutil.which("perf")
        caps=capability(perf,binary,tmp)
        fn=globals().get(kind.replace("-","_"))
        runs=[]
        # Fresh process for C; fresh disposable directory/function for Python.
        for i in range(a.repetitions+1):
            with tempfile.TemporaryDirectory(dir=tmp) as sample_dir:
                metrics=run_c(binary,kind,n) if kind in C_PROBES else fn(n,pathlib.Path(sample_dir))
                if kind=="cpu":metrics.update(optional_sensors())
                extra={}
                if kind in ("pipeline","pipeline-workers"):metrics,request_events=metrics;extra["request_events"]=request_events
                if i>0:runs.append(dict(index=i,metrics=metrics,**extra))
        events=perf_events(perf,binary,n) if kind=="cpu" else []
        observations=tool_evidence(perf,binary,tmp,n) if kind=="cpu" else {}
        if kind=="survey":
            vmstat=shutil.which("vmstat")
            rc,out,_=command([vmstat,"1","2"],timeout=4) if vmstat else (127,"","")
            observations["vmstat"]={"status":"available" if rc==0 and out else "unavailable","text":out[:12000] if rc==0 else ""}
        capture=dict(schema_version=1,format="native-probe-v1",kind="local-native",run_id=str(uuid.uuid4()),
            workload="telemetry-native-probes-v1",probe=kind,source_revision="sha256:"+hashlib.sha256(source.read_bytes()).hexdigest(),
            collector_revision="sha256:"+hashlib.sha256(pathlib.Path(__file__).read_bytes()).hexdigest(),
            support_revision="sha256:"+hashlib.sha256((BASE/"capture.py").read_bytes()).hexdigest(),
            collected_at_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),input=dict(value=n,unit=INPUT_UNITS[kind]),
            seed=SEED if kind=="storage" else None,
            target=dict(board=read_board(),cpu=cpu_model(),architecture=platform.machine(),os=platform.system(),kernel=platform.release(),logical_cpus=os.cpu_count()),
            compiler=dict(version=tool_version(a.cc),flags=FLAGS+["-g","-fno-inline"]),
            clock=dict(name="CLOCK_MONOTONIC",resolution_ns=round(time.clock_getres(time.CLOCK_MONOTONIC)*1e9),min_observed_step_ns=observed_clock_step_ns(),
                       origin="each observation is a duration or relative timestamp; CPU clock and counter units named separately"),
            command=f"python3 native_probes.py --probe {kind} --input {n} --repetitions {a.repetitions} --output probe.json --cc {a.cc}",
            tools={"python":platform.python_version(),"perf":tool_version("perf"),"objdump":tool_version("objdump"),"vmstat":tool_version("vmstat"),"pidstat":tool_version("pidstat"),"sar":tool_version("sar"),"iostat":tool_version("iostat")},
            events=events,observations=observations,
            capabilities={**caps,"trace_read":trace_access(),"available_memory_bytes":available,"disk_free_bytes":shutil.disk_usage(tmp).free,
                          "monotonic_timer":"available","probe_execution":"available"},
            units={key:metric_units(key) for key in runs[0]["metrics"]},repetitions=a.repetitions,raw_samples=runs,errors=[],
            policy=dict(warmup="One discarded invocation; output/counter identities checked before emission.",
                        starting_state="Fresh C process or disposable Python sample directory. Ambient host load/cache uncontrolled.",
                        ordering="Fixed within-run variant ordering; consecutive independent repetitions, not interleaved A/B.",
                        normalisation="Use successful records/bytes/calls in the raw sample; missing metrics are null."),
            limitations=["Native observations on this target only; no reference-board inference.",
                         "Not all modeled mechanisms are instrumented by this probe. Read the lesson-specific scope.",
                         "Counter access/capability varies. Null means unavailable, not zero.",
                         "Timing comparisons are observational; verify starting state, ordering, outputs and compiler code before causal claims."])
        if kind=="storage":capture["limitations"].append("File was just written; reads may be warm. /proc/self/io read_bytes is process scope, not a device measurement.")
        if kind=="sharing":capture["limitations"].append("64-byte padding, actual counter spacing recorded; threads not pinned, line size and placement not verified.")
        if kind=="copy":capture["limitations"].append("Logical copy bytes are source-level work; optimizer may remove intermediate copies.")
        if kind in ("pipeline","pipeline-workers"):capture["limitations"].append("24 scheduled arrivals, queue capacity 8; worker and output service include deliberate sleeps, Python scheduling and buffered-file writes. Ack is not durable. Actual admission and scheduling may vary.")
        if kind=="survey":capture["limitations"].append("Read-only snapshots; not synchronized counter deltas. Unlimited limits have a separate 1/0/null flag. Pressure totals are cumulative, not interval rates.")
        a.output.write_text(json.dumps(capture,indent=2)+"\n")

if __name__=="__main__":main()

#!/usr/bin/env python3
"""Opt-in bounded Linux extensions for specialist tools.
No install, permission changes, raw devices, network targets or paid resources
are created by this script. Unavailable features are recorded explicitly.
"""
import argparse
import datetime
import hashlib
import json
import pathlib
import platform
import shlex
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
import os
sys.dont_write_bytecode=True
from capture import BASE, FLAGS, tool_version, cpu_model, read_board, memory_available, trace_access

EXERCISES=("fio-pattern","fio-depth","fio-direct","fio-async","trace-sched","bpf-histogram","bpf-probe","numa","postgres-plan","host-survey")
def command(args,timeout=12):
    begin=time.monotonic_ns()
    try:
        result=subprocess.run(args,capture_output=True,text=True,timeout=timeout,env={**os.environ,"LC_ALL":"C"})
        return dict(status="available" if result.returncode==0 else "unavailable",exit_code=result.returncode if result.returncode>=0 else 128-result.returncode,
                    elapsed_ns=time.monotonic_ns()-begin,stdout=result.stdout[:60000],stderr=result.stderr[:12000])
    except (OSError,subprocess.TimeoutExpired) as e:
        return dict(status="unavailable",exit_code=127,elapsed_ns=time.monotonic_ns()-begin,stdout="",stderr=type(e).__name__)

def unavailable(label,reason):return dict(label=label,status="unavailable",exit_code=127,elapsed_ns=None,stdout="",stderr=reason)
def run(label,args,tmp,timeout=12):
    result=command(args,timeout)
    result["label"]=label
    result["stdout"]=result["stdout"].replace(str(tmp),"<temporary>")
    result["stderr"]=result["stderr"].replace(str(tmp),"<temporary>")
    return result

def file_hash(path):return hashlib.sha256(path.read_bytes()).hexdigest()

def fio_runs(exercise,tmp):
    fio=shutil.which("fio")
    version=tool_version("fio")
    if not fio or not version or not version.startswith("fio-"):return [unavailable(exercise,"Flexible I/O Tester unavailable (not the unrelated fio CLI).")]
    path=tmp/"lab-file"
    # Initialize a 4 MiB regular file, verify contents before and after reads.
    path.write_bytes(bytes(range(256))*16384);before=file_hash(path)
    base=[fio,"--name=owned-read","--filename="+str(path),"--size=4m","--bs=4k","--rw=read","--ioengine=psync","--iodepth=1","--direct=0","--readonly","--allow_file_create=0","--output-format=json","--eta=never","--randseed=173"]
    cases={
        "fio-pattern":[("sequential",[]),("random",["--rw=randread"])],
        "fio-depth":[("depth 1",["--ioengine=io_uring"]),("depth 4",["--ioengine=io_uring","--iodepth=4"]),("depth 8",["--ioengine=io_uring","--iodepth=8"])],
        "fio-direct":[("buffered",[]),("direct",["--direct=1"])],
        "fio-async":[("four synchronous jobs",["--numjobs=4","--size=1m","--offset_increment=1m"]),("one async job depth 4",["--ioengine=io_uring","--iodepth=4"])],
    }[exercise]
    runs=[]
    for label,flags in cases:
        # Resolve duplicate fio options explicitly rather than relying on flag order.
        keys={flag.split("=")[0] for flag in flags}
        args=[x for x in base if x.split("=")[0] not in keys]+flags
        r=run(label,args,tmp)
        if r["status"]=="available":
            try:
                jobs=json.loads(r["stdout"])["jobs"]
                useful=sum(j["read"]["io_bytes"] for j in jobs)
                if useful!=4*1024*1024 or any(j["error"] for j in jobs) or file_hash(path)!=before:raise ValueError("read bytes/error/content check")
                r["verified_read_bytes"]=useful
            except (ValueError,KeyError,TypeError):
                r["status"]="unavailable";r["stderr"]+="\nOutput equivalence/read-byte check failed or report truncated."
        runs.append(r)
    return runs

def compile_queue(tmp):
    binary=tmp/"native_queue"
    p=command(["cc",*FLAGS,"-g","-fno-inline",str(BASE/"native_queue.c"),"-o",str(binary)],30)
    if p["status"]!="available":return None
    return binary
def tracing(exercise,tmp):
    binary=compile_queue(tmp)
    if not binary:return [unavailable(exercise,"Native queue compilation failed.")]
    baseline=run("baseline verified queue",[str(binary),"2"],tmp)
    if baseline["status"]!="available":return [baseline]
    if exercise=="trace-sched":
        trace=shutil.which("trace-cmd")
        if not trace:return [baseline,unavailable("ftrace scheduler","trace-cmd unavailable")]
        data=tmp/"trace.dat"
        recorded=run("scoped scheduler record",[trace,"record","-F","-e","sched:sched_switch","-e","sched:sched_wakeup","-o",str(data),str(binary),"2"],tmp)
        return [baseline,recorded]+([run("scoped scheduler report",[trace,"report","-i",str(data)],tmp)] if recorded["status"]=="available" else [])
    bpf=shutil.which("bpftrace")
    if not bpf:return [baseline,unavailable(exercise,"bpftrace unavailable")]
    if exercise=="bpf-histogram":
        expression=("tracepoint:syscalls:sys_enter_clock_nanosleep /pid == cpid/ { @start[tid] = nsecs; } "
                    "tracepoint:syscalls:sys_exit_clock_nanosleep /pid == cpid && @start[tid]/ { @latency_ns = hist(nsecs-@start[tid]); @observations = count(); delete(@start[tid]); } "
                    "END { clear(@start); }")
        return [baseline,run("owned-task sleep histogram",[bpf,"-e",expression,"-c",shlex.join([str(binary),"2"])],tmp)]
    # Dynamic symbol is from our own executable, not a kernel implementation.
    expression=f"uprobe:{binary}:collect /pid == cpid/ {{ @worker_calls = count(); }}"
    return [baseline,run("owned collect symbol probe",[bpf,"-e",expression,"-c",shlex.join([str(binary),"2"])],tmp),
            run("tracepoint availability",[bpf,"-l","tracepoint:syscalls:sys_*clock_nanosleep"],tmp)]

def numa_runs(args,tmp):
    tool=shutil.which("numactl")
    if not tool:return [unavailable("NUMA","numactl unavailable")]
    topology=run("NUMA topology",[tool,"--hardware"],tmp)
    if args.cpu_node is None or args.remote_node is None:return [topology,unavailable("placement comparison","Specify two distinct verified node numbers with --cpu-node and --remote-node.")]
    if args.cpu_node==args.remote_node or args.cpu_node<0 or args.remote_node<0:return [topology,unavailable("placement","Need distinct nonnegative nodes.")]
    binary=tmp/"native_probes"
    build=command(["cc",*FLAGS,str(BASE/"native_probes.c"),"-o",str(binary)],30)
    if build["status"]!="available":return [topology,unavailable("placement","Compilation failed.")]
    return [topology,*[run(label,[tool,f"--cpunodebind={args.cpu_node}",f"--membind={node}",str(binary),"memory","64"],tmp) for label,node in [("requested local policy",args.cpu_node),("requested remote policy",args.remote_node)]]]

def postgres_runs(args,tmp):
    psql=shutil.which("psql")
    if not psql:return [unavailable("PostgreSQL","psql unavailable")]
    if not args.confirm_owned_database or not os.environ.get("PGDATABASE"):
        return [unavailable("PostgreSQL","Explicit --confirm-owned-database and PGDATABASE for an owned disposable database are required.")]
    sql="""BEGIN;
SET LOCAL statement_timeout='3s';
CREATE TEMP TABLE telemetry_lab(stream_id integer, payload integer) ON COMMIT DROP;
INSERT INTO telemetry_lab SELECT i%10,i FROM generate_series(1,1000) i;
ANALYZE telemetry_lab;
DO $$ BEGIN IF (SELECT count(*) FROM telemetry_lab WHERE stream_id=7) <> 100 THEN RAISE EXCEPTION 'wrong output'; END IF; END $$;
EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT count(*) FROM telemetry_lab WHERE stream_id=7;
CREATE INDEX ON telemetry_lab(stream_id);
ANALYZE telemetry_lab;
DO $$ BEGIN IF (SELECT count(*) FROM telemetry_lab WHERE stream_id=7) <> 100 THEN RAISE EXCEPTION 'wrong output'; END IF; END $$;
EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT count(*) FROM telemetry_lab WHERE stream_id=7;
ROLLBACK;"""
    # PGDATABASE and other connection settings are never copied into captures.
    return [run("temporary-table plans; checked result count", [psql,"-X","-v","ON_ERROR_STOP=1","-w","-c",sql],tmp)]

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--exercise",choices=EXERCISES,required=True);p.add_argument("--output",type=pathlib.Path,required=True)
    p.add_argument("--cpu-node",type=int);p.add_argument("--remote-node",type=int)
    p.add_argument("--confirm-owned-database",action="store_true")
    args=p.parse_args();e=args.exercise
    with tempfile.TemporaryDirectory(prefix="lab-extension-") as directory:
        tmp=pathlib.Path(directory)
        if shutil.disk_usage(tmp).free<32*1024*1024:p.error("need 32 MiB disposable space")
        if e.startswith("fio-"):runs=fio_runs(e,tmp)
        elif e.startswith(("trace-","bpf-")):runs=tracing(e,tmp)
        elif e=="numa":runs=numa_runs(args,tmp)
        elif e=="postgres-plan":runs=postgres_runs(args,tmp)
        else:
            runs=[]
            for tool,opts in [("vmstat",["1","2"]),("sar",["-u","1","2"]),("iostat",["-x","1","2"])]:
                binary=shutil.which(tool);runs.append(run(tool,[binary,*opts],tmp) if binary else unavailable(tool,tool+" unavailable"))
        cap=dict(schema_version=1,format="native-extension-v1",kind="local-native",run_id=str(uuid.uuid4()),exercise=e,
                source_revision="sha256:"+file_hash(pathlib.Path(__file__)),queue_source_revision="sha256:"+file_hash(BASE/"native_queue.c"),
                probe_source_revision="sha256:"+file_hash(BASE/"native_probes.c"),collected_at_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                target=dict(board=read_board(),cpu=cpu_model(),architecture=platform.machine(),os=platform.system(),kernel=platform.release()),
                input=dict(exercise=e,cpu_node=args.cpu_node if e=="numa" else None,remote_node=args.remote_node if e=="numa" else None),seed=173 if e.startswith("fio-") else None,
                compiler=dict(version=tool_version("cc"),flags=FLAGS),clock=dict(name="CLOCK_MONOTONIC",resolution_ns=round(time.clock_getres(time.CLOCK_MONOTONIC)*1e9)),
                units=dict(elapsed_ns="ns",stdout="tool-native text/JSON with tool units",stderr="diagnostic text"),
                command="python3 native_extensions.py --exercise "+e+" --output extension.json"+(f" --cpu-node {args.cpu_node} --remote-node {args.remote_node}" if e=="numa" and args.cpu_node is not None and args.remote_node is not None else "")+(" --confirm-owned-database" if e=="postgres-plan" and args.confirm_owned_database else ""),
                tools={k:tool_version(k) for k in ("fio","trace-cmd","bpftrace","numactl","psql","vmstat","sar","iostat")},
                capabilities=dict(trace_read=trace_access(),available_memory_bytes=memory_available(),disk_free_bytes=shutil.disk_usage(tmp).free,
                    event_counting="not-measured",event_sampling="not-measured"),
                repetitions=1,raw_samples=runs,errors=[r["label"]+": "+r["stderr"] for r in runs if r["status"]=="unavailable"],
                policy=dict(warmup="None; one exploratory bounded invocation per variant.",starting_state="Fresh disposable file/table/process; file reads after initialization may be warm.",ordering="Fixed exploratory ordering; no causal comparison established.",normalisation="Read tool units and verified useful work; unavailable is not zero."),
                limitations=["Mechanism-specific optional native extension, not physically validated on reference boards.",
                             "Tool availability/permissions can prevent execution; an unavailable result contains diagnostic text, not measured workload evidence.",
                             "Repeat and interleave controlled variants for causal conclusions; raw output is bounded and may be truncated.",
                             "Trace filters may omit waker events. Histogram counts sleeps, not request completions; reconcile denominator. NUMA policy request is not page-placement verification."])
        args.output.write_text(json.dumps(cap,indent=2)+"\n")
if __name__=="__main__":main()

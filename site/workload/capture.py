#!/usr/bin/env python3
"""Collect bounded, anonymised native queue runs. Python 3.9+, Linux, C compiler."""
import argparse
import datetime
import hashlib
import json
import os
import pathlib
import platform
import shutil
import subprocess
import tempfile
import time
import uuid

BASE = pathlib.Path(__file__).resolve().parent
FLAGS = ["-std=c11", "-O2", "-Wall", "-Wextra", "-Werror", "-pthread"]

def command(args, timeout=5):
    try:
        p = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
        return p.returncode, p.stdout, p.stderr
    except (OSError, subprocess.TimeoutExpired):
        return 127, "", "unavailable or timed out"

def tool_version(name):
    rc, out, err = command([name, "--version"])
    return (out or err).splitlines()[0][:200] if rc == 0 and (out or err) else None

def probe(args):
    rc, _, _ = command(args)
    return {"status": "available" if rc == 0 else "unavailable", "exit_code": rc if rc >= 0 else 128 - rc}

def observed_clock_step_ns():
    ticks = [time.monotonic_ns() for _ in range(256)]
    positive = [b-a for a,b in zip(ticks,ticks[1:]) if b>a]
    return min(positive) if positive else None

def cpu_model():
    for line in pathlib.Path("/proc/cpuinfo").read_text().splitlines():
        if line.startswith(("model name", "Hardware", "Processor")) and ":" in line:
            return line.split(":", 1)[1].strip()
    return platform.machine()

def memory_available():
    for line in pathlib.Path("/proc/meminfo").read_text().splitlines():
        if line.startswith("MemAvailable:"):
            return int(line.split()[1]) * 1024
    return None

def read_board():
    path = pathlib.Path("/proc/device-tree/model")
    return path.read_bytes().rstrip(b"\0").decode(errors="replace") if path.is_file() else "Unspecified Linux host"

def trace_access():
    for path in ("/sys/kernel/tracing/events/sched/sched_switch/format",
                 "/sys/kernel/debug/tracing/events/sched/sched_switch/format"):
        if os.access(path, os.R_OK):
            return "available"
    return "unavailable"

def parse_rows(out):
    rows = []
    for line in out.splitlines():
        ident, arrival, start, finish, ack, checksum = map(int, line.split(","))
        if not 0 <= arrival <= start <= finish <= ack or checksum != ident * 17 + 23:
            raise ValueError("Incorrect timestamp or checksum")
        rows.append(dict(id=ident, arrival=arrival, start=start, finish=finish, ack=ack, checksum=checksum))
    if [r["id"] for r in rows] != [1, 2, 3]:
        raise ValueError("Wrong record count")
    if any(b["start"] < a["finish"] for a, b in zip(rows, rows[1:])):
        raise ValueError("FIFO worker overlap")
    return rows

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--service-ms", type=int, default=2, choices=range(1, 101), metavar="1..100")
    parser.add_argument("--repetitions", type=int, default=5, choices=range(1, 21), metavar="1..20")
    parser.add_argument("--output", type=pathlib.Path, required=True)
    parser.add_argument("--cc", default="cc")
    a = parser.parse_args()
    source = BASE / "native_queue.c"
    with tempfile.TemporaryDirectory(prefix="lab-queue-") as temp:
        binary = str(pathlib.Path(temp) / "queue")
        subprocess.run([a.cc, *FLAGS, str(source), "-o", binary], check=True, timeout=30)
        perf = shutil.which("perf")
        count = probe([perf, "stat", "-e", "task-clock", "--", "true"]) if perf else {"status":"unavailable","exit_code":127}
        sample = probe([perf, "record", "-e", "cpu-clock", "-F", "99", "-o",
                        str(pathlib.Path(temp) / "perf.data"), "--", binary, "2"]) if perf else {"status":"unavailable","exit_code":127}
        pmu = probe([perf, "stat", "-e", "cycles", "--", "true"]) if perf else {"status":"unavailable","exit_code":127}
        pmu_sample = probe([perf, "record", "-e", "cycles", "-F", "99", "-o", str(pathlib.Path(temp) / "pmu.data"), "--", binary, "2"]) if perf else {"status":"unavailable","exit_code":127}
        # Verify output before timing and discard one warm-up process.
        for service in (1, 2, a.service_ms):
            parse_rows(subprocess.check_output([binary, str(service)], text=True, timeout=2))
        runs = [dict(index=i+1, rows=parse_rows(subprocess.check_output(
            [binary, str(a.service_ms)], text=True, timeout=2))) for i in range(a.repetitions)]
        capture = {
            "schema_version": 1, "kind": "local-native", "run_id": str(uuid.uuid4()),
            "workload": "telemetry-fifo-v1", "source_revision": "sha256:" + hashlib.sha256(source.read_bytes()).hexdigest(),
            "collector_revision": "sha256:" + hashlib.sha256(pathlib.Path(__file__).read_bytes()).hexdigest(),
            "collected_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "input": {"service_ms": a.service_ms, "scheduled_arrivals_ms": [0, 1, 2]}, "seed": None,
            "target": {"board": read_board(), "cpu": cpu_model(), "architecture": platform.machine(),
                       "os": platform.system(), "kernel": platform.release(), "logical_cpus": os.cpu_count()},
            "compiler": {"version": tool_version(a.cc), "flags": FLAGS},
            "clock": {"name":"CLOCK_MONOTONIC", "resolution_ns": round(time.clock_getres(time.CLOCK_MONOTONIC)*1e9),
                      "origin": "producer epoch; each repetition has its own epoch",
                      "min_observed_step_ns": observed_clock_step_ns()},
            "command": f"python3 capture.py --service-ms {a.service_ms} --repetitions {a.repetitions} --output queue.json --cc {a.cc}",
            "tools": {"python": platform.python_version(), "perf": tool_version("perf")},
            "events": [{"name":"task-clock", "status": "not-measured" if count["status"]=="available" else "unavailable", "value":None},
                       {"name":"cpu-clock samples", "status":"not-measured" if sample["status"]=="available" else "unavailable", "value":None}],
            "capabilities": {"event_counting":count, "event_sampling":sample, "hardware_event_counting":pmu, "hardware_event_sampling":pmu_sample, "trace_read":trace_access(),
                             "available_memory_bytes":memory_available(), "disk_free_bytes":shutil.disk_usage(temp).free,
                             "monotonic_timer":"available", "pthread":"available"},
            "units": {"timestamps":"ns", "service_input":"ms", "checksum":"dimensionless"},
            "repetitions": a.repetitions, "raw_samples": runs, "errors": [],
            "policy": {"warmup":"One discarded invocation at requested service plus output checks at 1 and 2 ms",
                       "starting_state":"Fresh process per run; ambient host load uncontrolled",
                       "ordering":"Single configuration, consecutive runs; not an A/B comparison",
                       "normalisation":"Per-request finish minus arrival; never interpret elapsed service as CPU time"},
            "limitations": ["Timer scheduling, lock acquisition and host contention affect actual times.",
                            "Worker includes deliberate sleep; acknowledgement is in-process only.",
                            "Software clock-event probes and hardware cycles probes are separate. No event count or sample is measured in the request runs.",
                            "Timer minimum observed step includes Python call overhead; nominal resolution is from clock_getres.",
                            "Captures contain no hostname or IP address. Pi 5 verification pending."]
        }
        a.output.write_text(json.dumps(capture, indent=2) + "\n")

if __name__ == "__main__":
    main()

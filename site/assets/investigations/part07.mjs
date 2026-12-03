import { lab, check, round, seq } from "./common.mjs";
export default [
  lab(
    52,
    "What does loopback remove from a message path?",
    "Model one round trip with 0.4 ms application work and 0.3 ms socket/protocol work on each endpoint; editable one-way physical-link delay. Loopback has zero physical-link delay in this simplified model; all other costs held constant.",
    ["Link one-way delay", 2, 0, 20, "logical ms"],
    ["Path", "Endpoint work (ms)", "Link round trip (ms)", "Total RTT (ms)"],
    (n) => [
      ["Loopback", 1.4, 0, 1.4],
      ["Two endpoints", 1.4, 2 * n, round(1.4 + 2 * n)],
    ],
    ["Predict two-endpoint RTT (ms)", 1, 3],
    "Loopback exercises protocol and software, not physical link transmission. Physical interfaces add different paths, queues, drivers and hardware; the model holds endpoints equal only to expose the distinction.",
    check(
      "A loopback probe reports very high throughput. What can you infer about Wi-Fi?",
      [
        "Nothing quantitative about the physical link; measure a controlled two-endpoint path separately.",
        "Correct; loopback omits the actual link.",
      ],
      ["Wi-Fi must match loopback throughput.", "The physical path is absent."],
      ["Loopback is always zero latency.", "Endpoint software still executes."],
    ),
    {
      kind: "network",
      note: "Bounded local TCP echo uses only 127.0.0.1; no traffic to external hosts.",
    },
  ),
  lab(
    53,
    "Can RTT reveal one-way latency?",
    "Model A→B transfer n ms, B processing 1 ms, B→A transfer 3 ms. One clock at A measures round trip. Endpoint clocks need not share an origin.",
    ["Outbound path", 7, 1, 30, "logical ms"],
    [
      "Observation",
      "Outbound (ms)",
      "Processing (ms)",
      "Return (ms)",
      "RTT (ms)",
    ],
    (n) => [["Model path", n, 1, 3, n + 4]],
    ["Predict RTT (ms)", 0, 4],
    "RTT is measurable on one monotonic clock. Dividing by two assumes symmetry and negligible processing; true one-way timing requires calibrated clocks and known uncertainty.",
    check(
      "RTT is 20 ms, server processing unknown. Can you conclude outbound delay is 10 ms?",
      [
        "No; asymmetric paths and processing can contribute; measure endpoints with synchronized clocks if one-way delay is needed.",
        "Correct; RTT alone is insufficient.",
      ],
      ["Yes, every network path is symmetric.", "Symmetry is not guaranteed."],
      [
        "Subtract arbitrary clock offsets.",
        "Unsynchronized clocks do not establish one-way intervals.",
      ],
    ),
    {
      kind: "network",
      note: "Measure send-to-echo on one monotonic clock; loopback is not a two-host measurement.",
    },
  ),
  lab(
    54,
    "What distinguishes payload throughput from link bytes?",
    "Model 1000 messages/s. Each message has editable useful payload and fixed 60 B protocol/framing overhead (illustrative, not real Ethernet/TCP framing). Assume one message per packet.",
    ["Payload", 256, 16, 1500, "bytes/message"],
    ["Metric", "Bytes/s", "Mbit/s"],
    (n) => [
      ["Application payload", 1000 * n, round((8000 * n) / 1e6)],
      ["Modeled transmitted", 1000 * (n + 60), round((8000 * (n + 60)) / 1e6)],
    ],
    ["Predict modeled transmitted bytes/s", 1, 1],
    "Application payload, transport and link byte counts differ. Report unit conventions and observation boundary. Packetization, retransmission and offload affect real byte counters; measure CPU per successful payload too.",
    check(
      "A NIC reports 100 MB/s, collector receives 75 MB/s useful data. Is that automatically packet loss?",
      [
        "No; overhead, framing, retransmissions and observation boundaries can differ.",
        "Correct; reconcile payload and device counters first.",
      ],
      [
        "Yes, exactly 25 MB/s was lost.",
        "The quantities need not share a denominator.",
      ],
      ["Compare Mbit/s directly to MB/s.", "Convert units first."],
    ),
    {
      kind: "network",
      note: "Check actual round-tripped application bytes and process wall/CPU time; this is not NIC capture.",
    },
  ),
  lab(
    55,
    "What can TCP progress counters tell you?",
    "Model an illustrative sender with congestion window initially 16 segments. At the loss event, this toy AIMD algorithm halves its window; each succeeding clean RTT adds one segment. Editable loss RTT among eight rounds. Count one retransmission there. This is not Linux TCP’s specific algorithm.",
    ["Loss RTT", 4, 1, 8, "rounds"],
    ["Round", "Window before (segments)", "Retransmissions", "Window after"],
    (n) => {
      let cw = 16;
      return seq(8).map((i) => {
        let before = cw,
          loss = i + 1 === n;
        cw = loss ? Math.floor(cw / 2) : cw + 1;
        return [i + 1, before, +loss, cw];
      });
    },
    ["Predict retransmissions in round 4", 3, 2],
    "TCP congestion-control state, RTT and retransmissions can help characterize progress. Algorithms differ and retransmission can arise from multiple causes; read actual TCP_INFO or ss output, not this toy window as a native recording.",
    check(
      "Retransmissions rise but RTT is stable. Which claim is safest?",
      [
        "Retransmissions increased in the observed socket; inspect loss, reordering and counter scope before attributing.",
        "Correct; one metric does not identify the cause.",
      ],
      [
        "Congestion is conclusively proven.",
        "Retransmission alone is not definitive.",
      ],
      [
        "Set congestion window arbitrarily in production.",
        "First establish the mechanism.",
      ],
    ),
  ),
  lab(
    56,
    "Where does a slow receiver push waiting upstream?",
    "Model sender produces 8 records per tick into a socket buffer holding 12. Receiver drains editable records per tick after acceptance. Overflow stays with the producer as backlog; no loss. Start empty.",
    ["Receiver drain", 3, 1, 10, "records/tick"],
    ["Tick", "Producer backlog", "Socket occupancy", "Delivered this tick"],
    (n) => {
      let q = 0,
        s = 0;
      return seq(6).map((i) => {
        q += 8;
        let move = Math.min(q, 12 - s);
        q -= move;
        s += move;
        let d = Math.min(s, n);
        s -= d;
        return [i + 1, q, s, d];
      });
    },
    ["Predict producer backlog after tick 6", 5, 1],
    "A receiver that cannot drain delivered data eventually fills socket buffers and blocks or delays producers. Inspect producer waits, socket queues and receiver progress together; buffer enlargement only postpones saturation.",
    check(
      "Sender blocks with low CPU and receiver read rate below send rate. Which test distinguishes backpressure from CPU contention?",
      [
        "Increase receiver drain rate at matched arrivals; inspect socket occupancy and sender blocked time.",
        "Correct; predict occupancy and blocked time fall.",
      ],
      ["Add producer threads immediately.", "That may worsen backlog."],
      ["Treat blocked time as CPU usage.", "Blocked work is not executing."],
    ),
    {
      kind: "network",
      note: "Use a bounded loopback exchange; receiver backpressure experiment is an extension, not claimed by archive.",
    },
  ),
  lab(
    57,
    "What does batching trade against packet rate?",
    "Model 60 equal records arrive 1 logical ms apart. Send one message per editable batch n, including final partial batch. Ignore header cost and network delay. First record of a full batch waits n−1 ms.",
    ["Records per message", 10, 1, 60, "records"],
    ["Batch", "Messages", "First-record batch wait (ms)", "Useful records"],
    (n) => [
      [1, 60, 0, 60],
      [n, Math.ceil(60 / n), n - 1, 60],
    ],
    ["Predict messages at chosen batch size", 1, 1],
    "Larger messages can reduce per-message overhead and packet rate but delay the first item. Actual segmentation, MTU, offload and interrupts complicate packet counts; inspect both application latency and link events.",
    check(
      "Batching reduces CPU per record but violates the p99 target. What decision follows?",
      [
        "Find a batch policy that meets latency/loss constraints and report throughput tradeoff.",
        "Correct; success includes service quality.",
      ],
      [
        "Use the largest possible batch regardless.",
        "That ignores first-item waiting.",
      ],
      [
        "Claim packet count equals write count.",
        "TCP segmentation breaks that assumption.",
      ],
    ),
    {
      kind: "network",
      note: "Native loopback echo records payload size and RTT at bounded inputs.",
    },
  ),
  lab(
    58,
    "Does connection count or setup rate explain the stall?",
    "Incident: new clients time out while established ones are healthy. Model 32 connections starting together, setup service handles editable connections per tick, no accept drops. Steady per-connection service after setup is fixed 1 logical ms.",
    ["Setup capacity", 8, 1, 32, "connections/tick"],
    [
      "Interval",
      "New setups completed",
      "Pending setup",
      "Steady per-request (ms)",
    ],
    (n) => {
      let pending = 32;
      return seq(4).map((i) => {
        let x = Math.min(pending, n);
        pending -= x;
        return [i + 1, x, pending, 1];
      });
    },
    ["Predict pending setup after fourth interval", 3, 2],
    "Setup, accept backlog and steady service are different paths. Measure connection establishment and first request separately from reused connections. A backlog model is not a claim about Linux listen queue semantics.",
    check(
      "Incident: existing connections meet target but new ones stall. Hypotheses: setup/backlog or worker saturation. Which observation separates?",
      [
        "Compare connection-establishment time, pending accepts and established-request service at the same load.",
        "Correct; setup-specific delay differs from all-worker delay.",
      ],
      ["Use only aggregate latency.", "Mixing paths hides the pattern."],
      [
        "Raise connection count and change worker count together.",
        "Confounded experiment.",
      ],
    ),
  ),
];

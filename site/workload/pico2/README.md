# Optional Pico 2 comparison — physical verification pending

This is a separate RP2350 firmware path, not Linux, WASM, or a Pi 5 capture.
No Pico 2 or SDK cross-toolchain was available to verify this firmware. The
core investigations are completable without it.

Use Raspberry Pi's official Pico SDK at tag **2.1.1**, commit
`bddd20f928ce76142793bef434d4f75f4af6e433`. The SDK is not redistributed.
See the [SDK source and BSD licence](https://github.com/raspberrypi/pico-sdk/tree/bddd20f928ce76142793bef434d4f75f4af6e433)
and [official Pico setup instructions](https://www.raspberrypi.com/documentation/microcontrollers/c_sdk.html).
Install the target toolchain according to those instructions on your own machine.

Save both [CMakeLists.txt](CMakeLists.txt) and [main.c](main.c) in a directory.
Then, with the SDK's submodules initialized:

```sh
export PICO_SDK_PATH=/path/to/pinned/pico-sdk
cmake -S . -B build -DPICO_BOARD=pico2 -DCMAKE_BUILD_TYPE=Release
cmake --build build
```

Only flash the generated UF2 to **your own Pico 2** using the official BOOTSEL
procedure. The firmware uses USB serial, waits 2.5 seconds after startup,
prints one JSON line containing five bounded repetitions, then idles. Open the
serial monitor and reset if you missed the line. Save the raw line with the
build revision and command; do not publish a capture before reviewing it.

Compare elapsed `us` (microseconds), not Linux perf cycles or logical model ms.
For timers (Ch. 9), inspect minimum positive bracket increments; null is
unavailable. For memory placement (Ch. 25), inspect the linker map: the
const flash candidate and SRAM candidate are timed over matching 16,000
volatile reads and must have equal checksums. XIP caching and actual
linker placement matter. For interrupt timing (Ch. 41), the 5,000 us alarm
measures request-to-callback elapsed including scheduling overhead, not
direct interrupt-entry latency. Null denotes failed/timed-out alarm.

The format is `pico2-firmware-v1`; its counters and metadata are deliberately
separate from Linux capture formats. Retain the raw JSON; no hardware sample
is bundled or implied by browser CI.

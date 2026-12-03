// Terminating the worker stops computation; a new run always starts fresh.
export function createRunner({
  onSuccess,
  onError,
  onStatus,
  timeout = 3000,
  makeWorker = () =>
    new Worker(new URL("./worker.mjs", import.meta.url), { type: "module" }),
}) {
  let worker = null,
    timer = null;
  const stop = () => {
    if (worker) worker.terminate();
    worker = null;
    clearTimeout(timer);
  };
  return {
    run(service) {
      stop();
      onStatus("Running…");
      try {
        const active = (worker = makeWorker());
        active.onmessage = ({ data }) => {
          if (worker !== active) return;
          stop();
          if (data.error) onError(data.error);
          else onSuccess(data.rows);
        };
        active.onerror = () => {
          if (worker === active) {
            stop();
            onError("Worker failed. Run again to recover.");
          }
        };
        timer = setTimeout(() => {
          stop();
          onError("Run timed out. Run again to recover.");
        }, timeout);
        active.postMessage({ service });
      } catch (error) {
        stop();
        onError(error.message);
      }
    },
    cancel() {
      stop();
      onStatus("Cancelled. Run again when ready.");
    },
  };
}

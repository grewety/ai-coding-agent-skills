import { randomUUID } from "node:crypto";
import { Socket } from "node:net";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

function serve() {
  const pipe = new Socket({ fd: 3, readable: true, writable: true });
  let current;
  let closed = false;
  let bytes = Buffer.alloc(0);
  function finish(size) {
    if (!current) return;
    if (size > 0) new Uint8Array(current, 4).set(bytes.subarray(0, size));
    const state = new Int32Array(current, 0, 1);
    current = undefined;
    Atomics.store(state, 0, size);
    Atomics.notify(state, 0);
  }
  function stop() {
    closed = true;
    finish(-1);
    pipe.destroy();
  }
  pipe.on("error", stop).on("end", stop).on("close", stop);
  pipe.on("data", chunk => {
    if (!current || bytes.length + chunk.length > current.byteLength - 4) return stop();
    bytes = Buffer.concat([bytes, chunk]);
    const end = bytes.indexOf(10);
    if (end === -1) return;
    if (end === 0 || end !== bytes.length - 1) return stop();
    finish(end);
  });
  parentPort.on("message", ({ request, buffer }) => {
    current = buffer;
    bytes = Buffer.alloc(0);
    if (closed) return stop();
    pipe.write(JSON.stringify(request) + "\n");
  });
}

if (!isMainThread && workerData === "wave-live") serve();

export function liveChannel() {
  const worker = new Worker(new URL(import.meta.url), { workerData: "wave-live", execArgv: [] });
  worker.on("error", () => {}); // Failure to reply is bounded even during worker startup.
  worker.unref();
  return {
    close: () => worker.terminate(),
    read(binding) {
      const buffer = new SharedArrayBuffer(16388);
      const state = new Int32Array(buffer, 0, 1);
      const request = { ...binding, nonce: randomUUID() };
      worker.postMessage({ request, buffer });
      const result = Atomics.wait(state, 0, 0, 5000);
      const size = Atomics.load(state, 0);
      if (result === "timed-out" || size <= 0) throw new Error("Live authority pipe closed or timed out");
      let reply;
      try { reply = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(buffer, 4, size))); }
      catch { throw new Error("Invalid live authority response"); }
      if (!reply || Object.entries(request).some(([field, value]) => reply[field] !== value)) {
        throw new Error("Live authority binding mismatch");
      }
      return reply;
    },
  };
}

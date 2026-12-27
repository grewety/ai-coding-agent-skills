import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fstatSync, readSync, writeSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(import.meta.url);
const limit = 16384;

function writeAll(fd, bytes) {
  let offset = 0;
  while (offset < bytes.length) {
    const written = writeSync(fd, bytes, offset, bytes.length - offset);
    if (!written) throw new Error("Short pipe write");
    offset += written;
  }
}

function readLine(fd) {
  const bytes = Buffer.alloc(limit);
  let size = 0;
  while (size < limit) {
    const count = readSync(fd, bytes, size, limit - size);
    if (!count) break;
    const end = bytes.indexOf(10, size);
    size += count;
    if (end === -1) continue;
    if (end === 0 || end !== size - 1) break;
    return bytes.subarray(0, size);
  }
  throw new Error("Invalid pipe frame");
}

if (process.argv[1] && path.resolve(process.argv[1]) === script &&
    process.argv.length === 3 && process.argv[2] === "--live-pipe") {
  try {
    const request = readLine(0);
    fstatSync(3);
    writeAll(3, request);
    const response = readLine(3);
    writeAll(1, response.subarray(0, -1));
  } catch {
    process.exitCode = 1;
  }
}

export function liveChannel() {
  return {
    close: async () => {},
    read(binding) {
      const request = { ...binding, nonce: randomUUID() };
      let bytes;
      try {
        // A separate process lets the timeout cancel a blocking Windows pipe read.
        bytes = execFileSync(process.execPath, [script, "--live-pipe"], {
          input: JSON.stringify(request) + "\n", stdio: ["pipe", "pipe", "pipe", 3],
          timeout: 5000, maxBuffer: 32768, windowsHide: true,
        });
      } catch {
        throw new Error("Live authority pipe closed or timed out");
      }
      let reply;
      try { reply = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
      catch { throw new Error("Invalid live authority response"); }
      if (!reply || Object.entries(request).some(([field, value]) => reply[field] !== value)) {
        throw new Error("Live authority binding mismatch");
      }
      return reply;
    },
  };
}

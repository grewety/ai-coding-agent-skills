import { closeSync, constants, fstatSync, openSync, readSync } from "node:fs";
import path from "node:path";

const statOptions = { bigint: true };
const readFlags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);

function sameFile(observed, opened, volume) {
  // Node 22.12 on Windows can omit the volume ID from path-based stats.
  const device = process.platform === "win32" && observed.dev === 0n ? volume : observed.dev;
  return device === opened.dev && observed.ino === opened.ino &&
    observed.isFile() && opened.isFile() && observed.nlink === 1n && opened.nlink === 1n &&
    observed.size === opened.size && observed.mtimeNs === opened.mtimeNs && observed.ctimeNs === opened.ctimeNs;
}

export function readHookFile(file, limit, checkedPath) {
  const initial = checkedPath(file, statOptions);
  if (!initial.isFile() || initial.nlink !== 1n || initial.size > BigInt(limit)) {
    throw new Error("Expected a regular hooks file within the size limit");
  }
  const descriptor = openSync(file, readFlags);
  try {
    const opened = fstatSync(descriptor, statOptions);
    let volume = initial.dev;
    if (process.platform === "win32" && volume === 0n) {
      // Resolve the volume through a checked containing directory and an open handle.
      const directory = path.dirname(file);
      const parent = checkedPath(directory, statOptions);
      if (!parent.isDirectory()) throw new Error("Expected a hooks directory");
      const parentDescriptor = openSync(directory, readFlags);
      try {
        const verified = fstatSync(parentDescriptor, statOptions);
        const current = checkedPath(directory, statOptions);
        if (!verified.isDirectory() || verified.dev === 0n || !current.isDirectory() ||
            parent.ino !== verified.ino || current.ino !== verified.ino ||
            (current.dev !== 0n && current.dev !== verified.dev)) {
          throw new Error("Hooks directory changed before reading");
        }
        volume = verified.dev;
      } finally {
        closeSync(parentDescriptor);
      }
    }
    if (!sameFile(initial, opened, volume) || !sameFile(checkedPath(file, statOptions), opened, volume)) {
      throw new Error("Hooks file changed before reading");
    }
    const bytes = Buffer.alloc(Number(opened.size) + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const count = readSync(descriptor, bytes, offset, bytes.length - offset, null);
      if (count === 0) break;
      offset += count;
    }
    if (offset !== Number(opened.size) || !sameFile(opened, fstatSync(descriptor, statOptions), volume) ||
        !sameFile(checkedPath(file, statOptions), opened, volume)) {
      throw new Error("Hooks file changed during reading");
    }
    return bytes.subarray(0, offset);
  } finally {
    closeSync(descriptor);
  }
}

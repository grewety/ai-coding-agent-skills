#!/usr/bin/env node
import { realpathSync } from "node:fs";
import { parseArgs } from "node:util";
import { captureGates } from "./evidence-cli.mjs";
import { readJson } from "./evidence-retention.mjs";

function isEntrypoint() {
  if (!process.argv[1]) return false;
  try { return realpathSync.native(process.argv[1]) === realpathSync.native(new URL(import.meta.url)); }
  catch { return false; }
}

if (isEntrypoint()) {
  try {
    const { values } = parseArgs({ options: { input: { type: "string", multiple: true } } });
    if (values.input?.length !== 1) throw new Error("Expected one --input JSON file");
    const result = await captureGates(readJson(values.input[0]));
    process.stdout.write(`${JSON.stringify(result)}\n`);
    if (!result.ok) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

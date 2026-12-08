#!/usr/bin/env node
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { captureGates } from "./evidence-cli.mjs";
import { readJson } from "./evidence-retention.mjs";

if (import.meta.main ?? (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)) {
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

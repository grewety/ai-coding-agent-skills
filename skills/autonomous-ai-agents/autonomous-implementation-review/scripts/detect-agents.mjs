#!/usr/bin/env node
import { realpathSync, writeSync } from "node:fs";
import { detectAgents } from "./agent-discovery.mjs";
import { qualificationInventory } from "./adapter-qualification.mjs";

function isEntrypoint() {
  if (!process.argv[1]) return false;
  try { return realpathSync.native(process.argv[1]) === realpathSync.native(new URL(import.meta.url)); }
  catch { return false; }
}

if (isEntrypoint()) {
  if (process.argv.length !== 2) {
    writeSync(2, "Usage: detect-agents.mjs\n");
    process.exitCode = 2;
  } else {
    const agents = detectAgents();
    writeSync(1, JSON.stringify({ schemaVersion: 1, agents, qualification: qualificationInventory(agents) }, null, 2) + "\n");
  }
}

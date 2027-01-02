#!/usr/bin/env node
import { readFileSync } from "node:fs";

const [command, ...args] = process.argv.slice(2);
const control = command === "train-pause" || command === "train-resume";
const commands = ["fleet-status", "train-pause", "train-resume", "init", "project-add", "adopt", "upgrade", "env-probe", "doctor", "reconcile", "view", "brief-claim",
  "brief-review-hash", "brief-audit", "brief-drop", "brief-reprioritize",
  "brief-new", "brief-move", "brief-ship", "log-new", "runtime-state", "wave-plan", "wave-recap", "budget-status", "circuit-record", "circuit-reset",
  "heartbeat", "portfolio-digest"];

try {
  if (Number(process.versions.node.split(".")[0]) < 22) throw new Error("Install Node.js 22 or newer and retry");
  if (command === "--version") {
    const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    console.log(manifest.version);
  } else if (command === undefined || command === "--help" || command === "-h") {
    console.log(`Usage: delivery-wiki <${commands.join("|")}> [options]\nRun delivery-wiki <command> --help for options.`);
  } else {
    if (control) {
      const { runTrainControl } = await import("../dist/wiki-delivery-sync/scripts/wiki-train-control.mjs");
      runTrainControl([command, ...args]);
    } else if (command === "fleet-status") {
      const { runFleet } = await import("../dist/wiki-delivery-sync/scripts/wiki-fleet-status.mjs");
      runFleet(args);
    } else {
      if (!commands.includes(command)) throw new Error("Unknown command. Run delivery-wiki --help for usage.");
      const { bootstrap, runWiki } = await import("../dist/wiki-delivery-sync/scripts/bootstrap.mjs");
      if (command === "init") await bootstrap(args);
      else runWiki([command, ...args]);
    }
  }
} catch (error) {
  console.error(control ? "Train control failed." : error.message);
  process.exitCode = 1;
}

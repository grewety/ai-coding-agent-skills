import { lstat, readFile } from "node:fs/promises";
import { hash, jsonBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";

export async function bindAgyFixture(f, pair) {
  const bubblewrap = await f.pin("fixture-bwrap", String.raw`#!/usr/bin/python3
import json, os, sys, uuid
envelope = json.load(sys.stdin)
assert envelope["event"] == "user"
assert "--disable-slash-commands" in sys.argv
session = str(uuid.uuid4())
model = sys.argv[sys.argv.index("--model") + 1]
assert model == "agy-fixture"
print(json.dumps({"event": "init", "conversation_id": session,
    "init": {"cwd": os.getcwd(), "model": model, "permission_mode": "strict"}}))
with open("allowed.txt", "a") as out:
    out.write("synthetic scoped output\n")
print(json.dumps({"event": "step_update", "step_update": {"conversation_id": session,
    "step_type": "agent_response", "state": "DONE", "text_delta": "edited"}}))
print(json.dumps({"event": "result", "result": {"conversation_id": session, "status": "SUCCESS",
    "num_turns": 1, "response": "edited"}}))
`, 0o700);
  const { codexHome, ...worker } = pair.implementer;
  pair.implementer = { ...worker, client: "agy", provider: "google", model: "agy-fixture",
    version: "1.5.21", route: "agy-bubblewrap-workspace-write", slot: worker.home,
    executable: await f.pin("fixture-agy", "#!/bin/sh\nprintf '1.5.21\\n'\n", 0o700),
    configuration: await f.locator("agy-settings.json", { schemaVersion: 1, role: "implementer", auth: "dedicated-native-home",
      permissionMode: "strict-file-tools", disableHostDiscovery: true, bubblewrap }) };
  const machineId = (await readFile("/etc/machine-id", "ascii")).trim();
  const profileIds = await Promise.all([worker.home, worker.xdg].map(async (dir) => {
    const st = await lstat(dir, { bigint: true });
    return { device: String(st.dev), inode: String(st.ino) };
  }));
  return { hostIdentitySha256: hash(jsonBytes({ machineId, profileIds })) };
}

import { lstat, readFile } from "node:fs/promises";
import { hash, jsonBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";

export async function bindAgyFixture(f, pair) {
  const executable = await f.pin("fixture-agy", String.raw`#!/usr/bin/python3
import json, os, sys, time, uuid
if sys.argv[1:] == ["--version"]:
    print("1.5.21")
    sys.exit(0)
envelope = json.load(sys.stdin)
assert envelope["event"] == "user"
assert "--disable-slash-commands" in sys.argv
session = str(uuid.uuid4())
model = sys.argv[sys.argv.index("--model") + 1]
assert model == "agy-fixture"
print(json.dumps({"event": "init", "conversation_id": session,
    "init": {"cwd": os.getcwd(), "model": model, "permission_mode": "strict"}}), flush=True)
if "hold-agy-fixture" in envelope["message"]["content"]:
    release = os.path.join(os.path.dirname(__file__), "release-agy")
    while not os.path.exists(release):
        time.sleep(0.01)
with open("allowed.txt", "a") as out:
    out.write("synthetic scoped output\n")
print(json.dumps({"event": "step_update", "step_update": {"conversation_id": session,
    "step_type": "agent_response", "state": "DONE", "text_delta": "edited"}}))
print(json.dumps({"event": "result", "result": {"conversation_id": session, "status": "SUCCESS",
    "num_turns": 1, "response": "edited"}}))
`, 0o700);
  const bubblewrap = await f.pin("fixture-bwrap", `#!/usr/bin/python3
import os, sys
args = sys.argv[1:]
separator = args.index("--")
worker, *worker_args = args[separator + 1:]
expected = ${JSON.stringify(executable.path)}
assert worker == "/worker-runtime/agy"
assert any(args[i:i+3] == ["--ro-bind", expected, worker] for i in range(separator))
os.execv(expected, [expected, *worker_args])
`, 0o700);
  const { codexHome, ...worker } = pair.implementer;
  pair.implementer = { ...worker, client: "agy", provider: "google", model: "agy-fixture",
    version: "1.5.21", route: "agy-bubblewrap-workspace-write", slot: worker.home,
    executable,
    configuration: await f.locator("agy-settings.json", { schemaVersion: 1, role: "implementer", auth: "dedicated-native-home",
      permissionMode: "strict-file-tools", disableHostDiscovery: true, bubblewrap }) };
  const machineId = (await readFile("/etc/machine-id", "ascii")).trim();
  const profileIds = await Promise.all([worker.home, worker.xdg].map(async (dir) => {
    const st = await lstat(dir, { bigint: true });
    return { device: String(st.dev), inode: String(st.ino) };
  }));
  return { hostIdentitySha256: hash(jsonBytes({ machineId, profileIds })) };
}

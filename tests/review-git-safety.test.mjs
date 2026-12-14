import { fixtureTest as test } from "./test-shards.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, rename, rm, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import { readGitText } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs";
import { buildExport, changedEntries, inspectLocalStore, tree, verifiedGitRoot } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { readReviewBlobBatch, reviewGitRoots, withReviewGitSnapshot } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";
import { directFixture, session } from "./review-direct-fixture.mjs";
import { directAdapter, directReviewHost, installedReviewer, reviewerAuthVariable, reviewerProvider, worktreeReviewAdapter, worktreeReviewerFamily } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs";
import { launchWorktreeReview, reviewWorktree, worktreeGitArgs, worktreeReviewReceipt } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-worktree.mjs";
import { prFixRange } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { gitEnvironment, inspectAttributeFree } from "../skills/software-development/openspec-delivery/scripts/git-environment.mjs";
import { simpleGitConfig } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs";

test("local store checks optional and unsafe Git metadata", async t => {
  const root = fs.realpathSync(makePrivateTempDir("store-", t));
  const dir = path.join(root, "store");
  await mkdir(path.join(dir, "objects"), { recursive: true });
  await writeFile(path.join(dir, "HEAD"), "ref: refs/heads/main\n");
  const config = "[core]\nrepositoryformatversion = 0\nbare = false\n";
  await writeFile(path.join(dir, "config"), config);
  await writeFile(path.join(root, ".git"), "gitdir: store\n");
  assert.ok(inspectLocalStore(root));
  for (const [name, text] of [[".git", "gitdir: store\n"], ["commondir", "."], ["config", config], ["packed-refs", ""]]) {
    const file = path.join(name === ".git" ? root : dir, name);
    await writeFile(file, text.padEnd(65537));
    assert.throws(() => readGitText(file), /oversized/);
    assert.equal(inspectLocalStore(root), null, name);
    await rm(file);
    await mkdir(file);
    assert.equal(inspectLocalStore(root), null, name);
    await fs.promises.rmdir(file);
    const target = path.join(root, "target");
    await writeFile(target, text);
    try {
      await symlink(target, file, "file");
      assert.equal(inspectLocalStore(root), null, name);
      await rm(file);
    } catch (error) {
      if (process.platform !== "win32" || error.code !== "EPERM") throw error;
      t.diagnostic("File symlinks require Windows privileges");
    }
    await writeFile(file, text);
    assert.ok(inspectLocalStore(root), name);
  }
});

test("Git text accepts exactly 64 KiB and rejects growth without returning a prefix", async t => {
  const file = path.join(makePrivateTempDir("growth-", t), "config");
  const text = "é".repeat(32768);
  await writeFile(file, text);
  assert.equal(readGitText(file), text);
  const read = fs.readSync;
  const probe = t.mock.method(fs, "readSync", (...args) => {
    if (args[2] === 0) fs.appendFileSync(file, "more");
    return read(...args);
  });
  syncBuiltinESMExports();
  try {
    assert.throws(() => readGitText(file), /changed during read/);
    assert.equal(probe.mock.calls[0].arguments[3], 65537);
  } finally {
    probe.mock.restore();
    syncBuiltinESMExports();
  }
});

test("review Git configuration rejects bare stores", () => {
  const config = "[core]\nrepositoryformatversion = 0\nbare = ";
  assert.equal(simpleGitConfig(config + "false\n"), true);
  assert.equal(simpleGitConfig(config + "true\n"), false);
});

test("worktree adapters keep long prompts outside argv and preserve client restrictions", () => {
  const prompt = "request ".repeat(8192);
  const scratch = path.resolve("fixture-scratch");
  for (const [client, model] of [["claude", "claude-opus-5-5"], ["codex", "gpt-5.3-codex"],
    ["grok", "grok-4"], ["agy", "gemini-4"], ["opencode", "anthropic/claude-opus-5-5"], ["kilo", "openai/gpt-5.3-codex"]]) {
    const adapter = worktreeReviewAdapter({ client, model }, session, prompt, scratch);
    assert.equal(adapter.shell, false);
    assert.ok(adapter.args.join(" ").length < 4096);
    if (adapter.attachment) {
      assert.equal(adapter.attachment.text, prompt);
      assert.ok(adapter.args.includes(adapter.attachment.file));
      assert.equal(adapter.input, "");
    } else assert.ok(adapter.input.includes(prompt));
    if (client === "claude") {
      assert.ok(adapter.args.includes("Bash(git *)"));
      assert.ok(!adapter.args.includes("Bash(openspec *)"));
      assert.ok(adapter.args.includes("Edit,Write,NotebookEdit"));
      assert.equal(adapter.args[adapter.args.indexOf("--permission-mode") + 1], "dontAsk");
    }
    if (client === "codex") {
      assert.ok(adapter.args.includes("--ephemeral"));
      assert.equal(adapter.args[adapter.args.indexOf("--sandbox") + 1], "read-only");
      assert.equal(adapter.args[adapter.args.indexOf("--ask-for-approval") + 1], "never");
    }
    if (client === "agy") {
      assert.equal(adapter.args[adapter.args.indexOf("--mode") + 1], "plan");
      assert.equal(JSON.parse(adapter.input).message.content, prompt);
      assert.ok(Object.values(adapter.config)[0].permissions.deny.includes("command(*)"));
    }
  }
  assert.equal(worktreeReviewerFamily({ client: "agy", model: "claude-opus-5-5-medium" }), "anthropic");
  assert.throws(() => worktreeReviewerFamily({ client: "codex", model: "claude-opus-5-5" }), /family differ/);
});

test("Windows WSL pointers supply native Git options without rewriting metadata", () => {
  const workspace = "C:\\work\\review";
  assert.deepEqual(worktreeGitArgs(workspace, "win32", (file) => {
    assert.equal(file, workspace + "\\.git");
    return "gitdir: /mnt/d/project/.git/worktrees/review\r\n";
  }), ["--git-dir", "D:\\project\\.git\\worktrees\\review", "--work-tree", workspace]);
  assert.deepEqual(worktreeGitArgs(workspace, "win32", () => "gitdir: D:/project/.git/worktrees/review\n"), []);
  assert.deepEqual(worktreeGitArgs("/work/review", "linux", () => assert.fail("POSIX needs no translation")), []);
  assert.throws(() => worktreeGitArgs(workspace, "win32", () => "gitdir: /mnt/d/../outside"), /Unsupported WSL/);
});

test("worktree review emits structured native evidence and rejects a dirty post-review tree", async (t) => {
  const f = await directFixture(t);
  const { base, target: head } = f.request.snapshot;
  await Promise.all(["gate.txt", "untracked.txt"].map((file) => rm(path.join(f.workspace, file))));
  const promptFile = path.join(f.root, "review-task.txt");
  await writeFile(promptFile, "Check the proposed requirements.");
  const options = { repo: f.workspace, base, head, client: "claude", model: "claude-opus-5-5",
    implementerFamily: "openai", promptFile };
  const answer = JSON.stringify({ verdict: "no-findings", findings: [], coverage_limitations: [] });
  const launch = async ({ session: nativeSession, prompt }) => {
    assert.ok(prompt.includes(head) && prompt.includes("one command at a time"));
    return { format: "claude-json", stdout: Buffer.from(JSON.stringify([
      { type: "system", subtype: "init", session_id: nativeSession, model: options.model },
      {
        type: "result", subtype: "success", is_error: false, session_id: nativeSession,
        num_turns: 3, total_cost_usd: 0.02, result: answer, permission_denials: [],
      },
    ])) };
  };
  const receipt = await reviewWorktree(options, { launch });
  assert.match(receipt.session_id, /^[0-9a-f-]{36}$/);
  assert.deepEqual({ ...receipt, session_id: null }, {
    client: options.client, model: options.model, base, head, session_id: null, num_turns: 3,
    total_cost_usd: 0.02, is_error: false, verdict: "no-findings", findings: [], coverage_limitations: [],
  });
  await assert.rejects(reviewWorktree({ ...options, implementerFamily: "anthropic" }, { launch }), /different model family/);
  await assert.rejects(reviewWorktree(options, { launch: async (input) => {
    await writeFile(path.join(f.workspace, "untracked-mutator.txt"), "unexpected");
    return launch(input);
  } }), /Worktree changed during independent review/);
  await assert.rejects(reviewWorktree(options, { launch: () => assert.fail("dirty tree must not launch") }), /clean worktree/);
  await rm(path.join(f.workspace, "untracked-mutator.txt"));
  await assert.rejects(reviewWorktree(options, { launch: async (input) => {
    f.git("update-ref", "refs/heads/extra-fixture-ref", base);
    return launch(input);
  } }), /Worktree changed during independent review/);
  f.git("update-ref", "-d", "refs/heads/extra-fixture-ref");
  await assert.rejects(reviewWorktree(options, { launch: async (input) => {
    f.git("config", "--local", "reviewfixture.changed", "yes");
    return launch(input);
  } }), /Worktree changed during independent review/);
  const codex = worktreeReviewReceipt({ settings: { client: "codex", model: "gpt-5.3-codex" }, format: "codex-json",
    stdout: Buffer.from([{ type: "thread.started", thread_id: "fixture" },
      { type: "item.completed", item: { type: "agent_message", text: answer } },
      { type: "turn.completed" }].map(JSON.stringify).join("\n")), base, head });
  assert.equal(codex.session_id, "fixture");
  assert.equal(codex.total_cost_usd, null);
});

test("worktree launcher probes custody and keeps credentials out of launch files", {
  skip: !["win32", "linux"].includes(process.platform),
}, async (t) => {
  const f = await directFixture(t);
  const gitDir = path.join(f.workspace, ".git");
  const common = path.join(f.root, "common");
  await mkdir(common);
  await writeFile(path.join(common, "config"), "fake config");
  const prompt = "Review prompt. ".repeat(6000);
  for (const mode of ["success", "write-permitted", "create-permitted", "read-permitted", "unsettled"]) {
    const directories = [];
    for (const kind of ["worktree-review-", "worktree-review-denial-"]) {
      const directory = path.join(f.root, mode + "-" + kind);
      await mkdir(directory);
      directories.push(directory);
    }
    let launches = 0;
    const request = launchWorktreeReview({
      workspace: f.workspace, gitDir, common,
      gitArgs: ["--git-dir", gitDir, "--work-tree", f.workspace],
      settings: { client: "claude", model: "claude-opus-5-5", timeoutMs: 2000 }, session, prompt,
    }, {
      resolveExecutable: () => process.execPath,
      resolvePython: () => process.execPath,
      createScratch: (prefix) => directories[prefix.includes("denial") ? 1 : 0],
      hostEnv: { ANTHROPIC_API_KEY: "synthetic-only" },
      supervise: async (_python, invocation) => {
        const [launcher, input] = invocation.args.slice(-2);
        const payload = JSON.parse(await readFile(input, "utf8"));
        assert.doesNotMatch(JSON.stringify(payload), /ANTHROPIC_API_KEY|synthetic-only/);
        assert.match(await readFile(launcher, "utf8"), /shell: false/);
        if (++launches === 1) {
          assert.equal(invocation.input, "");
          assert.equal(invocation.env.ANTHROPIC_API_KEY, undefined);
          const config = await readFile(path.join(directories[0], "sandbox", "config.toml"), "utf8");
          assert.match(config, /":minimal" = "read"/);
          assert.match(config, /":root" = "deny"/);
          if (process.platform === "win32") assert.match(config, /windows\.sandbox = "elevated"/);
          for (const root of [f.workspace, gitDir, common]) {
            assert.ok(config.includes(JSON.stringify(root.replaceAll("\\", "/")) + ' = "read"'));
            assert.ok(payload.probe.creates.some((name) => path.dirname(name) === root));
          }
          assert.equal(path.dirname(payload.probe.outside), directories[1]);
          const shim = `
            import fs from "node:fs";
            import { syncBuiltinESMExports } from "node:module";
            const original = fs.openSync;
            const mode = ${JSON.stringify(mode)};
            const outside = ${JSON.stringify(payload.probe.outside)};
            const profiles = ${JSON.stringify(payload.probe.profiles)};
            const readdir = fs.readdirSync;
            fs.readdirSync = (file, ...rest) => {
              if (profiles.includes(file)) throw Object.assign(new Error("synthetic profile denial"), { code: "EACCES" });
              return readdir(file, ...rest);
            };
            fs.openSync = (file, flags, ...rest) => {
              if (flags === "r+" && mode !== "write-permitted" ||
                  flags === "wx" && mode !== "create-permitted" ||
                  file === outside && mode !== "read-permitted") {
                throw Object.assign(new Error("synthetic access denial"), { code: "EACCES" });
              }
              return original(file, flags, ...rest);
            };
            syncBuiltinESMExports();
          `;
          const preload = "data:text/javascript;base64," + Buffer.from(shim).toString("base64");
          const child = spawnSync(process.execPath, ["--import", preload, launcher, input],
            { shell: false, windowsHide: true });
          return { quiescent: true, outcome: "exit", code: child.status, stdout: child.stdout };
        }
        assert.equal(payload.environment.GIT_DIR, gitDir);
        assert.equal(payload.environment.GIT_WORK_TREE, f.workspace);
        assert.equal(invocation.input, prompt);
        assert.equal(invocation.env.ANTHROPIC_API_KEY, "synthetic-only");
        return { quiescent: mode !== "unsettled", outcome: "exit", code: 0, stdout: Buffer.from("fixture") };
      },
    });
    if (mode === "success") assert.equal((await request).stdout.toString(), "fixture");
    else await assert.rejects(request, mode === "unsettled" ? /client failed/ : /sandbox probe failed/);
    assert.equal(launches, ["success", "unsettled"].includes(mode) ? 2 : 1);
    for (const directory of directories) {
      if (mode === "unsettled") assert.ok((await stat(directory)).isDirectory());
      else await assert.rejects(stat(directory), { code: "ENOENT" });
    }
  }
});

test("worktree receipt parses native alternative formats and rejects permission denials", () => {
  const answer = JSON.stringify({ verdict: "no-findings", findings: [], coverage_limitations: [] });
  const settings = { client: "agy", model: "gemini-4" };
  const jsonl = (...events) => Buffer.from(events.map((event) => JSON.stringify(event)).join("\n"));
  const agy = worktreeReviewReceipt({ settings, format: "agy-json",
    stdout: jsonl({ event: "init", conversation_id: session, init: { model: settings.model } },
      { event: "result", result: { status: "SUCCESS", conversation_id: session, num_turns: 1, response: answer } }) });
  assert.equal(agy.session_id, session);
  const opencode = worktreeReviewReceipt({ settings: { client: "opencode", model: "openai/gpt-5.3-codex" },
    format: "opencode-json", stdout: jsonl({ type: "text", sessionID: session, part: { messageID: "m", text: answer } },
      { type: "step_finish", sessionID: session, part: { reason: "stop", messageID: "m" } }) });
  assert.equal(opencode.num_turns, 1);
  const grok = worktreeReviewReceipt({ settings: { client: "grok", model: "grok-4" },
    format: "text", stdout: Buffer.from(answer), session });
  assert.equal(grok.total_cost_usd, null);
  assert.throws(() => worktreeReviewReceipt({ settings: { client: "claude", model: "claude-opus-5-5" },
    format: "claude-json", session, stdout: jsonl({ type: "result", subtype: "success", is_error: false,
      session_id: session, result: answer, permission_denials: [{ tool_name: "Bash" }] }) }), /unsuccessful review/);
});

test("worktree CLI returns an error receipt and nonzero exit on same-family selection", () => {
  const command = new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-worktree.mjs", import.meta.url);
  const head = "a".repeat(40);
  const result = spawnSync(process.execPath, [fileURLToPath(command), "--client", "codex", "--model", "gpt-5.3-codex",
    "--head", head, "--base", head, "--implementer-family", "openai"], { encoding: "utf8", shell: false });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /different model family/);
  const receipt = JSON.parse(result.stdout);
  assert.equal(receipt.head, head);
  assert.equal(receipt.is_error, true);
  assert.equal(receipt.verdict, "error");
  assert.equal(receipt.session_id, null);
});

test("repeated review export rejects new replace refs, grafts and alternates", async (t) => {
  const f = await directFixture(t);
  const before = await buildExport(f.request);
  const again = await buildExport(f.request);
  assert.deepEqual(again.manifest, before.manifest);
  assert.deepEqual(again.files, before.files);
  const { base, target } = f.request.snapshot;
  f.git("update-ref", `refs/replace/${base}`, target);
  await assert.rejects(buildExport(f.request), /replace/i);
  f.git("update-ref", "-d", `refs/replace/${base}`);
  const grafts = path.join(f.workspace, ".git/info/grafts");
  await writeFile(grafts, `${base}\n`);
  await assert.rejects(buildExport(f.request), /graft|topology/i);
  await rm(grafts);
  const alternates = path.join(f.workspace, ".git/objects/info/alternates");
  await mkdir(path.dirname(alternates), { recursive: true });
  await writeFile(alternates, "/synthetic/objects\n");
  await assert.rejects(buildExport(f.request), /alternate|topology|Git identity/i);
  await rm(alternates);
  assert.deepEqual((await buildExport(f.request)).manifest, before.manifest);
  const config = path.join(f.workspace, ".git/config");
  const original = await readFile(config, "utf8");
  await writeFile(config, original + "\n[core]\n  filemode = invalid\n");
  await assert.rejects(buildExport(f.request));
  await writeFile(config, original + "\n[user]\n  name = bad\0value\n");
  assert.deepEqual((await buildExport(f.request)).manifest, before.manifest);
});

test("review export rejects corrupted batched blob content", async (t) => {
  const f = await directFixture(t);
  const module = new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs", import.meta.url).href;
  const script = `
    import cp from "node:child_process";
    import { syncBuiltinESMExports } from "node:module";
    const original = cp.execFileSync;
    cp.execFileSync = (cmd, args, options) => {
      const result = original(cmd, args, options);
      if (args.includes("--batch")) result[result.indexOf(10) + 1] ^= 1;
      return result;
    };
    syncBuiltinESMExports();
    const { buildExport } = await import(${JSON.stringify(module)});
    try { await buildExport(JSON.parse(process.argv[1])); }
    catch (error) { console.error(error.message); process.exit(1); }
  `;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", script, JSON.stringify(f.request)], { env: f.env, encoding: "utf8", timeout: 30000 });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /batch object content differs/);
});

test("review snapshots detect topology changes between exports", async (t) => {
  const f = await directFixture(t);
  f.git("config", "--local", "core.precomposeunicode", "true");
  const config = path.join(f.workspace, ".git/config");
  for (const simple of [true, false]) {
    if (!simple) f.git("config", "--local", "core.abbrev", "12");
    const original = await readFile(config);
    await withReviewGitSnapshot(async () => {
      await buildExport(f.request);
      assert.equal(Boolean(reviewGitRoots().get(f.workspace).simple), simple);
      try {
        f.git("config", "--local", "user.name", "Synthetic Snapshot Change");
        await assert.rejects(buildExport(f.request), /Git object topology changed/);
      } finally { await writeFile(config, original); }
    });
    assert.ok((await buildExport(f.request)).manifest);
  }
});

test("review export verifies Git stores reached through a directory link", async (t) => {
  const f = await directFixture(t);
  const expected = await buildExport(f.request);
  const objects = path.join(f.workspace, ".git", "objects");
  const destination = objects + "-fixture";
  await rename(objects, destination);
  try {
    await symlink(destination, objects, process.platform === "win32" ? "junction" : "dir");
    assert.deepEqual(await buildExport(f.request), expected);
  } finally {
    await rm(objects, { force: true });
    await rename(destination, objects);
  }
});

test("review Git batches admit only exact metadata, framing and object bytes", () => {
  for (const format of ["sha1", "sha256"]) {
    const bytes = Buffer.from([0, 10, 255]);
    const oid = createHash(format).update("blob 3\0").update(bytes).digest("hex");
    const header = Buffer.from(`${oid} blob 3\n`);
    const body = Buffer.concat([header, bytes, Buffer.from("\n")]);
    const read = (check, data) => readReviewBlobBatch(new Map([[oid, 3]]), format, (command, input) => {
      assert.equal(input.toString(), oid + "\n");
      return command === "--batch-check" ? check : data;
    }, () => {}, 8);
    assert.deepEqual(read(header, body).get(oid), bytes);
    const other = createHash(format).update("blob 3\0").update("abc").digest("hex");
    const otherHeader = Buffer.from(`${other} blob 3\n`);
    for (const line of [`${oid} missing\n`, `${oid} tree 3\n`, `${oid} blob 4\n`, `${oid} blob 3\r\n`, otherHeader.toString(),
      `${oid} blob 3`, `${oid} blob 9007199254740993\n`, header.toString().repeat(2)]) {
      assert.throws(() => read(Buffer.from(line), body), /batch|limit/i);
    }
    for (const malformed of [body.subarray(0, -1), Buffer.concat([body, Buffer.from("\n")]),
      Buffer.concat([header, Buffer.from([0, 10, 254, 10])])]) {
      assert.throws(() => read(header, malformed), /batch/i);
    }
    const highBit = Buffer.from(header);
    highBit[0] |= 128;
    assert.throws(() => read(highBit, body), /batch/i);

    const requests = new Map([[oid, 3], [other, 3]]);
    const metadata = (headers, command) => {
      assert.equal(command, "--batch-check");
      return Buffer.concat(headers);
    };
    assert.throws(() => readReviewBlobBatch(requests, format,
      command => metadata([otherHeader, header], command), () => {}, 8), /Invalid Git batch object/);
    assert.throws(() => readReviewBlobBatch(requests, format,
      command => metadata([header, otherHeader], command), () => {}, 5), /Export byte or file limit exceeded/);
    let checks = 0;
    let metadataRead = false;
    assert.throws(() => readReviewBlobBatch(requests, format, command => {
      metadataRead = true;
      return metadata([header, otherHeader], command);
    }, () => {
      if (++checks === 2) throw new Error("Synthetic topology change");
    }, 8), /Synthetic topology change/);
    assert.equal(checks, 2);
    assert.equal(metadataRead, true);
  }
});

test("cached PR-fix patches recheck nested and repository Git attributes", async (t) => {
  const f = await directFixture(t);
  await mkdir(path.join(f.workspace, "nested"));
  const file = path.join(f.workspace, "nested", "sample.txt");
  await writeFile(file, "before\n");
  f.git("add", "nested/sample.txt"); f.git("commit", "-m", "Add nested sample");
  const base = f.git("rev-parse", "HEAD").trim();
  await writeFile(file, "after\n");
  f.git("add", "nested/sample.txt"); f.git("commit", "-m", "Change nested sample");
  const head = f.git("rev-parse", "HEAD").trim();
  const original = process.env;
  try {
    const windows = process.platform === "win32";
    process.env = { ...f.env, PATH: windows ? f.env.PATH : "/usr/bin:/bin", GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: windows ? "NUL" : "/dev/null" };
    const first = prFixRange(f.workspace, base, head);
    assert.deepEqual(prFixRange(f.workspace, base, head), first);
    const indexFile = path.join(f.workspace, ".git/index");
    const index = await readFile(indexFile);
    const broken = Buffer.from(index);
    broken.writeUInt32BE(0xffffffff, 8);
    createHash("sha1").update(broken.subarray(0, -20)).digest().copy(broken, broken.length - 20);
    await writeFile(indexFile, broken);
    try {
      assert.equal(inspectAttributeFree(f.workspace, gitEnvironment(process.env), tree(f.workspace, base), tree(f.workspace, head)), null);
      try { assert.deepEqual(prFixRange(f.workspace, base, head), first); }
      catch (error) {
        assert.match(String(error.stderr), /fatal: (?:index file corrupt|Out of memory, malloc failed)/);
      }
    } finally { await writeFile(indexFile, index); }
    assert.deepEqual(prFixRange(f.workspace, base, head), first);
    const nested = path.join(f.workspace, "nested", ".gitattributes");
    await writeFile(nested, "*.txt -diff\n");
    assert.throws(() => prFixRange(f.workspace, base, head), /patches exceed/);
    f.git("add", "nested/.gitattributes");
    await rm(nested);
    assert.equal(inspectAttributeFree(f.workspace, gitEnvironment(process.env), tree(f.workspace, base), tree(f.workspace, head)), null);
    assert.deepEqual(prFixRange(f.workspace, base, head), first);
    f.git("reset", "HEAD", "--", "nested/.gitattributes");
    const info = path.join(f.workspace, ".git/info/attributes");
    await writeFile(info, "*.txt -diff\n");
    assert.throws(() => prFixRange(f.workspace, base, head), /patches exceed/);
    await rm(info);
    const globalDir = path.join(process.env.XDG_CONFIG_HOME, "git");
    await mkdir(globalDir, { recursive: true });
    const globalAttributes = path.join(globalDir, "attributes");
    await writeFile(globalAttributes, "*.txt -diff\n");
    assert.throws(() => prFixRange(f.workspace, base, head), /patches exceed/);
    await rm(globalAttributes);
    assert.deepEqual(prFixRange(f.workspace, base, head), first);
  } finally { process.env = original; }
});

test("review diff rechecks live nested Git attributes before reusing a patch", async (t) => {
  const f = await directFixture(t);
  await mkdir(path.join(f.workspace, "nested"));
  const file = path.join(f.workspace, "nested", "sample.js");
  const original = "function sample() {\n" + Array.from({ length: 16 }, (_, i) => `  const item${i} = ${i};\n`).join("") + "  return item15;\n}\n";
  await writeFile(file, original);
  f.git("add", "nested/sample.js"); f.git("commit", "-m", "Add sample");
  const base = f.git("rev-parse", "HEAD").trim();
  await writeFile(file, original.replace("return item15", "return item14"));
  f.git("add", "nested/sample.js"); f.git("commit", "-m", "Change sample");
  const head = f.git("rev-parse", "HEAD").trim();
  await verifiedGitRoot(f.workspace);
  const before = tree(f.workspace, base), after = tree(f.workspace, head);
  const read = () => changedEntries(f.workspace, base, head, before, after).diff;
  const initial = read();
  assert.equal(read(), initial);
  const attrs = path.join(f.workspace, "nested", ".gitattributes");
  await writeFile(attrs, "*.js diff=python\n");
  assert.notEqual(read(), initial);
  f.git("add", "nested/.gitattributes");
  await rm(attrs);
  assert.equal(read(), initial);
  f.git("reset", "HEAD", "--", "nested/.gitattributes");
  const info = path.join(f.workspace, ".git/info/attributes");
  await writeFile(info, "*.js diff=python\n");
  assert.notEqual(read(), initial);
  await rm(info);
  assert.equal(read(), initial);
});

test("Windows Git rechecks changed PATH, SystemRoot and workspace exclusions", { skip: process.platform !== "win32" }, async (t) => {
  const f = await directFixture(t);
  const helper = new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs", import.meta.url);
  const result = spawnSync(process.execPath, ["--input-type=module", "--eval", `
    import assert from "node:assert/strict";
    import { copyFileSync } from "node:fs";
    import path from "node:path";
    import { git } from ${JSON.stringify(helper.href)};

    const [workspace, gitDirectory, launcher, candidate] = process.argv.slice(1);
    const searchPath = [workspace, gitDirectory].join(path.delimiter);
    const systemRoot = process.env.SystemRoot;
    const readHead = () => assert.equal(git(workspace, "rev-parse", "HEAD").toString().trim(), candidate);
    process.env.PATH = searchPath;
    readHead();
    readHead();
    assert.throws(() => git(gitDirectory, "--version"), /Git identity/);

    readHead();
    process.env.SystemRoot = path.join(workspace, "missing-system-root");
    assert.throws(readHead, /Git identity/);
    process.env.SystemRoot = systemRoot;

    readHead();
    process.env.PATH = workspace;
    assert.throws(readHead, /Git identity/);
    process.env.PATH = searchPath;

    readHead();
    copyFileSync(launcher, path.join(workspace, "git.exe"));
    assert.throws(readHead, /Git identity/);
  `, f.workspace, f.gitDirs, f.file("bin/claude.exe"), f.request.snapshot.target], {
    env: f.env, encoding: "utf8", windowsHide: true, timeout: 120000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
});


const clients = { claude: "--print", codex: "exec", grok: "--single", pi: "--no-session",
  hermes: "--oneshot", opencode: "run", kilo: "run", agy: "--input-format" };
const reasoning = { claude: ["--effort", "xhigh"], codex: ["-c", 'model_reasoning_effort="high"'], grok: ["--effort", "high"],
  pi: ["--thinking", "max"], opencode: ["--model", "openai/model#high"], kilo: ["--variant", "high"], agy: ["--effort", "high"] };

test("all native adapters bind the exact configured model and request fresh sessions", () => {
  for (const [client, flag] of Object.entries(clients)) {
    const adapter = directAdapter({ client, model: "test-provider/model" }, session, 1);
    assert.ok(adapter.args.includes(flag));
    assert.ok(adapter.args.includes("test-provider/model"));
    assert.ok(adapter.args.every((arg) => !["--resume", "--continue", "--always-approve", "--yolo"].includes(arg)));
  }
  for (const [client, [flag, value]] of Object.entries(reasoning)) {
    const reasoningEffort = ["claude", "pi"].includes(client) ? value : "high";
    const { args } = directAdapter({ client, model: "openai/model", reasoningEffort }, session, 1);
    assert.ok(args.some((arg, index) => arg === flag && args[index + 1] === value), client);
  }
  assert.throws(() => directAdapter({ client: "kilo", model: "provider/model", reasoningEffort: "invalid variant" }, session, 1), /Unsupported/);
  assert.throws(() => directAdapter({ client: "hermes", model: "provider/model", reasoningEffort: "high" }, session, 1), /Unsupported.*hermes/);
  assert.throws(() => installedReviewer({ client: "hermes" }, []), /independently owned gateway/);
  assert.equal(directReviewHost({ schemaVersion: 3, reviewer: { client: "pi", model: "model" }, maxBudgetUsd: 1 }).timeoutMs, 300000);
  assert.equal(directReviewHost({ schemaVersion: 3, reviewer: { client: "pi", model: "model", timeoutMs: 600000 }, maxBudgetUsd: 1 }).timeoutMs, 600000);
  assert.throws(() => directReviewHost({ schemaVersion: 3, reviewer: { client: "pi", model: "model", timeoutMs: 600001 }, maxBudgetUsd: 1 }), /timeoutMs/);
  for (const client of ["opencode", "kilo"]) {
    const settings = { client, model: "openrouter/vendor/test-model" };
    assert.equal(reviewerProvider(settings), "openrouter");
    assert.equal(reviewerAuthVariable(settings), "OPENROUTER_API_KEY");
    assert.throws(() => reviewerAuthVariable({ ...settings, model: `${client.toUpperCase()}/test-model` }), /supported environment authentication/);
    assert.throws(() => reviewerAuthVariable({ ...settings, model: "openrouter/" }), /provider\/model/);
  }
});

import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loadSupervisor } from "./delivery-operations-supervisor-helpers.mjs";

export async function testHarnessUsage(root, { directory, grant, claim, settlement, wave }) {
  const { extractHarnessUsage } = await loadSupervisor("harness-usage");
  const proof = await loadSupervisor("wave-recap-proof");
  let serial = 0;
  function log(...rows) {
    const file = path.join(root, ++serial + ".jsonl");
    writeFileSync(file, rows.map(row => typeof row === "string" ? row : JSON.stringify(row)).join("\n"));
    return file;
  }
  const observe = (harness, file, options) => extractHarnessUsage({ harness, files: [file], ...options });
  function partial(result) {
    assert.equal(result.coverage.tokensPartial, true);
    assert.ok(result.coverage.reasons.includes("missing_token_category"));
  }
  const expected = { input: 10, output: 5, cacheWrite: 2, cacheRead: 3, reasoning: 4, totalTokens: 20 };
  const usage = { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 2,
    cache_read_input_tokens: 3, output_tokens_details: { thinking_tokens: 4 } };
  const assistant = (uuid, content, tokens = usage) => ({ type: "assistant", uuid,
    message: { id: "m", model: "sonnet", usage: tokens, content: [content] } });
  const a = assistant("a", { type: "text", text: "private prompt" });
  const b = assistant("b", { type: "tool_use", id: "call" });
  const c = assistant("c", { type: "tool_use", id: "another" });
  const claude = log(a, b, b, c, { type: "tools-used", tools: ["one"] });
  const complete = observe("claude", claude, { files: [claude, log({ ...b, isSidechain: true })] });
  assert.deepEqual(complete.attribution, [{ provider: "anthropic", model: "sonnet", ...expected }]);
  assert.equal(complete.toolCalls, 2);
  assert.equal(complete.coverage.tokensPartial, false);
  assert.equal(complete.sessionOrigin, "fresh");
  const child = { ...a, isSidechain: true, message: { ...a.message, id: "child", model: "haiku" } };
  const combined = observe("claude", claude, { files: [claude, log(child), log(child), root] });
  assert.equal(combined.attribution.length, 2);
  assert.equal(combined.attribution[1].totalTokens, 20);
  assert.ok(combined.coverage.reasons.includes("unreadable"));
  const byRequest = { ...a, requestId: "req", message: { ...a.message, id: undefined } };
  assert.equal(observe("claude", log(byRequest, { ...byRequest, uuid: "other" })).attribution[0].totalTokens, 20);
  const missing = observe("claude", log(assistant("d", {}, { ...usage, output_tokens_details: undefined })));
  assert.equal(missing.attribution[0].reasoning, null);
  partial(missing);
  assert.equal(observe("claude", log(a, assistant("e", {}, { ...usage, output_tokens: 7 })))
    .attribution[0].totalTokens, 22);

  const native = { input_tokens: 15, output_tokens: 5, cached_input_tokens: 3,
    cache_write_input_tokens: 2, reasoning_output_tokens: 4, total_tokens: 20 };
  const record = (response_id, total_tokens) => ({ type: "token_usage_record", payload: {
    response_id, usage: native, turn_id: "turn", turn_token_usage: { total_tokens },
    thread_token_usage: { total_tokens: 500 + total_tokens } } });
  const event = total_tokens => ({ type: "event_msg", payload: { type: "token_count",
    info: { last_token_usage: native, total_token_usage: { total_tokens } } } });
  const context = { type: "turn_context", payload: { model: "gpt" } };
  const codex = observe("codex", log({ type: "session_meta", payload: { model_provider: "azure" } },
    context, event(20), record("a", 20), record("a", 20), record("b", 40), event(40),
    { type: "response_item", payload: { type: "custom_tool_call" } }));
  assert.deepEqual(codex.attribution, [{ provider: "azure", model: "gpt", input: 20, output: 10,
    cacheWrite: 4, cacheRead: 6, reasoning: 8, totalTokens: 40 }]);
  assert.equal(codex.coverage.tokensPartial, false);
  assert.equal(codex.toolCalls, 1);
  assert.equal(observe("codex", log(context, event(20), event(20), event(40))).attribution[0].totalTokens, 40);
  const resumed = observe("codex", log({ type: "session_meta", payload: { forked_from_id: "old" } },
    context, event(100), event(120)), { startLine: 4 });
  assert.equal(resumed.sessionOrigin, "resumed");
  assert.equal(resumed.attribution[0].totalTokens, 20);
  const cumulative = total_tokens => ({ type: "event_msg", payload: { type: "token_count",
    info: { total_token_usage: { total_tokens } } } });
  const history = log(context, cumulative(100), cumulative(120), cumulative(120));
  assert.equal(observe("codex", history).attribution[0].totalTokens, 120);
  assert.equal(observe("codex", history, { sessionOrigin: "resumed", startLine: 3 }).attribution[0].totalTokens, 20);
  const copies = observe("codex", history, { files: [history, log(context, record("a", 20))] });
  assert.equal(copies.attribution[0].totalTokens, 20);
  const mixed = observe("codex", log(context, cumulative(100),
    { type: "turn_context", payload: { model: "other" } }, cumulative(120)));
  assert.equal(mixed.status, "unavailable");
  assert.ok(mixed.coverage.tokensPartial);

  const init = { event: "init", init: { model: "gemini" } };
  const result = { event: "result", result: { usage: { input_tokens: 13, output_tokens: 5,
    thinking_tokens: 4, cache_read_tokens: 3, total_tokens: 18 } } };
  const step = { event: "step_update", step: { type: "tool_call", id: "x" } };
  const agy = observe("agy", log(init, step, step, result));
  assert.deepEqual(agy.attribution, [{ ...expected, provider: "google", model: "gemini",
    input: null, cacheWrite: null, totalTokens: 18 }]);
  partial(agy);
  assert.equal(agy.toolCalls, 1);
  assert.equal(observe("agy", log(init, result)).toolCalls, null);
  const replay = observe("agy", log(init, result, result));
  assert.equal(replay.attribution[0].totalTokens, 18);
  assert.ok(replay.coverage.reasons.includes("overlap"));
  const localStep = { event: "step_update", step_index: 0, step: { type: "tool_call" } };
  const steps = extractHarnessUsage({ harness: "agy",
    files: [log(init, localStep, localStep, result), log(init, localStep)] });
  assert.equal(steps.toolCalls, 2);
  const pi = { type: "message", id: "one", message: { role: "assistant", usage: expected,
    content: [{ type: "toolCall" }] } };
  const model = { type: "model_change", provider: "local", modelId: "small" };
  const multi = observe("pi", log(model, pi, pi, { ...model, modelId: "large" },
    { ...pi, id: "two", message: { ...pi.message, usage: { ...expected, reasoning: undefined } } }));
  assert.deepEqual(multi.attribution[0], { provider: "local", model: "small", ...expected });
  assert.equal(multi.attribution[1].reasoning, null);
  assert.equal(multi.toolCalls, 2);
  partial(multi);

  const keyless = { type: "message", message: pi.message };
  const repeated = observe("pi", log(model, keyless, keyless));
  assert.equal(repeated.attribution[0].totalTokens, 20);
  assert.equal(repeated.toolCalls, 1);
  assert.ok(repeated.coverage.reasons.includes("overlap"));
  const distinct = observe("pi", log(model, keyless, { ...keyless, timestamp: 2 }));
  assert.equal(distinct.attribution[0].totalTokens, 40);
  assert.ok(distinct.coverage.reasons.includes("overlap"));
  const toolOnly = { type: "message", id: "tool", message: { role: "assistant", content: pi.message.content } };
  const withTool = observe("pi", log(model, toolOnly, pi));
  assert.equal(withTool.toolCalls, 2);
  assert.ok(!withTool.coverage.reasons.includes("malformed"));
  for (const [file, code] of [[log(toolOnly), "unsupported_schema"], [log(), "empty"]]) {
    const noUsage = observe("pi", file, { sessionOrigin: "resumed" });
    assert.equal(noUsage.status, "unavailable");
    assert.equal(noUsage.diagnostics.code, code);
    assert.ok(noUsage.coverage.reasons.includes("resumed_boundary"));
    assert.ok(!noUsage.coverage.reasons.includes("malformed"));
  }

  const models = ["anthropic/claude-opus-5-5", "openai/gpt-5.3-codex"];
  const qualified = observe("pi", log(...models.flatMap((modelId, id) => [
    { ...model, modelId }, { ...pi, id },
  ])));
  assert.deepEqual(qualified.attribution.map(entry => entry.model), models);
  const tokenGrant = { ...grant, grant_id: "token-budget-train" };
  const build = observation => proof.buildUsageTelemetry({ grant: tokenGrant, wave,
    stages: [{ stage: "review", harness: "pi", observation }] });
  const labels = build(qualified);
  assert.equal(labels.grant_id, tokenGrant.grant_id);
  for (const invalid of ["/abs", "C:drive", "C:/fixture/file", "a\\b", "a/./b", "a/../b", "a//b",
    "a/", "a/sk-example", "a/github_pat_example"]) {
    const bad = structuredClone(labels);
    bad.stages[0].attribution[0].model = invalid;
    assert.throws(() => proof.validateUsageTelemetry(bad));
  }
  const collision = structuredClone(qualified);
  collision.attribution[0].model = "/first";
  collision.attribution[1].model = "/second";
  collision.attribution[0].reasoning = null;
  const merged = build(collision).stages[0];
  assert.deepEqual(merged.attribution, [{ provider: "local", model: "unknown", input: 20,
    output: 10, cacheWrite: 4, cacheRead: 6, reasoning: null, totalTokens: 40 }]);
  partial(merged);
  assert.ok(merged.coverage.reasons.includes("attribution"));

  const absent = path.join(root, "secret-file");
  for (const [file, code] of [[log(), "empty"], [log({ step_index: 1, source: "x", type: "y" }),
    "unsupported_schema"], [root, "unreadable"], [absent, "missing"]]) {
    const unavailable = observe("agy", file);
    assert.equal(unavailable.status, "unavailable");
    assert.equal(unavailable.diagnostics.code, code);
    assert.deepEqual(unavailable.attribution, []);
    assert.equal(unavailable.toolCalls, null);
  }
  const damaged = observe("claude", log(a, "{"));
  assert.ok(damaged.coverage.toolsPartial && damaged.coverage.tokensPartial);
  for (const limits of [{ lines: 1 }, { bytes: 1 }, { lineBytes: 2 }]) {
    assert.ok(observe("claude", claude, { limits }).coverage.limitExceeded);
  }
  const unsafe = observe("pi", log({ ...pi, message: { ...pi.message, provider: "sk-private",
    model: "/var/private" } }));
  const stages = [complete, agy, unsafe, observe("pi", absent)].map((observation, index) => ({
    stage: index ? "review" : "private prompt", harness: ["claude", "agy", "pi", "pi"][index],
    effort: "high", observation }));
  stages[3].observation.diagnostics.message = "private prompt";
  const telemetry = proof.buildUsageTelemetry({ grant, wave, stages });
  assert.doesNotMatch(JSON.stringify(telemetry), /private|secret-file|prompt/);
  assert.equal(telemetry.stages[3].status, "unavailable");
  assert.throws(() => proof.buildUsageTelemetry({ grant, wave, stages: Array(65).fill(stages[0]) }));
  proof.validateUsageTelemetry(telemetry);
  for (const mutate of [
    value => { value.stages[1].coverage.tokensPartial = false; },
    value => { value.stages[1].coverage.reasons = []; },
    value => { value.stages[3].diagnostics.message = "private"; },
    value => { value.stages[0].attribution[0].model = "../private"; },
    value => { value.stages = Array(65).fill(value.stages[0]); },
    value => { value.stages[0].attribution = Array(33).fill(value.stages[0].attribution[0]); },
  ]) {
    const invalid = structuredClone(telemetry);
    mutate(invalid);
    assert.throws(() => proof.validateUsageTelemetry(invalid));
  }
  const folder = proof.wavePath(directory, grant, wave);
  const recap = path.join(folder, "recap.json");
  const before = readFileSync(recap);
  assert.throws(() => proof.writeUsageTelemetry(directory, grant, wave + 1, telemetry));
  proof.writeUsageTelemetry(directory, grant, wave, telemetry);
  assert.throws(() => proof.writeUsageTelemetry(directory, grant, wave, telemetry));
  assert.deepEqual(JSON.parse(readFileSync(path.join(folder, "usage-telemetry.json"))), telemetry);
  assert.deepEqual(readFileSync(recap), before);
  const verified = proof.verifyRecap(directory, grant, claim, settlement);
  assert.deepEqual(Object.keys(verified).sort(), ("schema_version grant_sha256 wave claim_id handover_sha256 " +
    "outcome evidence_sha256 shipment_count shipped_ids shipment_receipts answers friction_miner pitfalls " +
    "next governance drift roi framework_relay_status relay_evidence").split(" ").sort());
  proof.validateRecap(verified, grant, claim, settlement);
}

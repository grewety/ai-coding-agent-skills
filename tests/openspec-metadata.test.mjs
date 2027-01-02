import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import { checkCandidate } from "../scripts/check-candidate.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync } from "node:fs";
import { cp, lstat, mkdir, mkdtemp, open, readFile, readdir, rename, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkPromotion } from "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs";
import { checkModifiedSpecSemantics } from "../scripts/spec-semantic-lint.mjs";
import { projectSpec } from "../scripts/project-openspec-spec.mjs";
import { checkArchiveProjection } from "../scripts/check-candidate-contracts.mjs";
import { validateMetadata } from "../scripts/validate-openspec-metadata.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const script = path.join(root, "scripts/validate-openspec-metadata.mjs");
const change = "example-01arz3ndektsv4rrffq69g5fav";
const proposalPath = `openspec/changes/${change}/proposal.md`;
const header = (artifact, extra = "") => `---\nmetadata_version: 1\nartifact: ${artifact}\n${artifact === "spec" ? "" : `change: ${change}\n`}${extra}---\n`;
const proposal = header("proposal", "github_issue: https://github.com/example/project/issues/40\n") + "# Proposal\n\n## Why\nA synthetic fixture.\n";
function invoke(repo, ...args) {
  const capture = mkdtempSync(path.join(os.tmpdir(), "openspec-metadata-cli-"));
  let stdout;
  let stderr;
  try {
    const output = path.join(capture, "stdout.txt");
    const errors = path.join(capture, "stderr.txt");
    stdout = openSync(output, "wx", 0o600);
    stderr = openSync(errors, "wx", 0o600);
    const result = spawnSync(process.execPath, [script, "--root", repo, ...args], { stdio: ["ignore", stdout, stderr] });
    assert.ifError(result.error);
    return { status: result.status, stdout: readFileSync(output, "utf8"), stderr: readFileSync(errors, "utf8") };
  } finally {
    if (stdout !== undefined) closeSync(stdout);
    if (stderr !== undefined) closeSync(stderr);
    rmSync(capture, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  }
}

const currentSpecs = path.join(root, "openspec", "specs");

function modifiedSpecFailures(before, after, {
  file = `openspec/changes/${change}/specs/example/spec.md`, name = "Example", preamble = "", ...options
} = {}) {
  const requirement = "\n\n### Requirement: " + name + "\n\n";
  const failures = [];
  const clean = checkModifiedSpecSemantics(
    "## Requirements" + requirement + before,
    preamble + "## MODIFIED Requirements" + requirement + after,
    file,
    { fail: message => failures.push(message), ...options },
  );
  assert.equal(clean, failures.length === 0);
  return failures.map(message => message.replace(file + ": " + name + ": ", ""));
}

test("modified requirements reject each newly introduced typographic quote", () => {
  const ascii = `The system SHALL keep the user's "label".`;
  for (const quote of ["\u2018", "\u2019", "\u201C", "\u201D"]) {
    assert.deepEqual(modifiedSpecFailures(ascii, ascii + quote), ["Introduced typographic quote: " + quote]);
  }
  const legacy = ascii.replace("'", "\u2019");
  assert.deepEqual(modifiedSpecFailures(legacy, legacy + "\u201D"), ["Introduced typographic quote: \u201D"]);
  assert.deepEqual(modifiedSpecFailures(legacy, legacy + " It SHALL keep the owner's label."), []);
});

test("modified scenarios preserve the blank line after the heading when present", () => {
  const heading = "#### Scenario: Preserve the label";
  const steps = `- **WHEN** a user submits a "label"\n- **THEN** the system SHALL keep the user's label.\n`;
  for (const newline of ["\n", "\r\n"]) {
    const spaced = (heading + "  \n \t\n" + steps).replaceAll("\n", newline);
    const compact = (heading + "\n" + steps).replaceAll("\n", newline);
    assert.deepEqual(modifiedSpecFailures(spaced, compact), ["Removed blank line after scenario heading: Preserve the label"]);
    assert.deepEqual(modifiedSpecFailures(spaced, heading + "\n\n" + steps), []);
    assert.deepEqual(modifiedSpecFailures(compact, compact), []);
  }
  const comment = "<!-- Fixture setup -->\n";
  assert.deepEqual(modifiedSpecFailures(heading + "\n\n" + comment + steps, heading + "\n" + comment + steps),
    ["Removed blank line after scenario heading: Preserve the label"]);
});

test("modified requirement formatting is enabled by default even at date-prefixed relative paths", () => {
  const file = "2026-12-12-active-change/specs/example/spec.md";
  const heading = "#### Scenario: Preserve the label";
  const before = heading + "\n\n- **THEN** the system SHALL keep the label.\n";
  const after = heading + "\n- **THEN** the system SHALL keep the \u201Clabel\u201D.\n";
  const expected = [
    "Introduced typographic quote: \u201C",
    "Introduced typographic quote: \u201D",
    "Removed blank line after scenario heading: Preserve the label",
  ];
  assert.deepEqual(modifiedSpecFailures(before, after, { file }), expected);
  for (const formatting of [true, 0, null, ""]) {
    assert.deepEqual(modifiedSpecFailures(before, after, { file, formatting }), expected);
  }
});

test("modified requirement statements preserve their normative keyword", () => {
  for (const [prior, introduced] of [["SHALL", "MUST"], ["MUST", "SHALL"]]) {
    const before = "The system " + prior + " retain the label `" + introduced + "`.";
    const after = "The system " + introduced + " retain the label.";
    const annotation = "<!-- switch-normative: Example -->";
    const expected = ["Introduced normative keyword " + introduced + "; use " + prior +
      " as in the base requirement or add " + annotation];
    assert.deepEqual(modifiedSpecFailures(before, after), expected);
    assert.deepEqual(modifiedSpecFailures(before, annotation + "\n\n" + after), []);
    const scenario = "\n\n#### Scenario: Log changes\n\n- **THEN** it logs changes.\n";
    assert.deepEqual(modifiedSpecFailures(before + scenario, after + scenario + annotation), expected);
    assert.deepEqual(modifiedSpecFailures(before + scenario, after + "\n\n" + annotation + scenario), []);
    assert.deepEqual(modifiedSpecFailures(before, annotation + "\n\n" + after,
      { name: "Example <!-- heading note -->" }), []);
    assert.deepEqual(modifiedSpecFailures(before, "<!-- switch-normative:  Example -->\n\n" + after), expected);
    assert.deepEqual(modifiedSpecFailures(before, after + " <!-- switch-normative: Other -->"), expected);
    for (const ticks of ["`", "``"]) {
      assert.deepEqual(modifiedSpecFailures(before, after + " " + ticks + annotation + ticks), expected);
    }
    assert.deepEqual(modifiedSpecFailures(before, after + " The system " + prior + " log changes.", { formatting: true }), expected);
    assert.deepEqual(modifiedSpecFailures(before, after, { formatting: false }), []);
    assert.deepEqual(modifiedSpecFailures(before, before + "\n\n#### Scenario: Log changes\n\n- **THEN** it " + introduced + " log changes."), []);
    assert.deepEqual(modifiedSpecFailures(before + " It " + introduced + " log changes.", after), []);
    assert.deepEqual(modifiedSpecFailures(before, before + " The label is ``" + introduced + "``."), []);
  }
});

test("a named normative switch in the delta preamble stays out of the projected spec", () => {
  const before = "The system MUST retain the label.";
  const after = "The system SHALL retain the label.";
  const annotation = "<!-- switch-normative: Example -->";
  const preamble = "# Delta\n\n" + annotation + "\n\n";
  assert.deepEqual(modifiedSpecFailures(before, after, { preamble }), []);
  assert.deepEqual(modifiedSpecFailures(before, after, { preamble: "<pre>example</pre>\n" + preamble }), []);
  const requirement = "## Requirements\n\n### Requirement: Example\n\n";
  const base = "# Example\n\n" + requirement + before + "\n";
  const delta = preamble + requirement.replace("## Requirements", "## MODIFIED Requirements") + after;
  assert.equal(projectSpec(base, delta, change, "example"), base.replace(before, after));
  for (const invalid of [
    annotation.replace("Example", "Other"), "`" + annotation + "`", "``" + annotation + "``",
    "```md\n" + annotation + "\n```", "~~~\n" + annotation + "\n~~~", "## Purpose\n" + annotation,
    "    " + annotation, "# Delta\n\n\texample\n    " + annotation,
    "<pre>" + annotation + "</pre>", '<PRE class="example">\n' + annotation + "\n</PRE>",
    "<pre\n class='example'>\n" + annotation + "\n</pre>",
  ]) {
    assert.deepEqual(modifiedSpecFailures(before, after, { preamble: invalid + "\n\n" }),
      ["Introduced normative keyword SHALL; use MUST as in the base requirement or add " + annotation]);
  }
});

test("preamble indentation starts code after headings and thematic breaks but continues paragraphs", () => {
  const annotation = "<!-- switch-normative: Example -->";
  const check = prefix => modifiedSpecFailures("It MUST log.", "It SHALL log.", {
    preamble: prefix + annotation + "\n\n",
  });
  const expected = ["Introduced normative keyword SHALL; use MUST as in the base requirement or add " + annotation];
  for (const boundary of ["# Preamble", "### Notes", "   ######\tNotes", "---", "***", "___", "- - -", "  *\t* * "]) {
    for (const indent of ["    ", "\t", "   \t", "    example\n    "]) {
      assert.deepEqual(check(boundary + "\n" + indent), expected, JSON.stringify({ boundary, indent }));
    }
  }
  for (const underline of ["=", "===", "-", "--", "---", "   == \t"]) {
    for (const indent of ["    ", "\t", "   \t", "    example\n    "]) {
      assert.deepEqual(check("Paragraph\n" + underline + "\n" + indent), expected, JSON.stringify({ underline, indent }));
    }
  }
  for (const paragraph of [
    "Normal prose", "#NoSpace", "####### Notes", "* - *", "\n===", "\n--", "Paragraph\n= =", "Paragraph\n\t===",
  ]) {
    assert.deepEqual(check(paragraph + "\n    "), [], paragraph);
  }
});

test("unclosed backticks cannot hide normative keywords or falsify only counts across lines", () => {
  const normative = ["Introduced normative keyword MUST; use SHALL as in the base requirement or add <!-- switch-normative: Example -->"];
  const only = ["Dropped 'only' in requirement body; restore it or add <!-- drop-only: Example -->"];
  for (const ticks of ["`", "``"]) {
    for (const gap of ["\n", "\n\n", "\r\n"]) {
      const code = ticks + "label" + ticks;
      const unclosed = "See " + ticks + "label." + gap;
      assert.deepEqual(modifiedSpecFailures("The system SHALL keep the label.",
        unclosed + "The system MUST keep " + code + "."), normative);
      assert.deepEqual(modifiedSpecFailures(unclosed + "The system SHALL keep only " + code + ".",
        "The system SHALL keep " + code + "."), only);
    }
    assert.deepEqual(modifiedSpecFailures("The system SHALL keep only the label.",
      "The system SHALL keep the label " + ticks + "MUST only" + ticks + "."), only);
  }
});

test("modified requirements preserve standalone only counts in each matched block", () => {
  const heading = "\n\n#### Scenario: Log changes\n\n";
  const before = "The system SHALL keep only the label and only its owner." +
    heading + "- **THEN** it logs ONLY changes.\n";
  const after = "The system SHALL keep only the label and its owner." +
    heading + "- **THEN** it logs changes.\n";
  const expected = [
    "Dropped 'only' in requirement body; restore it or add <!-- drop-only: Example -->",
    "Dropped 'only' in scenario Log changes; restore it or add <!-- drop-only: Log changes -->",
  ];
  assert.deepEqual(modifiedSpecFailures(before, after), expected);
  assert.deepEqual(modifiedSpecFailures(before, after, { formatting: true }), expected);
  assert.deepEqual(modifiedSpecFailures(before, after, { formatting: false }), []);
  assert.deepEqual(modifiedSpecFailures(before, after + "<!-- drop-only: Other -->"), expected);
  assert.deepEqual(modifiedSpecFailures(before, after + "<!-- drop-only: Example -->"), [expected[1]]);
  assert.deepEqual(modifiedSpecFailures(before, after + "<!-- drop-only: Log changes -->"), [expected[0]]);
  assert.deepEqual(modifiedSpecFailures(before, "<!-- drop-only: Example -->\n\n" + after + "<!-- drop-only: Log changes -->"), []);
  assert.deepEqual(modifiedSpecFailures(before, before.replace("ONLY", "only")), []);
  assert.deepEqual(modifiedSpecFailures(before, before.replace("ONLY changes", "onlyOnce changes")), [expected[1]]);
  assert.deepEqual(modifiedSpecFailures(before, after + "<!-- only --> and `only`"), expected);
  assert.deepEqual(modifiedSpecFailures(before, after + "`<!-- drop-only: Log changes -->`"), expected);
});

test("renamed scenario comments require an unambiguous match on both sides", () => {
  const heading = id => "Log <!-- " + id + " -->";
  const body = ids => ids.map(id => "#### Scenario: " + heading(id) + "\n\n- **THEN** log only changes.\n").join("");
  const failure = id => "Ambiguous renamed scenario heading: " + heading(id);
  assert.deepEqual(modifiedSpecFailures(body(["a", "b"]), body(["c", "d"])), [failure("a"), failure("b")]);
  assert.deepEqual(modifiedSpecFailures(body(["a", "b"]), body(["c"])), [failure("a"), failure("b")]);
  assert.deepEqual(modifiedSpecFailures(body(["a"]), body(["c", "d"])), [failure("a")]);
  assert.deepEqual(modifiedSpecFailures(body(["a"]), body(["c"])), []);
});

test("comment-distinguished scenarios need separate drop-only annotations", () => {
  const annotation = "<!-- drop-only: Log -->";
  for (const first of ["Log", "Log <!-- first -->"]) {
    const second = "Log <!-- second -->";
    const scenario = name => "#### Scenario: " + name + "\n\n- **THEN** it logs changes.\n";
    const after = scenario(first) + scenario(second);
    const before = after.replaceAll("logs changes", "logs only changes");
    const expected = [first, second].map(name => "Dropped 'only' in scenario " + name + "; restore it or add " + annotation);
    assert.deepEqual(modifiedSpecFailures(before, after), expected);
    assert.deepEqual(modifiedSpecFailures(before, after + annotation), [expected[0]]);
    assert.deepEqual(modifiedSpecFailures(before, scenario(first) + annotation + "\n" + scenario(second)), [expected[1]]);
  }
});

test("same-named requirements and scenarios each need their own drop-only annotation", () => {
  const requirement = "The system SHALL keep the label.\n\n";
  const annotation = "<!-- drop-only: Example -->\n";
  const expected = [
    "Dropped 'only' in requirement body; restore it or add <!-- drop-only: Example -->",
    "Dropped 'only' in scenario Example; restore it or add <!-- drop-only: Example -->",
  ];
  for (const name of ["Example", "Example <!-- requirement note -->"]) {
    for (const scenarioName of ["Example", "Example <!-- scenario note -->"]) {
      const scenario = "#### Scenario: " + scenarioName + "\n\n- **THEN** it logs changes.\n";
      const before = (requirement + scenario).replace("keep the", "keep only the").replace("logs changes", "logs only changes");
      assert.deepEqual(modifiedSpecFailures(before, annotation + requirement + scenario, { name }), [expected[1]]);
      assert.deepEqual(modifiedSpecFailures(before, requirement + scenario + annotation, { name }), [expected[0]]);
      assert.deepEqual(modifiedSpecFailures(before, annotation + requirement + scenario + annotation, { name }), []);
      assert.deepEqual(modifiedSpecFailures(before,
        requirement + "#### Scenario: Other\n\n" + annotation + scenario, { name }), expected);
    }
  }
});

test("explicit formatting opt-out keeps modified requirement semantics enforced", () => {
  const heading = "#### Scenario: Refresh the label";
  const dropped = "\n#### Scenario: Recover the label\n\n- **THEN** the system SHALL recover the label.\n";
  const before = heading + "\n\n- **THEN** the system SHALL refresh the label at least every 5 minutes.\n" + dropped;
  const unformatted = heading + "\n- **THEN** the system SHALL refresh the user\u2019s label at least every 5 minutes.\n";
  const options = { formatting: false };
  assert.deepEqual(modifiedSpecFailures(before, unformatted + dropped, options), []);
  assert.deepEqual(modifiedSpecFailures(before, unformatted.replace("at least every 5 minutes", ">= 5 minutes"), options), [
    "Dropped scenario: Recover the label",
    "Cadence inversion: 5m",
  ]);
});

test("modified requirements check spacing only for scenarios with matching base headings", () => {
  const step = "- **THEN** the system SHALL keep the label.\n";
  const retained = "#### Scenario: Retained\n\n" + step;
  const before = retained + "\n#### Scenario: Old name\n\n" + step;
  const after = retained + "\n#### Scenario: New name\n" + step + "\n#### Scenario: New case\n" + step;
  assert.deepEqual(modifiedSpecFailures(before, after), ["Dropped scenario: Old name"]);
  assert.deepEqual(modifiedSpecFailures(before, "<!-- drop-scenario: Old name -->\n\n" + after), []);
});

async function promotionFixture(t, existing = {}) {
  const { repo } = await fixture(t);
  const put = async (name, value) => {
    const file = path.join(repo, name);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, value);
  };
  const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8", windowsHide: true });
  const current = "openspec/specs/shared/spec.md";
  const delta = "openspec/changes/active/specs/shared/spec.md";
  const purpose = "Define how a shared report is produced.";
  const requirements = `### Requirement: Report

The tool SHALL produce a report.

#### Scenario: Creation
- **WHEN** a user runs the tool
- **THEN** the report exists

#### Scenario: Retry
- **WHEN** the user retries
- **THEN** the report is replaced
`;
  const source = `# Spec Delta

## Purpose

${purpose}

## ADDED Requirements

${requirements}`;
  const expected = `---
metadata_version: 1
artifact: spec
capability: shared
---
# shared Specification

## Purpose

${purpose}

## Requirements

${requirements}`;
  const other = "openspec/changes/other/specs/shared/spec.md";
  if (existing.archive) {
    await put(".gitattributes", "*.md text eol=lf\n");
    if (!existing.initial) await put(current, expected.replace("produce a report", "produce a draft"));
    await put(delta, existing.initial ? source : source.replace("ADDED", "MODIFIED"));
    await put(other, source.replace("Requirement: Report", "Requirement: Follow-up"));
  }
  if (existing.other) await put(other, source);
  if (existing.current) await put(current, "Old spec");
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", ".");
  const commit = () => git("-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", "commit", "--quiet", "--allow-empty", "-m", "Fixture");
  commit();
  const base = git("rev-parse", "HEAD").trim();
  if (!existing.archive) await put(delta, source);
  await put(current, expected);
  const check = async () => {
    const result = await checkCandidate({ repo, base, skipBuild: true, skipOpenspec: true, skipHermes: true });
    assert.equal(result.checks.find(item => item.name === "repository")?.status, "passed");
    return result.checks.find(item => item.name === "main_spec_edits")?.status;
  };
  return { repo, put, git, commit, delta, current, other, source, expected, purpose, check };
}

test("exact new spec promotion passes before staging, staged and committed", async t => {
  const { git, check, commit } = await promotionFixture(t);
  assert.equal(await check(), "passed");
  git("add", ".");
  assert.equal(await check(), "passed");
  commit();
  assert.equal(await check(), "passed");
});

test("new spec promotion rejects existing specs and competing active sources", async t => {
  for (const existing of [{ current: true }, { other: true }]) {
    const { check } = await promotionFixture(t, existing);
    assert.equal(await check(), "failed");
  }
  const { put, check, source, other } = await promotionFixture(t);
  await put(other, source);
  assert.equal(await check(), "failed");
});

test("new spec promotion requires every byte of the stamped current spec", async t => {
  const { put, check, current, expected, purpose } = await promotionFixture(t);
  for (const value of [
    expected.replace("metadata_version: 1", "metadata_version: 2"),
    expected.replace("artifact: spec", "artifact: design"),
    expected.replace("capability: shared", "capability: different"),
    expected.replace("# shared", "# different"),
    expected.replace(purpose, "Describe a different result."),
    expected.split("#### Scenario: Retry")[0],
    expected.replace("is replaced", "is retained"),
    expected + "Extra text\n",
    expected.slice(0, -1),
  ]) {
    await put(current, value);
    assert.equal(await check(), "failed");
  }
});

test("new spec promotion rejects matching malformed sources and postimages", async t => {
  const { put, check, current, delta, expected, source, purpose } = await promotionFixture(t);
  for (const [before, after] of [
    [purpose, ""], [purpose, "TBD - update later."],
    ["The tool SHALL", "The tool may"],
    ["#### Scenario: Retry", "#### Scenario: Creation"],
    ["- **WHEN** a user runs the tool", "- **AND** a user runs the tool"],
    ["- **THEN** the report exists", "- **THEN** "],
    ["- **THEN** the report is replaced", ""],
    ["### Requirement: Report", "## MODIFIED Requirements\n\n### Requirement: Report"],
    ["### Requirement: Report", "## ADDED Requirements\n\n### Requirement: Report"],
    ["#### Scenario: Retry", "### Requirement: Report\n\nThe tool SHALL retry.\n\n#### Scenario: Retry"],
  ]) {
    await put(delta, source.replace(before, after));
    await put(current, expected.replace(before, after));
    assert.equal(await check(), "failed", after);
  }
  await put(delta, source.replace("ADDED", "REMOVED"));
  await put(current, expected);
  assert.equal(await check(), "failed");
  const invalid = Buffer.from(source);
  invalid[source.indexOf("user")] = 0xff;
  await put(delta, invalid);
  await put(current, expected.replace("user", "\uFFFDser"));
  assert.equal(await check(), "failed");
});

test("new spec promotion rejects linked ancestors and linked files", async t => {
  for (const name of ["delta", "current"]) {
    const fixture = await promotionFixture(t);
    const file = path.join(fixture.repo, fixture[name]);
    const parent = path.dirname(file);
    const target = path.join(fixture.repo, "alias");
    await rename(parent, target);
    await symlink(target, parent, "junction");
    assert.equal(await fixture.check(), "failed", name + " ancestor");
    await rm(parent);
    await rename(target, parent);
    await rename(file, target);
    try {
      await symlink(target, file, "file");
    } catch (error) {
      if (process.platform !== "win32" || error.code !== "EPERM") throw error;
      t.diagnostic("Windows denied file symlinks. Junction rejection verified.");
      continue;
    }
    assert.equal(await fixture.check(), "failed", name + " file");
  }
});

test("new spec promotion rejects invalid capability identity even when paths agree", async t => {
  const { put, check, current, delta, expected, source } = await promotionFixture(t);
  await put(delta.replace("/shared/", "/123/"), source);
  await put(current.replace("/shared/", "/123/"), expected.replace("capability: shared", "capability: 123")
    .replace("# shared", "# 123"));
  assert.equal(await check(), "failed");
});

test("same-capability archive admits only the verified move with an unchanged active sibling", async t => {
  const { repo, put, git, commit, delta, current, other, source, expected, check } = await promotionFixture(t, { archive: true });
  const archived = delta.replace("/active/", "/archive/2027-01-01-active/");
  const moved = source.replace("ADDED", "MODIFIED");
  assert.equal(await check(), "failed", "direct edit");
  await put(archived, moved);
  assert.equal(await check(), "failed", "copy");
  git("rm", "--quiet", delta);
  await put(archived, moved + "\n");
  assert.equal(await check(), "failed", "modified archive");
  await put(archived, moved);
  await put(current, expected + "Unrelated edit\n");
  assert.equal(await check(), "failed", "unrelated edit");
  await put(current, expected);
  await put(other, source);
  assert.equal(await check(), "failed", "changed sibling");
  await put(other, source.replace("Requirement: Report", "Requirement: Follow-up"));
  assert.equal(await check(), "passed", "worktree move");
  await put(other, source.replace("Requirement: Report", "Requirement: Follow-up").replaceAll("\n", "\r\n"));
  assert.equal(await check(), "failed", "Git-normalized sibling with different bytes");
  await put(other, source.replace("Requirement: Report", "Requirement: Follow-up"));
  const unrelated = archived.replace("01-active", "01-unrelated");
  await rm(path.join(repo, archived));
  await put(unrelated, moved);
  assert.equal(await check(), "failed", "unrelated archive");
  await rm(path.join(repo, unrelated));
  await put(archived, moved);
  git("add", ".");
  commit();
  assert.equal(await check(), "passed", "committed move");
  await put(archived.replace("01-active", "02-active"), moved);
  assert.equal(await check(), "failed", "ambiguous archive");
});

test("regular files directly under specs can be staged and committed", async t => {
  const { put, git, commit, check } = await promotionFixture(t);
  await put("openspec/specs/README.md", "# Specifications\n");
  git("add", ".");
  assert.equal(await check(), "passed");
  commit();
  assert.equal(await check(), "passed");
});

test("initial archive with an unchanged sibling requires an exact move", async t => {
  const { repo, put, git, commit, check, delta, source } =
    await promotionFixture(t, { archive: true, initial: true });
  const archived = delta.replace("/active/", "/archive/2027-01-01-active/");
  await put(archived, source);
  assert.equal(await check(), "failed", "copy");
  await rm(path.join(repo, delta));
  await put(archived, source + "\n");
  assert.equal(await check(), "failed", "modified move");
  await put(archived, source);
  assert.equal(await check(), "passed", "unstaged move");
  git("add", ".");
  assert.equal(await check(), "passed", "staged move");
  commit();
  assert.equal(await check(), "passed", "committed move");
});

for (const stage of ["index", "HEAD"]) {
  for (const target of ["current", "delta", "other", "archived"]) {
    test(`clean worktree cannot conceal a conflicting ${stage} ${target}`, async t => {
      const fixture = await promotionFixture(t, { archive: target === "archived", initial: true });
      const { git, repo, put, commit, check, delta, source, expected } = fixture;
      const file = target === "archived" ? delta.replace("/active/", "/archive/2027-01-01-active/") : fixture[target];
      if (target === "archived") await rm(path.join(repo, delta));
      const bytes = target === "current" ? expected : source;
      await put(file, bytes.replace("produce a report", "produce a draft"));
      git("add", ".");
      if (stage === "HEAD") commit();
      if (target === "other") await rm(path.join(repo, file));
      else await put(file, bytes);
      if (stage === "HEAD") git("add", ".");
      assert.equal(await check(), "failed");
    });
  }

  for (const file of ["openspec/specs/linked", "openspec/changes/other"]) {
    test(`promotion rejects materialized ${stage} link at ${file}`, async t => {
      const { git, repo, put, commit, check } = await promotionFixture(t);
      git("config", "core.symlinks", "false");
      await put("openspec/changes/README.md", "Active changes");
      git("add", ".");
      if (stage === "HEAD") commit();
      assert.equal(await check(), "passed");

      await put(file, file.startsWith("openspec/specs/") ? "shared" : "active");
      const blob = git("hash-object", "-w", file).trim();
      git("update-index", "--add", "--cacheinfo", "120000", blob, file);
      git("checkout-index", "--force", file);
      assert.ok((await lstat(path.join(repo, file))).isFile());
      if (stage === "HEAD") {
        commit();
        git("update-index", "--cacheinfo", "100644", blob, file);
      }
      assert.equal(await check(), "failed");
    });
  }

  test(`new spec promotion rejects ${stage} link modes even with regular worktree files`, async t => {
    for (const role of ["delta", "current", "delta ancestor", "current ancestor"]) {
      const fixture = await promotionFixture(t);
      const { git, commit, check } = fixture;
      git("config", "core.symlinks", "false");
      const leaf = fixture[role.split(" ")[0]];
      const file = role.endsWith("ancestor") ? path.posix.dirname(leaf) : leaf;
      const blob = git("hash-object", "-w", leaf).trim();
      git("update-index", "--add", "--cacheinfo", "120000", blob, file);
      if (stage === "HEAD") {
        commit();
        if (file === leaf) git("update-index", "--cacheinfo", "100644", blob, file);
        else git("add", "-A", file);
        assert.match(git("ls-files", "--stage", leaf), /^100644 /);
      }
      assert.equal(await check(), "failed", role);
    }
  });
}

test("new spec promotion accepts AND only after WHEN and THEN with nonempty text", async t => {
  const { put, current, delta, source, expected, check } = await promotionFixture(t);
  const bullet = "- **THEN** the report exists";
  const continuation = "- **AND** it is readable";
  for (const [replacement, status] of [
    [[bullet, continuation], "passed"],
    [[bullet, continuation, "- **AND** the owner can edit it"], "passed"],
    [[continuation, bullet], "failed"],
    [[bullet, "- **WHEN** a user retries"], "failed"],
    [[bullet, bullet], "failed"],
    [[bullet, "- **AND**"], "failed"],
    [[bullet, "- AND it is readable"], "failed"],
  ]) {
    await put(delta, source.replace(bullet, replacement.join("\n")));
    await put(current, expected.replace(bullet, replacement.join("\n")));
    assert.equal(await check(), status, replacement.join(" "));
  }
});

test("promotion checks added and modified requirements against synthetic current specs", () => {
  const capability = "example";
  const current = header("spec", "capability: example\n") + "# Example\n\n### Requirement: Added\nAdded body.\n\n### Requirement: Modified\nModified body.\n";
  for (const [action, name, body] of [["ADDED", "Added", "Added body."], ["MODIFIED", "Modified", "Modified body."]]) {
    const delta = `## ${action} Requirements\n\n### Requirement: ${name}\n${body}\n`;
    assert.equal(checkPromotion({ capability, delta, current }), 1);
    assert.throws(() => checkPromotion({ capability, delta, current: current.replace(`### Requirement: ${name}`, `### Requirement: Missing ${name}`) }), /missing or differs/);
    assert.throws(() => checkPromotion({ capability, delta, current: current.replace(body, "Drifted body.") }), /missing or differs/);
  }
});

test("current specs fit review exports", async () => {
  const capability = "openspec-integration";
  const files = (await readdir(currentSpecs, { recursive: true })).filter((name) => path.basename(name) === "spec.md");
  assert.ok(files.includes(path.join(capability, "spec.md")));
  for (const name of files) {
    const limit = name === path.join(capability, "spec.md") ? 63_488 : 65_536;
    assert.ok((await readFile(path.join(currentSpecs, name))).length <= limit, name);
  }
});

async function fixture(t) {
  const repo = await mkdtemp(path.join(os.tmpdir(), "openspec-metadata-"));
  t.after(() => rm(repo, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const files = {
    [proposalPath]: proposal,
    [`openspec/changes/${change}/design.md`]: header("design") + "# Design\nA fixture.\n",
    [`openspec/changes/${change}/tasks.md`]: header("tasks") + "# Tasks\n- [ ] 1.1 Verify\n",
    [`openspec/changes/${change}/specs/nested/example/spec.md`]: "## ADDED Requirements\n",
    "openspec/specs/nested/example/spec.md": header("spec", "capability: nested/example\n") + "# Example\n",
  };
  for (const [relative, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(repo, relative)), { recursive: true });
    await writeFile(path.join(repo, relative), content);
  }
  return { repo, files };
}

test("oversized configuration and Markdown reads identify the repository path", async t => {
  for (const relative of [`openspec/changes/${change}/.openspec.yaml`, proposalPath]) {
    const { repo } = await fixture(t);
    const file = await open(path.join(repo, relative), "w");
    try { await file.truncate(64 * 1024 * 1024 + 1); }
    finally { await file.close(); }
    await assert.rejects(validateMetadata({ root: repo }), error => {
      assert.equal(error.message, `${relative}: Unsafe or oversized artifact`);
      assert.ok(error.stack.includes(error.message));
      assert.ok(error.cause instanceof Error);
      assert.equal(error.cause.message, "Unsafe or oversized artifact");
      return true;
    });
  }
});

test("metadata reads preserve non-Error failures and qualify the path", async t => {
  const { repo } = await fixture(t);
  for (const cause of [null, undefined, "denied", 42, {}, { code: "EIO", message: "broken" }]) {
    let relative;
    const read = async file => {
      relative = path.relative(repo, file).split(path.sep).join("/");
      throw cause;
    };
    await assert.rejects(validateMetadata({ root: repo, read }), error => {
      assert.equal(error.message, `${relative}: ${cause?.message ?? String(cause)}`);
      assert.equal(error.cause, cause);
      assert.equal(error.code, cause?.code);
      return true;
    });
  }
});

test("invalid UTF-8 identifies the active change configuration", async t => {
  const { repo } = await fixture(t);
  const relative = `openspec/changes/${change}/.openspec.yaml`;
  await writeFile(path.join(repo, relative), Buffer.from([0xff]));
  await assert.rejects(validateMetadata({ root: repo }), error => {
    assert.equal(error.message, `${relative}: expected valid UTF-8`);
    assert.ok(error.stack.includes(error.message));
    assert.ok(error.cause instanceof TypeError);
    assert.equal(error.cause.code, "ERR_ENCODING_INVALID_ENCODED_DATA");
    assert.equal(error.code, error.cause.code);
    return true;
  });
});

test("only active top-level issue keys require migration to x-issue", async t => {
  const { repo } = await fixture(t);
  const active = path.join(repo, "openspec/changes", change, ".openspec.yaml");
  const archived = path.join(repo, "openspec/changes/archive/2026-12-01-previous");
  await mkdir(archived, { recursive: true });
  await writeFile(path.join(archived, ".openspec.yaml"), "issue: 123\n");
  await writeFile(active, "schema: spec-driven\nissue: 123\n");
  await assert.rejects(validateMetadata({ root: repo }), /\.openspec\.yaml:.*issue.*x-issue/);
  await writeFile(active, "schema: spec-driven\nx-issue: 123\nx-details:\n  issue: 456\n");
  await validateMetadata({ root: repo });
});

test("repository native artifacts follow the metadata contract", () => {
  const result = invoke(root);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(JSON.parse(result.stdout).files.length > 0);
});

test("metadata checker validates every native artifact without writes", async (t) => {
  const { repo, files } = await fixture(t);
  const result = invoke(repo, "--require-issue");
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(output.ok, true);
  assert.equal(output.files.length, Object.keys(files).length);
  for (const [relative, content] of Object.entries(files)) assert.equal(await readFile(path.join(repo, relative), "utf8"), content);
});

test("scenario lint accepts plain and bold bullets and ignores fenced examples and archived deltas", async (t) => {
  const { repo, files } = await fixture(t);
  const scenario = [
    "### Requirement: Example",
    "The fixture SHALL work",
    "when inputs are valid",
    "and prerequisites are present.",
    "#### Scenario: Example",
    "- WHEN the example runs",
    "- THEN it returns",
    "- AND the process exits",
    "- **WHEN** the bold example runs",
    "- **THEN** it returns",
    "- **AND** the process exits",
    "  and the output is retained as part of the same bullet",
    "",
    "  ````markdown",
    "WHEN example text is fenced",
    "* WHEN: fenced alternative list marker",
    "```",
    "**THEN** a shorter marker leaves the fence open",
    "~~~~",
    "AND the other marker leaves it open too",
    "  ````",
    "~~~text",
    "**WHEN** a tilde example is fenced",
    "THEN it is ignored",
    "+ **THEN**: this malformed example is ignored too",
    "**AND** the tilde fence closes",
    "~~~~",
    "- THEN a scenario bullet follows",
    "",
  ].join("\r\n");
  for (const [relative, content] of Object.entries(files).filter(([relative]) => relative.endsWith("/spec.md"))) {
    await writeFile(path.join(repo, relative), content + scenario);
  }
  const archived = "openspec/changes/archive/2026-03-10-historical/specs/example/spec.md";
  await mkdir(path.dirname(path.join(repo, archived)), { recursive: true });
  await writeFile(path.join(repo, archived), "when historical syntax is used\n**THEN**: it stays valid\n1. AND it remains indexed\n");
  const result = await validateMetadata({ root: repo });
  assert.ok(result.files.includes(archived));
});

test("scenario lint ignores requirement prose before and after a scenario", async (t) => {
  const { repo, files } = await fixture(t);
  const source = [
    "### Requirement: Operator instructions",
    "1. When the operator opens the page, read the status.",
    "When: after reviewing the prior result.",
    "* WHEN a prerequisite is listed here.",
    "+ **THEN**: this remains prose.",
    "#### Scenario: Operator checks status",
    "- **WHEN** the operator opens the page",
    "- **THEN** the page shows the current status",
    "### Requirement: Operator follow-up",
    "2) **WHEN** reporting the result, include the status.",
    "THEN use the value shown on the page.",
    "**AND** retain the original result.",
    "",
  ].join("\n");
  for (const [relative, content] of Object.entries(files).filter(([relative]) => relative.endsWith("/spec.md"))) {
    await writeFile(path.join(repo, relative), content + source);
  }
  await validateMetadata({ root: repo });
});

test("scenario lint rejects dash bullets without a space", async (t) => {
  const { repo, files } = await fixture(t);
  for (const [relative, content] of Object.entries(files).filter(([relative]) => relative.endsWith("/spec.md"))) {
    const file = path.join(repo, relative);
    for (const [bullet, keyword] of [["-WHEN", "WHEN"], ["-**WHEN**", "WHEN"], ["-THEN", "THEN"], ["-AND", "AND"]]) {
      await writeFile(file, content + `#### Scenario: Example\n${bullet} the fixture runs\n`);
      await assert.rejects(validateMetadata({ root: repo }), {
        message: `${relative}:${content.split("\n").length + 1}: ${keyword} scenario line must use a '- ' list bullet and an unsuffixed keyword`,
      }, bullet);
    }
    await writeFile(file, content);
  }
});

test("scenario lint rejects missing bullets, alternative markers and colon suffixes in current specs and active deltas", async (t) => {
  const { repo, files } = await fixture(t);
  const invalid = [
    ["* WHEN", "WHEN"], ["+ THEN", "THEN"], ["1. AND", "AND"], ["2) **WHEN**", "WHEN"], ["1. When", "WHEN"],
    ["**WHEN**:", "WHEN"], ["WHEN:", "WHEN"], ["- **WHEN**:", "WHEN"], ["- WHEN:", "WHEN"],
    ...["WHEN", "THEN", "AND"].flatMap(keyword => [
      [keyword, keyword], [`**${keyword}**`, keyword], [keyword.toLowerCase(), keyword],
    ]),
  ];
  for (const [relative, content] of Object.entries(files).filter(([relative]) => relative.endsWith("/spec.md"))) {
    const file = path.join(repo, relative);
    const prefix = content + "#### Scenario: Example\n~~~text\nWHEN an example is fenced\n~~~\n";
    for (const [token, keyword] of invalid) {
      await writeFile(file, `${prefix}  ${token} malformed clause\n`);
      await assert.rejects(validateMetadata({ root: repo }), {
        message: `${relative}:${prefix.split("\n").length}: ${keyword} scenario line must use a '- ' list bullet and an unsuffixed keyword`,
      }, token);
    }
    await writeFile(file, `${prefix}- WHEN the fixture runs\nthen an unbulleted clause starts\n`);
    await assert.rejects(validateMetadata({ root: repo }), /THEN scenario line must use a '- ' list bullet/);
    await writeFile(file, content);
  }
});

test("intent-driven ADR manifests carry exact identity across archive moves", async (t) => {
  const { repo } = await fixture(t);
  const active = path.join(repo, "openspec", "changes", change);
  const file = path.join(active, "adr.md");
  const source = header("adr") + "# ADR Review Manifest\n";
  await writeFile(path.join(repo, "AGENTS.md"), "<!-- openspec-intent-adr: staged-v1 -->\n");
  await writeFile(path.join(repo, "openspec", "config.yaml"), "schema: intent-driven\n");
  const invalid = (pattern, ...args) => {
    const result = invoke(repo, ...args);
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stderr, pattern);
  };
  await writeFile(file, "# ADR Review Manifest\n");
  invalid(/missing YAML frontmatter/, "--require-issue");
  await writeFile(file, source);
  assert.ok(JSON.parse(invoke(repo, "--require-issue").stdout).files.includes(`openspec/changes/${change}/adr.md`));
  await writeFile(file, source.replace(change, "different-change"));
  invalid(/change must match/);
  await writeFile(file, header("adr", "github_issue: null\n") + "# ADR Review Manifest\n");
  invalid(/unexpected field github_issue/);
  await writeFile(file, source);
  const archived = path.join(path.dirname(active), "archive", "2026-03-10-" + change);
  await mkdir(path.dirname(archived), { recursive: true });
  await rename(active, archived);
  await writeFile(path.join(repo, "openspec", "config.yaml"), "schema: spec-driven\n");
  assert.deepEqual(await readFile(path.join(archived, "adr.md"), "utf8"), source);
  assert.ok(JSON.parse(invoke(repo, "--require-issue").stdout).files.some((entry) => entry.includes("/archive/") && entry.endsWith("/adr.md")));
  await writeFile(path.join(archived, "adr.md"), source.replace(change, "different-change"));
  invalid(/change must match/);
});

test("legacy supplemental ADRs are outside the metadata inventory before and after archive", async (t) => {
  const { repo } = await fixture(t);
  const active = path.join(repo, "openspec", "changes", change);
  const plain = "# Historical architecture note\n";
  const file = path.join(active, "adr.md");
  await writeFile(file, plain);
  await writeFile(path.join(repo, "openspec", "config.yaml"), "schema: intent-driven\n");
  assert.ok(JSON.parse(invoke(repo, "--require-issue").stdout).files.every((entry) => !entry.endsWith("/adr.md")));
  await writeFile(path.join(repo, "AGENTS.md"), "<!-- openspec-intent-adr: staged-v1 -->\n");
  await writeFile(path.join(active, ".openspec.yaml"), "schema: spec-driven\n");
  assert.ok(JSON.parse(invoke(repo, "--require-issue").stdout).files.every((entry) => !entry.endsWith("/adr.md")));
  const archived = path.join(path.dirname(active), "archive", "2026-03-10-" + change);
  await mkdir(path.dirname(archived), { recursive: true });
  await rename(active, archived);
  assert.ok(JSON.parse(invoke(repo, "--require-issue").stdout).files.every((entry) => !entry.endsWith("/adr.md")));
  assert.equal(await readFile(path.join(archived, "adr.md"), "utf8"), plain);
});

test("draft issue null is explicit and approval readiness requires a real URL shape", async (t) => {
  const { repo } = await fixture(t);
  await writeFile(path.join(repo, proposalPath), proposal.replace("https://github.com/example/project/issues/40", "null"));
  assert.equal(invoke(repo).status, 0);
  const pending = invoke(repo, "--require-issue");
  assert.equal(pending.status, 1);
  assert.match(pending.stderr, /github_issue.*required/);
});

test("archive moves retain exact identity and remain indexed at their new paths", async (t) => {
  const { repo, files } = await fixture(t);
  await writeFile(path.join(repo, proposalPath), proposal.replace("https://github.com/example/project/issues/40", "null"));
  const archived = `openspec/changes/archive/2026-10-30-${change}`;
  await mkdir(path.join(repo, "openspec/changes/archive"));
  await rename(path.join(repo, `openspec/changes/${change}`), path.join(repo, archived));
  const result = invoke(repo, "--require-issue");
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(output.files.length, Object.keys(files).length);
  assert.ok(output.files.includes(`${archived}/proposal.md`));
  await writeFile(path.join(repo, archived, "proposal.md"), proposal.replace(`change: ${change}`, `change: 2026-10-30-${change}`));
  assert.equal(invoke(repo).status, 1);
});

test("native artifacts directly under archive are invalid layouts, not a change named archive", async (t) => {
  const { repo } = await fixture(t);
  await mkdir(path.join(repo, "openspec/changes/archive"), { recursive: true });
  const stray = {
    "proposal.md": header("proposal", "github_issue: null\n") + "# Proposal\nA stray archive-root artifact.\n",
    "design.md": header("design") + "# Design\nA stray archive-root artifact.\n",
    "tasks.md": header("tasks") + "# Tasks\n- [ ] 1.1 Stray\n",
  };
  for (const [name, content] of Object.entries(stray)) {
    const target = path.join(repo, "openspec/changes/archive", name);
    await writeFile(target, content);
    const result = invoke(repo);
    assert.equal(result.status, 1, `${name} directly under archive must not be accepted`);
    assert.match(result.stderr, /archive\/[a-z]+\.md.*(?:archive layout|dated change)/, result.stderr);
    await rm(target);
  }
  // Supporting Markdown outside native artifact paths is not governed by this schema.
  const nested = path.join(repo, "openspec/changes/archive/2026-10-30-other-change/notes/proposal.md");
  await mkdir(path.dirname(nested), { recursive: true });
  await writeFile(nested, stray["proposal.md"]);
  const deep = invoke(repo);
  assert.equal(deep.status, 0, deep.stderr);
  // A dated archive entry that is a file rather than a directory is malformed too.
  await rm(path.join(repo, "openspec/changes/archive"), { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  await mkdir(path.join(repo, "openspec/changes/archive"));
  await writeFile(path.join(repo, "openspec/changes/archive/2026-10-30-stray"), "not a directory\n");
  const truncated = invoke(repo);
  assert.equal(truncated.status, 1);
  assert.match(truncated.stderr, /archive layout/);
});

test("one change identity may exist in exactly one active or dated archive location", async (t) => {
  const { repo } = await fixture(t);
  const archive = "openspec/changes/archive";
  await mkdir(path.join(repo, archive), { recursive: true });
  // Same identity active and archived is ambiguous, so both are refused.
  await cp(path.join(repo, `openspec/changes/${change}`), path.join(repo, archive, `2026-10-30-${change}`), { recursive: true });
  let result = invoke(repo);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /duplicate change identity/);
  // Two dated archives of the same identity are refused as well.
  await rm(path.join(repo, `openspec/changes/${change}`), { recursive: true, maxRetries: 6, retryDelay: 50 });
  await cp(path.join(repo, archive, `2026-10-30-${change}`), path.join(repo, archive, `2026-10-29-${change}`), { recursive: true });
  result = invoke(repo);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /duplicate change identity/);
  await rm(path.join(repo, archive, `2026-10-29-${change}`), { recursive: true, maxRetries: 6, retryDelay: 50 });
  // Empty duplicate directories still claim the identity, so they are refused too.
  await mkdir(path.join(repo, `openspec/changes/${change}`));
  result = invoke(repo);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /duplicate change identity/);
  await rm(path.join(repo, `openspec/changes/${change}`), { recursive: true, maxRetries: 6, retryDelay: 50 });
  await mkdir(path.join(repo, archive, `2026-10-28-${change}`));
  result = invoke(repo);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /duplicate change identity/);
  await rm(path.join(repo, archive, `2026-10-28-${change}`), { recursive: true, maxRetries: 6, retryDelay: 50 });
  assert.equal(invoke(repo, "--require-issue").status, 0, "a single dated archive move remains valid");
});

test("legacy unsuffixed change names stay valid while active and after an archive move", async (t) => {
  const { repo } = await fixture(t);
  const legacy = "legacy-change";
  const legacyHeader = (artifact, extra = "") => `---\nmetadata_version: 1\nartifact: ${artifact}\n${artifact === "spec" ? "" : `change: ${legacy}\n`}${extra}---\n`;
  const legacyDir = `openspec/changes/${legacy}`;
  await mkdir(path.join(repo, legacyDir, "specs/legacy"), { recursive: true });
  await writeFile(path.join(repo, legacyDir, "proposal.md"), legacyHeader("proposal", "github_issue: https://github.com/example/project/issues/41\n") + "# Proposal\nLegacy name.\n");
  await writeFile(path.join(repo, legacyDir, "design.md"), legacyHeader("design") + "# Design\nLegacy.\n");
  await writeFile(path.join(repo, legacyDir, "tasks.md"), legacyHeader("tasks") + "# Tasks\n- [ ] 1.1 Legacy\n");
  await writeFile(path.join(repo, legacyDir, "specs/legacy/spec.md"), "## ADDED Requirements\n");
  assert.equal(invoke(repo, "--require-issue").status, 0);
  await mkdir(path.join(repo, "openspec/changes/archive"), { recursive: true });
  await rename(path.join(repo, legacyDir), path.join(repo, "openspec/changes/archive/2026-10-30-legacy-change"));
  const archived = invoke(repo, "--require-issue");
  assert.equal(archived.status, 0, archived.stderr);
  assert.ok(JSON.parse(archived.stdout).files.includes("openspec/changes/archive/2026-10-30-legacy-change/proposal.md"));
});

test("opt-in upstream probe runs scratch controls offline", { skip: process.platform !== "linux" }, async (t) => {
  const scratch = await mkdtemp(path.join(os.tmpdir(), "openspec-offline-"));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const probe = path.join(root, "tests/openspec-cli-compatibility.mjs");
  const capturePath = path.join(scratch, "output");
  const capture = await open(capturePath, "wx");
  let result;
  try {
    result = spawnSync(process.execPath, [probe, "--offline-controls"], {
      // Collect the compatibility CLI itself. It isolates its strict child probes.
      env: { TMPDIR: scratch },
      stdio: ["ignore", capture.fd, capture.fd],
      timeout: 30_000,
    });
  } finally {
    await capture.close();
  }
  const output = await readFile(capturePath, "utf8");
  assert.ifError(result.error);
  assert.equal(result.status, 0, output);
  assert.match(output, /PASS offline controls/);
});

test("checker fails closed on empty sources, symlinks, invalid UTF-8 and malformed paths", async (t) => {
  const { repo } = await fixture(t);
  await writeFile(path.join(repo, proposalPath), Buffer.concat([Buffer.from(proposal), Buffer.from([0xff])]));
  assert.equal(invoke(repo).status, 1, "Invalid UTF-8 must not be replaced silently");
  await rm(path.join(repo, proposalPath));
  await writeFile(path.join(repo, "outside.md"), proposal);
  await symlink(path.join(repo, "outside.md"), path.join(repo, proposalPath));
  assert.equal(invoke(repo).status, 1);
  await rm(path.join(repo, proposalPath));
  await rename(path.join(repo, `openspec/changes/${change}`), path.join(repo, "openspec/changes/Bad Name"));
  assert.equal(invoke(repo).status, 1);
  await rm(path.join(repo, "openspec"), { recursive: true, maxRetries: 6, retryDelay: 50 });
  await mkdir(path.join(repo, "openspec"));
  assert.equal(invoke(repo).status, 1, "Empty inventory is not successful validation");
  await rm(path.join(repo, "openspec"), { recursive: true, maxRetries: 6, retryDelay: 50 });
  assert.equal(invoke(repo).status, 1);
});

test("repository metadata policy rejects frontmatter on otherwise native delta specs", async (t) => {
  const { repo } = await fixture(t);
  const { validateMetadata } = await import("../scripts/validate-openspec-metadata.mjs");
  const relative = `openspec/changes/${change}/specs/nested/example/spec.md`;
  assert.ok((await validateMetadata({ root: repo })).files.includes(relative));
  await writeFile(path.join(repo, relative), header("delta-spec", "capability: nested/example\n") + "## ADDED Requirements\n");
  await assert.rejects(validateMetadata({ root: repo }), /delta spec must not have frontmatter by repository policy/);
});

test("CLI rejects duplicate options and missing values", async (t) => {
  const { repo } = await fixture(t);
  for (const args of [["--root", repo], ["--require-issue", "--require-issue"], ["--root"], ["--unknown"], ["--root", "--require-issue"]]) {
    assert.equal(invoke(repo, ...args).status, 1, args.join(" "));
  }
});

test("metadata schema rejects drift, PRs, malformed issue URLs and ambiguous YAML", async (t) => {
  const { repo } = await fixture(t);
  const mutations = [
    proposal.replace("metadata_version: 1", 'metadata_version: "1"'),
    proposal.replace("metadata_version: 1", "metadata_version: 2"),
    proposal.replace("artifact: proposal", "artifact: design"),
    proposal.replace(`change: ${change}`, "change: other"),
    proposal.replace("artifact: proposal", "artifact: proposal\nstatus: done"),
    proposal.replace("artifact: proposal", "artifact: proposal\ngithub_prs: []"),
    proposal.replace("artifact: proposal", "artifact: proposal\nartifact: design"),
    proposal.replace("artifact: proposal", "artifact: &value proposal\nextra: *value"),
    proposal.replace("artifact: proposal", "artifact: ["),
    proposal.replace(/github_issue: .+\n/, ""),
    ...["40", "[]", "false", "https://github.com/example/project/pull/40", "http://github.com/example/project/issues/40", "https://github.com/example/project/issues/0", "https://github.com/example/project/issues/40#comment", "https://github.com/example/project/issues/40?x=y", "https://github.com/example/project/../issues/40", "https://github.com.evil.test/example/project/issues/40"].map((url) => proposal.replace(/github_issue: .+/, `github_issue: ${url}`)),
    "---\n- not-a-mapping\n---\n# Proposal\n",
    proposal.replace(/^---\n/, ""),
    proposal.replace(/---\n# Proposal[\s\S]*/, "---\n"),
  ];
  for (const source of mutations) {
    await writeFile(path.join(repo, proposalPath), source);
    const result = invoke(repo);
    assert.equal(result.status, 1, `Unexpected acceptance: ${source}`);
    assert.match(result.stderr, /proposal\.md/);
  }
  await writeFile(path.join(repo, proposalPath), proposal);
  const currentSpec = "openspec/specs/nested/example/spec.md";
  for (const extra of [`change: ${change}\n`, "github_issue: null\n", "capability: wrong\n"]) {
    await writeFile(path.join(repo, currentSpec), header("spec", `capability: nested/example\n${extra}`) + "# Spec\n");
    assert.equal(invoke(repo).status, 1, extra);
  }
});

test("OpenSpec 2.4 active mappings require a selector and validate all declared fields", async t => {
  const { repo } = await fixture(t);
  const config = path.join(repo, "openspec/changes", change, ".openspec.yaml");
  const check = () => validateMetadata({ root: repo, requireIssue: true });
  await writeFile(config, [
    "preset: team", "created: 2028-02-29", "goal: ship", "affected_areas: [one, two]",
    "initiative: {store: team-1, id: 2-roadmap}", "skip_specs: false", "retire_capabilities: true",
    "x-issue: 40", "x-team/topic: {details: true}",
  ].join("\n"));
  await check();
  await writeFile(config, "goal: missing selector\n");
  await assert.rejects(check(), /schema or preset/);
  for (const field of [
    "schema: ''", "schema: 3", "created: 2026-02-30", "created: 2026-2-01", "goal: null",
    "affected_areas: one", "affected_areas: ['']", "initiative: {store: bad_, id: ok}",
    "initiative: {store: ok}", "initiative: {store: ok, id: ok, extra: true}",
    "skip_specs: 'true'", "retire_capabilities: 1", "skip_design: true", "X-test: 1",
    "x- foo: 1", "x-: 1", "x-issue: -1",
  ]) {
    await writeFile(config, "preset: example\n" + field);
    await assert.rejects(check(), /\.openspec\.yaml:/, field);
  }
  await writeFile(config, "preset: ''");
  await assert.rejects(check(), /preset/);
});

test("OpenSpec 2.4 rejects skipped specs, unread deltas and nested changes", async t => {
  const { repo } = await fixture(t);
  const active = path.join(repo, "openspec/changes", change);
  const check = () => validateMetadata({ root: repo });
  await writeFile(path.join(active, ".openspec.yaml"), "schema: spec-driven\nskip_specs: true");
  const specs = path.join(active, "specs");
  await assert.rejects(check(), /skip_specs: true conflicts/);
  await rm(path.join(specs, "nested/example/spec.md"));
  await assert.rejects(check(), /skip_specs: true conflicts/);
  await rm(path.join(specs, "nested"), { recursive: true, maxRetries: 6, retryDelay: 50 });
  await check();
  await rm(path.join(active, ".openspec.yaml"));
  for (const tail of ["specs/foo.md", "specs/foo/delta.md", "specs/README.md", "specs/foo/data.json",
    "specs/Bad/sub/spec.md", "specs/foo/sub_cap/spec.md", "area/.openspec.yaml", "area/proposal.md"]) {
    const file = path.join(active, tail);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, "# unexpected");
    await assert.rejects(check(), /unread|invalid capability|nested change/, tail);
    await rm(file);
  }
});

test("OpenSpec 2.4 nested retirement needs explicit authority after all operations", async t => {
  const { repo } = await fixture(t);
  const capability = "nested/example";
  const active = path.join(repo, "openspec/changes", change);
  const current = header("spec", "capability: nested/example\n") + "## Requirements\n### Requirement: Last\nOld\n";
  const delta = "## REMOVED Requirements\n### Requirement: Last\n";
  await writeFile(path.join(repo, "openspec/specs", capability, "spec.md"), current);
  await writeFile(path.join(active, "specs", capability, "spec.md"), delta);
  const failure = /Removing all requirements requires retire_capabilities: true/;
  const checkProjection = () => {
    const records = [];
    checkArchiveProjection(repo, { record: row => records.push(row), fail: assert.fail, warn: assert.fail },
      (root, file) => readFileSync(path.join(root, file), "utf8"));
    assert.deepEqual(records, [{ change, spec: "openspec/specs/nested/example/spec.md",
      currentBytes: Buffer.byteLength(current), projectedBytes: 0 }]);
  };
  checkProjection();
  assert.throws(() => projectSpec(current, delta, change, capability, { retireCapabilities: false }), failure);
  await assert.rejects(validateMetadata({ root: repo }), failure);
  const config = path.join(active, ".openspec.yaml");
  await writeFile(config, "schema: spec-driven\nretire_capabilities: false");
  checkProjection();
  await assert.rejects(validateMetadata({ root: repo }), failure);
  await writeFile(config, "schema: spec-driven\nretire_capabilities: true");
  checkProjection();
  await validateMetadata({ root: repo });
  const retired = projectSpec(current, delta, change, capability, { retireCapabilities: true });
  assert.equal(retired, "");
  assert.equal(Buffer.byteLength(retired), 0);
  const empty = "## Requirements\n";
  assert.equal(projectSpec(empty, delta, change, capability, { retireCapabilities: false }), empty);
  assert.throws(() => projectSpec(undefined, delta, change, capability, { retireCapabilities: true }),
    /New capability delta adds no requirements: nested\/example/);
  const add = "## ADDED Requirements\n### Requirement: Replacement\nNew\n";
  assert.match(projectSpec(current, delta + add, change, capability), /Requirement: Replacement/);
  assert.match(projectSpec(undefined, add, change, capability), /# nested\/example Specification/);
});

test("OpenSpec 2.4 validates every current capability segment", async t => {
  const { repo } = await fixture(t);
  for (const capability of ["Area/feature", "area/bad_name/feature", "area/sub/Bad"]) {
    const directory = path.join(repo, "openspec/specs", capability);
    await mkdir(directory, { recursive: true });
    const file = path.join(directory, "spec.md");
    await writeFile(file, header("spec", `capability: ${capability}\n`) + "# Current\n");
    await assert.rejects(validateMetadata({ root: repo }), /invalid capability path/);
    await rm(file);
  }
});

test("only explicit foreign plans can bind a literal null issue", async () => {
  const { proposalIssue } = await import("../skills/software-development/openspec-delivery/scripts/delivery-evaluation.mjs");
  const source = issue => "---\nmetadata_version: 1\nartifact: proposal\nchange: demo\ngithub_issue: " + issue + "\n---\n";
  assert.equal(proposalIssue(source("null"), "demo"), null);
  const issue = "https://github.com/acme/demo/issues/2";
  assert.equal(proposalIssue(source(issue), "demo"), issue);
  for (const input of ["", "false", '"null"', issue + "?x", "null\ngithub_issue: " + issue]) {
    assert.throws(() => proposalIssue(source(input), "demo"));
  }
  assert.throws(() => proposalIssue(source("null"), "other"));
});

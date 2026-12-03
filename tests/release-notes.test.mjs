import assert from "node:assert/strict";
import { appendFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildDistribution } from "../scripts/build-distribution.mjs";
import { buildReleaseNotes } from "../scripts/build-release-notes.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

test("release notes are deterministic, complete and bind the actual assets", async (t) => {
  const scratch = await mkdtemp(path.join(tmpdir(), "wiki-release-fixture-"));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  const output = path.join(scratch, "dist");
  const config = { root, output, tag: "v1.7.0" };
  const { catalog } = await buildDistribution({ root, output });
  const first = await buildReleaseNotes(config);
  assert.equal(first, await buildReleaseNotes(config));
  for (const expectation of ["### Features", "### Fixes", "### Documentation", "### Operations and governance",
    "https://github.com/grewety/ai-coding-agent-skills/releases/download/v1.7.0/install.sh",
    'DELIVERY_WIKI_VERSION = "v1.7.0"', "@grewety/delivery-wiki@1.7.0 init",
    "wiki.mjs upgrade --root <vault> --dry-run", "Get-FileHash -Algorithm SHA256"]) {
    assert.ok(first.includes(expectation), expectation);
  }
  for (const { name, file, sha256 } of [...catalog.skills, ...catalog.plugins, ...catalog.starters]) {
    assert.ok(first.includes(file) && first.includes(sha256), name);
  }
  assert.equal((await readFile(path.join(output, "SHA256SUMS.txt"), "utf8")).split("\n").filter(Boolean).length,
    catalog.skills.length + catalog.plugins.length + catalog.starters.length + 2);
  await assert.rejects(() => buildReleaseNotes({ ...config, tag: "v01.7.0" }), /exact vX.Y.Z tag/);
  await assert.rejects(() => buildReleaseNotes({ ...config, tag: "v1.7.1" }), /does not match/);
  await appendFile(path.join(output, "install.sh"), "# changed\n");
  await assert.rejects(() => buildReleaseNotes(config), /asset digest differs: install.sh/);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDistribution } from "../scripts/build-distribution.mjs";
import { buildDocsSite } from "../scripts/build-docs-site.mjs";
import { verifyPagesParity } from "../scripts/verify-pages-parity.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const base = "https://grewety.github.io/ai-coding-agent-skills/";
const read = (dir, file) => readFile(path.join(dir, file), "utf8");

async function scratch(t) {
  const dir = await mkdtemp(path.join(tmpdir(), "docs-"));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 5 }));
  return dir;
}

async function hashes(dir) {
  const result = {};
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath, entry.name);
    result[path.relative(dir, file).split(path.sep).join("/")] =
      createHash("sha256").update(await readFile(file)).digest("hex");
  }
  return result;
}

test("all guides and anchors resolve from source and published routes", async (t) => {
  const output = await scratch(t);
  await buildDistribution({ root, output });
  const inventory = await hashes(output);
  const pages = Object.keys(inventory).filter(file => file.startsWith("docs/") && file.endsWith(".md"));
  assert.equal(pages.length, 21);
  const index = await read(output, "llms.txt");
  const home = await read(output, "index.html");
  assert.match(home, /href="docs\/index.html"/);
  assert.match(home, /href="llms.txt"/);
  for (const file of pages) {
    const source = await read(root, file.replace(/^docs\//, "docs-lab/"));
    assert.match(source, /^# .+\r?\n\r?\n\S/);
    assert.equal(await read(output, file), source);
    const route = file.replace(/\.md$/, ".html");
    for (const url of [route, file]) assert.ok(index.includes(base + url), url);
    for (const [, href] of source.matchAll(/\]\(([^)]+)\)/g)) {
      if (href.startsWith("https://")) continue;
      const target = new URL(href, base + file);
      const key = target.href.split("#")[0].slice(base.length);
      assert.ok(pages.includes(key), file + " -> " + href);
      if (target.hash) assert.ok((await read(output, key.replace(/\.md$/, ".html"))).includes('id="' + target.hash.slice(1) + '"'));
    }
  }
  for (const route of Object.keys(inventory).filter(file => file.endsWith(".html"))) {
    const html = await read(output, route);
    assert.doesNotMatch(html, /<(?:link|script)\b[^>]*(?:src|href)="(?:https?:)?\/\//i);
    if (!route.startsWith("docs/")) continue;
    assert.match(html, /aria-current="page"/);
    assert.match(html, /<details[^>]*><summary>Browse guides/);
    assert.match(html, /<button hidden id="theme" aria-pressed="false">/);
    assert.match(html, /href="#content">Skip to content/);
    assert.match(html, /<main id="content">/);
    for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (href.startsWith("https://")) continue;
      const target = new URL(href, base + route);
      const key = target.href.split("#")[0].slice(base.length);
      assert.ok(inventory[key], route + " -> " + href);
      if (target.hash) assert.ok((await read(output, key)).includes('id="' + target.hash.slice(1) + '"'));
    }
  }
  assert.match(await read(output, "docs/start/overview.html"), /<pre class="mermaid">/);
  const client = await read(output, "docs/assets/docs.js");
  assert.doesNotMatch(client, /innerHTML|eval\(|https?:/);
  assert.match(client, /clipboard\.writeText\(code\.textContent\)/);
  assert.match(await read(output, "docs/assets/docs.css"), /prefers-color-scheme/);
  await writeFile(path.join(output, "docs/stale.html"), "obsolete");
  await buildDistribution({ root, output });
  assert.deepEqual(await hashes(output), inventory);

  const fixture = await scratch(t);
  for (const name of ["skills", ".claude-plugin", "scripts/installers", "LICENSE", "README.md"]) {
    await cp(path.join(root, name), path.join(fixture, name), { recursive: true });
  }
  // Reuse the published directory with a source that no longer has docs-lab.
  await buildDistribution({ root: fixture, output });
  const entries = await readdir(output);
  assert.ok(!entries.includes("docs"));
  assert.ok(!entries.includes("llms.txt"));
  assert.ok(!entries.some(name => name.startsWith(".docs-")));
  assert.doesNotMatch(await read(output, "index.html"), /docs\/index\.html|llms\.txt/);
  const expected = Object.entries(inventory).filter(([key]) =>
    key !== "index.html" && !key.startsWith("docs/") && key !== "llms.txt").sort();
  const actual = Object.entries(await hashes(output)).filter(([key]) => key !== "index.html").sort();
  assert.deepEqual(actual, expected);
  assert.equal(Object.keys(inventory).filter(key => key.endsWith(".zip")).length, 14);
});

test("tables preserve escaped and inline code pipes and reject incomplete rows", () => {
  const render = row => {
    const source = "# Guide\n\nRead this.\n\n| Expression | Result |\n| --- | --- |\n" + row;
    return buildDocsSite(new Map([["README.md", Buffer.from(source)]])).get("docs/index.html");
  };
  for (const row of ["| a | missing", "missing | b |", "| a | escaped \\|"]) {
    assert.throws(() => render(row), /Malformed table row/);
  }
  const html = render("| `a | b` | left \\| right |");
  assert.ok(html.includes("<td><code>a | b</code></td><td>left | right</td>"));
});

test("Markdown stays inert and rejects invalid routes and fragments", () => {
  const render = body => buildDocsSite(new Map([["README.md", Buffer.from("# Guide\n\nRead this.\n\n" + body)]]));
  const html = render('<script>alert(1)</script>\n\n<img onerror="bad">\n\n```html\n</code><script>bad</script>\n```').get("docs/index.html");
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /&lt;\/code&gt;&lt;script&gt;/);
  assert.doesNotMatch(html, /<img|<script(?! src=)/);
  for (const kind of ["TIP", "NOTE", "WARNING", "IMPORTANT"]) {
    const alert = render("> [!" + kind + "]\n> Read this").get("docs/index.html");
    assert.ok(alert.includes('class="notice ' + kind + '"'));
  }
  for (const href of ["#absent", "../outside.md", "missing.md", "javascript:alert", "//example.org", 'https://x/"onclick="bad']) {
    assert.throws(() => render("[bad](" + href + ")"), /link/i);
  }
});

test("docs source symlinks and overlap fail before replacement", async (t) => {
  const fixture = await scratch(t);
  const output = await scratch(t);
  await mkdir(path.join(fixture, "docs-lab"));
  await symlink(output, path.join(fixture, "docs-lab/alias"), "junction");
  await writeFile(path.join(output, "index.html"), "previous");
  await assert.rejects(buildDistribution({ root: fixture, output }), /symlink/i);
  await assert.rejects(buildDistribution({ root, output: path.join(root, "docs-lab/site") }), /overlap/i);
  assert.equal(await read(output, "index.html"), "previous");
});

test("parity checks documentation completeness and stale remote bytes", async (t) => {
  const directory = await scratch(t);
  await mkdir(path.join(directory, "docs"));
  await writeFile(path.join(directory, "docs/index.html"), "guide");
  const options = { directory, base, retries: 0, fetcher: async () => new Response("guide") };
  await assert.rejects(verifyPagesParity(options), /llms.txt/);
  await writeFile(path.join(directory, "llms.txt"), "index");
  assert.deepEqual((await verifyPagesParity(options)).failures, [{ file: "llms.txt", reason: "bytes differ" }]);
});

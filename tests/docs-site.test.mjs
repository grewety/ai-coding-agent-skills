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
  assert.equal(pages.length, 22);
  assert.ok(pages.includes("docs/guides/wave-train-runner-setup.md"));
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
    assert.ok(html.includes('http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'self\'; style-src \'self\'; base-uri \'none\'; object-src \'none\'"'));
    assert.doesNotMatch(html, /<style\b|\sstyle\s*=|<pre class="mermaid">/i);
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
  const overview = await read(output, "docs/start/overview.html");
  assert.match(overview, /<figure class="mermaid-figure" tabindex="0"><svg class="mermaid-diagram" role="img" aria-label="[^"]+" viewBox="0 0 \d+ \d+" width="\d+"><title>[^<]+<\/title><defs><marker/);
  assert.match(overview, />Independent review<\/text>/);
  assert.match(overview, />Findings<\/text>/);
  assert.equal(overview.match(/marker-end=/g).length, 8);
  const client = await read(output, "docs/assets/docs.js");
  assert.doesNotMatch(client, /innerHTML|eval\(|https?:/);
  assert.match(client, /clipboard\.writeText\(code\.textContent\)/);
  const css = await read(output, "docs/assets/docs.css");
  assert.match(css, /prefers-color-scheme/);
  assert.match(css, /\.mermaid-diagram\s*\{[^}]*max-width: 100%; height: auto/);
  assert.doesNotMatch(css, /attr\(\s*width\b/);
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

function diagrams(...sources) {
  const body = sources.map(source => "```mermaid\n" + source + "\n```").join("\n\n");
  return buildDocsSite(new Map([["README.md", Buffer.from("# Guide\n\nRead this.\n\n" + body)]])).get("docs/index.html");
}

test("the documentation Mermaid corpus renders every connection and message", async () => {
  const families = new Set();
  for (const dir of ["docs", "docs-lab"]) {
    for (const file of await readdir(path.join(root, dir), { recursive: true })) {
      if (!file.endsWith(".md")) continue;
      const source = await read(path.join(root, dir), file);
      for (const [, body] of source.matchAll(/^\x60{3}mermaid\r?\n([\s\S]*?)^\x60{3}\s*$/gm)) {
        families.add(body.split(/\r?\n/)[0].trim());
        const html = diagrams(body);
        assert.match(html, /<svg class="mermaid-diagram"/, file);
        assert.equal(html.match(/marker-end=/g)?.length, body.match(/-->|-\.->|==>|->>/g)?.length, file);
        assert.doesNotMatch(html, /NaN|undefined|Infinity|<style\b|\sstyle=/);
      }
    }
  }
  for (const header of ["flowchart TB", "flowchart TD", "flowchart LR", "sequenceDiagram"]) assert.ok(families.has(header));
});

test("Mermaid variants preserve text, arrows and unique local markers", () => {
  const html = diagrams(
    'flowchart RL\nsubgraph G["Group"]\nA["One<br/>Two"] -.->|"later"| B(Round) ==> C{Ready} --> D([Done])\nend',
    'sequenceDiagram\nactor A as Reader\nparticipant B as Site\nA->B: Read\nB-->A: Reply\nNote over A,B: <script> & "safe"\nNote right of B: Done'
  );
  for (const label of ["Group", "One", "Two", "later", "Round", "Ready", "Done", "Reader", "Site", "Read", "Reply"]) {
    assert.ok(html.includes(">" + label + "</text>"), label);
  }
  assert.match(html, /<polygon /);
  assert.match(html, /<rect class="node" [^>]*rx="12"/);
  assert.match(html, /<rect class="node" [^>]*height="40" rx="20"/);
  assert.match(html, /class="actor"/);
  assert.match(html, /class="edge dashed" [^>]*_open\)/);
  assert.match(html, /class="edge dotted"/);
  assert.match(html, /class="edge thick"/);
  assert.match(html, /&lt;script&gt; &amp; &quot;safe&quot;/);
  assert.doesNotMatch(html, /<script>|<br\/>|<style\b|\sstyle=/);
  const ids = [...html.matchAll(/<marker id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  const refs = [...html.matchAll(/marker-end="url\(#([^)]+)\)"/g)];
  assert.equal(refs.length, 5);
  for (const [, id] of refs) assert.ok(ids.includes(id));
});

test("flowchart direction positions nodes and separates return arrows", () => {
  for (const direction of ["LR", "RL", "TD", "TB"]) {
    const html = diagrams("flowchart " + direction + "\nA-->B\nB-->A\nC-->A");
    const nodes = [...html.matchAll(/<text x="([\d.]+)" y="([\d.]+)">[AB]<\/text>/g)];
    const [, ax, ay] = nodes[0];
    const [, bx, by] = nodes[1];
    if (direction === "LR") assert.ok(Number(ax) < Number(bx));
    else if (direction === "RL") assert.ok(Number(ax) > Number(bx));
    else assert.ok(Number(ay) < Number(by));
    const tips = [...html.matchAll(/L([\d.,]+)" marker-end=/g)].map(match => match[1]);
    assert.equal(new Set(tips).size, 3);
  }
});

test("Mermaid rejects unsupported shape delimiters but preserves quoted labels", () => {
  for (const shape of ["A[(db)]", "A[/x/]", "A[\\x\\]", "A{{x}}", "A>x]", "A((x))",
    "A[[x]]", "A[{x}]", "A(/x/)", "A[ (db) ]", "A[x]) --> B", "A([x])]"]) {
    assert.throws(() => diagrams("flowchart TD\n" + shape), /Mermaid.*README\.md:7:/, shape);
  }
  const html = diagrams('flowchart TD\nA["(quoted)"] --> B(["/path/"]) --> C("{text}")');
  for (const label of ["(quoted)", "/path/", "{text}"]) assert.ok(html.includes(">" + label + "</text>"));
});

test("Mermaid sequence captions leave clearance above message strokes", () => {
  const html = diagrams("sequenceDiagram\nA->>B: Read<br/>request\nB-->>A: Reply\nA->>A: Retry");
  const lines = [...html.matchAll(/<path class="edge \w+" d="M[\d.]+ ([\d.]+)[Hh]/g)];
  const boxes = [...html.matchAll(/<rect class="caption" x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"/g)];
  assert.equal(lines.length, 3);
  assert.equal(boxes.length, lines.length);
  for (const [i, [, top, height]] of boxes.entries()) {
    assert.ok(Number(lines[i][1]) >= Number(top) + Number(height) + 5);
  }
});

test("invalid Mermaid fails the build with Markdown source context", () => {
  for (const body of ["pie", "flowchart BT\nA", "flowchart TD", "flowchart LR\nA -->",
    "flowchart TB\nA[unfinished", "flowchart TD\nsubgraph G\nA", "flowchart TD\nA -->|oops B",
    "flowchart TD\nA --> B garbage", "sequenceDiagram\nA->>B", "sequenceDiagram\nNote over A:",
    "sequenceDiagram\nloop repeat", "sequenceDiagram\nA--->>B: Bad arrow", "flowchart TD\n%%{init: {}}%%\nA"]) {
    assert.throws(() => diagrams(body), /Mermaid.*README\.md:\d+/, body);
  }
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

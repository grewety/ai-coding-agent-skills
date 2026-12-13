import { posix as path } from "node:path";
import { renderMermaid } from "./render-mermaid.mjs";

const base = "https://grewety.github.io/ai-coding-agent-skills/";
const areas = {
  ".": ["Library", "README", "message-map"],
  start: ["Start here", "overview", "environment-preparation", "installation", "quickstart"],
  guides: ["Guides", "planning-and-delivery", "independent-review", "tdd-and-executable-specs", "release-train-supervision"],
  customize: ["Customize", "project-config", "reviewer-and-worker-backends"],
  "multi-repo": ["Multiple repositories", "delivery-wiki-and-skills", "stores-and-pointers", "zero-footprint-fork-contributions"],
  reference: ["Reference", "skills", "cli", "supported-tools", "glossary"],
  help: ["Help", "faq", "troubleshooting"],
};

export const pageOrder = Object.entries(areas).flatMap(([area, [, ...names]]) =>
  names.map(name => path.join(area, name + ".md")));

const escape = text => text.replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const route = file => file.replace(/\.md$/, ".html");
const slug = text => text.toLowerCase().replace(/[^a-z0-9 -]/g, "").trim().replace(/ +/g, "-");

function tableRow(line, file, number) {
  const row = line.trimEnd();
  const cells = [];
  let cell = "";
  let inCode = false;
  for (let i = 1; i < row.length; i++) {
    const char = row[i];
    if (char === "\\" && row[i + 1] === "|") {
      cell += "|";
      i++;
    } else if (char === "|" && !inCode) {
      cells.push(cell.trim());
      cell = "";
      if (i === row.length - 1 && row.startsWith("|")) return cells;
    } else {
      if (char === "`") inCode = !inCode;
      cell += char;
    }
  }
  throw Error(`Malformed table row in ${file} at line ${number}. Start and end each row with a pipe.`);
}

function parse(file, bytes) {
  const lines = new TextDecoder("utf-8", { fatal: true }).decode(bytes).replaceAll("\r\n", "\n").split("\n");
  if (!/^# .+/.test(lines[0]) || lines[1] !== "" || !lines[2]?.trim()) throw Error("Missing title or summary in " + file);
  const headings = new Map();
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const heading = /^(#{1,3}) (.+)$/.exec(line);
    if (heading) {
      const id = slug(heading[2]);
      if (!id || id === "content" || headings.has(id)) throw Error("Invalid heading in " + file);
      headings.set(id, heading[2]);
      blocks.push({ type: "heading", level: heading[1].length, id, text: heading[2] });
    } else if (line.startsWith("```")) {
      const end = lines.indexOf("```", i + 1);
      if (end < 0) throw Error("Unclosed code fence in " + file);
      blocks.push({ type: "code", diagram: line === "```mermaid", file, firstLine: i + 2, text: lines.slice(i + 1, end).join("\n") });
      i = end;
    } else if (line.startsWith("|")) {
      const rows = [];
      while (lines[i]?.includes("|")) {
        rows.push(tableRow(lines[i], file, i + 1));
        i++;
      }
      i--;
      if (!rows[1]?.every(cell => /^:?-{3,}:?$/.test(cell)) || rows.some(row => row.length !== rows[0].length)) {
        throw Error("Malformed table in " + file);
      }
      blocks.push({ type: "table", rows });
    } else if (line.startsWith("> ")) {
      const kind = /^> \[!(NOTE|TIP|IMPORTANT|WARNING)\]$/.exec(line)?.[1];
      if (!kind) throw Error("Unknown alert in " + file);
      const body = [];
      while (lines[i + 1]?.startsWith("> ")) body.push(lines[++i].slice(2));
      blocks.push({ type: "alert", kind, text: body.join(" ") });
    } else if (/^(?:-|\d+\.) /.test(line)) {
      const ordered = !line.startsWith("-");
      const pattern = ordered ? /^\d+\. / : /^- /;
      const items = [];
      while (pattern.test(lines[i])) items.push(lines[i++].replace(pattern, ""));
      i--;
      blocks.push({ type: "list", tag: ordered ? "ol" : "ul", items });
    } else {
      blocks.push({ type: "paragraph", text: line });
    }
  }
  return { file, title: lines[0].slice(2), summary: lines[2], headings, blocks };
}

function resolveLink(pages, file, href) {
  if (/^https:\/\/[a-z0-9.-]+(?:\/[a-zA-Z0-9._~/#?=%&+-]*)?$/.test(href)) return href;
  const [name, id] = href.split("#");
  const target = name ? path.join(path.dirname(file), name) : file;
  if (!/^(?:[a-zA-Z0-9./-]+\.md)?(?:#[a-z0-9-]+)?$/.test(href) ||
      href.startsWith("/") || !pages.has(target) || (id && !pages.get(target).headings.has(id))) {
    throw Error("Invalid link in " + file + " to " + href);
  }
  return name ? route(name) + (id ? "#" + id : "") : href;
}

function inline(pages, file, text) {
  const tokens = /`([^`]+)`|\[([^\]]+)\]\(([^)]*)\)|\*\*([^*]+)\*\*/g;
  let html = "";
  let offset = 0;
  for (const match of text.matchAll(tokens)) {
    const [raw, code, label, href, bold] = match;
    html += escape(text.slice(offset, match.index));
    if (code) html += "<code>" + escape(code) + "</code>";
    else if (bold) html += "<strong>" + escape(bold) + "</strong>";
    else html += '<a href="' + escape(resolveLink(pages, file, href)) + '">' + escape(label) + "</a>";
    offset = match.index + raw.length;
  }
  return html + escape(text.slice(offset));
}

function renderBlock(block, format) {
  const { type, text, level, id, tag } = block;
  switch (type) {
    case "heading":
      return `<h${level} id="${id}">${escape(text)} <a class="anchor" aria-label="Link to ${escape(text)}" href="#${id}">#</a></h${level}>`;
    case "code":
      if (block.diagram) {
        return `<figure class="mermaid-figure" tabindex="0">${renderMermaid(text, block.file, block.firstLine)}</figure>`;
      }
      return `<pre><code>${escape(text)}</code></pre>`;
    case "list":
      return `<${tag}>` + block.items.map(item => "<li>" + format(item) + "</li>").join("") + `</${tag}>`;
    case "alert":
      return `<aside class="notice ${block.kind}"><strong>${block.kind}</strong><p>${format(text)}</p></aside>`;
    case "table": {
      const row = (cells, cell) => "<tr>" + cells.map(value => `<${cell}>${format(value)}</${cell}>`).join("") + "</tr>";
      return '<div class="table" tabindex="0" role="region" aria-label="Scrollable table"><table><thead>' +
        row(block.rows[0], "th") + "</thead><tbody>" + block.rows.slice(2).map(cells => row(cells, "td")).join("") +
        "</tbody></table></div>";
    }
    default: return "<p>" + format(text) + "</p>";
  }
}

function render(page, pages) {
  const { file, title, blocks, headings } = page;
  const area = path.dirname(file);
  const prefix = area === "." ? "" : "../";
  const link = target => `<a href="${prefix + route(target)}"${file === target ? ' aria-current="page"' : ""}>${escape(pages.get(target).title)}</a>`;
  const sidebar = Object.entries(areas).map(([name, [label]]) => {
    const group = [...pages.keys()].filter(key => path.dirname(key) === name);
    return group.length ? `<details${area === name ? " open" : ""}><summary>${label}</summary>${group.map(link).join("")}</details>` : "";
  }).join("\n");
  const toc = [...headings].slice(1).map(([id, name]) => `<a href="#${id}">${escape(name)}</a>`).join("");
  const content = blocks.map(block => renderBlock(block, text => inline(pages, file, text))).join("\n");
  const next = [...pages.keys()][[...pages.keys()].indexOf(file) + 1];
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; base-uri 'none'; object-src 'none'">
<title>${escape(title)} · AI Coding Agent Skills</title>
<meta name="description" content="${escape(page.summary)}">
<link rel="stylesheet" href="${prefix}assets/docs.css">
<script src="${prefix}assets/docs.js" defer></script>
</head><body>
<a class="skip" href="#content">Skip to content</a>
<header><a href="${prefix}index.html">AI Coding Agent Skills</a><a href="${prefix}../index.html">Downloads</a><button hidden id="theme" aria-pressed="false">Dark mode</button></header>
<div class="layout">
<nav class="library" aria-label="Documentation"><details class="sections" open><summary>Browse guides</summary>${sidebar}</details></nav>
<main id="content"><article>${content}</article>
<footer><a href="${prefix + file}">Raw Markdown</a>${next ? "Next · " + link(next) : ""}</footer></main>
${toc ? '<nav class="toc" aria-label="On this page"><details class="sections" open><summary>On this page</summary>' + toc + "</details></nav>" : ""}
</div></body></html>
`;
}

export function buildDocsSite(sources) {
  const pages = new Map();
  const files = new Map();
  for (const file of pageOrder) {
    if (sources.has(file)) pages.set(file, parse(file, sources.get(file)));
  }
  if (!pages.has("README.md") || pages.size !== sources.size) throw Error("Unexpected documentation inventory");
  const index = ["# AI Coding Agent Skills", "", "## Documentation", ""];
  for (const [file, page] of pages) {
    files.set("docs/" + file, sources.get(file));
    files.set("docs/" + route(file), render(page, pages));
    index.push(`- [${page.title}](${base}docs/${file}) · [HTML](${base}docs/${route(file)}) — ${page.summary}`);
  }
  files.set("docs/index.html", files.get("docs/README.html"));
  files.set("docs/assets/docs.css", styles);
  files.set("docs/assets/docs.js", client);
  files.set("llms.txt", index.join("\n") + "\n");
  return files;
}

const client = `
const mobile = matchMedia("(max-width: 48rem)");
function arrangeNavigation() {
  for (const section of document.querySelectorAll(".sections")) section.open = !mobile.matches;
}
arrangeNavigation();
mobile.addEventListener("change", arrangeNavigation);
const theme = document.querySelector("#theme");
const preference = matchMedia("(prefers-color-scheme: dark)");
function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  theme.setAttribute("aria-pressed", String(dark));
}
let saved;
try { saved = localStorage.getItem("docs-theme"); } catch {}
setTheme(saved ? saved === "dark" : preference.matches);
theme.hidden = false;
theme.addEventListener("click", () => {
  setTheme(theme.getAttribute("aria-pressed") !== "true");
  saved = document.documentElement.dataset.theme;
  try { localStorage.setItem("docs-theme", saved); } catch {}
});
preference.addEventListener("change", () => {
  if (!saved) setTheme(preference.matches);
});
if (navigator.clipboard) {
  for (const code of document.querySelectorAll("pre > code")) {
    const button = document.createElement("button");
    button.textContent = "Copy code";
    button.setAttribute("aria-live", "polite");
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = "Copied";
      } catch {
        button.textContent = "Select code to copy manually";
      }
      setTimeout(() => { button.textContent = "Copy code"; }, 2500);
    });
    code.parentElement.before(button);
  }
}
`;

const styles = `
:root {
  color-scheme: light dark;
  --paper: light-dark(#fffefa, #141c20);
  --ink: light-dark(#18272f, #eef5f4);
  --accent: light-dark(#006456, #72dfc4);
  --muted: light-dark(#4a5b63, #b0c1c5);
  --panel: light-dark(#edf4f1, #213237);
  --rule: light-dark(#cddbd6, #41565a);
}
@media (prefers-color-scheme: dark) { :root { color-scheme: dark } }
:root[data-theme=light] { color-scheme: light }
:root[data-theme=dark] { color-scheme: dark }
* { box-sizing: border-box }
body { margin: 0; background: var(--paper); color: var(--ink); font: 1.05rem/1.7 system-ui,sans-serif; overflow-wrap: anywhere }
a { color: var(--accent); text-underline-offset: .18em }
:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px }
.skip { position: absolute; top: -6rem; padding: 1rem; background: var(--paper) }
.skip:focus { top: 0 }
header, footer { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; padding: 1rem 4vw; border-bottom: 1px solid var(--rule) }
header a:first-child, footer a:first-child { margin-right: auto; font-weight: 750; text-decoration: none }
.layout { display: grid; grid-template-columns: 15rem minmax(0, 48rem) 12rem; gap: 4vw; max-width: 92rem; margin: auto; padding: 3rem 4vw }
nav { font-size: .94rem; align-self: start; position: sticky; top: 2rem; max-height: calc(100vh - 4rem); overflow: auto; padding: .3rem }
nav a, summary { display: block; padding: .35rem .65rem; text-decoration: none; color: var(--muted) }
summary { display: list-item; cursor: pointer; font-weight: 650; color: var(--ink) }
.sections > summary { color: var(--accent) }
nav a:hover, nav a[aria-current] { color: var(--accent); background: var(--panel); border-radius: .4rem }
[aria-current] { font-weight: bold }
h1, h2, h3 { line-height: 1.18; letter-spacing: -.03em; scroll-margin-top: 1rem }
h1 { margin-top: 0; font-size: clamp(2rem,4vw,3.2rem) }
h1 + p { font-size: 1.2rem; color: var(--muted) }
h2 { margin-top: 2em }
.anchor { font-size: .65em; text-decoration: none }
li + li { margin-top: .5rem }
code, pre { background: var(--panel); border-radius: .35rem; padding: .1rem .25rem; font-size: .94em }
pre, .table { overflow: auto; max-width: 100% }
pre { padding: 1rem; margin-top: .4rem }
pre code { padding: 0; font-size: inherit }
.mermaid-figure { margin: 1.5rem 0; background: var(--paper); overflow: auto }
.mermaid-diagram {
  display: block; margin: auto; max-width: 100%; height: auto; font: 15px system-ui,sans-serif;
  min-width: calc(attr(width px, 0px) * .8);
}
.mermaid-diagram text { text-anchor: middle; fill: var(--ink) }
.mermaid-diagram .group { fill: var(--panel); stroke: var(--rule) }
.mermaid-diagram .node { fill: var(--paper); stroke: var(--accent); stroke-width: 1.5 }
.mermaid-diagram .note { fill: var(--panel); stroke: var(--muted) }
.mermaid-diagram .caption { fill: var(--paper) }
.mermaid-diagram .lifeline { stroke: var(--muted); stroke-dasharray: 5 5 }
.mermaid-diagram marker { fill: var(--accent) }
.mermaid-diagram :is(.edge, .open, .actor) { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round }
.mermaid-diagram .dotted { stroke-dasharray: 2 5 }
.mermaid-diagram .dashed { stroke-dasharray: 7 4 }
.mermaid-diagram .thick { stroke-width: 4 }
table { border-collapse: collapse; width: 100%; font-size: .96rem }
td, th { border-bottom: 1px solid var(--rule); padding: .65rem; text-align: left; vertical-align: top; min-width: 8rem }
th, .notice, button { background: var(--panel) }
.notice { padding: 1rem; border-left: .25rem solid var(--accent); margin: 1rem 0 }
.notice p { margin: .25rem 0 }
.WARNING { border-color: #dd8823 }
button { cursor: pointer; font: inherit; font-size: .9rem; color: var(--accent); border: 1px solid var(--rule); padding: .5rem .85rem; border-radius: .5rem }
footer { margin-top: 3rem; padding: 1rem 0; border-top: 1px solid var(--rule); border-bottom: none }
@media (max-width: 72rem) {
  .layout { grid-template-columns: 14rem minmax(0, 1fr); gap: 1.5rem }
  .toc { grid-area: 1 / 2; position: static; max-height: none }
  .library { grid-row: 1 / span 2 }
}
@media (max-width: 48rem) {
  header a:first-child { flex-basis: 100% }
  header { gap: .5rem; justify-content: space-between }
  .layout { display: flex; flex-direction: column; padding-top: .5rem; gap: .3rem }
  main { margin-top: 1rem; min-width: 0 }
  nav { position: static; max-height: none; width: 100% }
  .toc { order: -1 }
  .library { order: -2; border-bottom: 1px solid var(--rule) }
}
`;

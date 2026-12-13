// The documentation subset is intentionally closed. Never pass Mermaid input
// through as markup, CSS, identifiers or path commands.
const escape = value => value.replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]);

function measure(label, limit = 32) {
  const lines = [];
  for (const part of label.split(/<br\s*\/?>/i)) {
    let line = "";
    for (const word of part.trim().split(/\s+/)) {
      if (line && line.length + word.length + 1 > limit) {
        lines.push(line);
        line = "";
      }
      line += (line ? " " : "") + word;
    }
    lines.push(line);
  }
  // Conservative advances for the local system font, including wide glyphs.
  const widths = lines.map(line => [...line].reduce((sum, c) =>
    sum + (/[MW@%\u0080-\uffff]/.test(c) ? 16 : /[A-Z]/.test(c) ? 12 : 9), 0));
  return { lines, w: Math.max(...widths) + 32, h: lines.length * 20 + 20 };
}

function text(box, x, y) {
  return box.lines.map((line, i) =>
    `<text x="${x}" y="${y + 5 + (2 * i + 1 - box.lines.length) * 10}">${escape(line)}</text>`).join("");
}

function rect(kind, x, y, w, h, radius = 6) {
  return `<rect class="${kind}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}"/>`;
}

function marker(id, open = false) {
  return `<marker id="${id}" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto">` +
    (open ? '<path class="open" d="M1 1L9 5L1 9"/>' : '<path d="M0 0L10 5L0 10Z"/>') + "</marker>";
}

function edge(path, id, type) {
  return `<path class="edge ${type}" d="${path}" marker-end="url(#${id})"/>`;
}

function caption(box, x, y, kind = "caption") {
  return rect(kind, x - box.w / 2, y - box.h / 2, box.w, box.h) + text(box, x, y);
}

export function renderMermaid(source, file = "diagram", firstLine = 1) {
  const rows = source.split(/\r?\n/).map((line, i) => {
    const value = line.trim();
    function fail() {
      throw Error(`Invalid or unsupported Mermaid in ${file}:${firstLine + i}: ${value || "empty diagram"}`);
    }
    return { value, fail };
  });
  const [header = rows[0], ...body] = rows.filter(row => row.value && !row.value.startsWith("%%"));
  const direction = /^flowchart\s+(TD|TB|LR|RL)$/.exec(header.value)?.[1];
  const id = "mermaid_" + firstLine;
  for (const row of rows) {
    if (/^%%\{/.test(row.value)) row.fail();
  }
  if (!body.length) header.fail();
  const diagram = direction ? flowchart(body, direction, id)
    : header.value === "sequenceDiagram" ? sequence(body, id) : header.fail();
  const title = escape(diagram.title.replace(/<br\s*\/?>/gi, " "));
  return `<svg class="mermaid-diagram" role="img" aria-label="${title}" viewBox="0 0 ${diagram.width} ${diagram.height}" width="${diagram.width}">` +
    `<title>${title}</title><defs>${marker(id)}${direction ? "" : marker(id + "_open", true)}</defs>${diagram.svg}</svg>`;
}

function unquote(value, fail) {
  const label = value.trim();
  if (!label || (label.includes('"') && !/^"[^"]+"$/.test(label))) fail();
  const result = label.replace(/^"|"$/g, "").trim();
  if (!result) fail();
  return result;
}

const shapes = [
  ["([", "])", "stadium"], ["[", "]", "box"], ["(", ")", "round"], ["{", "}", "diamond"],
];

function parseFlow(rows) {
  const nodes = new Map();
  const groups = new Map();
  const edges = [];
  let group;
  for (const { value, fail } of rows) {
    if (value === "end") {
      if (!group || !group.members) fail();
      group = undefined;
      continue;
    }
    const start = /^subgraph\s+([\w-]+(?:\s+[\w-]+)*)(?:\s*\[([^\]]+)\])?$/.exec(value);
    if (start) {
      if (group || groups.has(start[1]) || nodes.has(start[1])) fail();
      group = { label: unquote(start[2] ?? start[1], fail), members: 0, fail };
      groups.set(start[1], group);
      continue;
    }
    if (/^subgraph\b/.test(value)) fail();

    let rest = value;
    function consume(pattern) {
      const match = pattern.exec(rest);
      if (!match) fail();
      rest = rest.slice(match[0].length).trimStart();
      return match[1];
    }
    function node() {
      const name = consume(/^(\w+(?:-\w+)*)/);
      if (groups.has(name) || name === "end") fail();
      const item = nodes.get(name) ?? { label: name, shape: "box" };
      nodes.set(name, item);
      if (group && item.group !== group) {
        if (item.group) fail();
        item.group = group;
        group.members++;
      }
      const shape = shapes.find(([open]) => rest.startsWith(open));
      if (shape) {
        const [open, close, kind] = shape;
        const content = rest.slice(open.length).trimStart();
        const end = content.indexOf(close, content.startsWith('"') ? content.indexOf('"', 1) + 1 : 0);
        if (end < 0) fail();
        const raw = content.slice(0, end).trimEnd();
        // A shorter shape prefix must not consume a cylinder, parallelogram
        // or other unsupported shape as ordinary label text.
        if (!raw.startsWith('"') && (raw.includes(open) || /^[([{/\\]/.test(raw))) fail();
        item.label = unquote(raw, fail);
        item.shape = kind;
        rest = content.slice(end + close.length).trimStart();
      }
      return item;
    }
    let from = node();
    while (rest) {
      const arrow = consume(/^(-->|-\.->|==>)/);
      const label = rest.startsWith("|") ? unquote(consume(/^\|("[^"]+"|[^|]+)\|/), fail) : "";
      const to = node();
      edges.push({ from, to, label, type: { "-->": "solid", "-.->": "dotted", "==>": "thick" }[arrow] });
      from = to;
    }
  }
  if (group) group.fail();
  return { nodes, groups, edges };
}

function drawNode(item, x, y) {
  const { w, h, shape } = item;
  const outline = shape === "diamond"
    ? `<polygon class="node" points="${x},${y - h / 2} ${x + w / 2},${y} ${x},${y + h / 2} ${x - w / 2},${y}"/>`
    : rect("node", x - w / 2, y - h / 2, w, h, shape === "stadium" ? h / 2 : shape === "round" ? 12 : 2);
  return outline + text(item, x, y);
}

// Work in (across, along) coordinates. Each group owns a lane. First use in
// a connection establishes reading order, independent of group declarations.
function flowchart(rows, direction, id) {
  const { nodes, groups, edges } = parseFlow(rows);
  const order = [...new Set([...edges.flatMap(e => [e.from, e.to]), ...nodes.values()])];
  const horizontal = direction === "LR" || direction === "RL";
  const across = box => horizontal ? box.h : box.w;
  const along = box => horizontal ? box.w : box.h;
  const lanes = [...groups.values()];
  const plain = {};
  if (order.some(node => !node.group)) lanes.push(plain);
  for (const lane of lanes) {
    lane.heading = lane.label && measure(lane.label);
    lane.size = lane.heading ? across(lane.heading) : 0;
  }
  for (const [rank, node] of order.entries()) {
    Object.assign(node, measure(node.label, horizontal ? 20 : 32), {
      rank, lane: node.group ?? plain, incoming: 0, outgoing: 0,
    });
    if (node.shape === "diamond") {
      node.w *= 2;
      node.h *= 2;
    }
  }

  // Reserve tracks in the gaps, then route skips and cycles around the
  // outside. Separate tracks keep labels clear of nodes and other labels.
  const gaps = Array.from({ length: order.length + 1 }, () => []);
  const rails = [];
  let labelSpace = 0;
  for (const link of edges) {
    const { from, to, label } = link;
    link.box = label && measure(label, 22);
    const gap = gaps[from.rank + 1];
    if (to.rank === from.rank + 1 && !gap.some(track => track.direct)) {
      link.direct = true;
      if (label) from.lane.size = Math.max(from.lane.size, across(link.box));
    } else {
      link.exitOffset = 14 * ++from.outgoing;
      link.entry = { offset: 14 * ++to.incoming };
      gaps[to.rank].push(link.entry);
      if (label) labelSpace = Math.max(labelSpace, across(link.box));
      rails.push(link);
    }
    gap.push(link);
  }
  for (const node of order) {
    const side = horizontal ? "h" : "w";
    const padding = node.shape === "stadium" ? node.h : 32;
    node[side] = Math.max(node[side], 28 * Math.max(node.incoming, node.outgoing) + padding);
    node.lane.size = Math.max(node.lane.size, across(node));
  }
  let breadth = 12;
  for (const lane of lanes) {
    lane.start = breadth;
    lane.size += 32;
    lane.center = breadth + lane.size / 2;
    breadth += lane.size + 12;
  }
  const labelCenter = breadth + labelSpace / 2;
  breadth += labelSpace;
  for (const link of rails) {
    link.rail = breadth + 12;
    breadth += 18;
  }
  let length = 12 + Math.max(0, ...lanes.map(lane => lane.heading ? along(lane.heading) : 0));
  for (const [index, gap] of gaps.entries()) {
    length += 8;
    // Outbound tracks leave before the direct caption, inbound tracks
    // arrive afterwards. Each arrow gets its own port on the outline.
    const priority = track => track.exitOffset ? -track.exitOffset : track.offset ?? 0;
    gap.sort((a, b) => priority(a) - priority(b));
    for (const track of gap) {
      const size = track.box ? along(track.box) + 10 : 20;
      track.position = length + size / 2;
      length += size;
    }
    length += 8;
    const node = order[index];
    if (node) {
      node.start = length;
      length += along(node);
      node.end = length;
    }
  }
  length += 12;
  const point = (a, b) => horizontal ? [direction === "RL" ? length - b : b, a] : [a, b];
  let svg = "";
  for (const lane of groups.values()) {
    svg += rect("group", ...point(lane.start, 6), horizontal ? length - 12 : lane.size, horizontal ? lane.size : length - 12);
    svg += text(lane.heading, ...point(lane.center, 12 + along(lane.heading) / 2));
  }
  let captions = "";
  const descriptions = [];
  function port(node, offset, sign) {
    let inset = node.shape === "diamond" ? offset * along(node) / across(node) : 0;
    if (horizontal && node.shape === "stadium") {
      const radius = node.h / 2;
      inset = radius - Math.sqrt(radius ** 2 - offset ** 2);
    }
    return point(node.lane.center + offset, sign > 0 ? node.end - inset : node.start + inset);
  }
  for (const { from, to, direct, position, rail, entry, exitOffset = 0, box, type, label } of edges) {
    const entryOffset = entry?.offset ?? 0;
    const a = from.lane.center + exitOffset;
    const b = to.lane.center + entryOffset;
    const path = [port(from, exitOffset, 1)];
    if (!direct || a !== b) {
      path.push(point(a, position));
      if (!direct) path.push(point(rail, position), point(rail, entry.position));
      path.push(point(b, direct ? position : entry.position));
    }
    path.push(port(to, entryOffset, -1));
    svg += edge("M" + path.join("L"), id, type);
    if (box) captions += caption(box, ...point(direct ? (a + b) / 2 : labelCenter, position));
    descriptions.push(from.label + (label ? " (" + label + ")" : "") + " → " + to.label);
  }
  for (const node of order) {
    svg += drawNode(node, ...point(node.lane.center, (node.start + node.end) / 2));
  }
  for (const node of order) {
    if (!edges.some(e => e.from === node || e.to === node)) descriptions.push(node.label);
  }
  return {
    width: horizontal ? length : breadth, height: horizontal ? breadth : length,
    title: "Flowchart: " + descriptions.join(". "), svg: svg + captions,
  };
}

function sequence(rows, id) {
  const people = new Map();
  const events = [];
  function person(name) {
    if (!people.has(name)) people.set(name, { label: name, index: people.size });
    return people.get(name);
  }
  for (const { value, fail } of rows) {
    const declaration = /^(actor|participant)\s+([\w-]+)(?:\s+as\s+(.+))?$/.exec(value);
    if (declaration) {
      const [, kind, name, label] = declaration;
      const item = person(name);
      if (item.kind) fail();
      Object.assign(item, { kind, label: label ?? name });
      continue;
    }
    const message = /^(\w+(?:-\w+)*)\s*(--?>>?)\s*(\w+(?:-\w+)*)\s*:\s*(.+)$/.exec(value);
    const note = /^Note\s+(over|left of|right of)\s+([\w-]+)(?:\s*,\s*([\w-]+))?\s*:\s*(.+)$/i.exec(value);
    if (message) {
      const [, a, arrow, b, label] = message;
      events.push({ from: person(a), to: person(b), arrow, label });
    } else if (note) {
      const [, placement, a, b, label] = note;
      if (b && placement.toLowerCase() !== "over") fail();
      events.push({ from: person(a), to: person(b ?? a), note: placement.toLowerCase(), label });
    } else fail();
  }

  const participants = [...people.values()];
  let spacing = 140;
  let header = 0;
  for (const item of participants) {
    item.box = measure(item.label, 18);
    spacing = Math.max(spacing, item.box.w + 20);
    header = Math.max(header, item.box.h);
  }
  for (const event of events) {
    event.box = measure(event.label, 25);
    spacing = Math.max(spacing, event.box.w + 24);
  }
  const last = participants.at(-1);
  const left = events.some(e => e.note === "left of" && !e.from.index);
  const right = events.some(e => e.from === last && (e.note === "right of" || (!e.note && e.from === e.to)));
  const width = spacing * people.size + (Number(left) + Number(right)) * spacing / 2;
  const height = header + 92 + events.reduce((n, e) => n + e.box.h + 32, 0);
  let svg = "";
  for (const item of participants) {
    const x = item.x = spacing * (item.index + (left ? 1 : 0.5));
    svg += `<path class="lifeline" d="M${x} ${header + 54}V${height - 12}"/>`;
    if (item.kind === "actor") {
      svg += `<g class="actor" transform="translate(${x} 18)"><circle r="7"/><path d="M0 7V22M-12 13H12M-10 32L0 22L10 32"/></g>`;
    }
    svg += caption(item.box, x, 54 + header / 2, "node");
  }
  let y = header + 68;
  const descriptions = participants.map(p => p.label);
  for (const { from, to, box, note, arrow, label } of events) {
    const middle = (from.x + to.x) / 2;
    if (note) {
      const offset = note === "over" ? 0 : (note === "left of" ? -1 : 1) * (box.w / 2 + 10);
      svg += caption(box, middle + offset, y + box.h / 2, "note");
      descriptions.push(`Note ${note} ${from.label}${to === from ? "" : ", " + to.label}: ${label}`);
    } else {
      const line = y + box.h + 5;
      const self = from === to;
      const path = `M${from.x} ${line}` + (self ? "h38v20h-38" : "H" + to.x);
      svg += edge(path, arrow.endsWith(">>") ? id : id + "_open", arrow.startsWith("--") ? "dashed" : "solid");
      svg += caption(box, self ? middle + box.w / 2 + 8 : middle, y + box.h / 2);
      descriptions.push(`${from.label} → ${to.label}: ${label}`);
    }
    y += box.h + 32;
  }
  return { width, height, svg, title: "Sequence: " + descriptions.join(". ") };
}

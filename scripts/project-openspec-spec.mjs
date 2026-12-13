// Only headings outside fenced Markdown code delimit OpenSpec sections or blocks.
function markdownLines(source) {
  let fence;
  return source.replace(/\r\n?/g, "\n").split("\n").map(line => {
    const marker = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) {
        fence = undefined;
      }
      return { line, fenced: true };
    }
    if (marker) fence = marker[1];
    return { line, fenced: Boolean(fence) };
  });
}

const headingName = name => name.replace(/[ \t]+#+[ \t]*$/, "").trim();
const rawMarkdown = lines => lines.map(({ line }) => line).join("\n");

function markdownBlocks(lines, heading) {
  const blocks = [{ lines: [] }];
  for (const entry of lines) {
    const match = !entry.fenced && heading.exec(entry.line);
    if (match) blocks.push({ name: headingName(match[1]), header: entry.line, lines: [] });
    else blocks.at(-1).lines.push(entry);
  }
  return blocks;
}

const sections = source => markdownBlocks(markdownLines(source), /^##[ \t]+(.+)$/);
const requirementBlocks = lines => markdownBlocks(lines, /^###[ \t]*Requirement:[ \t]*(.+)$/i);
const requirementText = block => [block.header, rawMarkdown(block.lines)].join("\n").trimEnd();

// A retired capability has no archive file and contributes zero projected bytes.
export function projectSpec(current, delta, change, capability, options) {
  const incoming = sections(delta);
  const operation = name => incoming.filter(section => section.name?.toLowerCase() === name);
  const purpose = rawMarkdown(operation("purpose")[0]?.lines ?? []).trim() ||
    ('TBD - created by archiving change ' + change + '. Update Purpose after archive.');
  const baseline = current ?? ('# ' + capability + ' Specification\n\n## Purpose\n\n' + purpose + '\n\n## Requirements\n');
  const existing = sections(baseline);
  const requirementsIndex = existing.findIndex(section => section.name?.toLowerCase() === "requirements");
  if (requirementsIndex < 0) throw new Error("Current spec is missing its Requirements section");
  const requirements = existing[requirementsIndex];
  const [preamble, ...blocks] = requirementBlocks(requirements.lines);
  const byName = new Map(blocks.map(block => [block.name, requirementText(block)]));
  const order = [...byName.keys()];
  let changed = current === undefined;
  for (const { lines } of operation("renamed requirements")) {
    let from;
    for (const { line, fenced } of lines) {
      const match = !fenced && /^[ \t]*[-*+]?[ \t]*(FROM|TO):[ \t]*\x60?###[ \t]*Requirement:[ \t]*(.+?)\x60?[ \t]*$/.exec(line);
      if (!match) continue;
      const name = headingName(match[2]);
      if (match[1] === "FROM" && !from) {
        from = name;
        continue;
      }
      if (match[1] !== "TO" || !from) throw new Error("Unpaired RENAMED requirement");
      if (byName.has(from) && !byName.has(name)) {
        const content = byName.get(from);
        byName.delete(from);
        byName.set(name, '### Requirement: ' + name + '\n' + content.split("\n").slice(1).join("\n"));
        order[order.indexOf(from)] = name;
        changed = true;
      } else if (byName.has(from) || !byName.has(name)) {
        throw new Error("RENAMED requirement conflicts with current spec: " + from + " → " + name);
      }
      from = undefined;
    }
    if (from) throw new Error("Unpaired RENAMED requirement");
  }
  for (const { lines } of operation("removed requirements")) {
    for (const { line, fenced } of lines) {
      if (fenced) continue;
      const match = /^(?:[ \t]*[-*+][ \t]*\x60?)?###[ \t]*Requirement:[ \t]*(.+?)\x60?[ \t]*$/i.exec(line);
      if (match && byName.delete(headingName(match[1]))) {
        order.splice(order.indexOf(headingName(match[1])), 1);
        changed = true;
      }
    }
  }
  for (const kind of ["modified", "added"]) {
    for (const { lines } of operation(kind + " requirements")) {
      for (const block of requirementBlocks(lines).slice(1)) {
        const text = requirementText(block);
        const prior = byName.get(block.name);
        if (prior === text) continue;
        if (kind === "modified" ? prior === undefined : prior !== undefined) {
          throw new Error(kind.toUpperCase() + " requirement conflicts with current spec: " + block.name);
        }
        byName.set(block.name, text);
        if (kind === "added") order.push(block.name);
        changed = true;
      }
    }
  }
  if (!changed) return baseline;
  if (!order.length) {
    if (current === undefined) throw new Error("New capability delta adds no requirements: " + capability);
    // Archive sizing omits policy. Active metadata validation always supplies a boolean.
    if (options?.retireCapabilities === false) throw new Error("Removing all requirements requires retire_capabilities: true");
    return "";
  }
  const joinSections = blocks => blocks.map(({ header, lines }) => [header, rawMarkdown(lines)].filter(Boolean).join("\n")).join("\n");
  const output = [
    joinSections(existing.slice(0, requirementsIndex)).trimEnd(),
    requirements.header,
    rawMarkdown(preamble.lines).trimEnd(),
    ...order.map(name => byName.get(name)),
    joinSections(existing.slice(requirementsIndex + 1)).trim(),
  ].filter(Boolean).join("\n\n");
  return rawMarkdown(markdownLines(output).filter(({ line, fenced }, index, lines) =>
    fenced || line !== "" || lines[index - 1]?.line !== "")).trimEnd() + "\n";
}

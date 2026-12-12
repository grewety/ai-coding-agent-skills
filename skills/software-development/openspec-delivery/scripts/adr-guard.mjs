import { intentAdrAdopted, intentDriven, planningBudget, planningLayout, requireAdrInventory, verifyAdrInventory, validCapabilityPath } from "./planning-inventory.mjs";

const numbered = /^adr\/([0-9]{4})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;
const need = (condition, message) => { if (!condition) throw new Error(message); };
const field = /^(?:- )?(?:\*\*)?(Status|Date|Supersedes)(?:\*\*)?:(?:\*\*)?[ \t]+(.+)$/i;
const fenceLine = /^ {0,3}(`{3,}|~{3,})([^\r\n]*)(?:\r?\n|$)$/;
const closes = (marker, fence) => marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim();

function decision(source, label, draft = false, number) {
  const lines = source.split(/(?<=\n)/);
  const title = /^# ([^\r\n]+)\r?\n$/.exec(lines[0]);
  need(title, `Expected a decision title in ${label}`);
  const prefix = /^(?:ADR-([0-9]{4}): |([0-9]{4})\. )/.exec(title[1]);
  if (prefix) {
    need(!draft && (prefix[1] ?? prefix[2]) === number, `ADR title number differs from its filename in ${label}`);
    lines[0] = "# " + lines[0].slice(2 + prefix[0].length);
  }
  const headers = new Map();
  let i = 1;
  for (; i < lines.length; i++) {
    const line = lines[i].replace(/\r?\n$/, "");
    if (!line.trim()) continue;
    const match = field.exec(line);
    if (!match) {
      break;
    }
    const key = match[1].toLowerCase();
    need(!headers.has(key), `Duplicate ADR ${key} in ${label}`);
    headers.set(key, match[2].trim());
    if (key !== "supersedes") lines[i] = lines[i].replace(match[2], "<value>");
  }
  const status = headers.get("status") ?? "";
  const accepted = /^accepted(?:, supersedes ADR-[0-9]{4})?$/i.test(status);
  need(draft ? /^proposed$/i.test(status) : accepted || /^(proposed|draft|rejected|deprecated|superseded)$/i.test(status),
    `Invalid ADR status in ${label}`);
  const date = headers.get("date");
  if (draft) need(date === "YYYY-MM-DD", `Expected ADR date placeholder in ${label}`);
  else if (accepted || date !== undefined && date !== "YYYY-MM-DD") {
    const parsed = new Date(`${date}T00:00:00.000Z`);
    need(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === date,
      `Invalid ADR date in ${label}`);
  }
  const refs = headers.has("supersedes") ? headers.get("supersedes").split(/,[ \t]*/) : [];
  need(new Set(refs).size === refs.length && refs.every((ref) => /^ADR-[0-9]{4}$/.test(ref) || numbered.test(ref)),
    `Unsafe or duplicate Supersedes reference in ${label}`);
  const hint = /, supersedes (ADR-[0-9]{4})$/i.exec(status)?.[1].toUpperCase();
  need(!hint || refs.some((ref) => ref === hint || numbered.exec(ref)?.[1] === hint.slice(4)),
    `ADR status and Supersedes disagree in ${label}`);
  const body = lines.slice(i);
  let fence;
  for (const line of body) {
    const marker = fenceLine.exec(line);
    if (fence) {
      if (closes(marker, fence)) fence = undefined;
    } else if (marker) fence = marker[1];
    else need(!/^ {0,3}(?:[-*+] )?(?:\*\*)?(?:Status|Date|Supersedes)(?:\*\*)?[ \t]*:/i.test(line),
      `ADR fields must occur once in the header: ${label}`);
  }
  need(body.some((line) => /\S/.test(line)) && !fence, `Missing or malformed ADR decision content in ${label}`);
  return { accepted, refs, content: lines.join("") };
}

export function stagedDecisions(source) {
  const decisions = new Set();
  let fence, draft, none = false;
  for (const line of source.split(/(?<=\n)/)) {
    const marker = fenceLine.exec(line);
    if (fence) {
      if (closes(marker, fence)) {
        fence = undefined;
        if (draft !== undefined) {
          const { content } = decision(draft, "frozen adr.md", true);
          need(!decisions.has(content), "Ambiguous duplicate decisions in frozen adr.md");
          decisions.add(content);
          draft = undefined;
        }
      } else if (draft !== undefined) draft += line;
    } else if (marker) {
      fence = marker[1];
      if (marker[2].trim() === "adr") draft = "";
    } else if (/^- None - no major durable architectural decisions were introduced\.[ \t]*(?:\r?\n|$)$/.test(line)) {
      need(!none, "Duplicate no-decision declaration in frozen adr.md");
      none = true;
    }
  }
  need(!fence && (decisions.size > 0) !== none, "Frozen adr.md must stage decisions in adr fences or explicitly record no durable decision");
  return decisions;
}

export function confineAdrDraft(change, paths, inputs) {
  const { directory } = planningLayout(change, true);
  need(paths.every((file) => file.startsWith(`${directory}/`) && Object.hasOwn(inputs, file)),
    "Intent-driven pre-freeze writes must stay within the change planning directory");
}

export function verifyAdrConfig(integrated, current, selection) {
  need(integrated === current || !(intentDriven(integrated) || intentDriven(integrated, selection)),
    "Intent-driven pre-freeze planning requires openspec/config.yaml to match the integrated parent");
}

const unresolvedRules = "Cannot resolve OpenSpec rules.proposal for unattended propose-to-freeze. Use an attended draft or express the rules as a literal YAML list of text.";
const stripComment = (line) => line.replace(/(?:^|[ \t])#.*$/, "").trim();

function yamlMappingEntry(lines, name) {
  if (!lines.length) return undefined;
  const indent = lines[0].indent;
  const keys = new Set();
  let current, entry;
  for (const line of lines) {
    need(line.indent >= indent, unresolvedRules);
    if (line.indent > indent) {
      if (current === name) entry.body.push(line);
      continue;
    }
    const key = /^(?:([\w-]+)|"([\w-]+)"|'([\w-]+)')[ \t]*:(?:[ \t]+(.*)|[ \t]*)$/.exec(line.text);
    need(key, unresolvedRules);
    current = key[1] ?? key[2] ?? key[3];
    need(!keys.has(current), unresolvedRules);
    keys.add(current);
    if (current === name) entry = { text: key[4] ?? "", body: [] };
  }
  return entry;
}

function literalProposalRules(config) {
  const lines = config.replace(/^\uFEFF/, "").split(/\r?\n/).map((line) => ({
    text: line.trim(), indent: line.search(/\S/), tab: /^ *\t/.test(line),
  })).filter(({ text }) => text && !text.startsWith("#"));
  if (lines[0]?.text === "---") lines.shift();
  if (lines.at(-1)?.text === "...") lines.pop();
  need(!lines.some(({ tab }) => tab), unresolvedRules);
  const rules = yamlMappingEntry(lines, "rules");
  if (!rules) return [];
  const rulesValue = stripComment(rules.text);
  if (rulesValue === "{}" && !rules.body.length) return [];
  need(!rulesValue, unresolvedRules);
  const proposal = yamlMappingEntry(rules.body, "proposal");
  if (!proposal) return [];
  const proposalValue = stripComment(proposal.text);
  if (proposalValue === "[]" && !proposal.body.length) return [];
  need(!proposalValue, unresolvedRules);
  const items = [];
  const indent = proposal.body[0]?.indent;
  let current;
  for (const { text, indent: level } of proposal.body) {
    if (level === indent) {
      const match = /^-[ \t]+(.+)$/.exec(text);
      if (!match) throw new Error(unresolvedRules);
      const [, item] = match;
      current = [item];
      items.push(current);
    } else {
      need(level > indent && current, unresolvedRules);
      current.push(text);
    }
  }
  return items.map(([first, ...rest]) => {
    const scalar = stripComment(first);
    if (/^[>|][+-]?$/.test(scalar)) return rest.join(" ");
    const source = [first, ...rest].join(" ");
    if (source.startsWith("'")) {
      const value = /^'((?:[^']|'')*)'(?:[ \t]+#.*)?$/.exec(source);
      need(value, unresolvedRules);
      return value[1].replaceAll("''", "'");
    }
    if (source.startsWith('"')) {
      const value = /^("(?:[^"\\]|\\.)*")(?:[ \t]+#.*)?$/.exec(source);
      need(value, unresolvedRules);
      try { return JSON.parse(value[1]); }
      catch { throw new Error(unresolvedRules); }
    }
    const plain = stripComment(source);
    need(plain && !/^[&*!{\[>|%@`?:-]|:[ \t]/.test(plain), unresolvedRules);
    return plain;
  });
}

function requiresInteractiveStep(item) {
  const interactive = /\b(?:interactive(?:[- ]only|[ \t]+(?:step|session|workshop|interview|skill|review|dialogue|exercise))|grill[- ](?:me|with[- ]docs))\b/i;
  const optional = /^(?:do not|don't|never|may|can|optionally|optional)\b|\b(?:must not|shall not|not required|not mandatory|is optional|if (?:desired|helpful|available|needed|the operator is available))\b/i;
  const directive = /^(?:(?:you|we|the (?:driver|agent|proposer))[ \t]+)?(?:(?:please|always|must|shall|need to|(?:is|are) required to)[ \t]+)*(?:use|run|invoke|apply|follow|complete|conduct|ask|require|perform|launch|start|request)\b/i;
  const obligation = /\b(?:must|shall|need to|(?:is|are) required to)[ \t]+(?:use|run|invoke|apply|follow|complete|conduct|ask|require|perform|launch|start|request)\b/i;
  const requirement = /(?:^|[,—][ \t]+)(?:(?:an?|the)[ \t]+)?(?:grill[- ](?:me|with[- ]docs)|interactive[- ](?:only|step|session|workshop|interview|skill|review|dialogue|exercise))\b.*\b(?:is required|is mandatory|must be (?:used|run|completed))\b/i;
  return item.trim().split(/(?<=[.!?;])\s+/).some((sentence) =>
    interactive.test(sentence) && !optional.test(sentence) &&
    (directive.test(sentence) || obligation.test(sentence) || requirement.test(sentence)));
}

export function checkUnattendedProposalRules(config) {
  need(!literalProposalRules(config).some(requiresInteractiveStep),
    "Unattended propose-to-freeze requires an interactive proposal step. Use an attended draft and complete the proposal rule with the operator.");
}

function readLedger(repo, ref, entries, read) {
  const records = new Map();
  const ids = new Map();
  const budget = planningBudget(true);
  for (const [file, entry] of entries(repo, ref, ["adr"])) {
    if (file === "adr" && entry.type === "tree") continue;
    if (file === "adr/README.md" && entry.type === "blob" && entry.mode === "100644") continue;
    const match = numbered.exec(file);
    need(match && match[1] !== "0000" && entry.type === "blob" && entry.mode === "100644",
      `Unsafe numbered ADR path or file type: ${file}`);
    const id = "ADR-" + match[1];
    need(!ids.has(id), `Ambiguous numbered ADR inventory: ${file}`);
    const source = read(repo, ref, file);
    budget.add(file, Buffer.byteLength(source));
    ids.set(id, file);
    records.set(file, { mode: entry.mode, oid: entry.oid, number: Number(match[1]), ...decision(source, file, false, match[1]) });
  }
  const visiting = new Set(), visited = new Set();
  function visit(file) {
    need(!visiting.has(file), `Supersedes cycle at ${file}`);
    if (visited.has(file)) return;
    visiting.add(file);
    const targets = new Set();
    for (const ref of records.get(file).refs) {
      const target = ref.startsWith("ADR-") ? ids.get(ref) : ref;
      need(records.get(target)?.accepted && !targets.has(target), `Invalid or ambiguous Supersedes target: ${ref} in ${file}`);
      targets.add(target);
      visit(target);
    }
    visiting.delete(file);
    visited.add(file);
  }
  for (const file of records.keys()) visit(file);
  return records;
}

export function createAdrGuard({ entries, committedDocument: read }) {
  const selected = (repo, ref, layout) => intentDriven(read(repo, ref, layout.required[0]), read(repo, ref, layout.required[1]));
  const adopted = (repo, ref) => {
    const contracts = entries(repo, ref, ["AGENTS.md", "CLAUDE.md"]);
    const file = contracts.has("AGENTS.md") ? "AGENTS.md" : "CLAUDE.md";
    return contracts.has(file) && intentAdrAdopted(read(repo, ref, file));
  };
  const verifyCandidate = ({ repo, base, plan, head, change }, complete = false) => {
    const layout = planningLayout(change, true);
    if (!selected(repo, plan, layout)) return new Map();
    const pending = stagedDecisions(read(repo, plan, layout.adr));
    const before = readLedger(repo, base, entries, read);
    const after = readLedger(repo, head, entries, read);
    for (const [file, record] of before) {
      const current = after.get(file);
      if (record.accepted) need(current?.oid === record.oid && current.mode === record.mode, `Accepted ADR is immutable: ${file}`);
      else need(!current?.accepted, `Use a new numbered ADR for acceptance: ${file}`);
    }
    let number = Math.max(0, ...[...before.values()].map((record) => record.number));
    for (const [file, record] of [...after].filter(([file]) => !before.has(file)).sort(([a], [b]) => a.localeCompare(b))) {
      need(record.number === ++number, `Expected next sequential ADR number: ${file}`);
      need(record.accepted && pending.delete(record.content), `ADR has no unique frozen approved source decision: ${file}`);
    }
    if (complete) need(!pending.size, `Missing ${pending.size} approved ADR materialization(s) at finish`);
    return new Map([...after].filter(([, record]) => record.accepted)
      .map(([file, { mode, oid }]) => [file, { mode, oid }]));
  };
  return {
    checkCandidateParent({ repo, base, plan, target, change }, parents) {
      if (parents.length === 1 && target) return;
      const possibleParents = parents.length === 1 ? parents : new Set([base, ...parents]);
      if (![...possibleParents].some((ref) => adopted(repo, ref)) || !selected(repo, plan, planningLayout(change, true))) return;
      need(parents.length === 1, "Intent-driven ADR admission requires exactly one integrated plan parent");
      need(target, "Intent-driven ADR admission requires an exact integrated target");
    },
    verifyPlan(repo, parent, ref, change, paths, inputs) {
      const layout = planningLayout(change, true);
      const [config, selection] = layout.required;
      if (paths.includes(config)) verifyAdrConfig(read(repo, parent, config), read(repo, ref, config), read(repo, ref, selection));
      if (!verifyAdrInventory(layout, Object.keys(inputs), (file) => read(repo, ref, file))) return false;
      confineAdrDraft(change, paths, inputs);
      stagedDecisions(read(repo, ref, layout.adr));
      readLedger(repo, parent, entries, read);
      return true;
    },
    verifyHead({ repo, change }, head, inputs) {
      requireAdrInventory(planningLayout(change, true), Object.keys(inputs), (file) => read(repo, head, file));
    },
    verifyCandidate,
    verifyIntegrated(snapshot, revisions) {
      const accepted = verifyCandidate(snapshot, true);
      for (const head of new Set(revisions)) {
        const integrated = readLedger(snapshot.repo, head, entries, read);
        for (const [file, { mode, oid }] of accepted) {
          const entry = integrated.get(file);
          need(entry?.mode === mode && entry.oid === oid, `Integrated ADR differs from the accepted candidate: ${file}`);
        }
      }
    },
  };
}

// Verify promoted requirements and the committed archive transition.
const requirementMark = /^### Requirement: (\S.*)$/;
const operationMark = /^## (ADDED|MODIFIED|REMOVED|RENAMED) Requirements$/;

// Match only real headings. Fenced examples may contain OpenSpec-like headings.
function headings(source) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const found = [];
  let fence = null;
  let comment = false;
  for (const [index, line] of lines.entries()) {
    const mark = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim()) fence = null;
      continue;
    }
    if (comment) { if (line.includes("-->")) comment = false; continue; }
    if (line.trimStart().startsWith("<!--")) { comment = !line.includes("-->"); continue; }
    if (mark) { fence = mark[1]; continue; }
    if (/^#{1,3} /.test(line)) found.push({ index, heading: line.trimEnd() });
  }
  need(!fence && !comment, "Unclosed Markdown block");
  return found.map(({ index, heading }, i) => ({ heading, body: lines.slice(index + 1, found[i + 1]?.index)
    .join("\n").replace(/^\n+|\n+$/g, "").trimEnd() }));
}

export function specIdentity(source, capability) {
  const match = /^(?:\uFEFF)?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
  need(match, "Missing current-spec identity frontmatter");
  const entries = new Map();
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const field = /^([a-z_]+):[ \t]+([a-z0-9/-]+)(?:[ \t]+#.*)?[ \t]*$/.exec(line.trimEnd());
    need(field && !entries.has(field[1]), "Invalid or duplicate current-spec metadata field");
    entries.set(field[1], field[2]);
  }
  need(entries.size === 3 && entries.get("metadata_version") === "1" && entries.get("artifact") === "spec" &&
    entries.get("capability") === capability, "Current-spec identity metadata does not match the capability");
  return match[0].length;
}

function currentSpec(source, capability) {
  const requirements = new Map();
  for (const section of headings(source.slice(specIdentity(source, capability)))) {
    const req = requirementMark.exec(section.heading);
    if (!req) continue;
    need(section.body && !requirements.has(req[1]), `Empty or duplicate current requirement: ${req[1]}`);
    requirements.set(req[1], section.body);
  }
  // A valid capability may have its last requirement removed.
  return requirements;
}

function operations(source) {
  const results = [];
  let action = null;
  for (const section of headings(source)) {
    const operation = operationMark.exec(section.heading);
    if (operation) {
      action = operation[1];
      if (action === "RENAMED") {
        const lines = section.body.split("\n").filter((line) => line.trim());
        need(lines.length > 0 && lines.length % 2 === 0, "Incomplete requirement rename");
        for (let i = 0; i < lines.length; i += 2) {
          const from = /^[-*] FROM: `?### Requirement: ([^`]+)`?$/.exec(lines[i])?.[1]?.trim();
          const to = /^[-*] TO: `?### Requirement: ([^`]+)`?$/.exec(lines[i + 1])?.[1]?.trim();
          need(from && to && from !== to, "Invalid FROM/TO requirement rename");
          results.push({ action, name: from, to });
        }
      } else need(!section.body.trim(), `Unexpected text in ${action} Requirements section`);
    } else {
      const req = requirementMark.exec(section.heading);
      if (req) {
        need(action && action !== "RENAMED" && (action === "REMOVED" || section.body), `Invalid delta requirement: ${req[1]}`);
        results.push({ action, name: req[1], body: section.body });
      } else if (section.heading.startsWith("## ")) action = null;
    }
  }
  need(results.length > 0 && new Set(results.map(({ name, action }) => `${action}:${name}`)).size === results.length,
    "Empty or duplicate delta requirements");
  return results;
}

export function checkPromotion({ capability, delta, current, previous }) {
  need(validCapabilityPath(capability), "Invalid capability path");
  const actual = currentSpec(current, capability);
  const changes = operations(delta);
  const renamedTo = new Map(changes.filter(({ action }) => action === "RENAMED").map((entry) => [entry.to, entry.name]));
  const renamedFrom = new Set(renamedTo.values());
  const replaced = new Set(changes.filter(({ action }) => action === "MODIFIED").map(({ name }) => name));
  const parent = renamedTo.size ? currentSpec(previous, capability) : null;
  need(renamedTo.size === renamedFrom.size && changes.filter(({ action }) => action === "RENAMED").length === renamedTo.size,
    "Ambiguous requirement rename");
  for (const { action, name, body, to } of changes) {
    if (action === "ADDED" || action === "MODIFIED") {
      need(actual.get(name) === body, `Requirement ${name} is missing or differs from the delta`);
    } else {
      need(!actual.has(name), `Requirement ${name} still exists`);
      if (action === "RENAMED") need(parent.has(name) && actual.has(to) &&
        (replaced.has(to) || actual.get(to) === parent.get(name)), `Renamed requirement ${to} differs from its source`);
    }
  }
  return changes.length;
}

export function archivePromotionState({ capability, delta, current, previous }) {
  const changes = operations(delta);
  if (current === undefined) {
    need(changes.every(({ action }) => action === "ADDED"), "A missing current spec can only receive added requirements");
    return "pending";
  }
  const actual = currentSpec(current, capability);
  const prior = previous === undefined ? null : currentSpec(previous, capability);
  try {
    checkPromotion({ capability, delta, current, previous });
    return "promoted";
  } catch {
    // Proceed only when the entire delta can still be applied to its expected preimages.
    const pending = changes.every(({ action, name, to }) => {
      if (action === "ADDED") return !actual.has(name);
      if (action === "RENAMED" && actual.has(to)) return false;
      return actual.has(name) && prior?.get(name) === actual.get(name);
    });
    need(pending, `Partially promoted, conflicting or unpinned delta: ${capability}`);
    return "pending";
  }
}

const canonicalize = (value) => {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize(value[key])]));
  return value;
};
export const stableJson = (value) => JSON.stringify(canonicalize(value));

export function verifyChildGatePolicy({ integratedSpec, childArgv }) {
  // Reject illustrative headings in fenced examples or comments. Adoption must
  // be a real top-level requirement in the committed current spec.
  let fence = null;
  let comment = false;
  let adopted = false;
  for (const line of typeof integratedSpec === "string" ? integratedSpec.split(/\r?\n/) : []) {
    if (comment) { if (line.includes("-->")) comment = false; continue; }
    if (/^\s*<!--/.test(line)) { comment = !line.includes("-->"); continue; }
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length) fence = null;
      continue;
    }
    if (!fence && line === "### Requirement: Verified checkbox-only gate inheritance") adopted = true;
  }
  need(adopted && !fence && !comment, "The integrated parent does not adopt checkbox-child gate inheritance");
  need(stableJson(childArgv) === stableJson( [["openspec", "validate", "--all", "--strict"],
    ["npm", "run", "validate:openspec", "--", "--require-issue"]]),
  "The checkbox child requires strict OpenSpec and issue-required metadata checks");
}

// Host-private paths are not portable gate evidence and can disclose profile state.
function privateGatePath(arg, previous) {
  const selector = arg.replace(/^--[\w-]+[=:]/, "");
  const inlineCode = previous === "-e" || previous === "--eval";
  if (/file:\/\//i.test(arg) || /(?:^|[=:+,\s"'])file:/i.test(arg) || /^-[A-Za-z]+file:/i.test(arg)) return true;
  const networkUrl = /^(?:https?|ssh):\/\//i.test(selector);
  const nonportable = /^(?:[A-Za-z]:|[\\/])|(?:^|[\\/])\.\.(?:[\\/]|$)/;
  return !inlineCode && !networkUrl && nonportable.test(selector) ||
    /(?:^|[=:\s"'])(?:\/(?!\/)[^\s"']+|[A-Za-z]:[\\/]|\\\\|\.\.[\\/])|^-[A-Za-z]+\//.test(arg);
}
export function portableGateCommands(commands) {
  need(commands.every(({ argv }) => Array.isArray(argv) && argv.every((arg, index) => typeof arg === "string" &&
    (index === 0 ? !/(?:^|[=\s"'])(?:\/(?:home|Users|root|tmp|private|mnt|var\/tmp|var\/folders)\/|[A-Za-z]:[\\/](?:Users|Documents and Settings)[\\/]|\\\\)/i.test(arg) : !privateGatePath(arg, argv[index - 1])))),
    "Gate command contains a private absolute host path or escaping selector. Use repository-relative paths such as tests/fixture.json.");
}

export function verifyTaskEdits(before, after, states, acceptedTaskIds) {
  need(states.every(({ id }) => id) && new Set(states.map(({ id }) => id)).size === states.length &&
    acceptedTaskIds.every((id) => states.some((task) => task.id === id)), "Ambiguous or unknown native task ID");
  const expected = before.split("");
  const taskIds = [];
  for (const { id, state, offset } of states) {
    if (before[offset] === after[offset]) continue;
    need(state === " " && after[offset] === "x" && acceptedTaskIds.includes(id),
      "Task completion requires a lowercase unchecked-to-checked edit on an accepted native task");
    expected[offset] = "x";
    taskIds.push(id);
  }
  need(taskIds.length && expected.join("") === after, "Task completion contains other byte changes");
  return taskIds;
}

export function parseGuardTree(output) {
  const tree = new Map();
  need(!output || output.endsWith("\0"), "Incomplete Git tree inventory");
  for (const line of output.split("\0").slice(0, -1)) {
    const separator = line.indexOf("\t");
    need(separator > 0, "Malformed tree entry");
    const [mode, type, oid] = line.slice(0, separator).split(" ");
    need(/^[0-7]{6}$/.test(mode ?? "") && /^[a-f0-9]{40,64}$/.test(oid ?? ""), "Malformed tree entry");
    const file = line.slice(separator + 1);
    need(!tree.has(file), "Duplicate Git planning path");
    tree.set(file, { mode, type, oid });
  }
  return tree;
}

export function parseClosureTree(bytes) {
  const records = new TextDecoder('utf-8', { fatal: true }).decode(bytes).split('\0').filter(Boolean);
  const result = new Map(records.map((record) => {
    const match = /^(100644|100755|120000|160000) (?:blob|commit) ([a-f0-9]{40,64})\t([^\0]+)$/.exec(record);
    need(match, 'Invalid committed tree entry');
    return [match[3], { mode: match[1], oid: match[2] }];
  }));
  need(result.size === records.length, 'Duplicate tree paths');
  return result;
}

export function verifyStrictGateReport(output) {
  const start = output.lastIndexOf("\n{");
  const jsonStart = start >= 0 ? start + 1 : (output.startsWith("{") ? 0 : -1);
  const end = jsonStart >= 0 ? output.lastIndexOf("}") : -1;
  const json = jsonStart >= 0 && end > jsonStart ? output.slice(jsonStart, end + 1) : "";
  let report;
  if (json) {
    try { report = JSON.parse(json); } catch {
      throw new Error("Strict security gate returned unparseable report");
    }
  } else {
    throw new Error("Strict security gate returned no parseable report");
  }
  need(report?.mode !== "parity", "Strict security gate returned a parity report");
  need(report?.mode === "strict", "Strict security gate must report strict mode");
}

export function archivePattern(change) {
  return new RegExp(`^openspec/changes/archive/\\d{4}-\\d{2}-\\d{2}-${change}/`);
}

const sameEntry = (a, b) => Boolean(a && b && a.oid === b.oid && a.mode === b.mode && a.type === b.type);
const isEvidence = (relative) => relative.startsWith("evidence/") && /\.(?:json|md|txt|log)$/.test(relative);
export const isRegular = (entry) => entry?.mode === "100644" && entry.type === "blob";
export function archivesIn(tree, change) {
  const pattern = archivePattern(change);
  return [...new Set([...tree.keys()].filter((file) => pattern.test(file)).map((file) => file.match(pattern)[0]))];
}
// One commit edge may only add new evidence or move the package into one archive.
export function verifyArchiveEdge(before, after, change, label) {
  const active = `${planningLayout(change).directory}/`;
  const pattern = archivePattern(change);
  for (const file of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(file);
    const current = after.get(file);
    if (sameEntry(old, current)) continue;
    const reject = () => { throw new Error(`Unverified target content: ${file} (${label})`); };
    if (file.startsWith(active)) {
      const relative = file.slice(active.length);
      if (!current) {
        need(archivesIn(after, change).some((prefix) => sameEntry(old, after.get(prefix + relative))), `Unverified target content: ${file} (${label})`);
        continue;
      }
      need(!old && isRegular(current) && isEvidence(relative), `Unverified target content: ${file} (${label})`);
      continue;
    }
    const archive = pattern.test(file) ? file.match(pattern)[0] : null;
    if (!archive) reject();
    const relative = file.slice(archive.length);
    need(!old, `Unverified target content: ${file} (${label})`);
    need((isRegular(current) && isEvidence(relative)) || sameEntry(current, before.get(active + relative)), `Unverified target content: ${file} (${label})`);
  }
}

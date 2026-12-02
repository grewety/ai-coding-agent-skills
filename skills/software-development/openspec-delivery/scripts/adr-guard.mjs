import { intentAdrAdopted, intentDriven, planningBudget, planningLayout, requireAdrInventory, verifyAdrInventory } from "./planning-inventory.mjs";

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

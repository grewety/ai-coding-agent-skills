export const planningLimits = Object.freeze({
  files: 256, entries: 512, bytes: 16 * 1024 * 1024, fileBytes: 4 * 1024 * 1024,
  depth: 16, outputBytes: 128 * 1024,
});

export function safePlanningPath(file) {
  return typeof file === "string" && file.split("/").every((part) =>
    part && part !== "." && part !== ".." && !/[\\:\u0000-\u001f\u007f]/.test(part));
}

export function customPlanningPath(relative) {
  const parts = relative.split("/");
  return relative === ".openspec.yaml" ||
    (parts[0].toLowerCase() !== "evidence" && parts.every((part) => !part.startsWith(".")));
}

export function planningLayout(change, custom = false) {
  if (typeof change !== "string" || change.length > 200 || change === "archive" ||
      !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(change)) throw new Error("Expected a literal OpenSpec change name");
  const directory = `openspec/changes/${change}`;
  const required = ["openspec/config.yaml", ...[".openspec.yaml", "proposal.md", "tasks.md"].map((file) => `${directory}/${file}`)];
  const specs = `${directory}/specs`;
  return { directory, required, specs, design: `${directory}/design.md`, adr: `${directory}/adr.md`,
    includes: (file) => required.includes(file) || (custom
      ? file.startsWith(`${directory}/`) && customPlanningPath(file.slice(directory.length + 1))
      : file === `${directory}/design.md` || file.startsWith(`${specs}/`)) };
}

export function validCapabilityPath(capability) {
  return capability.split("/").every((part) => /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(part));
}

export function capabilitySpec(specs, file) {
  const suffix = "/spec.md";
  if (!file.startsWith(`${specs}/`) || !file.endsWith(suffix)) return null;
  const capability = file.slice(specs.length + 1, -suffix.length);
  return validCapabilityPath(capability) ? capability : null;
}

// The marker is prospective. Only an integrated parent with custom inventory
// can select this convention, so old packets and their digests still replay.
export function intentAdrAdopted(contract) {
  const markers = [];
  let fence;
  for (const line of contract.split(/\r?\n/)) {
    const mark = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim()) fence = undefined;
    } else if (mark && (mark[1][0] === "~" || !mark[2].includes("`"))) {
      fence = mark[1];
    } else if (line.startsWith("<!-- openspec-intent-adr:")) {
      markers.push(line);
    }
  }
  if (!markers.length) return false;
  if (markers.length !== 1 || markers[0] !== "<!-- openspec-intent-adr: staged-v1 -->") {
    throw new Error("Ambiguous or unsupported Intent-Driven ADR custody marker");
  }
  return true;
}

function literalSchema(source) {
  // Recognize the portable block mapping used by OpenSpec. Reject ambiguous
  // encodings under the opt-in rather than guess at YAML alias or merge rules.
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim() && !line.trimStart().startsWith("#"));
  if (lines[0] === "---") lines.shift();
  if (lines.at(-1) === "...") lines.pop();
  if (lines.length && (/^\s/.test(lines[0]) || lines.some((line) =>
    !/^\s/.test(line) && !/^(?:[\w-]+|"[\w-]+"|'[\w-]+')[ \t]*:/.test(line)))) {
    throw new Error("OpenSpec schema selection requires a literal YAML block mapping");
  }
  const values = lines.filter((line) => /^(?:schema|"schema"|'schema')[ \t]*:/.test(line));
  if (!values.length) return undefined;
  const match = values.length === 1 &&
    /^(?:schema|"schema"|'schema')[ \t]*:[ \t]+(?:([a-z][a-z0-9-]*)|"([a-z][a-z0-9-]*)"|'([a-z][a-z0-9-]*)')(?:[ \t]+#.*)?[ \t]*$/.exec(values[0]);
  if (!match) throw new Error("Expected one literal schema in OpenSpec YAML");
  return match[1] ?? match[2] ?? match[3];
}

export function intentDriven(config, selection = "") {
  const configured = literalSchema(config);
  return (literalSchema(selection) ?? configured) === "intent-driven";
}

// The same predicate runs over committed blobs, draft hashes and review input.
export function verifyAdrInventory(layout, files, read) {
  if (!intentDriven(read(layout.required[0]), read(layout.required[1]))) return false;
  requireAdrInventory(layout, files, read);
  return true;
}

export function requireAdrInventory(layout, files, read) {
  for (const file of [layout.design, layout.adr]) {
    if (!files.includes(file)) throw new Error(`Missing intent-driven planning file: ${file}`);
    if (!read(file).trim()) throw new Error(`Empty intent-driven planning file: ${file}`);
  }
  if (!files.some((file) => capabilitySpec(layout.specs, file) && read(file).trim())) {
    throw new Error("Missing nonempty intent-driven delta spec at a valid capability path");
  }
}

export function planningBudget(custom = false) {
  let files = 0;
  let entries = 0;
  let visited = 0;
  let bytes = 0;
  let outputBytes = 0;
  const seen = new Set();
  return {
    visit() {
      if (++visited > planningLimits.entries) throw new Error("Planning inventory traversal entry limit exceeded");
    },
    add(file, size) {
      if (!safePlanningPath(file) || seen.has(file)) throw new Error(`Unsafe or duplicate planning path: ${file}`);
      if (custom) {
        const alias = file.toLowerCase();
        if (!file.split("/").every((part) => /^[a-zA-Z0-9_.@+-]+$/.test(part) &&
            !part.endsWith(".") && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)) ||
            seen.has(alias)) throw new Error(`Unsafe or aliased planning path: ${file}`);
        seen.add(alias);
      } else seen.add(file);
      if (file.split("/").length > planningLimits.depth) throw new Error(`Planning inventory depth limit exceeded: ${file}`);
      if (++entries > planningLimits.entries) throw new Error("Planning inventory entry limit exceeded");
      // Charge each path plus a ceiling for Git entry framing or its JSON hash.
      outputBytes += Buffer.byteLength(JSON.stringify(file)) + 96;
      if (outputBytes > planningLimits.outputBytes) throw new Error("Planning inventory output limit exceeded");
      if (size === null) return;
      if (++files > planningLimits.files) throw new Error("Planning inventory file limit exceeded");
      if (!Number.isSafeInteger(size) || size < 0 || size > planningLimits.fileBytes) throw new Error(`Planning input is too large or invalid: ${file}`);
      bytes += size;
      if (bytes > planningLimits.bytes) throw new Error("Planning inventory aggregate byte limit exceeded");
    },
    totals: () => ({ files, entries, bytes, outputBytes }),
  };
}

export function validatePlanningInputs(change, inputs, totals, custom = false) {
  const layout = planningLayout(change, custom);
  if (!inputs || typeof inputs !== "object" || Array.isArray(inputs) ||
      !layout.required.every((file) => Object.hasOwn(inputs, file))) throw new Error("Incomplete planning inventory inputs");
  const budget = planningBudget(custom);
  for (const [file, hash] of Object.entries(inputs)) {
    if (!layout.includes(file) || typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash)) throw new Error("Invalid planning inventory inputs");
    budget.add(file, 0);
  }
  // Older observations only carried hashes. Byte accounting comes from a fresh
  // guard inventory when those callers make an acceptance decision.
  if (totals !== undefined) {
    const minimum = budget.totals();
    if (!totals || totals.files !== minimum.files ||
        !Number.isSafeInteger(totals.entries) || totals.entries < minimum.entries || totals.entries > planningLimits.entries ||
        !Number.isSafeInteger(totals.bytes) || totals.bytes < 0 || totals.bytes > planningLimits.bytes ||
        !Number.isSafeInteger(totals.outputBytes) || totals.outputBytes < minimum.outputBytes || totals.outputBytes > planningLimits.outputBytes) {
      throw new Error("Invalid planning inventory totals");
    }
  }
}

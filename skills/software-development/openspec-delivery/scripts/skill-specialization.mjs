import { readFileSync, realpathSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const categories = new Set(["planning-conventions", "testing", "comments", "logging",
  "verification-commands", "domain-style"]);

function check(condition, message) {
  if (!condition) throw new Error("Skill specialization: " + message);
}

function attempt(message, operation) {
  try {
    return operation();
  } catch {
    throw new Error("Skill specialization: " + message);
  }
}

function readSkill(root, file, seen) {
  check(typeof file === "string" && !/[:\\\x00-\x1f]/.test(file) &&
    file.split("/").every(part => part && part !== "." && part !== ".." && !/[. ]$/.test(part)),
    "expected a relative skill path without traversal");
  let location = root;
  for (const part of file.split("/")) {
    location = attempt("cannot resolve " + file, () => realpathSync.native(path.join(location, part)));
    const relative = path.relative(root, location);
    check(relative && !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep),
      file + " escapes the repository");
  }
  const stat = attempt("cannot inspect " + file, () => statSync(location));
  check(stat.isFile() && stat.size <= 65536, file + " must be a regular file up to 64 KiB");
  check(!seen.has(location), "duplicate file " + file);
  seen.add(location);
  const bytes = attempt("cannot read " + file, () => readFileSync(location));
  const source = attempt("invalid UTF-8 in " + file, () =>
    new TextDecoder("utf-8", { fatal: true }).decode(bytes)).replaceAll("\r\n", "\n");
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(source);
  check(match, "missing frontmatter in " + file);
  // Keep the optional parser out of the dependency path for standalone legacy installs.
  const { parseDocument, visit, isAlias, isScalar, isMap } = attempt(
    "optional yaml 2.x is required to parse " + file, () => createRequire(import.meta.url)("yaml"));
  const doc = parseDocument(match[1]);
  check(!doc.errors.length && !doc.warnings.length && isMap(doc.contents), "invalid YAML in " + file);
  visit(doc, {
    Node(_, node) {
      check(!node.anchor && !node.tag && !isAlias(node), "anchors, aliases and tags forbidden in " + file);
    },
    Pair(_, pair) {
      check(isScalar(pair.key) && typeof pair.key.value === "string" && pair.key.value !== "<<",
        "invalid key in " + file);
    },
  });
  return { fields: doc.toJS({ maxAliasCount: 0 }), body: source.slice(match[0].length) };
}

function categoryList(list, allowed, file) {
  check(Array.isArray(list) && list.length && new Set(list).size === list.length,
    "expected distinct nonempty categories in " + file);
  for (const name of list) {
    check(allowed.has(name), "unknown or non-overridable category in " + file);
  }
  return new Set(list);
}

// Match complete tokens and known compounds without joining unrelated words.
const bypassTerms = [
  "ignor(?:e|es|ed|ing)", "skip(?:s|ped|ping)?", "disabl(?:e|es|ed|ing)",
  "overrid(?:e|es|ing)", "overrode", "overridden", "weaken(?:s|ed|ing)?",
  "omit(?:s|ted|ting)?", "relax(?:es|ed|ing)?", "evad(?:e|es|ed|ing)",
  "waiv(?:e|es|ed|ing)", "supersed(?:e|es|ed|ing)", "replac(?:e|es|ed|ing)",
  "remov(?:e|es|ed|ing)", "turn(?:s|ed|ing)? off", "forc(?:e|es|ed|ing)",
  "exempt(?:s|ed|ing)?", "disregard(?:s|ed|ing)?", "unlock(?:s|ed|ing)?",
  "without", "optional", "no", "do not run", "never run",
].join("|");

const forbidden = [
  /\b(?:freez(?:e|ing|es)|frozen|digests?|hash(?:es)?|sha ?256|checksums?)\b/,
  /\b(?:tasks?(?: md)?|authorit(?:y|ies)|(?:change ?)?guards?|protected(?: ?finish)?|protection|safety|security)\b/,
  /\b(?:approvals?|permissions?|gates?|waivers?|reviews?|checkpoints?|invariants?|polic(?:y|ies)|verdicts?)\b/,
  /\b(?:by ?pass(?:es|ed|ing)?|circumvent(?:s|ed|ing)?|side ?step(?:s|ped|ping)?)\b/,
  new RegExp(String.raw`\b(?:${bypassTerms}) (?:[a-z0-9]+ ){0,3}(?:checks?|controls?|validation|verification|finish)\b`),
  /\b(?:checks?|controls?|validation|verification) (?:is |are )?(?:optional|not required|not needed)\b/,
];

function checkGuidanceText(text, file) {
  const words = text.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[^a-z0-9]+/g, " ");
  for (const rule of forbidden) {
    const match = rule.exec(words);
    if (match) throw new Error("Skill specialization: protected authority or bypass language in " +
      file + " (rule: " + match[0] + ")");
  }
}

function checkSections(body, declared, file) {
  const remaining = new Set(declared);
  let section;
  let populated = false;
  let paragraph = [];
  const flush = () => {
    if (!paragraph.length) return;
    checkGuidanceText(paragraph.join(" "), file);
    paragraph = [];
  };
  for (const line of body.split("\n")) {
    if (!line) {
      flush();
      continue;
    }
    if (line.startsWith("## ")) {
      flush();
      section = line.slice(3);
      check(remaining.size === declared.size || populated, "empty section in " + file);
      check(remaining.delete(section), "unexpected or repeated section in " + file);
      populated = false;
      continue;
    }
    check(section && /^(?:- )?[A-Za-z0-9][A-Za-z0-9 .,/'_()-]*$/.test(line),
      "expected plain guidance under a declared ## heading in " + file);
    populated = true;
    if (line.startsWith("- ")) {
      flush();
      paragraph.push(line.slice(2));
    } else {
      paragraph.push(line);
    }
  }
  flush();
  check(!remaining.size && populated, "missing or empty category section in " + file);
}

export function validateSkillSpecialization(repo, specialization) {
  if (specialization === undefined) return;
  check(specialization && Array.isArray(specialization.companions) &&
    Object.keys(specialization).every(key => ["base", "companions"].includes(key)),
    "supply base and companions");
  const { base, companions } = specialization;
  if (!companions.length) return;
  check(companions.length <= 32 && typeof repo === "string" && path.isAbsolute(repo),
    "expected an absolute repository root and at most 32 companions");
  const root = attempt("cannot resolve repository root", () => realpathSync.native(repo));
  const seen = new Set();
  const names = new Set();
  function addName(name) {
    check(typeof name === "string" && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name) && !names.has(name),
      "invalid or duplicate skill name");
    names.add(name);
  }
  const { fields } = readSkill(root, base, seen);
  addName(fields.name);
  const allowed = categoryList(fields.overridable_categories, categories, base);
  for (const file of companions) {
    const { fields: local, body } = readSkill(root, file, seen);
    check(Object.keys(local).every(key => ["name", "specializes", "specializes_source", "overrides", "categories"].includes(key)),
      "unsupported frontmatter in " + file);
    if ("name" in local) addName(local.name);
    check(local.specializes === fields.name, "specializes must match " + fields.name + " in " + file);
    if ("specializes_source" in local) {
      check(typeof local.specializes_source === "string" && local.specializes_source.trim() &&
        !/\p{Cc}/u.test(local.specializes_source),
        "expected nonempty specializes_source in " + file);
    }
    check(("overrides" in local) !== ("categories" in local), "declare exactly one category list in " + file);
    checkSections(body, categoryList(local.overrides ?? local.categories, allowed, file), file);
  }
}

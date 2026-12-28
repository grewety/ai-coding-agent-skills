import { readFileSync, realpathSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const categories = new Set(["planning-conventions", "testing", "comments", "logging",
  "verification-commands", "domain-style"]);

function check(condition, message) {
  if (!condition) throw new Error("Skill specialization: " + message);
}

function readSkill(root, file, seen) {
  check(typeof file === "string" && !/[:\\\x00-\x1f]/.test(file) &&
    file.split("/").every(part => part && part !== "." && part !== ".." && !/[. ]$/.test(part)),
    "expected a relative skill path without traversal");
  let location = root;
  for (const part of file.split("/")) {
    location = realpathSync.native(path.join(location, part));
    const relative = path.relative(root, location);
    check(relative && !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep),
      file + " escapes the repository");
  }
  const stat = statSync(location);
  check(stat.isFile() && stat.size <= 65536, file + " must be a regular file up to 64 KiB");
  check(!seen.has(location), "duplicate file " + file);
  seen.add(location);
  const source = new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(location)).replaceAll("\r\n", "\n");
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(source);
  check(match, "missing frontmatter in " + file);
  // Keep the optional parser out of the dependency path for standalone legacy installs.
  const { parseDocument, visit, isAlias, isScalar, isMap } = createRequire(import.meta.url)("yaml");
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

function checkSections(body, declared, file) {
  const remaining = new Set(declared);
  let section;
  let populated = false;
  const locked = /freez|frozen|digest|hash|sha256|checksum|task|authorit|guard|protect|finish|safety|security|approval|permission|gate|waiver|review|checkpoint|invariant|policy/;
  const bypass = /bypass|ignore|skip|disable|override|circumvent|evade|waive|weaken|omit|supersede|replace|remove|turnoff|optional|force|relax|exempt|disregard|instead|unlock|sidestep|donot|neverrun|withoutcheck|nocheck|notrequired|notneeded/;
  for (const line of body.split("\n")) {
    if (!line) continue;
    if (line.startsWith("## ")) {
      section = line.slice(3);
      check(remaining.size === declared.size || populated, "empty section in " + file);
      check(remaining.delete(section), "unexpected or repeated section in " + file);
      populated = false;
      continue;
    }
    check(section && /^(?:- )?[A-Za-z0-9][A-Za-z0-9 .,/'_()-]*$/.test(line),
      "expected plain guidance under a declared ## heading in " + file);
    populated = true;
  }
  check(!remaining.size && populated, "missing or empty category section in " + file);
  const words = body.toLowerCase().replace(/[^a-z0-9]/g, "");
  check(!locked.test(words) && !bypass.test(words), "protected authority or bypass language in " + file);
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
  const root = realpathSync.native(repo);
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

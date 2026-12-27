import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { extractHeadings, matchesHeading, fail, warn } from "./wiki-runtime.mjs";
import { git, markdownOutsideCode, parseFrontmatter, safeVaultPath, scannedFiles, wikiSubcommands } from "./lib.mjs";

export const MAX_MARKDOWN_BYTES = 1024 * 1024;
const hygieneRules = [
  { rule: "home-path", re: /(?<![A-Za-z0-9._-])\/home\/[A-Za-z0-9._-]+/g },
  { rule: "mount-path", re: /(?<![A-Za-z0-9._-])\/mnt\/[a-z]\//g },
  { rule: "users-path", re: /(?<![A-Za-z0-9._-]|[A-Za-z]:)\/Users\/[A-Za-z0-9._-]+/g },
  { rule: "win-users-path", re: /\b[A-Za-z]:[\\/]Users[\\/][A-Za-z0-9][A-Za-z0-9._-]*/g },
  { rule: "appdata-path", re: /(?:^|[\\/])AppData[\\/](?:Local|LocalLow|Roaming)(?:[\\/]|$)/gim },
  { rule: "onedrive-path", re: /OneDrive[\\/]/g },
  { rule: "ipv4", re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g },
  { rule: "secret", re: /(?:(?<![A-Za-z0-9])sk-|ghp_|github_pat_|AKIA|xox[baprs]-|AIza)[A-Za-z0-9_-]{8,}/g },
];
const genericWindowsHome = /(?:^|[\s"'\x60(=])(?:%USERPROFILE%|\$env:USERPROFILE|\$\{(?:env:)?USERPROFILE\}|\$USERPROFILE|%HOMEDRIVE%%HOMEPATH%|[a-z]:[\\/]Users[\\/](?:%USERNAME%|\$env:USERNAME|\$\{env:USERNAME\}))$/i;

const textExtensions = new Set([
  ".toml", ".ini", ".conf", ".jsonc", ".env",
  ".md", ".mjs", ".js", ".yml", ".yaml", ".json", ".txt", ".sh", ".gitignore",
]);

// Git grep selects candidate filenames with portable ERE. Inspect the actual
// index bytes separately so working edits cannot hide a staged leak.
const memoryPatterns = [
  "HINDSIGHT_API_KEY[\"' \t]*[:=][ \"'\t]*[^<${ \"'[:space:]]",
  "https?://[^ \"'<>[:space:]]+/mcp([^a-zA-Z0-9_~-]|$)",
  "hindsight[_-]?((api|base)[_-]?)?(url|origin|endpoint)[\"' \t]*[:=][ \"'\t]*https?://",
  "(authorization[\"' \t]*[:=][ \"'\t]*(bearer|basic)[ \t]+|x-(hindsight-)?api-key[\"' \t]*[:=][ \"'\t]*)[a-z0-9._~+/-]{12,}",
];
const memoryLeak = new RegExp(memoryPatterns.join("|").replaceAll("[:space:]", "\\s"), "i");
const loopbackExample = /(?<![^\s"'`(\[=])https?:\/\/(?:localhost|127\.0\.0\.1)(?::[0-9]+)?\/mcp\/(?=<[^<>\r\n]+>\/?(?:[\s"'`)\]]|$))/gi;

export function hasMemoryLeak(text) {
  return memoryLeak.test(text.replace(loopbackExample, ""));
}

function stagedMemoryLeaks(root) {
  const result = git(root, ["grep", "--cached", "-ilzE", ...memoryPatterns.flatMap(pattern => ["-e", pattern]), "--"],
    { allowFailure: true });
  if (result.status !== 0 && result.status !== 1) throw new Error("Cannot verify staged memory hygiene");
  const leaks = new Set();
  for (const file of result.stdout.split("\0").filter(Boolean)) {
    const blob = git(root, ["cat-file", "blob", ":0:" + file], { allowFailure: true, maxBuffer: 16 * MAX_MARKDOWN_BYTES });
    if (blob.status !== 0 || hasMemoryLeak(blob.stdout)) leaks.add(file);
  }
  return leaks;
}

export function scanVaultDocuments(root, findings, briefPreview) {
  const { files, indexedSymlinks } = scannedFiles(root);
  const memoryFiles = stagedMemoryLeaks(root);
  if (files.includes("_meta/local.md")) {
    findings.push(fail("_meta/local.md", 1, "tracked-local", "Machine-local bindings must stay gitignored"));
  }
  for (const file of files) {
    if (/(^|\/)\.agents\/plugins\/local-memory(\/|$)/i.test(file)) memoryFiles.add(file);
    if (file === ".obsidian" || file.startsWith(".obsidian/")) {
      findings.push(fail(file, 1, "tracked-obsidian", "Personal Obsidian state must stay gitignored"));
    }
  }

  const markdown = new Map();
  const invalidHeaders = new Map();
  for (const file of files) {
    if (indexedSymlinks.has(file)) {
      findings.push(fail(file, 1, "unsafe-path", "Git index contains a symbolic link"));
      continue;
    }
    if (path.sep === "/" && file.includes("\\")) {
      findings.push(fail(file, 1, "unsupported-filename", "Tracked filenames containing backslashes cannot be safely inspected"));
      continue;
    }
    let absolute;
    try {
      absolute = safeVaultPath(root, file);
    } catch (error) {
      if (error.code !== "WIKI_SYMLINK") throw error;
      findings.push(fail(file, 1, "unsafe-path", error.message));
      continue;
    }
    if (!existsSync(absolute)) continue;
    const stat = statSync(absolute);
    if (!stat.isFile()) continue;
    if (!isText(file)) continue;
    const preview = briefPreview?.file === file ? briefPreview.bytes : undefined;
    const size = preview?.length ?? stat.size;
    if (file.endsWith(".md") && size > MAX_MARKDOWN_BYTES) {
      findings.push(
        fail(
          file,
          1,
          "markdown-size",
          `Markdown file is ${size} bytes; exceeds ${MAX_MARKDOWN_BYTES}-byte crash guard`,
        ),
      );
      continue;
    }
    const bytes = preview ?? readFileSync(absolute);
    const text = bytes.toString("utf8");
    if (file.endsWith(".md") && /^\uFEFF?---[ \t]*(?:\r?\n|$)/.test(text)) {
      try {
        parseFrontmatter(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      } catch (error) {
        invalidHeaders.set(file, error.message);
      }
    }
    if (hasMemoryLeak(text)) memoryFiles.add(file);
    if (text.includes("\0")) continue;
    scanHygiene(file, text, findings);
    if (file.endsWith(".md")) markdown.set(file, text);
  }

  for (const file of memoryFiles) {
    findings.push(fail(file, 1, "hindsight", "Keep memory configuration and credentials private (content redacted)"));
  }
  const headingsByFile = new Map();
  for (const [file, text] of markdown) {
    headingsByFile.set(file, extractHeadings(text));
  }

  const incomingLinks = new Map();
  for (const [file, text] of markdown) {
    scanWikilinks(root, file, text, files, headingsByFile, incomingLinks, findings);
    scanMarkdownLinks(root, file, text, files, headingsByFile, incomingLinks, findings);
    scanCliSubcommands(file, text, findings);
    checkSupersededBy(root, file, text, files, incomingLinks, findings);
  }
  return { files, indexedSymlinks, markdown, incomingLinks, invalidHeaders, memoryFiles };
}

export function scanHygiene(file, text, findings) {
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    for (const { rule, re } of hygieneRules) {
      const source = rule === "ipv4" ? line.replace(loopbackExample, "") : line;
      const violation = [...source.matchAll(re)].some((match) =>
        rule !== "appdata-path" || !genericWindowsHome.test(line.slice(0, match.index)));
      if (violation) findings.push(fail(file, index + 1, rule, `Public-repo hygiene violation (${rule})`));
    }
  });
}

function isActiveOperationalDoc(file) {
  if (file.startsWith("logs/") || file.startsWith("references/") || file.startsWith("decisions/")) return false;
  if (/^projects\/[^/]+\/briefs\/(?:next|later|parked|contributed|shipped)\//.test(file)) return false;
  return true;
}

function scanCliSubcommands(file, text, findings) {
  if (!isActiveOperationalDoc(file)) return;
  const lines = text.split("\n");
  const cmdRe = /\bnode\s+scripts\/wiki\.mjs\s+([a-z][a-z0-9-]*)\b/g;
  lines.forEach((line, index) => {
    for (const match of line.matchAll(cmdRe)) {
      const subcmd = match[1];
      if (!wikiSubcommands.includes(subcmd)) {
        findings.push(
          fail(
            file,
            index + 1,
            "cli-subcommand",
            `Unknown wiki.mjs subcommand "${subcmd}" (valid: ${wikiSubcommands.join(", ")})`,
          ),
        );
      }
    }
  });
}

function checkSupersededBy(root, file, text, files, incomingLinks, findings) {
  let data;
  try {
    data = parseFrontmatter(text).data;
  } catch {
    return;
  }
  if (!data.superseded_by) return;
  const raw = String(data.superseded_by).trim();
  const unwrapped = raw.replace(/^\[\[/, "").replace(/\]\]$/, "").split("|")[0].split("#")[0].trim();
  const matches = resolveWikilinkTargets(root, unwrapped, files);
  if (matches.length === 0) {
    findings.push(fail(file, 1, "superseded-by", `Broken superseded_by target "${raw}"`));
    return;
  }
  for (const targetFile of matches) {
    recordIncoming(incomingLinks, targetFile, file);
  }
}

function scanWikilinks(root, file, text, files, headingsByFile, incomingLinks, findings) {
  const lines = markdownOutsideCode(text);
  const linkRe = /!?\[\[([^\]|#]*)(?:#([^\]|]+))?(?:\|[^\]]+)?\]\]/g;
  lines.forEach((line, index) => {
    for (const match of line.matchAll(linkRe)) {
      const target = match[1].trim();
      const anchor = match[2]?.trim() ?? null;
      if (!target && !anchor) {
        findings.push(fail(file, index + 1, "wikilink", "Empty wikilink [[]]"));
        continue;
      }
      let resolvedFiles;
      if (!target && anchor) {
        resolvedFiles = [file];
      } else {
        resolvedFiles = resolveWikilinkTargets(root, target, files);
        if (resolvedFiles.length === 0) {
          findings.push(fail(file, index + 1, "wikilink", `Broken wikilink [[${target}]]`));
          continue;
        }
        if (resolvedFiles.length > 1) {
          findings.push(
            warn(
              file,
              index + 1,
              "ambiguous-wikilink",
              `Ambiguous bare wikilink [[${target}]] matches: ${resolvedFiles.join(", ")}`,
            ),
          );
        }
      }
      for (const resolved of resolvedFiles) {
        recordIncoming(incomingLinks, resolved, file);
      }
      if (anchor && !anchor.startsWith("^")) {
        const headingFound = resolvedFiles.some((resolved) => {
          const headings = headingsByFile.get(resolved);
          return headings ? matchesHeading(headings, anchor) : false;
        });
        if (!headingFound) {
          const label = target ? `[[${target}#${anchor}]]` : `[[#${anchor}]]`;
          findings.push(fail(file, index + 1, "wikilink-anchor", `Broken heading anchor ${label}`));
        }
      }
    }
  });
}

function scanMarkdownLinks(root, file, text, files, headingsByFile, incomingLinks, findings) {
  const lines = markdownOutsideCode(text);
  const mdLinkRe = /!?\[[^\]]*\]\(([^)]+)\)/g;
  lines.forEach((line, index) => {
    for (const match of line.matchAll(mdLinkRe)) {
      const rawSpec = match[1].trim().split(/\s+["']/)[0].trim();
      if (!rawSpec) {
        findings.push(fail(file, index + 1, "markdown-link", "Empty Markdown link target ()"));
        continue;
      }
      if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawSpec)) continue;

      const hashIndex = rawSpec.indexOf("#");
      const rawPath = hashIndex >= 0 ? rawSpec.slice(0, hashIndex) : rawSpec;
      const rawAnchor = hashIndex >= 0 ? rawSpec.slice(hashIndex + 1).trim() : null;
      const decodedPath = safeDecodeUri(rawPath);
      const decodedAnchor = rawAnchor ? safeDecodeUri(rawAnchor) : null;

      if (!decodedPath && decodedAnchor) {
        const headings = headingsByFile.get(file);
        if (!headings || !matchesHeading(headings, decodedAnchor)) {
          findings.push(fail(file, index + 1, "markdown-anchor", `Broken heading anchor (#${rawAnchor})`));
        }
        continue;
      }

      if (decodedPath.startsWith("/") || decodedPath.includes("\\")) {
        findings.push(
          fail(file, index + 1, "markdown-link", `Markdown link (${rawSpec}) must use relative forward-slash paths`),
        );
        continue;
      }

      const fromDir = path.posix.dirname(file);
      const joined =
        fromDir === "."
          ? path.posix.normalize(decodedPath)
          : path.posix.normalize(path.posix.join(fromDir, decodedPath));
      if (joined === ".." || joined.startsWith("../")) {
        findings.push(fail(file, index + 1, "markdown-link", `Markdown link (${rawSpec}) escapes vault root`));
        continue;
      }

      const resolved = resolveRepoTarget(root, joined, files);
      if (!resolved) {
        findings.push(fail(file, index + 1, "markdown-link", `Broken Markdown link (${rawSpec})`));
        continue;
      }
      if (resolved.endsWith(".md")) {
        recordIncoming(incomingLinks, resolved, file);
        if (decodedAnchor) {
          const headings = headingsByFile.get(resolved);
          if (!headings || !matchesHeading(headings, decodedAnchor)) {
            findings.push(fail(file, index + 1, "markdown-anchor", `Broken heading anchor (${rawSpec})`));
          }
        }
      }
    }
  });
}

function resolveRepoTarget(root, repoRelPath, files) {
  const clean = repoRelPath.replace(/\/+$/, "");
  if (files.includes(clean)) return clean;
  const absolute = path.join(root, clean);
  if (existsSync(absolute)) {
    const stat = statSync(absolute);
    if (stat.isFile()) return clean;
    if (stat.isDirectory()) {
      const readme = path.posix.join(clean, "README.md");
      if (files.includes(readme) || existsSync(path.join(root, readme))) return readme;
      return clean;
    }
  }
  return null;
}

function safeDecodeUri(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function resolveWikilinkTargets(root, target, files) {
  if (!target || target.startsWith("/") || target.split(/[\\/]/).includes("..")) return [];
  const relative = path.extname(target) ? target : `${target}.md`;
  if (files.includes(relative)) return [relative];
  const absolute = path.join(root, relative);
  if (existsSync(absolute) && statSync(absolute).isFile()) return [relative];
  if (!target.includes("/") && !path.extname(target)) {
    return files.filter((file) => file.endsWith(".md") && path.basename(file, ".md") === target);
  }
  return [];
}

export function recordIncoming(incomingLinks, targetFile, sourceFile) {
  if (targetFile === sourceFile) return;
  let sources = incomingLinks.get(targetFile);
  if (!sources) {
    sources = new Set();
    incomingLinks.set(targetFile, sources);
  }
  sources.add(sourceFile);
}

function isText(file) {
  if (file === ".gitignore" || path.basename(file).startsWith(".env")) return true;
  return textExtensions.has(path.extname(file));
}

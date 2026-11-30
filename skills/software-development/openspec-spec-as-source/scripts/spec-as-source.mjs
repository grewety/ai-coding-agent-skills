#!/usr/bin/env node
// Adapted from intent-driven-dev/intent-driven-template; see references/LICENSE.md.
import { readdirSync, readFileSync, mkdirSync, writeFileSync, existsSync, realpathSync, lstatSync } from 'node:fs';
import path from 'node:path';

const fail = (file, line, message) => { throw new Error(`${file}:${line}: ${message}`); };
function walk(root, relative = '') {
  const dir = path.join(root, relative);
  if (lstatSync(dir, {throwIfNoEntry:false})?.isSymbolicLink()) fail(relative, 1, 'symbolic link');
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap(e => {
    const r = path.join(relative, e.name);
    if (e.isSymbolicLink()) fail(r, 1, 'symbolic link');
    return e.isDirectory() ? walk(root, r) : e.isFile() && e.name === 'spec.md' ? [r] : [];
  });
}
function sources(root) {
  const out = walk(root, 'specs');
  const changes = path.join(root, 'changes');
  if (lstatSync(changes, {throwIfNoEntry:false})?.isSymbolicLink()) fail('changes', 1, 'symbolic link');
  if (existsSync(changes)) for (const e of readdirSync(changes, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name))) {
    if (e.isSymbolicLink()) fail(e.name, 1, 'symbolic link');
    if (e.isDirectory() && e.name !== 'archive') out.push(...walk(root, path.join('changes', e.name, 'specs')));
  }
  return out.filter(p => !p.split(path.sep).some((part, i, a) => part === 'archive' && a[i-1] === 'changes')).sort();
}
function extract(file) {
  const raw = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(file));
  const lines = raw.split('\n');
  let state = '', ticks = 0, opened = 0, titles = 0, pending = 0;
  const result = lines.map((original, i) => {
    const line = original.endsWith('\r') ? original.slice(0, -1) : original;
    const n = i + 1;
    if (state) {
      const closing = line.match(/^(`{3,})\s*$/);
      if (closing && closing[1].length >= ticks) { state = ''; return '#'; }
      if (state === 'gherkin') {
        if (/^\s*(Feature|Rule|Scenario(?: Outline)?|Example):/i.test(line)) fail(file, n, 'structure inside Gherkin fence');
        return line;
      }
      return '#';
    }
    if (/^\s+`{3,}gherkin\s*$/.test(line)) fail(file, n, 'indented Gherkin fence');
    const fence = line.match(/^(`{3,})(.*)$/);
    if (fence) { ticks = fence[1].length; opened = n; state = fence[2].trim() === 'gherkin' ? 'gherkin' : 'other'; if (state === 'gherkin') pending = 0; return '#'; }
    if (/^#{1,6}\s/.test(line) && pending) fail(file, pending, 'scenario has no Gherkin fence');
    let m;
    if ((m = line.match(/^#\s+(.+?)\s*$/))) { if (++titles > 1) fail(file, n, 'multiple titles'); return `Feature: ${m[1]}`; }
    if ((m = line.match(/^##\s+(ADDED|MODIFIED|REMOVED|RENAMED)\s+Requirements\s*$/i))) return `  # @openspec: ${m[1].toUpperCase()}`;
    if ((m = line.match(/^###\s+Requirement:\s*(.+?)\s*$/i))) return `  Rule: ${m[1]}`;
    if ((m = line.match(/^####\s+(Scenario(?:\s+Outline)?):\s*(.+?)\s*$/i))) { pending = n; return `    ${/outline/i.test(m[1]) ? 'Scenario Outline' : 'Scenario'}: ${m[2]}`; }
    return '#';
  });
  if (state) fail(file, opened, 'unclosed fence');
  if (pending) fail(file, pending, 'scenario has no Gherkin fence');
  if (!titles) fail(file, 1, 'missing title');
  return result.join('\n');
}
function run(root, output, compose) {
  root = realpathSync(path.resolve(root));
  const requested = path.resolve(output);
  output = existsSync(requested) ? realpathSync(requested) : path.join(realpathSync(path.dirname(requested)), path.basename(requested));
  if (output === root || output.startsWith(root + path.sep) || root.startsWith(output + path.sep)) throw new Error('Output overlaps OpenSpec input');
  if (existsSync(output) && readdirSync(output).length) throw new Error('Output must be an empty directory');
  const files = sources(root);
  const data = new Map(files.map(f => [f, extract(path.join(root, f))]));
  const superseded = new Map();
  if (compose) for (const [file, text] of data) {
    const parts = file.split(path.sep);
    if (parts[0] !== 'changes' || parts[1] === 'archive') continue;
    const capability = parts.slice(3, -1).join('/'); let op = '';
    for (const line of text.split('\n')) {
      const marker = line.match(/^\s*# @openspec: (\w+)/); if (marker) { op = marker[1]; continue; }
      const rule = line.match(/^\s*Rule: (.+)$/);
      if (rule && ['MODIFIED','REMOVED'].includes(op)) {
        const key = `${capability}\0${rule[1]}`;
        if (superseded.has(key)) throw new Error(`Conflicting supersession: ${capability} / ${rule[1]}`);
        superseded.set(key, parts[1]);
      }
    }
  }
  const seen = new Set(), written = [];
  for (const [file, text] of data) {
    const parts = file.split(path.sep);
    if (parts[0] === 'changes' && parts[1] === 'archive') continue;
    let result = text;
    if (compose && parts[0] === 'specs') {
      const capability = parts.slice(1, -1).join('/'); let omit = false;
      result = text.split('\n').map((line, i) => {
        const rule = line.match(/^\s*Rule: (.+)$/);
        if (rule) { const key = `${capability}\0${rule[1]}`; seen.add(key); omit = superseded.has(key); if (omit) console.error(`[effective-spec] ${capability} / Rule: ${rule[1]} superseded by ${superseded.get(key)}`); }
        if (omit) { const scenario = line.match(/^\s*Scenario(?: Outline)?: (.+)$/); if (scenario) console.error(`[effective-spec]   left out: ${scenario[1]} (${file}:${i+1})`); return '#'; }
        return line;
      }).join('\n');
      if (!/^\s*Scenario(?: Outline)?: /m.test(result)) continue;
    }
    const dest = path.join(output, file.replace(/spec\.md$/, 'spec.feature'));
    mkdirSync(path.dirname(dest), {recursive:true}); writeFileSync(dest, result); written.push(dest);
  }
  for (const [key, change] of superseded) if (!seen.has(key)) console.error(`[effective-spec] WARNING: ${change} supersedes missing ${key.replace('\0',' / ')}`);
  console.log(JSON.stringify(written.map(p => path.relative(output, p).split(path.sep).join('/'))));
}
try { const [mode, root, output] = process.argv.slice(2); if (!['extract','compose'].includes(mode) || !root || !output) throw new Error('Usage: spec-as-source.mjs extract|compose OPENSPEC OUTPUT'); run(root, output, mode === 'compose'); } catch (error) { console.error(error.message); process.exitCode = 1; }

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFixtureSync } from './test-shards.mjs';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const scripts = [
  [process.execPath, path.join(root, 'skills/software-development/openspec-spec-as-source/scripts/spec-as-source.mjs')],
  ['python3', path.join(root, 'skills/software-development/openspec-spec-as-source/scripts/spec_as_source.py')],
];
const scenario = (name, value) => `#### Scenario: ${name}\n\`\`\`gherkin\n    Given ${value}\n    Then it works\n\`\`\`\n`;
async function put(root, name, text) { const f = path.join(root, name); await mkdir(path.dirname(f), {recursive:true}); await writeFile(f, text); }
function run(binding, mode, source, output) { return execFixtureSync(binding[0], [binding[1], mode, source, output], {encoding:'utf8', stdio:'pipe'}); }

test('both bindings preserve source lines and compose active deltas without archive', async t => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'executable-specs-')); t.after(() => rm(tmp,{recursive:true,force:true, maxRetries: 6, retryDelay: 50 }));
  const source = path.join(tmp, 'openspec');
  const current = `# Orders\n## Requirements\n### Requirement: Keep\n${scenario('kept','one')}### Requirement: Change\n${scenario('old','two')}### Requirement: Remove\n${scenario('removed','three')}`;
  const delta = `# Orders\n## MODIFIED Requirements\n### Requirement: Change\n${scenario('new','four')}## REMOVED Requirements\n### Requirement: Remove\n## ADDED Requirements\n### Requirement: Added\n${scenario('added','five')}`;
  await put(source,'specs/sales/orders/spec.md',current);
  await put(source,'changes/live/specs/sales/orders/spec.md',delta);
  await put(source,'changes/archive/old/specs/sales/orders/spec.md',delta);
  for (const mode of ['extract','compose']) {
    const outputs = scripts.map((_,i) => path.join(tmp,`${mode}-${i}`));
    scripts.forEach((s,i) => run(s,mode,source,outputs[i]));
    for (const relative of ['specs/sales/orders/spec.feature','changes/live/specs/sales/orders/spec.feature']) {
      const a = await readFile(path.join(outputs[0],relative),'utf8');
      const b = await readFile(path.join(outputs[1],relative),'utf8');
      assert.equal(a,b);
      const original = relative.startsWith('specs/') ? current : delta;
      assert.equal(a.split('\n').length,original.split('\n').length);
      if (mode === 'extract') {
        const n = original.split('\n').findIndex(line => line.includes('Given'));
        assert.equal(a.split('\n')[n],original.split('\n')[n]);
      }
    }
    await assert.rejects(readdir(path.join(outputs[0],'changes/archive')));
    if (mode === 'compose') {
      const result = await readFile(path.join(outputs[0],'specs/sales/orders/spec.feature'),'utf8');
      assert.match(result,/Scenario: kept/); assert.doesNotMatch(result,/Scenario: old|Scenario: removed/);
    }
  }
});

test('both bindings reject malformed scenarios and conflicting active deltas', async t => {
  const tmp=await mkdtemp(path.join(os.tmpdir(),'executable-specs-errors-')); t.after(()=>rm(tmp,{recursive:true,force:true, maxRetries: 6, retryDelay: 50 }));
  const source=path.join(tmp,'openspec');
  await put(source,'specs/orders/spec.md','# Orders\n### Requirement: Broken\n#### Scenario: no steps\n');
  scripts.forEach((s,i)=>assert.throws(()=>run(s,'extract',source,path.join(tmp,`bad-${i}`))));
  await put(source,'specs/orders/spec.md',`# Orders\n### Requirement: Change\n${scenario('old','one')}`);
  const delta=`# Orders\n## MODIFIED Requirements\n### Requirement: Change\n${scenario('new','two')}`;
  await put(source,'changes/a/specs/orders/spec.md',delta); await put(source,'changes/b/specs/orders/spec.md',delta);
  scripts.forEach((s,i)=>assert.throws(()=>run(s,'compose',source,path.join(tmp,`conflict-${i}`))));
});

test('both bindings reject a symlinked specification root', async t => {
  const tmp=await mkdtemp(path.join(os.tmpdir(),'executable-specs-links-')); t.after(()=>rm(tmp,{recursive:true,force:true, maxRetries: 6, retryDelay: 50 }));
  const source=path.join(tmp,'openspec'); await mkdir(source); await mkdir(path.join(tmp,'outside'));
  await symlink(path.join(tmp,'outside'),path.join(source,'specs'));
  scripts.forEach((s,i)=>assert.throws(()=>run(s,'extract',source,path.join(tmp,`link-${i}`))));
});

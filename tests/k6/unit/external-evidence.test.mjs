import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { verifyExternalEvidence } from '../lib/external-evidence.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'ym491-evidence-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const rows = [];
  for (const protocol of ['rest','graphql','grpc']) {
    for (let repeat=1; repeat<=3; repeat++) {
      const runId = `${protocol}-${repeat}`;
      const path = `${runId}.json`;
      const content = JSON.stringify({runId, serializationMs:1});
      writeFileSync(join(root,path),content);
      rows.push({
        scenario:'S13', variant:'encode', protocol, repeat, runId,
        approved:true, official:true, evidence:'backend',
        approvalRef:'fixture', qaSha:'a'.repeat(40),
        backendSha:'b'.repeat(40), dataset:'c'.repeat(64),
        controls:'d'.repeat(64), inputHash:'e'.repeat(64),
        stable:true, integrity:true, equivalent:true,
        isolated:true, samples:10, serializationMs:1,
        artifacts:[{path,sha256:createHash('sha256').update(content).digest('hex')}]
      });
    }
  }
  return {root,rows};
}

test('Complete artifact block passes', t=>{
  const {root,rows}=fixture(t);
  assert.equal(verifyExternalEvidence(rows,root).length,9);
});

test('Missing artifact reference fails', t=>{
  const {root,rows}=fixture(t);
  rows[0].artifacts=[];
  assert.throws(()=>verifyExternalEvidence(rows,root));
});

test('Missing artifact file fails', t=>{
  const {root,rows}=fixture(t);
  rmSync(join(root,rows[0].artifacts[0].path));
  assert.throws(()=>verifyExternalEvidence(rows,root));
});

test('Empty artifact fails', t=>{
  const {root,rows}=fixture(t);
  writeFileSync(join(root,rows[0].artifacts[0].path),'');
  assert.throws(()=>verifyExternalEvidence(rows,root),/empty artifact/);
});

test('Modified artifact fails', t=>{
  const {root,rows}=fixture(t);
  writeFileSync(join(root,rows[0].artifacts[0].path),'modified');
  assert.throws(()=>verifyExternalEvidence(rows,root),/hash mismatch/);
});

test('Reused artifact fails', t=>{
  const {root,rows}=fixture(t);
  rows[1].artifacts=rows[0].artifacts;
  assert.throws(()=>verifyExternalEvidence(rows,root),/Reused/);
});

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

test('External report CLI rejects missing and modified evidence', t=>{
  const {root,rows}=fixture(t);
  const cli=fileURLToPath(new URL('../evidence.mjs',import.meta.url));
  const input=join(root,'input.json');
  const run=out=>spawnSync(process.execPath,[cli,input,out],{encoding:'utf8'});

  writeFileSync(input,JSON.stringify(rows));
  const valid=join(root,'valid');
  assert.equal(run(valid).status,0);
  assert(existsSync(join(valid,'metrics.md')));

  writeFileSync(join(root,rows[0].artifacts[0].path),'modified');
  const invalid=join(root,'invalid');
  assert.notEqual(run(invalid).status,0);
  assert(!existsSync(invalid));

  rows[0].artifacts=[];
  writeFileSync(input,JSON.stringify(rows));
  assert.notEqual(run(invalid).status,0);
  assert(!existsSync(invalid));
});

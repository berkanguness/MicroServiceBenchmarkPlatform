import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const plan = selector => spawnSync(process.execPath, ['campaign.mjs', 'core', selector], { cwd, encoding: 'utf8', timeout: 120000 });

test('a protocol selector keeps only that protocol and the same rows as the label', () => {
  const all = JSON.parse(plan('S2').stdout).rows;
  for (const protocol of ['rest', 'graphql', 'grpc']) {
    const r = plan(`S2:${protocol}`);
    assert.equal(r.status, 0, r.stderr);
    const rows = JSON.parse(r.stdout).rows;
    assert.equal(rows.length, 3);
    assert.deepEqual(rows.map(x => x.protocol), [protocol, protocol, protocol]);
    assert.deepEqual(rows.map(x => x.repetition), [1, 2, 3]);
    // Rows are the label's own rows, unchanged, so journal keys and verification match.
    assert.deepEqual(rows, all.filter(x => x.protocol === protocol));
  }
});

test('malformed protocol selectors are refused', () => {
  for (const selector of ['S2:soap', 'all:rest', 'S2:']) {
    const r = plan(selector);
    assert.notEqual(r.status, 0, selector);
    assert.match(r.stderr, /Selector is LABEL or LABEL:rest\|graphql\|grpc/);
  }
});

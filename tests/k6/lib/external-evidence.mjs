import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { evaluate } from './evidence.mjs';

export function verifyExternalEvidence(rows, evidenceRoot) {
  const root = realpathSync(evidenceRoot);
  const used = new Set();

  for (const row of rows) {
    assert(Array.isArray(row.artifacts) && row.artifacts.length > 0,
      'Missing experiment artifacts');

    for (const artifact of row.artifacts) {
      assert(typeof artifact.path === 'string' && artifact.path.length);
      assert(/^[a-f0-9]{64}$/.test(artifact.sha256));

      const file = realpathSync(resolve(root, artifact.path));
      const rel = relative(root, file);

      assert(rel && !rel.startsWith('..') && !isAbsolute(rel),
        'Artifact outside evidence root');
      assert(statSync(file).isFile() && statSync(file).size > 0,
        'Missing or empty artifact');

      const digest = createHash('sha256')
        .update(readFileSync(file)).digest('hex');

      assert.equal(digest, artifact.sha256, 'Artifact hash mismatch');
      assert(!used.has(digest), 'Reused experiment artifact');
      used.add(digest);
    }
  }

  return evaluate(rows);
}

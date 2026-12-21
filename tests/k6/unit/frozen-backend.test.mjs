import test from 'node:test';import assert from 'node:assert/strict';
import {frozenBackendArgs} from '../lib/frozen-backend.mjs';
test('a frozen local install selects its exact backend and rejects a stale source record',()=>{
 const qa='a'.repeat(40),backend='b'.repeat(40);
 assert.deepEqual(frozenBackendArgs(null,qa),[]);
 assert.deepEqual(frozenBackendArgs({qaSha:qa,backendSha:backend},qa),['--backend-sha',backend]);
 assert.throws(()=>frozenBackendArgs({qaSha:backend,backendSha:backend},qa));
 assert.throws(()=>frozenBackendArgs({qaSha:qa,backendSha:'main'},qa));
});

import test from 'node:test';import assert from 'node:assert/strict';import {backendSource} from '../lib/backend-source.mjs';
test('backend identity defaults to main but permits an exact approved frozen source',()=>{
 const main='a'.repeat(40),frozen='b'.repeat(40);assert.equal(backendSource(main,null,null),main);
 assert.equal(backendSource(main,null,{backendSha:frozen}),frozen);
 assert.equal(backendSource(main,frozen,{backendSha:frozen}),frozen);
 assert.throws(()=>backendSource(main,main,{backendSha:frozen}));
 for(const bad of ['unknown','b'.repeat(7),'main','B'.repeat(40)])assert.throws(()=>backendSource(main,bad,null));
});

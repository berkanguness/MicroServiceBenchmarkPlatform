import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,dirname} from 'node:path';
import {pinImage,pinnedText,applyPins,pinFiles,pgTest} from '../lib/image-pins.mjs';
test('image pins reject unknown, changed and malformed registry digests',()=>{
 const pin='sha256:'+'a'.repeat(64),pins={'postgres:17-alpine':pin};
 assert.equal(pinImage('postgres:17-alpine',pins),'postgres:17-alpine@'+pin);
 assert.equal(pinImage('postgres:17-alpine@'+pin,pins),'postgres:17-alpine@'+pin);
 assert.throws(()=>pinImage('postgres:17-alpine@sha256:'+'b'.repeat(64),pins));
 assert.throws(()=>pinImage('other:latest',pins));
 assert.throws(()=>pinImage('postgres:17-alpine',{'postgres:17-alpine':'sha256:bad'}));
 assert.equal(pinnedText('FROM postgres:17-alpine AS build\nWORKDIR /app\n',pins),'FROM postgres:17-alpine@'+pin+' AS build\nWORKDIR /app\n');
});
test('pinning is atomic on invalid input and keeps Testcontainers aligned with Compose',()=>{
 const root=mkdtempSync(join(tmpdir(),'qa-pins-')),pin='sha256:'+'c'.repeat(64),pins={'postgres:17-alpine':pin};
 const put=(file,text)=>{mkdirSync(dirname(join(root,file)),{recursive:true});writeFileSync(join(root,file),text);};
 try{
  for(const f of pinFiles)put(f,'FROM postgres:17-alpine AS build\n');
  put(pgTest,'public static final String POSTGRES_IMAGE = "postgres:17-alpine";');
  put(pinFiles.at(-1),'FROM unknown:latest\n');
  assert.throws(()=>applyPins(root,pins));assert(!readFileSync(join(root,pinFiles[0]),'utf8').includes('@sha256'));
  put(pinFiles.at(-1),'FROM postgres:17-alpine AS build\n');
  applyPins(root,pins);applyPins(root,pins,{check:true});
  assert(readFileSync(join(root,pgTest),'utf8').includes('postgres:17-alpine@'+pin));
 }finally{rmSync(root,{recursive:true,force:true});}
});

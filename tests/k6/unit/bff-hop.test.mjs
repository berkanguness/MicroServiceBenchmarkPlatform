import test from 'node:test';
import assert from 'node:assert/strict';
import { validHop } from '../verify-deployment.mjs';

for(const protocol of ['rest','graphql','grpc']){
  test('S11 BFF echo and rounded hop '+protocol,()=>{
    const id=crypto.randomUUID();
    const headers=new Headers({'X-Request-Id':id,'Server-Timing':'hop;dur=1.234;desc="'+protocol+'"'});
    assert.ok(validHop(headers,id,protocol,1.23449));
    for(const ms of [1.235,-1,NaN,null]) assert.equal(validHop(headers,id,protocol,ms),false);
    assert.equal(validHop(headers,'other',protocol,1.234),false);
    assert.equal(validHop(headers,id,'wrong',1.234),false);
    headers.delete('Server-Timing');
    assert.equal(validHop(headers,id,protocol,1.234),false);
  });
}

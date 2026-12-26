import test from 'node:test';
import assert from 'node:assert/strict';
import {shoperTest,authorizedTest} from './shoper.js';
import worker from './worker.js';
const env={SHOPER_API_USERNAME:'mock-user',SHOPER_API_PASSWORD:'mock-password',SHOPER_TEST_KEY:'mock-key-at-least-24-characters'};
test('authentication and active product read; no tokens or product values in output',async()=>{
  let count=0;
  const result=await shoperTest(env,async(url,init)=>{
    count++;
    assert.equal(new URL(url).origin,'https://sisidogcouture.com');
    assert.equal(init.redirect,'error');
    if(count===1){
      assert.equal(init.method,'POST');
      assert.equal(init.headers.Authorization,'Basic '+btoa('mock-user:mock-password'));
      return Response.json({access_token:'private-mock-token'});
    }
    assert.equal(init.headers.Authorization,'Bearer private-mock-token');
    assert.equal(new URL(url).searchParams.get('filters[translations.pl_PL.active][=]'),'1');
    return Response.json({list:[{product_id:'123',translations:{pl_PL:{name:'example-title',active:'1'}},stock:{price:'123.45'}}]});
  });
  assert.equal(count,2);assert.equal(result.ok,true);
  assert.equal(result.sampleSchema.stock.price,'string');
  assert.equal(result.sampleSchema.translations.pl_PL.name,'string');
  assert(!JSON.stringify(result).includes('example-title'));
  assert(!JSON.stringify(result).includes('mock-token'));
});
test('auth failures do not expose response body',async()=>{
  const result=await shoperTest(env,async()=>new Response('private-mock-password',{status:401}));
  assert.deepEqual(result,{ok:false,stage:'authentication',status:401});
});
test('diagnostic is disabled or requires a separate key',async()=>{
  const request=new Request('https://preview.example/api/shop-test');
  assert(!authorizedTest(request,env));
  assert.equal((await worker.fetch(request,env,{})).status,404);
  assert(authorizedTest(new Request(request,{headers:{'X-Sisi-Test-Key':env.SHOPER_TEST_KEY}}),env));
  assert(!authorizedTest(new Request(request,{headers:{'X-Sisi-Test-Key':env.SHOPER_TEST_KEY}}),{}));
});
test('missing credentials and invalid response fail safely',async()=>{
  assert.deepEqual(await shoperTest({}),{ok:false,stage:'configuration'});
  const r=await shoperTest(env,async()=>Response.json({access_token:'mock'}));
  assert.deepEqual(r,{ok:false,stage:'products',status:'unexpected_format'});
});

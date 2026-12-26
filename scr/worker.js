import {parseFeed,safeUrl} from './catalog.js';
import {shoperTest,authorizedTest} from './shoper.js';
const json=(o,status=200,cache='no-store')=>Response.json(o,{status,headers:{'Cache-Control':cache,'X-Content-Type-Options':'nosniff'}});
export default {async fetch(request,env,ctx){
 const url=new URL(request.url);
 if(url.pathname==='/api/shop-test'){
  if(request.method!=='GET'||!authorizedTest(request,env))return json({error:'Not found'},404);
  const result=await shoperTest(env);return json(result,result.ok?200:503);
 }
 if(url.pathname!=='/api/catalog'){if(url.pathname.startsWith('/api/'))return json({error:'Not found'},404);return env.ASSETS.fetch(request)}
 if(request.method!=='GET')return json({error:'Method not allowed'},405);
 const lang=url.searchParams.get('lang')||'pl';if(!['pl','en'].includes(lang))return json({error:'Unsupported language'},400);
 const source=safeUrl(lang==='en'?env.SHOPER_FEED_URL_EN:env.SHOPER_FEED_URL);if(!source)return json({error:'Catalog not configured'},503);
 const key=new Request(url.origin+'/api/catalog?lang='+lang);
 try{
  const cache=globalThis.caches?.default;const existing=await cache?.match(key);if(existing)return existing;
  const res=await fetch(source,{headers:{Accept:'application/rss+xml, application/xml, text/xml'},redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!res.ok||Number(res.headers.get('content-length'))>8_000_000)throw Error('Feed unavailable');
  const xml=await res.text();const products=parseFeed(xml,Date.now(),lang==='en'?'EUR':'PLN');
  const out=json({updatedAt:new Date().toISOString(),products},200,'public, max-age=300');
  if(cache)ctx.waitUntil(cache.put(key,out.clone()).catch(()=>{}));return out;
 }catch{return json({error:'Catalog unavailable'},503)}
}};

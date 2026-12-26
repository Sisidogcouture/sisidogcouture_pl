import {parseFeed,safeUrl} from './catalog.js';
import {shoperTest,authorizedTest} from './shoper.js';
const json=(o,status=200,cache='no-store')=>Response.json(o,{status,headers:{'Cache-Control':cache,'X-Content-Type-Options':'nosniff'}});
export async function feedTest(env,lang='pl',fetcher=fetch){
 const source=safeUrl(lang==='en'?env.SHOPER_FEED_URL_EN:env.SHOPER_FEED_URL);
 if(!source)return {ok:false,stage:'configuration'};
 let res;
 try{res=await fetcher(source,{headers:{Accept:'application/rss+xml, application/xml, text/xml'},redirect:'manual',signal:AbortSignal.timeout(12000)})}
 catch{return {ok:false,stage:'network'}}
 const ct=(res.headers.get('content-type')||'').split(';')[0],server=res.headers.get('server')||'',ray=res.headers.get('cf-ray')||'';
 const info={status:res.status,contentType:/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(ct)?ct:null,server:/^[a-z0-9 ._/-]{1,60}$/i.test(server)?server:null,cfRay:/^[a-f0-9]{12,32}-[A-Z]{3}$/.test(ray)?ray:null};
 if(!res.ok)return {ok:false,stage:res.status>=300&&res.status<400?'redirect':'http',...info};
 if(Number(res.headers.get('content-length'))>8_000_000)return {ok:false,stage:'size',...info};
 try{
  const xml=await res.text();
  const root=xml.replace(/^\uFEFF/,'').replace(/^\s*<\?xml[^?]*\?>/i,'').trimStart().match(/^<([a-z][a-z0-9:_-]{0,40})(?:\s|>)/i)?.[1]?.toLowerCase();
  const format=['rss','feed','offers','products','html','o'].includes(root)?root:'unknown';
  try{
   const products=parseFeed(xml,Date.now(),lang==='en'?'EUR':'PLN');
   return {ok:true,stage:'parsed',...info,format,count:products.length,withPrice:products.filter(p=>Number.isFinite(p.price)).length,withImage:products.filter(p=>p.image).length,withAvailability:products.filter(p=>p.availability!=='unknown').length};
  }catch{return {ok:false,stage:'parse',...info,format}}
 }catch{return {ok:false,stage:'body',...info}}
}
export default {async fetch(request,env,ctx){
 const url=new URL(request.url);
 if(url.pathname==='/api/feed-test'){
  if(request.method!=='GET'||!authorizedTest(request,env))return json({error:'Not found'},404);
  const lang=url.searchParams.get('lang')||'pl';if(!['pl','en'].includes(lang))return json({error:'Unsupported language'},400);
  const result=await feedTest(env,lang);return json(result);
 }
 if(url.pathname==='/api/shop-test'){
  if(request.method!=='GET'||!authorizedTest(request,env))return json({error:'Not found'},404);
  const result=await shoperTest(env);return json(result,result.ok?200:503);
 }
 if(url.pathname!=='/api/catalog'){if(url.pathname.startsWith('/api/'))return json({error:'Not found'},404);return env.ASSETS.fetch(request)}
 if(request.method!=='GET')return json({error:'Method not allowed'},405);
 const lang=url.searchParams.get('lang')||'pl';if(!['pl','en'].includes(lang))return json({error:'Unsupported language'},400);
 // GitHub Actions supplies an already-normalized static catalog.
 // This route never contacts Shoper and never exposes the feed URL.
 try{
  if(!env.ASSETS)return json({error:'Catalog not configured'},503);
  const assetUrl=new URL('/catalog-'+lang+'.json',url.origin);
  const res=await env.ASSETS.fetch(new Request(assetUrl,{method:'GET',headers:{Accept:'application/json'}}));
  if(!res.ok)return json({error:'Catalog not configured'},503);
  const data=await res.json();
  if(!Array.isArray(data?.products)||!Number.isFinite(Date.parse(data.updatedAt)))return json({error:'Catalog unavailable'},503);
  const age=Date.now()-Date.parse(data.updatedAt);
  if(age>48*60*60*1000||age< -5*60*1000)return json({error:'Catalog unavailable'},503);
  return json({updatedAt:data.updatedAt,products:data.products},200,'public, max-age=60');
 }catch{return json({error:'Catalog unavailable'},503)}
}};

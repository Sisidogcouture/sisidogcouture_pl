const ORIGIN = 'https://sklep735093.shoparena.pl';
const BASE = ORIGIN + '/webapi/rest/';
const timeout = () => AbortSignal.timeout(12000);
class ShoperError extends Error {
  constructor(stage, status) { super(stage); this.stage = stage; this.status = status; }
}
async function requestJson(fetcher, path, init, stage) {
  let response;
  try {
    response = await fetcher(BASE + path, { ...init, redirect: 'error', signal: timeout() });
  } catch { throw new ShoperError(stage, 'network'); }
  if (!response.ok) throw new ShoperError(stage, response.status);
  try { return await response.json(); } catch { throw new ShoperError(stage, 'invalid_json'); }
}
export async function shoperTest(env, fetcher = fetch) {
  if (!env.SHOPER_API_USERNAME || !env.SHOPER_API_PASSWORD) return { ok:false, stage:'configuration' };
  try {
    const basic = btoa(String.fromCharCode(...new TextEncoder().encode(env.SHOPER_API_USERNAME + ':' + env.SHOPER_API_PASSWORD)));
    const auth = await requestJson(fetcher, 'auth', { method:'POST', headers:{ Authorization:'Basic ' + basic, Accept:'application/json' } }, 'authentication');
    if (typeof auth?.access_token !== 'string' || !auth.access_token) throw new ShoperError('authentication', 'missing_token');
    const params = new URLSearchParams({limit:'1', page:'1', 'filters[translations.pl_PL.active][=]':'1'});
    const products = await requestJson(fetcher, 'products?' + params, { headers:{ Authorization:'Bearer ' + auth.access_token, Accept:'application/json' } }, 'products');
    if (!Array.isArray(products?.list)) throw new ShoperError('products', 'unexpected_format');
    return {ok:true, stage:'products', sampleFound:products.list.length > 0,
      sampleSchema: schema(products.list[0], 4)};
  } catch(e) { return {ok:false, stage:e instanceof ShoperError ? e.stage : 'unexpected', status:e instanceof ShoperError ? e.status : 'error'}; }
}
// Diagnostic shows names/types only, never actual product values, passwords or tokens.
function schema(value, depth) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'object') return typeof value;
  if (depth <= 0) return Array.isArray(value) ? 'array' : 'object';
  if (Array.isArray(value)) return value.length ? [schema(value[0], depth-1)] : [];
  return Object.fromEntries(Object.keys(value).slice(0,100).map(key=>[key,schema(value[key],depth-1)]));
}
export function authorizedTest(request, env) {
  const key = env.SHOPER_TEST_KEY;
  if (typeof key !== 'string' || key.length < 24) return false;
  const actual = request.headers.get('X-Sisi-Test-Key') || '';
  if (actual.length !== key.length) return false;
  let diff=0;
  for(let i=0;i<key.length;i++) diff |= key.charCodeAt(i)^actual.charCodeAt(i);
  return diff===0;
}

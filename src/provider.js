import {validateObservation,isUtc} from './domain.js?v=3.0.0';
export class ProviderError extends Error {
 constructor(code,retryAfter=null){super(code);this.code=code;this.retryAfter=retryAfter;}
}
/** Server-only adapter. Never imported by app.js or included in dist. No fallback. */
export function createCoinGeckoAdapter({enabled=false,displayApproved=false,key=null,fetchImpl=fetch,timeoutMs=5000,now=()=>new Date().toISOString(),cacheMs=60000}={}) {
 const cache=new Map();
 return {async collect(ids) {
  if(!enabled||!displayApproved||!key) throw new ProviderError('PROVIDER_DISABLED');
  if(!Array.isArray(ids)||ids.length<1||ids.length>4||ids.some(id=>!(/^[a-z0-9-]+$/.test(id)))) throw new ProviderError('INVALID_IDS');
  const cacheKey=[...ids].sort().join(',');const cached=cache.get(cacheKey);
  if(cached && Date.parse(now())-cached.at<cacheMs) return structuredClone(cached.data);
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try {
   const url=new URL('https://api.coingecko.com/api/v3/coins/markets');url.searchParams.set('vs_currency','usd');url.searchParams.set('ids',cacheKey);url.searchParams.set('per_page','4');
   const response=await fetchImpl(url,{headers:{'x-cg-demo-api-key':key},signal:controller.signal});
   if(response.status===429) throw new ProviderError('RATE_LIMIT',response.headers.get('retry-after'));
   if(!response.ok) throw new ProviderError('HTTP_'+response.status);
   let rows;try {rows=await response.json();}catch{throw new ProviderError('INVALID_RESPONSE');}
   if(!Array.isArray(rows)||rows.length>4||rows.some(r=>!r||typeof r.id!=='string'||!ids.includes(r.id))||new Set(rows.map(r=>r.id)).size!==rows.length) throw new ProviderError('INVALID_RESPONSE');
   const collectedAt=now();
   const data=rows.map(row=>{
    if(row.current_price!==null && (typeof row.current_price!=='number'||!Number.isFinite(row.current_price)||row.current_price<0)) throw new ProviderError('INVALID_RESPONSE');
    if(row.last_updated!==null && !isUtc(row.last_updated)) throw new ProviderError('INVALID_RESPONSE');
    // This endpoint does not establish a chain/contract. Do not invent one.
    const sourceAt=row.last_updated??null;
    return validateObservation({id:`cg:${row.id}:price:${sourceAt??collectedAt}`,assetId:`coingecko:${row.id}`,chain:'unresolved',native:false,contract:'unresolved',provider:'CoinGecko',providerId:row.id,metric:'price',family:'market',value:row.current_price===null?null:String(row.current_price),unit:'USD',currency:'USD',sourceAt,collectedAt,window:{start:sourceAt??collectedAt,end:sourceAt??collectedAt,meaning:'snapshot'},nature:'observed',availability:row.current_price===null?'unavailable':'available',reason:row.current_price===null?'not-supplied':null,method:'coingecko-aggregated-price',methodVersion:'api-v3',datasetVersion:sourceAt??`unversioned:${collectedAt}`,sourceRef:'https://docs.coingecko.com/v3.0.1/reference/coins-markets',license:'Display conditional; redistribution NOT approved',coverage:{included:row.current_price===null?0:1,excluded:row.current_price===null?1:0,reason:null},granularity:null,candleState:null});
   });
   if(data.length!==ids.length) throw new ProviderError('INCOMPLETE_RESPONSE');
   cache.set(cacheKey,{at:Date.parse(collectedAt),data:structuredClone(data)});return data;
  } catch(error) {
   if(error instanceof ProviderError) throw error;
   if(controller.signal.aborted) throw new ProviderError('TIMEOUT');
   throw new ProviderError(error.message?.startsWith('INVALID')||error.message?.includes('SOURCE')?'INVALID_RESPONSE':'NETWORK_ERROR');
  } finally {clearTimeout(timer);}
 }};
}

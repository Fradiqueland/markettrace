/** @typedef {import('./contracts').Observation} Observation */
/** @typedef {import('./contracts').Asset} Asset */
export const REFERENCE = '2026-10-10T12:00:00.000Z';
export const DATASET = 'mt-synthetic-1.1.0';
export const WINDOWS = {
 '24h': {start:'2026-10-09T12:00:00.000Z',end:REFERENCE,meaning:'rolling'},
 '7d': {start:'2026-10-03T12:00:00.000Z',end:REFERENCE,meaning:'rolling'}
};
export const FRESHNESS = {market:600, sentiment:86400, onchain:3600};
export function isUtc(value) {return typeof value==='string' && /Z$/.test(value) && Number.isFinite(Date.parse(value));}
/** Validates untrusted records; zero and null remain distinct. @param {Observation} o */
export function validateObservation(o) {
 if (!o || typeof o!=='object') throw new Error('INVALID_RECORD');
 for(const key of ['id','assetId','chain','provider','providerId','metric','unit','method','methodVersion','datasetVersion','sourceRef','license']) if(typeof o[key]!=='string'||!o[key]) throw new Error('INVALID_'+key);
 if(!['market','sentiment','onchain'].includes(o.family)||!['synthetic','observed','calculated','estimated'].includes(o.nature)||!['available','unavailable','error'].includes(o.availability)) throw new Error('INVALID_ENUM');
 if(typeof o.native!=='boolean'||(o.native?o.contract!==null:typeof o.contract!=='string'||!o.contract)) throw new Error('INVALID_IDENTITY');
 if(o.value!==null && (typeof o.value!=='string'||!/^[-]?\d+(\.\d+)?$/.test(o.value)||!Number.isFinite(Number(o.value)))) throw new Error('INVALID_DECIMAL');
 if(o.availability==='available' && o.value===null) throw new Error('AVAILABLE_NULL');
 if(o.availability!=='available' && (o.value!==null||typeof o.reason!=='string'||!o.reason)) throw new Error('MISSING_REASON');
 if(!isUtc(o.collectedAt)||!isUtc(o.window?.start)||!isUtc(o.window?.end)||!['snapshot','rolling'].includes(o.window.meaning)) throw new Error('INVALID_TIMESTAMP');
 if(o.sourceAt!==null && (!isUtc(o.sourceAt)||Date.parse(o.sourceAt)>Date.parse(o.collectedAt))) throw new Error('FUTURE_SOURCE');
 if(Date.parse(o.window.start)>Date.parse(o.window.end)||Date.parse(o.window.end)>Date.parse(o.collectedAt)) throw new Error('INVALID_WINDOW');
 if(o.currency!==null && !/^[A-Z]{3}$/.test(o.currency)) throw new Error('INVALID_CURRENCY');
 if(!o.coverage || !Number.isInteger(o.coverage.included)||!Number.isInteger(o.coverage.excluded)||o.coverage.included<0||o.coverage.excluded<0) throw new Error('INVALID_COVERAGE');
 if(o.granularity!==null && typeof o.granularity!=='string') throw new Error('INVALID_GRANULARITY');
 if(![null,'closed','forming'].includes(o.candleState)) throw new Error('INVALID_CANDLE');
 return o;
}
export function freshness(o, now=REFERENCE) {
 if(o.availability!=='available') return o.availability;
 if(!isUtc(now)||Date.parse(o.collectedAt)>Date.parse(now)) return 'incoherent';
 if(o.sourceAt===null) return 'unknown';
 if(Date.parse(o.sourceAt)>Date.parse(now)) return 'incoherent';
 return (Date.parse(now)-Date.parse(o.sourceAt))/1000>FRESHNESS[o.family]?'stale':'fresh';
}
/** Validate asset identity and untrusted historical series together. @param {Asset} asset */
export function validateAsset(asset) {
 if(!asset||typeof asset.id!=='string'||!asset.id||typeof asset.name!=='string'||!asset.name||typeof asset.symbol!=='string'||!asset.symbol||!Array.isArray(asset.observations)||!Array.isArray(asset.history))throw Error('INVALID_ASSET');
 const seen=new Set();
 for(const o of asset.observations){validateObservation(o);if(o.assetId!==asset.id||o.chain!==asset.chain||o.native!==asset.native||o.contract!==asset.contract)throw Error('IDENTITY_MISMATCH');if(seen.has(o.metric))throw Error('DUPLICATE_METRIC');seen.add(o.metric);}
 let last=-Infinity;
 for(const p of asset.history){if(!isUtc(p.at)||Date.parse(p.at)<=last||Date.parse(p.at)>Date.parse(REFERENCE))throw Error('INVALID_SERIES_TIME');if(p.value!==null&&(typeof p.value!=='string'||!/^\d+(\.\d+)?$/.test(p.value)||!Number.isFinite(Number(p.value))))throw Error('INVALID_SERIES_VALUE');last=Date.parse(p.at);}
 return asset;
}
export function metric(asset,key) {return asset?.observations.find(o=>o.metric===key)??null;}
export function change(first,last) {
 if(first===null||last===null||Number(first)===0) return null;
 return ((Number(last)-Number(first))/Number(first)*100).toFixed(6);
}
export function sumDecimals(values, scale=8) {
 if(values.some(v=>v===null)) return null;
 const factor=10n**BigInt(scale);
 const result=values.reduce((sum,v)=>{const neg=v.startsWith('-');const [whole,fraction='']=v.replace('-','').split('.');if(fraction.length>scale) throw new Error('PRECISION_EXCEEDED');return sum+(neg?-1n:1n)*(BigInt(whole)*factor+BigInt(fraction.padEnd(scale,'0')));},0n);
 const abs=result<0n?-result:result;
 return `${result<0n?'-':''}${abs/factor}.${String(abs%factor).padStart(scale,'0')}`;
}
export function sentiment(bullish,bearish,neutral) {
 const total=bullish+bearish+neutral;
 if([bullish,bearish,neutral].some(n=>!Number.isInteger(n)||n<0)) throw new Error('INVALID_COUNTS');
 return total===0?null:((bullish-bearish)/total).toFixed(6);
}
export function compatible(observations) {
 if(observations.length<2||observations.some(o=>!o||o.availability!=='available')) return {ok:false,reason:'missing'};
 const a=observations[0];
 return observations.every(o=>o.metric===a.metric&&o.unit===a.unit&&o.currency===a.currency&&o.window.start===a.window.start&&o.window.end===a.window.end&&o.window.meaning===a.window.meaning&&o.method===a.method&&o.methodVersion===a.methodVersion&&o.nature===a.nature)?{ok:true,reason:null}:{ok:false,reason:'incompatible'};
}
export function searchAssets(assets,{query='',chain='all',category='all',status='all',family='all',sort='cap',page=1,perPage=6}={}) {
 const q=query.trim().toLowerCase();
 const filtered=assets.filter(a=>[a.name,a.symbol,a.id,a.contract??''].some(v=>v.toLowerCase().includes(q))&&(chain==='all'||a.chain===chain)&&(category==='all'||a.category===category)&&(status==='all'||freshness(metric(a,'price'))===status)&&(family==='all'||a.observations.some(o=>o.family===family&&o.availability==='available')));
 filtered.sort((a,b)=>sort==='name'?a.name.localeCompare(b.name)||a.id.localeCompare(b.id):(Number(metric(b,sort==='change'?'change24h':'cap')?.value??-Infinity)-Number(metric(a,sort==='change'?'change24h':'cap')?.value??-Infinity))||a.id.localeCompare(b.id));
 const safePage=Math.max(1,Math.min(Math.ceil(filtered.length/perPage)||1,page));
 return {items:filtered.slice((safePage-1)*perPage,safePage*perPage),total:filtered.length,page:safePage,pages:Math.ceil(filtered.length/perPage)||1,universe:assets.length};
}
export function canonical(value) {
 if(Array.isArray(value)) return '['+value.map(canonical).join(',')+']';
 if(value&&typeof value==='object') return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
 return JSON.stringify(value);
}
export async function digest(value) {
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(value)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export function escapeHtml(value) {return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

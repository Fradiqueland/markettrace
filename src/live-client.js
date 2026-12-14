// All remote requests go to the same-origin PHP adapter. No keys in the browser.
export class LiveError extends Error { constructor(code){super(code);this.code=code;} }
export function createLiveClient({fetchImpl=globalThis.fetch,now=()=>Date.now(),timeoutMs=45000}={}) {
 const cache=new Map(),pending=new Map();let epoch=0;
 async function get(action,params={}) {
  const query=new URLSearchParams({action,...params});const key=query.toString();
  if(cache.has(key)){const saved=cache.get(key),partial=action==='wallet'&&saved.data.tokensError&&!['NATIVE_BALANCE_ONLY','CONFIRMED_UTXO_BALANCE_ONLY'].includes(saved.data.tokensError),ttl=partial?30000:60000;if(now()-saved.at<ttl)return structuredClone(saved.data);}
  if(pending.has(key))return structuredClone(await pending.get(key));
  const requestEpoch=epoch,operation=(async()=>{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
   try {
    const response=await fetchImpl('./api/index.php?'+query,{signal:controller.signal,credentials:'same-origin',headers:{Accept:'application/json'},cache:'no-store'});
    let body;try{body=await response.json();}catch{throw new LiveError('PHP_API_NOT_JSON');}
    if(!response.ok||body?.ok!==true)throw new LiveError(typeof body?.error==='string'?body.error:'API_HTTP_'+response.status);
    if(!body.data||typeof body.data!=='object'||Array.isArray(body.data)||!validTime(body.data.collectedAt))throw new LiveError('INVALID_API_RESPONSE');
    body.data.clientCheckedAt=new Date(now()).toISOString();
    if(requestEpoch===epoch)cache.set(key,{at:now(),data:structuredClone(body.data)});return body.data;
   }catch(error){if(error instanceof LiveError)throw error;throw new LiveError(controller.signal.aborted?'API_TIMEOUT':'API_NETWORK_ERROR');}finally{clearTimeout(timer);}
  })();pending.set(key,operation);
  try{return structuredClone(await operation);}finally{if(pending.get(key)===operation)pending.delete(key);}
 }
 return {get,clear(){epoch++;cache.clear();pending.clear();}};
}
export function validTime(value){return typeof value==='string'&&/Z$/.test(value)&&Number.isFinite(Date.parse(value));}
export function decimal(value){return typeof value==='string'&&/^-?\d+(\.\d+)?$/.test(value)&&Number.isFinite(Number(value))?value:null;}
export function liveAssetId(value){return typeof value==='string'&&/^[a-z0-9-]{1,100}$/.test(value);}
export function matchLiveAssets(rows,query){
 const q=String(query).trim().toLowerCase(),ids=rows.filter(row=>row.id.toLowerCase()===q);
 return ids.length?ids:rows.filter(row=>[row.name,row.symbol].some(value=>value.toLowerCase()===q));
}
export function dailySnapshots(data){
 if(!data||data.provider!=='CoinGecko'||!Array.isArray(data.points)||!data.points.length||data.points.length>110||!validTime(data.collectedAt))throw new LiveError('INVALID_DAILY_HISTORY');
 let last=-Infinity;
 return data.points.map(point=>{const at=Date.parse(point.at);if(!validTime(point.at)||at%86400000!==0||at<=last||at>Date.parse(data.collectedAt)||decimal(point.value)===null||Number(point.value)<0)throw new LiveError('INVALID_DAILY_HISTORY');last=at;return {...point};});
}
export function dailySnapshotReturn(data,days=30){
 if(![30,90].includes(days))throw new LiveError('INVALID_PERIOD');
 const points=dailySnapshots(data),end=points.at(-1),start=new Date(Date.parse(end.at)-days*86400000).toISOString(),first=points.find(point=>point.at===start);
 return {start,end:end.at,value:!first||Number(first.value)===0?null:String((Number(end.value)/Number(first.value)-1)*100)};
}
export function closedHistory(data) {
 if(!data||!Array.isArray(data.points)||!validTime(data.collectedAt)||data.formingExcluded!==true)throw new LiveError('INVALID_HISTORY');
 let last=-Infinity;
 return data.points.map(point=>{
  const at=Date.parse(point.at);if(!validTime(point.at)||at<=last||at>Date.parse(data.collectedAt)||decimal(point.value)===null||Number(point.value)<0)throw new LiveError('INVALID_HISTORY');last=at;return {...point};
 });
}
export function windowChange(data,period='24h') {
 const points=closedHistory(data);const end=points.at(-1);if(!end)return {value:null,reason:'missing',start:null,end:null};
 const duration=period==='7d'?7*86400000:86400000,startTime=Date.parse(end.at)-duration;
 const first=points.find(p=>Date.parse(p.at)===startTime);
 return {value:!first||Number(first.value)===0?null:((Number(end.value)/Number(first.value)-1)*100).toFixed(8),reason:!first?'missing':Number(first.value)===0?'zero-denominator':null,start:new Date(startTime).toISOString(),end:end.at,method:'closed-hour-endpoint-return',provider:data.provider};
}
export function liveRank(rows,histories,{period='24h',direction='all',now=Date.now()}={}) {
 const out=[];const excluded=[];
 for(const row of rows) {
  let change;try{change=windowChange(histories.get(row.id),period);}catch{change={value:null};}
  if(change.value===null||now-Date.parse(change.end)>7200000||Date.parse(change.end)>now){excluded.push(row.id);continue;}
  out.push({...row,change});
 }
 // Never rank series covering different endpoint windows together.
 const counts=new Map();for(const row of out)counts.set(row.change.end,(counts.get(row.change.end)??0)+1);
 const anchor=[...counts].sort((a,b)=>b[1]-a[1]||b[0].localeCompare(a[0]))[0]?.[0];
 const eligible=out.filter(row=>{if(row.change.end===anchor)return true;excluded.push(row.id);return false;});
 const filtered=eligible.filter(row=>direction==='all'||(direction==='gainers'?Number(row.change.value)>0:direction==='losers'?Number(row.change.value)<0:Number(row.change.value)===0));
 filtered.sort((a,b)=>Math.abs(Number(b.change.value))-Math.abs(Number(a.change.value))||a.id.localeCompare(b.id));
 return {rows:filtered,covered:eligible.length,excluded,end:anchor};
}
export function coinGeckoRank(rows,{period='24h',direction='all',now=Date.now()}={}) {
 const field=period==='7d'?'change7d':'change24h',eligible=[],exclusions=[];
 for(const row of rows){
  const value=decimal(row[field]),at=Date.parse(row.sourceAt);let reason=null;
  if(row[field]===null||row[field]===undefined)reason='missing-change';
  else if(value===null||Number(value)<-100)reason='invalid-change';
  else if(!validTime(row.sourceAt))reason='missing-source-time';
  else if(at>now)reason='future-source-time';
  else if(now-at>7200000)reason='stale-source-time';
  if(reason){exclusions.push({id:row.id,reason});continue;}
  eligible.push({...row,change:{value,period,provider:'CoinGecko',method:'provider-reported-change',start:null,end:row.sourceAt}});
 }
 const times=eligible.map(row=>row.sourceAt).sort();
 const filtered=eligible.filter(row=>direction==='all'||(direction==='gainers'?Number(row.change.value)>0:direction==='losers'?Number(row.change.value)<0:Number(row.change.value)===0));
 filtered.sort((a,b)=>Math.abs(Number(b.change.value))-Math.abs(Number(a.change.value))||a.id.localeCompare(b.id));
 return {rows:filtered,covered:eligible.length,excluded:exclusions.map(row=>row.id),exclusions,sourceTimeMin:times[0]??null,sourceTimeMax:times.at(-1)??null};
}
export function safeExternal(value) {try{const url=new URL(value);return url.protocol==='https:'&& !url.username&&!url.password?url.href:null;}catch{return null;}}
export function displayQuantity(value,symbol='') {
 const v=decimal(value);return v===null?'—':v+(symbol?' '+symbol:'');
}
// Indicative wallet arithmetic stays exact until display; no floating-point sums.
export function multiplyQuantities(a,b){
 if(typeof a!=='string'||typeof b!=='string'||decimal(a)===null||decimal(b)===null||a.startsWith('-')||b.startsWith('-')||a.length>300||b.length>300)return null;
 const [aw,af='']=a.split('.'),[bw,bf='']=b.split('.'),scale=af.length+bf.length;
 let raw=(BigInt(aw+af)*BigInt(bw+bf)).toString().padStart(scale+1,'0');
 if(scale)raw=raw.slice(0,-scale)+'.'+raw.slice(-scale);raw=raw.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'');return decimal(raw);
}
export function sumQuantities(values){
 if(values.some(value=>typeof value!=='string'||decimal(value)===null||value.startsWith('-')||value.length>600))return null;
 const scale=Math.max(0,...values.map(value=>(value.split('.')[1]??'').length));let sum=0n;
 for(const value of values){const [whole,fraction='']=value.split('.');sum+=BigInt(whole+fraction.padEnd(scale,'0'));}
 let raw=sum.toString().padStart(scale+1,'0');if(scale)raw=raw.slice(0,-scale)+'.'+raw.slice(-scale);return decimal(raw.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,''));
}
export function selectNews(rows,{topic='crypto',quality='focused',query='',language='all',publisher='all',sort='newest'}={}){
 const patterns={crypto:/\b(bitcoin|ethereum|cryptocurrenc(?:y|ies)|crypto|blockchain|solana|stablecoins?|defi|nfts?|token(?:s|ization)?|coinbase|binance|kraken)\b/i,ai:/\b(artificial intelligence|generative ai|ai|llm|openai|chatgpt|anthropic|claude|deepseek|gemini|machine learning)\b/i,stocks:/\b(nvidia|nvda|microsoft|msft|alphabet|googl|google|amd|amazon|amzn|shares?|stocks?|earnings|nasdaq)\b/i,software:/\b(software|open[ -]source|github|developer|programming|cybersecurity|app(?:s|lication)?|windows|macos|linux|android|ios)\b/i};
 const seen=new Set(),unique=[],hidden=[];for(const row of rows){
  const url=safeExternal(row.url);if(!url||typeof row.title!=='string'||typeof row.publisher!=='string'){hidden.push({row,reason:'invalid-link'});continue;}
  const normalized=new URL(url);for(const key of [...normalized.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(key))normalized.searchParams.delete(key);normalized.hash='';
  const identity=normalized.href;if(seen.has(identity)){hidden.push({row,reason:'duplicate-link'});continue;}seen.add(identity);
  const promotion=/\b(referral|promo|discount) codes?\b/i.test(row.title)&&/\b(bonus|commission|rebate|tutorial|register|sign[ -]?up|use|tested)\b/i.test(row.title);
  const relevant=patterns[topic]?.test(row.title)??false;
  if(quality==='focused'&&(promotion||!relevant)){hidden.push({row,reason:promotion?'promotion-keywords':'title-no-topic-match'});continue;}unique.push(row);
 }
 const q=query.trim().toLowerCase(),result=unique.filter(row=>(language==='all'||row.language===language)&&(publisher==='all'||row.publisher===publisher)&&[row.title,row.publisher].some(value=>value.toLowerCase().includes(q)));
 result.sort((a,b)=>{if(sort==='publisher')return a.publisher.localeCompare(b.publisher)||a.title.localeCompare(b.title);const aa=validTime(a.submittedAt??a.seenAt)?Date.parse(a.submittedAt??a.seenAt):null,bb=validTime(b.submittedAt??b.seenAt)?Date.parse(b.submittedAt??b.seenAt):null;return aa===null?(bb===null?a.title.localeCompare(b.title):1):bb===null?-1:(sort==='oldest'?aa-bb:bb-aa)||a.title.localeCompare(b.title);});
 return {rows:result,total:rows.length,eligible:unique.length,hidden};
}
export function selectDexPairs(rows,{chain='all',minimum='0',sort='liquidity',onePerToken=false}={}){
 const seen=new Set(),eligible=rows.filter(row=>{if(!row||typeof row.chain!=='string'||typeof row.pair!=='string'||typeof row.contract!=='string')return false;const key=row.chain+':'+row.pair;if(seen.has(key))return false;seen.add(key);return (chain==='all'||row.chain===chain)&&(Number(minimum)===0||decimal(row.liquidity)!==null&&Number(row.liquidity)>=Number(minimum));});
 const compare=(a,b,key,ascending=false)=>{const aa=decimal(a[key]),bb=decimal(b[key]);return aa===null?(bb===null?0:1):bb===null?-1:(ascending?Number(aa)-Number(bb):Number(bb)-Number(aa))||String(a.pair).localeCompare(String(b.pair));};
 let out=eligible;if(onePerToken){out=[...eligible].sort((a,b)=>compare(a,b,'liquidity'));const contracts=new Set();out=out.filter(row=>{const key=row.chain+':'+(/^0x[0-9a-f]+$/i.test(row.contract)?row.contract.toLowerCase():row.contract);if(contracts.has(key))return false;contracts.add(key);return true;});}
 out.sort((a,b)=>compare(a,b,sort==='volume'?'volume':sort==='gainers'||sort==='losers'?'change24h':'liquidity',sort==='losers'));return out;
}
function financialDay(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const parsed=new Date(value+'T00:00:00Z');return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value&&value<=new Date().toISOString().slice(0,10);}
function financialFact(fact,key){if(!financialDay(fact.end)||!financialDay(fact.filed)||fact.filed<fact.end||!['10-K','10-K/A'].includes(fact.form)||decimal(fact.value)===null||fact.unit!==undefined&&fact.unit!=='USD')return false;if(key==='assets')return fact.start===null||fact.start===undefined;if(!financialDay(fact.start))return false;const days=(Date.parse(fact.end)-Date.parse(fact.start))/86400000;return days>=335&&days<=395;}
export function alignAnnualStatements(data){
 const keys=['revenue','netIncome','assets'],metrics={},errors={...(data.errors??{})};
 for(const key of keys){const candidates=[data.metrics?.[key]?.latest,...(data.metrics?.[key]?.history??[])].filter(Boolean);metrics[key]={history:candidates.filter(fact=>financialFact(fact,key)).sort((a,b)=>b.end.localeCompare(a.end)||b.filed.localeCompare(a.filed))};}
 const ends=keys.flatMap(key=>metrics[key].history.map(fact=>fact.end));if(financialDay(data.reportEnd))ends.push(data.reportEnd);const reportEnd=ends.sort().at(-1)??null,reportStart=metrics.netIncome.history.find(fact=>fact.end===reportEnd)?.start??metrics.revenue.history.find(fact=>fact.end===reportEnd)?.start??null;
 let matched=0;for(const key of keys){metrics[key].latest=metrics[key].history.find(fact=>fact.end===reportEnd&&(key==='assets'||fact.start===reportStart))??null;const unique=new Map();for(const fact of metrics[key].history)if(!unique.has(fact.end))unique.set(fact.end,fact);metrics[key].history=[...unique.values()].slice(0,5);if(metrics[key].latest){matched++;delete errors[key];}else errors[key]??=metrics[key].history.length?'ANNUAL_PERIOD_NOT_ALIGNED':'NO_ANNUAL_FACT';}
 return {...data,metrics,errors,reportEnd,reportStart,matchedMetrics:matched,partial:matched!==3,unavailable:matched===0};
}
function compareNative(a,b){const [aw,af='']=a.split('.'),[bw,bf='']=b.split('.'),scale=Math.max(af.length,bf.length),aa=BigInt(aw+af.padEnd(scale,'0')),bb=BigInt(bw+bf.padEnd(scale,'0'));return aa<bb?-1:aa>bb?1:0;}
const evmContract=value=>typeof value==='string'&&/^0x[a-fA-F0-9]{40}$/.test(value);
const unsignedQuantity=value=>typeof value==='string'&&value.length<=300&&decimal(value)!==null&&!value.startsWith('-');
export function tokenTransferPage(data,{chain,address=''}={}){
 if(data.chain!==chain||typeof data.address!=='string'||data.address.toLowerCase()!==address.toLowerCase()||!Array.isArray(data.rows)||data.rows.length>50)throw Error('TOKEN_PAGE_IDENTITY_MISMATCH');
 const seen=new Map(),rows=[];let duplicates=0,excluded=0;
 for(const raw of data.rows){
  if(!raw||typeof raw.id!=='string'||!/^0x[a-fA-F0-9]{64}$/.test(raw.id)||!evmContract(raw.contract)||raw.status!=='indexed'||!/^\d{1,12}$/.test(String(raw.eventIndex??''))){excluded++;continue;}
  const eventIndex=BigInt(raw.eventIndex).toString(),row={...raw,id:raw.id.toLowerCase(),contract:raw.contract.toLowerCase(),eventIndex,quantity:unsignedQuantity(raw.quantity)?raw.quantity:null,name:String(raw.name??'').slice(0,100),symbol:String(raw.symbol??'').slice(0,24),from:evmContract(raw.from)?raw.from.toLowerCase():null,to:evmContract(raw.to)?raw.to.toLowerCase():null,at:validTime(raw.at)&&Date.parse(raw.at)<=Date.now()+60000?raw.at:null};
  const key=row.id+':'+eventIndex,previous=seen.get(key);
  if(previous){if(['contract','quantity','from','to'].some(key=>previous[key]!==row[key]))throw Error('TOKEN_EVENT_CONFLICT');duplicates++;continue;}
  seen.set(key,row);rows.push(row);
 }
 return {...data,rows,received:data.rows.length,duplicates,excluded,sourceRows:Number.isInteger(data.sourceRows)&&data.sourceRows>=data.rows.length&&data.sourceRows<=50?data.sourceRows:data.rows.length};
}
export function validateTransferQuotes(data,chain,contracts){
 const wanted=new Set(contracts.map(contract=>contract.toLowerCase())),seen=new Set(),out={};
 if(data.chain!==chain||!Array.isArray(data.quotes)||data.quotes.length>30||!validTime(data.collectedAt)||Date.parse(data.collectedAt)>Date.now()+60000)throw Error('QUOTE_IDENTITY_MISMATCH');
 for(const item of data.quotes){
  if(!evmContract(item?.contract))throw Error('QUOTE_IDENTITY_MISMATCH');const contract=item.contract.toLowerCase(),quote=item.quote;
  if(!wanted.has(contract)||seen.has(contract)||quote!==null&&(!quote||!unsignedQuantity(quote.priceUSD)||!unsignedQuantity(quote.liquidityUSD)||compareNative(quote.liquidityUSD,'0')<=0))throw Error('QUOTE_IDENTITY_MISMATCH');
  seen.add(contract);out[contract]={quote,provider:data.provider,collectedAt:data.collectedAt,sourceUrl:data.sourceUrl};
 }
 for(const contract of wanted)if(!seen.has(contract))out[contract]={quote:null,provider:data.provider,collectedAt:data.collectedAt,sourceUrl:data.sourceUrl};
 return out;
}
export function selectTokenTransfers(rows,{quotes={},contract='all',minimumUSD='0',query='',direction='all',address='',sort='newest'}={}){
 const threshold=unsignedQuantity(minimumUSD)?minimumUSD:'0',q=query.trim().toLowerCase(),valued=rows.map(row=>({...row,pricing:quotes[row.contract]??null,valueUSD:quotes[row.contract]?.quote?multiplyQuantities(row.quantity,quotes[row.contract].quote.priceUSD):null}));
 const matches=valued.filter(row=>(contract==='all'||row.contract===contract.toLowerCase())&&(compareNative(threshold,'0')===0||row.valueUSD!==null&&compareNative(row.valueUSD,threshold)>=0)&&[row.name,row.symbol,row.contract,row.id,row.from??'',row.to??''].some(value=>value.toLowerCase().includes(q))&&(!address||direction==='all'||(direction==='incoming'?row.to:row.from)===address.toLowerCase()));
 matches.sort((a,b)=>sort==='usd'?(a.valueUSD===null?(b.valueUSD===null?0:1):b.valueUSD===null?-1:compareNative(b.valueUSD,a.valueUSD))||a.id.localeCompare(b.id)||Number(a.eventIndex)-Number(b.eventIndex):(Date.parse(b.at??'')||0)-(Date.parse(a.at??'')||0)||a.id.localeCompare(b.id)||Number(a.eventIndex)-Number(b.eventIndex));
 const prices=matches.map(row=>row.valueUSD).filter(value=>value!==null),contracts=[...new Set(rows.filter(row=>row.quantity!==null).map(row=>row.contract))];
 return {rows:matches,eligible:rows.length,priced:valued.filter(row=>row.valueUSD!==null).length,missingQuantity:rows.filter(row=>row.quantity===null).length,pending:contracts.filter(contract=>!(contract in quotes)),unpriced:valued.filter(row=>row.valueUSD===null&&row.pricing!==null).length,displayedPriced:prices.length,totalUSD:prices.length?sumQuantities(prices):null};
}
export function selectNativeTransfers(rows,{minimum='0',query='',direction='all',address=''}={}){
 const threshold=typeof minimum==='string'&&decimal(minimum)!==null&&!minimum.startsWith('-')&&minimum.length<=400?minimum:'0',seen=new Set(),q=query.trim().toLowerCase();let missing=0,confirmed=0;
 const eligible=rows.filter(row=>{if(!row||typeof row.id!=='string'||seen.has(row.id))return false;seen.add(row.id);if(row.status!=='confirmed')return false;confirmed++;if(typeof row.quantity!=='string'||decimal(row.quantity)===null||row.quantity.startsWith('-')||row.quantity.length>400){missing++;return false;}return true;});
 const matches=eligible.filter(row=>compareNative(row.quantity,threshold)>=0&&[row.id,row.from??'',row.to??''].some(value=>String(value).toLowerCase().includes(q))&&(!address||direction==='all'||(direction==='incoming'?row.to:row.from)?.toLowerCase()===address.toLowerCase())).sort((a,b)=>compareNative(b.quantity,a.quantity)||a.id.localeCompare(b.id));
 const times=eligible.filter(row=>validTime(row.at)).map(row=>row.at).sort();return {rows:matches,observed:rows.length,confirmed,eligible:eligible.length,missing,hiddenByFilters:eligible.length-matches.length,largest:eligible.slice().sort((a,b)=>compareNative(b.quantity,a.quantity)||a.id.localeCompare(b.id))[0]??null,total:sumQuantities(matches.map(row=>row.quantity)),from:times[0]??null,to:times.at(-1)??null};
}

import {languageCodes} from './localization.js?v=3.0.0';
import {digest} from './domain.js?v=3.0.0';
import {liveAssetId,validTime} from './live-client.js?v=3.0.0';
import {defaultPreferences} from './research-data.js?v=3.0.0';
import {PRICE_ALERT_KEY,emptyPriceAlerts,validatePriceAlerts,mergePriceAlerts} from './price-alerts.js?v=3.0.0';
export const BACKUP_KEYS={research:'markettrace:research-history:v1',favorites:'markettrace:live-favorites:v1',wallets:'markettrace:local-wallets:v1',preferences:'markettrace:preferences:v1',priceAlerts:PRICE_ALERT_KEY};
export const COMPLETE_BACKUP_MAX_BYTES=4500000;
const fail=code=>{throw Error(code);},check=value=>{if(!value)fail('LOCAL_BACKUP_INVALID');};
const fields=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const text=(value,max)=>typeof value==='string'&&value.length<=max&&!/[\u0000-\u001f\u007f]/.test(value);
export function createCompleteBackup({storage,readWorkspace,validateResearch,mergeResearch,walletIdentity,now=()=>Date.now()}={}){
 const read=()=>{const state=readWorkspace();return structuredClone({research:state.research,wallets:state.wallets,favoriteAssetIds:state.favoriteAssetIds,preferences:state.preferences??defaultPreferences,priceAlerts:state.priceAlerts??emptyPriceAlerts()});};
 function baseline(){if(!storage)fail('LOCAL_BACKUP_STORAGE');try{return Object.fromEntries(Object.entries(BACKUP_KEYS).map(([name,key])=>[name,storage.getItem(key)??null]));}catch{fail('LOCAL_BACKUP_STORAGE');}}
 async function validate(raw){
  if(typeof raw!=='string'||new TextEncoder().encode(raw).length>COMPLETE_BACKUP_MAX_BYTES)fail('LOCAL_BACKUP_SIZE');
  let data;try{data=JSON.parse(raw);}catch{fail('LOCAL_BACKUP_INVALID');}
  check(fields(data,['application','kind','version','applicationVersion','generatedAt','research','wallets','favoriteAssetIds','preferences',...(data?.version===2?['priceAlerts']:[])])&&data.application==='MarketTrace'&&data.kind==='browser-workspace-backup'&&[1,2].includes(data.version)&&/^[123]\.\d+\.\d+$/.test(data.applicationVersion)&&validTime(data.generatedAt)&&Date.parse(data.generatedAt)<=now()+60000);
  if(data.version===1)data.priceAlerts=emptyPriceAlerts();try{validatePriceAlerts(data.priceAlerts,{now:now()});}catch{fail('LOCAL_BACKUP_INVALID');}
  await validateResearch(JSON.stringify(data.research),{now:now()});
  check(Array.isArray(data.wallets)&&data.wallets.length<=10&&new Set(data.wallets.map(row=>row?.id)).size===data.wallets.length);
  for(const row of data.wallets){check(fields(row,['id','chain','address','label'])&&text(row.label,60));let identity;try{identity=walletIdentity(row.chain,row.address);}catch{fail('LOCAL_BACKUP_INVALID');}check(identity===row.id&&row.address===identity.slice(row.chain.length+1));}
  check(Array.isArray(data.favoriteAssetIds)&&data.favoriteAssetIds.length<=500&&data.favoriteAssetIds.every(liveAssetId)&&new Set(data.favoriteAssetIds).size===data.favoriteAssetIds.length);
  const p=data.preferences;check(fields(p,['name','lang','theme','density','home'])&&text(p.name,60)&&languageCodes.includes(p.lang)&&['light','dark'].includes(p.theme)&&['comfortable','compact'].includes(p.density)&&['overview','discover','movers','favorites','pulse','charts','radar','fund','monitor','economy'].includes(p.home));
  return data;
 }
 function envelope(state){return {application:'MarketTrace',kind:'browser-workspace-backup',version:2,applicationVersion:'3.0.0',generatedAt:new Date(now()).toISOString(),...state};}
 async function exportBackup(){const data=envelope(read()),raw=JSON.stringify(data,null,2);await validate(raw);return raw;}
 async function preview(raw,{applyPreferences=false}={}){
  const before=baseline(),current=read(),fingerprint=await digest(current),incoming=await validate(raw);await validate(JSON.stringify(envelope(current)));
  const research=mergeResearch(current.research,incoming.research),wallets=structuredClone(current.wallets);let newWallets=0;
  for(const row of incoming.wallets){if(!wallets.some(old=>old.id===row.id)){wallets.push(structuredClone(row));newWallets++;}}
  const favoriteAssetIds=[...new Set([...current.favoriteAssetIds,...incoming.favoriteAssetIds])];if(wallets.length>10||favoriteAssetIds.length>500)fail('LOCAL_BACKUP_LIMIT');
  const prices=mergePriceAlerts(current.priceAlerts,incoming.priceAlerts),next={research:research.document,wallets,favoriteAssetIds,preferences:structuredClone(applyPreferences?incoming.preferences:current.preferences),priceAlerts:prices.document};
  await validate(JSON.stringify(envelope(next)));
  if(JSON.stringify(before)!==JSON.stringify(baseline())||fingerprint!==await digest(read()))fail('LOCAL_BACKUP_STALE');
  return {before,fingerprint,next,applyPreferences,summary:{...research.summary,added:{...research.summary.added,...prices.summary.added},duplicates:{...research.summary.duplicates,...prices.summary.duplicates},total:{...research.summary.total,...prices.summary.total},wallets:{added:newWallets,duplicates:incoming.wallets.length-newWallets,total:wallets.length},favorites:{added:favoriteAssetIds.length-current.favoriteAssetIds.length,duplicates:incoming.favoriteAssetIds.length-(favoriteAssetIds.length-current.favoriteAssetIds.length),total:favoriteAssetIds.length},preferences:{apply:applyPreferences,imported:structuredClone(incoming.preferences)}}};
 }
 async function commit(plan){
  // The plan is never reconstructed from DOM fields or a file name.
  check(plan&&typeof plan==='object'&&plan.before&&plan.next&&typeof plan.fingerprint==='string');
  if(JSON.stringify(plan.before)!==JSON.stringify(baseline())||plan.fingerprint!==await digest(read()))fail('LOCAL_BACKUP_STALE');
  await validate(JSON.stringify(envelope(plan.next)));
  // Validation yields to WebCrypto; check both disk and in-memory state again.
  if(JSON.stringify(plan.before)!==JSON.stringify(baseline())||plan.fingerprint!==await digest(read()))fail('LOCAL_BACKUP_STALE');
  const values={research:JSON.stringify(plan.next.research),favorites:JSON.stringify(plan.next.favoriteAssetIds),wallets:JSON.stringify(plan.next.wallets),priceAlerts:JSON.stringify(plan.next.priceAlerts),...(plan.applyPreferences?{preferences:JSON.stringify(plan.next.preferences)}:{})},written=[];
  try{for(const [name,value] of Object.entries(values)){if(value===plan.before[name])continue;storage.setItem(BACKUP_KEYS[name],value);written.push(name);}}
  catch{let rollbackFailed=false;for(const name of written.reverse()){try{plan.before[name]===null?storage.removeItem(BACKUP_KEYS[name]):storage.setItem(BACKUP_KEYS[name],plan.before[name]);}catch{rollbackFailed=true;}}fail(rollbackFailed?'LOCAL_BACKUP_ROLLBACK':'LOCAL_BACKUP_STORAGE');}
  return structuredClone(plan.next);
 }
 return {exportBackup,validate,preview,commit};
}

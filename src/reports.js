import {DATASET,REFERENCE,WINDOWS,metric,digest,freshness} from './domain.js?v=3.0.0';
import {decimal,validTime,liveAssetId,windowChange} from './live-client.js?v=3.0.0';
export async function buildObservedMarketReport(data,{histories=new Map(),generatedAt=new Date().toISOString()}={}){
 const cg=data?.provider==='CoinGecko';
 if(!['CoinGecko','Kraken'].includes(data?.provider)||!validTime(data.collectedAt)||!validTime(generatedAt)||!Array.isArray(data.rows)||!data.rows.length||data.rows.length>(cg?100:6)||new Set(data.rows.map(row=>row.id)).size!==data.rows.length||data.rows.some(row=>!liveAssetId(row.id)||typeof row.name!=='string'||typeof row.symbol!=='string'))throw Error('INVALID_REPORT_DATA');
 const nonnegative=value=>decimal(value)!==null&&Number(value)>=0?value:null;
 const rows=data.rows.map(row=>{
  const changes={};for(const period of ['24h','7d']){
   if(cg){const raw=row[period==='24h'?'change24h':'change7d'],value=decimal(raw);changes[period]={value:value!==null&&Number(value)>=-100?value:null,reason:raw===null||raw===undefined?'missing-change':value===null||Number(value)<-100?'invalid-change':null,method:'provider-reported-change',provider:'CoinGecko',period,start:null,end:validTime(row.sourceAt)?row.sourceAt:null};}
   else{try{changes[period]={...windowChange(histories.get(row.id),period),period};}catch{changes[period]={value:null,reason:'history-unavailable',method:'closed-hour-endpoint-return',provider:'Kraken',period,start:null,end:null};}}
  }
  return {assetId:row.id,name:row.name,symbol:row.symbol,pair:cg?null:row.pair??null,price:nonnegative(row.price),priceSourceAt:cg&&validTime(row.sourceAt)?row.sourceAt:null,cap:cg?nonnegative(row.cap):null,volumeUSD24h:nonnegative(row.volumeUSD24h),volumeMethod:cg?'Aggregated reported 24h USD volume':row.volumeMethod??'24h base volume × 24h VWAP; Kraken venue only',changes};
 });
 const report={application:'MarketTrace',version:'3.0.0',kind:'observed-market-brief',mode:'observed',generatedAt,marketCollectedAt:data.collectedAt,provider:data.provider,sourceUrl:data.sourceUrl??null,primaryError:data.primaryError??null,coverage:{universe:rows.length,prices:rows.filter(row=>row.price!==null).length,caps:rows.filter(row=>row.cap!==null).length,volumes:rows.filter(row=>row.volumeUSD24h!==null).length,change24h:rows.filter(row=>row.changes['24h'].value!==null).length,change7d:rows.filter(row=>row.changes['7d'].value!==null).length,sourceTimes:rows.filter(row=>row.priceSourceAt!==null).length},rows,limitations:cg?['Current top 100 cohort, not all crypto assets or global market totals.','Changes are provider-reported 24h/7d returns with per-asset update times, not synchronized hourly endpoints.','Volume is always 24h. Collection time is separate from source time; missing values stay unavailable.','No social sentiment, predictions, trading recommendations or verification of provider accuracy.']:['Kraken venue only, not the global market.','Ticker source time not provided; collection time is separate.','Changes compare closed hourly endpoints; missing endpoints and history failures stay unavailable.','Market cap and social sentiment are unavailable; no predictions or recommendations.']};
 report.bindingHash=await digest(report);return report;
}
export async function verifyObservedMarketReport(report){
 if(!report||typeof report.bindingHash!=='string'||!/^[a-f0-9]{64}$/.test(report.bindingHash))return false;
 const {bindingHash,...body}=report;return bindingHash===await digest(body);
}
export const reportDefinitions=[{id:'market-brief',assetIds:['bitcoin','ethereum','solana'],version:'1.0.0',kind:'market'},{id:'coverage-review',assetIds:['polygon','dune-eth','dune-pol','archive'],version:'1.0.0',kind:'coverage'}];
export async function generateReport(definition,repository,lang='pt') {
 const evidence=definition.assetIds.flatMap(id=>repository.get(id)?.observations??[]);
 const assets=definition.assetIds.map(id=>repository.get(id)).filter(Boolean);
 const claims=assets.map(a=>{
  const o=metric(a,definition.kind==='market'?'change24h':'price');
  return {id:`claim:${a.id}`,kind:'observation',assetId:a.id,metric:o.metric,value:o.value,unit:o.unit,evidenceIds:[o.id],quality:freshness(o)};
 });
 if(definition.kind==='market') {
  assets.forEach(a=>{const o=metric(a,'sentiment');claims.push({id:`sentiment:${a.id}`,kind:'calculation',assetId:a.id,metric:o.metric,value:o.value,unit:o.unit,evidenceIds:['bullish','bearish','neutral','sentiment'].map(k=>metric(a,k).id),quality:freshness(o)});});
 }
 const binding={datasetVersion:DATASET,evidence,claims};
 const report={id:definition.id,version:definition.version,language:lang,mode:'synthetic',publishedAt:REFERENCE,window:WINDOWS['24h'],assetIds:assets.map(a=>a.id),coverage:{included:assets.length,universe:repository.list().length,excludedIds:repository.list().filter(a=>!assets.some(b=>b.id===a.id)).map(a=>a.id)},claims,evidence,bindingHash:await digest(binding),templateVersion:'deterministic-1.0.0',license:'CC0-1.0 synthetic data',limitations:lang==='pt'?['Dados integralmente sintéticos; não descrevem o mercado real.','O sentimento usa contagens de demonstração, sem publicações reais.','Transferências não demonstram compras ou vendas.','Não existe conclusão preditiva ou recomendação de investimento.']:['Entirely synthetic data; this does not describe the actual market.','Sentiment uses demo counts, with no real social posts.','Transfers do not establish buys or sells.','No predictive conclusion or investment recommendation.'],interpretation:lang==='pt'?'As diferenças ilustram a leitura conjunta de métricas. Não estabelecem causalidade.':'Differences illustrate reading metrics together. They do not establish causality.',hypothesis:lang==='pt'?'Uma associação entre sentimento e variação exigiria dados reais e validação fora da amostra; não foi testada.':'An association between sentiment and price change would require real data and out-of-sample validation; it has not been tested.'};
 report.integrityHash=await digest(report);return report;
}
export async function verifyReport(report) {
 const {integrityHash,...body}=report;
 if(integrityHash!==await digest(body)) return false;
 if(report.bindingHash!==await digest({datasetVersion:DATASET,evidence:report.evidence,claims:report.claims})) return false;
 return report.claims.every(c=>c.evidenceIds.length>0&&c.evidenceIds.every(id=>report.evidence.some(o=>o.id===id&&o.assetId===c.assetId&&o.datasetVersion===DATASET)));
}
export async function verifyAgainstRepository(report,repository) {
 if(!await verifyReport(report)) return false;
 return report.evidence.every(o=>JSON.stringify(repository.get(o.assetId)?.observations.find(x=>x.id===o.id))===JSON.stringify(o));
}

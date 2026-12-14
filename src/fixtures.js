import {DATASET,REFERENCE,WINDOWS,change,sentiment,validateObservation,validateAsset} from './domain.js?v=3.0.0';
const specifications=[
 ['bitcoin','Bitcoin','BTC','Bitcoin',true,null,'native','#eb9a35','68420.25','1350000000000','26000000000','19780000',3.42],
 ['ethereum','Ethereum','ETH','Ethereum',true,null,'native','#8586ce','2845.80','342000000000','14000000000','120180000',-1.18],
 ['solana','Solana','SOL','Solana',true,null,'native','#7e63cf','146.32','68000000000','3200000000','464734000',5.67],
 ['usdc','USD Coin','USDC','Ethereum',false,'demo:usdc-ethereum','stablecoin','#447cbf','1.0002','32000000000','4200000000','31993600000',0],
 ['polygon','Polygon','POL','Polygon',true,null,'native','#9554cf','0.3824',null,'120000000','9200000000',-2.1],
 ['dune-eth','Dune Lab','DUNE','Ethereum',false,'demo:dune-ethereum-001','experimental','#db8753','0.0214','21400000','650000','1000000000',7.2],
 ['dune-pol','Dune Network','DUNE','Polygon',false,'demo:dune-polygon-002','experimental','#c5598b',null,null,null,null,null],
 ['archive','Archive Token','ARC','Ethereum',false,'demo:archive-003','experimental','#819083','0.0042','420000',null,'100000000',-3.8],
 ['moon-eth','Moon Parade (Demo)','MOON','Ethereum',false,'demo:moon-ethereum-004','meme','#c58c39','0.0032','3200000','850000','1000000000',12.4],
 ['moon-sol','Moon Parade Sol (Demo)','MOON','Solana',false,'demo:moon-solana-005','meme','#b97ba2','0.0008','800000','135000','1000000000',-8.6],
 ['pogo-sol','Pogo Pup (Demo)','POGO','Solana',false,'demo:pogo-solana-006','meme','#5d9f85','0.0015','1500000','240000','1000000000',0]
];
function makeAsset(s,index) {
 const [id,name,symbol,chain,native,contract,category,color,price,cap,volume,supply,pct]=s;
 const sourceAt=id==='archive'?'2026-10-07T12:00:00.000Z':id==='dune-eth'?null:'2026-10-10T11:58:00.000Z';
 const observations=[];
 const add=(key,value,unit,family='market',window={start:sourceAt??REFERENCE,end:sourceAt??REFERENCE,meaning:'snapshot'},reason=null,method='fixture-v1')=>{
 const o={id:`${DATASET}:${id}:${key}`,assetId:id,chain,contract,native,provider:'MarketTrace synthetic fixtures',providerId:`sim:${id}`,metric:key,family,value,unit,currency:unit==='USD'?'USD':null,sourceAt:family==='market'?sourceAt:REFERENCE,collectedAt:REFERENCE,window,nature:'synthetic',availability:value===null?(id==='dune-pol'?'error':'unavailable'):'available',reason:value===null?(reason??(id==='dune-pol'?'source-error':'not-supplied')):null,method,methodVersion:'1.0.0',datasetVersion:DATASET,sourceRef:'#/sources',license:'CC0-1.0 (synthetic fixtures only)',coverage:{included:value===null?0:1,excluded:value===null?1:0,reason:value===null?'not-supplied':null},granularity:null,candleState:null};
 observations.push(validateObservation(o));return o;
 };
 const history=Array.from({length:169},(_,i)=>({at:new Date(Date.parse(WINDOWS['7d'].start)+i*3600000).toISOString(),value:price===null||(id==='polygon'&&i>=135&&i<=139)?null:(i===168?price:(Number(price)*(1+(Math.sin(i*.35+index)*.012)+(i-168)*.0001)).toFixed(8))}));
 // Align the last 24h boundary with the declared synthetic change.
 if(price!==null&&pct!==null) history[144].value=(Number(price)/(1+pct/100)).toFixed(8);
 if(id==='archive'){history.forEach((p,i)=>{if(i>96)p.value=null;});history[96].value=price;}
 add('price',price,'USD');add('cap',cap,'USD');add('volume',volume,'USD','market',WINDOWS['24h']);add('supply',supply,symbol);
 add('change24h',change(history[144].value,history[168].value),'%','market',WINDOWS['24h'],null,'endpoint-return-v1');
 add('change7d',change(history[0].value,history[168].value),'%','market',WINDOWS['7d'],null,'endpoint-return-v1');
 const historyObservation=add('history',price,'USD','market',WINDOWS['7d'],null,'fixture-hourly-points-v1');
 historyObservation.granularity='PT1H';
 historyObservation.sourceAt=id==='archive'?sourceAt:sourceAt===null?null:REFERENCE;
 historyObservation.coverage={included:history.filter(p=>p.value!==null).length,excluded:history.filter(p=>p.value===null).length,reason:history.some(p=>p.value===null)?'series-gaps':null};
 const socialSupported=index<3;
 const counts=socialSupported?[48+index*13,21+index*9,31+index*4]:[null,null,null];
 ['bullish','bearish','neutral'].forEach((key,i)=>add(key,counts[i]===null?null:String(counts[i]),'posts','sentiment',WINDOWS['24h'],'no-social-coverage','fixture-classification-v1'));
 add('sentiment',socialSupported?sentiment(...counts):null,'index','sentiment',WINDOWS['24h'],'no-social-coverage','balance-share-v1');
 add('transfers',index<4?String(index===3?0:1250+index*430):null,'transfers','onchain',WINDOWS['24h'],'no-chain-coverage','fixture-transfer-count-v1');
 return {id,name,symbol,chain,native,contract,category,color,observations,history};
}
export const assets=specifications.map(makeAsset).map(validateAsset);
// Immutable snapshots through clone-on-read; never replaced by a real-source failure.
export const repository={list:()=>structuredClone(assets),get:id=>{const a=assets.find(a=>a.id===id);return a?structuredClone(a):null;}};

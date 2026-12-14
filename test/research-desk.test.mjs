import test from 'node:test';
import assert from 'node:assert/strict';
import {buildResearchDossier,buildDossierReport,dossierHTML,createResearchDesk} from '../src/research-desk.js?v=3.0.0';
import {digest} from '../src/domain.js?v=3.0.0';
const stamp='2026-10-18T12:00:00Z',end=Date.parse('2026-10-18T00:00:00Z');
const daily=(id='bitcoin',factor=1)=>({assetId:id,provider:'CoinGecko',collectedAt:stamp,sourceAt:new Date(end).toISOString(),sourceUrl:'https://www.coingecko.com/en/coins/'+id,points:Array.from({length:100},(_,i)=>({at:new Date(end-(99-i)*86400000).toISOString(),value:String(100+i*factor)}))});
const market=()=>({provider:'CoinGecko',collectedAt:stamp,sourceUrl:'https://www.coingecko.com/',rows:[{id:'bitcoin',name:'Bitcoin',symbol:'BTC',price:'199',change24h:'0',change7d:'1',volumeUSD24h:'0',cap:null,sourceAt:stamp},{id:'ethereum',name:'Ethereum',symbol:'ETH',price:'0',change24h:'-1',change7d:'0',volumeUSD24h:'10',cap:'100',sourceAt:stamp}]});
const news=()=>({topic:'crypto',source:'auto',data:{provider:'GDELT DOC 2.0',sourceUrl:'https://api.gdeltproject.org/',collectedAt:stamp,rows:[{title:'Bitcoin and Ethereum research update',publisher:'example.org',language:'English',url:'https://example.org/',seenAt:stamp}]},error:null,primaryError:null});
test('empty desk has explicit missing sections and does not infer evidence from a known asset name',()=>{const d=buildResearchDossier();assert.equal(d.availableSections,0);assert.equal(d.price,null);assert.equal(d.history,null);assert.equal(d.headlines,null);assert.equal(d.asset.name,'Bitcoin');});
test('market valid zero remains available while missing values stay null with independent times',()=>{
 const d=buildResearchDossier({assetId:'ethereum',market:market(),now:Date.parse(stamp)});assert.equal(d.price.priceUSD,'0');assert.equal(d.price.change7d,'0');assert.equal(d.sections[0].sourceFreshness,'within-2h');assert.equal(d.sections[1].state,'not-collected');
});
test('older collection or future timestamps are labelled explicitly rather than asserted current',()=>{
 const m=market();m.collectedAt='2026-10-17T12:00:00Z';m.rows[0].sourceAt='2026-10-19T00:00:00Z';const d=buildResearchDossier({market:m,now:Date.parse(stamp)});assert.equal(d.sections[0].collectionFreshness,'older-than-2h');assert.equal(d.sections[0].sourceFreshness,'future');
});
test('Kraken keeps venue evidence without fabricated global cap or daily change',()=>{
 const m=market();m.provider='Kraken';const d=buildResearchDossier({market:m});assert.equal(d.price.provider,'Kraken');assert.equal(d.price.change24h,null);assert.equal(d.price.marketCapUSD,null);
});
test('daily analysis and Bitcoin comparison reuse original evidence and common endpoints',()=>{
 const h=new Map([['bitcoin',daily()],['ethereum',daily('ethereum',2)]]),d=buildResearchDossier({assetId:'ethereum',market:market(),histories:h,news:news(),days:30});assert.equal(d.history.coverage.observed,31);assert.equal(d.comparison.rows[0].state,'comparable');assert.equal(d.headlines.selection.rows.length,1);assert.equal(d.availableSections,3);assert.equal(h.size,2);
});
test('daily history with a different identity is unavailable and does not contaminate the dossier',()=>{
 const d=buildResearchDossier({assetId:'ethereum',histories:new Map([['ethereum',daily('bitcoin')]])});assert.equal(d.history,null);assert.match(d.historyError,/IDENTITY/);assert.equal(d.sections[1].state,'failed');
});
test('Bitcoin missing or older endpoint does not yield invented relative returns',()=>{
 let d=buildResearchDossier({assetId:'ethereum',histories:new Map([['ethereum',daily('ethereum')]])});assert.equal(d.comparison,null);const old=daily('ethereum');old.points.pop();old.sourceAt=old.points.at(-1).at;d=buildResearchDossier({assetId:'ethereum',histories:new Map([['ethereum',old],['bitcoin',daily()]])});assert.equal(d.comparison.rows[0].difference,null);assert.equal(d.comparison.rows[0].state,'end-missing');
});
test('wallet coverage is explicitly independent of selected asset and does not fabricate contract links',()=>{
 const d=buildResearchDossier({assetId:'ethereum',watch:{chain:'ethereum',mode:'erc20',ready:1,failed:0,rows:[{symbol:'ETH'}],coverage:[{address:'0x'+'1'.repeat(40),label:'Mine',collectedAt:stamp,state:'ready',validRows:1,nextCursor:'secret-cursor'}],sourceRows:1}});assert.equal(d.walletContext.selectedAssetLinked,false);assert.equal(d.walletContext.events,1);assert.equal(d.walletContext.coverage[0].nextPageAvailable,true);assert(!JSON.stringify(d).includes('secret-cursor'));assert(!Object.hasOwn(d.walletContext,'contract'));
});
test('failed news stays failed rather than an empty successful news section',()=>{const d=buildResearchDossier({news:{data:null,error:'SOURCE_RATE_LIMIT',primaryError:'SOURCE_TIMEOUT'}});assert.equal(d.sections[2].state,'failed');assert.equal(d.headlines.selection,null);});
test('dossier JSON binds exact inputs calculations and limitations and printable HTML is passive',async()=>{
 const report=await buildDossierReport({assetId:'bitcoin',market:market(),histories:new Map([['bitcoin',daily()]]),news:news()},stamp),{bindingHash,...body}=report;assert.equal(bindingHash,await digest(body));assert.equal(report.appVersion,'3.0.0');const html=dossierHTML(report,{lang:'pt'});assert.match(html,/Dossiê de investigação/);assert.match(html,/default-src 'none'/);assert(!/<script|<iframe|<img/i.test(html));assert.match(html,/USD/);
});
function controller(){let m=null;const h=new Map(),errors=new Map(),calls=[],downloads=[],state={lang:'en'};let snapshot=null,active=true;
 const c=createResearchDesk({state,L:(_,en)=>en,val:(v,u)=>v===null||v===undefined?'—':v+' '+u,date:x=>x,heading:(t,b)=>'<h1>'+t+'</h1><p>'+b+'</p>',link:(p,l)=>'<a>'+l+'</a>',refresh(){},active:()=>active,market:()=>m,histories:()=>h,errors:()=>errors,watch:()=>null,news:{snapshot:()=>snapshot,load:async()=>{calls.push('news');snapshot=news();}},loadMarket:async()=>{calls.push('market');m=market();},loadHistory:async id=>{calls.push('history:'+id);h.set(id,daily(id));},download:(...x)=>downloads.push(x)});return {c,calls,downloads,state,h,leave(){active=false;c.pause();}};
}
const wait=()=>new Promise(r=>setTimeout(r,15));
test('opening dossier searching changing window and language make no provider calls',()=>{const x=controller();x.c.render();x.c.input({dataset:{deskQuery:''},value:'ETH'});x.c.submit({dataset:{deskSearch:''}});x.c.click({dataset:{deskDays:'90'}});x.state.lang='pt';x.c.render();assert.equal(x.calls.length,0);});
test('manual collections cap histories to two and reuse them for windows and export',async()=>{
 const x=controller();x.c.render('ethereum');x.c.click({dataset:{deskCollect:'market'}});await wait();x.c.click({dataset:{deskCollect:'history'}});await wait();assert.deepEqual(x.calls,['market','history:ethereum','history:bitcoin']);x.c.click({dataset:{deskCollect:'history'}});await wait();x.c.click({dataset:{deskDays:'90'}});x.c.render();x.c.click({dataset:{deskCollect:'news'}});await wait();x.c.click({dataset:{deskExport:'json'}});for(let i=0;i<100&&!x.downloads.length;i++)await new Promise(r=>setTimeout(r,10));assert.equal(x.calls.length,4);assert.equal(JSON.parse(x.downloads[0][0]).dossier.days,90);assert.equal(JSON.parse(x.downloads[0][0]).dossier.asset.id,'ethereum');
});
test('history collection requires loaded CoinGecko context without unexpected source calls',async()=>{const x=controller();x.c.click({dataset:{deskCollect:'history'}});await wait();assert.equal(x.calls.length,0);assert.match(x.c.render(),/Collect the CoinGecko catalog first/);});
test('asset change cancels the remaining history batch after a slow first response',async()=>{
 const h=new Map(),calls=[];let finish;const c=createResearchDesk({state:{lang:'en'},L:(_,en)=>en,date:x=>x,val:x=>x,link:()=>'',heading:()=>'',refresh(){},market,active:()=>true,histories:()=>h,errors:()=>new Map(),news:{snapshot:()=>null},loadHistory:id=>{calls.push(id);return new Promise(r=>finish=()=>{h.set(id,daily(id));r();});}});c.render('ethereum');c.click({dataset:{deskCollect:'history'}});await wait();c.change({dataset:{deskAsset:''},value:'bitcoin'});finish();await wait();assert.deepEqual(calls,['ethereum']);
});

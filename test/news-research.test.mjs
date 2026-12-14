import test from 'node:test';
import assert from 'node:assert/strict';
import {headlineAssets,selectNewsResearch,buildNewsReport,newsReportCSV,createNewsResearch} from '../src/news-research.js?v=3.0.0';
import {digest} from '../src/domain.js?v=3.0.0';
import {evidenceHTML,evidenceCSV} from '../src/research-exports.js?v=3.0.0';
const stamp='2026-10-18T12:00:00Z';
const row=(extra={})=>({id:'a',title:'Bitcoin research finds a new network milestone',url:'https://example.org/bitcoin',publisher:'example.org',language:'English',country:'Portugal',seenAt:stamp,...extra});
const data=(rows=[row()])=>({rows,collectedAt:stamp,provider:'GDELT DOC 2.0',sourceUrl:'https://api.gdeltproject.org/',topic:'crypto'});
function setup(handler=async()=>data()){
 const calls=[],downloads=[],model={topic:'crypto',newsSource:'auto',newsQuality:'focused',newsQuery:'',newsLanguage:'all',newsPublisher:'all',newsSort:'newest'};
 const news=createNewsResearch({state:{lang:'en'},L:(_,en)=>en,date:x=>x,link:(path,label)=>'<a href="#/'+path+'">'+label+'</a>',heading:(t,b)=>'<h1>'+t+'</h1><p>'+b+'</p>',get:async(action,p)=>{calls.push({action,...p});return handler(action,p);},source:d=>'<footer>'+d.provider+'</footer>',refresh(){},download:(...args)=>downloads.push(args),favoriteIds:()=>['bitcoin']},model);
 return {news,calls,model,downloads};
}
const waitFor=async fn=>{for(let i=0;i<100&&!fn();i++)await new Promise(r=>setTimeout(r,10));assert(fn(),'async operation incomplete');};
test('asset matching uses bounded names BTC/ETH or explicit cashtags, not ambiguous short symbols',()=>{
 const catalog=[{id:'near',name:'NEAR',symbol:'NEAR'},{id:'one',name:'Harmony',symbol:'ONE'},{id:'xrp',name:'XRP',symbol:'XRP'}];
 assert.deepEqual(headlineAssets('Bitcoin and ETH network update').map(a=>a.id),['bitcoin','ethereum']);
 assert.deepEqual(headlineAssets('A solution is near one xrp thing',catalog),[]);
 assert.deepEqual(headlineAssets('$NEAR $ONE and $XRP changes',catalog).map(a=>a.id),['near','one','xrp']);
 assert.deepEqual(headlineAssets('Bitcoincash ethereumish SOL solution'),[]);
 assert.deepEqual(headlineAssets('Solana improves network throughput').map(a=>a.id),['solana']);
});
test('equal normalized long headlines group links without losing original metadata',()=>{
 const v=selectNewsResearch(data([row(),row({id:'b',url:'https://other.org/story',publisher:'other.org',title:'BITCOIN research finds a new network milestone!'})]));
 assert.equal(v.rows.length,2);assert.equal(v.clusters.length,1);assert.equal(v.grouped,1);assert.equal(v.publishers,2);assert.equal(v.clusters[0].publishers.length,2);
 assert.equal(selectNewsResearch(data([row(),row({url:'https://other.org/story'})]),{group:false}).clusters.length,2);
});
test('short equal headlines do not claim a shared story',()=>{
 const v=selectNewsResearch(data([row({title:'Bitcoin up'}),row({url:'https://other.org/',title:'Bitcoin up'})]));assert.equal(v.clusters.length,2);
});
test('duplicate tracking URLs promotional links and mismatched titles remain explicitly excluded',()=>{
 const v=selectNewsResearch(data([row(),row({url:'https://example.org/bitcoin?utm_source=spam#x'}),row({url:'https://other.org/',title:'Bitcoin referral code tutorial bonus'}),row({url:'https://other.org/pets',title:'Cats and dogs'})]));
 assert.equal(v.rows.length,1);assert.deepEqual(v.hidden.map(h=>h.reason),['duplicate-link','promotion-keywords','title-no-topic-match']);
});
test('periods anchor to collection and exclude undated or future indexed records',()=>{
 const rows=[row(),row({url:'https://example.org/old',seenAt:'2026-10-16T00:00:00Z'}),row({url:'https://example.org/future',seenAt:'2026-10-19T00:00:00Z'}),row({url:'https://example.org/no-time',seenAt:null})];
 assert.equal(selectNewsResearch(data(rows),{period:'1'}).rows.length,1);assert.equal(selectNewsResearch(data(rows),{period:'7'}).rows.length,2);assert.equal(selectNewsResearch(data(rows),{period:'all'}).rows.length,4);
});
test('community time uses submission only even if indexing field is also supplied',()=>{
 const v=selectNewsResearch(data([row({timeKind:'community-submission',submittedAt:'2026-10-16T00:00:00Z',seenAt:stamp})]),{period:'1'});assert.equal(v.rows.length,0);
});
test('asset and favorite filters use the same returned title matches and preserve unknown coverage',()=>{
 const d=data([row(),row({url:'https://example.org/eth',title:'Ethereum network update'}),row({url:'https://example.org/crypto',title:'Crypto regulation update'})]);
 const v=selectNewsResearch(d,{asset:'favorites',favorites:['ethereum']});assert.equal(v.rows.length,1);assert.equal(v.rows[0].assets[0].id,'ethereum');assert.equal(selectNewsResearch(d,{asset:'solana'}).rows.length,0);assert.equal(d.rows.length,3);
});
test('feed freezes successful and failed attempts across filters language exports and rerenders',async()=>{
 const c=setup();await c.news.feed();c.news.change({dataset:{integrationFilter:'newsPeriod'},value:'7'});c.news.input({dataset:{integrationInput:'newsQuery'},value:'bitcoin'});await c.news.feed();await c.news.feed();assert.equal(c.calls.length,1);
 c.news.click({dataset:{newsExport:'json'}});await waitFor(()=>c.downloads.length===1);assert.equal(c.calls.length,1);assert.equal(JSON.parse(c.downloads[0][0]).selection.rows.length,1);c.news.reset();await c.news.feed();assert.equal(c.calls.length,2);
});
test('automatic fallback makes at most two calls and filters do not retry failed GDELT',async()=>{
 const c=setup(async action=>{if(action==='news')throw Error('SOURCE_TIMEOUT');return {...data(),provider:'Hacker News via Algolia',rows:[row({language:'Unknown',timeKind:'community-submission',submittedAt:stamp})]};});
 let html=await c.news.feed();assert.match(html,/GDELT: SOURCE_TIMEOUT/);assert.match(html,/Submitted to Hacker News/);assert.match(html,/Unknown language is not inferred/);await c.news.feed();assert.equal(c.calls.length,2);c.news.change({dataset:{integrationFilter:'newsSource'},value:'gdelt'});html=await c.news.feed();assert.match(html,/SOURCE_TIMEOUT/);assert.equal(c.calls.length,3);await c.news.feed();assert.equal(c.calls.length,3);
});
test('failed alternative remains failed with no fabricated empty success or repeated attempts',async()=>{
 const c=setup(async()=>{throw Error('SOURCE_RATE_LIMIT');});await c.news.feed();await c.news.feed();assert.equal(c.calls.length,2);assert.equal(c.news.snapshot().error,'SOURCE_RATE_LIMIT');assert.equal(c.news.snapshot().data,null);
});
test('reset fences stale GDELT failure and prevents its fallback from consuming a request',async()=>{
 let reject;const c=setup(()=>new Promise((_,no)=>reject=no));const op=c.news.load();c.news.reset();reject(Error('SOURCE_TIMEOUT'));await op;assert.equal(c.calls.length,1);assert.equal(c.news.snapshot(),null);
});
test('concurrent collection deduplicates, source and topic keep separate snapshots',async()=>{
 const c=setup();await Promise.all([c.news.load(),c.news.load()]);assert.equal(c.calls.length,1);await c.news.load('ai','auto');await c.news.load('crypto','community');assert.equal(c.calls.length,3);assert.equal(c.news.snapshot('ai','auto').topic,'ai');
});
test('report hash binds all matching links with filter provenance and correct timestamp meaning',async()=>{
 const report=await buildNewsReport({topic:'crypto',source:'auto',data:data()}, {topic:'crypto',asset:'bitcoin'});const {bindingHash,...body}=report;assert.equal(bindingHash,await digest(body));assert.equal(report.appVersion,'3.0.0');assert.equal(report.selection.rows[0].timeKind,'indexing');assert.match(newsReportCSV(report),/Bitcoin research/);
});
test('standalone printable exports escape hostile text and block active content',()=>{
 const report={generatedAt:stamp,bindingHash:'a'.repeat(64),limitations:['<img src=x>']};const html=evidenceHTML(report,{title:'<script>x</script>',sections:[{title:'T',columns:['Title'],rows:[['<img src=x onerror=1>']]}]});assert(!html.includes('<script>'));assert(!html.includes('<img'));assert.match(html,/default-src 'none'/);assert.match(html,/@page/);assert.match(html,/&lt;script&gt;/);const csv=evidenceCSV(['title'],[['=HYPERLINK("evil")'],[' @sum(1)'],['9007199254740993.000000000000000001']]);assert.match(csv,/'=HYPERLINK/);assert.match(csv,/' @sum/);assert.match(csv,/9007199254740993.000000000000000001/);
});

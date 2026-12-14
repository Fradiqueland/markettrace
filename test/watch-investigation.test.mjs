import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWatchInvestigation,buildWatchSelection,watchSelectionCSV,renderWatchInvestigation} from '../src/watch-investigation.js?v=3.0.0';
import {createWhaleWatchlist} from '../src/whale-watchlist.js?v=3.0.0';
import {digest} from '../src/domain.js?v=3.0.0';
const a='0x'+'1'.repeat(40),b='0x'+'2'.repeat(40),outside='0x'+'f'.repeat(40),other='0x'+'e'.repeat(40),zero='0x'+'0'.repeat(40),contract='0x'+'a'.repeat(40),stamp='2026-10-18T12:00:00Z';
const tx=(i,extra={})=>({id:'0x'+i.toString(16).padStart(64,'0'),identity:'0x'+i.toString(16).padStart(64,'0'),from:outside,to:a,quantity:'1',symbol:'ETH',status:'confirmed',groupDirection:'incoming',at:stamp,...extra});
const token=(i,extra={})=>({...tx(i),identity:tx(i).id+':0',eventIndex:'0',contract,symbol:'FLOW',name:'Flow',status:'indexed',...extra});
test('counterparties group external addresses and separate internal zero and unknown endpoints',()=>{
 const rows=[tx(1),tx(2,{from:a,to:outside,groupDirection:'outgoing'}),tx(3,{from:other}),tx(4,{from:a,to:b,groupDirection:'internal'}),tx(5,{from:zero}),tx(6,{from:null})],v=buildWatchInvestigation(rows,{chain:'ethereum',mode:'native'});
 assert.equal(v.observed,6);assert.equal(v.external,3);assert.equal(v.internal,1);assert.equal(v.zero,1);assert.equal(v.unknown,1);assert.equal(v.counterparties.length,2);assert.equal(v.counterparties[0].address,outside);assert.equal(v.topShare,'66.6666');assert.equal(v.counterparties[0].incoming,1);assert.equal(v.counterparties[0].outgoing,1);
});
test('different contracts remain separate and quantities preserve all decimals',()=>{
 const tiny='9007199254740993.000000000000000001',v=buildWatchInvestigation([token(1,{quantity:tiny}),token(2,{quantity:'0.000000000000000001'}),token(3,{contract:'0x'+'b'.repeat(40),quantity:'90'})],{chain:'ethereum',mode:'erc20'});
 assert.equal(v.counterparties[0].tokens.length,2);assert.equal(v.counterparties[0].tokens.find(t=>t.contract===contract).incoming.quantity,'9007199254740993.000000000000000002');assert.equal(v.flow.totals.incoming.quantity,null);
});
test('partial USD never turns a missing quote into zero or a complete difference',()=>{
 const v=buildWatchInvestigation([token(1,{valueUSD:'0'}),token(2,{valueUSD:null}),token(3,{from:a,to:outside,groupDirection:'outgoing',valueUSD:'10'})],{chain:'ethereum',mode:'erc20'}),p=v.counterparties[0];
 assert.equal(p.usd.value,'10');assert.equal(p.usd.covered,2);assert.equal(p.usd.partial,true);assert.equal(p.differenceUSD,null);assert.equal(p.incomingUSD.value,'0');
});
test('complete USD difference excludes internal events and is exact',()=>{
 const v=buildWatchInvestigation([token(1,{valueUSD:'100.000000000000000001'}),token(2,{from:a,to:outside,groupDirection:'outgoing',valueUSD:'99.999999999999999999'}),token(3,{from:a,to:b,groupDirection:'internal',valueUSD:'999999999'})],{chain:'ethereum',mode:'erc20'});assert.equal(v.counterparties[0].differenceUSD,'0.000000000000000002');assert.equal(v.external,2);
});
test('duplicate identities invalid statuses and unbounded samples are rejected',()=>{
 assert.throws(()=>buildWatchInvestigation([tx(1),tx(1)],{mode:'native'}),/INVALID/);assert.throws(()=>buildWatchInvestigation([tx(1,{status:'failed'})],{mode:'native'}),/INVALID/);assert.throws(()=>buildWatchInvestigation(Array(501).fill(tx(1)),{mode:'native'}),/INVALID/);
});
test('empty external set has unavailable concentration rather than measured zero',()=>{const v=buildWatchInvestigation([tx(1,{groupDirection:'internal'})],{chain:'ethereum',mode:'native'});assert.equal(v.topShare,null);assert.equal(v.counterparties.length,0);});
test('filtered report binds rows analysis filters and wallet coverage separately from full export',async()=>{
 const report=await buildWatchSelection({rows:[tx(1)],coverage:[{address:a,state:'ready',collectedAt:stamp}],filters:{direction:'incoming',counterparty:outside},chain:'ethereum',mode:'native'});const {bindingHash,...body}=report;assert.equal(bindingHash,await digest(body));assert.equal(report.kind,'wallet-watchlist-selection');assert.match(watchSelectionCSV(report),/0xffff/);assert.equal(report.analysis.counterparties.length,1);
});
test('investigation UI escapes metadata links wallets and exposes explicit drill controls',()=>{
 const v=buildWatchInvestigation([token(1,{symbol:'<img src=x>',name:'bad'})],{chain:'ethereum',mode:'erc20'});const html=renderWatchInvestigation(v,{L:(_,en)=>en,date:x=>x,link:(p,l)=>'<a>'+l+'</a>'});assert(!html.includes('<img'));assert.match(html,/data-watch-counterparty/);assert.match(html,/data-watch-focus-contract/);assert.match(html,/not identify people or exchanges/);
});
test('watchlist drilldown and CSV export make no provider requests and full export retains all rows',async()=>{
 const calls=[],downloads=[],wallet={id:'ethereum:'+a,chain:'ethereum',address:a,label:'Local'},controller=createWhaleWatchlist({L:(_,en)=>en,date:x=>x,link:(p,l)=>'<a>'+l+'</a>',refresh(){},get:async(action,p)=>{calls.push(action);return {chain:p.chain,address:p.address,provider:'Blockscout',sourceUrl:'https://eth.blockscout.com/',collectedAt:stamp,nextCursor:null,rows:[tx(1),tx(2,{from:other})]};},download:(...v)=>downloads.push(v)});controller.configure([wallet],'ethereum','native');controller.click({dataset:{watchQuery:''}});await new Promise(r=>setTimeout(r,15));controller.click({dataset:{watchCounterparty:outside}});let html=controller.panel();assert.equal((html.match(/<tr>/g)??[]).length>0,true);assert.match(html,/Clear counterparty filter/);controller.click({dataset:{watchSelectionExport:'json'}});for(let i=0;i<100&&!downloads.length;i++)await new Promise(r=>setTimeout(r,10));assert.equal(JSON.parse(downloads[0][0]).rows.length,1);controller.click({dataset:{watchExport:''}});for(let i=0;i<100&&downloads.length<2;i++)await new Promise(r=>setTimeout(r,10));assert.equal(JSON.parse(downloads[1][0]).rows.length,2);assert.equal(calls.length,1);controller.pause();assert.equal(controller.evidence().ready,1);assert.equal(controller.evidence().rows.length,2);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivePages} from '../src/live-pages.js?v=3.0.0';
import {integrationFixtures} from '../scripts/integration-qa-fixture.js';
import {overviewFixture} from '../scripts/overview-qa-fixture.js';
const stamp='2026-10-18T12:00:00Z';
function setup(){
 const fixtures=integrationFixtures(stamp,'0x'+'1'.repeat(40)),calls=[],memory=new Map(),downloads=[],state={lang:'en',selected:['bitcoin','ethereum'],period:'24h'};
 const handlers={...fixtures,asset_markets:()=>overviewFixture(stamp)};
 const pages=createLivePages({state,t:x=>x,val:(v,u='')=>v===null||v===undefined?'—':v+' '+u,date:x=>x,link:(p,l)=>'<a>'+l+'</a>',heading:(t,b)=>'<h1>'+t+'</h1><p>'+b+'</p>',refresh(){},syncUrl(){},toast(){},download:(...x)=>downloads.push(x),storage:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},api:{clear(){},get:async(action,p={})=>{calls.push({action,p});return structuredClone(await handlers[action](new URLSearchParams(p)));}}});
 return {pages,calls,handlers,downloads,memory};
}
const wait=()=>new Promise(r=>setTimeout(r,15));
test('full live integration shares asset daily evidence and news with Desk without another request',async()=>{
 const c=setup();await c.pages.render('asset','bitcoin');c.pages.click({dataset:{liveDaily:'bitcoin',days:'30'}});await wait();await c.pages.render('feed');const before=c.calls.length,html=await c.pages.render('research','bitcoin');assert.match(html,/data-desk-return/);assert.match(html,/Bitcoin research update/);assert.equal(c.calls.length,before);
});
test('Refresh fences a late Desk catalog response and leaves the evidence cleared',async()=>{
 const c=setup();let finish;const original=c.handlers.asset_markets;c.handlers.asset_markets=()=>new Promise(r=>finish=()=>r(original()));await c.pages.render('research');c.pages.click({dataset:{deskCollect:'market'}});await wait();c.pages.click({dataset:{liveRefresh:''},disabled:false});finish();await wait();const html=await c.pages.render('research');assert.match(html.replace(/<\/?bdi\b[^>]*>/g,""),/0 \/ 4 sections with evidence/);assert.doesNotMatch(html,/data-desk-return/);
});
test('Refresh fences a late Desk history response and stops the remaining Bitcoin request',async()=>{
 const c=setup();await c.pages.render('asset','ethereum');let finish;const original=c.handlers.daily_history;c.handlers.daily_history=p=>new Promise(r=>finish=()=>r(original(p)));await c.pages.render('research','ethereum');c.pages.click({dataset:{deskCollect:'history'}});await wait();assert.equal(c.calls.filter(x=>x.action==='daily_history').length,1);c.pages.click({dataset:{liveRefresh:''},disabled:false});finish();await wait();const html=await c.pages.render('research','ethereum');assert.equal(c.calls.filter(x=>x.action==='daily_history').length,1);assert.match(html.replace(/<\/?bdi\b[^>]*>/g,""),/0 \/ 4 sections with evidence/);
});

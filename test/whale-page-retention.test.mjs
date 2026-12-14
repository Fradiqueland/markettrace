import test from 'node:test';
import assert from 'node:assert/strict';
import {createLiveClient} from '../src/live-client.js?v=3.0.0';
import {createLivePages} from '../src/live-pages.js?v=3.0.0';
import {integrationFixtures} from '../scripts/integration-qa-fixture.js';
const wallet='0x'+'1'.repeat(40),contract='0x'+'6'.repeat(40);
const stamp='2026-10-12T20:00:00Z';
function setup(){
 let clock=0,revision=0,quoteResolve=null;const requests=[],fixtures=integrationFixtures(stamp,wallet),state={lang:'en',period:'24h',selected:[]};
 const api=createLiveClient({now:()=>clock,fetchImpl:async url=>{
  const params=new URL(url,'https://example.org/').searchParams,action=params.get('action');requests.push({action,params:Object.fromEntries(params)});let data;
  if(action==='token_transfers')data={chain:params.get('chain'),address:params.get('address'),provider:'Blockscout',collectedAt:new Date(Date.parse(stamp)+revision*1000).toISOString(),nextCursor:params.get('cursor')?null:'NEXT_TOKEN_PAGE',rows:[{id:'0x'+'a'.repeat(64),eventIndex:'0',contract,name:'Example token',symbol:'FLOW',quantity:String(1000+revision),status:'indexed',from:wallet,to:'0x'+'2'.repeat(40),at:stamp,url:'https://eth.blockscout.com/tx/0x'+'a'.repeat(64)}]};
  else if(action==='token_quotes')data=quoteResolve?await new Promise(resolve=>{quoteResolve.resolve=resolve;}):{chain:params.get('chain'),provider:'DEX Screener',collectedAt:stamp,quotes:[{contract,quote:{priceUSD:'20',liquidityUSD:'1000'}}]};
  else data=fixtures[action](params);
  return {ok:true,status:200,json:async()=>({ok:true,data})};
 }});
 const pages=createLivePages({api,state,t:key=>key,heading:(title,body)=>`<h1>${title}</h1><p>${body}</p>`,link:(path,label)=>`<a href="#/${path}">${label}</a>`,val:(value,unit)=>value===null?'—':value+' '+unit,date:value=>value,refresh(){},storage:{getItem:()=>null,setItem(){}},toast(){},settings:()=>'<h1>Settings</h1>',syncUrl(){}});
 pages.change({dataset:{liveFilter:'whaleMode'},value:'erc20'});
 return {pages,requests,advance(){clock+=61000;revision++;},clear(){api.clear();},delay(){quoteResolve={resolve:null};},resolve(){quoteResolve.resolve({chain:'ethereum',provider:'DEX Screener',collectedAt:stamp,quotes:[{contract,quote:{priceUSD:'20',liquidityUSD:'1000'}}]});quoteResolve=null;}};
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,12));
test('quotes survive filters after the source client cache expires without another source request',async()=>{
 const c=setup();await c.pages.render('whales');c.pages.click({dataset:{whaleTokenPrice:''}});await tick();assert.match(await c.pages.render('whales'),/20000 USD/);
 c.advance();c.pages.change({dataset:{liveFilter:'whaleMinimumUSD'},value:'10000'});c.pages.change({dataset:{liveFilter:'whaleSort'},value:'usd'});const html=await c.pages.render('whales');
 assert.match(html,/20000 USD/);assert.match(html,/1 \/ 1 events match/);assert.equal(c.requests.filter(row=>row.action==='token_transfers').length,1);assert.equal(c.requests.filter(row=>row.action==='token_quotes').length,1);
});
test('quote completion retains its source page when the client cache expires during the request',async()=>{
 const c=setup();await c.pages.render('whales');c.delay();c.pages.click({dataset:{whaleTokenPrice:''}});await tick();c.advance();await c.pages.render('whales');c.resolve();await tick();assert.match(await c.pages.render('whales'),/20000 USD/);assert.equal(c.requests.filter(row=>row.action==='token_transfers').length,1);
});
test('explicit refresh releases retained events and old quotations before loading a new page',async()=>{
 const c=setup();await c.pages.render('whales');c.pages.click({dataset:{whaleTokenPrice:''}});await tick();await c.pages.render('whales');c.advance();c.pages.click({dataset:{liveRefresh:''}});await tick();const html=await c.pages.render('whales');assert.match(html,/1001 FLOW/);assert.match(html,/Quote not queried/);assert.doesNotMatch(html,/20000 USD/);assert.equal(c.requests.filter(row=>row.action==='token_transfers').length,2);
});
test('pagination changes the retained identity and clears previous quote coverage',async()=>{
 const c=setup();await c.pages.render('whales');c.pages.click({dataset:{whaleTokenPrice:''}});await tick();await c.pages.render('whales');c.advance();c.pages.click({dataset:{liveNext:'whales'}});const html=await c.pages.render('whales');assert.match(html,/Quote not queried/);assert.equal(c.requests.filter(row=>row.action==='token_transfers').at(-1).params.cursor,'NEXT_TOKEN_PAGE');assert.doesNotMatch(html,/20000 USD/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {indicators,portfolio,movements,breadth,poolRisk} from '../src/signals.js?v=3.0.0';
import {creator} from '../src/creator.js?v=3.0.0';
import {studioPages,createStudio} from '../src/studio.js?v=3.0.0';
import {languageCodes} from '../src/localization.js?v=3.0.0';
const bars=Array.from({length:60},(_,i)=>[i*3600,10+i,12+i,9+i,11+i,100]);
test('Wilder RSI, EMA seed, signal, exclusion of last bar and missing intervals',()=>{
 const a=indicators(bars,60);assert.equal(a.rsi,100);assert.equal(a.ema,60.5);assert.equal(a.resistance,70);assert.equal(a.support,48);assert.equal(a.volumeRatio,1);assert.ok(Math.abs(a.macd-7)<1e-8);assert.ok(Math.abs(a.signal-7)<1e-8);
 assert.throws(()=>indicators(bars.filter((_,i)=>i!==10),60),/INCOMPLETE/);
 assert.equal(indicators(bars.map(([time])=>[time,1,1,1,1,0]),60).rsi,50);
});
test('partial valuation and benchmark do not invent entries or prices',()=>{
 const a=portfolio([{asset:'ETH',qty:2,cost:100,btc:1000},{asset:'BTC',qty:1,cost:''},{asset:'Z',qty:3}],new Map([['BTC',1500],['ETH',200]]));
 assert.equal(a.total,1900);assert.equal(a.coverage,2);assert.equal(a.rows[0].vsBTC,50);assert.equal(a.rows[1].pnl,null);assert.equal(a.rows[2].value,null);
});
test('transfer identity, quote coverage and exchange labels',()=>{
 const event={id:'a',eventIndex:'1',contract:'x',quantity:'500',from:'0xA',to:'0xB'};
 const data=movements([event,event,{...event,eventIndex:2,contract:'missing'},{...event,eventIndex:null}],new Map([['x',{priceUSD:2}]]),new Map([['0xb',{name:'B',exchange:true}]]),1000);
 assert.equal(data.length,1);assert.equal(data[0].flow,'inflow');assert.equal(data[0].usd,1000);
});
test('anomaly and pool baseline require enough data',()=>{
 assert.equal(breadth([1,1,1,1,11,null].map(change24h=>({change24h}))).unusual.length,1);
 assert.equal(poolRisk(['a',10,5,28,new Date().toISOString()]).ratio,null);
 assert.equal(poolRisk(['a',10,5,28,'2020-01-01']).ratio,5);
});
test('ten locales and six new views, exact links and no network in demo',async()=>{
 globalThis.location={protocol:'https:'};
 for(const lang of languageCodes){
  const html=creator(lang);assert.equal((html.match(/aria-label=/g)||[]).length,9);assert.ok(html.includes('https://antoniofradique.net/markettrace-pdf-tutorial'));
  const app=createStudio({state:{lang,mode:'demo'},href:x=>x,api:{clear(){},get(){assert.fail('provider called');}}});
  for(const name of studioPages){app.setPage(name);assert.match(app.render(),/<h1>[^<]+<\/h1>/);await app.collect();}
 }
});
test('dashboard quotes are escaped and stale responses cannot overwrite a new route',async()=>{
 globalThis.location={protocol:'https:'};
 let resolve;
 const app=createStudio({state:{lang:'en',mode:'real'},storage:{getItem(){return '{"hide":["news"]}';}},refresh(){},href:x=>x,api:{clear(){},get(){return new Promise(r=>resolve=r);}}});
 app.setPage('pulse');const p=app.collect();app.setPage('charts');resolve({rows:[{symbol:'bad',change24h:10}]});await p;
 app.setPage('pulse');assert.doesNotMatch(app.render(),/bad/);
 const q=app.collect();resolve({rows:[{id:'a',symbol:'<img>',change24h:10}]});await q;assert.match(app.render(),/&lt;img&gt;/);
});

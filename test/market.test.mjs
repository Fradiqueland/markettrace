import test from 'node:test';
import assert from 'node:assert/strict';
import {repository} from '../src/fixtures.js?v=3.0.0';
import {marketMovers} from '../src/market.js?v=3.0.0';
import {metric,WINDOWS} from '../src/domain.js?v=3.0.0';
import {createFavorites,FAVORITES_KEY} from '../src/watchlist.js?v=3.0.0';
test('movers exclude absent, unknown and stale observations; zero is eligible',()=>{
 const result=marketMovers(repository.list());assert.equal(result.covered,8);assert.deepEqual(result.excludedIds,['dune-eth','dune-pol','archive']);assert.equal(result.unchanged,2);assert.equal(result.items[0].id,'moon-eth');assert.equal(result.gainers+result.losers+result.unchanged,result.covered);
 assert.equal(marketMovers(repository.list(),{direction:'unchanged'}).items.length,2);
 assert.equal(marketMovers(repository.list(),{direction:'losers',sort:'losers'}).items[0].id,'moon-sol');
 assert.ok(marketMovers(repository.list(),{direction:'gainers'}).items.every(a=>Number(metric(a,'change24h').value)>0));
});
test('movers use the selected window and chain; rankings are deterministic',()=>{
 const result=marketMovers(repository.list(),{period:'7d',chain:'Solana'});assert.equal(result.universe,3);assert.equal(result.key,'change7d');assert.ok(result.items.every(a=>a.chain==='Solana'&&metric(a,result.key).window.start===WINDOWS['7d'].start));
 assert.deepEqual(result,marketMovers(repository.list(),{period:'7d',chain:'Solana'}));assert.equal(marketMovers(repository.list(),{chain:'missing'}).covered,0);
});
test('movers refuse method, window, unit and data-nature mixing',()=>{
 for(const alteration of [{unit:'USD'},{methodVersion:'2'},{nature:'observed'},{window:WINDOWS['7d']},{method:'other'}]){
  const list=repository.list();Object.assign(metric(list.find(a=>a.id==='moon-eth'),'change24h'),alteration);assert.ok(marketMovers(list).excludedIds.includes('moon-eth'));
 }
});
test('meme fixtures keep distinct chain identities and searchable demo contracts',()=>{
 const items=repository.list().filter(a=>a.category==='meme');assert.equal(items.length,3);const moons=items.filter(a=>a.symbol==='MOON');assert.equal(moons.length,2);assert.notEqual(moons[0].chain,moons[1].chain);assert.notEqual(moons[0].contract,moons[1].contract);assert.ok(items.every(a=>a.contract.startsWith('demo:')&&a.observations.every(o=>o.nature==='synthetic')));
});
test('favorites persist exact identities, deduplicate and discard unknown IDs',()=>{
 const data=new Map([[FAVORITES_KEY,JSON.stringify(['dune-eth','dune-pol','dune-eth','gone',null])]]);const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};const ids=repository.list().map(a=>a.id);const first=createFavorites(storage,ids);assert.deepEqual(first.list(),['dune-eth','dune-pol']);assert.equal(first.toggle('gone'),false);first.toggle('moon-sol');const copy=first.list();copy.length=0;assert.equal(first.list().length,3);
 const reloaded=createFavorites(storage,ids);assert.deepEqual(reloaded.list(),first.list());reloaded.toggle('dune-eth');assert.ok(reloaded.has('dune-pol'));assert.ok(!reloaded.has('dune-eth'));first.reload();assert.deepEqual(first.list(),reloaded.list());
});
test('favorites stay usable with corrupt data, denied storage or quota failure',()=>{
 for(const storage of [undefined,{getItem:()=>'{broken',setItem(){throw Error('quota');}},{getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}}]){
  const list=createFavorites(storage,['bitcoin']);assert.equal(list.isPersistent(),false);list.toggle('bitcoin');assert.deepEqual(list.list(),['bitcoin']);assert.equal(list.isPersistent(),false);list.toggle('bitcoin');assert.deepEqual(list.list(),[]);
 }
});

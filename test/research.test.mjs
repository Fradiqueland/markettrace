import test from 'node:test';
import assert from 'node:assert/strict';
import {repository} from '../src/fixtures.js?v=3.0.0';
import {transferSearch,walletLookup,walletSummary,stockSearch,feedSearch,assistantAnswer,createPreferences,normalizePreferences,PREFERENCES_KEY,transfers,wallets,stocks,feedItems} from '../src/research-data.js?v=3.0.0';
import {REFERENCE,WINDOWS} from '../src/domain.js?v=3.0.0';
test('synthetic research transfers preserve chain identity, window, zero and unavailable values',()=>{
 assert.equal(transfers.length,12);assert.equal(new Set(transfers.map(x=>x.id)).size,12);for(const x of transfers){const a=repository.get(x.assetId);assert.equal(x.chain,a.chain);assert.equal(x.nature,'synthetic');assert.ok(x.id.startsWith('demo:'));assert.ok(x.from.startsWith('demo:'));assert.ok(Date.parse(x.at)>=Date.parse(WINDOWS['24h'].start)&&Date.parse(x.at)<=Date.parse(REFERENCE));}
 assert.ok(transfers.some(x=>x.usdValue==='0'));assert.ok(transfers.some(x=>x.usdValue===null));const rows=transferSearch({minimum:500000,status:'confirmed'});assert.ok(rows.every(x=>x.usdValue!==null&&Number(x.usdValue)>=500000&&x.status==='confirmed'));assert.equal(transferSearch({query:'demo:tx-002'})[0].usdValue,'0');
});
test('wallet directions, chain filters and failures do not infer trades or combine identities',()=>{
 assert.ok(transferSearch({chain:'Solana'}).every(x=>x.chain==='Solana'));assert.ok(transferSearch({wallet:'demo:wallet-eth-01',direction:'incoming'}).every(x=>x.to==='demo:wallet-eth-01'));assert.equal(transferSearch({direction:'outgoing'}).length,0);assert.equal(transferSearch({status:'failed'}).length,1);
 assert.equal(walletLookup('Atlas')[0].id,'demo:wallet-eth-01');assert.equal(walletLookup('Atlas','Solana').length,0);assert.equal(walletLookup('0x123456789').length,0);assert.equal(walletSummary('real'),null);const s=walletSummary('demo:wallet-eth-01');assert.equal(s.outgoingUSD,null);assert.ok(s.rows.every(x=>x.status==='confirmed'));s.wallet.name='Changed';assert.notEqual(wallets[0].name,'Changed');
});
test('equity and editorial fixtures are separate, searchable, localized and explicit about missing data',()=>{
 assert.equal(stockSearch({sector:'models'})[0].cap,null);assert.equal(stockSearch({query:'CDR-D'})[0].change,'0');assert.equal(stockSearch({query:'BTC'}).length,0);assert.ok(stocks.every(x=>x.id.startsWith('demo:stock-')&&x.nature==='synthetic'));assert.equal(feedSearch({topic:'software'}).length,2);assert.equal(feedSearch({query:'símbolo',lang:'pt'})[0].id,'identity');assert.notEqual(feedItems[0].title.pt,feedItems[0].title.en);assert.ok(feedSearch({sort:'oldest'})[0].at<=feedSearch()[0].at);
});
test('assistant grounds exact identity and refuses ambiguous or unsupported queries',()=>{
 const btc=assistantAnswer('BTC',repository);assert.equal(btc.kind,'asset');assert.equal(btc.assetIds[0],'bitcoin');assert.ok(btc.evidence.every(o=>o.assetId==='bitcoin'&&o.nature==='synthetic'));assert.equal(assistantAnswer('DUNE',repository).kind,'ambiguous');assert.equal(assistantAnswer('MOON',repository).assetIds.length,2);assert.equal(assistantAnswer('demo:dune-polygon-002',repository).assetIds[0],'dune-pol');assert.equal(assistantAnswer('predict bitcoin tomorrow',repository).kind,'unsupported');assert.deepEqual(assistantAnswer('favorites',repository,['bitcoin','unknown']).assetIds,['bitcoin']);assert.ok(assistantAnswer('whales',repository).evidence.every(id=>{const x=transfers.find(x=>x.id===id);return x.status==='confirmed'&&Number(x.usdValue)>=500000;}));
});
test('local preferences validate inputs, persist independently and tolerate blocked storage',()=>{
 assert.deepEqual(normalizePreferences({name:'a'.repeat(70),lang:'bad',density:'bad',home:'https://external'}),{name:'a'.repeat(60),lang:'en',theme:'light',density:'comfortable',home:'overview'});const data=new Map();const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};const p=createPreferences(storage);p.save({name:'António',lang:'en',home:'favorites',density:'compact'});assert.equal(createPreferences(storage).get().home,'favorites');data.set(PREFERENCES_KEY,'{"lang":"pt"}');p.reload();assert.equal(p.get().lang,'pt');p.reset();assert.equal(p.get().name,'');const denied=createPreferences(undefined);denied.save({lang:'en'});assert.equal(denied.get().lang,'en');assert.equal(denied.isPersistent(),false);
});

 test('theme and language preferences survive reload and migrate existing Portuguese settings',()=>{
 const data=new Map();const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const p=createPreferences(storage);assert.equal(p.get().lang,'en');assert.equal(p.get().theme,'light');
 p.save({...p.get(),theme:'dark',lang:'pt'});assert.equal(createPreferences(storage).get().theme,'dark');assert.equal(createPreferences(storage).get().lang,'pt');
 data.set(PREFERENCES_KEY,'{"lang":"pt","density":"compact"}');p.reload();assert.equal(p.get().lang,'pt');assert.equal(p.get().theme,'light');assert.equal(p.get().density,'compact');
 assert.equal(normalizePreferences({theme:'invalid'}).theme,'light');assert.equal(p.reset().lang,'en');assert.equal(p.get().theme,'light');
});

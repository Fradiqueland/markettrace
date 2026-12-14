import test from 'node:test';
import assert from 'node:assert/strict';
import {selectNews,selectDexPairs,multiplyQuantities,sumQuantities} from '../src/live-client.js?v=3.0.0';
const row=(title,url='https://example.org/'+encodeURIComponent(title),extra={})=>({title,url,publisher:'example.org',language:'English',seenAt:'2026-10-11T10:00:00Z',...extra});
test('focused news distinguishes promotion, topic matches and ordinary referral reporting',()=>{
 const rows=[row('Bitcoin market update'),row('OKX referral code tutorial: tested commission bonus'),row('Bitcoin exchange investigated over referral code use'),row('Hollywood tech villain')];
 const focused=selectNews(rows);assert.equal(focused.rows.length,1);assert.deepEqual(focused.hidden.map(x=>x.reason),['promotion-keywords','promotion-keywords','title-no-topic-match']);
 assert.equal(selectNews(rows,{quality:'all'}).rows.length,4);assert.equal(selectNews([row('Bitcoin exchange investigated over referral code regulation')]).rows.length,1);
});
test('news deduplicates tracking links, retains originals and always rejects unsafe URLs',()=>{
 const rows=[row('Bitcoin A','https://example.org/a?utm_source=a#test'),row('Bitcoin B','https://example.org/a?utm_source=b'),row('Bitcoin C','javascript:alert(1)'),row('Bitcoin D','https://user:secret@example.org/')];
 const selected=selectNews(rows,{quality:'all'});assert.equal(selected.rows.length,1);assert.equal(selected.rows[0].url,rows[0].url);assert.deepEqual(selected.hidden.map(x=>x.reason),['duplicate-link','invalid-link','invalid-link']);
});
test('news language publisher and query filters are local, missing timestamps sort last',()=>{
 const rows=[row('Bitcoin old',undefined,{seenAt:'2026-10-10T10:00:00Z'}),row('Bitcoin PT',undefined,{language:'Portuguese',publisher:'pt.example.org'}),row('Bitcoin no time',undefined,{seenAt:null})];
 assert.equal(selectNews(rows,{language:'Portuguese',publisher:'pt.example.org',query:'PT'}).rows[0].title,'Bitcoin PT');assert.equal(selectNews(rows,{sort:'oldest'}).rows.at(-1).title,'Bitcoin no time');
});
test('DEX grouping selects strongest returned pool per chain/contract without adding volumes',()=>{
 const rows=[{chain:'ethereum',pair:'1',contract:'0xAa',liquidity:'10',volume:'5',change24h:'0'},{chain:'ethereum',pair:'2',contract:'0xaa',liquidity:'20',volume:'6',change24h:'-1'},{chain:'base',pair:'1',contract:'0xaa',liquidity:'30',volume:'7',change24h:'3'}];
 const grouped=selectDexPairs([...rows,rows[0],{}],{onePerToken:true});assert.deepEqual(grouped.map(x=>x.pair),['1','2']);assert.equal(grouped[1].volume,'6');assert.equal(selectDexPairs(rows,{chain:'ethereum',minimum:'15'}).length,1);assert.equal(selectDexPairs(rows,{sort:'losers'})[0].pair,'2');
});
test('DEX filters preserve valid zero and case-sensitive Solana identities',()=>{
 const rows=[{chain:'solana',pair:'1',contract:'MintA',liquidity:'0',change24h:'0'},{chain:'solana',pair:'2',contract:'Minta',liquidity:null,change24h:null}];
 assert.equal(selectDexPairs(rows,{onePerToken:true}).length,2);assert.equal(selectDexPairs(rows,{minimum:'1'}).length,0);
});
test('indicative USD arithmetic preserves large and tiny decimals exactly',()=>{
 assert.equal(multiplyQuantities('12345678901234567890.000000000000000001','2'),'24691357802469135780.000000000000000002');
 assert.equal(multiplyQuantities('0.000000000000000001','0.000000000000000001'),'0.000000000000000000000000000000000001');assert.equal(sumQuantities(['0.1','0.2','0.000000000000000001']),'0.300000000000000001');assert.equal(multiplyQuantities('0','2'),'0');
});
test('indicative arithmetic does not turn unavailable invalid or negative values into zero',()=>{
 for(const value of [null,undefined,3,'-1','NaN','1e9'])assert.equal(multiplyQuantities(value,'2'),null);assert.equal(sumQuantities(['1',null]),null);assert.equal(sumQuantities([]),'0');
});

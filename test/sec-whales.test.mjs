import test from 'node:test';
import assert from 'node:assert/strict';
import {alignAnnualStatements,selectNativeTransfers} from '../src/live-client.js?v=3.0.0';
const fact=(value,end='2026-01-25',extra={})=>({value,end,start:'2025-01-27',filed:'2026-02-25',form:'10-K',concept:'Revenues',unit:'USD',...extra});
const input=(revenue=fact('215938000000'))=>({metrics:{revenue:{latest:revenue,history:[revenue]},netIncome:{latest:fact('120067000000'),history:[fact('120067000000')]},assets:{latest:fact('206803000000','2026-01-25',{start:null}),history:[]}},errors:{}});
test('SEC headlines never display old revenue next to a newer annual income and balance sheet',()=>{
 const old=fact('26914000000','2022-01-30',{start:'2021-02-01',filed:'2022-03-18',concept:'RevenueFromContractWithCustomerExcludingAssessedTax'}),data=alignAnnualStatements(input(old));
 assert.equal(data.reportEnd,'2026-01-25');assert.equal(data.metrics.revenue.latest,null);assert.equal(data.errors.revenue,'ANNUAL_PERIOD_NOT_ALIGNED');assert.equal(data.matchedMetrics,2);assert.equal(data.partial,true);assert.equal(data.metrics.revenue.history[0].value,'26914000000');
});
test('SEC aligned annual facts preserve their reported revenue concept and exact values',()=>{
 const data=alignAnnualStatements(input());assert.equal(data.matchedMetrics,3);assert.equal(data.partial,false);assert.equal(data.reportStart,'2025-01-27');assert.equal(data.metrics.revenue.latest.concept,'Revenues');assert.equal(data.metrics.revenue.latest.value,'215938000000');
});
test('SEC duration facts with the same end but different starts remain unavailable',()=>{
 const data=alignAnnualStatements(input(fact('100','2026-01-25',{start:'2025-01-01'})));assert.equal(data.metrics.revenue.latest,null);assert.equal(data.errors.revenue,'ANNUAL_PERIOD_NOT_ALIGNED');
});
test('SEC restatements use the newest filing, preserve zero/negative facts and retain five periods',()=>{
 const data=input(fact('0'));data.metrics.netIncome.latest=fact('-5');data.metrics.revenue.history.push(fact('99','2026-01-25',{filed:'2026-02-01'}));
 const aligned=alignAnnualStatements(data);assert.equal(aligned.metrics.revenue.latest.value,'0');assert.equal(aligned.metrics.revenue.history[0].value,'0');assert.equal(aligned.metrics.netIncome.latest.value,'-5');
});
test('SEC malformed future quarterly non-USD and nonannual facts cannot become headline values',()=>{
 for(const bad of [fact('1','2026-99-99'),fact('1','2099-01-25'),fact('1','2026-01-25',{start:'2025-12-01'}),fact('1','2026-01-25',{unit:'EUR'}),fact('1','2026-01-25',{form:'10-Q'})])assert.equal(alignAnnualStatements(input(bad)).metrics.revenue.latest,null);
});
const tx=(id,quantity,extra={})=>({id,quantity,status:'confirmed',from:'0xAlice',to:'0xBob',at:'2026-10-12T12:00:00Z',...extra});
test('native ranking preserves large/tiny values exactly and excludes unavailable quantities and failed transactions',()=>{
 const data=selectNativeTransfers([tx('b','10000000000000000000.000000000000000002'),tx('a','10000000000000000000.000000000000000001'),tx('tiny','0.000000000000000001'),tx('missing',null),tx('failed','999',{status:'failed'})]);
 assert.deepEqual(data.rows.map(row=>row.id),['b','a','tiny']);assert.equal(data.missing,1);assert.equal(data.confirmed,4);assert.equal(data.total,'20000000000000000000.000000000000000004');
});
test('native filtering clearly separates returned eligible and matching rows without losing zero',()=>{
 const rows=[tx('big','100'),tx('zero','0')],selected=selectNativeTransfers(rows,{minimum:'1000'});assert.equal(selected.observed,2);assert.equal(selected.rows.length,0);assert.equal(selected.hiddenByFilters,2);assert.equal(selectNativeTransfers(rows).rows[1].quantity,'0');assert.equal(selected.largest.id,'big');
});
test('native query and wallet direction work locally with deterministic deduplication',()=>{
 const rows=[tx('a','1'),tx('b','2',{from:'0xBob',to:'0xAlice'}),tx('b','2',{from:'0xBob',to:'0xAlice'})];assert.equal(selectNativeTransfers(rows,{address:'0xAlice',direction:'incoming'}).rows[0].id,'b');assert.equal(selectNativeTransfers(rows,{address:'0xAlice',direction:'outgoing',query:'ALICE'}).rows[0].id,'a');assert.equal(selectNativeTransfers(rows).eligible,2);
});

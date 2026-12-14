import {escapeHtml as e,digest} from './domain.js?v=3.0.0';
import {sumQuantities,validTime,displayQuantity,safeExternal} from './live-client.js?v=3.0.0';
import {buildWatchFlows,flowDifference} from './watch-flows.js?v=3.0.0';
import {evidenceCSV} from './research-exports.js?v=3.0.0';

const address=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x);
const ZERO='0x'+'0'.repeat(40);
const amount=x=>typeof x==='string'&&x.length<=650&&/^\d+(?:\.\d+)?$/.test(x);
const subtotal=rows=>{const values=rows.map(r=>r.valueUSD).filter(amount);return {value:rows.length===0?'0':values.length?sumQuantities(values):null,covered:values.length,total:rows.length,partial:values.length!==rows.length};};
const percent=(a,b)=>b?((BigInt(a)*1000000n/BigInt(b)).toString().padStart(5,'0').replace(/(\d{4})$/,'.$1').replace(/\.?0+$/,'')||'0'):null;
export const WATCH_INVESTIGATION_LIMITS=[
 'Latest manually loaded indexed pages for the selected saved wallets; filters describe this sample only.',
 'Counterparties are reported external addresses, not identified people, exchanges or verified whale owners.',
 'Internal group movements, zero-address endpoints and unknown endpoints are reported separately from external-counterparty counts.',
 'Counterparty concentration is a share of observed event counts, not holdings or market concentration. Different ERC-20 contracts are never added as token quantities.',
 'USD subtotals use available indicative quotes at query time. Missing quotes stay missing; amounts do not estimate executable sale proceeds.',
 'Observed incoming minus outgoing excludes internal transfers; it is not a wallet balance change, trade direction or full net flow.',
 'SHA-256 binds exported content without authenticating the provider.'
];
export function buildWatchInvestigation(rows,{chain,mode}={}){
 if(!Array.isArray(rows)||rows.length>500||!['native','erc20'].includes(mode))throw Error('WATCH_INVESTIGATION_INVALID');
 // Validated, deduplicated watchlist rows are the only input. Reject duplicate
 // identities here too so standalone callers cannot silently double counts.
 const identities=new Set(),groups=new Map();let internal=0,zero=0,unknown=0;
 for(const row of rows){
  const id=row.identity??(row.id+(mode==='erc20'?':'+row.eventIndex:''));
  if(!/^0x[0-9a-f]{64}(?::\d{1,12})?$/i.test(id)||identities.has(id)||!['incoming','outgoing','internal'].includes(row.groupDirection)||row.status!==(mode==='erc20'?'indexed':'confirmed'))throw Error('WATCH_INVESTIGATION_INVALID');
  identities.add(id);
  if(row.groupDirection==='internal'){internal++;continue;}
  const endpoint=row.groupDirection==='incoming'?row.from:row.to;
  if(!address(endpoint)){unknown++;continue;}const counterparty=endpoint.toLowerCase();if(counterparty===ZERO){zero++;continue;}
  if(!groups.has(counterparty))groups.set(counterparty,[]);groups.get(counterparty).push(row);
 }
 const external=rows.length-internal-zero-unknown;
 const counterparties=[...groups].map(([counterparty,events])=>{
  const incoming=events.filter(r=>r.groupDirection==='incoming'),outgoing=events.filter(r=>r.groupDirection==='outgoing'),flow=buildWatchFlows(events,{chain,mode}),usd=subtotal(events),inUSD=subtotal(incoming),outUSD=subtotal(outgoing),times=events.map(r=>r.at).filter(validTime).sort((a,b)=>Date.parse(a)-Date.parse(b));
  return {address:counterparty,count:events.length,incoming:incoming.length,outgoing:outgoing.length,shareOfExternalEvents:percent(events.length,external),usd,incomingUSD:inUSD,outgoingUSD:outUSD,differenceUSD:inUSD.partial||outUSD.partial?null:flowDifference(inUSD.value,outUSD.value),tokens:flow.tokens,firstAt:times[0]??null,lastAt:times.at(-1)??null,identities:events.map(r=>r.identity??r.id+(mode==='erc20'?':'+r.eventIndex:''))};
 }).sort((a,b)=>b.count-a.count||a.address.localeCompare(b.address));
 return {chain,mode,observed:rows.length,external,internal,zero,unknown,counterparties,topShare:counterparties[0]?.shareOfExternalEvents??null,flow:buildWatchFlows(rows,{chain,mode})};
}
export async function buildWatchSelection({rows,coverage,filters,chain,mode,generatedAt=new Date().toISOString()}){
 if(!validTime(generatedAt))throw Error('WATCH_INVESTIGATION_TIME_INVALID');
 const report={application:'MarketTrace',kind:'wallet-watchlist-selection',schemaVersion:1,appVersion:'3.0.0',generatedAt,chain,mode,filters:structuredClone(filters),coverage:structuredClone(coverage),rows:structuredClone(rows),analysis:buildWatchInvestigation(rows,{chain,mode}),limitations:[...WATCH_INVESTIGATION_LIMITS]};
 return {...report,bindingHash:await digest(report)};
}
export function watchSelectionCSV(report){return evidenceCSV(['chain','mode','transaction','event_index','contract','symbol','quantity','indicative_usd','group_direction','from','to','event_time','quote_collected_at','source_url'],report.rows.map(r=>[report.chain,report.mode,r.id,r.eventIndex,r.contract,r.symbol,r.quantity,r.valueUSD,r.groupDirection,r.from,r.to,r.at,r.pricing?.collectedAt,safeExternal(r.url)]));}
export function renderWatchInvestigation(v,{L,link,date,focus='all'}){
 const unit=v.mode==='native'?(v.chain==='polygon'?'POL':'ETH'):'USD';
 return `<section class="watch-investigation" data-watch-investigation><div class="section-title"><div><span class="eyebrow">${e(L('Investigar os movimentos','Investigate movements'))}</span><h3>${e(L('Contrapartes e detalhe por token','Counterparties and token detail'))}</h3></div><div class="hero-actions"><button class="button secondary" data-watch-selection-export="json">${e(L('Seleção JSON','Selection JSON'))}</button><button class="button secondary" data-watch-selection-export="csv">${e(L('Seleção CSV','Selection CSV'))}</button></div></div><div class="stats"><article><span class="label">${e(L('Contrapartes externas','External counterparties'))}</span><strong>${v.counterparties.length}</strong><small>${v.external} ${e(L('eventos observados','observed events'))}</small></article><article><span class="label">${e(L('Maior participação nos eventos externos','Largest share of external events'))}</span><strong>${e(v.topShare===null?'—':v.topShare+'%')}</strong><small>${e(L('Por contagem de eventos, nesta seleção','By event count in this selection'))}</small></article><article><span class="label">${e(L('Internos / endereço zero / desconhecidos','Internal / zero address / unknown'))}</span><strong>${v.internal} / ${v.zero} / ${v.unknown}</strong></article></div>${focus!=='all'?`<p><code>${e(focus)}</code> <button class="text-button" data-watch-counterparty="all">${e(L('Remover filtro de contraparte','Clear counterparty filter'))}</button></p>`:''}<div class="table-scroll"><table class="counterparty-table"><thead><tr>${[L('Endereço externo','External address'),L('Eventos: entrada / saída','Events: incoming / outgoing'),L('USD indicativo','Indicative USD'),L('Primeiro / último registo UTC','First / last UTC record'),L('Investigar','Investigate')].map(s=>`<th>${e(s)}</th>`).join('')}</tr></thead><tbody>${v.counterparties.slice(0,20).map(p=>`<tr><td><code>${e(p.address)}</code><small>${e(p.shareOfExternalEvents)}% · ${p.count} ${e(L('eventos','events'))}</small></td><td>${p.incoming} / ${p.outgoing}</td><td>${e(displayQuantity(p.usd.value,'USD'))}<small>${p.usd.covered} / ${p.usd.total} ${e(L('com cotação','with quote'))}</small></td><td>${e(p.firstAt?date(p.firstAt):'—')}<small>${e(p.lastAt?date(p.lastAt):'—')}</small></td><td><button class="button secondary" data-watch-counterparty="${e(p.address)}">${e(L('Filtrar movimentos','Filter movements'))}</button>${link('wallet-research/'+encodeURIComponent(v.chain+':'+p.address),e(L('Consultar endereço','Research address')),'research-link')}<details><summary>${e(L('Tokens e quantidades','Tokens and quantities'))}</summary>${p.tokens.map(t=>`<p><strong>${e(t.symbol)}</strong><code>${e(t.contract??'native')}</code><small>+ ${e(displayQuantity(t.incoming.quantity,t.symbol))} / − ${e(displayQuantity(t.outgoing.quantity,t.symbol))}</small>${v.mode==='erc20'?`<button data-watch-focus-contract="${e(t.contract)}">${e(L('Filtrar contrato','Filter contract'))}</button>`:''}</p>`).join('')}</details></td></tr>`).join('')}</tbody></table></div>${!v.counterparties.length?`<p>${e(L('Sem contraparte externa identificável nesta seleção.','No identifiable external counterparty in this selection.'))}</p>`:''}<p class="micro">${e(L('Até 20 endereços, ordenados por contagem; o JSON inclui todos. Os endereços não identificam pessoas ou bolsas. As percentagens descrevem apenas os eventos externos carregados. Quantidades de contratos diferentes não são somadas.','Up to 20 addresses ranked by count; JSON includes all. Addresses do not identify people or exchanges. Percentages describe loaded external events only. Quantities from different contracts are not added.'))} ${e(L('USD é indicativo e pode estar parcial. O CSV protege fórmulas; usa JSON para preservar e verificar todas as casas decimais.','USD is indicative and may be partial. CSV guards formulas; use JSON to preserve and verify all decimal places.'))}</p></section>`;
}

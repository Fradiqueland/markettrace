import {escapeHtml as e} from './domain.js?v=3.0.0';
import {validTime} from './live-client.js?v=3.0.0';
import {flowDifference} from './watch-flows.js?v=3.0.0';

export const OVERVIEW_PERIODS=['1h','24h','7d','utc'];
export const OVERVIEW_DIRECTIONS=['all','gainers','losers','unchanged','unknown'];
const decimal=value=>typeof value==='string'&&value.length<=650&&/^-?\d+(?:\.\d+)?$/.test(value)?value:null;
const amount=value=>decimal(value)!==null&&!value.startsWith('-')?value:null;
const compare=(a,b)=>{const difference=flowDifference(a,b);return difference.startsWith('-')?-1:/^0(?:\.0+)?$/.test(difference)?0:1;};
export const overviewSign=value=>decimal(value)===null?null:compare(value,'0');
const sortNullable=(a,b,ascending=false)=>a===null?(b===null?0:1):b===null?-1:compare(a,b)*(ascending?1:-1);
export function selectOverview(data,{query='',period='24h',direction='all',sort='default',size='20',page=1}={}){
 if(!OVERVIEW_PERIODS.includes(period)||!OVERVIEW_DIRECTIONS.includes(direction)||!['default','volume','cap','gainers','losers'].includes(sort)||!['20','50','100'].includes(String(size)))throw Error('OVERVIEW_FILTER_INVALID');
 if(!['CoinGecko','Kraken'].includes(data.provider)||!Array.isArray(data.rows)||!data.rows.length||data.rows.length>250||new Set(data.rows.map(row=>row?.id)).size!==data.rows.length||data.rows.some(row=>!row||typeof row.id!=='string'||typeof row.name!=='string'||typeof row.symbol!=='string'||row.price!==null&&amount(row.price)===null))throw Error('INVALID_OVERVIEW');
 const cg=data.provider==='CoinGecko',selectedPeriod=cg?(period==='utc'?'24h':period):'utc',selectedSort=!cg&&sort==='cap'?'default':sort,key=selectedPeriod==='utc'?'changeUTC':selectedPeriod==='7d'?'change7d':selectedPeriod==='1h'?'change1h':'change24h',search=String(query).trim().toLowerCase();
 const searched=data.rows.map((row,index)=>({...row,listRank:index+1})).filter(row=>[row.name,row.symbol,row.id].some(value=>value.toLowerCase().includes(search)));
 const rows=searched.filter(row=>{const value=decimal(row[key]);return direction==='all'||direction==='unknown'?direction==='all'||value===null:value!==null&&(direction==='gainers'?compare(value,'0')>0:direction==='losers'?compare(value,'0')<0:compare(value,'0')===0);});
 if(selectedSort!=='default'){const field=selectedSort==='volume'?'volumeUSD24h':selectedSort==='cap'?'cap':key;rows.sort((a,b)=>sortNullable(field===key?decimal(a[field]):amount(a[field]),field===key?decimal(b[field]):amount(b[field]),selectedSort==='losers')||a.listRank-b.listRank);}
 const known=rows.filter(row=>decimal(row[key])!==null),gainers=known.filter(row=>compare(row[key],'0')>0).length,losers=known.filter(row=>compare(row[key],'0')<0).length,volumes=rows.map(row=>amount(row.volumeUSD24h)).filter(value=>value!==null),pages=Math.max(1,Math.ceil(rows.length/Number(size))),current=Math.min(pages,Math.max(1,Number.isSafeInteger(Number(page))?Number(page):1));
 const sourceTimes=rows.map(row=>row.sourceAt).filter(validTime).sort((a,b)=>Date.parse(a)-Date.parse(b));
 return {rows,visible:rows.slice((current-1)*Number(size),current*Number(size)),heatmap:known.slice(0,40),period:selectedPeriod,sort:selectedSort,key,page:current,pages,total:data.rows.length,searched:searched.length,known:known.length,gainers,losers,unchanged:known.length-gainers-losers,unknown:rows.length-known.length,volume:!rows.length?'0':volumes.length?volumes.reduce((sum,value)=>flowDifference(sum,'-'+value),'0'):null,missingVolume:rows.length-volumes.length,sourceTimes:sourceTimes.length,earliest:sourceTimes[0]??null,latest:sourceTimes.at(-1)??null};
}

export function overviewSourceAge(data,reference){
 const time=value=>validTime(value)&&validTime(reference)&&Date.parse(value)<=Date.parse(reference)?new Date(value).toISOString():null;
 const collected=time(data?.collectedAt),source=time(data?.sourceAt);
 return {collected,source,collectionAgeSeconds:collected===null?null:Math.floor((Date.parse(reference)-Date.parse(collected))/1000),sourceAgeSeconds:source===null?null:Math.floor((Date.parse(reference)-Date.parse(source))/1000)};
}
export function renderOverviewCoverage(data,view,{L,date,reference=data.clientCheckedAt??data.collectedAt}={}){
 const sourceTimes=view.sourceTimes;
 const ageText=seconds=>seconds===null?L('Indisponível','Unavailable'):Math.floor(seconds/3600)+' h '+Math.floor(seconds%3600/60)+' min';
 const sources=[[L('Tabela de mercados','Market table'),data],[L('Métricas globais','Global metrics'),data.global],[L('Índice Bitcoin','Bitcoin index'),data.fear]];
 return `<section class="panel overview-coverage"><div class="section-title"><h2>${e(L('Cobertura e horas das fontes','Coverage and source times'))}</h2><span class="status">${e(L('Observação carregada','Loaded observation'))}</span></div><p class="micro">${e(L('Referência: última consulta desta observação ao servidor','Reference: last server check for this observation'))}: ${e(date(reference))}. ${e(L('Idades medidas nessa referência; não são garantias de dados em tempo real.','Ages measured at that reference; they do not establish realtime data.'))}</p><div class="overview-source-cards">${sources.map(([label,value])=>{const age=overviewSourceAge(value,reference);return `<article><strong>${e(label)}</strong><small>${e(value?.provider??L('Indisponível','Unavailable'))}</small>${value?.error?`<code>${e(value.error)}</code>`:''}<p>${e(L('Recolha','Collection'))}: ${e(age.collected?date(age.collected):L('Indisponível','Unavailable'))}</p><p>${e(L('Idade da recolha','Collection age'))}: ${e(ageText(age.collectionAgeSeconds))}</p><p>${e(L('Hora da fonte','Source time'))}: ${e(age.source?date(age.source):L('Não fornecida ou inválida','Not supplied or invalid'))}</p>${age.source!==null?`<p>${e(L('Idade da fonte','Source age'))}: ${e(ageText(age.sourceAgeSeconds))}</p>`:''}</article>`;}).join('')}</div><p class="micro">${sourceTimes} / ${view.rows.length} ${e(L('ativos filtrados com hora da fonte fornecida','filtered assets with a supplied source time'))}${view.earliest?` · ${e(L('Intervalo','Range'))}: ${e(date(view.earliest))} → ${e(date(view.latest))}`:''}. ${e(L('Recolhas independentes, não sincronizadas. A tabela, o resumo e o heatmap usam os mesmos filtros; métricas globais, índice Bitcoin e amplitude de 90 dias têm âmbitos próprios.','Independent, unsynchronized collections. Table, summary and heatmap share the filters; global metrics, Bitcoin index and 90-day breadth have their own scope.'))}</p></section>`;
}

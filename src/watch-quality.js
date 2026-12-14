import {escapeHtml as e} from './domain.js?v=3.0.0';
import {displayQuantity} from './live-client.js?v=3.0.0';
import {flowDifference} from './watch-flows.js?v=3.0.0';

export const ZERO_FILTERS=['all','exclude','from','to'];
export const LIQUIDITY_FILTERS=['0','1000','10000','100000'];
export const ZERO_ADDRESS='0x'+'0'.repeat(40);
const zero=value=>typeof value==='string'&&value.toLowerCase()===ZERO_ADDRESS;
const amount=value=>typeof value==='string'&&value.length<=650&&/^\d+(?:\.\d+)?$/.test(value);
const comparePrice=(a,b)=>{const difference=flowDifference(a,b);return difference==='0'?0:difference.startsWith('-')?-1:1;};

export function watchRowQuality(row){
 const pricing=row?.pricing,quote=pricing?.quote,liquidity=amount(quote?.liquidityUSD)?quote.liquidityUSD:null;
 return {fromZero:zero(row?.from),toZero:zero(row?.to),liquidityUSD:liquidity,quoteState:!pricing?'not-queried':!quote?'unavailable':'available',lowLiquidity:liquidity!==null&&comparePrice(liquidity,'1000')<0,valueExceedsLiquidity:liquidity!==null&&comparePrice(liquidity,'0')>0&&amount(row?.valueUSD)&&comparePrice(row.valueUSD,liquidity)>0};
}

export function filterWatchQuality(rows,mode,{minimumLiquidity='0',zeroAddress='all'}={}){
 if(!['native','erc20'].includes(mode)||!LIQUIDITY_FILTERS.includes(minimumLiquidity)||!ZERO_FILTERS.includes(zeroAddress))throw Error('WATCH_QUALITY_FILTER_INVALID');
 let hiddenZero=0,hiddenLiquidity=0;
 const matched=rows.filter(row=>{
  const q=watchRowQuality(row);
  if(zeroAddress==='exclude'&&(q.fromZero||q.toZero)||zeroAddress==='from'&&!q.fromZero||zeroAddress==='to'&&!q.toZero){hiddenZero++;return false;}
  if(mode==='erc20'&&minimumLiquidity!=='0'&&(q.liquidityUSD===null||comparePrice(q.liquidityUSD,minimumLiquidity)<0)){hiddenLiquidity++;return false;}
  return true;
 });
 return {rows:matched,baseline:rows.length,hiddenZero,hiddenLiquidity};
}

export function watchQualityCounts(rows){
 const out={rows:rows.length,fromZero:0,toZero:0,lowLiquidity:0,unknownLiquidity:0,notQueried:0,unavailable:0,valueExceedsLiquidity:0};
 for(const row of rows){const q=watchRowQuality(row);out.fromZero+=Number(q.fromZero);out.toZero+=Number(q.toZero);out.lowLiquidity+=Number(q.lowLiquidity);out.unknownLiquidity+=Number(q.liquidityUSD===null);out.notQueried+=Number(q.quoteState==='not-queried');out.unavailable+=Number(q.quoteState==='unavailable');out.valueExceedsLiquidity+=Number(q.valueExceedsLiquidity);}
 return out;
}

export function zeroAddressBadges(row,L){
 const q=watchRowQuality(row);
 return (q.fromZero?`<small class="watch-quality-tag" data-zero-endpoint="from">${e(L('Origem: endereço zero','From zero address'))}</small>`:'')+(q.toZero?`<small class="watch-quality-tag" data-zero-endpoint="to">${e(L('Destino: endereço zero','To zero address'))}</small>`:'');
}

export function liquidityEvidence(row,{L}){
 const q=watchRowQuality(row);
 if(q.liquidityUSD===null)return `<small>${e(L('Liquidez indisponível','Liquidity unavailable'))}</small>`;
 return `<small class="watch-liquidity">${e(L('Liquidez do par','Pair liquidity'))}: ${e(displayQuantity(q.liquidityUSD,'USD'))}</small>${q.lowLiquidity?`<small class="watch-quality-tag">${e(L('Liquidez inferior a 1 000 USD','Liquidity below 1,000 USD'))}</small>`:''}${q.valueExceedsLiquidity?`<small class="watch-quality-tag" data-value-exceeds-liquidity>${e(L('Valor indicativo superior à liquidez reportada do par','Indicative value exceeds reported pair liquidity'))}</small>`:''}`;
}

export function renderWatchQuality(allRows,selected,mode,{L,minimumLiquidity='0',zeroAddress='all'}={}){
 const loaded=watchQualityCounts(allRows),visible=watchQualityCounts(selected.rows),quality=selected.quality;
 const card=(label,a,b)=>`<article><span class="label">${e(label)}</span><strong>${a} / ${b}</strong><small>${e(L('apresentadas / carregadas','shown / loaded'))}</small></article>`;
 const labels={all:L('Todos os endereços','All endpoints'),exclude:L('Excluir origem/destino zero','Exclude zero-address endpoints'),from:L('Apenas origem zero','Only from zero address'),to:L('Apenas destino zero','Only to zero address')};
 const cards=card(L('Origem: endereço zero','From zero address'),visible.fromZero,loaded.fromZero)+card(L('Destino: endereço zero','To zero address'),visible.toZero,loaded.toZero)+(mode==='erc20'?card(L('Liquidez inferior a 1 000 USD','Liquidity below 1,000 USD'),visible.lowLiquidity,loaded.lowLiquidity)+card(L('Liquidez indisponível','Liquidity unavailable'),visible.unknownLiquidity,loaded.unknownLiquidity):'');
 const liquidityFilter=mode==='erc20'?` · ${e(L('Liquidez mínima do par','Minimum pair liquidity'))}: ${e(minimumLiquidity==='0'?L('Todas, incluindo indisponível','All, including unavailable'):minimumLiquidity+' USD')}`:'';
 const hidden=quality?`${quality.hiddenZero} ${e(L('linhas retiradas pelo filtro de endereço zero','rows removed by the zero-address filter'))} · ${quality.hiddenLiquidity} ${e(L('linhas retiradas pelo filtro de liquidez','rows removed by the liquidity filter'))}.`:'';
 const quoteNote=mode==='erc20'?`<p class="micro">${visible.notQueried} / ${loaded.notQueried} ${e(L('linhas com cotação por consultar: apresentadas / carregadas','rows with quotes not queried: shown / loaded'))} · ${visible.unavailable} / ${loaded.unavailable} ${e(L('linhas com cotação consultada mas indisponível: apresentadas / carregadas','rows with queried but unavailable quotes: shown / loaded'))}.</p><p class="micro">${visible.valueExceedsLiquidity} / ${loaded.valueExceedsLiquidity} ${e(L('linhas com valor indicativo superior à liquidez reportada do par: apresentadas / carregadas. Preço e liquidez reportados não estimam o montante realizável numa venda.','rows with indicative value above reported pair liquidity: shown / loaded. Reported price and liquidity do not estimate executable sale proceeds.'))}</p>`:'';
 return `<section class="watch-quality" data-quality-visible="${selected.rows.length}">
 <h3>${e(L('Cobertura e qualidade dos movimentos','Transfer coverage and quality'))}</h3>
 <div class="stats watch-quality-stats">${cards}</div>
 <p class="micro">${e(L('Filtro de endereço zero','Zero-address filter'))}: ${e(labels[zeroAddress])}${liquidityFilter}. ${hidden}</p>
 ${quoteNote}
 <p class="micro">${e(L('O endereço zero é identificado pelo endereço reportado. Esta etiqueta não comprova compra, venda, fraude ou autenticidade do token. Uma liquidez mínima positiva exige cotação e liquidez disponíveis; não consulta fontes nem apaga a observação.','The zero address is identified from the reported endpoint. This label does not establish a buy, sell, fraud or token authenticity. A positive minimum liquidity requires an available quote and liquidity; it does not query providers or remove the observation.'))}</p></section>`;
}

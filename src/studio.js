import {word} from './studio-i18n.js?v=3.0.0&build=2';
import {escapeHtml as e} from './domain.js?v=3.0.0';
import {createLiveClient} from './live-client.js?v=3.0.0';
import {indicators,portfolio,movements,breadth,poolRisk,num} from './signals.js?v=3.0.0';
export const studioPages=['pulse','charts','radar','fund','monitor','economy'];
const symbols={bitcoin:'BTC',ethereum:'ETH',solana:'SOL',dogecoin:'DOGE',cardano:'ADA',xrp:'XRP'};
const list=Object.entries(symbols),evm=['ethereum','base','arbitrum','polygon'];
const addressRE=/^0x[a-f0-9]{40}$/i;
const amount=(x,d=5)=>num(x)===null?'—':Number(x).toLocaleString('en-US',{maximumFractionDigits:Math.abs(x)<.01?10:d});
const pct=x=>num(x)===null?'—':amount(x,2)+'%';
const money=x=>num(x)===null?'—':'$'+amount(x,2);
const link=(url,txt)=>{try{const u=new URL(url);if(u.protocol==='https:')return '<a target="_blank" rel="noopener noreferrer" href="'+e(u.href)+'">'+e(txt)+' ↗</a>';}catch{}return e(txt);};
const options=(xs,v)=>xs.map(i=>{const [key,label]=Array.isArray(i)?i:[i,i];return '<option value="'+e(key)+'" '+(String(key)===String(v)?'selected':'')+'>'+e(label)+'</option>';}).join('');
const table=(cols,rows)=>'<div class="st-scroll"><table><thead><tr>'+cols.map(c=>'<th>'+e(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+(c??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const metrics=items=>'<div class="st-metrics">'+items.map(([a,b])=>'<article><small>'+e(a)+'</small><strong dir="ltr">'+e(b)+'</strong></article>').join('')+'</div>';
const key='markettrace:studio:3';
export function createStudio({state,storage,refresh,href,toast,api=createLiveClient()}){
 let page='',epoch=0,busy=false,timer,notify=false,problem='',last={},auto={},priorMode='',lastSeen=null;
 let pref={lots:[],labels:[],history:[],hide:[],threshold:100000,chain:'ethereum',asset:'bitcoin',minutes:60,venue:'kraken',kind:'chains',address:'',contract:''};
 try{
  const v=JSON.parse(storage?.getItem(key)||'{}');
  for(const name of ['lots','labels','history','hide'])if(Array.isArray(v[name]))pref[name]=v[name].filter(x=>name==='hide'?typeof x==='string':x&&typeof x==='object').slice(0,200);
  if(Number.isFinite(v.threshold)&&v.threshold>=0)pref.threshold=v.threshold;
  if(evm.includes(v.chain))pref.chain=v.chain;
  if(addressRE.test(v.address))pref.address=v.address;
 }catch{}
 const save=()=>{try{storage.setItem(key,JSON.stringify(pref));}catch{toast('LOCAL_STORAGE_UNAVAILABLE');}};
 const t=k=>word(state.lang,k);
 const select=(k,xs,v)=>`<select data-st-select="${k}" aria-label="${e(t(k==='asset'?'Asset':k==='kind'?'origin':k))}">${options(xs,v)}</select>`;
 const btn=(k,label=t(k),x='')=>`<button type="button" class="button secondary" data-st="${k}" ${x}>${e(label)}</button>`;
 const box=(title,body)=>`<section class="panel"><h2>${e(title)}</h2>${body}</section>`;
 const source=d=>d?`<p class="micro">${link(d.sourceUrl,d.provider)} · <bdi>${e(d.collectedAt)}</bdi></p>`:'';
 const lab=(kind,args={})=>api.get('lab',{kind,...args});
 const dataPage=()=>state.mode==='real'&&/^https?:$/.test(location.protocol);
 const disabled=()=>busy||!dataPage()?'disabled':'';
 function setPage(next){
  if(page!==next||priorMode!==state.mode){
   clearTimeout(timer);epoch++;busy=false;problem='';page=next;priorMode=state.mode;if(studioPages.includes(page))schedule();
   if(!dataPage()){last={};lastSeen=null;api.clear();notify=false;auto={};}
  }
 }
 function schedule(){
  clearTimeout(timer);
  if(auto[page]&&dataPage()&&!busy)timer=setTimeout(()=>{if(document.visibilityState==='visible'&&!document.querySelector('.studio form :focus'))collect(true);else schedule();},auto[page]*60000);
 }
 function alerts(rows){
  if(!notify||!rows.length||globalThis.Notification?.permission!=='granted')return;
  try{new Notification('MarketTrace · '+t(page),{body:rows.slice(0,3).join(' · '),tag:'markettrace-'+page});}catch{toast(t('alerts')+' —');}
 }
 async function collect(scheduled=false,action='load'){
  if(busy||!dataPage())return;
  const token=++epoch,here=page,active=()=>token===epoch&&here===page&&dataPage();
  busy=true;problem='';clearTimeout(timer);api.clear();refresh();
  const {asset,minutes,venue,kind,chain,threshold,address,contract}=pref;
  const info={};
  try{
   if(here==='pulse'){
    info.market=await api.get('overview');
    if(!active())return;
    if(!pref.hide.includes('news')){
     try{info.news=await api.get('news',{topic:'crypto'});}catch(err){
      if(!active())return;
      try{info.news=await api.get('community_news',{topic:'crypto'});info.fallback=err.code;}catch(ex){info.newsError=ex.code;}
     }
    }
    const market=marketSummary(info.market);
    if(active()&&scheduled&&last.pulse?.market?.collectedAt!==info.market.collectedAt)alerts(market.unusual.map(r=>r.symbol+' '+pct(r.change)));
   }else if(here==='charts'){
    info.candles=await lab(venue,{asset,minutes});info.stats=indicators(info.candles.rows,Number(minutes));
   }else if(here==='economy'){
    info.kind=kind;info.data=await lab(kind,{asset});
   }else if(here==='radar'){
    if(action==='load')info.pools=await lab('pools');
    else{
     info.pools=last.radar?.pools;info.contract=contract;
     const results=await Promise.allSettled(['security','verified'].map(k=>lab(k,{contract})));
     for(const [i,k] of ['security','verified'].entries()){
      const r=results[i];if(r.status==='fulfilled')info[k]=r.value;else info[k+'Error']=r.reason.code;
     }
    }
   }else if(here==='fund'){
    info.market=await api.get('markets');info.balances=[];
    for(const lot of pref.lots.filter(l=>l.address)){
     if(!active())return;
     try{const b=await api.get('wallet',{chain:lot.chain,address:lot.address});info.balances.push(b);}catch(err){info.balances.push({address:lot.address,chain:lot.chain,error:err.code});}
    }
   }else if(here==='monitor'){
    info.events=await api.get('monitor_transfers',{chain,address});if(!active())return;
    const ids=[...new Set(info.events.rows.map(x=>x.contract))].slice(0,30);
    info.quotes=ids.length?await api.get('token_quotes',{chain,contracts:ids.join(',')}):null;
    if(!active())return;
    const quotes=new Map((info.quotes?.quotes||[]).map(x=>[x.contract,x.quote]));
    const names=new Map(pref.labels.filter(l=>l.chain===chain).map(l=>[l.address,l]));
    for(const r of info.events.rows)for(const side of ['from','to']){
     const name=r[side+'Label'],addr=r[side]?.toLowerCase();
     if(name&&addr&&!names.has(addr))names.set(addr,{name:name+' · Blockscout',exchange:r[side+'Exchange']===true});
    }
    info.rows=movements(info.events.rows,quotes,names,threshold);
    if(last.monitor?.events?.provider!==info.events.provider)lastSeen=null;
    const fresh=info.rows.filter(x=>lastSeen&&!lastSeen.has(x.key));
    if(scheduled)alerts(fresh.map(x=>x.symbol+' '+money(x.usd)));
    lastSeen=new Set([...(lastSeen||[]),...info.events.rows.map(x=>x.id+':'+x.eventIndex)].slice(-1000));
    const history=info.rows.map(x=>({...x,chain,atQuote:info.quotes?.collectedAt}));
    pref.history=[...new Map([...pref.history,...history].map(x=>[x.chain+':'+x.key,x])).values()].slice(-200);save();
   }
   if(active())last[here]=info;
  }catch(err){if(active()){problem=err.code||err.message;delete last[here];}}
  finally{if(active()){busy=false;refresh();schedule();}}
 }
 function marketSummary(m){return breadth(m.rows.map(r=>({...r,change24h:m.provider==='Kraken'?r.changeUTC:r.change24h})));}
 function pulse(d){
  const sections=['heat','outliers','news'];
  let html='<div class="st-tools">'+sections.map(k=>`<label><input type="checkbox" data-st-toggle="${k}" ${pref.hide.includes(k)?'':'checked'}> ${t(k)}</label>`).join('')+`<a href="${e(href('assistant'))}">${t('Assistant')} ↗</a></div>`;
  if(!d.market)return html;
  const {valid,mid,up,unusual}=marketSummary(d.market),period=d.market.provider==='Kraken'?'00:00 UTC →':'24 h';
  html+=box(t('summary')+' · '+period,metrics([[t('rising'),up+' / '+valid.length],[t('median'),pct(mid)],[t('outliers'),unusual.length],['BTC',money(d.market.rows.find(x=>x.id==='bitcoin')?.price)]])+source(d.market));
  for(const [k,rows] of [['heat',valid.slice(0,80)],['outliers',unusual]]){
   if(pref.hide.includes(k))continue;
   html+=box(t(k),'<div class="st-map">'+rows.map(r=>`<a class="${r.change>=0?'gain':'loss'}" href="${e(href(r.id.startsWith('kraken-')?'overview':'asset/'+r.id))}"><b>${e(r.symbol)}</b><bdi>${pct(r.change)}</bdi></a>`).join('')+'</div>'+(k==='outliers'?'<small>|Δ − '+t('median')+'| ≥ max(5 pp, 4.4478 × MAD) · n ≥ 5</small>':''));
  }
  if(!pref.hide.includes('news')){
   const news=d.news?.rows??[],terms=['Bitcoin','Ethereum','Solana','DeFi','ETF'];
   const counts=terms.map(k=>[k,news.filter(r=>new RegExp('\\b'+k+'\\b','i').test(r.title)).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
   html+=box(t('news'),metrics(counts)+e(d.newsError||d.fallback||'')+news.slice(0,6).map(n=>'<p>'+link(n.url,n.title)+'</p>').join('')+source(d.news));
  }
  return html;
 }
 function charts(d){
  let html='<div class="st-tools">'+select('asset',list,pref.asset)+select('venue',[['kraken','Kraken · USD'],['binance','Binance · USDT']],pref.venue)+select('minutes',[[15,'15 min'],[60,'1 h'],[240,'4 h'],[1440,'1 d']],pref.minutes)+'</div>';
  if(!d.stats)return html;
  const {series,ema,rsi,macd,signal,support,resistance,volumeRatio,trend,upper,lower}=d.stats;
  const end=d.candles.rows.at(-1),start=Math.max(19,series.length-100),plot=series.slice(start);
  const values=plot.flatMap(x=>[x.lower,x.upper,x.close,x.ema]),min=Math.min(...values),max=Math.max(...values);
  const x=i=>8+884*i/(plot.length-1),y=v=>240-220*(v-min)/(max-min||1);
  const paths=['lower','upper','ema','close'].map((k,j)=>`<polyline fill="none" stroke="${['#9483ef','#9483ef','#ec9b2b','#06b4ba'][j]}" stroke-width="${j===3?3:1.6}" points="${plot.map((r,i)=>x(i)+','+y(r[k])).join(' ')}"/>`).join('');
  return html+box(e(d.candles.pair)+' · '+amount(end[4]),`<div class="st-legend"><b>● ${t('Price')}</b><b>● EMA 20</b><b>● Bollinger (20, 2σ)</b></div><svg class="st-chart" dir="ltr" viewBox="0 0 900 260" role="img" aria-label="${t('charts')}">${paths}${plot.map((p,i)=>`<rect x="${x(i)-4}" width="${884/(plot.length-1)}" height="255" fill="transparent" data-point="${i+start}"/>`).join('')}</svg>
   <input dir="ltr" aria-label="UTC" type="range" min="${start}" max="${series.length-1}" value="${series.length-1}" data-cursor><output dir="ltr" id="st-readout">${readout(d,series.length-1)}</output>
   ${metrics([[t('trend')+' · EMA 20',trend>0?'↑':trend<0?'↓':'→'],['EMA 20',amount(ema)],['RSI 14',amount(rsi,2)],['MACD 12/26',amount(macd)],['Signal 9',amount(signal)],[t('support')+' · 20',amount(support)],[t('resistance')+' · 20',amount(resistance)],['Bollinger ↓ ↑',amount(lower)+' / '+amount(upper)],[t('Volume')+' / Ø 20',amount(volumeRatio,2)+'×']])}${source(d.candles)}`);
 }
 function readout(d,i){const [stamp,o,h,l,c,v]=d.candles.rows[i];return new Date(stamp*1000).toISOString().slice(0,16).replace('T',' ')+' UTC · O '+amount(o)+' · H '+amount(h)+' · L '+amount(l)+' · C '+amount(c)+' · V '+amount(v)+' · RSI '+amount(d.stats.series[i].rsi,2);}
 function radar(d){
  let html=`<form class="st-tools" data-st-form="check"><label>Ethereum · ERC-20<input name="contract" required pattern="0x[a-fA-F0-9]{40}" placeholder="0x…" value="${e(pref.contract)}"></label><button class="button primary" ${disabled()}>${t('check')}</button></form><p>${t('risk')}</p>`;
  if(d.contract){
   html+='<code>'+e(d.contract)+'</code>';
   const result=d.security?.rows.map(([k,v,n])=>[e(k)+(n!=null?' · '+n:''),v===null?'—':['buy_tax','sell_tax','holders'].includes(k)?pct(v*100):amount(v)])||[];
   html+=box('GoPlus · 1 = ✓ / 0 = ✕',d.security?table(['ERC-20','1 / 0 · % · #'],result)+source(d.security):e(d.securityError));
   html+=box('Etherscan',d.verified?table(['Contract','Source code','Compiler','Proxy'],d.verified.rows.map(r=>r.map(x=>e(x??'—'))))+source(d.verified):e(d.verifiedError));
  }
  if(d.pools)html+=box(t('pools'),table(['Pool',t('Liquidity'),t('Volume')+' 1 h','24 h',t('ratio')+' ×','1 h / TVL','UTC','ERC-20'],d.pools.rows.map(row=>{
   const [name,liq,h,v,at,token]=row,{ratio,churn}=poolRisk(row);
   return [e(name),money(liq),money(h),money(v),(ratio>=3?'⚑ ':'')+amount(ratio,2),(churn>=1?'⚑ ':'')+amount(churn,2),e(at??'—'),btn('contract',token.slice(0,8)+'…'+token.slice(-4),'data-contract="'+e(token)+'" '+disabled())];
  }))+source(d.pools));
  return html;
 }
 const chainOptions=['bitcoin','ethereum','solana','arbitrum','base'];
 const input=(key,label,attrs='')=>`<label>${e(label)}<input name="${key}" ${attrs}></label>`;
 const number=(k,title,required='',val='')=>input(k,title,`type="number" step="any" min="0" max="1e18" ${required} value="${e(val)}"`);
 function fund(d){
  const prices=new Map((d.market?.rows||[]).map(r=>[r.symbol,r.price]));
  const lots=pref.lots.map(l=>{
   if(!l.address)return l;
   const b=d.balances?.find(x=>x.chain===l.chain&&(l.chain==='solana'||l.chain==='bitcoin'?x.address===l.address:x.address.toLowerCase()===l.address.toLowerCase()));
   return {...l,qty:b?.balance??null,asset:b?.symbol??l.asset,error:b?.error};
  });
  const a=portfolio(lots,prices);
  const formula=metrics([[t('partial'),money(a.total)],[t('Asset'),a.coverage+' / '+a.rows.length],['P/L · USD',a.rows.some(r=>r.pnl!==null)?money(a.rows.reduce((s,r)=>s+(r.pnl??0),0)):'—']]);
  const rows=a.rows.map((r,i)=>[e(r.asset)+(r.address?'<br><small>'+e(r.chain)+' · '+e(r.address.slice(0,9))+'…'+e(r.address.slice(-4))+'</small>':''),e(r.error??amount(r.qty)),money(r.price),money(r.value),pct(r.weight),money(r.pnl),amount(r.vsBTC,2),btn('drop','×','aria-label="'+e(t('Remove'))+'" data-index="'+i+'"')]);
  const lotForm=`<form class="st-tools" data-st-form="lot"><select aria-label="${t('Asset')}" name="asset">${options(Object.values(symbols),'BTC')}</select>${number('qty',t('units'),'required')}${number('cost',t('cost')+' USD')}${number('btc','BTC · '+t('cost'))}<button class="button primary">${t('add')}</button></form>`;
  const watchForm=`<form class="st-tools" data-st-form="wallet"><select aria-label="${t('Chain')}" name="chain">${options(chainOptions,'ethereum')}</select>${input('address',t('public'),'required maxlength="90" autocomplete="off"')}${number('cost',t('cost')+' USD')}<button class="button secondary">${t('save')}</button></form>`;
  const sim=`<form class="st-tools" data-st-form="sim">${number('amount',t('Amount')+' USD','required',1000)}${number('cost',t('cost'),'required',100)}${number('target',t('target'),'required',120)}<button class="button secondary">=</button></form><output id="st-sim" dir="ltr"></output>`;
  return formula+box(t('fund'),table([t('Asset'),t('units'),t('Price'),'USD','%','P/L','Δ BTC · pp',''],rows)+source(d.market)+(d.balances??[]).map(b=>b.provider?source(b):'').join('')+lotForm)+box(t('native')+' · 3 '+t('public'),watchForm)+box(t('simulate'),sim);
 }
 function monitor(d){
  const opts=`<form data-st-form="rule" class="st-tools"><select name="chain" aria-label="${t('Chain')}">${options(evm,pref.chain)}</select>${input('address',t('public')+' · 0x…','pattern="0x[a-fA-F0-9]{40}" value="'+e(pref.address)+'"')}${number('threshold',t('min'),'required',pref.threshold)}<button class="button primary">${t('save')}</button></form>`;
  const tags=`<form class="st-tools" data-st-form="tag">${input('address',t('public'),'pattern="0x[a-fA-F0-9]{40}" required')}${input('name',t('label'),'maxlength="45" required')}<label><input type="checkbox" name="exchange"> ${t('exchange')}</label><button class="button secondary">${t('save')}</button></form>`+pref.labels.map((x,i)=>btn('untag',x.chain+' · '+x.name+' ×','data-index="'+i+'"')).join(' ');
  const display=rows=>table(['UTC',t('Asset'),t('units'),'≈ USD',t('origin'),'→',t('exchange')],rows.map(r=>[link(r.url,r.at||r.id.slice(0,12)),e(r.symbol),amount(r.quantity),money(r.usd),e(r.fromName||r.from||'—'),e(r.toName||r.to||'—'),e(t(r.flow))]));
  const counts=d.rows?metrics([[t('monitor'),d.rows.length+' / '+d.events.rows.length],['DEX · USD',d.quotes?.quotes.filter(x=>x.quote).length??0],...[ 'inflow','outflow'].map(k=>[t(k),money(d.rows.filter(x=>x.flow===k).reduce((s,x)=>s+x.usd,0))])]):'';
  const history=pref.history.filter(r=>r.chain===pref.chain&&(!pref.address||[r.from?.toLowerCase(),r.to?.toLowerCase()].includes(pref.address))&&r.usd>=pref.threshold).slice().reverse();
  return opts+(d.events?.fallback?'<p role="alert">'+t('usdc')+' · '+e(d.events.fallback)+'</p>':'')+'<p class="micro">'+t('partial')+' · 50 ERC-20 / 30 '+t('Asset')+' · USD ≈ DEX · '+t('notice')+'</p>'+counts+(d.rows?display(d.rows)+source(d.events)+source(d.quotes):'')+box(t('label')+' · '+e(pref.chain),tags)+box('UTC · '+e(pref.chain)+' · '+history.length+' / 200',display(history)+btn('clear',t('Remove')));
 }
 function economy(d){
  let html='<div class="st-tools">'+select('kind',[['chains','DefiLlama · TVL'],['stable','DefiLlama · Stablecoins'],['perps','Hyperliquid · Perpetuals'],['ticker','CoinPaprika · USD'],['macro','FRED · FEDFUNDS']],pref.kind)+(pref.kind==='ticker'?select('asset',list,pref.asset):'')+'</div>';
  if(!d.data)return html;
  const cols={chains:[t('Chain'),'TVL · USD'],stable:[t('Asset'),'USD · '+t('units'),t('Price')+' USD'],perps:[t('Asset'),'Mark USD','Funding %','OI · '+t('units'),t('Volume')+' 24 h USD'],ticker:[t('Asset'),'USD',t('Volume')+' 24 h USD','24 h %','UTC'],macro:['FEDFUNDS','%']};
  return html+box(d.data.provider,table(cols[d.kind],d.data.rows.map(r=>r.map((v,i)=>d.kind==='perps'&&i===2?pct(v===null?null:v*100):typeof v==='number'?amount(v):e(v??'—'))))+source(d.data));
 }
 function render(){
  const d=last[page]||{};
  const automatic=['pulse','monitor','charts','economy'].includes(page);
  const bar=`<div class="st-tools st-bar">${btn('load',busy?t('busy'):t('load'),disabled())}${automatic?`<label>${t('auto')}${select('auto',[[0,t('off')],[5,'5 min'],[15,'15 min'],[30,'30 min']],auto[page]||0)}</label>`:''}${['pulse','monitor'].includes(page)?btn('alerts',t('alerts')+(notify?' ✓':''),disabled()):''}${last[page]?btn('report')+btn('print'):''}</div>`;
  const body={pulse,charts,radar,fund,monitor,economy}[page](d);
  return `<div class="studio"><div class="page-heading"><div class="eyebrow">MARKETTRACE / WEB 3.0</div><h1>${e(t(page))}</h1></div>${bar}<p class="micro" role="status">${!dataPage()?t('live'):automatic?t('visible'):''}</p>${problem?'<p role="alert">'+e(problem)+'</p>':''}${body}${!last[page]&&!problem&&!busy?'<p class="micro">'+t('none')+'</p>':''}</div>`;
 }
 function invalidate(){
  epoch++;busy=false;problem='';delete last[page];lastSeen=null;save();refresh();schedule();
 }
 function submit(form){
  const k=form.dataset.stForm;if(!k)return false;
  const f=Object.fromEntries(new FormData(form)),addr=f.address?.trim()||'';
  if(k==='sim'){
   const value=f.amount/f.cost*f.target;
   document.querySelector('#st-sim').textContent=f.cost>0&&Number.isFinite(value)?money(value)+' · P/L '+money(value-f.amount)+' · '+pct((f.target/f.cost-1)*100):'—';return true;
  }
  if(k==='lot'){
   if(!(f.qty>0)||pref.lots.length>=50){toast('0 < '+t('units')+' · max 50');return true;}
   pref.lots.push({asset:f.asset,qty:f.qty,cost:f.cost,btc:f.btc});save();refresh();return true;
  }
  if(k==='wallet'){
   const valid=f.chain==='bitcoin'?/^(bc1[ac-hj-np-z02-9]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/.test(addr):f.chain==='solana'?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr):addressRE.test(addr);
   const id=evm.includes(f.chain)?addr.toLowerCase():addr;
   if(!valid||pref.lots.some(x=>x.address===id&&x.chain===f.chain)||pref.lots.filter(x=>x.address).length>=3){toast(t('public')+' · max 3');return true;}
   pref.lots.push({address:id,chain:f.chain,asset:({bitcoin:'BTC',solana:'SOL'})[f.chain]||'ETH',cost:f.cost});
  }
  if(k==='check'){pref.contract=f.contract.toLowerCase();collect(false,'check');return true;}
  if(k==='rule'){pref.chain=f.chain;pref.address=addr.toLowerCase();pref.threshold=Number(f.threshold);}
  if(k==='tag'){
   pref.labels=pref.labels.filter(x=>x.chain!==pref.chain||x.address!==addr.toLowerCase());
   pref.labels.push({chain:pref.chain,address:addr.toLowerCase(),name:f.name,exchange:!!f.exchange});
  }
  invalidate();return true;
 }
 function click(b){
  const k=b.dataset.st;if(!k)return false;
  if(k==='load')collect();
  if(k==='contract'){pref.contract=b.dataset.contract;collect(false,'check');}
  if(k==='alerts'){
   if(notify){notify=false;refresh();}
   else if(!globalThis.Notification)toast(t('alerts')+' —');
   else Notification.requestPermission().then(v=>{notify=v==='granted';if(!notify)toast(t('alerts')+' —');refresh();});
  }
  if(k==='drop'||k==='untag'){pref[k==='drop'?'lots':'labels'].splice(+b.dataset.index,1);invalidate();}
  if(k==='clear'&&confirm(t('Remove')+' · '+pref.history.length+'?')){pref.history=[];save();refresh();}
  if(k==='print')window.print();
  if(k==='report'){
   const a=document.createElement('a'),raw=JSON.stringify({version:'3.0.0',panel:page,exportedAt:new Date().toISOString(),data:last[page],positions:page==='fund'?pref.lots:undefined},null,2);
   a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.download='MarketTrace-'+page+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  return true;
 }
 function change(el){
  const k=el.dataset.stSelect,hide=el.dataset.stToggle;
  if(hide){pref.hide=el.checked?pref.hide.filter(x=>x!==hide):[...pref.hide,hide];save();refresh();return true;}
  if(!k)return false;
  if(k==='auto'){auto[page]=Number(el.value);schedule();if(auto[page]&&!last[page])collect();return true;}
  pref[k]=el.value;invalidate();return true;
 }
 function cursor(el){
  const i=el.dataset.point??(el.hasAttribute?.('data-cursor')?el.value:null);
  if(i==null||!last.charts)return;
  document.querySelector('#st-readout').textContent=readout(last.charts,Number(i));
  document.querySelector('[data-cursor]').value=i;
 }
 return {setPage,render,click,change,submit,cursor,collect,schedule,time:()=>Object.values(last[page]||{}).map(v=>v?.collectedAt).filter(Boolean).sort().at(-1)};
}

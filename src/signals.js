// Input: closed candles [unix seconds, open, high, low, close, base volume].
export function ema(values,n){
 let sum=0,last=null;
 return values.map((v,i)=>{
  if(i<n-1){sum+=v;return null;}
  last=last===null?(sum+v)/n:last+(v-last)*2/(n+1);
  return last;
 });
}
export function indicators(rows,minutes){
 if(!Array.isArray(rows)||rows.length<35||rows.some((r,i)=>!Array.isArray(r)||r.length!==6||r.some(x=>!Number.isFinite(x))||r[4]<=0||r[5]<0||r[2]<Math.max(r[1],r[4])||r[3]>Math.min(r[1],r[4])||i&&r[0]-rows[i-1][0]!==minutes*60))throw Error('INCOMPLETE_CANDLES');
 const prices=rows.map(r=>r[4]),fast=ema(prices,12),slow=ema(prices,26),avg=ema(prices,20);
 const macd=slow.slice(25).map((x,i)=>fast[i+25]-x),signal=ema(macd,9);
 let up=0,down=0;
 const series=prices.map((c,i)=>{
  const change=i?c-prices[i-1]:0;
  up=(i>14?up*13/14:up)+Math.max(change,0)/14;
  down=(i>14?down*13/14:down)+Math.max(-change,0)/14;
  const rsi=i<14?null:down===0?(up===0?50:100):100-100/(1+up/down);
  const win=prices.slice(Math.max(0,i-19),i+1),mid=win.reduce((a,b)=>a+b)/win.length;
  const sigma=Math.sqrt(win.reduce((a,b)=>a+(b-mid)**2,0)/win.length);
  return {close:c,ema:avg[i],rsi,macd:macd[i-25]??null,signal:signal[i-25]??null,upper:i<19?null:mid+2*sigma,lower:i<19?null:mid-2*sigma};
 });
 const recent=rows.slice(-21,-1),volume=recent.reduce((s,r)=>s+r[5],0)/20;
 const last=series.at(-1);
 return {series,...last,support:Math.min(...recent.map(r=>r[3])),resistance:Math.max(...recent.map(r=>r[2])),volumeRatio:volume>0?rows.at(-1)[5]/volume:null,trend:Math.sign(last.close-last.ema)};
}
export const num=x=>x!==null&&x!==''&&x!==undefined&&Number.isFinite(Number(x))?Number(x):null;
export function portfolio(lots,prices){
 const rows=lots.map(x=>{
  const price=num(prices.get(x.asset)),entry=num(x.cost),qty=num(x.qty),btc=num(prices.get('BTC')),ref=num(x.btc);
  const value=price!==null&&qty>0?qty*price:null;
  const basis=entry!==null&&qty>0?entry*qty:null;
  return {...x,price,value,pnl:value!==null&&basis!==null?value-basis:null,vsBTC:ref>0&&btc>0&&entry>0&&price!==null?100*(price/entry-btc/ref):null};
 });
 const priced=rows.filter(x=>x.value!==null),total=priced.reduce((s,x)=>s+x.value,0);
 return {rows:rows.map(x=>({...x,weight:total>0&&x.value!==null?100*x.value/total:null})),total:priced.length?total:null,coverage:priced.length};
}
export function poolRisk(row){
 const [,liquidity,hour,day,at]=row;
 const age=(Date.now()-Date.parse(at))/36e5;
 const baseline=day!==null&&hour!==null&&day>hour&&age>=24?(day-hour)/23:null;
 return {ratio:baseline?hour/baseline:null,churn:liquidity>0&&hour!==null?hour/liquidity:null};
}
export function movements(events,quotes,labels,threshold){
 const seen=new Set(),rows=[];
 for(const x of events){
  const key=[x.id,x.eventIndex].join(':');
  if(x.eventIndex==null||seen.has(key))continue;
  seen.add(key);
  const amount=num(x.quantity),price=num(quotes.get(x.contract)?.priceUSD);
  if(amount===null||price===null||price<=0||!Number.isFinite(amount*price)||amount*price<threshold)continue;
  const from=labels.get(x.from?.toLowerCase()),to=labels.get(x.to?.toLowerCase());
  rows.push({...x,key,usd:amount*price,fromName:from?.name,toName:to?.name,flow:from?.exchange&&to?.exchange?'internal':from?.exchange?'outflow':to?.exchange?'inflow':'unknown'});
 }
 return rows.sort((a,b)=>b.usd-a.usd);
}
export function breadth(rows){
 const valid=rows.filter(r=>num(r.change24h)!==null).map(r=>({...r,change:Number(r.change24h)})).sort((a,b)=>b.change-a.change);
 const median=arr=>{const s=[...arr].sort((a,b)=>a-b);return (s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2;};
 const mid=valid.length?median(valid.map(r=>r.change)):null;
 const mad=valid.length?median(valid.map(r=>Math.abs(r.change-mid))):null;
 return {valid,mid,up:valid.filter(r=>r.change>0).length,unusual:valid.filter(r=>valid.length>=5&&Math.abs(r.change-mid)>=Math.max(5,4.4478*mad))};
}

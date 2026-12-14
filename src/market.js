import {metric,freshness,compatible,WINDOWS} from './domain.js?v=3.0.0';
// Rank only available, current observations with an identical quantitative contract.
export function marketMovers(assets,{period='24h',chain='all',direction='all',sort='absolute'}={}) {
 const key=period==='7d'?'change7d':'change24h',window=WINDOWS[period==='7d'?'7d':'24h'];
 const scope=assets.filter(a=>chain==='all'||a.chain===chain);
 const eligible=scope.filter(a=>{const o=metric(a,key);return o&&freshness(o)==='fresh'&&o.unit==='%'&&o.currency===null&&o.nature==='synthetic'&&o.method==='endpoint-return-v1'&&o.methodVersion==='1.0.0'&&o.window.start===window.start&&o.window.end===window.end&&o.window.meaning===window.meaning;});
 const anchor=metric(eligible[0],key);
 const covered=eligible.filter(a=>compatible([anchor,metric(a,key)]).ok);
 const items=covered.filter(a=>direction==='all'||(direction==='gainers'?Number(metric(a,key).value)>0:direction==='losers'?Number(metric(a,key).value)<0:Number(metric(a,key).value)===0));
 items.sort((a,b)=>{const x=Number(metric(a,key).value),y=Number(metric(b,key).value);return (sort==='gainers'?y-x:sort==='losers'?x-y:Math.abs(y)-Math.abs(x))||a.id.localeCompare(b.id);});
 return {items,key,universe:scope.length,covered:covered.length,excludedIds:scope.filter(a=>!covered.includes(a)).map(a=>a.id),gainers:covered.filter(a=>Number(metric(a,key).value)>0).length,losers:covered.filter(a=>Number(metric(a,key).value)<0).length,unchanged:covered.filter(a=>Number(metric(a,key).value)===0).length};
}

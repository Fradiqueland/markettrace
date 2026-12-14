// Internal visual verification, using the installed Chromium. No public deployment.
import {writeFile,mkdir} from 'node:fs/promises';import {spawnSync} from 'node:child_process';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const root=resolve(import.meta.dirname,'..'),out=resolve(root,'qa');await mkdir(out,{recursive:true});
const browser=process.env.MARKETTRACE_BROWSER_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
for(const [name,width,height,routes] of [
 ['mobile-paths',1560,1040,['discover','compare?assets=bitcoin,ethereum,solana,usdc','asset/dune-pol','report/market-brief']],
 ['desktop-detail',1440,1200,['asset/usdc']],
 ['desktop-sources',1440,1100,['sources']],
 ['new-mobile',1560,1200,['movers','memes','favorites','asset/moon-eth']],
 ['new-desktop',1440,1200,['movers']],
 ['research-mobile-a',1560,1300,['robinhood','whales','wallet-research','wallet-transactions']],
 ['research-mobile-b',1560,1300,['feed','assistant','mcp','settings']],
 ['research-desktop-wallet',1440,1300,['wallet-research']],
 ['research-desktop-stocks',1440,1100,['stocks']]
]){
 const cell=routes.length===4?390:1440;
 const html=`<!doctype html><html><head><meta charset="UTF-8"><style>html,body{margin:0;overflow:hidden;background:#f6f7f3}iframe{position:absolute;top:0;border:0;width:${cell}px;height:${height}px}</style></head><body>${routes.map((path,i)=>`<iframe style="left:${i*cell}px" src="./index.html#/${path}"></iframe>`).join('')}</body></html>`;
 const path=resolve(root,'qa-visual-'+name+'.html');await writeFile(path,html);
 const result=spawnSync(browser,['--headless=new','--no-sandbox','--disable-gpu','--allow-file-access-from-files','--no-first-run','--disable-background-networking',`--user-data-dir=${resolve(out,'visual-profile')}`,`--window-size=${width},${height}`,'--force-device-scale-factor=1','--virtual-time-budget=5000',`--screenshot=${resolve(out,name+'.png')}`,pathToFileURL(path).href],{encoding:'utf8',timeout:30000,maxBuffer:200000});
 console.log(name+': exit '+result.status);if(result.status!==0)throw Error(result.error?.message||result.stderr);
}

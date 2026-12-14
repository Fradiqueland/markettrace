import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const root=resolve(import.meta.dirname,'..'),out=resolve(root,'qa');await mkdir(out,{recursive:true});
const browser=process.env.MARKETTRACE_BROWSER_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
await writeFile(resolve(out,'overview-init.js'),`import '../scripts/live-browser-fixtures.js';const theme=new URL(location.href).searchParams.get('theme')??'light';localStorage.setItem('markettrace:preferences:v1',JSON.stringify({theme,language:'en'}));history.replaceState(null,'','#/overview?mode=real&lang=en');`);
const html=(await readFile(resolve(root,'index.html'),'utf8')).replace(/<script type="module" src=".\/src\/app.js[^"]*"><\/script>/,`<script type="module">import './qa/overview-init.js';import './qa/live-app.js';</script>`);
await writeFile(resolve(root,'qa-overview-visual.html'),html);
for(const [name,width,height,theme] of [['overview-dark',1440,2200,'dark'],['overview-light',1440,2200,'light'],['overview-mobile-dark',390,1400,'dark'],['overview-mobile-light',390,1400,'light']]){
 const path=resolve(root,'qa-'+name+'.html');
 await writeFile(path,`<!doctype html><html><head><meta charset="UTF-8"><style>html,body{margin:0;overflow:hidden}iframe{border:0;width:${width}px;height:${height}px}</style></head><body><iframe src="./qa-overview-visual.html?theme=${theme}"></iframe></body></html>`);
 const result=spawnSync(browser,['--headless=new','--no-sandbox','--disable-gpu','--allow-file-access-from-files','--no-first-run','--disable-background-networking',`--user-data-dir=${resolve(out,'profile-'+name)}`,`--window-size=${width},${height}`,'--force-device-scale-factor=1','--virtual-time-budget=15000',`--screenshot=${resolve(out,name+'.png')}`,pathToFileURL(path).href],{encoding:'utf8',timeout:30000,maxBuffer:100000});
 if(result.status!==0)throw Error(result.error?.message||result.stderr);console.log(name+' captured');
}

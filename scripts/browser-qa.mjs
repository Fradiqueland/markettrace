import {readFile,writeFile,mkdir} from 'node:fs/promises';import {resolve} from 'node:path';import {spawnSync} from 'node:child_process';import {pathToFileURL} from 'node:url';
const root=resolve(import.meta.dirname,'..');const out=resolve(root,'qa');await mkdir(out,{recursive:true});
const live=process.argv.includes('--live');const prefix=live?'live-':'';
if(live){const code=(await readFile(resolve(root,'src/app.js'),'utf8')).replace("const canUseLive=/^https?:$/.test(location.protocol??'');",'const canUseLive=true;').replaceAll("from './","from '../src/").replace('createLivePages({state,','createLivePages({browserAI:globalThis.markettraceTestAI,state,');await writeFile(resolve(out,'live-app.js'),code);}
const edge=process.env.MARKETTRACE_BROWSER_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const html=live?(await readFile(resolve(root,'index.html'),'utf8')).replace(/<script type="module" src=".\/src\/app.js[^"]*"><\/script>/,'<script type="module" src="./scripts/live-browser-qa.js"></script>'):(await readFile(resolve(root,'index.html'),'utf8')).replace('</body>','<script type="module" src="./scripts/browser-qa.js"></script></body>');
await writeFile(resolve(root,'qa-'+prefix+'browser.html'),html.replace('<head>',`<head><script>addEventListener('error',e=>parent.postMessage({markettraceProgress:'ERROR '+e.message},'*'));addEventListener('unhandledrejection',e=>parent.postMessage({markettraceProgress:'REJECTION '+String(e.reason)},'*'));localStorage.removeItem("markettrace:preferences:v1");localStorage.removeItem("markettrace:favorites:v1");</script>`));
let failures=0;
for(const [name,width,height] of [['desktop',1440,1100],['mobile',390,844]]){
 // Headless Chrome enforces a minimum native window width. An exact-size iframe
 // gives the application a real 390-CSS-pixel viewport without scaling/cropping it.
 const wrapper=`<!doctype html><html><head><meta charset="UTF-8"><style>html,body{margin:0;overflow:hidden}iframe{border:0;position:absolute;left:0;top:0;width:${width}px;height:${height}px}</style></head><body><iframe src="./qa-${prefix}browser.html"></iframe><script>addEventListener('message',event=>{if(event.data.markettraceProgress){let p=document.querySelector('#qa-progress');if(!p){p=document.createElement('pre');p.id='qa-progress';document.body.append(p);}p.textContent=event.data.markettraceProgress;}if(event.data.markettraceQA){const p=document.createElement('pre');p.id='qa-results';p.hidden=true;p.textContent=JSON.stringify(event.data.markettraceQA);document.body.append(p);}})</script></body></html>`;
 await writeFile(resolve(root,'qa-'+prefix+name+'.html'),wrapper);
 if(live)continue;
 const args=['--headless=new','--no-sandbox','--disable-gpu','--allow-file-access-from-files','--no-first-run','--disable-extensions','--disable-background-networking',`--user-data-dir=${resolve(out,'profile-'+prefix+name)}`,`--window-size=${width},${height}`,'--force-device-scale-factor=1','--virtual-time-budget=45000','--timeout=20000','--dump-dom',pathToFileURL(resolve(root,'qa-'+prefix+name+'.html')).href];
 const result=spawnSync(edge,args,{encoding:'utf8',timeout:40000,maxBuffer:3000000});
 await writeFile(resolve(out,prefix+name+'-dom.html'),result.stdout??'');
 const match=result.stdout?.match(/<pre id="qa-results"[^>]*>([\s\S]*?)<\/pre>/);
 if(!match){console.error(name+': browser harness did not complete',result.error?.message||result.stderr?.slice(-300));failures++;continue;}
 const parsed=JSON.parse(match[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>'));await writeFile(resolve(out,prefix+name+'-results.json'),JSON.stringify(parsed,null,2));
 console.log(name+': '+parsed.passed+' passed / '+parsed.failed+' failed · '+parsed.viewport.width+' px');
 if(parsed.viewport.width!==width){console.error('Unexpected viewport');failures++;}
 if(parsed.failed){console.error(parsed.tests.filter(t=>!t.pass));failures+=parsed.failed;}
 const shot=spawnSync(edge,args.filter(a=>a!=='--dump-dom').concat(`--screenshot=${resolve(out,prefix+name+'.png')}`),{encoding:'utf8',timeout:40000,maxBuffer:100000});
 if(shot.error){console.error('Screenshot failed:',shot.error.message);failures++;}
}
if(live)await import('./live-chrome-qa.mjs');else process.exitCode=failures?1:0;

import {spawnSync} from 'node:child_process';import {resolve} from 'node:path';import {writeFile} from 'node:fs/promises';
const root=resolve(import.meta.dirname,'..');const browser=process.env.MARKETTRACE_BROWSER_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const result=spawnSync(browser,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking',`--user-data-dir=${resolve(root,'qa','http-profile')}`,'--virtual-time-budget=5000','--timeout=15000','--dump-dom','http://127.0.0.1:4173'],{encoding:'utf8',timeout:25000,maxBuffer:2000000});
await writeFile(resolve(root,'qa','http-dom.html'),result.stdout??'');
if(result.status!==0||!result.stdout?.includes('O mercado, com mais contexto.')){console.error('HTTP preview not verified: browser exit',result.status);process.exitCode=1;}else console.log('HTTP preview verified: http://127.0.0.1:4173 · application rendered in Chromium.');

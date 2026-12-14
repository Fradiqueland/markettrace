// Real HTTP browser cache: warm 1.3.1, reproduce 1.3.2, then apply the fixed build.
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
const root=resolve(import.meta.dirname,'..'),out=resolve(root,'qa');
const browser=process.env.MARKETTRACE_BROWSER_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const fileMode=process.argv.includes('--file');
let phase='1.3.1';const requests=[];const results=[];
const harness=`
const errors=[];addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));addEventListener('error',e=>errors.push(e.message));
addEventListener('load',async()=>{
const pause=()=>new Promise(r=>setTimeout(r,100));await pause();const stage=new URLSearchParams(location.search).get('stage');
const result={stage,errors};
try{
const click=s=>{const el=document.querySelector(s);if(!el)throw Error('Missing '+s);el.click();};
if(stage==='warm'){result.ready=Boolean(document.querySelector('h1'));}
if(stage==='reproduce'){click('[data-lang="en"]');await pause();result.languageApplied=document.documentElement.lang==='en';click('[data-theme-toggle]');await pause();result.themeApplied=document.documentElement.dataset.theme==='dark';}
if(stage==='verify'){click('[data-lang="pt"]');await pause();result.portugueseApplied=document.documentElement.lang==='pt-PT';click('[data-lang="en"]');await pause();result.englishApplied=document.documentElement.lang==='en';click('[data-theme-toggle]');await pause();result.darkApplied=document.documentElement.dataset.theme==='dark'&&document.querySelector('[data-theme-toggle]').getAttribute('aria-checked')==='true';click('[data-theme-toggle]');await pause();result.lightApplied=document.documentElement.dataset.theme==='light';click('[data-theme-toggle]');await pause();}
if(stage==='reload'){result.languageRestored=document.documentElement.lang==='en';result.themeRestored=document.documentElement.dataset.theme==='dark';}
}catch(e){result.failure=e.message;}
const pre=document.createElement('pre');pre.id='upgrade-results';pre.hidden=true;pre.textContent=JSON.stringify(result);document.body.append(pre);
});`;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost'),pathname=url.pathname;
  const dir=phase==='1.6.3'?'dist':`qa/upgrade-v${phase}`;
  if(pathname==='/'){
   let html=await readFile(resolve(root,dir,'index.html'),'utf8');
   html=html.replace('<head>','<head><script>'+harness+'</script>');
   res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'});res.end(html);return;
  }
  if(!/^\/src\/[\w-]+\.(js|css)$/.test(pathname)){res.writeHead(404);res.end();return;}
  requests.push({phase,url:req.url});
  const body=await readFile(resolve(root,dir,pathname.slice(1)));
  res.writeHead(200,{'Content-Type':extname(pathname)==='.js'?'text/javascript;charset=utf-8':'text/css;charset=utf-8','Cache-Control':'public,max-age=86400'});res.end(body);
 }catch(e){res.writeHead(500);res.end(String(e));}
});
await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=`http://127.0.0.1:${server.address().port}`;
if(fileMode){
 await cp(resolve(out,'upgrade-v1.3.1'),resolve(out,'upgrade-mixed'),{recursive:true});
 for(const name of ['app.js','style.css'])await cp(resolve(out,'upgrade-v1.3.2/src',name),resolve(out,'upgrade-mixed/src',name));
}
const profile=resolve(out,'profile-upgrade-'+Date.now());
async function run(stage){
 const suffix='?stage='+stage+'#/overview?mode=demo'+(stage==='warm'||stage==='reproduce'?'&lang=pt':'');
 let url=origin+'/'+suffix;
 if(fileMode){
  const entry=resolve(root,phase==='1.6.3'?'dist/index.html':`qa/upgrade-v${phase}/index.html`);
  const folder=phase==='1.6.3'?'../dist':phase==='1.3.2'?'./upgrade-mixed':'./upgrade-v1.3.1';
  let html=(await readFile(entry,'utf8')).replaceAll('./src/',folder+'/src/');
  html=html.replace('<head>','<head><script>'+harness+'</script>');
  await writeFile(resolve(out,'upgrade-file.html'),html);url=pathToFileURL(resolve(out,'upgrade-file.html')).href+suffix;
 }
 const args=['--headless=new','--no-sandbox','--disable-gpu','--allow-file-access-from-files','--no-first-run','--disable-extensions','--disable-background-networking',`--user-data-dir=${profile}`,'--window-size=1440,1100','--virtual-time-budget=8000','--dump-dom',url];
 const result=await new Promise((resolve,reject)=>{const child=spawn(browser,args);let stdout='',stderr='';child.stdout.on('data',x=>stdout+=x);child.stderr.on('data',x=>stderr+=x);const timeout=setTimeout(()=>{child.kill();reject(Error('Browser timeout'));},30000);child.on('error',reject);child.on('close',code=>{clearTimeout(timeout);resolve({stdout,stderr,code});});});
 const match=result.stdout.match(/<pre id="upgrade-results"[^>]*>([\s\S]*?)<\/pre>/);if(!match)throw Error(stage+' harness incomplete: '+result.stderr.slice(-400));
 const parsed=JSON.parse(match[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>'));results.push(parsed);console.log(JSON.stringify(parsed));return parsed;
}
try{
 const warm=await run('warm');if(!warm.ready)throw Error('Legacy app not warmed');
 phase='1.3.2';const broken=await run('reproduce');
 const reproduced=!broken.languageApplied&&!broken.themeApplied&&broken.errors.some(e=>e.includes('syncAppearance'));
 phase='1.6.3';const fixed=await run('verify');const reload=await run('reload');
 const corrected=fixed.portugueseApplied&&fixed.englishApplied&&fixed.darkApplied&&fixed.lightApplied&&!fixed.errors.length&&!fixed.failure&&reload.languageRestored&&reload.themeRestored&&!reload.errors.length;
 const deps=requests.filter(x=>x.phase==='1.6.3'&&x.url.endsWith('.js?v=1.6.3'));
 const app=await readFile(resolve(root,'dist/src/app.js'),'utf8');
 const versionedGraph=app.includes('./research-pages.js?v=1.6.3')&&app.includes('./research-data.js?v=1.6.3');
 const bypassed=fileMode?null:deps.some(x=>x.url.includes('research-pages.js'))&&deps.some(x=>x.url.includes('research-data.js'));
 const report={scenario:fileMode?'Mixed module versions simulating stale cached dependencies; file protocol':'HTTP upgrade with cached 1.3.1 modules retained',reproduced,corrected,versionedGraph,bypassed,results,requests,passed:reproduced&&corrected&&versionedGraph&&(fileMode||bypassed)};
 await writeFile(resolve(out,'cache-upgrade-results.json'),JSON.stringify(report,null,2));
 if(!report.passed)throw Error('Upgrade regression failed');console.log('Module upgrade regression passed.');
}finally{await new Promise(r=>server.close(r));}

// Uses real browser time so large Blob exports and crypto tasks can complete.
// Provider responses come exclusively from the existing QA fixtures.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const root=resolve(import.meta.dirname,'..'),out=resolve(root,'qa');
await mkdir(out,{recursive:true});
const pause=ms=>new Promise(done=>setTimeout(done,ms));
const chrome=process.env.MARKETTRACE_BROWSER_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
let failures=0;
for(const [name,width,height] of [['desktop',1440,1100],['mobile',390,844]]){
 const profile=resolve(out,'profile-realtime-'+name+'-'+Date.now());
 const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--allow-file-access-from-files','--no-first-run','--disable-extensions','--disable-background-networking','--remote-debugging-port=0',`--user-data-dir=${profile}`,`--window-size=${width},${height}`,'about:blank'],{stdio:'ignore'});
 let socket;
 try{
  const deadline=Date.now()+15000;let port;
  while(Date.now()<deadline){try{port=Number((await readFile(resolve(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break;}catch{await pause(100);}}
  if(!port)throw Error('Chrome debugger unavailable');
  const url=pathToFileURL(resolve(root,'qa-live-'+name+'.html')).href;
  const target=await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`,{method:'PUT'})).json();
  socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise((done,reject)=>{socket.onopen=done;socket.onerror=reject;});
  let serial=0;const pending=new Map();socket.onmessage=message=>{const data=JSON.parse(message.data);if(pending.has(data.id)){const entry=pending.get(data.id);pending.delete(data.id);data.error?entry.reject(Error(data.error.message)):entry.resolve(data.result);}};
  const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
  const evaluation=expression=>call('Runtime.evaluate',{expression,returnByValue:true});
  await call('Page.enable');let result;
  const end=Date.now()+55000;
  while(Date.now()<end){const value=await evaluation("document.querySelector('#qa-results')?.textContent");if(value.result.value){result=JSON.parse(value.result.value);break;}await pause(100);}
  if(!result){const progress=await evaluation("document.querySelector('#qa-progress')?.textContent");throw Error('QA incomplete: '+progress.result.value);}
  await writeFile(resolve(out,'live-'+name+'-results.json'),JSON.stringify(result,null,2));
  console.log(name+': '+result.passed+' passed / '+result.failed+' failed; '+result.viewport.width+' px');
  if(result.failed){console.error(JSON.stringify(result.tests.filter(row=>!row.pass),null,2));failures+=result.failed;}
  if(result.viewport.width!==width)throw Error('Viewport mismatch');
  const screenshot=await call('Page.captureScreenshot',{format:'png'});await writeFile(resolve(out,'live-'+name+'.png'),Buffer.from(screenshot.data,'base64'));
 }catch(error){console.error(name+': '+error.message);failures++;}finally{socket?.close();child.kill();}
}
process.exitCode=failures?1:0;

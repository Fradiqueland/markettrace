import {spawn} from 'node:child_process';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer} from 'node:http';
const server=createServer((_request,response)=>{response.setHeader('Content-Type','text/html');response.end('<!doctype html><title>MarketTrace isolated GPU check</title>');});await new Promise(done=>server.listen(0,'127.0.0.1',done));
const profile=resolve(import.meta.dirname,'../qa/profile-ai-gpu-'+Date.now());await mkdir(profile,{recursive:true});
const child=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--no-sandbox','--no-first-run','--disable-extensions','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:'ignore'});
const pause=ms=>new Promise(done=>setTimeout(done,ms));let socket;
try{let port;for(let i=0;i<100;i++){try{port=Number((await readFile(resolve(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break;}catch{await pause(100);}}if(!port)throw Error('Debugger unavailable');
 const target=await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent('http://127.0.0.1:'+server.address().port)}`,{method:'PUT'})).json();socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise((done,reject)=>{socket.onopen=done;socket.onerror=reject;});let serial=0;const pending=new Map();socket.onmessage=message=>{const data=JSON.parse(message.data);if(pending.has(data.id)){pending.get(data.id)(data);pending.delete(data.id);}};
 const evaluate=expression=>new Promise(done=>{const id=++serial;pending.set(id,done);socket.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}}));});
 await pause(2000);const result=await evaluate("(async()=>({secure:isSecureContext,webgpu:Boolean(navigator.gpu),adapter:Boolean(await navigator.gpu?.requestAdapter())}))()");console.log(JSON.stringify(result.result?.result?.value??result));
}finally{socket?.close();child.kill();server.close();}

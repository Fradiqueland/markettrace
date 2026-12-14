import {readFile,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const base=resolve(import.meta.dirname),pause=ms=>new Promise(r=>setTimeout(r,ms));
const profile=resolve(base,'chrome-manual-'+Date.now());
const child=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new',...(process.env.MT_ISOLATED_PRINT==='1'?['--no-sandbox']:[]),'--disable-gpu','--no-first-run','--disable-background-networking','--allow-file-access-from-files','--remote-debugging-port=0',`--user-data-dir=${profile}`,'--window-size=900,1200','about:blank'],{stdio:'ignore',windowsHide:true});
let socket;
try{
 let port;const deadline=Date.now()+15000;while(Date.now()<deadline){try{port=Number((await readFile(resolve(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break;}catch{await pause(100);}}if(!port)throw Error('Chrome unavailable');
 const url=pathToFileURL(resolve(base,'manual.html')).href;
 const target=await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`,{method:'PUT'})).json();
 socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j;});
 let id=0;const pending=new Map();socket.onmessage=event=>{const d=JSON.parse(event.data);const p=pending.get(d.id);if(p){pending.delete(d.id);d.error?p.reject(Error(d.error.message)):p.resolve(d.result);}};
 const call=(method,params={})=>new Promise((r,j)=>{const next=++id;pending.set(next,{resolve:r,reject:j});socket.send(JSON.stringify({id:next,method,params}));});
 const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
 await call('Page.enable');await call('Emulation.setEmulatedMedia',{media:'print'});
 let ready=false;for(let n=0;n<200;n++){const error=await evaluate('window.manualError');if(error)throw Error(error);if(await evaluate('window.manualReady')){ready=true;break;}await pause(100);}if(!ready)throw Error('Pagination not ready');
 await evaluate('document.fonts.ready');await pause(250);
 // Remove any screen scrollbar from exact A4 page previews; the PDF uses print geometry.
 await evaluate("document.body.style.width='210mm';document.documentElement.style.width='210mm';");
 const proof=await evaluate('window.manualProof');
 await call('DOM.enable');await call('CSS.enable');const doc=await call('DOM.getDocument');
 proof.fonts={};for(const code of ['en','hi','ar','zh','bn','ru']){
  const result=await call('DOM.querySelector',{nodeId:doc.root.nodeId,selector:`article[data-code="${code}"] .guide-block p`});
  const actual=await call('CSS.getPlatformFontsForNode',{nodeId:result.nodeId});proof.fonts[code]=actual.fonts;
  if(!actual.fonts.some(f=>f.glyphCount>0))throw Error('No glyphs rendered: '+code);
 }
 const pdf=await call('Page.printToPDF',{printBackground:true,preferCSSPageSize:true,displayHeaderFooter:false,marginTop:0,marginBottom:0,marginLeft:0,marginRight:0,generateTaggedPDF:true,generateDocumentOutline:true});
 const targetPDF=resolve(base,'..','docs/MarketTrace-Tutorial.pdf');const bytes=Buffer.from(pdf.data,'base64');await writeFile(targetPDF,bytes);
 const count=[...bytes.toString('latin1').matchAll(/\/Type\s*\/Page\b/g)].length;if(count!==proof.pages)throw Error(`PDF page count ${count} != ${proof.pages}`);
 proof.pdfPages=count;proof.bytes=bytes.length;proof.pdf=targetPDF;
 for(const [name,selector] of [['cover','#cover'],['index','#contents'],['english','article[data-code="en"]'],['hindi','article[data-code="hi"]'],['arabic','article[data-code="ar"]'],['arabic-part-b','article[data-code="ar"][data-part="b"]'],['chinese','article[data-code="zh"]'],['bengali','article[data-code="bn"]']]){
  const clip=await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1};})()`);
  const shot=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});await writeFile(resolve(base,'preview-'+name+'.png'),Buffer.from(shot.data,'base64'));
 }
 await writeFile(resolve(base,'verification.json'),JSON.stringify(proof,null,2));console.log(JSON.stringify({pdf:targetPDF,pages:count,languages:proof.languages,sections:proof.sections,bytes:proof.bytes,ranges:proof.ranges,fonts:Object.fromEntries(Object.entries(proof.fonts).map(([k,v])=>[k,v.map(f=>f.familyName)]))}));
}finally{socket?.close();child.kill();}

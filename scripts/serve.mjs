import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const production=process.argv.includes('--production');
const root=resolve(import.meta.dirname,'..',production?'dist':'.');
const port=Number(process.env.PORT||4173);
const mime={'.webp':'image/webp','.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const relative=path==='/'?'index.html':path.slice(1);
  // Only the public entry and runtime modules are served, even in development.
  if(relative!=='index.html'&&!/^src\/(?:(?!provider\.js)[a-z-]+\.js|(?:style|future|studio)\.css|antonio-fradique\.webp)$/.test(relative)){res.writeHead(404);res.end('Not found');return;}
  const file=resolve(root,relative);if(!file.startsWith(root+sep))throw Error('PATH');
  const body=await readFile(file);const info=await stat(file);
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Content-Length':info.size,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-cache','Content-Security-Policy':"default-src 'self'; script-src 'self' https://cdn.jsdelivr.net 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});res.end(req.method==='HEAD'?undefined:body);
 }catch{res.writeHead(404);res.end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log(`MarketTrace ${production?'production':'development'}: http://127.0.0.1:${port}`));

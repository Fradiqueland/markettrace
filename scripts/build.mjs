import {mkdir,cp,readFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=resolve(import.meta.dirname,'..');
const {version}=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
const entry=await readFile(join(root,'index.html'),'utf8');
if(!entry.includes(`./src/app.js?v=${version}`)||!entry.includes(`./src/style.css?v=${version}`))throw Error('ENTRY_VERSION_MISMATCH');
for(const file of ['app.js','studio.js','signals.js','studio-i18n.js','creator.js','domain.js','fixtures.js','i18n.js','localization.js','locale-catalog.js','reports.js','market.js','watchlist.js','research-data.js','research-text.js','research-pages.js','live-client.js','live-pages.js','integrated-pages.js','workspace-tools.js','local-backup.js','price-alerts.js','whale-watchlist.js','watch-flows.js','watch-quality.js','meme-research.js','overview-research.js','breadth-comparison.js','report-selection.js','asset-history-analysis.js','history-comparison.js','research-exports.js','watch-investigation.js','news-research.js','research-desk.js','browser-ai.js','browser-ai-worker.js']){
 const code=await readFile(join(root,'src',file),'utf8');
 for(const [,specifier] of code.matchAll(/(?:from\s*|import\s*)['"](\.\/[\w-]+\.js[^'"]*)['"]/g))if(new URL(specifier,'https://build.invalid').searchParams.get('v')!==version)throw Error(`MODULE_VERSION_MISMATCH: ${file} -> ${specifier}`);
 const result=spawnSync(process.execPath,['--check',join(root,'src',file)],{encoding:'utf8'});
 if(result.status!==0)throw Error(result.stderr);
}
await mkdir(join(root,'dist','src'),{recursive:true});
await cp(join(root,'index.html'),join(root,'dist','index.html'));
for(const file of ['app.js','studio.js','signals.js','studio-i18n.js','creator.js','domain.js','fixtures.js','i18n.js','localization.js','locale-catalog.js','reports.js','market.js','watchlist.js','research-data.js','research-text.js','research-pages.js','live-client.js','live-pages.js','integrated-pages.js','workspace-tools.js','local-backup.js','price-alerts.js','whale-watchlist.js','watch-flows.js','watch-quality.js','meme-research.js','overview-research.js','breadth-comparison.js','report-selection.js','asset-history-analysis.js','history-comparison.js','research-exports.js','watch-investigation.js','news-research.js','research-desk.js','browser-ai.js','browser-ai-worker.js','style.css','future.css','studio.css','antonio-fradique.webp'])await cp(join(root,'src',file),join(root,'dist','src',file));
await mkdir(join(root,'dist','api'),{recursive:true});
for(const file of ['index.php','lab.php','engine.php','integrations.php','mcp.php','config.example.php','.htaccess'])await cp(join(root,'api',file),join(root,'dist','api',file));
const files=await readdir(join(root,'dist','src'));
if(files.includes('provider.js'))throw Error('SERVER_ADAPTER_IN_BUNDLE');
for(const file of files){const text=await readFile(join(root,'dist','src',file),'utf8');if(/markettraceTestAI|aiTest\.response/.test(text))throw Error('QA_AI_CONTROLLER_IN_BUNDLE');if(/x-cg-demo-api-key|COINGECKO_DEMO_API_KEY|sk-[A-Za-z0-9]{16}/.test(text))throw Error('SECRET_PATTERN_IN_BUNDLE');}
console.log('Production build passed: dist/ · Web edition · PHP 8.1+ required for live data · optional browser model downloads · server adapter excluded.');

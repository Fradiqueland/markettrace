import test from 'node:test';
import assert from 'node:assert/strict';
import {languages,languageCodes,normalizeLanguage,languageInfo,phrase} from '../src/localization.js?v=3.0.0';
import {catalog} from '../src/locale-catalog.js?v=3.0.0';
import {translate,formatDate,formatValue} from '../src/i18n.js?v=3.0.0';
import '../src/research-text.js?v=3.0.0';
import {createPreferences,defaultPreferences,feedSearch} from '../src/research-data.js?v=3.0.0';
import {createCompleteBackup} from '../src/local-backup.js?v=3.0.0';
import {createResearchStore,validateResearchBackup,mergeResearchBackup,walletIdentity} from '../src/workspace-tools.js?v=3.0.0';
import {evidenceHTML} from '../src/research-exports.js?v=3.0.0';

test('ten requested languages, English default, Arabic direction and explicit fallback',()=>{
 assert.deepEqual(languageCodes,['en','pt','es','fr','hi','ar','zh','bn','ru','id']);
 assert.equal(defaultPreferences.lang,'en');
 for(const input of [null,undefined,'de','<script>','EN','en-US'])assert.equal(normalizeLanguage(input),'en');
 assert.equal(languageInfo('ar').dir,'rtl');
 assert(languages.filter(x=>x.code!=='ar').every(x=>x.dir==='ltr'));
 assert.equal(phrase('fr','Untranslated technical method'),'Untranslated technical method');
 assert.equal(phrase('pt','Market','Mercado'),'Mercado');
 assert.equal(phrase('en','Market','Mercado'),'Market');
});
test('all bundled translations have eight nonempty safe strings; identifiers remain unchanged',()=>{
 assert(Object.keys(catalog).length>300);
 for(const [key,row] of Object.entries(catalog)){
  assert.equal(row.length,8,key);assert(row.every(x=>typeof x==='string'&&x.trim()&&!/[<>\uFFFD]/.test(x)),key);
 }
 for(const lang of languageCodes){for(const raw of ['0xd8da6bf26964af9d7eed9e03e53415d37aa96045','ETH','SOURCE_RATE_LIMIT','10000000000.0000000001'])assert.equal(phrase(lang,raw),raw);}
});
test('Arabic printable exports have RTL metadata and localized headings without translating raw evidence',()=>{
 const value='10000000000.0000000001';const report={generatedAt:'2026-10-19T00:00:00Z',value,limitations:[]};
 const html=evidenceHTML(report,{lang:'ar',sections:[{title:'Market',columns:['Price'],rows:[[value]]}]});
 assert.match(html,/<html lang="ar-SA" dir="rtl">/);assert(html.includes('السوق'));assert(html.includes('السعر'));assert(html.includes(value));assert(!/<script|<iframe/i.test(html));
});
for(const lang of languageCodes){
 test(`${lang}: preference persistence, demo fallback, UTC Gregorian dates and exact backup validation`,async()=>{
  const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  const p=createPreferences(storage);assert.equal(p.get().lang,'en');p.save({...p.get(),lang,theme:'dark',name:'António',home:'favorites'});
  const restored=createPreferences(storage);assert.equal(restored.get().lang,lang);assert.equal(restored.get().theme,'dark');assert.equal(restored.get().name,'António');
  assert(feedSearch({lang}).length>0);assert(!formatValue('1234.56','USD',lang).includes('NaN'));
  const date=formatDate('2026-10-18T23:41:50Z',lang);assert(date.endsWith(' UTC'));assert(!date.includes('1448'));
  assert.equal(translate(lang,'__missing__'),'__missing__');
  if(!['en','pt'].includes(lang))for(const key of ['overview','discover','research','whales','settings','language','savePreferences','reports','wallet-research','wallet-transactions'])assert.notEqual(translate(lang,key),translate('en',key),key);
  const clock=Date.parse('2026-10-19T00:00:00Z'),store=createResearchStore({storage,now:()=>clock});
  const complete=createCompleteBackup({storage,readWorkspace:()=>({research:JSON.parse(store.export()),wallets:[],favoriteAssetIds:['ethereum'],preferences:restored.get()}),validateResearch:validateResearchBackup,mergeResearch:mergeResearchBackup,walletIdentity,now:()=>clock});
  const raw=await complete.exportBackup();const data=await complete.validate(raw);assert.equal(data.preferences.lang,lang);assert.deepEqual(data.favoriteAssetIds,['ethereum']);
 });
}

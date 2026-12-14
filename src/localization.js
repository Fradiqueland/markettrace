import {catalog} from './locale-catalog.js?v=3.0.0';

export const languages=Object.freeze([
  {code:'en',label:'English',locale:'en-GB',dir:'ltr'},
  {code:'pt',label:'Português',locale:'pt-PT',dir:'ltr'},
  {code:'es',label:'Español',locale:'es-ES',dir:'ltr'},
  {code:'fr',label:'Français',locale:'fr-FR',dir:'ltr'},
  {code:'hi',label:'हिन्दी',locale:'hi-IN',dir:'ltr'},
  {code:'ar',label:'العربية',locale:'ar-SA',dir:'rtl'},
  {code:'zh',label:'中文',locale:'zh-CN',dir:'ltr'},
  {code:'bn',label:'বাংলা',locale:'bn-BD',dir:'ltr'},
  {code:'ru',label:'Русский',locale:'ru-RU',dir:'ltr'},
  {code:'id',label:'Bahasa Indonesia',locale:'id-ID',dir:'ltr'}
]);
export const languageCodes=Object.freeze(languages.map(x=>x.code));
export const normalizeLanguage=value=>languageCodes.includes(value)?value:'en';
export const languageInfo=value=>languages.find(x=>x.code===normalizeLanguage(value));
const indexes=Object.freeze({es:0,fr:1,hi:2,ar:3,zh:4,bn:5,ru:6,id:7});
const aliases=Object.freeze({
  'Explore assets to save':'Explore assets','Crypto Market':'Market','Market Overview':'Overview',
  'Cryptocurrency markets':'Markets','Compare markets':'Compare','Observed market report':'Reports',
  'Market brief':'Reports','Research reports':'Reports','Ask the market, with evidence.':'Assistant',
  'Selection direction':'Direction','Category direction':'Direction','Pair direction':'Direction',
  'Selection change':'Change','Category change':'Change','Pair change':'Change',
  'Per page':'Rows per page','Assets per page':'Rows per page','Coins in this list':'Assets in this list',
  'Global market · 24h':'Global change · 24h','Market cap change':'Market cap change',
  'Bitcoin Fear & Greed':'Bitcoin Fear & Greed index','Fear & Greed':'Fear and greed',
  'Daily history · up to 30 days':'Daily history','Table last collected':'Collected',
  'Observed price analysis':'Price analysis','Independently saved-wallet context':'Independent saved-wallet context',
  'Asset research dossier':'Research dossier','On-chain':'On-chain',
  'Filtered assets':'Filtered assets','Compare up to four assets.':'Select up to four assets.',
  'Selected with history':'Assets with history','Select at least two assets.':'Select at least two assets.',
  'Market intelligence':'Research','MarketTrace Research Desk':'Research Desk','Research tools':'Research',
  'Preferred language':'Language','Account Settings':'Settings','Account':'Settings',
  'Sources & methodology':'Sources and methodology','Source & methodology':'Sources and methodology',
  'Source & limits':'Sources and limits','Sources and diagnostics':'Sources','Sources and coverage':'Sources',
  'View detail':'View details','Open asset detail':'View details','Export dossier JSON':'Export JSON',
  'Export analysis JSON':'Export JSON','Export comparison JSON':'Export JSON','Export report JSON':'Export JSON',
  'Download JSON':'Export JSON','Selection JSON':'Export JSON','Selection CSV':'Export CSV',
  'Export observation JSON':'Export JSON','Export observations CSV':'Export CSV','Open report':'View report',
  'Collected at':'Collected','Collection':'Collected','UTC collection':'Collected','Collected':'Collected',
  'Source timestamp':'Source time','Original source':'Original source','View sources and diagnostics':'View sources',
  'Last server check':'Last check','Test free sources':'Test sources','Refresh this page':'Refresh',
  'Retry first page':'Retry','Try again':'Retry','Querying…':'Loading…','Preparing report…':'Loading…',
  'Querying wallets…':'Loading…','Querying quotes…':'Loading…','Querying sources…':'Loading…',
  'Querying':'Loading…','Not queried':'Not collected','Not loaded':'Not collected','Pending collection':'Not collected',
  'Within threshold':'Current','Source error':'Error','Query failed':'Error','Query failed.':'Error',
  'Not supplied or invalid':'Unavailable','Data unavailable':'Unavailable','History unavailable':'Unavailable',
  'Coverage / state':'Coverage','Status / coverage':'Coverage','Coverage and exclusions':'Coverage',
  'Market coverage':'Coverage','Token coverage':'Coverage','Token / contract':'Token / contract',
  'Real data · free sources':'Real data · free sources','Real-data favorites':'Favorites',
  'My favorites':'Favorites','Your saved assets':'Favorites','Save/remove favorite':'Save to favorites',
  'Save wallet in this browser':'Save wallet','Wallets saved in this browser':'Saved wallets',
  'Saved-wallet watchlist':'Saved wallets','All saved wallets':'All saved wallets',
  'Wallets with a page':'Wallets with data','wallets with a page':'Wallets with data',
  'Incoming to group':'Incoming','Incoming to the group':'Incoming','Outgoing from group':'Outgoing',
  'Outgoing from the group':'Outgoing','Internal to the group':'Internal','External address':'External address',
  'Confirmed (demo)':'Confirmed · demo','Failed (demo)':'Failed · demo',
  'Transfer time':'Time','UTC time':'Time · UTC','Transfer period · UTC':'Period · UTC',
  'Record status':'Status','State / collection':'Status','Direction relative to wallet':'Direction',
  'Name or symbol':'Name or symbol','Name, symbol or ID':'Name, symbol or ID',
  'Search assets':'Search assets','Search assets to compare':'Search assets','Search this list':'Search',
  'Search this area':'Search','Search the loaded asset catalog':'Search assets',
  'Highest market cap':'Market cap','Highest volume':'Volume','Sort by':'Sort',
  'Sort category':'Sort','Sort events':'Sort','Sort pairs':'Sort','Sort selection':'Sort',
  'Largest absolute change':'Largest change','Highest change':'Largest change','Lowest change':'Smallest change',
  'Newest first':'Newest','Newest event time':'Newest','Newest recorded':'Newest',
  'Oldest first':'Oldest','Oldest recorded':'Oldest','All changes':'All','All records':'All',
  'All loaded rows':'All','All source results':'All','All endpoints':'All','No filter':'All',
  'All, including unavailable':'All / unavailable','All / unknown':'All / unavailable',
  'Market cap USD':'Market cap · USD','USD market capitalization':'Market cap · USD',
  'USD price':'Price · USD','Price USD':'Price · USD','Last price USD':'Price · USD',
  '24h volume USD':'24h volume · USD','24h USD volume':'24h volume · USD',
  'Indicative USD price':'Indicative price · USD','Indicative USD':'Indicative value · USD',
  'Largest observed fall from a peak':'Largest observed fall','Daily USD snapshots':'Daily history',
  'Historical comparison with Bitcoin':'History and Bitcoin comparison',
  'Source time not supplied':'Source time missing','Missing source time':'Source time missing',
  'Source timestamp missing':'Source time missing','Price time':'Source time','Price used':'Price used',
  'Unknown page':'Unknown','Source order':'Original order','Snapshot order':'Original order',
  'Export complete browser backup':'Export complete backup','Complete browser backup':'Complete backup',
  'Remove rule':'Remove rule','Cancel queries':'Cancel','Stop further queries':'Cancel',
  'Read on original publisher':'Read original','Read full note':'Read more','Open News Feed':'Open news',
  'Feed':'News Feed','Headlines related by title':'Related headlines','Headline selection':'Headlines',
  'Open Research Desk dossier':'Open research dossier','Open Whale Tracker':'Open Whale Tracker',
  'Local display name':'Display name','Home page':'Home page','Interface density':'Interface density',
  'incomplete path':'Incomplete','Source-reported change':'Reported change','reported':'Reported',
  'results':'Results','transfers':'Transfers','events':'Events','sources':'Sources','summary':'Summary',
  'observed events':'Observed events','observed transfers':'Observed transfers','daily observations':'Daily observations',
  'up':'Up','down':'Down','flat':'Unchanged','unchanged':'Unchanged','unavailable':'Unavailable',
  'not collected':'Not collected','favorites':'Favorites','gainers':'Gainers','losers':'Losers',
  'confirmed':'Confirmed','days':'Days','points':'Points','links':'Links','duplicates':'Duplicates',
  'covered':'Covered','included':'Included','excluded':'Excluded','rows on this page':'Rows on this page',
  'rows included':'Included','filtered rows':'Filtered rows','missing dates':'Missing dates',
  'missing days':'Missing dates','with prices':'With prices','without value':'Without value',
  'partial subtotal':'Partial subtotal','sections with evidence':'Sections with evidence',
  'Contracts':'Contracts','Source / method / times':'Sources and limits','On-chain':'On-chain',
  'Demo · synthetic data':'Demo · synthetic data','Synthetic data':'Synthetic data'
});
export function phrase(lang,english,portuguese){
  const code=normalizeLanguage(lang);
  if(code==='pt')return portuguese??english;
  if(code==='en'||typeof english!=='string')return english;
  const key=aliases[english]??english;
  return catalog[key]?.[indexes[code]]??english;
}
export function translatedKey(lang,key,messages){
  const code=normalizeLanguage(lang);
  return code==='pt'?(messages.pt?.[key]??messages.en?.[key]??key):phrase(code,messages.en?.[key]??key);
}
export const languageOptions=()=>languages.map(({code,label})=>[code,`${code.toUpperCase()} · ${label}`]);

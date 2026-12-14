<?php
declare(strict_types=1);
// Run locally or by SSH: php test/php-test.php. Not included in public ZIP.
require __DIR__.'/../api/engine.php';
$checks=0;
function check($condition,string $label): void {global $checks;if(!$condition)throw new RuntimeException('FAIL: '.$label);$checks++;}
check(mt_units('0',18)==='0','zero balance');
check(mt_units('1',18)==='0.000000000000000001','one wei');
check(mt_units('123456789012345678901234567890',18)==='123456789012.34567890123456789','large exact balance');
check(mt_units('bad',18)===null,'missing remains unavailable');
check(mt_decimal(0)==='0','numeric zero');
check(mt_decimal('0.000000000000001')==='0.000000000000001','small decimal retained');
check(mt_decimal(1e-20)==='0.00000000000000000001','exponent normalized');
check(mt_decimal(null)===null,'null unavailable');
check(mt_address('ethereum','0x'.str_repeat('A',40))==='0x'.str_repeat('a',40),'EVM canonical address');
foreach([['ethereum','http://localhost'],['solana','demo:wallet'],['invalid','0x'.str_repeat('a',40)]] as $input){try{mt_address($input[0],$input[1]);check(false,'reject invalid identity');}catch(MTError $e){check($e->http===400,'invalid identity rejected');}}
$cursor=mt_encode_cursor(['block_number'=>123,'index'=>2,'key'=>'secret','items_count'=>50]);
check(mt_cursor($cursor)===['block_number'=>123,'index'=>2],'cursor omits key and obsolete items_count');
try{mt_cursor(mt_encode_cursor(['url'=>'https://localhost']));check(false,'reject cursor URL');}catch(MTError $e){check($e->getMessage()==='INVALID_CURSOR','cursor URL rejected');}
check(mt_chains()['robinhood']['id']===4663,'mainnet identity');
check(count(mt_catalog())===6,'bounded market universe');
check(mt_wallet_cache_ttl(['chain'=>'ethereum','tokensError'=>null])===120,'successful tokens keep shared cache');
check(mt_wallet_cache_ttl(['chain'=>'ethereum','tokensError'=>'SOURCE_NETWORK_OR_TIMEOUT'])===30,'failed tokens retry after thirty seconds');
check(mt_wallet_cache_ttl(['chain'=>'bitcoin','tokensError'=>'CONFIRMED_UTXO_BALANCE_ONLY'])===120,'native-only coverage is not a token failure');
$cg=mt_parse_cg_markets([['id'=>'bitcoin','name'=>'Bitcoin','symbol'=>'btc','current_price'=>0,'market_cap'=>null,'total_volume'=>0,'price_change_percentage_24h_in_currency'=>0,'last_updated'=>mt_now(),'sparkline_in_7d'=>['price'=>[1,0,2]]]]);
check($cg[0]['price']==='0' && $cg[0]['change24h']==='0' && $cg[0]['cap']===null,'overview retains zero and missing');
check($cg[0]['sparkline']===['1','0','2'],'sparkline normalized');
foreach([[],[['id'=>'bad/url','name'=>'x','symbol'=>'x']],array_merge($cg,$cg)] as $bad){try{mt_parse_cg_markets($bad);check(false,'reject invalid overview');}catch(MTError $e){check($e->getMessage()==='SOURCE_INVALID_RESPONSE','invalid overview rejected');}}
$pair=['status'=>'online','aclass_base'=>'currency','aclass_quote'=>'currency','quote'=>'ZUSD','base'=>'XXBT','wsname'=>'XBT/USD','altname'=>'XBTUSD'];
$tick=['c'=>['0'],'v'=>['0','2'],'p'=>['0','5'],'o'=>'10'];
$expanded=mt_parse_kraken_overview(['error'=>[],'result'=>['XXBTZUSD'=>$pair]],['error'=>[],'result'=>['XXBTZUSD'=>$tick]]);
check($expanded[0]['changeUTC']==='-100' && $expanded[0]['change24h']===null,'Kraken midnight change is not 24h');
check($expanded[0]['volumeUSD24h']==='10' && $expanded[0]['sourceAt']===null,'Kraken venue volume and unknown time');
check($expanded[0]['id']==='bitcoin','known Kraken identity retained');
$fear=mt_parse_fear(['data'=>[['value'=>'0','timestamp'=>time()],['value'=>'100','timestamp'=>time()-86400]],'metadata'=>['error'=>null]]);
check($fear[0]['value']==='100' && $fear[1]['value']==='0','fear timestamps sorted and endpoints retained');
foreach([['value'=>'101','timestamp'=>time()],['value'=>'-1','timestamp'=>time()],['value'=>'50','timestamp'=>time()+3600]] as $bad){try{mt_parse_fear(['data'=>[$bad]]);check(false,'invalid fear accepted');}catch(MTError $e){check(true,'invalid fear rejected');}}

check(mt_add_integer('999999999999999999999','1')==='1000000000000000000000','large unsigned addition is exact');
check(mt_sub_integer('0','999999999999999999999')==='-999999999999999999999','negative exact delta');
check(mt_sub_integer('100000000000000000001','100000000000000000000')==='1','tiny difference retained');
check(mt_signed_units('-invalid',9)===null,'malformed signed amount stays unavailable');
check(mt_signed_units('-0',9)==='0','signed zero normalized');
check(mt_signed_units('-1',9)==='-0.000000001','negative lamport delta');
check(mt_hex_integer(str_repeat('f',64))==='115792089237316195423570985008687907853269984665640564039457584007913129639935','uint256 decoded without floats');
check(mt_private_request_allowed([],['PRIVATE_HOST_AUTH_REQUIRED'=>'1'])===false,'anonymous data access denied');
check(mt_private_request_allowed(['PHP_AUTH_USER'=>'unverified','HTTP_AUTHORIZATION'=>'Basic anything'],['PRIVATE_HOST_AUTH_REQUIRED'=>'1'])===false,'unverified Basic header is not authentication');
check(mt_private_request_allowed(['REMOTE_USER'=>'authenticated'],['PRIVATE_HOST_AUTH_REQUIRED'=>'1'])===true,'verified hosting auth accepted');
$navigation=['REQUEST_METHOD'=>'GET','HTTP_SEC_FETCH_SITE'=>'cross-site','HTTP_SEC_FETCH_MODE'=>'navigate','HTTP_SEC_FETCH_DEST'=>'document'];
check(mt_api_cross_site_allowed($navigation,'status')===true,'external top-level status link allowed');
foreach(['markets','wallet','snapshot','research_answer','unknown'] as $action)check(mt_api_cross_site_allowed($navigation,$action)===false,'cross-site data action blocked: '.$action);
foreach([['HTTP_SEC_FETCH_MODE'=>'cors'],['HTTP_SEC_FETCH_MODE'=>'no-cors'],['HTTP_SEC_FETCH_MODE'=>'same-origin'],['HTTP_SEC_FETCH_DEST'=>'iframe'],['HTTP_SEC_FETCH_DEST'=>'image'],['HTTP_SEC_FETCH_DEST'=>'empty'],['REQUEST_METHOD'=>'POST']] as $changed)check(mt_api_cross_site_allowed(array_merge($navigation,$changed),'status')===false,'cross-site non-navigation status request rejected');
check(mt_api_cross_site_allowed(['HTTP_SEC_FETCH_SITE'=>'cross-site'],'status')===false,'missing navigation metadata rejected');
check(mt_api_cross_site_allowed(['HTTP_SEC_FETCH_SITE'=>'same-origin'],'wallet')===true,'same-origin data request accepted by site check');
check(mt_api_cross_site_allowed(['HTTP_SEC_FETCH_SITE'=>'none'],'status')===true,'address-bar status navigation remains accepted');
$mint='So11111111111111111111111111111111111111112';
$account=static function($amount)use($mint){return ['account'=>['data'=>['parsed'=>['info'=>['mint'=>$mint,'tokenAmount'=>['amount'=>$amount,'decimals'=>9]]]]]];};
$parsed=mt_parse_solana_tokens(['SPL'=>['result'=>['context'=>['slot'=>1],'value'=>[$account('1000000000'),$account('1')]]],'Token-2022'=>['result'=>['context'=>['slot'=>2],'value'=>[]]]]);
check($parsed['holdings'][0]['balance']==='1.000000001','SPL accounts aggregated exactly by mint');
check($parsed['slots']===[1,2]&&$parsed['partial']===false,'separate token slots preserved');
$end=gmdate('Y-m-d').'T00:00:00Z';$first=gmdate('Y-m-d\TH:i:s\Z',strtotime($end)-90*86400);
check(mt_daily_return(['points'=>[['at'=>$first,'value'=>'100'],['at'=>$end,'value'=>'110']]],$end,90)!==null,'matching daily return calculated');
check(mt_daily_return(['points'=>[['at'=>$first,'value'=>'0'],['at'=>$end,'value'=>'110']]],$end,90)===null,'zero daily denominator unavailable');
check(mt_daily_return(['points'=>[['at'=>$end,'value'=>'110']]],$end,90)===null,'daily gaps not interpolated');
$factory=mt_pons_factories()['v2'];$token='0x'.str_repeat('1',40);$word=str_repeat('0',24).substr($token,2);$hash='0x'.str_repeat('a',64);
$log=['address'=>$factory,'topics'=>[mt_pons_topics()['graduation'],'0x'.$word],'data'=>'0x'.str_repeat('0',192),'blockNumber'=>'0x64','logIndex'=>'0x0','transactionHash'=>$hash];
$events=mt_parse_pons([$log,$log],'v2',0,200);check(count($events)===1&&$events[0]['kind']==='graduation'&&$events[0]['positionId']==='0','PONS graduation decoded and deduplicated');
$log['removed']=true;check(mt_parse_pons([$log],'v2',0,200)===[],'removed reorg event excluded');
check(mt_api_error_status('news',502)===200&&mt_api_error_status('news',503)===200,'handled news dependency errors retain a JSON transport');
check(mt_api_error_status('news',403)===403&&mt_api_error_status('news',429)===429,'news authentication and rate status remain strict');
check(mt_api_error_status('markets',502)===502,'other endpoint error status unchanged');
check(mt_curl_failure_code(28)==='SOURCE_TIMEOUT'&&mt_curl_failure_code(6)==='SOURCE_DNS_FAILURE','timeout and DNS distinguished');
check(mt_curl_failure_code(35)==='SOURCE_TLS_FAILURE'&&mt_curl_failure_code(60)==='SOURCE_TLS_FAILURE','TLS failures classified');
check(mt_curl_failure_code(7)==='SOURCE_NETWORK_OR_TIMEOUT','unknown transport failure does not invent cause');
$unicode=str_repeat('漢',399).'😀extra';$article=['url'=>'https://example.org/news','title'=>$unicode,'language'=>'English','seendate'=>'20260231T000000Z'];
$parsedNews=mt_parse_news(['articles'=>[$article,$article,['url'=>'javascript:alert(1)','title'=>'bad'],['url'=>'https://secret@example.org/','title'=>'bad']]]);
check(count($parsedNews)===1,'news duplicates and unsafe links excluded');
check(preg_match('/\A漢{399}😀\z/u',$parsedNews[0]['title'])===1,'headline truncation preserves UTF-8 boundaries');
check($parsedNews[0]['seenAt']===null,'invalid indexing calendar date stays missing');
check(is_string(json_encode($parsedNews,JSON_THROW_ON_ERROR)),'unicode news cache remains JSON encodable');
check(mt_parse_news(['articles'=>[]])===[],'empty provider list accepted without invented news');
foreach([[],['articles'=>['unexpected'=>'entry']],['articles'=>[42]]] as $invalid){try{mt_parse_news($invalid);check(false,'invalid news schema accepted');}catch(MTError $error){check($error->getMessage()==='SOURCE_INVALID_RESPONSE','invalid news schema rejected');}}
$newsPolicy=mt_http_policy('api.gdeltproject.org');check($newsPolicy['connectTimeoutSeconds']===10&&$newsPolicy['requestTimeoutSeconds']===25,'GDELT connection phase gets ten seconds inside 25-second total');
check(mt_http_policy('api.blockscout.com')===['connectTimeoutSeconds'=>5,'requestTimeoutSeconds'=>20,'ipResolve'=>'auto'],'Blockscout policy preserved');
check(mt_http_policy('api.kraken.com')===['connectTimeoutSeconds'=>3,'requestTimeoutSeconds'=>7,'ipResolve'=>'auto'],'other source policy preserved');
check(mt_http_policy('api.gdeltproject.org',['GDELT_IPV4_ONLY'=>'1'])['ipResolve']==='ipv4','IPv4 can be selected for GDELT only');
check(mt_http_policy('api.kraken.com',['GDELT_IPV4_ONLY'=>'1'])['ipResolve']==='auto','IPv4 option does not alter other providers');
$metrics=mt_http_metrics(['http_code'=>0,'namelookup_time'=>0.04,'connect_time'=>0,'appconnect_time'=>0,'starttransfer_time'=>0,'total_time'=>10,'primary_ip'=>'','url'=>'https://secret.invalid/?apikey=secret','local_ip'=>'127.0.0.1'],28,$newsPolicy);
check($metrics['dnsMs']===40&&$metrics['totalMs']===10000&&$metrics['tcpConnected']===false&&$metrics['responseStarted']===false,'pre-response timeout metrics preserved');
check(!array_key_exists('url',$metrics)&&!array_key_exists('primary_ip',$metrics)&&!array_key_exists('local_ip',$metrics),'network diagnostic omits URLs and IP addresses');
$metrics=mt_http_metrics(['http_code'=>200,'connect_time'=>0.0002,'appconnect_time'=>0.12,'starttransfer_time'=>0.3,'total_time'=>0.4,'primary_ip'=>'2001:db8::1'],0,$newsPolicy);
check($metrics['tcpConnected']===true&&$metrics['tcpMs']===0,'sub-millisecond connect is not classified as missing');
check($metrics['tlsCompleted']===true&&$metrics['responseStarted']===true&&$metrics['primaryIpFamily']==='ipv6','TLS response and IP family recorded');
// 1.7.1 parser checks; run with PHP when available. No remote requests.
$secFact=['start'=>'2025-01-01','end'=>'2025-12-31','filed'=>'2026-02-01','form'=>'10-K','val'=>-5,'accn'=>'0001045810-26-000001'];
$sec=['cik'=>1045810,'taxonomy'=>'us-gaap','tag'=>'NetIncomeLoss','units'=>['USD'=>[$secFact,array_merge($secFact,['filed'=>'2026-03-01','val'=>0]),array_merge($secFact,['start'=>'2025-10-01','val'=>99]),array_merge($secFact,['filed'=>'2099-01-01','val'=>999])]]];
$parsed=mt_parse_sec_concept($sec,'0001045810','NetIncomeLoss',true);
check(count($parsed)===1&&$parsed[0]['value']==='0'&&$parsed[0]['filed']==='2026-03-01','SEC retains newest annual restatement and zero, excluding quarterly and future filings');
$sec['units']['USD']=[$secFact];check(mt_parse_sec_concept($sec,'0001045810','NetIncomeLoss',true)[0]['value']==='-5','SEC negative annual income preserved');
try{mt_parse_sec_concept($sec,'0000789019','NetIncomeLoss',true);check(false,'SEC wrong company accepted');}catch(MTError $error){check($error->getMessage()==='SOURCE_IDENTITY_MISMATCH','SEC company identity enforced');}
$batchContract='0x'.str_repeat('a',40);check(mt_contract_list('ethereum',$batchContract.',0x'.strtoupper(substr($batchContract,2)))===[$batchContract],'batch contracts deduplicate normalized addresses');
try{mt_contract_list('ethereum',implode(',',array_fill(0,31,$batchContract)));check(false,'overlarge quote batch accepted');}catch(MTError $error){check($error->http===400,'quote batch bounds enforced');}
$pair=['chainId'=>'ethereum','baseToken'=>['address'=>$batchContract],'priceUsd'=>'0','liquidity'=>['usd'=>'100'],'pairAddress'=>'fixture','dexId'=>'fixture','url'=>'https://dexscreener.com/ethereum/fixture'];
$quote=mt_parse_token_quotes([$pair,array_merge($pair,['chainId'=>'base','priceUsd'=>'999']),array_merge($pair,['liquidity'=>['usd'=>'0.000'],'priceUsd'=>'999'])],'ethereum',[$batchContract]);check($quote[0]['quote']['priceUSD']==='0','matching base-token zero quote retained; wrong chain and zero liquidity excluded');
check(mt_parse_token_quotes([$pair],'ethereum',['0x'.str_repeat('b',40)])[0]['quote']===null,'missing exact contract quote remains null');
$collections=mt_parse_collections(['items'=>[['token'=>['type'=>'ERC-721','address_hash'=>$batchContract,'name'=>'Collection','symbol'=>'NFT'],'value'=>'0'],['token'=>['type'=>'ERC-20','address_hash'=>$batchContract],'value'=>'999']]]);check(count($collections)===1&&$collections[0]['quantity']==='0','NFT parser restricts collections and preserves zero without ERC-20 confusion');
foreach(['company_financials','meme_markets','token_quotes','wallet_collections','chain_status'] as $action){check(mt_api_error_status($action,502)===200,'handled source failure stays explicit JSON');check(mt_api_error_status($action,403)===403&&mt_api_error_status($action,429)===429,'authorization and rate limits retained');}
$annualFact=['value'=>'215938000000','unit'=>'USD','start'=>'2025-01-27','end'=>'2026-01-25','filed'=>'2026-02-25','form'=>'10-K','concept'=>'Revenues'];
$annualIncome=array_merge($annualFact,['value'=>'120067000000','concept'=>'NetIncomeLoss']);$annualAssets=array_merge($annualFact,['start'=>null,'value'=>'206803000000','concept'=>'Assets']);
$oldRevenue=array_merge($annualFact,['start'=>'2021-02-01','end'=>'2022-01-30','filed'=>'2022-03-18','value'=>'26914000000','concept'=>'RevenueFromContractWithCustomerExcludingAssessedTax']);
$aligned=mt_align_sec_metrics(['revenue'=>['history'=>[$oldRevenue]],'netIncome'=>['history'=>[$annualIncome]],'assets'=>['history'=>[$annualAssets]]]);check($aligned['reportEnd']==='2026-01-25'&&$aligned['metrics']['revenue']['latest']===null&&$aligned['partial']===true,'SEC old revenue cannot be paired with newer annual income/assets');
$secCalls=[];$collected=mt_collect_sec_metrics(static function($tag,$duration)use(&$secCalls,$annualFact,$annualIncome,$annualAssets,$oldRevenue){$secCalls[]=$tag;return ['Revenues'=>[$annualFact],'NetIncomeLoss'=>[$annualIncome],'Assets'=>[$annualAssets],'RevenueFromContractWithCustomerExcludingAssessedTax'=>[$oldRevenue]][$tag]??[];});check($collected['metrics']['revenue']['latest']['value']==='215938000000'&&$collected['matchedMetrics']===3,'SEC current total revenue selected with three aligned metrics');check($secCalls===['NetIncomeLoss','Assets','Revenues'],'SEC stops after an aligned standard total revenue concept');
$secCalls=[];$collected=mt_collect_sec_metrics(static function($tag,$duration)use(&$secCalls,$annualFact,$annualIncome,$annualAssets,$oldRevenue){$secCalls[]=$tag;if($tag==='Revenues')throw new MTError('SOURCE_HTTP_404');return ['NetIncomeLoss'=>[$annualIncome],'Assets'=>[$annualAssets],'RevenueFromContractWithCustomerExcludingAssessedTax'=>[array_merge($annualFact,['concept'=>$tag])]][$tag]??[];});check($collected['matchedMetrics']===3&&count($secCalls)===4,'SEC missing total concept falls back once to an aligned standard customer-contract concept');
$secCalls=[];$collected=mt_collect_sec_metrics(static function($tag,$duration)use(&$secCalls,$annualIncome,$annualAssets){$secCalls[]=$tag;if($tag==='Revenues')throw new MTError('SOURCE_RATE_LIMIT',429);return $tag==='Assets'?[$annualAssets]:[$annualIncome];});check(count($secCalls)===3&&$collected['errors']['revenue']==='SOURCE_RATE_LIMIT','SEC rate limits are retained without querying further revenue concepts');
$mismatched=array_merge($annualFact,['start'=>'2025-01-01']);$aligned=mt_align_sec_metrics(['revenue'=>['history'=>[$mismatched]],'netIncome'=>['history'=>[$annualIncome]],'assets'=>['history'=>[$annualAssets]]]);check($aligned['metrics']['revenue']['latest']===null,'SEC same end with different duration start is not silently compared');

$tokenEvent=['token'=>['type'=>'ERC-20','address_hash'=>'0x'.str_repeat('a',40),'decimals'=>'18','name'=>'Test','symbol'=>'FLOW'],'total'=>['value'=>'1000000000000000001','decimals'=>'18'],'transaction_hash'=>'0x'.str_repeat('b',64),'log_index'=>0,'from'=>['hash'=>'0x'.str_repeat('1',40)],'to'=>['hash'=>'0x'.str_repeat('2',40)],'timestamp'=>'2026-10-12T20:00:00Z'];
$tokenRows=mt_parse_token_transfers(['items'=>[$tokenEvent,array_merge($tokenEvent,['log_index'=>1])]],'ethereum');
check(count($tokenRows)===2&&$tokenRows[0]['eventIndex']==='0'&&$tokenRows[1]['eventIndex']==='1','token events preserve multiple logs in one transaction');
check($tokenRows[0]['quantity']==='1.000000000000000001'&&$tokenRows[0]['status']==='indexed','token exact quantity and indexed status');
$fractional=$tokenEvent;$fractional['total']['decimals']='1.5';check(mt_parse_token_transfers(['items'=>[$fractional]],'ethereum')[0]['quantity']===null,'fractional decimals do not become an invented quantity');
$noIndex=$tokenEvent;unset($noIndex['log_index']);check(mt_parse_token_transfers(['items'=>[$noIndex]],'ethereum')[0]['eventIndex']===null,'missing log index remains missing');
$cursor=mt_encode_cursor(['block_number'=>1,'index'=>0,'batch_log_index'=>2,'batch_block_hash'=>'0x'.str_repeat('f',64),'batch_transaction_hash'=>'0x'.str_repeat('e',64),'index_in_batch'=>0]);check(mt_cursor($cursor)['index_in_batch']===0,'ERC-20 pagination carries documented batch keys');
check(mt_api_error_status('token_transfers',502)===200&&mt_api_error_status('token_transfers',429)===429,'token source errors stay JSON while preserving rate limits');


$community=['hits'=>[['objectID'=>'12','title'=>'Bitcoin link','url'=>'https://example.org/article','created_at'=>'2026-10-12T19:00:00Z'],['objectID'=>'13','title'=>'Duplicate','url'=>'https://example.org/article'],['objectID'=>'14','title'=>'Unsafe','url'=>'javascript:bad'],['objectID'=>'15','title'=>'Credentials','url'=>'https://secret@example.org/']]];
$links=mt_parse_community_news($community);check(count($links)===1,'community metadata excludes duplicates unsafe links and URL credentials');check($links[0]['seenAt']===null&&$links[0]['timeKind']==='community-submission','community submission time is not relabeled as indexing');check($links[0]['language']==='Unknown'&&$links[0]['discussionUrl']==='https://news.ycombinator.com/item?id=12','community unknown language and discussion provenance');

$unicodeLinks=mt_parse_community_news(['hits'=>[['objectID'=>'16','title'=>str_repeat('é',301),'url'=>'https://example.org/unicode']]]);check($unicodeLinks[0]['title']===str_repeat('é',300),'community title truncation preserves complete UTF-8 characters');

echo $checks." PHP domain checks passed; no provider calls made.\n";

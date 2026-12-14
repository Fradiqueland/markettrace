<?php
declare(strict_types=1);
// Read-only adapters. No arbitrary URLs, trading, wallet signing, or paid endpoints.
final class MTError extends RuntimeException {
    public $http;
    public function __construct(string $code, int $http=502) { parent::__construct($code); $this->http=$http; }
}
function mt_config(): array {
    $local=is_file(__DIR__.'/config.local.php') ? require __DIR__.'/config.local.php' : [];
    $config=[];
    foreach (['BLOCKSCOUT_API_KEY','ALPHA_VANTAGE_API_KEY','COINGECKO_DEMO_API_KEY','MCP_TOKEN','CACHE_DIR','DATA_USE','DATA_DIR','TRACKED_WALLETS_JSON','LLM_MODEL','PRIVATE_HOST_AUTH_REQUIRED','GDELT_IPV4_ONLY','SEC_USER_AGENT','FRED_API_KEY','ETHERSCAN_API_KEY'] as $key) {
        $env=getenv($key); $config[$key]=$env!==false ? $env : ($local[$key]??'');
    }
    if($config['DATA_USE']==='')$config['DATA_USE']='private';if($config['PRIVATE_HOST_AUTH_REQUIRED']==='')$config['PRIVATE_HOST_AUTH_REQUIRED']='1';if($config['GDELT_IPV4_ONLY']==='')$config['GDELT_IPV4_ONLY']='0'; if($config['SEC_USER_AGENT']==='')$config['SEC_USER_AGENT']='MarketTrace research https://markettrace.antoniofradique.net'; return $config;
}
function mt_private_request_allowed(array $server,array $config): bool {
    // REMOTE_USER is populated by verified web-server authentication. An incoming
    // Basic header or PHP_AUTH_USER alone is not proof of authentication.
    return $config['PRIVATE_HOST_AUTH_REQUIRED']==='0'||!empty($server['REMOTE_USER'])||!empty($server['REDIRECT_REMOTE_USER']);
}
function mt_api_cross_site_allowed(array $server,string $action): bool {
    if(($server['HTTP_SEC_FETCH_SITE']??'same-origin')!=='cross-site')return true;
    // Status contains configuration only. Permit a top-level GET navigation
    // from an external link, never a cross-site fetch, iframe or data action.
    return $action==='status'&&($server['REQUEST_METHOD']??'GET')==='GET'
        &&($server['HTTP_SEC_FETCH_MODE']??'')==='navigate'
        &&($server['HTTP_SEC_FETCH_DEST']??'')==='document';
}
function mt_api_error_status(string $action,int $status): int {
    // Keep handled news errors as an explicit ok:false JSON envelope. A CDN
    // can substitute a gateway page for a 5xx response. This is not news success.
    return in_array($action,['lab','monitor_transfers','news','community_news','company_financials','meme_markets','token_quotes','token_transfers','wallet_collections','chain_status'],true)&&$status>=500?200:$status;
}
function mt_curl_failure_code(int $error): string {
    // Stable libcurl error identifiers: DNS=6, timeout=28, TLS=35/60.
    return [6=>'SOURCE_DNS_FAILURE',28=>'SOURCE_TIMEOUT',35=>'SOURCE_TLS_FAILURE',60=>'SOURCE_TLS_FAILURE'][$error]??'SOURCE_NETWORK_OR_TIMEOUT';
}
function mt_http_policy(string $host,array $config=[]): array {
    if($host==='api.gdeltproject.org')return ['connectTimeoutSeconds'=>10,'requestTimeoutSeconds'=>25,'ipResolve'=>($config['GDELT_IPV4_ONLY']??'0')==='1'?'ipv4':'auto'];
    return ['connectTimeoutSeconds'=>$host==='api.blockscout.com'?5:3,'requestTimeoutSeconds'=>$host==='api.blockscout.com'?20:7,'ipResolve'=>'auto'];
}
function mt_http_metrics(array $info,int $error,array $policy): array {
    $ip=(string)($info['primary_ip']??'');$family=filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_IPV4)?'ipv4':(filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_IPV6)?'ipv6':'unknown');
    return ['curlCode'=>$error,'httpStatus'=>(int)($info['http_code']??0),'dnsMs'=>(int)round((float)($info['namelookup_time']??0)*1000),'tcpConnected'=>(float)($info['connect_time']??0)>0,'tcpMs'=>(int)round((float)($info['connect_time']??0)*1000),'tlsCompleted'=>(float)($info['appconnect_time']??0)>0,'tlsMs'=>(int)round((float)($info['appconnect_time']??0)*1000),'responseStarted'=>(float)($info['starttransfer_time']??0)>0,'firstByteMs'=>(int)round((float)($info['starttransfer_time']??0)*1000),'totalMs'=>(int)round((float)($info['total_time']??0)*1000),'primaryIpFamily'=>$family,'policy'=>$policy];
}
function mt_now(): string { return gmdate('Y-m-d\TH:i:s\Z'); }
function mt_cache_dir(): string {
    $config=mt_config();
    $dir=$config['CACHE_DIR'] ?: sys_get_temp_dir().'/markettrace-'.substr(hash('sha256',__DIR__),0,16);
    // Cache failure must stop requests rather than consume free quotas uncached.
    if (!is_dir($dir) && !@mkdir($dir,0700,true)) throw new MTError('CACHE_UNAVAILABLE',503);
    if (!is_writable($dir)) throw new MTError('CACHE_UNAVAILABLE',503);
    return $dir;
}
function mt_cached(string $key, int $ttl, callable $collect, ?callable $cacheTtl=null): array {
    $dir=mt_cache_dir(); $base=$dir.'/'.hash('sha256',$key);
    $lock=fopen($base.'.lock','c'); if (!$lock) throw new MTError('CACHE_UNAVAILABLE',503);
    if (!flock($lock,LOCK_EX|LOCK_NB)) { fclose($lock); throw new MTError('BUSY_RETRY',503); }
    try {
        $old=is_file($base.'.json') ? json_decode((string)file_get_contents($base.'.json'),true) : null;
        if (is_array($old) && is_array($old['data']??null)) {
            $lifetime=$cacheTtl ? max(1,min($ttl,(int)$cacheTtl($old['data']))) : $ttl;
            if (time()-($old['saved']??0)<$lifetime) return $old['data'];
        }
        // Failure backoff is shared across all visitors; old data is not silently returned.
        if (is_file($base.'.error') && time()-(int)file_get_contents($base.'.error')<120) throw new MTError('SOURCE_BACKOFF',503);
        try { $data=$collect(); } catch (Throwable $error) { file_put_contents($base.'.error',(string)time(),LOCK_EX); throw $error; }
        $record=json_encode(['saved'=>time(),'data'=>$data],JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
        $tmp=$base.'.'.bin2hex(random_bytes(6)).'.tmp';
        if (file_put_contents($tmp,$record,LOCK_EX)===false || !rename($tmp,$base.'.json')) throw new MTError('CACHE_UNAVAILABLE',503);
        @unlink($base.'.error'); return $data;
    } finally { flock($lock,LOCK_UN); fclose($lock); }
}
function mt_limit(string $group, int $limit, int $seconds): void {
    $file=mt_cache_dir().'/budget-'.hash('sha256',$group).'.json'; $handle=fopen($file,'c+');
    if (!$handle) throw new MTError('CACHE_UNAVAILABLE',503);if(!flock($handle,LOCK_EX)){fclose($handle);throw new MTError('CACHE_UNAVAILABLE',503);}
    try {
        $value=json_decode((string)stream_get_contents($handle),true); $bucket=(int)floor(time()/$seconds);
        $count=is_array($value)&&($value['bucket']??null)===$bucket ? (int)$value['count'] : 0;
        if ($count >= $limit) throw new MTError('FREE_QUOTA_REACHED',429);
        rewind($handle); ftruncate($handle,0); fwrite($handle,json_encode(['bucket'=>$bucket,'count'=>$count+1]));
    } finally { flock($handle,LOCK_UN); fclose($handle); }
}
function mt_http(string $url, ?array $body=null, array $headers=[], ?callable $observe=null): array {
    $host=parse_url($url,PHP_URL_HOST);
    if (parse_url($url,PHP_URL_SCHEME)!=='https' || !in_array($host,['api.kraken.com','api.dexscreener.com','api.blockscout.com','api.mainnet-beta.solana.com','mempool.space','rpc.mainnet.chain.robinhood.com','www.alphavantage.co','api.coingecko.com','api.alternative.me','api.gdeltproject.org','data.sec.gov','hn.algolia.com','api.etherscan.io','api.gopluslabs.io','api.stlouisfed.org','api.coinpaprika.com','api.geckoterminal.com','api.hyperliquid.xyz','api.llama.fi','stablecoins.llama.fi','data-api.binance.vision'],true)) throw new MTError('URL_NOT_ALLOWED',400);
    if (!function_exists('curl_init')) throw new MTError('PHP_CURL_REQUIRED',503);
    mt_limit('upstream-minute',40,60);
    // All calls stay within the browser's 45-second deadline. News requires
    // separate DNS/TCP/TLS setup and response time; other policies stay unchanged.
    $isNews=$host==='api.gdeltproject.org';$policy=mt_http_policy($host,mt_config());
    $curl=curl_init($url); $buffer='';$agent=$host==='data.sec.gov'?mt_config()['SEC_USER_AGENT']:'MarketTrace/3.0.0 (read-only research)';if(strlen($agent)>200||preg_match('/[\r\n]/',$agent))throw new MTError('INVALID_USER_AGENT_CONFIG',503);
    curl_setopt_array($curl,[CURLOPT_CONNECTTIMEOUT=>$policy['connectTimeoutSeconds'],CURLOPT_TIMEOUT=>$policy['requestTimeoutSeconds'],CURLOPT_FOLLOWLOCATION=>false,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,CURLOPT_USERAGENT=>$agent,CURLOPT_HTTPHEADER=>array_merge(['Accept: application/json'],$headers),CURLOPT_WRITEFUNCTION=>static function($handle,$chunk) use (&$buffer) { if(strlen($buffer)+strlen($chunk)>4000000)return 0; $buffer.=$chunk; return strlen($chunk); }]);
    if($policy['ipResolve']==='ipv4')curl_setopt($curl,CURLOPT_IPRESOLVE,CURL_IPRESOLVE_V4);
    if($isNews||$host==='data.sec.gov')curl_setopt($curl,CURLOPT_ENCODING,'');
    if ($body!==null) { curl_setopt($curl,CURLOPT_POST,true); curl_setopt($curl,CURLOPT_POSTFIELDS,json_encode($body,JSON_THROW_ON_ERROR)); curl_setopt($curl,CURLOPT_HTTPHEADER,array_merge(['Accept: application/json','Content-Type: application/json'],$headers)); }
    $ok=curl_exec($curl);$curlError=curl_errno($curl);$info=curl_getinfo($curl);$info['appconnect_time']=curl_getinfo($curl,CURLINFO_APPCONNECT_TIME);$status=(int)($info['http_code']??0);curl_close($curl);
    if($observe!==null)$observe(mt_http_metrics($info,$curlError,$policy));
    if ($ok===false) throw new MTError($isNews?mt_curl_failure_code($curlError):'SOURCE_NETWORK_OR_TIMEOUT');
    if ($status===429 || $status===402) throw new MTError('SOURCE_RATE_LIMIT',429);
    if ($status<200 || $status>=300) throw new MTError('SOURCE_HTTP_'.$status);
    try { $data=json_decode($buffer,true,512,JSON_THROW_ON_ERROR|JSON_BIGINT_AS_STRING); } catch(Throwable $e) { throw new MTError('SOURCE_INVALID_JSON'); }
    if (!is_array($data)) throw new MTError('SOURCE_INVALID_RESPONSE');
    return $data;
}
function mt_rpc(string $url,string $method,array $params): array {
    $data=mt_http($url,['jsonrpc'=>'2.0','id'=>1,'method'=>$method,'params'=>$params]);
    if (isset($data['error']) || !array_key_exists('result',$data)) throw new MTError('SOURCE_RPC_ERROR');
    return ['result'=>$data['result']];
}
function mt_decimal($value): ?string {
    if (!is_numeric($value) || !is_finite((float)$value)) return null;
    if (is_string($value) && preg_match('/^-?\d+(\.\d+)?$/D',$value)) return $value;
    $str=(string)$value;
    if(preg_match('/^(-?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/D',$str,$m)) {
        $digits=$m[2].rtrim($m[3]??'','0'); $position=strlen($m[2])+(int)$m[4];
        if(abs((int)$m[4])>100) return null;
        if($position<=0)return $m[1].'0.'.str_repeat('0',-$position).$digits;
        if($position>=strlen($digits))return $m[1].$digits.str_repeat('0',$position-strlen($digits));
        return $m[1].substr($digits,0,$position).'.'.substr($digits,$position);
    }
    return preg_match('/^-?\d+(\.\d+)?$/D',$str)?$str:null;
}
function mt_units($raw, int $decimals): ?string {
    // Decimal shifting uses strings; large Ethereum/token balances are not floats.
    $raw=(string)$raw;
    if (!preg_match('/^\d+$/D',$raw) || $decimals<0 || $decimals>36) return null;
    if (!$decimals) return ltrim($raw,'0') ?: '0';
    $raw=str_pad($raw,$decimals+1,'0',STR_PAD_LEFT);
    $whole=ltrim(substr($raw,0,-$decimals),'0') ?: '0'; $fraction=rtrim(substr($raw,-$decimals),'0');
    return $whole.($fraction!==''?'.'.$fraction:'');
}
function mt_catalog(): array {
    return [
        ['id'=>'bitcoin','name'=>'Bitcoin','symbol'=>'BTC','pair'=>'XBTUSD','result'=>'XXBTZUSD','chain'=>'Bitcoin','category'=>'native'],
        ['id'=>'ethereum','name'=>'Ethereum','symbol'=>'ETH','pair'=>'ETHUSD','result'=>'XETHZUSD','chain'=>'Ethereum','category'=>'native'],
        ['id'=>'solana','name'=>'Solana','symbol'=>'SOL','pair'=>'SOLUSD','result'=>'SOLUSD','chain'=>'Solana','category'=>'native'],
        ['id'=>'dogecoin','name'=>'Dogecoin','symbol'=>'DOGE','pair'=>'XDGUSD','result'=>'XXDGZUSD','chain'=>'Dogecoin','category'=>'meme'],
        ['id'=>'cardano','name'=>'Cardano','symbol'=>'ADA','pair'=>'ADAUSD','result'=>'ADAUSD','chain'=>'Cardano','category'=>'native'],
        ['id'=>'xrp','name'=>'XRP','symbol'=>'XRP','pair'=>'XRPUSD','result'=>'XXRPZUSD','chain'=>'XRP Ledger','category'=>'native'],
    ];
}
function mt_markets(): array {
    return mt_cached('kraken-markets-v1',300,static function() {
        $catalog=mt_catalog(); $pairs=implode(',',array_column($catalog,'pair'));
        $data=mt_http('https://api.kraken.com/0/public/Ticker?pair='.$pairs);
        if (!empty($data['error']) || !isset($data['result'])) throw new MTError('SOURCE_INVALID_RESPONSE');
        $rows=[];
        foreach($catalog as $asset) {
            $tick=$data['result'][$asset['result']]??$data['result'][$asset['pair']]??null;
            $price=mt_decimal($tick['c'][0]??null); $volume=mt_decimal($tick['v'][1]??null); $vwap=mt_decimal($tick['p'][1]??null);
            $asset['price']=$price; $asset['volumeBase24h']=$volume;
            $asset['volumeUSD24h']=$volume!==null && $vwap!==null ? mt_decimal((float)$volume*(float)$vwap) : null;
            $asset['volumeMethod']='24h base volume × 24h VWAP; Kraken venue only';
            $asset['sourceAt']=null; // Ticker does not supply the time of its last trade.
            $asset['cap']=null; $asset['supply']=null; unset($asset['result']); $rows[]=$asset;
        }
        return ['provider'=>'Kraken','sourceUrl'=>'https://docs.kraken.com/api-reference/market-data/get-ticker-information','collectedAt'=>mt_now(),'rows'=>$rows,'scope'=>'One exchange, USD spot pairs; not global market coverage. Market cap and supply are not supplied.'];
    });
}
// Broad overview is separate from the six OHLC comparison markets: no per-coin fan-out.
function mt_nonnegative($value): ?string {
    $value=mt_decimal($value); return $value!==null && (float)$value>=0 ? $value : null;
}
function mt_source_time($value): ?string {
    if(!is_string($value) || !preg_match('/^\d{4}-\d{2}-\d{2}T.*Z$/D',$value))return null;
    $time=strtotime($value); return $time!==false && $time<=time()+60 ? gmdate('Y-m-d\TH:i:s\Z',$time) : null;
}
function mt_cg(string $path): array {
    $key=mt_config()['COINGECKO_DEMO_API_KEY'];
    if($key==='')throw new MTError('COINGECKO_FREE_KEY_REQUIRED',503);
    mt_limit('coingecko-daily',300,86400); // At most 9300/month in a 31-day month for this installation.
    return mt_http('https://api.coingecko.com/api/v3/'.$path,null,['x-cg-demo-api-key: '.$key]);
}
function mt_parse_cg_markets(array $raw): array {
    if(!array_is_list($raw) || !$raw)throw new MTError('SOURCE_INVALID_RESPONSE');
    $rows=[]; $seen=[];
    foreach(array_slice($raw,0,100) as $item) {
        if(!is_array($item) || !preg_match('/^[a-z0-9-]{1,100}$/D',$item['id']??'') || isset($seen[$item['id']]) || !is_string($item['name']??null) || !is_string($item['symbol']??null))throw new MTError('SOURCE_INVALID_RESPONSE');
        $seen[$item['id']]=true; $spark=[];
        $rawSpark=$item['sparkline_in_7d']['price']??[]; if(!is_array($rawSpark))$rawSpark=[];
        foreach(array_slice($rawSpark,0,200) as $point) { $v=mt_nonnegative($point); if($v===null){$spark=[];break;} $spark[]=$v; }
        $rows[]=['id'=>$item['id'],'name'=>substr($item['name'],0,100),'symbol'=>strtoupper(substr($item['symbol'],0,24)),'price'=>mt_nonnegative($item['current_price']??null),'cap'=>mt_nonnegative($item['market_cap']??null),'volumeUSD24h'=>mt_nonnegative($item['total_volume']??null),'change1h'=>mt_decimal($item['price_change_percentage_1h_in_currency']??null),'change24h'=>mt_decimal($item['price_change_percentage_24h_in_currency']??null),'change7d'=>mt_decimal($item['price_change_percentage_7d_in_currency']??null),'sourceAt'=>mt_source_time($item['last_updated']??null),'sparkline'=>$spark,'sourceUrl'=>'https://www.coingecko.com/en/coins/'.$item['id']];
    }
    return $rows;
}
function mt_cg_markets(): array {
    if(mt_config()['COINGECKO_DEMO_API_KEY']==='')throw new MTError('COINGECKO_FREE_KEY_REQUIRED',503);
    return mt_cached('cg-overview-v140',600,static function() {
        $raw=mt_cg('coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=1h%2C24h%2C7d');
        return ['provider'=>'CoinGecko','collectedAt'=>mt_now(),'sourceUrl'=>'https://www.coingecko.com/','rows'=>mt_parse_cg_markets($raw),'changeWindow'=>'24h','order'=>'cap','cacheSeconds'=>600];
    });
}
// Reuse the overview's cached CoinGecko snapshot; no per-asset request fan-out.
function mt_asset_markets(): array {
    try {return mt_cg_markets()+['primaryError'=>null];}
    catch(MTError $error) {return mt_markets()+['primaryError'=>$error->getMessage()];}
}
function mt_parse_kraken_overview(array $pairs,array $tickers): array {
    if(!empty($pairs['error']) || !empty($tickers['error']) || !is_array($pairs['result']??null) || !is_array($tickers['result']??null))throw new MTError('SOURCE_INVALID_RESPONSE');
    $known=[];foreach(mt_catalog() as $asset)$known[$asset['pair']]=$asset;
    $rows=[];$seen=[];
    foreach($pairs['result'] as $key=>$pair) {
        if(!is_array($pair) || ($pair['status']??'')!=='online' || ($pair['aclass_base']??'')!=='currency' || ($pair['aclass_quote']??'')!=='currency' || !in_array($pair['quote']??'', ['ZUSD','USD'],true))continue;
        $ws=$pair['wsname']??'';if(!preg_match('/^([A-Z0-9]{1,24})\/USD$/D',$ws,$match))continue;
        $symbol=$match[1];if(in_array($symbol,['USD','EUR','GBP','CAD','AUD','CHF','JPY','CNH','AED'],true) || isset($seen[$pair['base']??$symbol]))continue;
        $alt=$pair['altname']??'';if(!preg_match('/^[A-Z0-9]{1,40}$/D',$alt))continue;
        $tick=$tickers['result'][$key]??$tickers['result'][$alt]??null;
        if(!is_array($tick))continue;
        $price=mt_nonnegative($tick['c'][0]??null);$volume=mt_nonnegative($tick['v'][1]??null);$vwap=mt_nonnegative($tick['p'][1]??null);$open=mt_nonnegative($tick['o']??null);
        $asset=$known[$alt]??null; $seen[$pair['base']??$symbol]=true;
        $rows[]=['id'=>$asset['id']??'kraken-'.strtolower($alt),'name'=>$asset['name']??$symbol,'symbol'=>$asset['symbol']??$symbol,'pair'=>$alt,'price'=>$price,'cap'=>null,'volumeUSD24h'=>$volume!==null&&$vwap!==null?mt_nonnegative((float)$volume*(float)$vwap):null,'change1h'=>null,'change24h'=>null,'change7d'=>null,'changeUTC'=>$price!==null&&$open!==null&&(float)$open>0?mt_decimal(((float)$price/(float)$open-1)*100):null,'sparkline'=>[],'sourceAt'=>null,'sourceUrl'=>'https://www.kraken.com/prices'];
    }
    usort($rows,static function($a,$b){return (float)($b['volumeUSD24h']??-1)<=>(float)($a['volumeUSD24h']??-1) ?: strcmp($a['id'],$b['id']);});
    if(!$rows)throw new MTError('SOURCE_INVALID_RESPONSE');return array_slice($rows,0,250);
}
function mt_kraken_overview(): array {
    return mt_cached('kraken-overview-v140',600,static function() {
        $pairs=mt_cached('kraken-pairs-v140',86400,static function(){return mt_http('https://api.kraken.com/0/public/AssetPairs');});
        $tickers=mt_http('https://api.kraken.com/0/public/Ticker');
        return ['provider'=>'Kraken','rows'=>mt_parse_kraken_overview($pairs,$tickers),'collectedAt'=>mt_now(),'sourceUrl'=>'https://docs.kraken.com/api-reference/market-data/get-ticker-information','changeWindow'=>'utc','order'=>'volume','cacheSeconds'=>600];
    });
}
function mt_global(): array {
    if(mt_config()['COINGECKO_DEMO_API_KEY']==='')throw new MTError('COINGECKO_FREE_KEY_REQUIRED',503);
    return mt_cached('cg-global-v140',1200,static function() {
        $data=mt_cg('global')['data']??null;
        if(!is_array($data))throw new MTError('SOURCE_INVALID_RESPONSE');
        $timestamp=$data['updated_at']??null;
        return ['provider'=>'CoinGecko','cap'=>mt_nonnegative($data['total_market_cap']['usd']??null),'volumeUSD24h'=>mt_nonnegative($data['total_volume']['usd']??null),'btcDominance'=>mt_nonnegative($data['market_cap_percentage']['btc']??null),'change24h'=>mt_decimal($data['market_cap_change_percentage_24h_usd']??null),'collectedAt'=>mt_now(),'sourceAt'=>is_numeric($timestamp)&&$timestamp>0&&$timestamp<=time()+60?gmdate('Y-m-d\TH:i:s\Z',(int)$timestamp):null,'sourceUrl'=>'https://www.coingecko.com/'];
    });
}
function mt_parse_fear(array $raw): array {
    if(!empty($raw['metadata']['error']) || !is_array($raw['data']??null) || !$raw['data'])throw new MTError('SOURCE_INVALID_RESPONSE');
    $points=[];$seen=[];
    foreach(array_slice($raw['data'],0,31) as $item) {
        $value=mt_nonnegative($item['value']??null);$time=$item['timestamp']??null;
        if($value===null || (float)$value>100 || !is_numeric($time) || $time<=0 || $time>time()+60 || isset($seen[(string)$time]))throw new MTError('SOURCE_INVALID_RESPONSE');
        $seen[(string)$time]=true;$points[]=['value'=>$value,'at'=>gmdate('Y-m-d\TH:i:s\Z',(int)$time)];
    }
    usort($points,static function($a,$b){return strcmp($a['at'],$b['at']);});return $points;
}
function mt_fear(): array {
    return mt_cached('alternative-fear-v140',3600,static function() {
        $points=mt_parse_fear(mt_http('https://api.alternative.me/fng/?limit=31&format=json'));$last=$points[count($points)-1];
        return ['provider'=>'Alternative.me','value'=>$last['value'],'sourceAt'=>$last['at'],'points'=>$points,'collectedAt'=>mt_now(),'sourceUrl'=>'https://alternative.me/crypto/fear-and-greed-index/'];
    });
}
function mt_overview(): array {
    $primaryError=null;
    try { $market=mt_cg_markets(); } catch(MTError $error) { $primaryError=$error->getMessage();$market=mt_kraken_overview(); }
    try { $global=mt_global(); } catch(MTError $error) { $global=['error'=>$error->getMessage()]; }
    try { $fear=mt_fear(); } catch(MTError $error) { $fear=['error'=>$error->getMessage()]; }
    return $market+['primaryError'=>$primaryError,'global'=>$global,'fear'=>$fear];
}
function mt_history(string $id): array {
    $asset=null; foreach(mt_catalog() as $item) if($item['id']===$id)$asset=$item;
    if (!$asset) throw new MTError('INVALID_ASSET',400);
    return mt_cached('kraken-history-'.$id,600,static function() use($asset) {
        $data=mt_http('https://api.kraken.com/0/public/OHLC?pair='.$asset['pair'].'&interval=60');
        if (!empty($data['error']) || !isset($data['result'])) throw new MTError('SOURCE_INVALID_RESPONSE');
        $series=$data['result'][$asset['result']]??$data['result'][$asset['pair']]??null;
        if (!is_array($series)) throw new MTError('SOURCE_INVALID_RESPONSE');
        $forming=array_pop($series); $cutoff=(int)(floor(time()/3600)*3600); $points=[];
        foreach($series as $candle) {
            if (!is_array($candle) || count($candle)<8) throw new MTError('SOURCE_INVALID_RESPONSE');
            $end=(int)$candle[0]+3600;
            if ($end>$cutoff || $end<$cutoff-8*86400) continue;
            $close=mt_decimal($candle[4]); if($close===null)throw new MTError('SOURCE_INVALID_RESPONSE');
            $points[]=['at'=>gmdate('Y-m-d\TH:i:s\Z',$end),'value'=>$close];
        }
        return ['provider'=>'Kraken','assetId'=>$asset['id'],'points'=>$points,'sourceAt'=>count($points)?$points[count($points)-1]['at']:null,'collectedAt'=>mt_now(),'formingExcluded'=>true,'sourceUrl'=>'https://docs.kraken.com/api-reference/market-data/get-ohlc-data','method'=>'Hourly closed OHLC close; current forming candle excluded.'];
    });
}
function mt_chains(): array {
    return [
        'ethereum'=>['id'=>1,'symbol'=>'ETH','decimals'=>18,'explorer'=>'https://eth.blockscout.com'],
        'base'=>['id'=>8453,'symbol'=>'ETH','decimals'=>18,'explorer'=>'https://base.blockscout.com'],
        'arbitrum'=>['id'=>42161,'symbol'=>'ETH','decimals'=>18,'explorer'=>'https://arbitrum.blockscout.com'],
        'polygon'=>['id'=>137,'symbol'=>'POL','decimals'=>18,'explorer'=>'https://polygon.blockscout.com'],
        'robinhood'=>['id'=>4663,'symbol'=>'ETH','decimals'=>18,'explorer'=>'https://robinhoodchain.blockscout.com'],
    ];
}
function mt_blockscout(string $chain,string $path,array $params=[]): array {
    $chains=mt_chains(); if(!isset($chains[$chain]))throw new MTError('INVALID_CHAIN',400);
    $key=mt_config()['BLOCKSCOUT_API_KEY']; if($key==='')throw new MTError('BLOCKSCOUT_FREE_KEY_REQUIRED',503);
    // Use current unified PRO API, not the deprecated per-instance API.
    mt_limit('blockscout-daily',3000,86400); // 60K credits at the default 20-credit endpoints.
    mt_limit('blockscout-second',3,1);
    $url='https://api.blockscout.com/'.$chains[$chain]['id'].'/api/v2'.$path.($params?'?'.http_build_query($params):'');
    return mt_http($url,null,['Authorization: Bearer '.$key]);
}
function mt_address(string $chain,string $address): string {
    if (isset(mt_chains()[$chain])) { if(!preg_match('/^0x[a-fA-F0-9]{40}$/D',$address))throw new MTError('INVALID_ADDRESS',400); return strtolower($address); }
    if ($chain==='solana') { if(!preg_match('/^[1-9A-HJ-NP-Za-km-z]{32,44}$/D',$address))throw new MTError('INVALID_ADDRESS',400); return $address; }
    if ($chain==='bitcoin') { if(!preg_match('/^(bc1[ac-hj-np-z02-9]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/D',$address))throw new MTError('INVALID_ADDRESS',400); return $address; }
    throw new MTError('INVALID_CHAIN',400);
}
function mt_wallet_cache_ttl(array $data): int {
    return in_array($data['chain']??'',array_merge(array_keys(mt_chains()),['solana']),true) && !empty($data['tokensError']) ? 30 : 120;
}
function mt_wallet(string $chain,string $address): array {
    $address=mt_address($chain,$address);
    return mt_cached('wallet-v160-'.$chain.'-'.$address,120,static function() use($chain,$address) {
        $result=['chain'=>$chain,'address'=>$address,'collectedAt'=>mt_now(),'holdings'=>[],'partial'=>true];
        if(isset(mt_chains()[$chain])) {
            $info=mt_chains()[$chain]; $raw=mt_blockscout($chain,'/addresses/'.$address);
            if(!array_key_exists('coin_balance',$raw))throw new MTError('SOURCE_INVALID_RESPONSE');
            $result['balance']=mt_units($raw['coin_balance'],$info['decimals']); $result['symbol']=$info['symbol'];
            $result['provider']='Blockscout'; $result['sourceUrl']=$info['explorer'].'/address/'.$address;
            $result['block']=$raw['block_number_balance_updated_at']??null; $result['sourceAt']=null;
            try {$tokens=mt_wallet_tokens($chain,$address);$result['holdings']=$tokens['holdings'];$result['tokensNextCursor']=$tokens['tokensNextCursor'];$result['tokensError']=null;$result['partial']=$tokens['partial'];}catch(MTError $error){$result['tokensError']=$error->getMessage();}
        } elseif($chain==='solana') {
            $raw=mt_rpc('https://api.mainnet-beta.solana.com','getBalance',[$address,['commitment'=>'finalized']]);
            $result['balance']=mt_units($raw['result']['value']??'',9); $result['symbol']='SOL'; $result['slot']=$raw['result']['context']['slot']??null;
            $result['sourceAt']=null; $result['provider']='Solana public RPC'; $result['sourceUrl']='https://explorer.solana.com/address/'.$address; try{$tokens=mt_wallet_tokens($chain,$address);$result['holdings']=$tokens['holdings'];$result['tokensSlots']=$tokens['slots'];$result['tokensError']=null;$result['partial']=$tokens['partial'];}catch(MTError $error){$result['tokensError']=$error->getMessage();}
        } else {
            $raw=mt_http('https://mempool.space/api/address/'.$address); $stats=$raw['chain_stats']??null;
            if(!is_array($stats))throw new MTError('SOURCE_INVALID_RESPONSE');
            $balance=(int)$stats['funded_txo_sum']-(int)$stats['spent_txo_sum'];
            $result['balance']=mt_units((string)$balance,8); $result['symbol']='BTC'; $result['txCount']=$stats['tx_count']??null;
            $result['sourceAt']=null; $result['provider']='mempool.space'; $result['sourceUrl']='https://mempool.space/address/'.$address; $result['tokensError']='CONFIRMED_UTXO_BALANCE_ONLY';
        }
        return $result;
    },'mt_wallet_cache_ttl');
}
function mt_encode_cursor($params): ?string {
    if(!is_array($params)||!$params)return null;
    unset($params['key'],$params['apikey'],$params['items_count']);
    return rtrim(strtr(base64_encode(json_encode($params)), '+/', '-_'),'=');
}
function mt_cursor(string $cursor): array {
    if($cursor==='')return [];
    if(strlen($cursor)>1200 || !preg_match('/^[A-Za-z0-9_-]+$/D',$cursor))throw new MTError('INVALID_CURSOR',400);
    $params=json_decode((string)base64_decode(strtr($cursor,'-_','+/'),true),true);
    if(!is_array($params)||count($params)>10)throw new MTError('INVALID_CURSOR',400);
    foreach($params as $key=>$value) {
        if(!in_array($key,['block_number','index','hash','inserted_at','value','fee','transaction_index','token_name','token_type','token_value','id','fiat_value','batch_log_index','batch_block_hash','batch_transaction_hash','index_in_batch'],true)||(!is_string($value)&&!is_int($value)&&$value!==null)||strlen((string)$value)>180)throw new MTError('INVALID_CURSOR',400);
    }
    return $params;
}
function mt_transactions(string $chain,string $address='',string $cursor=''): array {
    if($address!=='')$address=mt_address($chain,$address);
    if($address==='' && !isset(mt_chains()[$chain]))throw new MTError('ADDRESS_REQUIRED',400);
    return mt_cached('transactions-'.$chain.'-'.$address.'-'.$cursor,60,static function() use($chain,$address,$cursor) {
        $result=['chain'=>$chain,'address'=>$address,'collectedAt'=>mt_now(),'rows'=>[],'nextCursor'=>null];
        if(isset(mt_chains()[$chain])) {
            $info=mt_chains()[$chain]; $path=$address!==''?'/addresses/'.$address.'/transactions':'/transactions';
            $raw=mt_blockscout($chain,$path,mt_cursor($cursor));
            if(!is_array($raw['items']??null))throw new MTError('SOURCE_INVALID_RESPONSE');
            foreach(array_slice($raw['items'],0,50) as $row) {
                $value=mt_units($row['value']??'',$info['decimals']);
                $result['rows'][]=['id'=>$row['hash']??'','at'=>$row['timestamp']??null,'from'=>$row['from']['hash']??null,'to'=>$row['to']['hash']??null,'quantity'=>$value,'symbol'=>$info['symbol'],'usdValue'=>null,'status'=>($row['status']??null)==='ok'?'confirmed':(($row['status']??null)==='error'?'failed':'unknown'),'url'=>$info['explorer'].'/tx/'.($row['hash']??''),'method'=>$row['method']??null];
            }
            $result['nextCursor']=mt_encode_cursor($raw['next_page_params']??null); $result['provider']='Blockscout'; $result['sourceUrl']=$info['explorer'];
        } elseif($chain==='solana') {
            if($cursor!==''&&!preg_match('/^[1-9A-HJ-NP-Za-km-z]{64,88}$/D',$cursor))throw new MTError('INVALID_CURSOR',400);
            $options=['limit'=>25,'commitment'=>'finalized']; if($cursor!=='')$options['before']=$cursor;
            $raw=mt_rpc('https://api.mainnet-beta.solana.com','getSignaturesForAddress',[$address,$options]);
            if(!is_array($raw['result']))throw new MTError('SOURCE_INVALID_RESPONSE');
            foreach($raw['result'] as $row) $result['rows'][]=['id'=>$row['signature'],'at'=>isset($row['blockTime'])?gmdate('Y-m-d\TH:i:s\Z',(int)$row['blockTime']):null,'from'=>null,'to'=>null,'quantity'=>null,'usdValue'=>null,'symbol'=>'SOL','status'=>empty($row['err'])?'confirmed':'failed','url'=>'https://explorer.solana.com/tx/'.$row['signature']];
            $result['nextCursor']=count($raw['result'])===25?$raw['result'][24]['signature']:null; $result['provider']='Solana public RPC'; $result['sourceUrl']='https://solana.com/docs/rpc/http/getsignaturesforaddress';
        } else {
            if($cursor!==''&&!preg_match('/^[a-f0-9]{64}$/D',$cursor))throw new MTError('INVALID_CURSOR',400);
            $raw=mt_http('https://mempool.space/api/address/'.$address.'/txs/chain'.($cursor!==''?'/'.$cursor:''));
            foreach(array_slice($raw,0,25) as $row) $result['rows'][]=['id'=>$row['txid'],'at'=>isset($row['status']['block_time'])?gmdate('Y-m-d\TH:i:s\Z',(int)$row['status']['block_time']):null,'from'=>null,'to'=>null,'quantity'=>null,'usdValue'=>null,'symbol'=>'BTC','status'=>!empty($row['status']['confirmed'])?'confirmed':'unknown','url'=>'https://mempool.space/tx/'.$row['txid']];
            $result['nextCursor']=count($raw)===25?$raw[24]['txid']:null; $result['provider']='mempool.space'; $result['sourceUrl']='https://mempool.space/docs/api/rest';
        }
        $result['scope']='One page of indexed native transactions, not all token transfers or full wallet history. Transfers do not establish trades. USD valuation not provided.';
        return $result;
    });
}
function mt_dex(string $query): array {
    if(strlen($query)<2 || strlen($query)>100 || !preg_match('/^[a-zA-Z0-9 .:_-]+$/D',$query))throw new MTError('INVALID_QUERY',400);
    return mt_cached('dex-v113-'.strtolower($query),300,static function() use($query) {
        $raw=mt_http('https://api.dexscreener.com/latest/dex/search?q='.rawurlencode($query));
        if(!array_key_exists('pairs',$raw))throw new MTError('SOURCE_INVALID_RESPONSE');
        $rows=[];
        foreach(array_slice($raw['pairs']??[],0,30) as $pair) {
            $created=$pair['pairCreatedAt']??null;
            $createdAt=is_int($created)&&$created>0&&$created<=time()*1000?gmdate('Y-m-d\TH:i:s\Z',intdiv($created,1000)):null;
            $rows[]=['chain'=>$pair['chainId']??'','dex'=>$pair['dexId']??'','pair'=>$pair['pairAddress']??'','name'=>$pair['baseToken']['name']??'','symbol'=>$pair['baseToken']['symbol']??'','contract'=>$pair['baseToken']['address']??'','quoteSymbol'=>$pair['quoteToken']['symbol']??'','price'=>mt_decimal($pair['priceUsd']??null),'createdAt'=>$createdAt,'change1h'=>mt_decimal($pair['priceChange']['h1']??null),'change6h'=>mt_decimal($pair['priceChange']['h6']??null),'change24h'=>mt_decimal($pair['priceChange']['h24']??null),'liquidity'=>mt_decimal($pair['liquidity']['usd']??null),'volume'=>mt_decimal($pair['volume']['h24']??null),'sourceAt'=>null,'url'=>$pair['url']??''];
        }
        return ['rows'=>$rows,'provider'=>'DEX Screener','sourceUrl'=>'https://docs.dexscreener.com/api/reference','collectedAt'=>mt_now(),'scope'=>'Search results by pair and contract. Symbols can collide. Not a verified meme classification or global valuation.'];
    });
}
function mt_robinhood(): array {
    return mt_cached('robinhood-network',60,static function() {
        $url='https://rpc.mainnet.chain.robinhood.com'; $id=mt_rpc($url,'eth_chainId',[])['result'];
        if(strtolower((string)$id)!=='0x1237')throw new MTError('NETWORK_ID_MISMATCH');
        $block=mt_rpc($url,'eth_getBlockByNumber',['latest',false])['result'];
        if(!is_array($block)||!isset($block['number'],$block['timestamp']))throw new MTError('SOURCE_INVALID_RESPONSE');
        return ['provider'=>'Robinhood public mainnet RPC','chainId'=>4663,'number'=>hexdec($block['number']),'sourceAt'=>gmdate('Y-m-d\TH:i:s\Z',hexdec($block['timestamp'])),'collectedAt'=>mt_now(),'transactions'=>count($block['transactions']??[]),'sourceUrl'=>'https://docs.robinhood.com/chain/connecting/','explorer'=>'https://robinhoodchain.blockscout.com','scope'=>'Latest block; public RPC is rate limited. No signing or payments.'];
    });
}
function mt_stocks(): array {
    $config=mt_config();if($config['DATA_USE']!=='private')throw new MTError('PRIVATE_USE_REQUIRED',503);$key=$config['ALPHA_VANTAGE_API_KEY']; if($key==='')throw new MTError('ALPHA_VANTAGE_FREE_KEY_REQUIRED',503);
    $companies=['NVDA'=>'NVIDIA','MSFT'=>'Microsoft','GOOGL'=>'Alphabet','AMD'=>'AMD','AMZN'=>'Amazon']; $rows=[];
    foreach($companies as $symbol=>$name) {
        try {
            $quote=mt_cached('av-v160-'.$symbol.'-'.gmdate('Y-m-d'),86400,static function() use($symbol,$key) {
                mt_limit('alphavantage-daily',20,86400);
                $raw=mt_http('https://www.alphavantage.co/query?'.http_build_query(['function'=>'GLOBAL_QUOTE','symbol'=>$symbol,'apikey'=>$key]));
                if(isset($raw['Information'])||isset($raw['Note']))throw new MTError('SOURCE_RATE_LIMIT',429);
                $q=$raw['Global Quote']??[];
                if(($q['01. symbol']??null)!==$symbol || !preg_match('/^\d{4}-\d{2}-\d{2}$/D',$q['07. latest trading day']??''))throw new MTError('SOURCE_INVALID_RESPONSE');
                $price=mt_nonnegative($q['05. price']??null);if($price===null)throw new MTError('SOURCE_INVALID_RESPONSE');return ['price'=>$price,'change'=>mt_decimal(rtrim($q['10. change percent']??'','%')),'tradingDay'=>$q['07. latest trading day'],'collectedAt'=>mt_now()];
            });
            $rows[]=array_merge(['symbol'=>$symbol,'name'=>$name,'error'=>null],$quote);
        } catch(MTError $e) { $rows[]=['symbol'=>$symbol,'name'=>$name,'price'=>null,'change'=>null,'tradingDay'=>null,'error'=>$e->getMessage(),'collectedAt'=>mt_now()]; }
    }
    $failed=count(array_filter($rows,static function($row){return $row['error']!==null;}));if($failed===count($rows))throw new MTError('ALPHA_VANTAGE_ALL_QUOTES_FAILED',503);
    return ['partial'=>$failed>0,'failed'=>$failed,'provider'=>'Alpha Vantage','rows'=>$rows,'collectedAt'=>mt_now(),'sourceUrl'=>'https://www.alphavantage.co/documentation/#latestprice','use'=>'private','scope'=>'Personal research only. End-of-day quotes, change against previous trading close, USD. Editorial selection of companies with AI exposure; not pure AI stocks.'];
}
function mt_status(): array {
    $config=mt_config();$trackedCount=null;$trackedError=null;try{$trackedCount=count(mt_tracked_wallets()['rows']);}catch(MTError $error){$trackedError=$error->getMessage();}
    return ['version'=>'3.0.0','php'=>PHP_VERSION,'curl'=>function_exists('curl_init'),'cacheWritable'=>is_writable(mt_cache_dir()),'configured'=>['defillama'=>true,'coinpaprika'=>true,'binance'=>true,'geckoterminal'=>true,'goplus'=>true,'hyperliquid'=>true,'fred'=>$config['FRED_API_KEY']!=='','etherscan'=>$config['ETHERSCAN_API_KEY']!=='','coingecko'=>$config['COINGECKO_DEMO_API_KEY']!=='','alternative'=>true,'sec'=>true,'gdelt'=>true,'community'=>true,'pons'=>true,'localModel'=>$config['LLM_MODEL']!=='','snapshots'=>$config['DATA_DIR']!=='','kraken'=>true,'dexscreener'=>true,'solana'=>true,'bitcoin'=>true,'robinhood'=>true,'blockscout'=>$config['BLOCKSCOUT_API_KEY']!=='','stocks'=>$config['DATA_USE']==='private'&&$config['ALPHA_VANTAGE_API_KEY']!=='','mcp'=>strlen($config['MCP_TOKEN'])>=32],'collectedAt'=>mt_now(),'privateHostAuthRequired'=>$config['PRIVATE_HOST_AUTH_REQUIRED']!=='0','privateHostAuthenticated'=>!empty($_SERVER['REMOTE_USER'])||!empty($_SERVER['REDIRECT_REMOTE_USER']),'dataAccessAllowed'=>mt_private_request_allowed($_SERVER,$config),'dataUse'=>$config['DATA_USE'],'configuredTrackedWallets'=>$trackedCount,'trackedWalletsError'=>$trackedError,'scope'=>'Configuration check only. A provider is not healthy until a request succeeds.'];
}
function mt_dispatch(string $action,array $params): array {
    switch($action) {
        case 'status':return mt_status();
        case 'lab':return lab_observe($params);
        case 'monitor_transfers':return lab_transfers($params['chain']??'', $params['address']??'');
        case 'markets':return mt_markets();
        case 'asset_markets':return mt_asset_markets();
        case 'overview':return mt_overview();
        case 'fear':return mt_fear();
        case 'history':return mt_history((string)($params['asset']??''));
        case 'meme_markets':return mt_meme_markets();
        case 'company_financials':return mt_company_financials((string)($params['symbol']??'NVDA'));
        case 'token_quotes':return mt_token_quotes((string)($params['chain']??''),(string)($params['contracts']??''));
        case 'wallet_collections':return mt_wallet_collections((string)($params['chain']??''),(string)($params['address']??''),(string)($params['cursor']??''));
        case 'chain_status':return mt_chain_status((string)($params['chain']??''));
        case 'dex':return mt_dex((string)($params['q']??'PEPE'));
        case 'wallet':return mt_wallet((string)($params['chain']??''),(string)($params['address']??''));
        case 'transactions':return mt_transactions((string)($params['chain']??'ethereum'),(string)($params['address']??''),(string)($params['cursor']??''));
        case 'robinhood':return mt_robinhood();
        case 'stocks':return mt_stocks();
        case 'stock_history':return mt_stock_history((string)($params['symbol']??'NVDA'));
        case 'wallet_tokens':return mt_wallet_tokens((string)($params['chain']??''),(string)($params['address']??''),(string)($params['cursor']??''));
        case 'token_quote':return mt_token_quote((string)($params['chain']??''),(string)($params['contract']??''));
        case 'token_transfers':return mt_token_transfers((string)($params['chain']??'ethereum'),(string)($params['address']??''),(string)($params['cursor']??''));
        case 'solana_detail':return mt_solana_detail((string)($params['signature']??''),(string)($params['address']??''));
        case 'news_diagnostics':return mt_news_diagnostics((string)($params['topic']??'crypto'));
        case 'community_news':return mt_community_news((string)($params['topic']??'crypto'));
        case 'news':return mt_news((string)($params['topic']??'crypto'));
        case 'daily_history':return mt_daily_history((string)($params['asset']??'bitcoin'));
        case 'breadth':return mt_breadth(($params['collect']??'0')==='1');
        case 'pons_trades':return mt_pons_trades((string)($params['token']??''),(string)($params['address']??''));
        case 'pons':return mt_pons((string)($params['before']??''));
        case 'tracked_wallets':return mt_tracked_wallets();
        case 'snapshot':return mt_snapshot((string)($params['id']??''));
        case 'research_answer':return mt_research_answer((string)($params['q']??''),(string)($params['lang']??'en'));
        default:throw new MTError('UNKNOWN_ACTION',400);
    }
}

require_once __DIR__.'/integrations.php';
require_once __DIR__.'/lab.php';

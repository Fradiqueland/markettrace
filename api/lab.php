<?php
declare(strict_types=1);
// Only normalized public observations leave the adapter. Never proxy user URLs.
function lab_num($x): ?float {
    return is_numeric($x) && is_finite((float)$x) ? (float)$x : null;
}
function lab_candles(array $raw,string $venue,int $interval,int $now): array {
    if($venue==='Kraken'){
        if(!empty($raw['error'])||!is_array($raw['result']??null))throw new MTError('SOURCE_INVALID_RESPONSE');
        $raw=$raw['result'];unset($raw['last']);$raw=reset($raw);
        if(!is_array($raw))throw new MTError('SOURCE_INVALID_RESPONSE');
        array_pop($raw);
    }
    $points=[];
    foreach($raw as $c){
        if(!is_array($c)||!isset($c[0],$c[4]))continue;
        $t=(int)($venue==='Kraken'?$c[0]:$c[0]/1000);
        if($t<=0||$t+$interval*60>$now)continue;
        $v=array_map('lab_num',[$c[1]??null,$c[2]??null,$c[3]??null,$c[4],$c[$venue==='Kraken'?6:5]??null]);
        if(in_array(null,$v,true)||min(array_slice($v,0,4))<=0||$v[4]<0||$v[1]<max($v[0],$v[3])||$v[2]>min($v[0],$v[3]))continue;
        $points[$t]=[$t,...$v];
    }
    ksort($points);$points=array_slice(array_values($points),-240);
    if(!$points)throw new MTError('SOURCE_INVALID_RESPONSE');
    return $points;
}
function lab_observe(array $params): array {
    $kind=$params['kind']??'';$id=$params['asset']??'bitcoin';$interval=(int)($params['minutes']??60);
    $asset=array_column(mt_catalog(),null,'id')[$id]??null;
    $contract=strtolower($params['contract']??'');
    $sources=['kraken'=>'Kraken','binance'=>'Binance','chains'=>'DefiLlama','stable'=>'DefiLlama','pools'=>'GeckoTerminal','perps'=>'Hyperliquid','security'=>'GoPlus','verified'=>'Etherscan','macro'=>'FRED','ticker'=>'CoinPaprika'];
    if(!isset($sources[$kind]))throw new MTError('INVALID_SOURCE',400);
    $key=$kind;
    if(in_array($kind,['kraken','binance','ticker'],true)){
        if(!$asset||!in_array((string)($params['minutes']??60),['15','60','240','1440'],true)||!in_array($interval,[15,60,240,1440],true))throw new MTError('INVALID_MARKET',400);
        $key.='-'.$id.($kind==='ticker'?'':'-'.$interval);
    }
    if(in_array($kind,['security','verified'],true)){
        if(!preg_match('/^0x[a-f0-9]{40}$/D',$contract))throw new MTError('INVALID_CONTRACT',400);
        $key.='-'.$contract;
    }
    $config=mt_config();
    foreach(['macro'=>'FRED_API_KEY','verified'=>'ETHERSCAN_API_KEY'] as $k=>$setting)
        if($kind===$k&&trim($config[$setting])==='')throw new MTError($setting.'_REQUIRED',503);
    return mt_cached('lab-300-'.$key,match($kind){'macro'=>21600,'verified','security','chains','stable'=>1800,default=>300},static function()use($kind,$id,$interval,$asset,$contract,$sources,$config){
        $rows=[];$extra=[];$provider=$sources[$kind];
        switch($kind){
        case 'kraken':case 'binance':
            $bin=$kind==='binance';$pair=$bin?$asset['symbol'].'USDT':$asset['pair'];
            $period=[15=>'15m',60=>'1h',240=>'4h',1440=>'1d'][$interval];
            $url=$bin?'https://data-api.binance.vision/api/v3/klines?symbol='.$pair.'&interval='.$period.'&limit=241':'https://api.kraken.com/0/public/OHLC?pair='.$pair.'&interval='.$interval;
            $rows=lab_candles(mt_http($url),$provider,$interval,time());$extra=['pair'=>$pair,'minutes'=>$interval];break;
        case 'chains':
            $url='https://api.llama.fi/v2/chains';$raw=mt_http($url);
            foreach($raw as $r)if(isset($r['name'])&&is_numeric($r['tvl']??null))$rows[]=[substr((string)$r['name'],0,70),lab_num($r['tvl'])];
            usort($rows,fn($a,$b)=>$b[1]<=>$a[1]);$rows=array_slice($rows,0,30);break;
        case 'stable':
            $url='https://stablecoins.llama.fi/stablecoins?includePrices=true';$raw=mt_http($url);
            foreach(($raw['peggedAssets']??[]) as $r)if(isset($r['symbol'],$r['circulating']['peggedUSD']))$rows[]=[substr((string)$r['symbol'],0,30),lab_num($r['circulating']['peggedUSD']),lab_num($r['price']??null)];
            usort($rows,fn($a,$b)=>$b[1]<=>$a[1]);$rows=array_slice($rows,0,30);break;
        case 'perps':
            $url='https://api.hyperliquid.xyz/info';$raw=mt_http($url,['type'=>'metaAndAssetCtxs']);
            foreach(($raw[0]['universe']??[]) as $i=>$a){
                $r=$raw[1][$i]??null;if(!$r||!isset($a['name'])||!empty($a['isDelisted']))continue;
                $rows[]=[substr((string)$a['name'],0,40),lab_num($r['markPx']??null),lab_num($r['funding']??null),lab_num($r['openInterest']??null),lab_num($r['dayNtlVlm']??null)];
            }
            usort($rows,fn($a,$b)=>$b[4]<=>$a[4]);$rows=array_slice($rows,0,40);break;
        case 'pools':
            $url='https://api.geckoterminal.com/api/v2/networks/eth/new_pools';$raw=mt_http($url);
            foreach(array_slice($raw['data']??[],0,20) as $pool){
                $r=$pool['attributes']??[];$token=$pool['relationships']['base_token']['data']['id']??'';
                if(!preg_match('/^eth_(0x[a-f0-9]{40})$/iD',$token,$m)||empty($r['name']))continue;
                $rows[]=[substr($r['name'],0,80),lab_num($r['reserve_in_usd']??null),lab_num($r['volume_usd']['h1']??null),lab_num($r['volume_usd']['h24']??null),mt_source_time($r['pool_created_at']??null),strtolower($m[1])];
            }break;
        case 'ticker':
            $ticker=strtolower($asset['symbol']).'-'.($id==='xrp'?'xrp':$id);
            $url='https://api.coinpaprika.com/v1/tickers/'.$ticker;$r=mt_http($url);$q=$r['quotes']['USD']??[];
            if(($r['id']??null)===$ticker&&isset($q['price']))$rows[]=[$asset['symbol'],lab_num($q['price']),lab_num($q['volume_24h']??null),lab_num($q['percent_change_24h']??null),mt_source_time($r['last_updated']??null)];break;
        case 'macro':
            $url='https://fred.stlouisfed.org/series/FEDFUNDS';
            $raw=mt_http('https://api.stlouisfed.org/fred/series/observations?series_id=FEDFUNDS&file_type=json&sort_order=desc&limit=24&api_key='.rawurlencode($config['FRED_API_KEY']));
            foreach(($raw['observations']??[]) as $o)if(isset($o['date']))$rows[]=[$o['date'],lab_num($o['value']??null)];break;
        case 'verified':
            $url='https://etherscan.io/address/'.$contract.'#code';
            $raw=mt_http('https://api.etherscan.io/v2/api?chainid=1&module=contract&action=getsourcecode&address='.$contract.'&apikey='.rawurlencode($config['ETHERSCAN_API_KEY']));
            if(($raw['status']??'')!=='1'||!isset($raw['result'][0]['SourceCode']))throw new MTError('ETHERSCAN_UNAVAILABLE');
            $r=$raw['result'][0];$rows[]=[substr($r['ContractName']??'',0,100),trim($r['SourceCode'])!==''?1:0,substr($r['CompilerVersion']??'',0,90),$r['Proxy']??null];break;
        case 'security':
            $url='https://api.gopluslabs.io/api/v1/token_security/1?contract_addresses='.$contract;
            $raw=mt_http($url);$r=$raw['result'][$contract]??null;
            if(!is_array($r)||!$r)throw new MTError('NO_SECURITY_REPORT');
            foreach(['is_honeypot','cannot_sell_all','is_mintable','is_proxy','is_open_source','holder_count','buy_tax','sell_tax'] as $field)$rows[]=[$field,lab_num($r[$field]??null)];
            $shares=[];foreach(array_slice($r['holders']??[],0,10) as $h){$p=lab_num($h['percent']??null);if($p!==null&&$p>=0&&$p<=1)$shares[]=$p;}
            $rows[]=['holders',$shares?array_sum($shares):null,count($shares)];break;
        }
        if(!$rows)throw new MTError('NO_OBSERVATIONS');
        return ['provider'=>$provider,'sourceUrl'=>$url,'collectedAt'=>mt_now(),'rows'=>$rows]+$extra;
    });
}

// Narrow fallback only for the unfiltered first page; never alter a wallet query.
function lab_transfers(string $chain,string $address):array {
    if($address!=='')return mt_token_transfers($chain,$address);
    $usdc=['ethereum'=>'0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48','arbitrum'=>'0xaf88d065e77c8cc2239327c5edb3a432268e5831','base'=>'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913','polygon'=>'0x3c499c542cef5e3811e1192ce70d8cc03d5c3359'];
    if(!isset($usdc[$chain]))throw new MTError('INVALID_CHAIN',400);
    try{return mt_token_transfers($chain,'');}
    catch(MTError $err){
        if(!in_array($err->getMessage(),['SOURCE_HTTP_500','SOURCE_HTTP_502','SOURCE_HTTP_503','SOURCE_HTTP_504','SOURCE_INVALID_RESPONSE'],true))throw $err;
        $failure=$err->getMessage();
    }
    return lab_usdc($chain,$usdc[$chain],$failure);
}
function lab_usdc(string $chain,string $contract,string $failure):array {
    return mt_cached('monitor-usdc-'.$chain,120,static function()use($chain,$contract,$failure){
        $raw=mt_blockscout($chain,'/tokens/'.$contract.'/transfers');
        $rows=array_values(array_filter(mt_parse_token_transfers($raw,$chain),fn($r)=>$r['contract']===$contract));
        return ['provider'=>'Blockscout · USDC','sourceUrl'=>mt_chains()[$chain]['explorer'].'/token/'.$contract,'collectedAt'=>mt_now(),'fallback'=>$failure,'rows'=>$rows,'scope'=>'USDC only · first page','chain'=>$chain];
    });
}

<?php
declare(strict_types=1);
ini_set('display_errors','0');
@set_time_limit(60);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
require __DIR__.'/engine.php';
$id=null;
try {
    $config=mt_config(); $token=$config['MCP_TOKEN'];
    if(strlen($token)<32)throw new MTError('MCP_DISABLED',503);
    $auth=$_SERVER['HTTP_AUTHORIZATION']??$_SERVER['REDIRECT_HTTP_AUTHORIZATION']??'';
    $custom=$_SERVER['HTTP_X_MARKETTRACE_MCP_TOKEN']??'';
    if(!hash_equals('Bearer '.$token,$auth)&&!(str_starts_with($auth,'Basic ')&&hash_equals($token,$custom)))throw new MTError('UNAUTHORIZED',401);
    if(isset($_SERVER['HTTP_ORIGIN'])) {
        $expected='https://'.($_SERVER['HTTP_HOST']??'');
        if(strcasecmp(rtrim($_SERVER['HTTP_ORIGIN'],'/'),$expected)!==0)throw new MTError('ORIGIN_NOT_ALLOWED',403);
    }
    if(($_SERVER['REQUEST_METHOD']??'GET')!=='POST'){header('Allow: POST');throw new MTError('METHOD_NOT_ALLOWED',405);}
    if((int)($_SERVER['CONTENT_LENGTH']??0)>8192)throw new MTError('REQUEST_TOO_LARGE',413);
    $raw=file_get_contents('php://input',false,null,0,8193);
    if(strlen((string)$raw)>8192)throw new MTError('REQUEST_TOO_LARGE',413);
    $request=json_decode((string)$raw,true);
    if(json_last_error()!==JSON_ERROR_NONE)throw new MTError('PARSE_ERROR',400);
    if(!is_array($request)||($request['jsonrpc']??null)!=='2.0'||!is_string($request['method']??null))throw new MTError('INVALID_REQUEST',400);
    $id=$request['id']??null;
    if($id!==null&&!is_int($id)&&!is_string($id))throw new MTError('INVALID_REQUEST',400);
    mt_limit('mcp-visitor-'.($_SERVER['REMOTE_ADDR']??'local'),20,60);
    $method=$request['method'];
    if(strpos($method,'notifications/')===0) { http_response_code(204); exit; }
    if($id===null)throw new MTError('INVALID_REQUEST',400);
    if($method==='initialize') {
        $version=$request['params']['protocolVersion']??'';
        if(!in_array($version,['2025-03-26','2025-06-18'],true))$version='2025-06-18';
        $result=['protocolVersion'=>$version,'capabilities'=>['tools'=>['listChanged'=>false]],'serverInfo'=>['name'=>'MarketTrace','version'=>'3.0.0'],'instructions'=>'Read-only private research summaries; no trading or signing. Third-party sources can fail or be rate limited.'];
    } elseif($method==='ping') $result=(object)[];
    elseif($method==='tools/list') {
        $result=['tools'=>[
            ['name'=>'market_summary','description'=>'Read-only summary of the integrated Kraken USD spot markets. Source time for Ticker is unknown.','annotations'=>['readOnlyHint'=>true,'destructiveHint'=>false,'openWorldHint'=>true],'inputSchema'=>['type'=>'object','properties'=>(object)[],'additionalProperties'=>false]],
            ['name'=>'wallet_overview','description'=>'Partial native wallet balance summary from a public chain provider. Not a portfolio valuation.','annotations'=>['readOnlyHint'=>true,'destructiveHint'=>false,'openWorldHint'=>true],'inputSchema'=>['type'=>'object','properties'=>['chain'=>['type'=>'string','enum'=>['ethereum','base','arbitrum','polygon','robinhood','bitcoin','solana']],'address'=>['type'=>'string','maxLength'=>100]],'required'=>['chain','address'],'additionalProperties'=>false]],
        ]];
    } elseif($method==='tools/call') {
        $params=$request['params']??[]; $name=$params['name']??''; $args=$params['arguments']??[];
        if(!is_array($args))throw new MTError('INVALID_PARAMS',400);
        try {
            if($name==='market_summary') {
                if($args)throw new MTError('INVALID_PARAMS',400);
                $data=mt_markets(); $text='Kraken USD spot research snapshot collected '.$data['collectedAt'].'. Last trade timestamps are not provided. ';
                foreach($data['rows'] as $row)$text.=$row['symbol'].': '.($row['price']??'unavailable').' USD. ';
                $text.='Coverage: one venue, no global cap, social sentiment, prediction or recommendation. Source: '.$data['sourceUrl'];
            } elseif($name==='wallet_overview') {
                if(array_diff(array_keys($args),['chain','address'])||!is_string($args['chain']??null)||!is_string($args['address']??null))throw new MTError('INVALID_PARAMS',400);
                $data=mt_wallet($args['chain'],$args['address']);
                $text=$data['chain'].' public address '.$data['address'].': native balance '.($data['balance']??'unavailable').' '.$data['symbol'].'. Collected '.$data['collectedAt'].'. Partial coverage; excludes NFTs, DeFi and USD valuation. Source: '.$data['sourceUrl'];
            } else throw new MTError('UNKNOWN_TOOL',400);
            $result=['content'=>[['type'=>'text','text'=>$text]],'isError'=>false];
        } catch(MTError $e) { $result=['content'=>[['type'=>'text','text'=>$e->getMessage()]],'isError'=>true]; }
    } else {
        echo json_encode(['jsonrpc'=>'2.0','id'=>$id,'error'=>['code'=>-32601,'message'=>'Method not found']]); exit;
    }
    echo json_encode(['jsonrpc'=>'2.0','id'=>$id,'result'=>$result],JSON_UNESCAPED_SLASHES|JSON_INVALID_UTF8_SUBSTITUTE|JSON_THROW_ON_ERROR);
} catch(MTError $e) {
    http_response_code($e->http); if($e->http===401)header('WWW-Authenticate: Bearer');
    $code=['PARSE_ERROR'=>-32700,'INVALID_REQUEST'=>-32600,'INVALID_PARAMS'=>-32602][$e->getMessage()]??-32000;
    echo json_encode(['jsonrpc'=>'2.0','id'=>$id,'error'=>['code'=>$code,'message'=>$e->getMessage()]]);
} catch(Throwable $e) {
    http_response_code(500); echo json_encode(['jsonrpc'=>'2.0','id'=>$id,'error'=>['code'=>-32603,'message'=>'Internal error']]);
}

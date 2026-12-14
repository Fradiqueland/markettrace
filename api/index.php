<?php
declare(strict_types=1);
ini_set('display_errors','0');
@set_time_limit(60);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
require __DIR__.'/engine.php';
try {
    if(($_SERVER['REQUEST_METHOD']??'GET')!=='GET')throw new MTError('METHOD_NOT_ALLOWED',405);
    foreach($_GET as $value)if(!is_string($value))throw new MTError('INVALID_PARAMETER',400);
    $action=$_GET['action']??'status';
    if(!mt_api_cross_site_allowed($_SERVER,$action))throw new MTError('CROSS_SITE_REQUEST',403);
    if($action!=='status'&&!mt_private_request_allowed($_SERVER,mt_config()))throw new MTError('PRIVATE_HOST_AUTH_REQUIRED',403);
    mt_limit('visitors-'.($_SERVER['REMOTE_ADDR']??'local'),40,60);
    $data=mt_dispatch($action,$_GET);
    echo json_encode(['ok'=>true,'data'=>$data],JSON_UNESCAPED_SLASHES|JSON_INVALID_UTF8_SUBSTITUTE|JSON_THROW_ON_ERROR);
} catch(MTError $e) {
    http_response_code(mt_api_error_status($action??'',$e->http)); echo json_encode(['ok'=>false,'error'=>$e->getMessage(),'errorStatus'=>$e->http,'collectedAt'=>mt_now()]);
} catch(Throwable $e) {
    http_response_code(500); echo json_encode(['ok'=>false,'error'=>'SERVER_ERROR','collectedAt'=>mt_now()]);
}

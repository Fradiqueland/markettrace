<?php
declare(strict_types=1);
// Optional one-shot CLI collection. Not deployed in the public ZIP. No daemon.
if(PHP_SAPI!=='cli'){http_response_code(403);exit;}
require __DIR__.'/../api/engine.php';
$result=['application'=>'MarketTrace','version'=>'1.6.3','ranAt'=>mt_now(),'results'=>[]];
foreach(['stocks'=>static function(){return mt_stocks();},'news'=>static function(){return mt_news('crypto');},'breadth'=>static function(){return mt_breadth(true);}] as $name=>$fn){try{$data=$fn();$result['results'][$name]=!empty($data['partial'])?'PARTIAL':'OK';if($name==='breadth'){$result['results']['breadth-coverage']=($data['covered']??0).'/'.($data['target']??0);$result['results']['breadth-errors']=array_values(array_filter(array_merge([$data['benchmarkError']??null],array_column($data['rows']??[],'error'))));}}catch(MTError $e){$result['results'][$name]=$e->getMessage();}}
try{foreach(mt_tracked_wallets()['rows'] as $wallet){try{mt_snapshot($wallet['id']);$result['results']['wallet-'.$wallet['id']]='OK';}catch(MTError $e){$result['results']['wallet-'.$wallet['id']]=$e->getMessage();}}}catch(MTError $e){$result['results']['watchlist']=$e->getMessage();}
echo json_encode($result,JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES).PHP_EOL;

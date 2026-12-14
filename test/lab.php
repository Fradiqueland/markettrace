<?php
declare(strict_types=1);
require __DIR__.'/../api/engine.php';
function expect_lab($value):void{if(!$value)throw new RuntimeException('Unexpected result');}
$rows=[[900,'10','15','9','11','10','32'],[1800,'11','12','9','10','10','50']];
$k=lab_candles(['result'=>['XXBTZUSD'=>$rows,'last'=>1800]],'Kraken',15,3600);
expect_lab(count($k)===1 && $k[0][5]===32.0);
$b=lab_candles([[900000,10,15,9,11,32],[1800000,11,12,9,10,50]],'Binance',15,2300);
expect_lab($k===$b);
foreach([['kind'=>'bad'],['kind'=>'security','contract'=>'hello'],['kind'=>'binance','asset'=>'zz'],['kind'=>'kraken','minutes'=>'7']] as $p){
    try{lab_observe($p);throw new RuntimeException('Invalid query passed');}catch(MTError $e){expect_lab($e->http===400);}
}
expect_lab(!mt_entity_exchange(['name'=>'exchange']));
expect_lab(mt_entity_exchange(['public_tags'=>[['label'=>'Exchange','display_name'=>'Example']]]));
try {lab_transfers('bad','');throw new RuntimeException('Unexpected chain');}catch(MTError $e){expect_lab($e->http===400);}
expect_lab(mt_api_error_status('lab',502)===200);
echo "Lab checks passed\n";

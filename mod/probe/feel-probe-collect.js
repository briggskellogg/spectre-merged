// Stops the feel probe (releasing any test input) and returns what it recorded.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const t=global.feelProbe;
 if(!t)return JSON.stringify({collected:false,error:'No feel probe in this script context'});
 t.stop('collected');
 return JSON.stringify({collected:true,cfg:t.cfg,stopReason:t.stopReason,ended:t.ended,dummy:t.dummy,weapon:t.weapon,inputs:t.inputs,events:t.events,errors:t.errors,columns:t.columns,rows:t.rows});
})();

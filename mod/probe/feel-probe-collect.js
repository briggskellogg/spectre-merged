// Stops the feel probe (releasing any test input) and returns what it recorded.
// A script reply is cut near 49,000 characters, so rows come back in pages:
// set global.feelProbeFrom to the row to start at (default 0) and call again
// from the returned "next" until it reaches "total". The first page also
// carries the configuration, inputs, events and errors.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const t=global.feelProbe;
 if(!t)return JSON.stringify({collected:false,error:'No feel probe in this script context'});
 t.stop('collected');
 const from=Math.max(0,Math.min(t.rows.length,global.feelProbeFrom|0));
 global.feelProbeFrom=0;
 const rest=from?{from}:{from,cfg:t.cfg,stopReason:t.stopReason,ended:t.ended,dropped:t.dropped||0,dummy:t.dummy,weapon:t.weapon,dummyDistance:t.dummyDistance,aimedAt:t.aimedAt,inputs:t.inputs,events:t.events,errors:t.errors,columns:t.columns};
 const rows=[];
 let size=JSON.stringify(rest).length+80,next=from;
 for(;next<t.rows.length;next++){
  const length=JSON.stringify(t.rows[next]).length+1;
  if(size+length>40000&&rows.length)break;
  rows.push(t.rows[next]);size+=length;
 }
 // "total" and "next" lead the reply so the caller can page without parsing it.
 return JSON.stringify(Object.assign({collected:true,total:t.rows.length,next},rest,{rows}));
})();

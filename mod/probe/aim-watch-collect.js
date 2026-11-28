// Returns what mod/probe/aim-watch.js recorded, in pages (a script reply is cut
// near 49,000 characters): set global.aimWatchFrom to the row to start at
// (default 0) and call again from the returned "next" until it reaches "total".
// The first page also carries the column names, the weapons and bodies seen and
// any errors. Reads only; it stops a recording that is still running.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const t=global.aimWatch;
 if(!t)return JSON.stringify({collected:false,error:'No recording in this script context'});
 if(t.running&&typeof t.stop==='function')t.stop('collected');
 const from=Math.max(0,Math.min(t.rows.length,global.aimWatchFrom|0));
 global.aimWatchFrom=0;
 const head=from?{from}:{from,columns:t.columns,weapons:t.weapons,bodies:t.bodies,errors:t.errors,samples:t.samples,dropped:t.dropped,why:t.why,ms:t.ms,seconds:t.seconds};
 // As many rows as fit in about 40,000 characters.
 const rows=[];let chars=0,next=from;
 while(next<t.rows.length){
  const text=JSON.stringify(t.rows[next]);
  if(chars+text.length>40000&&rows.length)break;
  rows.push(t.rows[next]);chars+=text.length+1;next++;
 }
 return JSON.stringify(Object.assign({collected:true,total:t.rows.length,next,rows},head));
})();

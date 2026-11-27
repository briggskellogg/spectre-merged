// The native JS bridge truncates large returned strings. Return detached pages
// of <=20 samples; no gameplay state is changed by observation collection.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const trace=global.originalPresentationRecording;
 if(!trace)throw Error('No presentation recording exists');
 trace.stop('collected');
 const offset=trace.collectionOffset||0,total=trace.samples.length;
 const next=Math.min(offset+20,total);
 const result=Object.assign({},trace,{samples:trace.samples.slice(offset,next),pageOffset:offset,totalSamples:total,nextOffset:next<total?next:null});
 delete result.collectionOffset;trace.collectionOffset=next<total?next:0;
 return JSON.stringify(result);
})();

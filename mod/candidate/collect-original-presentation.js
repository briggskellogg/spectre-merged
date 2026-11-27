// Manual collection stops observation and returns detached JSON. No game writes.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const trace=global.originalPresentationRecording;
 if(!trace)throw Error('No presentation recording exists in this script context');
 trace.stop('collected');
 return JSON.stringify(trace);
})();

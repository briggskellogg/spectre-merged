'use strict';
// Offline analysis only. A nonzero camera delta is not proof of original recoil,
// and a sampling gap is not an input-to-display latency measurement.
function summarize(trace){
 if(!trace||trace.schema!==1||trace.readOnly!==true||!Array.isArray(trace.samples)||trace.samples.length>300)
  throw Error('Expected a bounded original presentation recording');
 const errors={},samples=trace.samples;
 const out={samples:samples.length,stopReason:trace.stopReason,running:!!trace.running,
  observedClipDecreases:0,observedAmmoConsumed:0,pawnChanges:0,weaponChanges:0,
  loadingRequiredSamples:0,largestSampleGapMs:null,largestCameraAngleStepDegrees:null,
  largestActorSimulationSeparationCm:null,largestSamePawnPositionStepCm:null,
  observationErrors:errors,acceptance:{recoil:false,audio:false,effects:false,blackouts:false},
  limits:['Camera changes include manual aim; these readings do not isolate recoil.',
   'Ammo consumption is not bullet collision, hit feedback, muzzle effects or audible gunfire.',
   'Sampling gaps are not display frame times or measured input latency.',
   'Position steps can include authorized puck teleports; no blackout detector is claimed.',
   'Audio and video are not captured. Missing readings remain unknown.']};
 const max=(key,value)=>{if(Number.isFinite(value))out[key]=out[key]===null?value:Math.max(out[key],value);};
 const vector=v=>v&&['X','Y','Z'].every(k=>Number.isFinite(v[k]));
 const distance=(a,b)=>vector(a)&&vector(b)?Math.hypot(a.X-b.X,a.Y-b.Y,a.Z-b.Z):NaN;
 const angle=(a,b)=>{
  if(!a||!b||!['Pitch','Yaw','Roll'].every(k=>Number.isFinite(a[k])&&Number.isFinite(b[k])))return NaN;
  return Math.max(...['Pitch','Yaw','Roll'].map(k=>Math.abs(((a[k]-b[k]+180)%360+360)%360-180)));
 };
 samples.forEach((row,index)=>{
  for(const key of Object.keys(row.errors||{}))errors[key]=(errors[key]||0)+1;
  if(row.loadingRequired===true)out.loadingRequiredSamples++;
  max('largestActorSimulationSeparationCm',distance(row.actorPosition,row.simulationPosition));
  if(!index)return;
  const prev=samples[index-1];
  if(Number.isFinite(row.atMs)&&Number.isFinite(prev.atMs)&&row.atMs>=prev.atMs)max('largestSampleGapMs',row.atMs-prev.atMs);
  if(!row.pawn||!prev.pawn)return;
  if(row.pawn!==prev.pawn){out.pawnChanges++;return;}
  max('largestCameraAngleStepDegrees',angle(row.cameraRotation,prev.cameraRotation));
  max('largestSamePawnPositionStepCm',distance(row.actorPosition,prev.actorPosition));
  if(!row.weapon||!prev.weapon)return;
  if(row.weapon!==prev.weapon){out.weaponChanges++;return;}
  if(Number.isFinite(row.clip)&&Number.isFinite(prev.clip)&&row.clip>=0&&row.clip<prev.clip){
   out.observedClipDecreases++;out.observedAmmoConsumed+=prev.clip-row.clip;
  }
 });
 return out;
}
module.exports={summarize};
if(require.main===module){
 const fs=require('node:fs'),file=process.argv[2];
 if(!file)throw Error('Provide the saved JSON recording or local-script result file');
 if(fs.statSync(file).size>8*1024*1024)throw Error('Recording exceeds the 8 MiB bound');
 const text=fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'');let trace;
 try{trace=JSON.parse(text);}catch{
  const records=text.split(/\r?\n/).filter(line=>line.startsWith('{')).map(line=>JSON.parse(line)).filter(x=>x.schema===1&&Array.isArray(x.samples));
  if(records.length!==1)throw Error('Expected exactly one recording');trace=records[0];
 }
 process.stdout.write(JSON.stringify(summarize(trace),null,2)+'\n');
}

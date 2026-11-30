// Checks of tools/pending/block-1130c/enemy-runs.json (the runs enemy1 and enemysetup1 of the
// enemy-presentation build), written by its second reader. One check per fault that reader found, plus the
// shape every run entry must have. File-only: nothing is launched.
'use strict';
const test=require('node:test');
const assert=require('node:assert');
const fs=require('fs');
const path=require('path');
const ROOT=path.join(__dirname,'..');
// ENEMY_RUNS names another copy of the file (used to show that each check catches the fault it was written for).
const RUNS=JSON.parse(fs.readFileSync(process.env.ENEMY_RUNS||path.join(ROOT,'tools/pending/block-1130c/enemy-runs.json'),'utf8'));
const PREFIX='powershell -NoProfile -ExecutionPolicy Bypass -File tools\\run-hands-off-session.ps1';
const stagesOf=r=>r.command.split(' -Stages ')[1].split(',');
const term=(r,start)=>r.terms.find(t=>t.startsWith(start));

test('every entry: kit, command and terms; the command as the runner takes it',()=>{
 assert.deepEqual(RUNS.map(r=>r.kit),['enemy1','enemysetup1']);
 for(const r of RUNS){
  assert.deepEqual(Object.keys(r),['kit','command','terms']);
  assert.ok(r.command.startsWith(PREFIX),r.kit);
  assert.ok(r.command.includes(' -Tag '+r.kit+' '),r.kit);
  for(const ch of '%"&>|^<')assert.ok(!r.command.includes(ch),r.kit+' has '+ch);
  const st=stagesOf(r);
  assert.equal(st.filter(s=>s==='reenter').length,1,'two range entries at most');
  const cut=st.indexOf('reenter');
  for(const part of [st.slice(0,cut),st.slice(cut)])assert.equal(part.filter(s=>s==='hitsetup').length,1,'hitsetup once per entry');
  // The watch only in the second entry (a first entry lost a shot under a bone watch).
  assert.ok(st.findIndex(s=>s.includes('hit-reaction-watch'))>cut);
  for(const s of st.filter(s=>s.startsWith('script:')))assert.match(s,/^script:mod\/(probe|candidate)\/[A-Za-z0-9._-]+\.js(:[A-Za-z0-9._-]*(:\d+)?)?$/);
 }
});

test('the script stages are numbered in the terms in the order the runner sends them',()=>{
 for(const r of RUNS){
  const sent=stagesOf(r).filter(s=>s.startsWith('script:')).map(s=>{const p=s.split(':');return path.basename(p[1],'.js')+' '+(p[2]||'');});
  const listed=r.terms[0].match(/Script stages, saved as [^:]+: (.*?)\. Death status/)[1].split('; ').map(x=>x.replace(/^\d+ /,''));
  assert.deepEqual(listed,sent,r.kit);
 }
});

// Fault 1: T0 named the feedback json files as holding the text 'rounds 12 -> 6'. The runner writes that
// text in the session transcript (logs/hands-off-<tag>.txt, 'feedback-1: rounds 12 -> 6'); the json files
// do not hold it (flinch2's files, read below when they are present).
test('T0 reads the rounds where the runner writes them: the transcript, not the feedback json',()=>{
 for(const r of RUNS){
  const t=term(r,'T0 ');
  assert.ok(!/feedback-1\.json/.test(t),r.kit+': T0 points at a json file');
  assert.ok(t.includes('logs/hands-off-'+r.kit+'.txt')&&t.includes("'feedback-1: rounds 12 -> 6'")&&t.includes("'feedback-2: rounds 12 -> 6'"),r.kit);
 }
 const transcript=path.join(ROOT,'logs/hands-off-flinch2.txt'),json=path.join(ROOT,'logs/feel-flinch2-feedback-1.json');
 if(fs.existsSync(transcript)&&fs.existsSync(json)){
  assert.ok(fs.readFileSync(transcript,'utf8').includes('feedback-1: rounds 12 -> 6'));
  assert.ok(!fs.readFileSync(json,'utf8').includes('rounds 12 -> 6'));
 }
});

// Fault 2: D3 allowed four 16 ms facts rows between physics on and Role 3. The look runs every 50 ms, so
// the write can come up to 50 ms after physics on plus a late timer frame, and is seen at the next 16 ms
// sample: up to about six rows. Four rows could fail a working arrangement.
test('D3 leaves room for a 50 ms look, a late frame and the next 16 ms sample',()=>{
 const words={four:4,five:5,six:6,seven:7,eight:8};
 for(const r of RUNS){
  const t=term(r,'D3 ');
  const m=t.match(/at most (\w+) rows after its first physics-1 row/);
  assert.ok(m,r.kit);
  const rows=words[m[1]]||Number(m[1]);
  assert.ok(rows*16>=50+16+16,r.kit+': '+rows+' rows');
  assert.ok(t.includes('before 1,400 ms after kill-ms'),r.kit+': the Role must still be back before the removal (control +1,488)');
 }
});

// Fault 3: enemysetup1's outcome (a) kept the step without saying that no dummy given Role 1 after its own
// spawn is shot in either run, although the step gives every respawned dummy Role 1 and the player's second
// kill meets that dummy.
test('enemysetup1 (a) writes down that a respawned dummy at Role 1 is not shot in these runs',()=>{
 const r=RUNS.find(x=>x.kit==='enemysetup1');
 const t=term(r,'MEANING. ');
 assert.ok(/in neither run is a dummy shot that got Role 1 after its own spawn/.test(t));
 assert.ok(t.includes('NEEDS THE PATCH')===false&&r.terms[0].startsWith('NEEDS THE PATCH'));
});

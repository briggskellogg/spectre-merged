'use strict';
// block-1130c second reading: the order of tools/pending/block-1130c/match-runs.json.
// Each test is one fault the second reader found in the run file; run with node --test.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const runs=require(path.join(__dirname,'..','pending','block-1130c','match-runs.json'));
const kit=k=>runs.find(r=>r.kit===k);
const terms=k=>kit(k).terms.join('\n');

test('shape: each entry is kit, command, terms; commands start with the runner and avoid the refused characters',()=>{
 const pre='powershell -NoProfile -ExecutionPolicy Bypass -File tools'+String.fromCharCode(92)+'run-hands-off-session.ps1';
 for(const r of runs){
  assert.deepEqual(Object.keys(r),['kit','command','terms']);
  assert.ok(r.command.startsWith(pre),r.kit);
  assert.ok(!/[%"&>|^<]/.test(r.command),r.kit);
  assert.ok(r.command.includes('-Tag '+r.kit+' '),r.kit);
 }
});

test('fault 1: a console O1a after a refused OpenLevel leads to the console short name, not to a stop',()=>{
 // UE4's HandleOpenCommand refuses a map name it does not find without travelling (INFERRED), so
 // matchload3's O1a cannot tell a wrong path from an unhandled command.
 const m3=terms('matchload3');
 assert.match(m3,/O1a[^]*two readings/);
 assert.match(m3,/if matchload2 was refused or errored, run matchload4 on the console route with the short name \(travel-console-short-Greenbelt_P\)/);
 assert.doesNotMatch(m3,/run matchload4 only if matchload2 had made its OpenLevel call/);
 const m4=kit('matchload4').terms[0];
 assert.match(m4,/\(c\) matchload2 was refused or errored and matchload3 ended in O1a[^]*travel-console-short-Greenbelt_P/);
});

test('fault 2: matchload4 takes the route of the call that reached the engine, not OpenLevel merely because it was called',()=>{
 const m4=kit('matchload4').terms[0];
 assert.match(m4,/\(a\) matchload2 ended in O1b[^]*travel-level-short-Greenbelt_P/);
 assert.match(m4,/\(b\) matchload3 ended in O1b[^]*travel-console-short-Greenbelt_P/);
 assert.match(m4,/if both matchload2 and matchload3 ended in O1a, this run is not made/);
 assert.doesNotMatch(m4,/as written \(travel-level-short-Greenbelt_P\) when matchload2's OpenLevel call was made/);
 // matchload3's O1b names the console short word, consistent with (b).
 assert.match(terms('matchload3'),/O1b \(the menu came back\): run matchload4 on the console route with the short name \(travel-console-short-Greenbelt_P\)/);
 // matchload4 itself gives every ending a meaning, O1a included.
 assert.match(terms('matchload4'),/O1a \(the console variant only/);
});

test('fault 3: the image does keep engine failure texts; the run file no longer implies it keeps none',()=>{
 const m4=terms('matchload4');
 assert.match(m4,/Failed to load package '%s' \(UTF-16 at 0x7c17ff8\)/);
 assert.match(m4,/0x7c18bae/);
});

test('every word in a command or a term is one the runner accepts',()=>{
 const runner=require('node:fs').readFileSync(path.join(__dirname,'..','run-hands-off-session.ps1'),'utf8');
 const found=/\$MatchTravel -notmatch '([^']+)'/.exec(runner);
 assert.ok(found,'the runner has its -MatchTravel check');
 const pattern=new RegExp(found[1]);
 const words=new Set();
 for(const r of runs){for(const s of [r.command,...r.terms])for(const m of s.matchAll(/travel-(?:level|console)-(?:long|short)-[A-Za-z]+_P/g))words.add(m[0]);}
 assert.ok(words.size>=4);
 for(const w of words)assert.match(w,pattern);
});

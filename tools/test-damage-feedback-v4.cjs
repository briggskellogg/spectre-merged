'use strict';
// The checks of tools/test-damage-feedback.cjs, run on the session-only candidate copy
// mod/candidate/damage-feedback-v4.js (the v3 adapter plus the onAnnounce consumer hook that
// mod/candidate/local-combat-events.js attaches to). mod/restore-local-damage-feedback.js, which
// build v59 loads, is not read here. node --test runs each test file in its own process, so the
// variable set below reaches only the fixture loaded from this file.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const relative='mod/candidate/damage-feedback-v4.js';
const source=fs.readFileSync(path.join(path.resolve(__dirname,'..'),relative),'utf8');
test('the candidate copy is the adapter with the consumer hook, one version above the range setup\'s',()=>{
 assert.match(source,/VERSION=4;/);
 assert.match(source,/onAnnounce:null/);
 assert.match(source,/state\.onAnnounce\(entry,hit\.owned,hit\.victim,hit\)/);
 // dispose() must drop the consumer, or a disposed adapter would keep a candidate reachable.
 assert.match(source,/state\.active=false;state\.hooked=false;state\.onAnnounce=null;/);
});
process.env.DAMAGE_FEEDBACK_SOURCE=relative;
require('./test-damage-feedback.cjs');

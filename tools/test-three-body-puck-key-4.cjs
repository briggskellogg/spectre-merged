// Offline test of mod/candidate/three-body-puck-key-4.js (the puck key, version 4: version 3 with a ninth mode
// cancel-early-ask as its default, in which the choice is made at the look of the early ask). Run:
//   node tools/test-three-body-puck-key-4.cjs
//
// (a) Version 3's whole test, tools/test-three-body-puck-key-2.cjs (read at run time, not changed), run in a child
//     process over version 4 with two words of its text put back to version 3's: 'const VERSION=4,' read as
//     'const VERSION=3,' and the default 'cancel-early-ask' read as 'cancel'. Everything else of version 4 is as it
//     is (its ninth mode, its new line in early()). So every mode and word of version 3, the replay of each mode, the
//     texts and version 3's own 66 planted faults are checked against version 4's code. Its last line must be
//     "N passed, 0 failed; M of M faults caught".
// (b) Version 4 as it is, in the stand-in of version 3's test (its world(): a cancel that ends the throw first and
//     puts the puck away in hand, an early ask that the stand-in queues, ignores or answers at once), with checks of
//     its own: the default install and its check text; each of the nine modes by word, with its check text naming
//     version 4; key-state; the new mode against every answer of the stand-in: where the choice is made (at the look
//     of the early ask, in the same timer run, after the ask, after the cancel took effect, the puck in hand, out of
//     every tick callback), one choice per counted press, the calls in order, nothing but the puck in hand, nothing
//     called after the end; the paths of cancel-early that do not reach the ask (the cancel unseen, the cancel never
//     taking effect, the ask throwing, the list not put back, a swap, a second press, a press not counted); and
//     cancel-early (version 3's mode) still choosing at 'drawn'.
// (c) Planted faults: each a change of version 4's text; each must fail a check of (a) (run without version 3's own
//     faults) or of (b).
// The stand-ins are ours: this shows the step's own logic, never what the game's native code does on these calls.
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const TOOLS = __dirname, ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'mod/candidate/three-body-puck-key-4.js'), 'utf8');
const V3 = fs.readFileSync(path.join(ROOT, 'mod/candidate/three-body-puck-key-2.js'), 'utf8');
const T3_PATH = path.join(TOOLS, 'test-three-body-puck-key-2.cjs');
const T3 = fs.readFileSync(T3_PATH, 'utf8');
const SELF = fs.readFileSync(__filename, 'utf8');
const NEW = 'cancel-early-ask';
const MODES = ['none', 'montage', 'equip', 'holster', 'cancel', 'holster-first', 'cancel-first', 'cancel-early', NEW];
const CHECK = m => '"check":"three-body-puck-key:4:' + m + ':installed"';

function checker() {
  const r = { passed: 0, failed: 0, fails: [] };
  r.check = (name, ok, detail) => { if (ok) r.passed++; else { r.failed++; r.fails.push(name + (detail === undefined ? '' : ': ' + String(detail).slice(0, 400))); } };
  return r;
}

// ---------------------------------------------------------------- (a) version 3's test over version 4
// The text of version 4 with its version and default read as version 3's (nothing else changed).
const asV3 = src => src.replace('const VERSION=4,', 'const VERSION=3,').replace("DEFAULT_MODE='" + NEW + "'", "DEFAULT_MODE='cancel'");
function versionThree(src, withFaults) {
  const C = checker();
  let t = T3;
  const rep = (a, b) => { if (t.split(a).length !== 2) throw Error('version 3\'s test no longer has, once: ' + a.slice(0, 80)); t = t.replace(a, () => b); };
  rep("const SRC = fs.readFileSync(path.join(ROOT, 'mod/candidate/three-body-puck-key-2.js'), 'utf8');", 'const SRC = __SRC;');
  if (!withFaults) rep('for (const [name, a, b] of FAULTS) {', 'for (const [name, a, b] of []) {');
  // run as version 3's test file would run: its __dirname and __filename those of its own file
  t = 'const __SRC = ' + JSON.stringify(asV3(src)) + ';\n(function (__dirname, __filename) {\n' + t.replace("'use strict';", '') + '\n})(' + JSON.stringify(TOOLS) + ', ' + JSON.stringify(T3_PATH) + ');\n';
  const run = cp.spawnSync(process.execPath, ['-'], { input: t, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, cwd: TOOLS });
  const lines = String(run.stdout || '').trim().split('\n');
  const lastLine = lines[lines.length - 1] || '';
  const m = /^(\d+) passed, (\d+) failed; (\d+) of (\d+) faults caught$/.exec(lastLine);
  const fails = lines.filter(l => /^  FAIL |fault NOT caught|fault not planted/.test(l));
  C.check('(a) version 3\'s test over version 4' + (withFaults ? ' (with its own planted faults)' : '') + ': its last line',
    !!m && Number(m[2]) === 0 && Number(m[1]) > 500 && (!withFaults || (Number(m[3]) === Number(m[4]) && Number(m[4]) >= 60)),
    lastLine + ' | ' + fails.slice(0, 4).join(' | ') + ' | ' + String(run.stderr || '').slice(0, 200));
  C.lastLine = lastLine;
  return C;
}

// ---------------------------------------------------------------- (b) the stand-in of version 3's test
const A = '// ---------------------------------------------------------------- (b) a stand-in with native answers that can be set';
const B = 'function suite(src) {';
const ia = T3.indexOf(A), ib = T3.indexOf(B);
if (ia < 0 || ib < ia || T3.indexOf(A, ia + 1) >= 0) throw Error('version 3\'s test: the stand-in section not found once');
const STAND_IN = new Function('vm', '"use strict";\n' + T3.slice(ia, ib) + '\nreturn { world, rep, last, labelsOk, LABEL_FIELDS };')(vm);
const { world, rep, last, labelsOk, LABEL_FIELDS } = STAND_IN;

function suite(src) {
  const C = checker(), check = C.check;
  const NOL = { ms: {}, asks: null }, NOA = { early: [], again: [] };
  const EARLY = { cancelTakes: 2, away: 12, draw: 4, aimAfter: 4 };
  const runEarly = (o, m = NEW) => {
    const g = world(src, Object.assign({}, EARLY, o)); g.install(m === null ? undefined : 'pullout-' + m); g.takeOut();
    g.before = g.nextIndex(); g.track = true; g.press(6); g.run(400); g.track = false;
    return g;
  };
  const after = (g, k) => { const n = g.natives().length, c = rep(g).choices; g.run(k); return g.natives().length === n && rep(g).choices === c && g.timers.size === 0; };
  const entries = (g, name) => g.log.filter(e => e.name === name);
  // ---- installs, words, check texts
  {
    const g = world(src); const r = g.install();
    check('no word: installed, version 4, the default mode cancel-early-ask, its check text in the reply, word null',
      r.installed === true && r.version === 4 && r.mode === NEW && r.word === null && r.check === 'three-body-puck-key:4:' + NEW + ':installed' && g.lastRaw.includes(CHECK(NEW)), g.lastRaw.slice(0, 300));
    check('no word: the report says mode and default cancel-early-ask, version 4', rep(g).pullout.mode === NEW && rep(g).pullout.default === NEW && rep(g).version === 4 && g.key().version === 4, JSON.stringify(rep(g).pullout));
    check('no word: no check text of version 3 in the reply', !g.lastRaw.includes('three-body-puck-key:3:'), g.lastRaw.slice(0, 200));
    const k = g.install('key-state');
    check('key-state over version 4: its report, installed version 4, no check text, nothing installed', k['installed-version'] === 4 && k.version === 4 && !g.lastRaw.includes('"check"') && k.installed === undefined && g.ctx.scriptStageWord === '', g.lastRaw.slice(0, 200));
  }
  for (const m of MODES) {
    const g = world(src); const r = g.install('pullout-' + m);
    check('word pullout-' + m + ': installed in that mode with the check text naming version 4 and the mode', r.installed === true && r.mode === m && r.word === 'pullout-' + m && g.lastRaw.includes(CHECK(m)) && g.lastRaw.split('"check"').length === 2, g.lastRaw.slice(0, 200));
  }
  {
    const g = world(src); const r = g.install('pullout-cancel-early-asks');
    check('an unknown mode (cancel-early-asks): an error, nothing installed, no check text', /unknown mode/.test(r.error) && !g.lastRaw.includes('"check"') && !g.key(), g.lastRaw.slice(0, 200));
  }
  // ---- the new mode against the stand-in's answers to the early ask
  for (const [tag, o] of [['the ask queued behind the put-away', { earlyAsk: 'queue' }], ['the puck brought back at once', { earlyAsk: 'back' }],
    ['queued, the puck state not readable', { earlyAsk: 'queue', noState: true }], ['queued, the ticks before the timer in each frame', { earlyAsk: 'queue', ticksFirst: true }]]) {
    const g = runEarly(o), r = rep(g), L = r.pullout.last || NOL;
    const asks = entries(g, 'equip'), ch = entries(g, 'choose');
    check('new mode, ' + tag + ': done, chosen once at the ask, the other teammate', L.ended === 'done' && L.choice === 'ask' && L.chosen === true && r.choices === 1 && g.before === 1 && g.nextIndex() === 2 && r.pullout.done === 1 && r.pullout.replays === 1, JSON.stringify(L));
    check('new mode, ' + tag + ': the calls: the cancel, the early ask, the choice', JSON.stringify(g.natives()) === '["cancel","equip","choose"]', JSON.stringify(g.natives()));
    check('new mode, ' + tag + ': the choice in the same look as the early ask (same engine frame, same timer run, right after it), out of every tick',
      asks.length === 1 && ch.length === 1 && ch[0].frame === asks[0].frame && ch[0].run === asks[0].run && ch[0].inTick === false && asks[0].inTick === false && g.log.indexOf(ch[0]) === g.log.indexOf(asks[0]) + 1,
      JSON.stringify([asks, ch]));
    check('new mode, ' + tag + ': the ask and the choice after the cancel took effect, the puck in hand, the throw machine stopped',
      g.earlyAsks.length === 1 && g.earlyAsks[0].machineActive === false && g.earlyAsks[0].st === 2 && g.deactivatedAt !== null && ch.length === 1 && ch[0].frame >= g.deactivatedAt, JSON.stringify([g.earlyAsks, g.deactivatedAt]));
    check('new mode, ' + tag + ': the choice before the put-away ends (before the stand-in game draws the puck again)', ch.length === 1 && (g.awayDoneAt === null || ch[0].frame < g.awayDoneAt), JSON.stringify([ch, g.awayDoneAt]));
    check('new mode, ' + tag + ': the report: one early ask at the cancel seen, none again, the equip asked then', !!L.asks && L.asks.early.length === 1 && L.asks.again.length === 0 && L.asks.early[0] === L.asks['cancel-seen-ms'] && L['equip-asked-ms'] === L.asks.early[0], JSON.stringify(L.asks));
    check('new mode, ' + tag + ': nothing but the puck in hand from the press to the end', g.handLog.length > 50 && g.handLog.every(x => x === 'puck'), String(g.handLog.filter(x => x !== 'puck').length));
    check('new mode, ' + tag + ': within the limits, the timer cleared, nothing called after the end', L.ms.total < 1000 && after(g, 300), JSON.stringify(L.ms));
    check('new mode, ' + tag + ': every label lower-case and hyphenated', labelsOk(r).length === 0 && LABEL_FIELDS.map(k => L[k]).every(v => typeof v !== 'string' || /^[a-z0-9-]+$/.test(v)), JSON.stringify(L));
    g.run(6); g.takeOut(); g.press(6); g.run(400);
    check('new mode, ' + tag + ': a later press replays and chooses again at its ask (next back to 1)', rep(g).choices === 2 && rep(g).pullout.done === 2 && g.nextIndex() === 1 && (rep(g).pullout.last || NOL).choice === 'ask' && entries(g, 'choose').length === 2, JSON.stringify(rep(g).pullout));
  }
  {
    const g = runEarly({ earlyAsk: 'ignore' }), r = rep(g), L = r.pullout.last || NOL, eq = entries(g, 'equip'), ch = entries(g, 'choose');
    check('new mode, the ask ignored: chosen at the ask, once; asked again when the hand left the puck; done',
      L.ended === 'done' && L.choice === 'ask' && r.choices === 1 && g.nextIndex() === 2 && JSON.stringify(g.natives()) === '["cancel","equip","choose","equip"]' && ch.length === 1 && ch[0].frame === eq[0].frame && eq[1].frame >= g.awayDoneAt,
      JSON.stringify([L, g.natives()]));
    check('new mode, the ask ignored: the report: one early, one again; nothing after the end', (L.asks || NOA).early.length === 1 && (L.asks || NOA).again.length === 1 && after(g, 300), JSON.stringify(L.asks));
  }
  {
    const g = runEarly({ earlyAsk: 'ignore', cancelHidden: true }), r = rep(g), L = r.pullout.last || NOL;
    check('new mode, the cancel unseen by the getters, the hand left the puck: no early ask, chosen at hidden once, asked again, done',
      L.ended === 'done' && L.choice === 'hidden' && r.choices === 1 && JSON.stringify(g.natives()) === '["cancel","choose","equip"]' && (L.asks || NOA).early.length === 0 && after(g, 300), JSON.stringify([L, g.natives()]));
  }
  {
    const g = runEarly({ cancelTakes: undefined, away: null }), r = rep(g), L = r.pullout.last || NOL;
    check('new mode, the cancel never takes effect: stalled away, chosen at the stall, no ask', L.ended === 'stalled-away' && L.choice === 'stall' && r.choices === 1 && JSON.stringify(g.natives()) === '["cancel","choose"]' && after(g, 300), JSON.stringify([L, g.natives()]));
  }
  {
    const g = runEarly({ earlyAsk: 'queue', throwOn: { equip: true } }), r = rep(g), L = r.pullout.last || NOL;
    check('new mode, the early ask throws: ended error, chosen once (at the stall, after the ask), nothing more', L.ended === 'error' && L.choice === 'stall' && r.choices === 1 && r.pullout.errors === 1 && JSON.stringify(g.natives()) === '["cancel","equip","choose"]' && after(g, 300), JSON.stringify([L, g.natives()]));
  }
  {
    const g = runEarly({ earlyAsk: 'queue', noRestore: true }), r = rep(g), L = r.pullout.last || NOL, eq = entries(g, 'equip');
    check('new mode, the list not put back at the ask: the puck asked back first, then halted in that look, the timer cleared, nothing more',
      r.active === false && /not put back/.test(r.halted) && L.ended === 'halted' && JSON.stringify(g.natives()) === '["cancel","equip","choose"]' && eq.length === 1 && L['end-frame'] === eq[0].frame && g.timers.size === 0 && after(g, 300),
      JSON.stringify([L, g.natives(), r.halted]));
  }
  {
    const g = world(src, Object.assign({}, EARLY, { earlyAsk: 'queue' })); g.install(); g.takeOut();
    g.press(4); g.run(4);
    const asked = g.earlyAsks.length === 1, chose = rep(g).choices === 1;
    g.startSwap(30); g.run(60);
    const r = rep(g), L = r.pullout.last || NOL;
    check('new mode (the default), a swap after the ask: the one choice already made at the ask, interrupted, no second choice, nothing more',
      asked && chose && L.ended === 'interrupted' && L.interruption === 'swap' && L.choice === 'ask' && r.choices === 1 && r.ignored.swap === 0 && JSON.stringify(g.natives()) === '["cancel","equip","choose"]' && g.timers.size === 0,
      JSON.stringify([asked, chose, L, g.natives()]));
  }
  {
    const g = world(src, Object.assign({}, EARLY, { earlyAsk: 'queue' })); g.install(); g.takeOut();
    g.press(4); g.run(4); g.press(4); g.run(200);
    const r = rep(g);
    check('new mode, a second press during the replay: under replay, one choice, one replay, done', r.presses === 2 && r.ignored.replay === 1 && r.choices === 1 && r.pullout.replays === 1 && r.pullout.done === 1 && g.earlyAsks.length === 1, JSON.stringify([r.presses, r.ignored, r.pullout]));
  }
  {
    const g = world(src, Object.assign({}, EARLY, { earlyAsk: 'queue' })); g.install(); g.run(8);
    g.press(6); g.run(200);
    const r = rep(g);
    check('new mode, a press with the puck not in hand: no replay, no call, no choice', r.choices === 0 && r.pullout.replays === 0 && g.natives().length === 0, JSON.stringify([r.ignored, g.natives()]));
  }
  {
    const g = world(src, Object.assign({}, EARLY, { earlyAsk: 'queue' })); g.install(); g.takeOut();
    g.held = true; g.run(120); g.held = false; g.run(4);
    const r = rep(g);
    check('new mode, the key held through the replay: one press, one choice, no new press after the end while held', r.presses === 1 && r.choices === 1 && r.pullout.replays === 1 && r.pullout['held-through'] === 0 && entries(g, 'choose').length === 1, JSON.stringify([r.presses, r.pullout]));
  }
  {
    // cancel-early (version 3's mode) in version 4: unchanged, the choice at the draw
    const g = runEarly({ earlyAsk: 'queue' }, 'cancel-early'), r = rep(g), L = r.pullout.last || NOL, ch = entries(g, 'choose'), eq = entries(g, 'equip');
    check('cancel-early in version 4: as version 3 (chosen at drawn, after the put-away, not in the look of the ask)',
      L.ended === 'done' && L.choice === 'drawn' && r.choices === 1 && ch.length === 1 && eq.length === 1 && ch[0].frame > eq[0].frame && g.awayDoneAt !== null && ch[0].frame >= g.awayDoneAt, JSON.stringify([L, ch, eq]));
  }
  {
    // the same press in cancel (version 3's default): the pistol in hand between; the new mode: none (the stand-in's)
    const c = runEarly({ earlyAsk: 'ignore' }, 'cancel'), n = runEarly({ earlyAsk: 'queue' });
    check('the new mode against cancel on the stand-in: cancel leaves another item in hand, the new mode none', c.handLog.some(x => x !== 'puck') && n.handLog.every(x => x === 'puck'), JSON.stringify([c.handLog.filter(x => x !== 'puck').length]));
  }
  {
    // (checker t5g) the choice at the ask is counted at the press's frame, as every other choice point: the same frame
    // as cancel-early's choice for the same press on the same stand-in.
    const n = runEarly({ earlyAsk: 'queue' }), c = runEarly({ earlyAsk: 'queue' }, 'cancel-early');
    const fn = (rep(n)['last-choice'] || {}).frame, fc = (rep(c)['last-choice'] || {}).frame;
    check('new mode: the last choice is counted at the frame of the press (as cancel-early\'s for the same press)', typeof fn === 'number' && fn === fc, JSON.stringify([fn, fc]));
  }
  {
    // (checker t5g) the cancel seen by the ability's getter alone (the throw machine still active): the early ask and the
    // choice at it all the same. The stand-in's cancel is changed for this check only.
    const W2 = new Function('vm', '"use strict";\n' + T3.slice(ia, ib).replace('if (!opt.cancelHidden) { pawn.thr.active = false; pawn.puck.ability.bIsActive = false; }',
      'if (!opt.cancelHidden) { if (!opt.abilityOnly) pawn.thr.active = false; pawn.puck.ability.bIsActive = false; }') + '\nreturn { world };')(vm).world;
    const g = W2(src, Object.assign({}, EARLY, { earlyAsk: 'queue', abilityOnly: true })); g.install(); g.takeOut();
    g.track = true; g.press(6); g.run(400); g.track = false;
    const L = rep(g).pullout.last || NOL;
    check('new mode, the cancel seen by the ability getter only: the early ask and the choice at it, once', T3.slice(ia, ib).includes('if (!opt.cancelHidden) { pawn.thr.active = false; pawn.puck.ability.bIsActive = false; }')
      && L.choice === 'ask' && rep(g).choices === 1 && (L.asks || NOA).early.length === 1, JSON.stringify([L.choice, L.ended, L.asks]));
  }
  // ---- texts
  check('the file is under 65,535 bytes, ASCII with LF line ends', Buffer.byteLength(src) < 65535 && /^[\x0a\x20-\x7e]*$/.test(src), Buffer.byteLength(src));
  const user = (() => { try { return os.userInfo().username; } catch (e) { return null; } })();
  check('no machine path or user name in the step or this test', !/[A-Za-z]:[\\/]|\/Users\/|\\Users\\/.test(src) && !(user && (src.includes(user) || SELF.includes(user))));
  check('the head names version 4, the new mode and the session threebody12 it rests on', /version 4/.test(src.slice(0, 600)) && src.includes('cancel-early-ask') && src.includes('threebody12'));
  check('one timer in the text, set in the replay only', (src.match(/setInterval\(/g) || []).length === 1);
  check('the choice at the ask: one line, inside early(), after the early ask', (() => {
    const i = src.indexOf("R.where='ask'"), e = src.indexOf(' function early('), x = src.indexOf('R.pawn.EquipItemBySlot(PUCK_SLOT);\n   E.early.push(t);');
    return src.split("R.where='ask'").length === 2 && e > 0 && i > e && x > e && i > x && i < src.indexOf(' function endReplay(');
  })());
  check('version 3\'s file is not this file', V3 !== src && /const VERSION=3,/.test(V3));
  return C;
}

// ---------------------------------------------------------------- run
function runAll(src, withFaults) {
  const parts = [];
  const add = (name, r) => parts.push({ name, passed: r.passed, failed: r.failed, fails: r.fails, extra: r.lastLine });
  try { add('(a) version 3\'s test over version 4', versionThree(src, withFaults)); } catch (e) { parts.push({ name: '(a)', passed: 0, failed: 1, fails: ['threw: ' + e] }); }
  try { add('(b) version 4 in the stand-in', suite(src)); } catch (e) { parts.push({ name: '(b)', passed: 0, failed: 1, fails: ['threw: ' + (e && e.stack || e)] }); }
  return parts;
}

// ---------------------------------------------------------------- (c) planted faults
const ASK_LINE = "   if(mode==='cancel-early-ask'&&R.where===null){R.where='ask';R.chosen=choose(pressFrame);if(!S.active)return endReplay('halted');}\n";
const FAULTS = [
  ['the default still cancel', "DEFAULT_MODE='cancel-early-ask'", "DEFAULT_MODE='cancel'"],
  ['the default cancel-early (the choice at the draw)', "DEFAULT_MODE='cancel-early-ask'", "DEFAULT_MODE='cancel-early'"],
  ['the version still 3', 'const VERSION=4,', 'const VERSION=3,'],
  ['the check text naming version 3', "const checkOf=m=>'three-body-puck-key:'+VERSION+':'", "const checkOf=m=>'three-body-puck-key:'+3+':'"],
  ['the new mode not in the list of modes', ",'cancel-early','cancel-early-ask'],", ",'cancel-early'],"],
  ['the new mode without the early-ask state (it replays as cancel)', "if(mode==='cancel-early'||mode==='cancel-early-ask')R.early=", "if(mode==='cancel-early')R.early="],
  ['the choice before the ask', ASK_LINE, ''],
  ['the choice at the ask also in cancel-early', "if(mode==='cancel-early-ask'&&R.where===null){R.where='ask'", "if(mode.indexOf('cancel-early')===0&&R.where===null){R.where='ask'"],
  ['the choice at the ask never made (a misspelt mode)', "if(mode==='cancel-early-ask'&&R.where===null){R.where='ask'", "if(mode==='cancel-early-asks'&&R.where===null){R.where='ask'"],
  ['two choices at the ask', "R.where='ask';R.chosen=choose(pressFrame);", "R.where='ask';R.chosen=choose(pressFrame);choose(pressFrame);"],
  ['the choice named drawn', "R.where='ask';", "R.where='drawn';"],
  ['the halt not ended in the look of the ask', "R.chosen=choose(pressFrame);if(!S.active)return endReplay('halted');}\n   return;", "R.chosen=choose(pressFrame);}\n   return;"],
  ['the choice made in the press tick', "if(mode==='montage'||mode==='equip'){\n   R.where='press'", "if(mode==='montage'||mode==='equip'||mode==='cancel-early-ask'){\n   R.where='press'"],
  ['the early ask left out in the new mode', "   R.pawn.EquipItemBySlot(PUCK_SLOT);\n   E.early.push(t);", "   if(mode!=='cancel-early-ask')R.pawn.EquipItemBySlot(PUCK_SLOT);\n   E.early.push(t);"],
  ['a call after a halt at the ask', "R.chosen=choose(pressFrame);if(!S.active)return endReplay('halted');}\n   return;", "R.chosen=choose(pressFrame);if(!S.active){R.pawn.EquipItemBySlot(PUCK_SLOT);return endReplay('halted');}}\n   return;"],
  // (checker t5g) two faults the checks above missed before the checker's two checks were added
  ['the choice at the ask counted at the look\'s frame, not the press\'s', "R.where='ask';R.chosen=choose(pressFrame);", "R.where='ask';R.chosen=choose(R.frame);"],
  ['the cancel seen by the throw machine only (the ability getter dropped)', "||(!!ab&&read(()=>ab.bIsActive)===false))E.seen=t;", ")E.seen=t;"]
];
// The choice before the ask: the line moved in front of the ask (one fault, two edits).
FAULTS[6] = ['the choice before the ask', "   R.pawn.EquipItemBySlot(PUCK_SLOT);\n   E.early.push(t);", ASK_LINE + "   R.pawn.EquipItemBySlot(PUCK_SLOT);\n   E.early.push(t);", ASK_LINE];

const parts = runAll(SRC, true);
let passed = 0, failed = 0;
for (const p of parts) {
  passed += p.passed; failed += p.failed;
  console.log(p.name + ': ' + p.passed + ' passed, ' + p.failed + ' failed' + (p.extra ? ' (its own last line: ' + p.extra + ')' : ''));
  for (const f of p.fails) console.log('  FAIL ' + f);
}
let caught = 0;
for (const [name, a, b, drop] of FAULTS) {
  let bad = SRC;
  if (drop) { if (bad.split(drop).length !== 2) { console.log('fault not planted (its line not found once): ' + name); continue; } bad = bad.replace(drop, () => ''); }
  const n = bad.split(a).length - 1;
  if (n !== 1) { console.log('fault not planted (found ' + n + ' times): ' + name); continue; }
  bad = bad.replace(a, () => b);
  const r = runAll(bad, false);
  const f = r.reduce((s, p) => s + p.failed, 0);
  if (f > 0) { caught++; console.log('fault caught: ' + name + ' (' + r.map(p => p.name.slice(0, 3) + ' ' + p.failed).join(', ') + ')'); } else console.log('fault NOT caught: ' + name);
}
console.log(passed + ' passed, ' + failed + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught');
process.exit(failed || caught !== FAULTS.length ? 1 : 0);

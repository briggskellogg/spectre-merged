// Offline test of mod/candidate/three-body-puck-key-2.js (the puck key, version 3: the key step plus a replay of the
// game's own pull-out at a counted choice). Run: node tools/test-three-body-puck-key-2.cjs
// Version 3 (stage 12): the default mode cancel; the install reply's check text (section (e)); the eighth mode
// cancel-early against a stand-in whose cancel ends the throw before the put-away ends and whose answer to the early
// ask can be set: queue the puck behind the put-away, ignore the ask, bring the puck back at once (section (f)).
//
// (a) The whole of tools/test-three-body-puck-key.cjs (its stand-in engine and its checks, sections 1-16b, read from
//     that file at run time; that file is not changed) run over the candidate three times: with the word
//     'pullout-none'; with no word (the default mode) and the stand-in as it is (it has no cancel, holster or equip
//     routine, so every replay ends at its first call, as an error, and the choice is made then), the candidate's timer
//     run after each fixed tick; with no word and the stand-in given a cancel, a holster and an equip that the game
//     honours at once, the timer run likewise. Its section 17 (texts) is replaced by the text checks of (c). (Since W4 the first game call
//     of a replay is made at the timer's first look, never in the tick: the version 1 stand-in's presses need the
//     timer run after the tick, which that file's own clock does only in its section 16.)
// (b) The replay in every mode against a stand-in of ours whose native answers can be set: the put-away honoured
//     after N frames or never, the draw honoured after N frames or never, a call that throws, the machine or the item
//     replaced, the key held through the replay, a second press during it, a swap or redeploy beginning during it,
//     the world gone, dispose during it, a new install during it.
// (c) The words (own, foreign, stale), the reply's size, the file's size, labels, the texts.
// (d) Planted faults: each a change of the candidate's text that the checks above must catch.
// The stand-ins are ours: this shows the step's own logic, never what the game's native code does on these calls.
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'mod/candidate/three-body-puck-key-2.js'), 'utf8');
const V1 = fs.readFileSync(path.join(ROOT, 'mod/three-body-puck-key.js'), 'utf8');
const OLD_TEST = fs.readFileSync(path.join(__dirname, 'test-three-body-puck-key.cjs'), 'utf8');
const SELF = fs.readFileSync(__filename, 'utf8');
const MODES = ['none', 'montage', 'equip', 'holster', 'cancel', 'holster-first', 'cancel-first', 'cancel-early'];
const REPLAYING = MODES.filter(m => m !== 'none');
// The text the start's setup looks for in the key step's reply (D1, D3); quotes included, no spaces.
const CHECK = m => '"check":"three-body-puck-key:3:' + m + ':installed"';
const CANCEL_CHECK = CHECK('cancel');

function checker() {
  const r = { passed: 0, failed: 0, fails: [] };
  r.check = (name, ok, detail) => { if (ok) r.passed++; else { r.failed++; r.fails.push(name + (detail === undefined ? '' : ': ' + String(detail).slice(0, 400))); } };
  return r;
}

// ---------------------------------------------------------------- (a) the version 1 test over the candidate
function derived(src, word, natives) {
  let t = OLD_TEST;
  const rep = (a, b) => { if (t.split(a).length !== 2) throw Error('the version 1 test no longer has, once: ' + a.slice(0, 70)); t = t.replace(a, () => b); };
  rep("const STEP = fs.readFileSync(path.join(ROOT, 'mod/three-body-puck-key.js'), 'utf8');", 'const STEP = __SRC;');
  rep('g.install = () => JSON.parse(vm.runInContext(STEP, ctx));',
    'g.install = () => { if (__WORD !== null) ctx.scriptStageWord = __WORD; __HOOK(g, ctx); return JSON.parse(vm.runInContext(STEP, ctx)); };');
  const cut = t.indexOf('// 17. the texts');
  if (cut < 0) throw Error('the version 1 test has no section 17');
  t = t.slice(0, cut) + '\n__OUT.passed = passed; __OUT.failed = failed;\n';
  const out = { passed: 0, failed: 0, fails: [], natives: [] };
  const hook = (g, ctx) => {
    if (word === 'pullout-none' || g.aug) return;
    g.aug = true; g.mine = new Set();
    if (natives) for (const p of g.pawns) {
      const ability = p.puck.GetPrimaryAbilityInstance;
      p.puck.GetPrimaryAbilityInstance = () => Object.assign(ability(), { K2_CancelAbility() { out.natives.push('cancel'); if (p.hand === p.puck) { p.hand = p.gun; p.thr.active = false; p.thr.state = 'None'; } } });
      p.HolsterItem = item => { out.natives.push('holster'); if (item === p.puck && p.hand === p.puck) { p.hand = p.gun; p.thr.active = false; p.thr.state = 'None'; } };
      p.EquipItemBySlot = s => { out.natives.push('equip'); if (s === 32) { p.hand = p.puck; p.thr.active = true; p.thr.state = 'Targeting'; } };
    }
    const si = ctx.setInterval, ci = ctx.clearInterval;
    ctx.setInterval = (fn, ms) => { const id = si(fn, ms); if (/look\(\)/.test(String(fn))) g.mine.add(id); return id; };
    ctx.clearInterval = id => { g.mine.delete(id); ci(id); };
    const tk = g.tick;
    g.tick = () => { tk(); for (const id of Array.from(g.mine)) { const fn = g.timers.get(id); if (fn) fn(); } };
  };
  vm.runInNewContext(t, { require, __dirname, console: { log: s => out.fails.push(String(s)) }, process: { exit() {} }, Buffer,
    __SRC: src, __WORD: word, __HOOK: hook, __OUT: out });
  return out;
}

// ---------------------------------------------------------------- (b) a stand-in with native answers that can be set
function ev() {
  const e = { callbacks: new Set(), Add(fn) { e.callbacks.add(fn); }, Remove(fn) { e.callbacks.delete(fn); }, fire() { for (const fn of Array.from(e.callbacks)) fn(); } };
  return e;
}
// NAME_OBJECT: the state name answered as an object whose text is the name (version 1 reads it through String()).
let NAME_OBJECT = false;
function machine(name) {
  const m = { name, active: false, state: 'None', dead: false, OnFixedTickBP: ev(), IsActive() { return m.active; }, GetCurrentStateName() { return NAME_OBJECT ? { toString: () => m.state } : m.state; }, toString: () => '[' + name + ' ]' };
  return m;
}
// opt: away (frames until a put-away is honoured; null never), draw (frames until a take-out is honoured; null never),
// aimAfter (frames from the puck in hand to Targeting), equipInHand ('nothing' | 'replay'), throwOn {name: true},
// replace ('machine' | 'item' at the draw), allTick (every machine's delegate fires, not only running ones),
// noFrame (no engine frame number), bodies, missing (a montage that cannot be read), noRestore.
// Version 3 (cancel-early): cancelTakes (frames from the cancel until the throw machine and the ability are inactive
// while the puck stays in hand and is put away; the put-away then ends after 'away' frames, never when null);
// earlyAsk ('queue' | 'ignore' | 'back': the stand-in's answer to EquipItemBySlot(32) while the puck is put away);
// noState (the puck's GetCurrentState throws: only its progress tells the draw).
function world(src, opt = {}) {
  opt = Object.assign({ away: 3, draw: 4, aimAfter: 3, equipInHand: 'nothing', throwOn: {} }, opt);
  const g = { frame: 100, eframe: 5000, wall: 1000000, held: false, writes: 0, calls: 0, log: [], timers: new Map(), due: [], opt, inTick: false, inTickCalls: [], timerRun: 0,
    earlyAsks: [], deactivatedAt: null, awayDoneAt: null, handLog: [], track: false };
  const n = opt.bodies || 3;
  const nat = (name, ...a) => { g.log.push({ name, frame: g.eframe, args: a, wall: g.wall, inTick: g.inTick, run: g.timerRun }); if (g.inTick) g.inTickCalls.push(name); if (opt.throwOn[name]) throw Error(name + ' refused'); };
  let mid = 0;
  const mkAbility = (i, thr) => {
    const ab = { ThrowSM: thr, toString: () => '[JSGA_RedeployThrow_' + i + ' ]',
      FirstPersonThrowMontage: { name: 'm1p', GetPlayLength: () => 1.5, toString: () => '[AN_Throw_1P ]' },
      ThirdPersonThrowMontage: { name: 'm3p', GetPlayLength: () => 1.5, toString: () => '[AN_Throw_3P ]' },
      EquippedItemThrowMontages: { FirstPersonMontage: { name: 'i1p', GetPlayLength: () => 1.2, toString: () => '[AN_Item_1P ]' }, ThirdPersonMontage: { name: 'i3p', GetPlayLength: () => 1.2, toString: () => '[AN_Item_3P ]' } },
      K2_CancelAbility() { nat('cancel'); g.putAway(g.pawnOfAbility(ab)); } };
    if (opt.missing) { if (opt.missing === 'item') ab.EquippedItemThrowMontages.FirstPersonMontage = null; else ab[opt.missing] = null; }
    return ab;
  };
  const mkPuck = (i, thr) => {
    const puck = { GetSlot: () => 32, toString: () => '[Puck_' + i + '_' + (mid++) + ' ]', beenEquipped: true, st: 1, prog: 0,
      GetCurrentState() { if (opt.noState) throw Error('no state'); return puck.st; }, GetItemEquipProgress: () => puck.prog,
      SetHasBeenEquipped(v) { nat('first', v); puck.beenEquipped = v; },
      PlayEquippableMontage(m, len, a, b, c) { nat('montage-item', m && m.name, len, a, b, c); return len; } };
    puck.ability = mkAbility(i, thr);
    puck.GetPrimaryAbilityInstance = () => puck.ability;
    return puck;
  };
  const mkBody = i => {
    const swap = machine('SwapSM_' + i), thr = machine('ThrowSM_' + i);
    const puck = mkPuck(i, thr);
    const gun = { GetSlot: () => 1, toString: () => '[Gun_' + i + ' ]' };
    const pawn = { i, alive: true, hand: gun, gun, puck, swap, thr, IsAlive() { return this.alive; }, GetPrimaryEquippedItem() { return this.hand; },
      IsFirstPerson: () => true,
      GetMesh1P: () => ({ AnimScriptInstance: { Montage_Play: (m, ...a) => { nat('montage-1p', m && m.name, ...a); return 1.5; } } }),
      Mesh: { AnimScriptInstance: { Montage_Play: (m, ...a) => { nat('montage-3p', m && m.name, ...a); return 1.5; } } },
      HolsterItem(item, a, b) { nat('holster', item === pawn.hand ? 'hand' : 'other', a, b); g.putAway(pawn); },
      EquipItemBySlot(s) { nat('equip', s); g.takeOutAsked(pawn); },
      GetSpectreAbilitySystemComponent: () => ({ ActivatableAbilities: { Items: [{ ReplicatedInstances: [{ SwapSM: swap, toString: () => '[GA_Swap_C_' + i + ' x]' }] }] } }),
      toString: () => '[Pawn_' + i + ' ]' };
    const st = { id: i + 1, getAvatarId: () => i + 1, getPawn: () => pawn, toString: () => '[State_' + i + ' ]' };
    pawn.AvatarState = { GetAllInventoryItems: () => { if (g.inTick && g.installed) g.inTickCalls.push('inventory'); return { OutItems: [pawn.gun, pawn.puck] }; } };
    for (const m of [swap, thr]) {
      const add = m.OnFixedTickBP.Add, remove = m.OnFixedTickBP.Remove;
      m.OnFixedTickBP.Add = fn => { if (g.inTick) g.inTickCalls.push('bind'); add(fn); };
      m.OnFixedTickBP.Remove = fn => { if (g.inTick) g.inTickCalls.push('unbind'); remove(fn); };
    }
    return st;
  };
  let listed = Array.from({ length: n }, (_, i) => mkBody(i));
  g.pawns = listed.map(s => s.getPawn());
  let control = g.pawns[0], slot = null;
  const update = () => {
    g.calls++; slot = null;
    const at = listed.findIndex(st => st.getPawn() === control);
    if (at < 0) return;
    for (let k = 1; k <= listed.length; k++) { const st = listed[(at + k) % listed.length]; const p = st.getPawn(); if (p === control || !p.alive) continue; slot = st; break; }
  };
  const ps = {
    get AvatarStates() { return listed.slice(); },
    set AvatarStates(v) { g.writes++; if (opt.noRestore && g.writes % 2 === 0) return; listed = Array.from(v); },
    GetNextUncontrolledAvatar: () => (slot ? slot.getPawn() : null),
    UpdateNextAvatarState: () => { g.log.push({ name: 'choose', frame: g.eframe, wall: g.wall, inTick: g.inTick, run: g.timerRun }); update(); },
    GetActiveRedeployActor: () => (g.redeployActor ? { toString: () => '[Puck_1]' } : null),
    IsRedeployInProgress: () => !!g.redeploying
  };
  const pc = { PlayerState: ps, K2_GetPawn: () => control, toString: () => '[BP_SpectreShootingRangeController_C_1]' };
  const row = { owner: ps, isSwapInProgress: false, isSwapPending: false };
  g.row = row; g.ps = ps; g.pc = pc; g.currentPc = pc;
  update(); g.calls = 0;
  g.nextIndex = () => g.pawns.indexOf(slot ? slot.getPawn() : null);
  g.control = () => control;
  g.order = () => listed.map(s => s.id);
  g.pawnOfAbility = ab => g.pawns.find(p => p.puck.ability === ab);
  const at = (k, fn) => g.due.push([g.eframe + k, fn]);
  g.putAway = pawn => {
    if (opt.cancelTakes !== undefined) {
      // (version 3) the throw ends first, the puck is put away in hand, then leaves it (or is drawn again if queued)
      pawn.away = true; pawn.queued = false;
      // cancelHidden (checker): the cancel takes effect but neither getter shows it (machine and ability read active)
      at(opt.cancelTakes, () => { if (pawn.away && pawn.hand === pawn.puck) { if (!opt.cancelHidden) { pawn.thr.active = false; pawn.puck.ability.bIsActive = false; } pawn.thr.state = 'None'; pawn.puck.st = 2; pawn.puck.prog = 0.05; g.deactivatedAt = g.eframe; } });
      if (opt.away === null) return;
      for (let k = opt.cancelTakes + 1; k < opt.away; k++) at(k, () => { if (pawn.away && pawn.puck.st === 2) pawn.puck.prog = Math.round((pawn.puck.prog + 0.05) * 1000) / 1000; });
      at(opt.away, () => {
        if (!pawn.away) return;
        pawn.away = false; g.awayDoneAt = g.eframe;
        if (pawn.hand !== pawn.puck) return;
        if (pawn.queued) {
          pawn.puck.st = 3; pawn.puck.prog = 0.02; pawn.thr.active = true; pawn.thr.state = 'Equipping'; pawn.puck.ability.bIsActive = true;
          at(opt.aimAfter, () => { if (pawn.hand === pawn.puck) { pawn.thr.state = 'Targeting'; pawn.puck.st = 4; pawn.puck.prog = 1; } });
        } else { pawn.hand = pawn.gun; pawn.puck.st = 1; pawn.puck.prog = 0; }
      });
      return;
    }
    if (opt.away === null) return;
    at(opt.away, () => { if (pawn.hand === pawn.puck) { pawn.hand = pawn.gun; pawn.thr.active = false; pawn.thr.state = 'None'; } });
  };
  g.takeOutAsked = pawn => {
    if (pawn.hand === pawn.puck && opt.cancelTakes !== undefined && pawn.away) {
      g.earlyAsks.push({ frame: g.eframe, machineActive: pawn.thr.active, st: pawn.puck.st });
      if (opt.earlyAsk === 'queue') pawn.queued = true;
      else if (opt.earlyAsk === 'back') at(1, () => { if (!pawn.away) return; pawn.away = false; pawn.thr.active = true; pawn.thr.state = 'Targeting'; pawn.puck.ability.bIsActive = true; pawn.puck.st = 4; pawn.puck.prog = 1; });
      return;
    }
    if (pawn.hand === pawn.puck) {
      if (opt.equipInHand === 'replay') { at(1, () => { pawn.thr.state = 'Equipping'; }); at(1 + opt.aimAfter, () => { pawn.thr.state = 'Targeting'; }); }
      return;
    }
    if (opt.draw === null) return;
    at(opt.draw, () => {
      if (opt.replace === 'machine') { const t2 = machine('ThrowSM_new_' + pawn.i); pawn.puck.ability = mkAbility(pawn.i, t2); pawn.thr = t2; }
      if (opt.replace === 'item') { const t2 = machine('ThrowSM_item_' + pawn.i); pawn.puck = mkPuck(pawn.i, t2); pawn.thr = t2; }
      pawn.hand = pawn.puck; pawn.thr.active = true; pawn.thr.state = 'Equipping'; pawn.puck.st = 3; pawn.puck.prog = 0.02;
      if (pawn.puck.ability.bIsActive === false) pawn.puck.ability.bIsActive = true;
    });
    at(opt.draw + opt.aimAfter, () => { if (pawn.hand === pawn.puck) { pawn.thr.state = 'Targeting'; pawn.puck.st = 4; pawn.puck.prog = 1; } });
  };
  g.startSwap = (frames = 20) => {
    const p = control; p.swap.active = true; p.swap.state = 'StartTransfer'; row.isSwapInProgress = true;
    at(frames, () => { p.swap.active = false; p.swap.state = 'None'; row.isSwapInProgress = false; control = slot.getPawn(); update(); });
  };
  const ctx = { GWorld: {}, LocalRangeController: pc, JSON, String, Array, Error, Object, Map, Set, Math, Number,
    LibJavascript: { GetNetMode: () => 0 },
    LibGameplay: { GetPlayerController: () => g.currentPc, GetGameState: () => ({ GetMaxAvatarsPerPlayer: () => n }) },
    LibFixedTick: { GetCurrentFrame: () => g.frame },
    LibSystem: { GetFrameCount: () => { if (opt.noFrame) throw Error('no frame'); return g.eframe; } },
    LibSpectreGameplay: { IsPlayerActionHeld: (pawn, action) => action === 'DualityEquipment' && pawn === control && g.held },
    UJavascriptLibrary: { IsPendingKill: o => !!o.dead },
    debug: { MobXStore: { players: new Map([[1, { owner: {}, isSwapInProgress: false, isSwapPending: false }], [2, row]]) } } };
  ctx.global = ctx;
  let nextId = 1;
  ctx.setInterval = (fn, ms) => { if (opt.noTimer) throw Error('no timer'); const id = nextId++; g.timerRun = 0; g.timers.set(id, { fn: () => { g.timerRun++; fn(); }, ms }); g.log.push({ name: 'timer-set', frame: g.eframe, ms, wall: g.wall, inTick: g.inTick }); return id; };
  ctx.clearInterval = id => { if (g.timers.delete(id)) g.log.push({ name: 'timer-cleared', frame: g.eframe, wall: g.wall }); };
  ctx.Date = { now: () => g.wall };
  vm.createContext(ctx);
  g.ctx = ctx;
  g.install = word => { if (word !== undefined) ctx.scriptStageWord = word; const raw = vm.runInContext(src, ctx); g.lastRaw = raw; g.raws.push(raw); const r = JSON.parse(raw); g.installed = true; return r; };
  g.raws = [];
  g.key = () => ctx.threeBodyPuckKey;
  g.machines = () => g.pawns.flatMap(p => [p.swap, p.thr]);
  // One engine frame: 7 ms; what the stand-in game has scheduled; the timers run twice; every second frame a fixed tick.
  g.step = () => {
    g.eframe++; g.wall += 7;
    for (const d of g.due.slice()) if (d[0] <= g.eframe) { g.due.splice(g.due.indexOf(d), 1); d[1](); }
    const timersRun = () => { for (let k = 0; k < 2; k++) for (const t of Array.from(g.timers.values())) t.fn(); };
    if (!opt.ticksFirst) timersRun();
    if (g.eframe % 2 === 0) {
      g.frame++;
      g.inTick = true;
      try { for (const m of g.machines()) if (opt.allTick || m.active) m.OnFixedTickBP.fire(); } finally { g.inTick = false; }
    }
    if (opt.ticksFirst) timersRun();
    if (g.track) g.handLog.push(control.hand === control.puck ? 'puck' : (control.hand ? 'other' : 'none'));
  };
  g.run = k => { for (let i = 0; i < k; i++) g.step(); };
  g.press = (hold = 6) => { g.held = true; g.run(hold); g.held = false; g.run(1); };
  g.takeOut = () => { const p = control; p.hand = p.puck; p.thr.active = true; p.thr.state = 'Targeting'; p.puck.st = 4; p.puck.prog = 1; if (p.puck.ability.bIsActive === false) p.puck.ability.bIsActive = true; g.run(8); };
  g.natives = () => g.log.filter(e => !/^timer-/.test(e.name)).map(e => e.name);
  g.nativeCalls = () => g.log.filter(e => !/^timer-|^choose$/.test(e.name));
  g.cb = m => m.OnFixedTickBP.callbacks.size;
  return g;
}
const rep = g => g.key().report();
const last = g => rep(g).pullout.last;

// The calls each mode makes, in order, around the one choice.
const ORDER = {
  montage: ['choose', 'montage-1p', 'montage-3p', 'montage-item'],
  equip: ['choose', 'equip'],
  holster: ['holster', 'choose', 'equip'],
  cancel: ['cancel', 'choose', 'equip'],
  'holster-first': ['holster', 'choose', 'first', 'equip'],
  'cancel-first': ['cancel', 'choose', 'first', 'equip'],
  // with this stand-in the cancel ends the throw and the put-away at once: the cancel seen with the puck out of the
  // hand, so no early ask, the ask made as cancel makes it (never worse than cancel)
  'cancel-early': ['cancel', 'choose', 'equip']
};
const WHERE = { montage: 'press', equip: 'press', holster: 'hidden', cancel: 'hidden', 'holster-first': 'hidden', 'cancel-first': 'hidden', 'cancel-early': 'hidden' };

// Every key in a reply and every label value: lower-case and hyphenated (never spelled like a reflected name).
function labelsOk(o, bad = []) {
  if (Array.isArray(o)) { for (const x of o) labelsOk(x, bad); return bad; }
  if (o && typeof o === 'object') { for (const k of Object.keys(o)) { if (!/^[a-z0-9-]+$/.test(k)) bad.push(k); labelsOk(o[k], bad); } }
  return bad;
}
const LABEL_FIELDS = ['mode', 'default', 'ended', 'choice', 'interruption', 'binding'];

function suite(src) {
  const C = checker(), check = C.check;
  // ---- install, no timer outside a replay
  for (const m of MODES) {
    const g = world(src);
    const r = g.install('pullout-' + m);
    check('install ' + m + ': installed, version 3, the mode, six machines, no timer', r.installed === true && r.version === 3 && r.mode === m && r.attached.length === 6 && g.timers.size === 0 && g.machines().every(x => g.cb(x) === 1) && g.key().version === 3 && rep(g).version === 3, JSON.stringify(r));
    check('install ' + m + ': its own word cleared', g.ctx.scriptStageWord === '');
    const raw = g.lastRaw;
    check('install ' + m + ': (D1) the check field of its own mode, the cancel text only in mode cancel', r.check === 'three-body-puck-key:3:' + m + ':installed' && raw.includes(CHECK(m)) && raw.includes(CANCEL_CHECK) === (m === 'cancel') && raw.split('"check"').length === 2, raw);
  }
  // ---- every replaying mode, the game honouring each call
  for (const m of REPLAYING) {
    for (const allTick of [false, true]) {
      const tag = m + (allTick ? ' (every machine ticks)' : '');
      const g = world(src, { allTick, equipInHand: m === 'equip' ? 'replay' : 'nothing' });
      g.install('pullout-' + m); g.run(4); g.takeOut();
      const before = g.nextIndex();
      check(tag + ': nothing called before the press', g.natives().length === 0 && g.timers.size === 0);
      g.press(6);
      g.run(80);
      const r = rep(g), L = r.pullout.last;
      check(tag + ': one press, one choice, the other teammate', r.presses === 1 && r.choices === 1 && before === 1 && g.nextIndex() === 2 && JSON.stringify(g.order()) === '[1,2,3]', JSON.stringify([r.presses, r.choices, before, g.nextIndex()]));
      check(tag + ': the calls in order around the one choice', JSON.stringify(g.natives()) === JSON.stringify(ORDER[m]), JSON.stringify(g.natives()));
      check(tag + ': the replay ended done in Targeting with the puck in hand, the bound machine current', L && L.ended === 'done' && L.chosen === true && L['end-throw-state'] === 'Targeting' && L['end-hand'] && L['end-hand'].slot === 32 && L['bound-is-current'] === true, JSON.stringify(L));
      check(tag + ': where the choice was made', L && L.choice === WHERE[m], L && L.choice);
      // (W4) nothing but what version 1 calls inside a tick callback; the first game call at the timer's first look
      const own = g.log.filter(e => e.name !== 'choose' && !/^timer-/.test(e.name));
      check(tag + ': (W4) no game routine of the replay inside a tick callback (only the choice, where version 1 makes it)', g.inTickCalls.every(x => x === 'choose') && own.every(e => e.inTick === false) && g.log.filter(e => e.name === 'choose').every(e => e.inTick === (WHERE[m] === 'press')), JSON.stringify([g.inTickCalls, own.map(e => [e.name, e.inTick])]));
      check(tag + ': (W4) the timer set in the press tick, the first game call at its first look', g.log.find(e => e.name === 'timer-set').inTick === true && own.length > 0 && own[0].run === 1, JSON.stringify(own.slice(0, 2)));
      const set = g.log.find(e => e.name === 'timer-set'), cleared = g.log.find(e => e.name === 'timer-cleared');
      check(tag + ': (W4) the milliseconds counted from the press tick (total = the timer\'s set to its clearing)', L && set && cleared && L.ms.total === cleared.wall - set.wall, JSON.stringify([L && L.ms, set && set.wall, cleared && cleared.wall]));
      check(tag + ': (W2) the end placed on the engine frame count and the wall clock', L && !!cleared && !!set && L['end-frame'] === cleared.frame && L['press-wall-ms'] === set.wall, JSON.stringify([L && L['end-frame'], L && L['press-wall-ms'], cleared && cleared.frame, set && set.wall]));
      check(tag + ': counts', r.pullout.replays === 1 && r.pullout.done === 1 && r.pullout.errors === 0 && r.pullout.stalled.away === 0 && r.pullout.stalled.draw === 0 && r.pullout.running === false, JSON.stringify(r.pullout));
      check(tag + ': the timer set once at the press and cleared at the end', g.log.filter(e => e.name === 'timer-set').length === 1 && g.log.filter(e => e.name === 'timer-cleared').length === 1 && g.timers.size === 0);
      const hidden = ['holster', 'cancel', 'holster-first', 'cancel-first', 'cancel-early'].includes(m);
      check(tag + ': (checker) the phases add up to the total exactly, the timer asked at 1 ms', L && (!hidden || L.ms.away + L.ms.hidden + L.ms.draw === L.ms.total) && g.log.filter(e => e.name === 'timer-set').every(e => e.ms === 1), JSON.stringify(L && L.ms));
      check(tag + ': phase times', L && (hidden ? L.ms.away > 0 && L.ms.hidden > 0 && L.ms.draw > 0 && L.ms.total >= L.ms.away + L.ms.hidden : L.ms.away === null && L.ms.hidden === null) && L.ms.total < 1000, JSON.stringify(L && L.ms));
      if (hidden) {
        const ch = g.log.find(e => e.name === 'choose'), eq = g.log.find(e => e.name === 'equip');
        const awayAt = g.log.find(e => e.name === 'holster' || e.name === 'cancel').frame + 3;
        check(tag + ': the choice made when the puck is out of the hand, not before', !!ch && !!eq && ch.frame >= awayAt && eq.frame === ch.frame, JSON.stringify([ch && ch.frame, awayAt, eq && eq.frame]));
        check(tag + ': the put-away asked with the item in hand and no skipping', m.indexOf('holster') !== 0 || JSON.stringify(g.log.find(e => e.name === 'holster').args) === '["hand",false,false]', JSON.stringify(g.log.find(e => e.name === 'holster')));
      }
      if (m.endsWith('-first')) check(tag + ': first raise asked false', JSON.stringify(g.log.find(e => e.name === 'first').args) === '[false]' && L['first-raise-asked'] === true);
      if (m === 'montage') {
        const a = g.log.filter(e => /^montage/.test(e.name));
        check(tag + ': each montage from its start, as the bundle calls them', a.length === 3 && JSON.stringify(a[0].args) === '["m1p",1,1,0,false]' && JSON.stringify(a[1].args) === '["m3p",1,1,0,false]' && JSON.stringify(a[2].args) === '["i1p",1.2,1,0,false]', JSON.stringify(a));
        check(tag + ': the montages recorded', L.montages && L.montages['arms-first'] && L.montages['arms-first'].montage === 'AN_Throw_1P', JSON.stringify(L.montages));
      }
      // a later press chooses again, and back
      const calls = g.natives().length;
      g.run(6); g.press(6); g.run(80);
      const r2 = rep(g);
      check(tag + ': a later press chooses again (next back to 1)', r2.presses === 2 && r2.choices === 2 && g.nextIndex() === 1 && r2.pullout.done === 2, JSON.stringify([r2.presses, r2.choices, g.nextIndex(), r2.pullout]));
      check(tag + ': the later press made one more set of calls', g.natives().length === calls * 2, JSON.stringify(g.natives()));
      const bad = labelsOk(r2).concat(LABEL_FIELDS.map(k => r2.pullout.last[k]).filter(v => typeof v === 'string' && !/^[a-z0-9-]+$/.test(v)));
      check(tag + ': every label lower-case and hyphenated', bad.length === 0, bad.join(','));
    }
  }
  // ---- mode none: version 1 exactly, no call, no timer
  {
    const g = world(src); g.install('pullout-none'); g.takeOut(); g.press(6); g.run(40);
    const r = rep(g);
    check('none: one choice, no native call, no timer ever', r.choices === 1 && g.nextIndex() === 2 && g.nativeCalls().length === 0 && !g.log.some(e => e.name === 'timer-set') && r.pullout.replays === 0, JSON.stringify(g.log));
  }
  // ---- the put-away never honoured
  for (const m of ['holster', 'cancel', 'holster-first']) {
    const g = world(src, { away: null }); g.install('pullout-' + m); g.takeOut();
    g.press(6); g.run(200);
    const r = rep(g), L = r.pullout.last;
    check(m + ' away never: stalled away, chosen all the same at the stall, nothing more called', L && L.ended === 'stalled-away' && L.choice === 'stall' && L.chosen === true && r.choices === 1 && g.nextIndex() === 2 && r.pullout.stalled.away === 1 && !g.natives().includes('equip') && !g.natives().includes('first'), JSON.stringify([L, g.natives()]));
    check(m + ' away never: the limit is 1000 ms', L && L.ms.total >= 1000 && L.ms.total < 1100 && g.timers.size === 0, JSON.stringify(L && L.ms));
    g.run(10); g.press(6); g.run(200);
    check(m + ' away never: the next press is a new replay and choice', rep(g).choices === 2 && rep(g).pullout.replays === 2, JSON.stringify(rep(g).pullout));
  }
  // ---- the put-away honoured late (within the limit)
  {
    const g = world(src, { away: 100 }); g.install('pullout-holster'); g.takeOut(); g.press(6); g.run(200);
    const L = last(g);
    check('away after 100 frames (700 ms): done, the away phase about 700 ms', L.ended === 'done' && L.ms.away >= 700 && L.ms.away < 1000 && L.choice === 'hidden', JSON.stringify(L));
  }
  // ---- the draw never honoured
  for (const m of ['holster', 'cancel-first']) {
    const g = world(src, { draw: null }); g.install('pullout-' + m); g.takeOut(); g.press(6); g.run(400);
    const r = rep(g), L = r.pullout.last;
    const eqs = g.natives().filter(x => x === 'equip').length;
    check(m + ' draw never: stalled draw, one choice, the equip asked once only, nothing after', L && L.ended === 'stalled-draw' && L.chosen === true && r.choices === 1 && eqs === 1 && r.pullout.stalled.draw === 1 && g.natives()[g.natives().length - 1] === 'equip' && g.timers.size === 0, JSON.stringify([L, g.natives()]));
    check(m + ' draw never: the limit is 2000 ms from the equip', L && L.ms.total - L['equip-asked-ms'] >= 2000 && L.ms.total - L['equip-asked-ms'] < 2100, JSON.stringify(L && L.ms));
    // the player takes the puck out again by the game's own key (the stand-in), then a press works
    const p = g.control(); p.hand = p.puck; p.thr.active = true; p.thr.state = 'Targeting'; g.run(10);
    g.press(6); g.run(80);
    check(m + ' draw never: afterwards the key works again (one more choice)', rep(g).choices === 2, JSON.stringify(rep(g)));
  }
  // ---- the draw honoured slowly (puck in hand, Equipping, Targeting late): not done before Targeting
  {
    const g = world(src, { aimAfter: 60 }); g.install('pullout-holster'); g.takeOut(); g.press(6);
    g.run(30);
    check('slow aim: the replay still running while the puck is in hand but not aiming', rep(g).pullout.running === true && g.control().hand === g.control().puck);
    g.run(80);
    const L = last(g);
    check('slow aim: done once Targeting, the draw phase counted from the puck in hand', L.ended === 'done' && L['end-throw-state'] === 'Targeting' && L.ms.draw >= 60 * 7 - 14, JSON.stringify(L));
  }
  // ---- calls that throw
  for (const [m, name, chosenWhere, more] of [['holster', 'holster', 'press', []], ['cancel', 'cancel', 'press', []], ['holster', 'equip', 'hidden', []],
    ['holster-first', 'first', 'hidden', []], ['equip', 'equip', 'press', []]]) {
    const g = world(src, { throwOn: { [name]: true } }); g.install('pullout-' + m); g.takeOut();
    let threw = null;
    try { g.press(6); g.run(120); } catch (e) { threw = e; }
    const r = rep(g), L = r.pullout.last;
    check(m + ', ' + name + ' throws: nothing escapes, ended error, recorded, one choice, nothing more called', !threw && L && L.ended === 'error' && r.pullout.errors === 1 && new RegExp(name + ' refused').test(r.pullout['last-error']) && r.choices === 1 && L.choice === chosenWhere && g.nativeCalls().length && g.nativeCalls()[g.nativeCalls().length - 1].name === name && g.nativeCalls().filter(e => e.name === name).length === 1 && g.timers.size === 0, JSON.stringify([threw && String(threw), L, r.pullout['last-error'], g.natives()]));
    if (name === 'first') check('first throws: no equip after it', !g.natives().includes('equip'));
  }
  {
    const g = world(src, { throwOn: { 'montage-3p': true } }); g.install('pullout-montage'); g.takeOut(); g.press(6); g.run(60);
    const L = last(g);
    check('montage, one play throws: recorded per montage, the others played, one choice, done', L.ended === 'done' && L.montages['body-third'].error && L.montages.item && L.montages.item.montage && rep(g).choices === 1 && rep(g).pullout.errors === 1, JSON.stringify(L));
  }
  for (const miss of ['FirstPersonThrowMontage', 'ThirdPersonThrowMontage', 'item']) {
    const g = world(src, { missing: miss }); g.install('pullout-montage'); g.takeOut(); g.press(6); g.run(60);
    const L = last(g);
    check('montage, ' + miss + ' not readable: none played, the reason recorded, one choice', L.ended === 'done' && /not readable/.test(L.montages['not-played']) && !g.natives().some(x => /^montage/.test(x)) && rep(g).choices === 1, JSON.stringify([L, g.natives()]));
  }
  // ---- the machine or the item replaced by the draw
  for (const what of ['machine', 'item']) {
    const g = world(src, { replace: what }); g.install('pullout-holster'); g.takeOut();
    const old = g.control().thr;
    g.press(6); g.run(80);
    const r = rep(g), L = r.pullout.last, p = g.control();
    check(what + ' replaced: done, rebound, counted', L.ended === 'done' && L.binding === 'rebound' && r.pullout.rebound === 1 && L['bound-is-current'] === true, JSON.stringify(L));
    check(what + ' replaced: the old machine has no callback, the new one has one', g.cb(old) === 0 && g.cb(p.thr) === 1 && r.attached.some(t => /ThrowSM_(new|item)_0/.test(t)), JSON.stringify(r.attached));
    g.run(6); g.press(6); g.run(80);
    check(what + ' replaced: a later press counts and chooses', rep(g).choices === 2 && g.nextIndex() === 1, JSON.stringify(rep(g)));
  }
  // ---- the key held through the replay
  {
    const g = world(src); g.install('pullout-holster'); g.takeOut();
    g.held = true; g.run(150);
    const r = rep(g);
    check('held through the replay: one press, one choice, the replay done', r.presses === 1 && r.choices === 1 && r.pullout.done === 1, JSON.stringify(r));
    g.run(100);
    check('held after the replay: no new press', rep(g).presses === 1 && rep(g).pullout.replays === 1, JSON.stringify(rep(g)));
    g.held = false; g.run(4); g.press(6); g.run(80);
    check('released, then pressed: counts again', rep(g).presses === 2 && rep(g).choices === 2, JSON.stringify(rep(g)));
  }
  {
    // the machine replaced and a long draw: no tick of ours from the press to the rebind (more than 30 fixed frames),
    // the key held all through: the first tick after the replay must not take it for a new press
    const g = world(src, { replace: 'machine', draw: 90 }); g.install('pullout-holster'); g.takeOut();
    g.held = true; g.run(160);
    const r = rep(g);
    check('held through a long replay with the machine replaced: the replay done and rebound', r.pullout.done === 1 && r.pullout.rebound === 1 && r.pullout.last.ms.hidden > 30 * 14, JSON.stringify(r.pullout));
    g.run(60);
    check('held through a long replay with the machine replaced: still one press, one choice', rep(g).presses === 1 && rep(g).choices === 1 && rep(g).pullout.replays === 1 && rep(g).pullout['held-through'] >= 1, JSON.stringify(rep(g)));
    g.held = false; g.run(4); g.press(6); g.run(160);
    check('released, then pressed: counts again after the long replay', rep(g).presses === 2 && rep(g).choices === 2, JSON.stringify(rep(g)));
  }
  {
    // all machines tick and the key is held through (no gap at all)
    const g = world(src, { allTick: true }); g.install('pullout-cancel'); g.takeOut();
    g.held = true; g.run(150); g.held = false; g.run(4); g.press(6); g.run(80);
    check('held through, every machine ticking: two presses, two choices in all', rep(g).presses === 2 && rep(g).choices === 2, JSON.stringify(rep(g)));
  }
  // ---- a second press during the replay
  {
    const g = world(src, { away: 10 }); g.install('pullout-holster'); g.takeOut();
    g.press(4); g.run(4); g.press(4); g.run(80);
    const r = rep(g);
    check('a second press during the replay: counted under replay, one choice, one replay', r.presses === 2 && r.ignored.replay === 1 && r.choices === 1 && r.pullout.replays === 1 && g.natives().filter(x => x === 'holster').length === 1, JSON.stringify([r, g.natives()]));
  }
  // ---- (checker) released and pressed again while the puck is away, held to the end, no tick of ours in between
  // (the draw honoured with Targeting at once, longer than 30 fixed frames): one choice only, never a second one
  {
    const g = world(src, { draw: 90, aimAfter: 0 }); g.install('pullout-holster'); g.takeOut();
    g.press(4); g.run(10); g.held = true; g.run(200);
    const r = rep(g);
    check('pressed again while away and held to the end: one choice, the second press under replay only', r.presses === 2 && r.ignored.replay === 1 && r.choices === 1 && r.pullout.replays === 1 && r.pullout.done === 1, JSON.stringify([r.presses, r.choices, r.ignored, r.pullout.replays]));
    g.held = false; g.run(4); g.press(6); g.run(200);
    check('pressed again while away: released, then pressed, counts again', rep(g).choices === 2 && rep(g).pullout.replays === 2, JSON.stringify(rep(g).pullout));
  }
  // ---- (checker) a second press during the replay seen by a fixed tick before the timer's look (every machine ticks,
  // the fixed ticks of a frame run before the timers): still counted under replay only, one choice
  {
    const g = world(src, { away: 10, allTick: true, ticksFirst: true }); g.install('pullout-holster'); g.takeOut();
    g.press(4); g.run(4); g.press(4); g.run(80);
    const r = rep(g);
    check('a second press during the replay, the tick before the look: one choice, one replay, nothing more called', r.choices === 1 && r.pullout.replays === 1 && g.natives().filter(x => x === 'holster').length === 1 && r.ignored.replay === 1, JSON.stringify([r.presses, r.choices, r.ignored, r.pullout.replays, g.natives()]));
  }
  // ---- (checker) the state name answered as an object: the replay still ends done in Targeting
  {
    NAME_OBJECT = true;
    try {
      const g = world(src); g.install('pullout-holster'); g.takeOut(); g.press(6); g.run(80);
      const L = last(g);
      check('the state name as an object: done in Targeting, one choice', L && L.ended === 'done' && L['end-throw-state'] === 'Targeting' && rep(g).choices === 1, JSON.stringify(L));
    } finally { NAME_OBJECT = false; }
  }
  // ---- a swap or a redeploy beginning during the replay
  {
    const g = world(src, { away: null }); g.install('pullout-holster'); g.takeOut();
    g.press(4); g.run(6); g.startSwap(30); g.run(60);
    const r = rep(g), L = r.pullout.last;
    check('a swap during the replay: interrupted, refused under swap, nothing more called', L.ended === 'interrupted' && L.interruption === 'swap' && r.choices === 0 && r.ignored.swap === 1 && r.pullout.interrupted === 1 && JSON.stringify(g.natives()) === '["holster"]' && g.timers.size === 0, JSON.stringify([L, r.ignored, g.natives()]));
  }
  {
    const g = world(src, { away: null }); g.install('pullout-cancel'); g.takeOut();
    g.press(4); g.run(6); g.redeploying = true; g.run(20);
    const r = rep(g), L = r.pullout.last;
    check('a redeploy during the replay: interrupted, refused under redeploy, nothing more called', L.ended === 'interrupted' && L.interruption === 'redeploy' && r.choices === 0 && r.ignored.redeploy === 1 && JSON.stringify(g.natives()) === '["cancel"]', JSON.stringify([L, g.natives()]));
  }
  // ---- (W4) a redeploy seen between the press tick and the timer's first look: nothing called at all
  for (const m of ['holster', 'cancel', 'equip']) {
    const g = world(src); g.install('pullout-' + m); g.takeOut();
    g.held = true;
    let k = 0;
    while (!rep(g).pullout.running && k++ < 20) g.step();
    const started = rep(g).pullout.running === true && g.nativeCalls().length === 0;
    g.redeploying = true; g.run(20); g.held = false; g.run(4);
    const r = rep(g), L = r.pullout.last;
    check(m + ': (W4) a redeploy before the first look: the replay started with no call, then interrupted, no game call ever', started && L && L.ended === 'interrupted' && g.nativeCalls().length === 0 && g.timers.size === 0, JSON.stringify([started, L, g.natives()]));
  }
  // ---- (W4) the timer refused at the press: the replay ends in the tick, no game call, nothing looked up again in it
  for (const m of ['holster', 'montage']) {
    const g = world(src, { noTimer: true }); g.install('pullout-' + m); g.takeOut(); g.press(6); g.run(20);
    const r = rep(g), L = r.pullout.last;
    check(m + ': (W4) no timer: ended error at the press, one choice, no game call, nothing but the choice in the tick', L && L.ended === 'error' && L.choice === 'press' && r.choices === 1 && g.nativeCalls().length === 0 && g.inTickCalls.every(x => x === 'choose') && L.binding === null && /no timer/.test(r.pullout['last-error']), JSON.stringify([L, g.inTickCalls, r.pullout['last-error']]));
  }
  // ---- (W4) the fixed ticks of a frame before the timers: still no call in a tick, the first call at the first look
  for (const m of ['holster', 'equip', 'montage']) {
    const g = world(src, { ticksFirst: true, allTick: true, equipInHand: m === 'equip' ? 'replay' : 'nothing' }); g.install('pullout-' + m); g.takeOut(); g.press(6); g.run(80);
    const own = g.log.filter(e => e.name !== 'choose' && !/^timer-/.test(e.name));
    check(m + ': (W4) ticks before timers: done, no game routine in a tick, the first call at the first look', last(g).ended === 'done' && g.inTickCalls.every(x => x === 'choose') && own.length > 0 && own[0].run === 1 && own.every(e => !e.inTick), JSON.stringify([last(g).ended, g.inTickCalls, own.map(e => [e.name, e.run])]));
  }
  // ---- the world gone during the replay
  {
    const g = world(src, { away: null }); g.install('pullout-holster'); g.takeOut();
    g.press(4); g.currentPc = { toString: () => '[Another]' }; g.run(20);
    const L = last(g);
    check('the world gone during the replay: ended gone, no choice, nothing more called, timer cleared', L.ended === 'gone' && rep(g).choices === 0 && JSON.stringify(g.natives()) === '["holster"]' && g.timers.size === 0, JSON.stringify([L, g.natives()]));
  }
  // ---- dispose during the replay
  {
    const g = world(src, { away: 6 }); g.install('pullout-holster'); g.takeOut();
    const k = g.key();
    g.press(2); g.run(1);
    k.dispose('test');
    g.run(100);
    const r = k.report();
    check('dispose during the replay: the timer cleared, every callback removed, no choice, nothing more called', g.timers.size === 0 && g.machines().every(m => g.cb(m) === 0) && r.choices === 0 && JSON.stringify(g.natives()) === '["holster"]' && r.pullout.last.ended === 'disposed' && g.key() === null, JSON.stringify([r.pullout, g.natives()]));
  }
  // ---- (checker, W4) dispose, or a new install, between the press tick and the timer's first look: the replay ends
  // at once as disposed, the timer cleared, no game call and no choice ever
  for (const how of ['dispose', 'install']) {
    const g = world(src); g.install('pullout-holster'); g.takeOut();
    const first = g.key();
    g.held = true;
    let k = 0;
    while (!first.report().pullout.running && k++ < 20) g.step();
    const started = first.report().pullout.running === true && g.nativeCalls().length === 0;
    if (how === 'dispose') first.dispose('test'); else g.install('pullout-holster');
    const r = first.report(), L = r.pullout.last;
    check('(checker) ' + how + ' before the first look: ended disposed at once, the timer cleared, no game call, no choice', started && !!L && L.ended === 'disposed' && g.timers.size === 0 && r.pullout.running === false && g.nativeCalls().length === 0 && r.choices === 0, JSON.stringify([started, L, g.timers.size, g.natives()]));
    g.held = false; g.run(40);
    check('(checker) ' + how + ' before the first look: nothing called afterwards', g.nativeCalls().length === 0 && first.report().choices === 0, JSON.stringify(g.natives()));
  }
  // ---- a new install during the replay
  {
    const g = world(src, { away: 6 }); g.install('pullout-holster'); g.takeOut();
    const first = g.key();
    g.press(2); g.run(1);
    const r2 = g.install('pullout-holster');
    g.run(60);
    check('a new install during the replay: the earlier disposed, its replay ended, one callback per machine, no timer left', r2['disposed-earlier'] === true && first.report().pullout.last.ended === 'disposed' && g.machines().every(m => g.cb(m) === 1) && g.timers.size === 0 && JSON.stringify(g.natives()) === '["holster"]', JSON.stringify([first.report().pullout, g.natives()]));
    g.run(4); g.takeOut(); g.press(6); g.run(80);
    check('a new install during the replay: the new one replays and chooses', rep(g).choices === 1 && rep(g).pullout.done === 1 && first.report().choices === 0, JSON.stringify(rep(g)));
  }
  // ---- the list not put back during the replay: the step halts, the replay ends, nothing more called
  {
    const g = world(src, { noRestore: true }); g.install('pullout-holster'); g.takeOut(); g.press(6); g.run(60);
    const r = rep(g);
    check('the list not put back at the hidden choice: halted, the replay ended, no equip, timer cleared', r.active === false && /not put back/.test(r.halted) && r.pullout.last.ended === 'halted' && !g.natives().includes('equip') && g.timers.size === 0, JSON.stringify([r.pullout, g.natives()]));
  }
  // ---- no engine frame number: the timer looks every run, the replay still works
  {
    const g = world(src, { noFrame: true }); g.install(); g.takeOut(); g.press(6); g.run(80);
    check('no engine frame number: done, one choice', last(g).ended === 'done' && rep(g).choices === 1, JSON.stringify(last(g)));
  }
  // ---- a press that version 1 ignores starts no replay
  {
    const g = world(src); g.install(); g.press(6); g.run(30);
    const p = g.control(); p.hand = p.puck; p.thr.active = true; p.thr.state = 'Equipping'; g.run(6); g.press(6); g.run(30);
    const r = rep(g);
    check('ignored presses (not in hand, not aiming): no replay, no call, no timer', r.choices === 0 && r.pullout.replays === 0 && g.nativeCalls().length === 0 && !g.log.some(e => e.name === 'timer-set'), JSON.stringify([r.ignored, g.log]));
  }
  // ---- two bodies: inert, as version 1
  {
    const g = world(src, { bodies: 2 }); const r = g.install('pullout-holster');
    check('two bodies: installed false, nothing attached, no timer', r.installed === false && /not three bodies/.test(r.why) && g.machines().every(m => g.cb(m) === 0) && g.timers.size === 0, JSON.stringify(r));
    g.takeOut(); g.press(6); g.run(20);
    check('two bodies: a press calls nothing', g.nativeCalls().length === 0 && g.calls === 0);
  }

  // ---------------------------------------------------------------- (c) words, size, labels, texts
  {
    const g = world(src);
    const r = g.install();
    check('no word: installed with the default mode cancel, the cancel check text in the reply', r.installed === true && r.mode === 'cancel' && r.word === null && g.lastRaw.includes(CANCEL_CHECK), JSON.stringify(r));
    g.ctx.scriptStageWord = 'state';
    const r2 = g.install();
    check('a stale foreign word (state): the default install, the word left as it was', r2.installed === true && r2.mode === 'cancel' && g.ctx.scriptStageWord === 'state', JSON.stringify(r2));
    const r3 = g.install('start-base-2000');
    check('a foreign word of the watcher: the default install, the word left', r3.installed === true && r3.mode === 'cancel' && g.ctx.scriptStageWord === 'start-base-2000');
    const r4 = g.install('light-emissive-top');
    check('a foreign word of the paint step: the default install, the word left', r4.mode === 'cancel' && g.ctx.scriptStageWord === 'light-emissive-top');
    const r5 = g.install('none');
    check('the bare word none is not its own: the default mode', r5.mode === 'cancel' && g.ctx.scriptStageWord === 'none');
    const api = g.key();
    const k = g.install('key-state');
    check('key-state with one installed: its report, nothing installed, the word cleared', k.word === 'key-state' && k['installed-version'] === 3 && k.version === 3 && !g.lastRaw.includes('"check"') && k.report && k.report.pullout && k.installed === undefined && g.key() === api && g.machines().every(m => g.cb(m) === 1) && g.ctx.scriptStageWord === '', JSON.stringify(k));
    const b = g.install('pullout-sideways');
    check('pullout-<unknown>: an error, nothing installed, the one installed kept, the word cleared', /unknown mode/.test(b.error) && g.key() === api && g.ctx.scriptStageWord === '', JSON.stringify(b));
    api.dispose('test');
    const k2 = g.install('key-state');
    check('key-state with none installed: installs with the default', k2.installed === true && k2.mode === 'cancel' && k2.word === 'key-state' && g.lastRaw.includes(CANCEL_CHECK), JSON.stringify(k2));
    g.currentPc = { toString: () => '[Another]' };
    const k3 = g.install('key-state');
    check('key-state after the world changed: not replied from the old one (installs afresh)', k3.report === undefined, JSON.stringify(k3));
  }
  {
    // key-state over version 1 (the setup's own step)
    const g = world(src);
    vm.runInContext(V1, g.ctx);
    const k = g.install('key-state');
    check('key-state over version 1: replies version 1\'s report without installing', k['installed-version'] === 1 && k.report && k.report.installed === true && k.report.pullout === undefined && g.machines().every(m => g.cb(m) === 1), JSON.stringify(k));
  }
  {
    // the reply's size with the longest fields this step writes: an error text, a refusal, a montage replay's record
    const g = world(src, { throwOn: { holster: true, cancel: true } }); g.install(); g.takeOut(); g.press(6); g.run(20);
    g.row.isSwapPending = undefined; g.run(4); g.press(6); g.run(10);
    g.row.isSwapPending = false; g.run(4);
    g.install('pullout-montage'); g.takeOut(); g.press(6); g.run(40);
    const s = g.install('key-state');
    const n = Buffer.byteLength(JSON.stringify(s));
    check('a key-state reply is under 6,900 bytes', n < 6900 && s.report.pullout.last.montages, n);
    const inst = JSON.stringify(g.install());
    check('an install reply is under 6,900 bytes', Buffer.byteLength(inst) < 6900, Buffer.byteLength(inst));
    check('every label of the reply lower-case and hyphenated', labelsOk(s).length === 0, labelsOk(s).join(','));
  }
  {
    // the bound itself: a report made too long is cut to an error, never sent whole
    const g = world(src); g.install(); const api = g.key();
    const real = api.report;
    api.report = () => Object.assign(real(), { 'long-field': 'x'.repeat(8000) });
    const s = vm.runInContext("global.scriptStageWord='key-state';" + src, g.ctx);
    check('an over-long reply is replaced by a short error', Buffer.byteLength(s) < 6900 && /exceeded bound/.test(s) && !s.includes('"check"'), Buffer.byteLength(s));
  }
  // ---------------------------------------------------------------- (e) (D1) the check text: exactly when installed
  {
    const none = [];
    { const g = world(src, { bodies: 2 }); const r = g.install(); none.push(['two bodies (inert)', g.lastRaw, r.installed === false]); }
    { const g = world(src); g.ctx.LibJavascript = { GetNetMode: () => 1 }; const r = g.install(); none.push(['not the standalone range (inert)', g.lastRaw, r.installed === false]); }
    {
      // an install that fails with an error text holding the very words of the check: the reply's text never holds the
      // check text (inside a string its quotes are escaped)
      const g = world(src);
      Object.defineProperty(g.pc, 'PlayerState', { get() { throw Error(CANCEL_CHECK + ' and three-body-puck-key:3:cancel:installed'); } });
      const r = g.install();
      none.push(['an install that throws (an error text with the words)', g.lastRaw, r.installed === false && /install failed/.test(r.why) && r.why.includes(CANCEL_CHECK)]);
    }
    { const g = world(src); g.pawns[1].thr.OnFixedTickBP.Add = () => { throw Error('no add'); }; const r = g.install(); none.push(['attach failed', g.lastRaw, r.installed === false && /attach failed/.test(r.why)]); }
    { const g = world(src); const r = g.install('pullout-sideways'); none.push(['an unknown mode (error)', g.lastRaw, /unknown mode/.test(r.error)]); }
    { const g = world(src); g.install(); const r = g.install('key-state'); none.push(['key-state over version 3 (a report, not an install)', g.lastRaw, r['installed-version'] === 3]); }
    {
      const g = world(src);
      const raw1 = vm.runInContext(V1, g.ctx);
      none.push(['version 1 installed (its own reply)', String(raw1), JSON.parse(raw1).installed === true]);
      const r = g.install('key-state');
      none.push(['key-state over version 1', g.lastRaw, r['installed-version'] === 1]);
    }
    for (const [name, raw, ok] of none) check('(D1) no check text: ' + name, ok && !raw.includes(CANCEL_CHECK) && !raw.includes('"check"'), raw.slice(0, 300));
    // only in the install reply: an install after a failed one, and an install that disposes an earlier one
    const g = world(src); g.ctx.LibJavascript = { GetNetMode: () => 1 }; g.install();
    g.ctx.LibJavascript = { GetNetMode: () => 0 }; const r = g.install();
    check('(D1) the check text in the install that succeeds after a failed one, once', r.installed === true && g.lastRaw.split(CANCEL_CHECK).length === 2, g.lastRaw);
    const r2 = g.install();
    check('(D1) the check text in an install that disposes an earlier one', r2.installed === true && r2['disposed-earlier'] === true && g.lastRaw.includes(CANCEL_CHECK), g.lastRaw);
  }
  // ---------------------------------------------------------------- (f) (D1b) cancel-early
  const NOL = { ms: {}, asks: null }, NOA = { early: [], again: [] };
  const EARLY = { cancelTakes: 2, away: 12, draw: 4, aimAfter: 4 };
  const runEarly = (o, m = 'cancel-early') => {
    const g = world(src, Object.assign({}, EARLY, o)); g.install('pullout-' + m); g.takeOut();
    g.before = g.nextIndex(); g.track = true; g.press(6); g.run(400); g.track = false;
    return g;
  };
  const after = (g, k) => { const n = g.natives().length, c = rep(g).choices; g.run(k); return g.natives().length === n && rep(g).choices === c && g.timers.size === 0; };
  for (const [tag, o] of [['queue', { earlyAsk: 'queue' }], ['queue, the state not readable (the progress tells the draw)', { earlyAsk: 'queue', noState: true }]]) {
    const g = runEarly(o), r = rep(g), L = r.pullout.last || NOL;
    const ask = g.earlyAsks[0] || {}, ch = g.log.find(e => e.name === 'choose');
    check('early, ' + tag + ': done, chosen once when the draw began, the other teammate', L && L.ended === 'done' && L.choice === 'drawn' && L.chosen === true && r.choices === 1 && g.before === 1 && g.nextIndex() === 2 && r.pullout.done === 1, JSON.stringify(L));
    check('early, ' + tag + ': the calls: the cancel, the early ask, the choice', JSON.stringify(g.natives()) === '["cancel","equip","choose"]', JSON.stringify(g.natives()));
    check('early, ' + tag + ': the early ask once, after the cancel took effect, the puck in hand', g.earlyAsks.length === 1 && ask.machineActive === false && ask.frame >= g.deactivatedAt && ask.st === 2, JSON.stringify([g.earlyAsks, g.deactivatedAt]));
    check('early, ' + tag + ': the choice not before the put-away is over', ch && g.awayDoneAt !== null && ch.frame >= g.awayDoneAt && ch.inTick === false, JSON.stringify([ch, g.awayDoneAt]));
    check('early, ' + tag + ': the report: asks early once at the cancel seen, none again', !!L.asks && (L.asks || NOA).early.length === 1 && (L.asks || NOA).again.length === 0 && (L.asks || NOA)['cancel-seen-ms'] !== null && (L.asks || NOA).early[0] === (L.asks || NOA)['cancel-seen-ms'] && L['equip-asked-ms'] === (L.asks || NOA).early[0], JSON.stringify(L.asks));
    check('early, ' + tag + ': no other item in hand from the press to the end', g.handLog.length > 50 && g.handLog.every(x => x === 'puck'), JSON.stringify(g.handLog.filter(x => x !== 'puck').length));
    check('early, ' + tag + ': within the limits, the timer cleared, nothing called after the end', L.ms.total < 1000 && after(g, 300), JSON.stringify(L.ms));
    check('early, ' + tag + ': every label lower-case and hyphenated', labelsOk(r).length === 0 && LABEL_FIELDS.map(k => L[k]).every(v => typeof v !== 'string' || /^[a-z0-9-]+$/.test(v)), JSON.stringify(L));
    g.run(6); g.takeOut(); g.press(6); g.run(400);
    check('early, ' + tag + ': a later press replays and chooses again (next back to 1)', rep(g).choices === 2 && rep(g).pullout.done === 2 && g.nextIndex() === 1, JSON.stringify(rep(g).pullout));
  }
  {
    const g = runEarly({ earlyAsk: 'ignore' }), r = rep(g), L = r.pullout.last || NOL;
    const ch = g.log.find(e => e.name === 'choose') || {}, eqs = g.log.filter(e => e.name === 'equip');
    check('early, the ask ignored: done, chosen once when the hand left the puck, asked again at once', L.ended === 'done' && L.choice === 'hidden' && r.choices === 1 && g.nextIndex() === 2 && eqs.length === 2 && eqs[1].frame === ch.frame && ch.frame >= g.awayDoneAt, JSON.stringify([L, g.natives()]));
    check('early, the ask ignored: the calls: cancel, early ask, choice, the ask again', JSON.stringify(g.natives()) === '["cancel","equip","choose","equip"]', JSON.stringify(g.natives()));
    check('early, the ask ignored: the report: one early, one again, the draw limit from the again ask', (L.asks || NOA).early.length === 1 && (L.asks || NOA).again.length === 1 && L['equip-asked-ms'] === (L.asks || NOA).again[0] && (L.asks || NOA).again[0] > (L.asks || NOA).early[0], JSON.stringify(L.asks));
    check('early, the ask ignored: nothing after the end', after(g, 300));
    // never worse than cancel: the same stand-in in mode cancel
    const c = runEarly({ earlyAsk: 'ignore' }, 'cancel'), Lc = last(c) || NOL;
    check('early, the ask ignored: no later than cancel on the same stand-in (done, total, the other item in hand as long)', Lc.ended === 'done' && L.ms.total <= Lc.ms.total && g.handLog.filter(x => x !== 'puck').length <= c.handLog.filter(x => x !== 'puck').length, JSON.stringify([L.ms, Lc.ms]));
  }
  {
    const g = runEarly({ earlyAsk: 'back' }), r = rep(g), L = r.pullout.last || NOL;
    check('early, the puck brought back at once: done, chosen once at the end, nothing but the puck in hand', L.ended === 'done' && L.choice === 'back' && r.choices === 1 && g.nextIndex() === 2 && JSON.stringify(g.natives()) === '["cancel","equip","choose"]' && g.handLog.every(x => x === 'puck') && g.earlyAsks.length === 1 && g.earlyAsks[0].machineActive === false, JSON.stringify([L, g.natives()]));
    check('early, the puck brought back at once: the report, nothing after', (L.asks || NOA).early.length === 1 && (L.asks || NOA).again.length === 0 && after(g, 300), JSON.stringify(L.asks));
  }
  {
    // (checker) the cancel takes effect unseen by the getters, the hand leaves the puck and the puck comes back: done
    // as cancel ends on the same stand-in (never worse than cancel), one choice, the ask again only
    const g = runEarly({ earlyAsk: 'ignore', cancelHidden: true }), r = rep(g), L = r.pullout.last || NOL;
    const c = runEarly({ earlyAsk: 'ignore', cancelHidden: true }, 'cancel'), Lc = last(c) || NOL;
    check('early, the cancel unseen by the getters but the hand left the puck: done as cancel, chosen hidden once, no early ask', L.ended === 'done' && L.choice === 'hidden' && r.choices === 1 && g.nextIndex() === 2 && JSON.stringify(g.natives()) === '["cancel","choose","equip"]' && (L.asks || NOA).early.length === 0 && (L.asks || NOA).again.length === 1 && Lc.ended === 'done' && L.ms.total <= Lc.ms.total && after(g, 300), JSON.stringify([L, Lc.ms, g.natives()]));
  }
  {
    // the cancel never takes effect: the away limit, the choice at the stall, nothing more
    const g = runEarly({ cancelTakes: undefined, away: null }), r = rep(g), L = r.pullout.last || NOL;
    check('early, the cancel never takes effect: stalled away at 1000 ms, chosen at the stall, no ask', L.ended === 'stalled-away' && L.choice === 'stall' && L.chosen === true && r.choices === 1 && r.pullout.stalled.away === 1 && JSON.stringify(g.natives()) === '["cancel","choose"]' && L.ms.total >= 1000 && L.ms.total < 1100 && after(g, 300), JSON.stringify([L, g.natives()]));
  }
  {
    // the cancel takes effect, the early ask ignored and the put-away never ends: the draw limit from the early ask
    const g = runEarly({ earlyAsk: 'ignore', away: null }), r = rep(g), L = r.pullout.last || NOL;
    check('early, the put-away never ends: stalled draw 2000 ms after the early ask, chosen at the stall, one ask, nothing after', L.ended === 'stalled-draw' && L.choice === 'stall' && L.chosen === true && r.choices === 1 && r.pullout.stalled.draw === 1 && JSON.stringify(g.natives()) === '["cancel","equip","choose"]' && L.ms.total - (L.asks || NOA).early[0] >= 2000 && L.ms.total - (L.asks || NOA).early[0] < 2100 && after(g, 300), JSON.stringify([L, g.natives()]));
  }
  {
    const g = runEarly({ earlyAsk: 'queue', aimAfter: 100000 }), r = rep(g), L = r.pullout.last || NOL;
    check('early, queued but never aiming: chosen at the draw, stalled draw, one choice, nothing after', L.ended === 'stalled-draw' && L.choice === 'drawn' && r.choices === 1 && JSON.stringify(g.natives()) === '["cancel","equip","choose"]' && after(g, 300), JSON.stringify([L, g.natives()]));
  }
  {
    const g = runEarly({ earlyAsk: 'ignore', draw: null }), r = rep(g), L = r.pullout.last || NOL;
    check('early, the again ask never honoured: stalled draw 2000 ms after the again ask, one choice, two asks, nothing after', L.ended === 'stalled-draw' && L.choice === 'hidden' && r.choices === 1 && g.natives().filter(x => x === 'equip').length === 2 && L.ms.total - (L.asks || NOA).again[0] >= 2000 && L.ms.total - (L.asks || NOA).again[0] < 2100 && after(g, 300), JSON.stringify([L, g.natives()]));
  }
  {
    // the early ask throws: the replay ends as an error, the choice made, nothing more
    const g = runEarly({ earlyAsk: 'queue', throwOn: { equip: true } }), r = rep(g), L = r.pullout.last || NOL;
    check('early, the early ask throws: ended error, chosen at the stall, nothing more called', L.ended === 'error' && L.choice === 'stall' && r.choices === 1 && r.pullout.errors === 1 && JSON.stringify(g.natives()) === '["cancel","equip","choose"]' && after(g, 300), JSON.stringify([L, g.natives()]));
  }
  {
    // a swap begins after the early ask: interrupted, the choice refused as a swap, nothing more
    const g = world(src, Object.assign({}, EARLY, { earlyAsk: 'queue' })); g.install('pullout-cancel-early'); g.takeOut();
    g.press(4); g.run(4);
    const asked = g.earlyAsks.length === 1;
    g.startSwap(30); g.run(60);
    const r = rep(g), L = r.pullout.last || NOL;
    check('early, a swap after the early ask: interrupted, refused under swap, nothing more called', asked && L.ended === 'interrupted' && L.interruption === 'swap' && r.choices === 0 && r.ignored.swap === 1 && JSON.stringify(g.natives()) === '["cancel","equip"]' && g.timers.size === 0, JSON.stringify([asked, L, g.natives()]));
  }
  {
    // a second press during the early replay: counted under replay, one choice, one replay
    const g = world(src, Object.assign({}, EARLY, { earlyAsk: 'queue' })); g.install('pullout-cancel-early'); g.takeOut();
    g.press(4); g.run(4); g.press(4); g.run(200);
    const r = rep(g);
    check('early, a second press during the replay: under replay, one choice, one replay, done', r.presses === 2 && r.ignored.replay === 1 && r.choices === 1 && r.pullout.replays === 1 && r.pullout.done === 1 && g.earlyAsks.length === 1, JSON.stringify([r.presses, r.ignored, r.pullout]));
  }
  {
    const g = world(src); g.install();
    check('early: never the default (the report says the default cancel)', rep(g).pullout.default === 'cancel' && rep(g).pullout.mode === 'cancel', JSON.stringify(rep(g).pullout));
  }
  check('the file is under 65,535 bytes', Buffer.byteLength(src) < 65535, Buffer.byteLength(src));
  check('the file is ASCII with LF line ends', /^[\x0a\x20-\x7e]*$/.test(src));
  const user = (() => { try { return os.userInfo().username; } catch (e) { return null; } })();
  check('no machine path or user name in the step or this test', !/[A-Za-z]:[\\/]|\/Users\/|\\Users\\/.test(src) && !(user && (src.includes(user) || SELF.includes(user))));
  check('the step never possesses, presses, sets a view, binds a key or saves', !/TryPossessOtherPawn|UMTInput|ForceViewRotation|SetControlRotation|K2_SetActor|BindAction|BindKey|setTimeout|SaveGame|SaveConfig|'Fire'|AbilityConfirm/.test(src));
  check('the step never moves a state machine', !/transitionTo|TransitionTo|activateStateMachine|ActivateStateMachine|ExitStateMachine|K2_EndAbility|K2_ActivateAbility/.test(src));
  check('the step writes the list in exactly two places', (src.match(/ps\.AvatarStates=/g) || []).length === 2);
  check('one timer in the text, set in the replay only', (src.match(/setInterval\(/g) || []).length === 1 && /function startReplay[\s\S]*setInterval\(/.test(src) && !/function look[\s\S]*setInterval\(/.test(src.slice(src.indexOf('function look'))));
  check('the native routines of the replay are exactly the listed ones', ['HolsterItem(', 'EquipItemBySlot(', 'K2_CancelAbility(', 'SetHasBeenEquipped(', 'Montage_Play(', 'PlayEquippableMontage('].every(x => src.includes(x)));
  check('the header cites the bundle line for each call', ['19581', '32832', '72896', '76353', '72895', '2507', '2515', '2510'].every(x => src.slice(0, 6000).includes(x)));
  check('chooseOther is version 1\'s, line for line', (() => { const a = V1.slice(V1.indexOf(' function chooseOther'), V1.indexOf(' // ---- readings')); return a.length > 1000 && src.includes(a); })());
  return C;
}

// ---------------------------------------------------------------- run
function runAll(src) {
  const parts = [];
  const add = (name, r) => parts.push({ name, passed: r.passed, failed: r.failed, fails: r.fails });
  try { add('version 1 test, word pullout-none', derived(src, 'pullout-none', false)); } catch (e) { parts.push({ name: 'v1 none', passed: 0, failed: 1, fails: ['threw: ' + e] }); }
  try { add('version 1 test, default mode, the stand-in as it is (the timer run after each tick)', derived(src, null, false)); } catch (e) { parts.push({ name: 'v1 default', passed: 0, failed: 1, fails: ['threw: ' + e] }); }
  try { add('version 1 test, default mode, cancel, holster and equip honoured at once', derived(src, null, true)); } catch (e) { parts.push({ name: 'v1 default natives', passed: 0, failed: 1, fails: ['threw: ' + e] }); }
  try { add('replay, words, texts', suite(src)); } catch (e) { parts.push({ name: 'suite', passed: 0, failed: 1, fails: ['threw: ' + (e && e.stack || e)] }); }
  return parts;
}

// ---------------------------------------------------------------- (d) planted faults
const FAULTS = [
  // (W4) the first call back in the press tick, in several forms
  ['(W4) the holster made in the press tick', "  R.callFirst=callFirst;\n  try{timer=setInterval(", "  R.callFirst=callFirst;if(mode==='holster')pawn.HolsterItem(hand,false,false);\n  try{timer=setInterval("],
  ['(W4) the first look run at once inside the press tick', "catch(e){pfail('timer',e);timer=null;if(R.where===null){R.where='press';R.chosen=choose(now0);}return endReplay('error',true);}\n }", "catch(e){pfail('timer',e);timer=null;if(R.where===null){R.where='press';R.chosen=choose(now0);}return endReplay('error',true);}\n  look();\n }"],
  ['(W4) the equip of the equip mode made in the press tick', "   if(!S.active)return endReplay('halted',true);\n  }", "   if(!S.active)return endReplay('halted',true);\n   if(mode==='equip')pawn.EquipItemBySlot(PUCK_SLOT);\n  }"],
  ['(W4) the cancel made in the press tick', "  R.callFirst=callFirst;\n  try{timer=setInterval(", "  R.callFirst=callFirst;if(mode==='cancel')hand.GetPrimaryAbilityInstance().K2_CancelAbility();\n  try{timer=setInterval("],
  ['(W4) the montage and equip choice moved out of the press tick', "  if(mode==='montage'||mode==='equip'){\n   R.where='press';R.chosen=choose(now0);", "  if(false){\n   R.where='press';R.chosen=choose(now0);"],
  ['(W4) a rebind looked up inside the press tick', "S.active&&!inTick){bound=rebind(r.pawn);}", "S.active){bound=rebind(r.pawn);}"],
  ['(W4) the first look makes no call', "   if(R.phase==='call')return firstCall(t);", "   if(R.phase==='call'){R.phase=mode==='montage'||mode==='equip'?'draw':'away';R['equip-ms']=t;return;}"],
  ['(W4) the replay clock started at the first look', "item:hand,at:Date.now(),frame:null,phase:'call'", "item:hand,at:Date.now()+7,frame:null,phase:'call'"],
  ['(W2) the end frame not reported', "'press-wall-ms':r.at,'end-frame':r.frame};", "'press-wall-ms':r.at,'end-frame':null};"],
  ['the choice made at the press in holster', "    R.phase='away';\n    pawn.HolsterItem(hand,false,false);", "    R.phase='away';R.where='press';R.chosen=choose(S['last-choice-frame']);\n    pawn.HolsterItem(hand,false,false);"],
  ['the timer not cleared at the end', "  if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}\n  if(!R)return;", "  if(!R)return;"],
  ['the away limit never reached', 'AWAY_MS=1000', 'AWAY_MS=100000'],
  ['the draw limit never reached', 'DRAW_MS=2000', 'DRAW_MS=2000000'],
  ['no choice at an away stall', "P.stalled.away++;R.where='stall';R.chosen=choose(pressFrame);", "P.stalled.away++;R.where='stall';"],
  ['a retry of the equip at a draw stall', "{P.stalled.draw++;return endReplay('stalled-draw');}", "{P.stalled.draw++;R.pawn.EquipItemBySlot(PUCK_SLOT);return endReplay('stalled-draw');}"],
  ['presses during a replay not counted', 'if(held&&!R.held){S.presses++;S.ignored.replay++;S.mustRelease=true;}', ''],
  ['a press during a replay not latched (counted again after the replay)', 'S.ignored.replay++;S.mustRelease=true;}', 'S.ignored.replay++;}'],
  ['the aim test without String() (a name object never equals the label)', 'String(read(()=>m.GetCurrentStateName()))===AIM_STATE', 'read(()=>m.GetCurrentStateName())===AIM_STATE'],
  ['the fixed tick counting presses during a replay', 'if(held&&!wasHeld&&!R){', 'if(held&&!wasHeld){'],
  ['a key held through counted as a new press', "if(S.mustRelease)S['held-through']++;else onPress(", 'onPress('],
  ['no rebind', 'bound=rebind(r.pawn);', "bound='same';"],
  ['no first-raise call', 'hand.SetHasBeenEquipped(false);R.first=true;', 'R.first=true;'],
  ['the first-raise call in plain holster', "if(mode==='holster-first'||mode==='cancel-first')", "if(mode.indexOf('holster')===0||mode==='cancel-first')"],
  ['the put-away skipping its animation', '    pawn.HolsterItem(hand,false,false);', '    pawn.HolsterItem(hand,true,false);'],
  ['cancel mode holstering instead', '    ab.K2_CancelAbility();', '    pawn.HolsterItem(hand,false,false);'],
  ['the default mode none', "DEFAULT_MODE='cancel'", "DEFAULT_MODE='none'"],
  ['a foreign word cleared', "const word=String(global.scriptStageWord||'');", "const word=String(global.scriptStageWord||'');global.scriptStageWord='';"],
  ['key-state installing over an installed step', "if(r&&r.installed===true&&r['world-current']===true)", 'if(false)'],
  ['dispose leaving the replay', "try{endReplay('disposed');}catch(e){}", ''],
  ['no interruption by a swap or redeploy', 'if(swapNow||redeployNow||read(()=>pc.K2_GetPawn())!==R.pawn){', 'if(false){'],
  ['done before Targeting', "if(isPuck(hand)&&aimingWith(hand))return endReplay('done');", "if(isPuck(hand))return endReplay('done');"],
  ['equip mode without the equip', 'else pawn.EquipItemBySlot(PUCK_SLOT);', 'else{}'],
  ['the arms montage not from its start', 'AnimScriptInstance.Montage_Play(m,1,1,0,false)],\n   [\'body-third\'', "AnimScriptInstance.Montage_Play(m,1,1,0.2,false)],\n   ['body-third'"],
  ['a montage played when another is missing', 'if(missing.length){', 'if(false){'],
  ['a timer at install', "  S.installed=true;\n  global.threeBodyPuckKey=api;", "  S.installed=true;timer=setInterval(()=>{},LOOK_MS);\n  global.threeBodyPuckKey=api;"],
  ['no choice when step (1) throws', "   pfail('start-'+mode,e);\n   if(R.where===null){R.where='press';R.chosen=choose(S['last-choice-frame']);}", "   pfail('start-'+mode,e);"],
  ['mode none replaying', "if(mode==='none'){choose(now.frame);return;}", ''],
  ['chooseOther writing the wrong order', 'changed[p1]=S0[o];changed[p2]=S0[n];', 'changed[p1]=S0[n];changed[p2]=S0[o];'],
  ['a label not hyphenated', "R.chosen=choose(pressFrame);return endReplay('stalled-away');", "R.chosen=choose(pressFrame);return endReplay('stalledAway');"],
  ['key-state not clearing its word', "  global.scriptStageWord='';\n  const existing", '  const existing'],
  ['the rebind leaving the old callback', 'try{if(!UJavascriptLibrary.IsPendingKill(binding.machine))binding.machine.OnFixedTickBP.Remove(binding.fn);}catch(e){pfail(\'unbind\',e);}', ''],
  ['the equip asked again after the draw starts', "     R['equip-ms']=t;R.phase='draw';\n     return;", "     R['equip-ms']=t;\n     return;"],
  ['a failed equip retried', "   pfail('replay-'+R.phase,e);", "   pfail('replay-'+R.phase,e);try{R.pawn.EquipItemBySlot(PUCK_SLOT);}catch(x){}"],
  // (D1) version 3 and the check text
  ['(D1) the default still holster', "DEFAULT_MODE='cancel'", "DEFAULT_MODE='holster'"],
  ['(D1) the check text in a failed install (inert)', "return finish(Object.assign(reply,{installed:false,why:why,bodies:S.bodies,attached:[]}));", "return finish(Object.assign(reply,{installed:false,check:checkOf(mode),why:why,bodies:S.bodies,attached:[]}));"],
  ['(D1) the check text of cancel in another mode', "check:checkOf(mode),bodies:3", "check:checkOf('cancel'),bodies:3"],
  ['(D1) the check text in the error reply of an unknown mode', "word:word,installed:null,error:'ERROR: unknown mode (", "word:word,installed:null,check:checkOf('cancel'),error:'ERROR: unknown mode ("],
  ['(D1) the check text in every reply from the start (failed installs and their error texts too)', "const reply={step:'three-body-puck-key',version:VERSION,mode:mode,word:own};", "const reply={step:'three-body-puck-key',version:VERSION,mode:mode,word:own,check:checkOf(mode)};"],
  ['(D1) the check text in a key-state reply (over version 1 too)', "'installed-version':existing.version||1,report:r}", "'installed-version':existing.version||1,check:checkOf(mode),report:r}"],
  ['(D1) the check text without its version', "'three-body-puck-key:'+VERSION+':'", "'three-body-puck-key:'+2+':'"],
  ['(D1) the version still 2', "const VERSION=3,", "const VERSION=2,"],
  ['(D1) no check text in the install reply', "check:checkOf(mode),bodies:3", "bodies:3"],
  // (D1b) cancel-early
  ['(D1b) the early ask made before the cancel took effect', "if(E.seen!==null&&puckIn&&!E.early.length&&!E.again.length){", "if(puckIn&&!E.early.length&&!E.again.length){"],
  ['(D1b) the early ask made with the puck out of the hand', "if(E.seen!==null&&puckIn&&!E.early.length&&!E.again.length){", "if(E.seen!==null&&!E.early.length&&!E.again.length){"],
  ['(D1b) two choices in one replay', "if(R.where===null){R.where='back';", "{R.where='back';"],
  ['(D1b) no second ask when another item comes into the hand', "if(!E.again.length){R.pawn.EquipItemBySlot(PUCK_SLOT);E.again.push(t);R['equip-ms']=t;R.phase='draw';return;}", ""],
  ['(D1b) the ask again without bound', "if(!E.again.length){R.pawn", "if(true){R.pawn"],
  ['(D1b) the replay done without the cancel having taken effect', "if((E.seen!==null||R['away-ms']!==null)&&puckIn&&aimingWith(hand)){", "if(puckIn&&aimingWith(hand)){"],
  ['(D1b, checker) done only when the getters saw the cancel (a puck back after the hand left it never done)', "if((E.seen!==null||R['away-ms']!==null)&&puckIn&&aimingWith(hand)){", "if(E.seen!==null&&puckIn&&aimingWith(hand)){"],
  ['(D1b) a stall after which the step calls on', "{P.stalled.draw++;if(R.where===null){R.where='stall';R.chosen=choose(pressFrame);}return endReplay('stalled-draw');}", "{P.stalled.draw++;if(R.where===null){R.where='stall';R.chosen=choose(pressFrame);}R.pawn.EquipItemBySlot(PUCK_SLOT);return endReplay('stalled-draw');}"],
  ['(D1b) the choice missing at a draw stall', "{P.stalled.draw++;if(R.where===null){R.where='stall';R.chosen=choose(pressFrame);}return endReplay('stalled-draw');}", "{P.stalled.draw++;return endReplay('stalled-draw');}"],
  ['(D1b) the choice missing at an away stall', "if(t>=AWAY_MS){P.stalled.away++;if(R.where===null){R.where='stall';R.chosen=choose(pressFrame);}return endReplay('stalled-away');}", "if(t>=AWAY_MS){P.stalled.away++;return endReplay('stalled-away');}"],
  ['(D1b) the early mode as the default', "DEFAULT_MODE='cancel'", "DEFAULT_MODE='cancel-early'"],
  ['(D1b) the choice made at the early ask', "E.early.push(t);R['equip-ms']=t;R.phase='draw';", "E.early.push(t);R['equip-ms']=t;R.phase='draw';R.where='press';R.chosen=choose(pressFrame);"],
  ['(D1b) the draw told by the state only', "||(typeof prog==='number'&&typeof E.prog==='number'&&prog<E.prog)", ""],
  ['(D1b) the asks not reported', "if(r.early)P.last.asks=", "if(false)P.last.asks="]
];

const parts = runAll(SRC);
let passed = 0, failed = 0;
for (const p of parts) {
  passed += p.passed; failed += p.failed;
  console.log(p.name + ': ' + p.passed + ' passed, ' + p.failed + ' failed');
  for (const f of p.fails) console.log('  FAIL ' + f);
}
let caught = 0;
for (const [name, a, b] of FAULTS) {
  const n = SRC.split(a).length - 1;
  if (n !== 1) { console.log('fault not planted (found ' + n + ' times): ' + name); continue; }
  const bad = SRC.replace(a, () => b);
  const r = runAll(bad);
  const f = r.reduce((s, p) => s + p.failed, 0);
  if (f > 0) caught++; else console.log('fault NOT caught: ' + name);
}
console.log(passed + ' passed, ' + failed + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught');
process.exit(failed || caught !== FAULTS.length ? 1 : 0);

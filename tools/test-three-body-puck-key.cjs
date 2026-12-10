// Offline test of mod/three-body-puck-key.js (and a run of mod/probe/three-body-key-walk.js over it) against
// stand-ins: a player state whose next body follows the ring rule of tools/pending/three-body/design.md F4, three
// pawns each with a swap machine and a puck throw machine, the held action, and the HUD store. The stand-ins are
// ours: this shows the step's logic, not the game's answers. Run: node tools/test-three-body-puck-key.cjs
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const STEP = fs.readFileSync(path.join(ROOT, 'mod/three-body-puck-key.js'), 'utf8');
const WALK = fs.readFileSync(path.join(ROOT, 'mod/probe/three-body-key-walk.js'), 'utf8');
let passed = 0, failed = 0;
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : ': ' + String(detail).slice(0, 500))); } };

function event() {
  const e = { callbacks: new Set(), Add(fn) { if (e.addThrows) throw Error('attach failed'); e.callbacks.add(fn); }, Remove(fn) { e.callbacks.delete(fn); },
    fire() { for (const fn of Array.from(e.callbacks)) fn(); } };
  return e;
}
function machine(name) {
  const m = { name, active: false, state: 'None', dead: false, OnFixedTickBP: event(), IsActive() { return m.active; }, GetCurrentStateName() { return m.state; },
    IsGroupActive(g) { return m.active && g === 'TransferGroup' && m.state === 'StartTransfer'; }, toString: () => '[' + name + ' ]' };
  return m;
}

function makeGame(opt = {}) {
  const n = opt.bodies || 3;
  const g = { frame: 100, held: false, writes: 0, calls: 0, opt };
  const mkBody = i => {
    const swap = machine('SwapSM_' + i), thr = machine('ThrowSM_' + i);
    const puck = { GetSlot: () => 32, GetPrimaryAbilityInstance: () => ({ ThrowSM: thr }), toString: () => '[Puck_' + i + ' ]' };
    const gun = { GetSlot: () => 1, toString: () => '[Gun_' + i + ' ]' };
    const pawn = { i, alive: true, hand: gun, gun, puck, swap, thr, IsAlive() { return this.alive; }, GetPrimaryEquippedItem() { return this.hand; },
      GetSpectreAbilitySystemComponent: () => ({ ActivatableAbilities: { Items: [{ ReplicatedInstances: [{ SwapSM: swap, toString: () => '[GA_Swap_C_' + i + ' x]' }] }] } }),
      toString: () => '[Pawn_' + i + ' ]' };
    const st = { id: i + 1, getAvatarId: () => i + 1, getPawn: () => pawn, toString: () => '[State_' + i + ' ]' };
    pawn.AvatarState = { GetAllInventoryItems: () => ({ OutItems: [gun, puck] }) };
    return st;
  };
  let listed = Array.from({ length: n }, (_, i) => mkBody(i));
  g.states = listed.slice();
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
    set AvatarStates(v) { g.writes++; if (opt.listReadOnly) return; if (opt.noRestore && g.writes % 2 === 0) return; listed = Array.from(v); },
    GetNextUncontrolledAvatar: () => (slot ? slot.getPawn() : null),
    UpdateNextAvatarState: () => { if (opt.updateThrows) throw Error('update refused'); update(); },
    GetActiveRedeployActor: () => (g.redeployActor ? { toString: () => '[Puck_1]' } : null),
    IsRedeployInProgress: () => !!g.redeploying
  };
  const pc = { PlayerState: ps, K2_GetPawn: () => control, IsInputKeyDown: () => false, toString: () => '[BP_SpectreShootingRangeController_C_1]' };
  const row = { owner: ps, isSwapInProgress: false, isSwapPending: false };
  g.row = row; g.ps = ps; g.pc = pc;
  update(); g.calls = 0;
  g.nextIndex = () => g.pawns.indexOf(slot ? slot.getPawn() : null);
  g.controlIndex = () => g.pawns.indexOf(control);
  g.order = () => listed.map(s => s.id);
  g.possess = i => { control = g.pawns[i]; update(); };
  g.currentPc = pc;
  const ctx = { GWorld: {}, LocalRangeController: pc, JSON, String, Array, Error, Object, Map, Set, Math, Date, Number,
    LibJavascript: { GetNetMode: () => 0 },
    LibGameplay: { GetPlayerController: () => g.currentPc, GetGameState: () => ({ GetMaxAvatarsPerPlayer: () => opt.max || n }) },
    LibFixedTick: { GetCurrentFrame: () => { if (opt.frameThrows) throw Error('no frame'); return g.frame; } },
    LibSpectreGameplay: { IsPlayerActionHeld: (pawn, action) => { if (opt.heldThrows) throw Error('held refused'); return action === 'DualityEquipment' && pawn === control && g.held; } },
    UJavascriptLibrary: { IsPendingKill: o => { if (o.dead === 'throw') throw Error('dead object'); return !!o.dead; } },
    debug: { MobXStore: { players: new Map([[1, { owner: {}, isSwapInProgress: false, isSwapPending: false }], [2, row]]) } },
    FKey: function () { this.KeyName = ''; },
    UMTInputBlueprintFunctionLibrary: { '^AAgNh6FqdtXuHkP3IqNE87lBE': (c, action, ev) => g.input(action, ev) }
  };
  ctx.global = ctx;
  // A small clock for the probe's timer.
  g.timers = new Map(); let nextId = 1; g.wall = 1000000;
  ctx.setInterval = (fn, ms) => { const id = nextId++; g.timers.set(id, fn); return id; };
  ctx.clearInterval = id => { g.timers.delete(id); };
  ctx.Date = { now: () => g.wall };
  vm.createContext(ctx);
  g.ctx = ctx;
  g.install = () => JSON.parse(vm.runInContext(STEP, ctx));
  g.walk = word => { ctx.scriptStageWord = word; return JSON.parse(vm.runInContext(WALK, ctx)); };
  g.key = () => ctx.threeBodyPuckKey;
  g.machines = () => g.pawns.flatMap(p => [p.swap, p.thr]);
  // One fixed tick: the frame advances, the machines' delegates fire (all, or only running ones with opt.onlyActive).
  g.tick = () => { g.frame++; g.sim(); for (const m of g.machines()) if (!opt.onlyActive || m.active) m.OnFixedTickBP.fire(); };
  g.ticks = k => { for (let i = 0; i < k; i++) g.tick(); };
  g.control = () => control;
  // The original, in a few lines: the puck press takes the puck out and the throw aims; a second press does nothing;
  // the cancel puts it away; the swap press runs the swap machine and possesses the next body.
  g.pending = [];
  g.input = (action, ev) => { g.pending.push([action, ev]); };
  g.sim = () => {
    for (const [action, ev] of g.pending.splice(0)) {
      const p = control;
      if (action === 'DualityEquipment') { g.held = ev === 0; if (ev === 0) { const sw = g.pawns.find(q => q.swap.active); if (sw) g.wantPuck = true; else if (p.hand !== p.puck) { p.hand = p.puck; p.thr.active = true; p.thr.state = 'Targeting'; } } }
      if (action === 'AbilityCancel' && ev === 0 && p.hand === p.puck) { p.hand = p.gun; p.thr.active = false; p.thr.state = 'None'; }
      if (action === 'UseDualitySwap' && ev === 0 && !p.swap.active) { p.swap.active = true; p.swap.state = 'StartTransfer'; g.swapLeft = 20; g.swapFrom = p; g.row.isSwapInProgress = true; }
    }
    if (g.swapLeft !== undefined && --g.swapLeft <= 0) {
      const from = g.swapFrom; g.swapLeft = undefined; from.swap.active = false; from.swap.state = 'None'; g.row.isSwapInProgress = false;
      control = slot.getPawn(); update();
      if (g.wantPuck) { g.wantPuck = false; control.hand = control.puck; control.thr.active = true; control.thr.state = 'Targeting'; }
    }
  };
  // Direct presses for the step's own cases (no probe).
  g.press = (k = 3) => { g.held = true; g.ticks(k); g.held = false; g.tick(); };
  g.takeOut = () => { const p = control; p.hand = p.puck; p.thr.active = true; p.thr.state = 'Targeting'; g.tick(); };
  g.putAway = () => { const p = control; p.hand = p.gun; p.thr.active = false; p.thr.state = 'None'; g.tick(); };
  return g;
}

// 1. install with three bodies
{
  const g = makeGame();
  const r = g.install();
  check('install: installed, three bodies, six machines attached', r.installed === true && r.bodies === 3 && r.attached.length === 6 && /OnFixedTickBP/.test(r['attached-to']), JSON.stringify(r));
  check('install: one callback on each machine', g.machines().every(m => m.OnFixedTickBP.callbacks.size === 1));
  check('install: the global has report and dispose', typeof g.key().report === 'function' && typeof g.key().dispose === 'function');
  check('install: nothing written, nothing called', g.writes === 0 && g.calls === 0);
}
// 2. one press while aiming: one choice, the other teammate
{
  const g = makeGame(); g.install(); g.ticks(2);
  g.takeOut(); g.ticks(3);
  const before = g.nextIndex();
  g.press(1);
  const r = g.key().report();
  check('one press while aiming: one press, one choice', r.presses === 1 && r.choices === 1, JSON.stringify(r));
  check('one press: the next body is the other teammate', before === 1 && g.nextIndex() === 2, [before, g.nextIndex()]);
  check('one press: the list is as before, the body in control the same', JSON.stringify(g.order()) === '[1,2,3]' && g.controlIndex() === 0);
  check('one press: the last choice is from 1 to 2', r['last-choice'] && r['last-choice'].from === 1 && r['last-choice'].to === 2, JSON.stringify(r['last-choice']));
}
// 3. a press held across many ticks counts once
{
  const g = makeGame(); g.install(); g.takeOut(); g.ticks(2);
  g.press(40);
  const r = g.key().report();
  check('held across 40 ticks: one press, one choice', r.presses === 1 && r.choices === 1, JSON.stringify(r));
}
// 4. two presses: there and back
{
  const g = makeGame(); g.install(); g.takeOut(); g.ticks(2);
  g.press(2); const a = g.nextIndex();
  g.press(2); const b = g.nextIndex();
  const r = g.key().report();
  check('two presses: two choices, next 2 then 1', r.presses === 2 && r.choices === 2 && a === 2 && b === 1, JSON.stringify([r.presses, r.choices, a, b]));
  check('two presses: the list was written once and put back once', g.writes === 2 && JSON.stringify(g.order()) === '[1,2,3]', g.writes);
  g.possess(1); g.takeOut(); g.ticks(2);
  check('in body 1 the ring says 2', g.nextIndex() === 2);
  g.press(2);
  check('in body 1 a press gives body 0', g.nextIndex() === 0 && g.key().report().choices === 3);
}
// 5. press while not aiming (puck in hand, the throw still equipping)
{
  const g = makeGame(); g.install();
  const p = g.control(); p.hand = p.puck; p.thr.active = true; p.thr.state = 'Equipping'; g.ticks(3);
  g.press(2);
  const r = g.key().report();
  check('not aiming: ignored as not-aiming, no choice, nothing written', r.presses === 1 && r.choices === 0 && r.ignored['not-aiming'] === 1 && g.writes === 0 && g.calls === 0, JSON.stringify(r));
}
// 6. press while the puck is not in hand (the first press takes it out)
{
  const g = makeGame(); g.install(); g.ticks(3);
  g.held = true; g.tick();
  const p = g.control(); p.hand = p.puck; p.thr.active = true; p.thr.state = 'Targeting'; g.ticks(3); g.held = false; g.tick();
  const r = g.key().report();
  check('not in hand: one press, ignored as not-in-hand, no choice', r.presses === 1 && r.choices === 0 && r.ignored['not-in-hand'] === 1 && g.writes === 0, JSON.stringify(r));
  check('not in hand: the next body is still the ring\'s', g.nextIndex() === 1);
}
// 6b. only running machines tick: a press with nothing running is seen at the first tick a machine runs
{
  const g = makeGame({ onlyActive: true }); g.install(); g.ticks(3);
  g.held = true; g.frame += 5;
  const p = g.control(); p.hand = p.puck; p.thr.active = true; p.thr.state = 'Equipping'; g.tick(); p.thr.state = 'Targeting'; g.ticks(3); g.held = false; g.tick();
  let r = g.key().report();
  check('only running machines: the first press seen once, not-in-hand, unobserved before', r.presses === 1 && r.choices === 0 && r.ignored['not-in-hand'] === 1 && r['unobserved-before'] === 1, JSON.stringify(r));
  g.press(2);
  r = g.key().report();
  check('only running machines: the second press is a choice', r.presses === 2 && r.choices === 1 && g.nextIndex() === 2, JSON.stringify(r));
}
// 7. press during a swap: ignored under swap, nothing written
{
  const g = makeGame(); g.install(); g.takeOut(); g.ticks(2);
  g.pawns[0].swap.active = true; g.pawns[0].swap.state = 'StartTransfer'; g.ticks(2);
  g.press(2);
  let r = g.key().report();
  check('during a swap (machine running): ignored as swap', r.presses === 1 && r.choices === 0 && r.ignored.swap === 1 && g.writes === 0 && g.calls === 0, JSON.stringify(r));
  g.pawns[0].swap.active = false; g.row.isSwapPending = true; g.ticks(2);
  g.press(2);
  r = g.key().report();
  check('a swap pending in the HUD store: ignored as swap', r.ignored.swap === 2 && r.choices === 0 && g.calls === 0, JSON.stringify(r));
  g.row.isSwapPending = undefined; g.ticks(2); g.press(2);
  check('a swap flag that is not readable: ignored as swap', g.key().report().ignored.swap === 3 && g.calls === 0);
}
// 8. during a redeploy
{
  const g = makeGame(); g.install(); g.takeOut(); g.ticks(2);
  g.redeploying = true; g.ticks(2); g.press(2);
  let r = g.key().report();
  check('a redeploy in progress: ignored as redeploy', r.ignored.redeploy === 1 && r.choices === 0 && g.calls === 0, JSON.stringify(r));
  g.redeploying = false; g.redeployActor = true; g.ticks(2); g.press(2);
  r = g.key().report();
  check('a redeploy actor registered: ignored as redeploy', r.ignored.redeploy === 2 && r.choices === 0 && g.calls === 0, JSON.stringify(r));
}
// 9. two bodies: inert
{
  const g = makeGame({ bodies: 2 });
  const r = g.install();
  check('two bodies: installed false with the reason, nothing attached', r.installed === false && /not three bodies/.test(r.why) && r.attached.length === 0 && g.machines().every(m => m.OnFixedTickBP.callbacks.size === 0), JSON.stringify(r));
  check('two bodies: the global reports inactive', g.key().report().active === false && g.key().report().installed === false);
  const h = makeGame({ max: 2 });
  check('three in the list but the game says 2: inert', h.install().installed === false && h.machines().every(m => m.OnFixedTickBP.callbacks.size === 0));
}
// 10. install twice: the earlier one is disposed first
{
  const g = makeGame(); g.install(); const first = g.key();
  const r = g.install();
  check('install twice: the earlier disposed, one callback per machine', r['disposed-earlier'] === true && first !== g.key() && first.report().active === false && g.machines().every(m => m.OnFixedTickBP.callbacks.size === 1), JSON.stringify(r));
  g.takeOut(); g.ticks(2); g.press(2);
  check('install twice: one press counted once', g.key().report().presses === 1 && g.key().report().choices === 1 && first.report().presses === 0);
}
// 11. dispose
{
  const g = makeGame(); g.install(); const k = g.key();
  k.dispose();
  check('dispose: all callbacks removed, the global cleared', g.machines().every(m => m.OnFixedTickBP.callbacks.size === 0) && g.key() === null && k.report().active === false);
  g.takeOut(); g.press(2);
  check('after dispose: a press does nothing', k.report().presses === 0 && g.calls === 0);
}
// 12. dead objects after a range change
{
  const g = makeGame(); g.install(); const k = g.key();
  for (const m of g.machines()) m.dead = true;
  g.currentPc = { toString: () => '[Another]' };
  let r, threw = null;
  try { r = k.report(); } catch (e) { threw = e; }
  check('range change: report does not throw and says the world is gone', !threw && r['world-current'] === false && r['machines-alive'] === 0 && /gone/.test(r.note), threw || JSON.stringify(r));
  g.tick();
  check('range change: ticks of the old machines read nothing', k.report().ticks === 0);
  for (const m of g.machines()) m.dead = 'throw';
  try { r = k.report(); threw = null; } catch (e) { threw = e; }
  check('range change: objects that throw when asked: report still answers', !threw && typeof r['machines-alive'] === 'string', threw || JSON.stringify(r));
  try { k.dispose(); threw = null; } catch (e) { threw = e; }
  check('range change: dispose does not throw', !threw);
}
// 13. the routine throwing; the held getter throwing: nothing escapes the tick
{
  const g = makeGame({ updateThrows: true }); g.install(); g.takeOut(); g.ticks(2);
  let threw = null;
  try { g.press(2); } catch (e) { threw = e; }
  const r = g.key().report();
  check('the routine throws: nothing escapes, not a choice, the list put back', !threw && r.choices === 0 && r.ignored.other === 1 && JSON.stringify(g.order()) === '[1,2,3]' && g.nextIndex() === 1, JSON.stringify(r));
  const h = makeGame({ heldThrows: true }); h.install();
  try { h.ticks(3); threw = null; } catch (e) { threw = e; }
  check('the held getter throws: nothing escapes, counted as errors with the text', !threw && h.key().report().errors === 3 && /held refused/.test(h.key().report()['last-error']), JSON.stringify(h.key().report()));
  const k = makeGame({ frameThrows: true }); k.install(); k.takeOut(); k.ticks(2); k.press(2);
  check('no frame number: a press counted once, never a choice (no reading is known to be of the tick before)', k.key().report().presses === 1 && k.key().report().choices === 0 && k.key().report()['unobserved-before'] === 1 && k.calls === 0, JSON.stringify(k.key().report()));
}
// 13b. (review) no frame number, only running machines tick: the puck put away while aiming, then taken out again by a
// press. The last reading (in hand, aiming) is from before the gap and must not count as the tick before the press.
{
  const g = makeGame({ frameThrows: true, onlyActive: true }); g.install(); g.takeOut(); g.ticks(3);
  g.putAway(); g.ticks(5);
  g.held = true; const p = g.control(); p.hand = p.puck; p.thr.active = true; p.thr.state = 'Equipping'; g.tick(); g.tick();
  g.held = false; p.thr.state = 'Targeting'; g.ticks(2);
  const r = g.key().report();
  check('no frame number: a take-out press after the puck was put away is not a choice', r.presses === 1 && r.choices === 0 && g.calls === 0 && g.nextIndex() === 1, JSON.stringify(r));
}
// 13c. (review) with frame numbers, the same take-out press after a gap is not a choice either
{
  const g = makeGame({ onlyActive: true }); g.install(); g.takeOut(); g.ticks(3);
  g.putAway(); g.ticks(5);
  g.held = true; const p = g.control(); p.hand = p.puck; p.thr.active = true; p.thr.state = 'Equipping'; g.tick(); g.tick();
  g.held = false; p.thr.state = 'Targeting'; g.ticks(2);
  const r = g.key().report();
  check('frame numbers: a take-out press after the puck was put away is not a choice', r.presses === 1 && r.choices === 0 && g.calls === 0 && r['unobserved-before'] === 1, JSON.stringify(r));
}
// 14. the list not taking the write
{
  const g = makeGame({ listReadOnly: true }); g.install(); g.takeOut(); g.ticks(2); g.press(2);
  const r = g.key().report();
  check('the list does not take the write: not a choice, counted under other, the reason kept', r.choices === 0 && r.ignored.other === 1 && typeof r['last-refusal'] === 'string' && g.nextIndex() === 1 && r.active === true, JSON.stringify(r));
}
// 15. the list not restoring: the step stops itself
{
  const g = makeGame({ noRestore: true }); g.install(); g.takeOut(); g.ticks(2); g.press(2);
  const r = g.key().report();
  check('the list not restored: said, the step halts and detaches', r['list-not-restored'] === 1 && r.choices === 0 && r.active === false && /not put back/.test(r.halted) && g.machines().every(m => m.OnFixedTickBP.callbacks.size === 0), JSON.stringify(r));
}
// 16. the probe over the step, with the stand-in original
function runFor(g, ms) { for (let t = 0; t < ms; t += 4) { g.wall += 4; for (const fn of Array.from(g.timers.values())) fn(); if (t % 16 === 0) g.tick(); } }
{
  const g = makeGame(); g.install(); g.ticks(2);
  const s = g.walk('walk');
  check('walk: started', s.run && s.run.started === true, JSON.stringify(s));
  runFor(g, 9000);
  const st = g.walk('state');
  const seq = st.sequences && st.sequences[0];
  const rec = name => seq && seq.records.find(r => r.name === name);
  const a1 = rec('after-first'), a2 = rec('after-second'), a3 = rec('after-third'), ac = rec('after-cancel');
  check('walk: finished, five records', seq && seq.why === 'finished' && seq.records.length === 5, JSON.stringify(seq));
  check('walk: after the first press no choice, puck in hand, aiming', a1 && a1.since.choices === 0 && a1['puck-in-hand'] === true && a1['throw-state'] === 'Targeting', JSON.stringify(a1));
  check('walk: after the second, one choice, next = the other teammate, still aiming', a2 && a2.since.choices === 1 && a2['next-index'] === 2 && a2['puck-in-hand'] === true && a2['throw-state'] === 'Targeting', JSON.stringify(a2));
  check('walk: after the third, two choices, next back', a3 && a3.since.choices === 2 && a3['next-index'] === 1, JSON.stringify(a3));
  check('walk: after the cancel the puck is away', ac && ac['puck-in-hand'] === false && seq.findings['cancel-put-the-puck-away'] === true, JSON.stringify(ac));
  check('walk: the state reply carries the step and the now reading', st.step && st.step.active === true && st.now && st.now['in-control-index'] === 0, JSON.stringify(st.now));
  check('walk: no engine object in the reply', !/\[Pawn_|\[SwapSM|\[ThrowSM_\d+ \]"/.test(JSON.stringify(st.sequences)));
  const d = g.walk('during-swap');
  check('during-swap: started', d.run && d.run.started === true, JSON.stringify(d));
  runFor(g, 9000);
  const st2 = g.walk('state'), sq = st2.sequences[1];
  const atp = sq.records.find(r => r.name === 'at-puck-press'), as = sq.records.find(r => r.name === 'after-swap');
  check('during-swap: the press ignored under swap, no choice', as && as.since.ignored.swap === 1 && as.since.choices === 0, JSON.stringify(sq));
  check('during-swap: the transfer was seen, the body changed, the puck in hand in the new body', sq.findings['transfer-seen'] === true && sq.findings['swap-ended-in-another-body'] === true && sq.findings['puck-in-hand-in-new-body'] === true && atp && as['in-control-index'] === 1, JSON.stringify(sq.findings));
  const c = g.walk('choose-by-key');
  runFor(g, 9000);
  const sc = g.walk('state').sequences[2];
  const ai = sc.records.find(r => r.name === 'aiming'), ach = sc.records.find(r => r.name === 'after-choice'), aca = sc.records.find(r => r.name === 'after-cancel');
  check('choose-by-key: started and finished', c.run.started === true && sc.why === 'finished', JSON.stringify(sc));
  check('choose-by-key: next before 2 (ring from body 1), after the choice 0, still 0 with the puck away', ai['next-index'] === 2 && ach['next-index'] === 0 && aca['next-index'] === 0 && ach.since.choices === 1 && aca['puck-in-hand'] === false, JSON.stringify([ai, ach, aca]));
  const busy = g.walk('walk'); g.walk('walk');
  check('a second sequence while one runs is refused', g.walk('walk').run.started === false || busy.run.started === true);
}
{
  const g = makeGame();
  const s = g.walk('walk');
  check('walk without the step: refused', s.run.started === false && /not installed/.test(s.run.error), JSON.stringify(s));
  g.install(); const p = g.control(); p.hand = p.puck;
  check('walk with the puck in hand: refused', /the puck is in hand/.test(g.walk('walk').run.error));
  check('unknown word: an error text', g.walk('nonsense').error === 'ERROR: unknown word');
}
// 16b. (stage 4b) 'arm' beside a stand-in of the runner's gate stage (mod/probe/through-gate.js 90-92: the puck action
// tapped 60 ms with the puck not in hand, the throw about 1.1 s later, the swap 0.45 s after that). The gate is ours:
// the throw here takes the puck out of the hand and the swap goes to the stored next body, as MEASURED in threebody4.
function gateSim(g, at) {
  const ev = [];
  const T = at.tap;
  ev.push([T, () => { g.ctx.probeGate = { done: false, phase: 'equip', steps: [] }; g.input('DualityEquipment', 0); }]);
  ev.push([T + 60, () => g.input('DualityEquipment', 1)]);
  ev.push([T + at.fire, () => { const p = g.control(); if (p.hand === p.puck) { p.hand = p.gun; p.thr.state = 'Throwing'; } g.ctx.probeGate.phase = 'thrown'; }]);
  ev.push([T + at.fire + 200, () => { const p = g.pawns.find(q => q.thr.state === 'Throwing'); if (p) { p.thr.active = false; p.thr.state = 'None'; } }]);
  ev.push([T + at.fire + 450, () => { g.input('UseDualitySwap', 0); g.ctx.probeGate.phase = 'swap'; }]);
  ev.push([T + at.fire + 510, () => g.input('UseDualitySwap', 1)]);
  ev.push([T + at.fire + 1500, () => { g.ctx.probeGate.phase = 'walk on'; }]);
  ev.push([T + at.fire + 4000, () => { g.ctx.probeGate.done = true; g.ctx.probeGate.why = 'arrived'; }]);
  return ev;
}
function runWith(g, ms, ev) {
  const start = g.wall;
  for (let t = 0; t < ms; t += 4) {
    g.wall += 4;
    for (const e of ev) if (!e.done && g.wall - start >= e[0]) { e.done = true; e[1](); }
    for (const fn of Array.from(g.timers.values())) fn();
    if (t % 16 === 0) g.tick();
  }
}
{
  // The measured timing: the gate's tap about 5 s after the arm starts (walk to the gate 3.9 s, aim 0.5 s, the
  // runner's turn-round about 0.8 s), the throw 1106 ms after the tap.
  const g = makeGame(); g.install(); g.ticks(2);
  const s = g.walk('arm');
  check('arm: started', s.run && s.run.started === true, JSON.stringify(s));
  runWith(g, 16000, gateSim(g, { tap: 5200, fire: 1106 }));
  const st = g.walk('state'), seq = st.sequences.find(q => q.name === 'arm');
  const rec = name => seq && seq.records.find(r => r.name === name);
  const armed = rec('armed'), after = rec('after-arm'), gate = rec('after-gate');
  check('arm: finished with the press made', seq && seq.why === 'finished' && seq.findings.pressed === true && seq.findings['aim-seen'] === true, JSON.stringify(seq && seq.findings));
  check("arm: the gate's tap seen as not-in-hand before the armed press, no choice yet", armed && armed.since.presses === 1 && armed.since.ignored['not-in-hand'] === 1 && armed.since.choices === 0 && armed['gate-phase'] === 'equip', JSON.stringify(armed));
  check('arm: after the press one choice, next = the other teammate, still in hand and aiming, the gate still in equip', after && after.since.choices === 1 && after['next-index'] === 2 && after['puck-in-hand'] === true && after['throw-state'] === 'Targeting' && after['gate-phase'] === 'equip', JSON.stringify(after));
  check('arm: after the gate the body in control is the one the armed press chose', gate && gate['in-control-index'] === 2 && seq.findings['body-changed'] === true, JSON.stringify(gate));
  check('arm: it pressed the puck action once only, and never the cancel', seq.presses.length === 1 && seq.presses[0].action === 'puck', JSON.stringify(seq.presses));
}
{
  // The throw comes before the aim has settled (0.1 s after the tap): nothing is pressed, the ring's next is placed.
  const g = makeGame(); g.install(); g.ticks(2);
  g.walk('arm');
  runWith(g, 16000, gateSim(g, { tap: 3000, fire: 100 }));
  const seq = g.walk('state').sequences.find(q => q.name === 'arm');
  const gate = seq.records.find(r => r.name === 'after-gate');
  check('arm too late: nothing pressed, the record says why, the ring\'s next placed', seq.findings.pressed === false && /aim ended|not in hand/.test(seq.skip) && seq.presses.length === 0 && gate && gate['in-control-index'] === 1, JSON.stringify([seq.findings, seq.skip, gate]));
}
{
  // No gate at all: the wait ends at its cap, nothing is pressed, the sequence still finishes inside the hard end.
  const g = makeGame(); g.install(); g.ticks(2);
  g.walk('arm');
  runWith(g, 22000, []);
  const seq = g.walk('state').sequences.find(q => q.name === 'arm');
  check('arm with no gate: nothing pressed, finished before the hard end', seq.why === 'finished' && seq.findings['aim-seen'] === false && seq.findings.pressed === false && seq.presses.length === 0 && seq.ended < 20000, JSON.stringify(seq));
}
{
  // A puck item replaced after the step's install (the stand-in's assumption for a throw that replaces it): the probe
  // reads the puck in hand and sees it aiming; the step, holding the item of its install, counts no choice.
  const g = makeGame(); g.install(); g.ticks(2);
  const p = g.pawns[0], thr2 = machine('ThrowSM_new');
  p.puck = { GetSlot: () => 32, GetPrimaryAbilityInstance: () => ({ ThrowSM: thr2 }), toString: () => '[Puck_new ]' };
  p.thr = thr2;
  g.walk('walk');
  runFor(g, 9000);
  const seq = g.walk('state').sequences[0];
  const a2 = seq.records.find(r => r.name === 'after-second');
  check('a replaced puck: the probe sees it aiming, the step makes no choice (the reader then says N)', seq.findings['aiming-seen'] === true && a2 && a2['throw-state'] === 'Targeting' && a2.since.choices === 0, JSON.stringify([seq.findings, a2]));
}
// 17. the texts
check('the step never possesses, presses, sets a view or binds a key', !/TryPossessOtherPawn|UMTInput|ForceViewRotation|SetControlRotation|K2_SetActor|BindAction|BindKey|setInterval|setTimeout|SaveGame|SaveConfig/.test(STEP));
check('the step writes the list in exactly two places', (STEP.match(/ps\.AvatarStates=/g) || []).length === 2);
check('the probe never presses Fire or the confirm action', !/'Fire'|AbilityConfirm/.test(WALK));
check('both texts are under the bridge\'s limit', Buffer.byteLength(STEP) < 65534 && Buffer.byteLength(WALK) < 65534, [Buffer.byteLength(STEP), Buffer.byteLength(WALK)]);
console.log('three-body puck key offline test: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

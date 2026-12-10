// Offline test of mod/three-body-colours.js (the stage 5 step) and mod/probe/three-body-colour-read.js against
// stand-ins for the player state, the three bodies, the puck item's Niagara components, the projectile, the landed
// disc with its two dynamic material instances, and each body's PlayerIndicator. The stand-ins are ours: this shows
// the step's logic (what it writes, when, what it counts, what it puts back), not the game's answers.
// usage: node tools/test-three-body-colours.cjs
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const STEP = fs.readFileSync(path.join(ROOT, 'mod/three-body-colours.js'), 'utf8');
const PROBE = fs.readFileSync(path.join(ROOT, 'mod/probe/three-body-colour-read.js'), 'utf8');
let passed = 0, failed = 0;
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : ': ' + String(detail).slice(0, 500))); } };
const near = (a, b, t = 1e-6) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= t);
const val = c => [c.R, c.G, c.B, c.A];

// The numbers of the terms (tools/pending/three-body/stage5/terms.md): hue x strength, A of the original (1 here).
const HUE = [[1, 0.9911, 0.0018], [0, 0.557, 1], [1, 0.0018, 0]];
const STRENGTH = { 'hand-arcs': 1, trail: 10, path: 1, ring: 1, 'disc-emissive': 10 };
const wanted = (kind, i) => HUE[i].map(v => v * STRENGTH[kind]).concat([1]);
const ORIG = { arcs: [0, 0.294, 1, 1], trail: [0.2, 3.102, 10, 1], path: [0, 0.296, 1, 1], ring: [0, 0.296, 1, 1], emissive: [0.5, 3.313, 10, 1], marker: [0.9, 0.7, 0.1, 1] };

// At module level (not inside makeGame), so that a colour the step keeps does not keep a game's stand-ins alive (test 20).
function FLinearColor() { this.R = 0; this.G = 0; this.B = 0; this.A = 0; }
function makeGame(opt = {}) {
  // A clock (ms) and an engine frame number of our own: tick() is 50 ms and one frame, frame() 7 ms and one frame
  // (144 engine frames a second, as measured in the range: logs/feel-codexfollowup1205n-frames-range.json).
  const g = { writes: 0, cleared: 0, timers: [], clock: 1000, frameNo: 500, frameFails: false };
  const lc = a => { const c = new FLinearColor(); c.R = a[0]; c.G = a[1]; c.B = a[2]; c.A = a[3]; return c; };
  const asset = name => ({ path: '/Game/Gameplay/' + name + '.' + name, toString: () => '[' + name + ']' });
  g.niagara = (assetName, colour, o = {}) => {
    const c = { asset: assetName ? asset(assetName) : null, colour: colour ? lc(colour) : null, writes: 0, dead: false,
      GetAsset() { return this.asset; },
      GetVariableLinearColor(name) { if (name !== 'Color' || !this.colour) return { $: lc([0, 0, 0, 0]), bIsValid: false }; return { $: lc(val(this.colour)), bIsValid: true }; },
      SetColorParameter(name, col) { g.writes++; this.writes++; if (o.ignoresWrites) return; if (name === 'Color') this.colour = lc(val(col)); },
      toString: () => '[' + (assetName || 'NiagaraNoAsset') + ' - <<UNiagaraComponent>>]' };
    return c;
  };
  g.mid = (colour, o = {}) => {
    const m = { dead: false, writes: 0, VectorParameterValues: [{ ParameterInfo: { Name: 'Emissive Color' }, ParameterValue: lc(colour) }],
      toString: () => '[MaterialInstanceDynamic_1 - <<UMaterialInstanceDynamic>>]' };
    if (!o.constant) m.SetVectorParameterValue = function (name, col) { g.writes++; this.writes++; const p = this.VectorParameterValues.find(v => v.ParameterInfo.Name === name); if (p) p.ParameterValue = lc(val(col)); };
    return m;
  };
  const emissiveOf = m => val(m.VectorParameterValues[0].ParameterValue);
  g.emissiveOf = emissiveOf;
  const n = opt.bodies || 3;
  const bodies = [];
  for (let i = 0; i < n; i++) {
    const arcs = opt.noColourArcs ? g.niagara('NS_Duality_Recall_Puck', null) : g.niagara('NS_Duality_Recall_Puck', ORIG.arcs, { ignoresWrites: opt.arcsIgnore });
    const puck = { dead: false, comps: [g.niagara(null, [0, 0, 0, 0]), arcs], GetSlot: () => 32, K2_GetComponentsByClass() { return this.comps; }, toString: () => '[BP_RedeployThrow_Equipment_C_' + i + ']' };
    const gun = { dead: false, GetSlot: () => 1, K2_GetComponentsByClass: () => [], toString: () => '[Gun_' + i + ']' };
    const ind = { dead: false, Label: 'SpectreMergeLocal', IndicatorIcon: { Color: lc(ORIG.marker), IconTexture: { path: '/Game/UI/T_Active.T_Active' } }, IsVisible: () => true,
      bDrawLabelOnTopOfIcon: false, bDrawDistance: true, bShowHealth: false };
    const pawn = { dead: false, hand: gun, PlayerIndicator: ind, GetPrimaryEquippedItem() { return this.hand; }, toString: () => '[BP_Spectre_Pawn_FT_C_' + i + ']' };
    const state = { getAvatarId: () => 10 + i, getPawn: () => pawn, toString: () => '[AvatarState_' + i + ']' };
    pawn.AvatarState = { GetAllInventoryItems: () => ({ OutItems: [gun, puck] }) };
    bodies.push({ state, pawn, puck, gun, arcs, ind });
  }
  g.bodies = bodies;
  let control = 0, next = n > 1 ? 1 : null;
  g.actor = null; g.disc = null;
  const ps = { dead: false,
    get AvatarStates() { return bodies.map(b => b.state); },
    GetNextUncontrolledAvatar: () => (next === null ? null : bodies[next].pawn),
    GetActiveRedeployActor: () => g.actor };
  const pc = { dead: false, PlayerState: ps, K2_GetPawn: () => bodies[control].pawn, toString: () => (opt.controller || '[BP_SpectreShootingRangeController_C_1]') };
  g.ps = ps; g.pc = pc;
  const world = { name: 'range' };
  const ctx = {
    GWorld: world, LocalRangeController: pc, FLinearColor, UNiagaraComponent: { cls: 'niagara' },
    IsValidUObject: o => !!o && !o.dead,
    LibJavascript: { GetNetMode: () => opt.netMode || 0 },
    LibGameplay: { GetCurrentLevelName: () => 'ShootingRange_P', GetPlayerController: () => pc, GetGameState: () => ({ GetMaxAvatarsPerPlayer: () => n }) },
    LibDuality: { GetRedeployDisc: () => g.disc },
    LibSystem: { GetPathName: o => (o && o.path) || '', GetFrameCount: () => { if (g.frameFails) throw Error('no frame count'); return g.frameNo; } },
    LibText: { Conv_StringToText: s => String(s) },
    Date: { now: () => g.clock },
    setInterval: (fn, ms) => { const t = () => fn(); t.ms = ms; t.last = g.clock; g.timers.push(t); return g.timers.length; },
    clearInterval: () => { g.cleared++; }
  };
  ctx.global = ctx;
  vm.createContext(ctx);
  g.ctx = ctx;
  g.run = (src, word) => { ctx.scriptStageWord = word; const r = vm.runInContext(src, ctx); return r === 'Aux' ? r : JSON.parse(r); };
  g.step = word => g.run(STEP, word);
  g.probe = word => g.run(PROBE, word);
  // tick(): 50 ms later, the next engine frame, the newest timer runs (any period is due after 50 ms).
  g.tick = (k = 1) => { for (let i = 0; i < k; i++) { g.clock += 50; g.frameNo++; for (const t of g.timers.slice(-1)) { t.last = g.clock; t(); } } };
  // frame(): 7 ms later, the next engine frame; the newest timer runs `runs` times if its period has passed.
  g.frame = (k = 1, runs = 1) => { for (let i = 0; i < k; i++) { g.clock += 7; g.frameNo++; for (const t of g.timers.slice(-1)) if (g.clock - t.last >= t.ms) { t.last = g.clock; for (let j = 0; j < runs; j++) t(); } } };
  // both(): the step's timer and the probe's watch in the same frame, 50 ms later (test 15).
  g.both = () => { g.clock += 50; g.frameNo++; g.timers[0](); g.timers[1](); };
  g.control = i => { control = i; next = (i + 1) % n; };
  g.setNext = i => { next = i; };
  g.hold = () => { bodies[control].pawn.hand = bodies[control].puck; };
  g.holster = () => { bodies[control].pawn.hand = bodies[control].gun; };
  g.throwPuck = () => {
    g.holster();
    const trail = g.niagara('NS_ProjectileTrail', ORIG.trail);
    const born = g.clock;
    g.actor = { dead: false, NiagaraTrail: trail, K2_GetComponentsByClass: () => [trail], GetGameTimeSinceCreation: () => (g.clock - born) / 1000, toString: () => '[GAP_RedeployThrowProjectile_C_1]' };
    g.disc = null;
    return trail;
  };
  g.land = (targetIndex, o = {}) => {
    const p = g.niagara('NS_Duality_Recall_Path', ORIG.path), r = g.niagara('NS_Duality_Recall_Spawn', ORIG.ring);
    const mids = [g.mid(ORIG.emissive, o), g.mid(ORIG.emissive, o)];
    const born = g.clock;
    const disc = { dead: false, GetGameTimeSinceCreation: () => (g.clock - born) / 1000, PawnToRedeploy: targetIndex === null ? null : bodies[targetIndex].pawn, comps: [p, r],
      K2_GetComponentsByClass() { return this.comps; }, PuckStaticMesh: { GetNumMaterials: () => 2, GetMaterial: i => mids[i] }, toString: () => '[AC_DualityRedeployDisc_C_1]' };
    g.actor = disc; g.disc = disc;
    return { path: p, ring: r, mids, disc };
  };
  g.end = () => { g.actor = null; g.disc = null; };
  return g;
}
const rep = g => g.ctx.global.localThreeBodyColours.report();

// 1. install
{
  const g = makeGame();
  const r = g.step('');
  check('install: installed with three bodies, one timer of 1 ms (one look per engine frame), full tick every 50 ms', r.installed === true && r.bodies === 3 && /setInterval 1 ms/.test(r['attached-to']) && /every 50 ms/.test(r['attached-to']) && g.timers.length === 1 && g.timers[0].ms === 1, JSON.stringify(r).slice(0, 300));
  check('install: in control 0, next 1', r['in-control'] === 0 && r.next === 1);
  check('install: the default word is install, and the global is set', !!g.ctx.global.localThreeBodyColours && g.ctx.scriptStageWord === '');
  const pal = r.report.palette;
  check('palette: the terms\' numbers per body and part', ['alpha', 'beta', 'omega'].every((name, i) => Object.keys(STRENGTH).every(k => near(pal[name][k], wanted(k, i), 1e-4))), JSON.stringify(pal));
  check('install: the puck arcs of the body in control coloured for the next body although not in hand; the waiting bodies\' untouched',
    near(val(g.bodies[0].arcs.colour), wanted('hand-arcs', 1)) && g.bodies[0].arcs.writes === 1 && g.bodies[1].arcs.writes === 0 && g.bodies[2].arcs.writes === 0, JSON.stringify(g.bodies.map(b => [b.arcs.writes, val(b.arcs.colour)])));
}
// 2. markers: the waiting bodies get their names and colours; the body in control keeps the game's
{
  const g = makeGame();
  g.step('install');
  const [a, b, c] = g.bodies;
  check('markers: beta and omega labelled', b.ind.Label === 'beta' && c.ind.Label === 'omega', [b.ind.Label, c.ind.Label]);
  check('markers: beta and omega coloured (hue, A of the original)', near(val(b.ind.IndicatorIcon.Color), [0, 0.557, 1, 1]) && near(val(c.ind.IndicatorIcon.Color), [1, 0.0018, 0, 1]));
  check('markers: the body in control keeps the game\'s label and colour', a.ind.Label === 'SpectreMergeLocal' && near(val(a.ind.IndicatorIcon.Color), ORIG.marker));
  g.control(1); g.tick();
  check('markers after a swap to beta: alpha labelled, beta given back', a.ind.Label === 'alpha' && b.ind.Label === 'SpectreMergeLocal' && near(val(b.ind.IndicatorIcon.Color), ORIG.marker), [a.ind.Label, b.ind.Label]);
  const m = rep(g).markers;
  check('markers report: set, read back and originals per body', m[0]['label-read'] === 'alpha' && m[0]['original-label'] === 'SpectreMergeLocal' && near(m[0]['original-colour'], ORIG.marker) && m[1].waiting === false && m[2]['label-set'] === 'omega', JSON.stringify(m));
  check('markers report: no re-apply counted for a swap', m.every(x => x.reapplied === 0), JSON.stringify(m.map(x => x.reapplied)));
  b.ind.Label = 'SpectreMergeLocal'; c.ind.Label = 'SpectreMergeLocal'; g.tick();
  check('markers: a foreign write on a waiting body is re-applied once and counted', c.ind.Label === 'omega' && rep(g).markers[2].reapplied === 1 && rep(g).markers[1].reapplied === 0, JSON.stringify(rep(g).markers[2]));
}
// 3. each part coloured for each of the three targets
for (const from of [0, 1, 2]) {
  const g = makeGame();
  g.control(from); g.step('install');
  const t = (from + 1) % 3, body = g.bodies[from];
  g.hold(); g.tick();
  check('hand arcs from body ' + from + ': the next body\'s colour (' + t + ')', near(val(body.arcs.colour), wanted('hand-arcs', t)), val(body.arcs.colour));
  check('hand arcs from body ' + from + ': the component without that asset untouched', body.puck.comps[0].writes === 0);
  const trail = g.throwPuck(); g.tick(2);
  check('trail from body ' + from + ': the target\'s colour at ten', near(val(trail.colour), wanted('trail', t)), val(trail.colour));
  const d = g.land(t); g.tick(2);
  check('disc path from body ' + from, near(val(d.path.colour), wanted('path', t)), val(d.path.colour));
  check('disc ring from body ' + from, near(val(d.ring.colour), wanted('ring', t)), val(d.ring.colour));
  check('disc emissive, both slots, from body ' + from, d.mids.every(mi => near(g.emissiveOf(mi), wanted('disc-emissive', t))), JSON.stringify(d.mids.map(g.emissiveOf)));
  const p = rep(g).parts;
  check('report from body ' + from + ': each part applied once on its object, no re-apply, target ' + t,
    ['hand-arcs', 'trail', 'path', 'ring'].every(k => p[k].applied === 1 && p[k].reapplied === 0 && p[k].entries[0].target === t) && p['disc-emissive'].applied === 2,
    JSON.stringify(Object.keys(p).map(k => [k, p[k].applied, p[k].reapplied])));
  check('report from body ' + from + ': original and read back kept', near(p.trail.entries[0].original, ORIG.trail, 1e-4) && near(p.trail.entries[0]['read-back'], wanted('trail', t), 1e-4) && near(p['disc-emissive'].entries[0].original, ORIG.emissive, 1e-4));
  g.end(); g.tick();
}
// 4. the next body changes while the puck is in hand
{
  const g = makeGame();
  g.step('install'); g.hold(); g.tick();
  g.setNext(2); g.tick();
  const e = rep(g).parts['hand-arcs'];
  check('hand: the arcs follow the next body', near(val(g.bodies[0].arcs.colour), wanted('hand-arcs', 2)), val(g.bodies[0].arcs.colour));
  check('hand: two applies, no re-apply', e.applied === 2 && e.reapplied === 0 && e.entries[0].target === 2, JSON.stringify(e));
  g.tick(5);
  check('hand: only reads afterwards (no more writes)', g.bodies[0].arcs.writes === 2, g.bodies[0].arcs.writes);
}
// 5. a thrown puck keeps its colour when the next body changes afterwards
{
  const g = makeGame();
  g.step('install'); g.hold(); g.tick();
  const trail = g.throwPuck(); g.tick();
  g.setNext(2); g.tick(3);
  check('flight: the trail keeps the colour of the body it was thrown for', near(val(trail.colour), wanted('trail', 1)) && rep(g).parts.trail.entries[0].target === 1, val(trail.colour));
  check('flight: the target came from the hand', rep(g).parts.trail.entries[0].source === 'next-body-when-last-in-hand');
  const d = g.land(1); g.tick();
  check('disc: the colour of PawnToRedeploy, not of the next body', near(val(d.path.colour), wanted('path', 1)));
}
// 6. something else writes a colour: one re-apply counted
{
  const g = makeGame();
  g.step('install'); g.hold(); g.tick();
  const trail = g.throwPuck(); g.tick();
  trail.colour.R = 0.2; trail.colour.G = 3.102; trail.colour.B = 10;
  g.tick();
  const t = rep(g).parts.trail;
  check('overwrite: written back to ours', near(val(trail.colour), wanted('trail', 1)));
  check('overwrite: one re-apply counted with the value found', t.reapplied === 1 && near(t.entries[0]['overwritten-with'], ORIG.trail, 1e-4), JSON.stringify(t));
  g.tick(3);
  check('overwrite: no further writes', trail.writes === 2, trail.writes);
  const d = g.land(1); g.tick();
  d.mids[1].VectorParameterValues[0].ParameterValue.R = 0.5; g.tick();
  check('overwrite on a disc instance: re-applied once', rep(g).parts['disc-emissive'].reapplied === 1 && near(g.emissiveOf(d.mids[1]), wanted('disc-emissive', 1)));
}
// 7. a part without the parameter: skipped, counted, nothing thrown
{
  const g = makeGame({ noColourArcs: true });
  const r = g.step('install'); g.hold();
  let threw = null; try { g.tick(3); } catch (e) { threw = e; }
  const h = rep(g).parts['hand-arcs'];
  check('no parameter: no throw, skipped once, never written', threw === null && h.skipped === 1 && h.applied === 0 && g.bodies[0].arcs.writes === 0 && h.entries[0].skipped === 'no-colour-parameter', JSON.stringify(h));
  check('no parameter: the step stays active', rep(g).active === true && r.installed === true);
}
// 8. a constant material instance on the disc is never written
{
  const g = makeGame();
  g.step('install'); g.hold(); g.tick(); g.throwPuck(); g.tick();
  const d = g.land(1, { constant: true }); g.tick(2);
  const e = rep(g).parts['disc-emissive'];
  check('constant instance: skipped as not dynamic, value unchanged', e.skipped === 2 && e.applied === 0 && d.mids.every(m => near(g.emissiveOf(m), ORIG.emissive)), JSON.stringify(e));
}
// 9. a write that does not take: counted once, not repeated
{
  const g = makeGame({ arcsIgnore: true });
  g.step('install'); g.hold(); g.tick(4);
  const h = rep(g).parts['hand-arcs'];
  check('not taken: marked, one write only, no re-apply storm', h['not-taken'] === 1 && h.reapplied === 0 && g.bodies[0].arcs.writes === 1, JSON.stringify(h));
}
// 10. two bodies: inert
{
  const g = makeGame({ bodies: 2 });
  const r = g.step('install');
  check('two bodies: inert, nothing installed, no timer, nothing written', r.installed === false && r.inert === true && r.bodies === 2 && g.timers.length === 0 && g.writes === 0 && !g.ctx.global.localThreeBodyColours && g.bodies.every(b => b.ind.Label === 'SpectreMergeLocal'), JSON.stringify(r));
  check('two bodies: report word answers absent', g.step('report').present === false);
}
// 11. install twice
{
  const g = makeGame();
  g.step('install');
  const r = g.step('install');
  check('install twice: the second says already installed and starts no second timer', r['already-installed'] === true && g.timers.length === 1, JSON.stringify(r));
}
// 12. dispose puts every original back
{
  const g = makeGame();
  g.step('install'); g.hold(); g.tick();
  const trail = g.throwPuck(); g.tick();
  const d = g.land(1); g.tick();
  const r = g.step('dispose');
  const [a, b, c] = g.bodies;
  check('dispose: the timer is stopped and the step inactive', r.disposed === true && g.cleared === 1 && r.report.active === false && r.report['ended-why'] === 'word');
  check('dispose: arcs, trail, path and ring back', near(val(a.arcs.colour), ORIG.arcs) && near(val(trail.colour), ORIG.trail) && near(val(d.path.colour), ORIG.path) && near(val(d.ring.colour), ORIG.ring));
  check('dispose: emissive back on both slots', d.mids.every(m => near(g.emissiveOf(m), ORIG.emissive)));
  check('dispose: markers back', [b, c].every(x => x.ind.Label === 'SpectreMergeLocal' && near(val(x.ind.IndicatorIcon.Color), ORIG.marker)));
  const p = r.report.parts;
  check('dispose: every written entry says restored', Object.keys(p).every(k => p[k].entries.every(e => e.restored === true || e.restored === 'never-written')) && r.report.markers.every(m => m.restored === true || m.restored === 'never-written'), JSON.stringify(r.report.markers.map(m => m.restored)));
  const before = g.writes; g.tick(3);
  check('dispose: nothing written afterwards', g.writes === before);
  check('dispose twice: no throw, still a report', g.step('dispose').disposed === true && g.step('report').active === false);
}
// 13. dead objects after a range change
{
  const g = makeGame();
  g.step('install'); g.hold(); g.tick();
  const trail = g.throwPuck(); g.tick();
  const d = g.land(1); g.tick();
  for (const b of g.bodies) { b.pawn.dead = b.ind.dead = b.arcs.dead = true; }
  trail.dead = d.path.dead = d.ring.dead = true; d.mids.forEach(m => { m.dead = true; });
  g.ctx.GWorld = { name: 'another level' };
  let threw = null; try { g.tick(); } catch (e) { threw = e; }
  const r = rep(g);
  check('range change: the tick disposes without a throw', threw === null && r.active === false && r['ended-why'] === 'out-of-scope', JSON.stringify([String(threw), r['ended-why']]));
  check('range change: dead objects are marked gone, not written', Object.keys(r.parts).every(k => r.parts[k].entries.every(e => e.restored === 'gone' || e.restored === 'never-written')) && r.markers.every(m => m.restored === 'gone' || m.restored === 'never-written'), JSON.stringify(r.markers.map(m => m.restored)));
  let reported = null; try { reported = g.step('report'); } catch (e) { reported = 'threw: ' + e; }
  check('range change: report word still answers', reported && reported.active === false, JSON.stringify(reported).slice(0, 200));
}
// 14. roster changes and scope
{
  const g = makeGame({ netMode: 1 });
  const r = g.step('install');
  check('not standalone: refused, nothing written', r.installed === false && /standalone/.test(r.error) && g.writes === 0);
  const h = makeGame();
  h.step('install');
  h.bodies.pop(); h.tick();
  check('roster changed: disposed by itself', rep(h).active === false && rep(h)['ended-why'] === 'roster-changed');
  check('unknown word: an error, no throw', /unknown word/.test(makeGame().step('paint').error));
}
// 15. the probe: read-only words
{
  const g = makeGame();
  const o = g.probe('originals');
  check('probe originals before install: three pucks, arcs at the game\'s value, the step absent', o.pucks.length === 3 && o.pucks.every(p => near(p.arcs[0].colour, ORIG.arcs, 1e-4)) && o.step === 'absent' && g.writes === 0, JSON.stringify(o).slice(0, 300));
  const mk = g.probe('markers');
  check('probe markers: label, colour, texture, visible per body', mk.markers.length === 3 && mk.markers.every(x => x.marker === true && x.label === 'SpectreMergeLocal' && x.visible === true && /T_Active/.test(x.texture)) && mk.markers[0]['in-control'] === true && mk.markers[1]['is-next'] === true, JSON.stringify(mk.markers));
  g.step('install');
  const s = g.probe('state');
  check('probe state: the step\'s report', s.state && s.state.step === 'three-body-colours' && s.state.active === true && s.step.present === true);
  const w = g.probe('watch');
  check('probe watch: started with a timer of its own', w.started === true && g.timers.length === 2);
  g.hold(); g.both();
  g.throwPuck(); g.both();
  const d = g.land(1); g.both(); g.both();
  const got = g.probe('watched').watch;
  check('probe watched: hand, trail, path, ring and both emissive slots sampled with the step\'s colours',
    near(got.samples['hand-arcs'].slice(-1)[0][2], wanted('hand-arcs', 1), 1e-4) && near(got.samples.trail.slice(-1)[0][2], wanted('trail', 1), 1e-4) &&
    near(got.samples.path.slice(-1)[0][2], wanted('path', 1), 1e-4) && near(got.samples['disc-emissive-0'].slice(-1)[0][2], wanted('disc-emissive', 1), 1e-4) &&
    near(got.samples['disc-emissive-1'].slice(-1)[0][2], wanted('disc-emissive', 1), 1e-4) && got['disc-targets'][0][1] === 1, JSON.stringify(got).slice(0, 600));
  const before = g.writes;
  g.probe('markers'); g.probe('originals'); g.probe('state');
  check('probe: no word writes anything', g.writes === before && g.bodies[1].ind.Label === 'beta');
  check('probe originals with a disc out: path, ring and emissive read', (() => { const x = g.probe('originals').disc; return x && x.niagara.length === 2 && x.slots.length === 2 && near(x.slots[0]['emissive-color'], wanted('disc-emissive', 1), 1e-4); })());
  void d;
}
// 16. (review fix) a marker whose colour cannot be read: its colour is never written, so dispose has nothing to miss
{
  const g = makeGame();
  const b = g.bodies[1];
  b.ind.IndicatorIcon.Color = 'opaque';
  g.step('install');
  check('unreadable marker colour: the label is written, the colour is not', b.ind.Label === 'beta' && b.ind.IndicatorIcon.Color === 'opaque', String(b.ind.IndicatorIcon.Color));
  const r = g.step('dispose');
  const m = r.report.markers[1];
  check('unreadable marker colour: after dispose the colour is the game\'s and the label is back', b.ind.IndicatorIcon.Color === 'opaque' && b.ind.Label === 'SpectreMergeLocal' && m.restored === true, JSON.stringify(m));
}
// 17. (review fix) an install after a range change whose old timer has not ticked yet is a real install
{
  const g = makeGame();
  g.step('install');
  const first = g.ctx.global.localThreeBodyColours;
  g.ctx.GWorld = { name: 'the same range entered again' };
  const r = g.step('install');
  check('install after a range change: installed anew, not "already installed"', r.installed === true && !r['already-installed'] && g.timers.length === 2, JSON.stringify(r).slice(0, 200));
  check('install after a range change: the old one ended out of scope', first.isActive() === false && first.report()['ended-why'] === 'out-of-scope', first.report()['ended-why']);
}
// 18. (review fix) many throws in one install: a record dropped from the list is given its original back first
{
  const g = makeGame();
  g.step('install');
  const trails = [];
  for (let i = 0; i < 15; i++) { g.hold(); g.tick(); trails.push(g.throwPuck()); g.tick(); g.end(); g.tick(); }
  g.step('dispose');
  check('fifteen throws: every trail has the game\'s colour after dispose', trails.every(t => near(val(t.colour), ORIG.trail)), JSON.stringify(trails.map(t => val(t.colour)[1])));
}
// 19. (review fix) no body in control (a swap under way): no marker is written
{
  const g = makeGame();
  g.pc.K2_GetPawn = () => null;
  g.step('install');
  check('no body in control: no marker labelled', g.bodies.every(b => b.ind.Label === 'SpectreMergeLocal'), JSON.stringify(g.bodies.map(b => b.ind.Label)));
}
// Tests 21 to 29 (2026-12-10, after threebody5): each fails on the step as it ran in threebody5 (version 1).
// A case that throws on an older step counts as failed, not as a crash of the test.
const safe = (name, fn) => { try { fn(); } catch (e) { check(name + ' (threw)', false, e && e.stack); } };
const setColour = (c, a) => { c.colour.R = a[0]; c.colour.G = a[1]; c.colour.B = a[2]; c.colour.A = a[3]; };
// 21. the puck of the body in control follows the next body while it is not in hand, within the frame of the change
safe('21', () => {
  const g = makeGame();
  g.step('install');
  const a = g.bodies[0].arcs;
  g.setNext(2); g.frame();
  check('not in hand: the arcs follow a change of the next body in the first engine frame after it', near(val(a.colour), wanted('hand-arcs', 2)), val(a.colour));
  check('not in hand: the record says applied while not in hand', rep(g).parts['hand-arcs'].entries[0]['applied-in-hand'] === false && rep(g).parts['hand-arcs'].entries[0].source === 'next-body-not-in-hand', JSON.stringify(rep(g).parts['hand-arcs'].entries[0]).slice(0, 300));
});
// 22. a swap: the body leaving control gets its arcs back, the body coming in is coloured before its puck comes out
safe('22', () => {
  const g = makeGame();
  g.step('install');
  const [b0, b1, b2] = g.bodies;
  g.control(1); g.frame();
  check('swap: the arcs of the body that left control are the game\'s again, in the frame of the swap', near(val(b0.arcs.colour), ORIG.arcs), val(b0.arcs.colour));
  check('swap: the arcs of the body now in control (not in hand) are the next body\'s (omega)', near(val(b1.arcs.colour), wanted('hand-arcs', 2)), val(b1.arcs.colour));
  check('swap: the third body\'s puck never written', b2.arcs.writes === 0, b2.arcs.writes);
  check('swap: one give-back counted', rep(g).parts['hand-arcs']['given-back'] === 1, JSON.stringify(rep(g).parts['hand-arcs']).slice(0, 300));
  g.hold(); g.frame();
  const h = rep(g).parts['hand-arcs'];
  check('swap: the puck came into the hand already in the next body\'s colour (no write at that moment)',
    h['came-into-hand-ours'] === 1 && h['came-into-hand-not-ours'] === 0 && b1.arcs.writes === 1, JSON.stringify([h['came-into-hand-ours'], h['came-into-hand-not-ours'], b1.arcs.writes]));
  g.control(0); g.frame(); g.control(1); g.frame();
  check('swap back and forth: body 0 coloured again, then given back; no re-apply counted', near(val(b0.arcs.colour), ORIG.arcs) && rep(g).parts['hand-arcs'].reapplied === 0 && rep(g).parts['hand-arcs']['given-back'] === 3, JSON.stringify(rep(g).parts['hand-arcs']).slice(0, 300));
  const r = g.step('dispose');
  check('swap: after dispose every puck\'s arcs are the game\'s and every record says restored or never written',
    g.bodies.every(b => near(val(b.arcs.colour), ORIG.arcs)) && r.report.parts['hand-arcs'].entries.every(e => e.restored === true || e.restored === 'never-written'), JSON.stringify(r.report.parts['hand-arcs'].entries.map(e => e.restored)));
});
// 23. if the game puts its own colour back when the puck comes into the hand, ours is back in that very frame
safe('23', () => {
  const g = makeGame();
  g.step('install');
  const b0 = g.bodies[0];
  b0.pawn.hand = b0.puck; setColour(b0.arcs, ORIG.arcs);
  g.frame();
  const h = rep(g).parts['hand-arcs'];
  check('reset on taking out: ours again in the same frame', near(val(b0.arcs.colour), wanted('hand-arcs', 1)), val(b0.arcs.colour));
  check('reset on taking out: counted as came-into-hand-not-ours and found changed on appearance, not as a re-apply',
    h['came-into-hand-not-ours'] === 1 && h['came-into-hand-ours'] === 0 && h['found-changed-on-appearance'] === 1 && h.reapplied === 0, JSON.stringify(h).slice(0, 300));
});
// 24. first moments of a trail: written in the first engine frame the step looks after it appears, with its record
safe('24', () => {
  const g = makeGame();
  g.step('install'); g.hold(); g.tick();
  const trail = g.throwPuck(); g.frame();
  check('first moments: a new trail is ours in the first engine frame (7 ms), not at the next 50 ms', near(val(trail.colour), wanted('trail', 1)), val(trail.colour));
  const e = rep(g).parts.trail.entries.slice(-1)[0], L = e['first-look'];
  check('first moments: the trail record has the frame of its first look, the frame before, 1 unseen frame, 7 ms, the projectile\'s age 7 ms, cause change',
    L.frame === g.frameNo && L['previous-look-frame'] === g.frameNo - 1 && L['unseen-frames'] === 1 && L['ms-since-previous-look'] === 7 && L['actor-age-ms'] === 7 && L.cause === 'change', JSON.stringify(L));
  check('first moments: the trail\'s first write is in the frame of its first look', e['first-write'] && e['first-write'].frame === L.frame && e['first-write']['ms-after-first-sight'] === 0, JSON.stringify(e['first-write']));
});
// 25. first moments of a landed disc: path, ring and both glow slots in the first engine frame, with records
safe('25', () => {
  const g = makeGame();
  g.step('install'); g.hold(); g.tick(); g.throwPuck(); g.tick();
  const d = g.land(1); g.frame();
  check('first moments: path, ring and both glow slots ours in the first engine frame after the disc appears',
    near(val(d.path.colour), wanted('path', 1)) && near(val(d.ring.colour), wanted('ring', 1)) && d.mids.every(m => near(g.emissiveOf(m), wanted('disc-emissive', 1))), JSON.stringify([val(d.path.colour), val(d.ring.colour)]));
  const p = rep(g).parts;
  check('first moments: path, ring and glow records: 1 unseen frame, bound the look before, the disc\'s age not read (null)',
    ['path', 'ring', 'disc-emissive'].every(k => { const L = p[k].entries.slice(-1)[0]['first-look']; return L && L['unseen-frames'] === 1 && L.bound === 'previous-look' && L['actor-age-ms'] === null; }), JSON.stringify(['path', 'ring', 'disc-emissive'].map(k => p[k].entries.slice(-1)[0]['first-look'])));
});
// 30. (review) a trail that registers on a projectile already seen: written in its first frame, its record bounded by the look before
safe('30', () => {
  const g = makeGame();
  g.step('install'); g.hold(); g.frame();
  const trail = g.throwPuck(); g.actor.NiagaraTrail = null;
  g.frame(); g.frame(3);
  g.actor.NiagaraTrail = trail; g.frame();
  check('late trail: ours in the first frame it is there', near(val(trail.colour), wanted('trail', 1)), val(trail.colour));
  const L = rep(g).parts.trail.entries.slice(-1)[0]['first-look'];
  check('late trail: 1 unseen frame, bound the look before, cause change', L['unseen-frames'] === 1 && L.bound === 'previous-look' && L.cause === 'change', JSON.stringify(L));
});
// 31. (review) an instance found on a disc already known: its record says the frames since the full tick before, not 1
safe('31', () => {
  const g = makeGame();
  g.step('install'); g.hold(); g.frame(); g.throwPuck(); g.frame();
  const d = g.land(1, { constant: true }); g.frame();
  const dyn = g.mid(ORIG.emissive);
  d.disc.PuckStaticMesh = { GetNumMaterials: () => 2, GetMaterial: i => (i === 0 ? dyn : d.mids[1]) };
  let frames = 0;
  while (!near(g.emissiveOf(dyn), wanted('disc-emissive', 1)) && frames < 20) { g.frame(); frames++; }
  const L = rep(g).parts['disc-emissive'].entries.filter(x => !x.skipped).slice(-1)[0]['first-look'];
  check('late instance on a known disc: bound the full tick before, unseen frames not fewer than it waited', L.bound === 'previous-full-tick' && L['unseen-frames'] >= frames && L.cause === 'period', JSON.stringify(L) + ' waited ' + frames);
});
// 32. (review) no engine call on the disc that no kept file makes on its class: GetGameTimeSinceCreation
safe('32', () => {
  const g = makeGame();
  g.step('install'); g.hold(); g.frame(); g.throwPuck(); g.frame();
  const d = g.land(1);
  let called = 0; const orig = d.disc.GetGameTimeSinceCreation; d.disc.GetGameTimeSinceCreation = function () { called++; return orig.call(this); };
  g.frame(3);
  check('disc: GetGameTimeSinceCreation never called on it', called === 0, called);
});
// 26. one look per engine frame; the full tick only on a change or every 50 ms
safe('26', () => {
  const g = makeGame();
  g.step('install');
  const L0 = rep(g).looks;
  g.frame(1, 3);
  const L1 = rep(g).looks;
  check('looks: three timer runs in one engine frame make one look', L1.runs - L0.runs === 3 && L1.looks - L0.looks === 1, JSON.stringify([L0, L1]));
  g.frame(5);
  const L2 = rep(g).looks;
  check('looks: no full tick within 50 ms without a change', L2['full-ticks'] === L1['full-ticks'], JSON.stringify([L1, L2]));
  g.frame(2);
  const L3 = rep(g).looks;
  check('looks: one full tick by period after 50 ms, none on change', L3['full-ticks'] === L2['full-ticks'] + 1 && L3['on-change'] === L2['on-change'], JSON.stringify([L2, L3]));
  g.setNext(2); g.frame();
  check('looks: a change of the next body starts a full tick at once', rep(g).looks['on-change'] === L3['on-change'] + 1, JSON.stringify(rep(g).looks));
});
// 27. without a frame number every run is a look, and parts are still written at once
safe('27', () => {
  const g = makeGame();
  g.frameFails = true;
  g.step('install'); g.frame(1, 3);
  check('no frame number: every run is a look, counted', rep(g).looks['without-frame-number'] >= 4 && rep(g).looks.looks >= 4, JSON.stringify(rep(g).looks));
  g.hold(); g.tick();
  const trail = g.throwPuck(); g.frame();
  const L = rep(g).parts.trail.entries.slice(-1)[0]['first-look'];
  check('no frame number: the trail still ours in the first frame, its unseen frames unknown (null)', near(val(trail.colour), wanted('trail', 1)) && L['unseen-frames'] === null && L['ms-since-previous-look'] === 7, JSON.stringify(L));
});
// 28. the step writes no field of the marker but the label and the icon colour
safe('28', () => {
  const g = makeGame();
  g.step('install'); g.tick(3);
  check('markers: draw flags untouched by the step', g.bodies.every(b => b.ind.bDrawLabelOnTopOfIcon === false && b.ind.bDrawDistance === true && b.ind.bShowHealth === false));
});
// 29. the probe's markers word reads the marker's draw flags (read only)
safe('29', () => {
  const g = makeGame();
  const mk = g.probe('markers').markers;
  check('probe markers: draw-label-on-top, draw-distance and show-health read per body', mk.every(x => x['draw-label-on-top'] === false && x['draw-distance'] === true && x['show-health'] === false), JSON.stringify(mk[0]));
});
// 20. (review fix) after dispose the step holds no engine object of the ended range
const LEAN = { Date: { now: () => 0 }, IsValidUObject: o => !!o && !o.dead, LibText: { Conv_StringToText: s => String(s) }, LibSystem: { GetPathName: () => '' },
  setInterval: () => 0, clearInterval: () => {} };
(async () => {
  // The game is built in a function of its own: a suspended async function keeps its block's locals alive.
  const { refs, api } = (() => {
    let refs = null, api = null;
    const g = makeGame();
    g.step('install'); g.hold(); g.tick();
    const trail = g.throwPuck(); g.tick();
    const d = g.land(1); g.tick();
    refs = [new WeakRef(g.bodies[1].ind), new WeakRef(g.bodies[2].pawn), new WeakRef(trail), new WeakRef(d.mids[0]), new WeakRef(g.bodies[0].arcs), new WeakRef(g.ps)];
    g.step('dispose');
    api = g.ctx.global.localThreeBodyColours;
    // Only the step's own global stays, and stand-ins that close over no game: everything else of the range is let go.
    for (const k of Object.keys(g.ctx)) if (!['localThreeBodyColours', 'global', 'FLinearColor'].includes(k)) delete g.ctx[k];
    Object.assign(g.ctx, LEAN);
    g.timers.length = 0; g.bodies = null; g.actor = g.disc = g.ps = g.pc = null;
    return { refs, api };
  })();
  require('v8').setFlagsFromString('--expose_gc');
  const gc = require('vm').runInNewContext('gc');
  for (let i = 0; i < 4; i++) { await new Promise(r => setImmediate(r)); gc(); }
  const alive = refs.map(r => r.deref() !== undefined);
  check('after dispose: no engine object kept by the step (indicator, pawn, trail, disc instance, arcs, player state)', alive.every(x => !x), JSON.stringify(alive));
  let rr = null; try { rr = api.report(); } catch (e) { rr = null; }
  check('after dispose: the report still answers from its own records', rr && rr.active === false && rr.markers[1]['original-label'] === 'SpectreMergeLocal' && rr['in-control'] === 0, JSON.stringify(rr && rr.markers[1]).slice(0, 200));
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();

// Offline dry run of mod/probe/feel-probe-start.js against a stub of the game
// API. It cannot show what the game does; it checks the probe's own logic:
// that it starts, schedules the inputs it should, releases what it pressed, and
// sends nothing when a player is at the controls. No game is launched.
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '../../mod/probe/feel-probe-start.js'), 'utf8');
const body = src.split('\n').filter((line, i, all) => !(line.startsWith('//') && all.slice(0, i).every(l => l.startsWith('//')))).join('\n').trim().replace(/;\s*$/, '');
function run(cfg, world = {}) {
  const calls = [], timers = [];
  let clock = 0, tick = null;
  const rot = { Pitch: 0, Yaw: 0, Roll: 0 };
  const weapon = { GetCurrentAmmoInClip: () => 12, GetCurrentState: () => 4, GetOwnerViewStateADSProgress: () => 0 };
  const pawn = { GetControlRotation: () => ({ ...rot }), GetPrimaryEquippedItem: () => weapon, GetWeaponAimRotation: () => rot,
    GetScreenSpaceOpticOffsets: () => ({ X: 0, Y: 0 }), GetADSFrac: () => 0, GetViewStateADSFrac: () => 0,
    K2_GetActorLocation: () => ({ X: 1, Y: 2, Z: 3 }), SpectreMovement: { GetMovementStateLocation: () => ({ X: 1, Y: 2, Z: 3 }) },
    GetVelocity: () => ({ X: 0, Y: 0, Z: 0 }), ForceViewRotation: r => { rot.Pitch = r.Pitch; rot.Yaw = r.Yaw; calls.push([clock, 'view', r.Yaw]); } };
  const cam = { K2_GetActorRotation: () => rot, GetFOVAngle: () => 103, K2_GetActorLocation: () => ({ X: 1, Y: 2, Z: 67 }) };
  const del = { Add: f => f, Remove: () => {} };
  const g = { GWorld: {}, Date: { now: () => clock }, setTimeout: (f, ms) => { timers.push({ at: clock + ms, f }); return timers.length; }, clearTimeout: () => {},
    setInterval: f => { tick = f; return 1; }, clearInterval: () => { tick = null; }, JSON, Math, Object, Array, String, Set, Error,
    LibJavascript: { GetNetMode: () => 0 }, LibGameplay: { GetCurrentLevelName: () => 'ShootingRange_P', GetAllActorsOfClass: () => ({ OutActors: [] }) },
    LibFixedTick: { GetCurrentFrame: () => Math.floor(clock / 16) },
    UMTInputBlueprintFunctionLibrary: { '^AAgNh6FqdtXuHkP3IqNE87lBE': (pc, a, e) => calls.push([clock, a, e]), '^AAcN8ZpFIEUU5jP4ytMSocxbD': (pc, a, v) => calls.push([clock, 'axis ' + a, v]) },
    FKey: function () {}, FRotator: { makeRotator: (p, y, r) => ({ Pitch: p, Yaw: y, Roll: r }) }, AActor: {}, ASpectreWeapon: { Cast: x => x }, global: { feelProbeConfig: cfg },
    LocalRangeController: { K2_GetPawn: () => pawn, PlayerState: { DidDamage: del, EventReceived: del }, PlayerCameraManager: cam, IsInputKeyDown: () => !!world.keyHeld, SetControlRotation: () => {} } };
  const out = JSON.parse(new Function(...Object.keys(g), 'return (' + body + ')')(...Object.values(g)));
  for (clock = 0; clock <= cfg.durationMs + 50; clock += 16) {
    if (world.playerMovesViewAt !== undefined && clock >= world.playerMovesViewAt) rot.Yaw += 0.5;
    for (const t of timers.filter(t => !t.done && t.at <= clock)) { t.done = true; t.f(); }
    if (tick) tick();
  }
  const p = g.global.feelProbe;
  if (!out.started) return { started: false, error: out.error, leftRunning: !!(p && p.running), calls };
  return { started: out.started, stop: p.stopReason, rows: p.rows.length, columns: p.columns.length, width: p.rows[0].length, errors: p.errors, calls };
}
const press = (r, a, e) => r.calls.filter(c => c[1] === a && c[2] === e).length;

let r = run({ fire: 'tap', shots: 2, gapMs: 500, durationMs: 2500 });
assert(r.started && r.stop === 'duration' && !r.errors.length, 'tap probe ran');
assert.strictEqual(press(r, 'Fire', 0), 2); assert(press(r, 'Fire', 1) >= 2, 'every press is released');
assert.strictEqual(r.columns, r.width, 'row width matches the column list');

r = run({ adsToggles: 2, durationMs: 3200 });
assert.strictEqual(press(r, 'AltFire', 0), 2); assert(press(r, 'AltFire', 1) >= 2);

r = run({ record: 'move', face: { yaw: 0 }, script: [{ at: 700, axis: 'MoveForward', value: 1 }, { at: 1500, axis: 'MoveForward', value: 0 }, { at: 1600, action: 'Jump', event: 0 }, { at: 1700, action: 'Jump', event: 1 }], durationMs: 2200 });
assert(r.started && !r.errors.length && r.columns === r.width, 'move probe ran');
assert(r.calls.some(c => c[1] === 'axis MoveForward' && c[2] === 1) && r.calls.filter(c => c[1] === 'axis MoveForward' && c[2] === 0).length >= 1, 'axis pushed then zeroed');

// A player at the controls before the start: nothing may be sent and the view must not be touched.
r = run({ fire: 'tap', shots: 2, gapMs: 500, aimDummy: true, face: { yaw: 90 }, durationMs: 2500 }, { playerMovesViewAt: 100 });
assert.strictEqual(r.stop, 'player-active-before-start'); assert.strictEqual(r.calls.length, 0, 'no input and no view change with a player present');
r = run({ record: 'move', face: { yaw: 90 }, script: [{ at: 700, axis: 'MoveForward', value: 1 }], durationMs: 2500 }, { keyHeld: true });
assert.strictEqual(r.stop, 'player-active-before-start'); assert.strictEqual(r.calls.length, 0);
// A player taking over mid-probe: stop at once and release what was pressed.
r = run({ fire: 'hold', holdMs: 1500, durationMs: 3000 }, { playerMovesViewAt: 1000 });
assert.strictEqual(r.stop, 'player-input-detected'); assert.strictEqual(press(r, 'Fire', 0), 1); assert(press(r, 'Fire', 1) >= 1, 'held trigger released on takeover');
// Scripted inputs may not start before the stillness check.
r = run({ script: [{ at: 300, action: 'Jump', event: 0 }], durationMs: 1000 });
assert(r.started === false && !r.leftRunning && r.calls.length === 0, 'early scripted input is refused and leaves nothing running');
console.log('PASS: probe logic (start, scheduling, release, column width, player-present guard, takeover stop). No game launched.');

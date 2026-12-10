// Offline test of the three-body stage 1 session's files. Starts no game, no launcher, no runner.
// 1. The reader (tools/read-three-body-stage1.py) on made-up result files for outcomes A, B, C, D, and for a session
//    in which the two-body batch ran instead (it must say so and exit 1).
// 2. The runner patch (tools/pending/three-body/stage1/runner-three-bodies.patch) on a COPY of the runner in a
//    temporary folder under the system temp folder: git apply --check, apply, the patched copy parses, its status script reads only,
//    then git apply -R gives back the copy byte for byte. The live runner is only hashed, never written.
// 3. The command's text: the patch goes in before the runner and comes out after it on every path.
// Writes only inside two folders under the system temp folder (nothing under logs/); both removed at the end.
// Run: node --test tools/test-three-body-stage1.cjs   (PYTHON=<path> to choose the interpreter)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TAG = 'threebody1';
const PATCH = path.join(ROOT, 'tools/pending/three-body/stage1/runner-three-bodies.patch');
const RUNNER = path.join(ROOT, 'tools/run-hands-off-session.ps1');
const CMD = path.join(ROOT, 'tools/pending/three-body/stage1/run-stage1.cmd');
const PYTHON = process.env.PYTHON || path.join(process.env.LOCALAPPDATA || '', 'Programs/Python/Python312/python.exe');
const TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'three-body-stage1-reader-'));
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));

const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const put = (dir, name, data) => fs.writeFileSync(path.join(dir, name), typeof data === 'string' ? data : JSON.stringify(data));
const stamp = text => '[12:00:00.000] ' + text;

function common(dir, transcript, launcher, launcherErr) {
  put(dir, `hands-off-${TAG}.txt`, [stamp(`session ${TAG} starting: build latest, stages threebody, ...`), ...transcript.map(stamp),
    stamp('game exit code 0x00000000 at 12:09:00 (closed by this runner)'), stamp('saved settings changed by this run and restored: GameUserSettings.ini'), stamp('runner finished')].join('\n'));
  put(dir, `launcher-${TAG}.txt`, ['Spectre Merged: newest completed build v68.', 'Three-body Practice selected. Alpha is yellow, Beta is blue, and Omega is red.', 'Main menu ready. Customize in LOCKER, then choose PRACTICE and START. Keep this launcher open.', ...launcher].join('\n'));
  put(dir, `launcher-${TAG}.txt.err`, launcherErr.join('\n'));
  put(dir, `series-${TAG}.txt`, ['series started', 'fresh copy of the saved settings: 6 files copied to runtime\\player-settings\\2026-12-10-0900-before-threebody1',
    'pictures folder before the run: 3 files', '9:00 runner patch applied to tools\\run-hands-off-session.ps1', '9:00 starting threebody1', '9:09 finished threebody1 (runner exit 0)',
    '9:09 runner patch taken out; tools\\run-hands-off-session.ps1 is byte for byte as before the session', 'pictures folder after the run: 3 files', 'series finished'].join('\n'));
  const list = ['AA  100  C:\\x\\Spectre\\Saved\\Config\\WindowsClient\\Input.ini', 'BB  200  C:\\x\\Spectre\\Saved\\Config\\WindowsClient\\GameUserSettings.ini', 'CC  300  C:\\x\\Spectre\\Saved\\SaveGames\\SpectreSettings.sav'].join('\n');
  put(dir, `${TAG}-settings-before.txt`, list);
  put(dir, `${TAG}-settings-after.txt`, list);
  put(dir, `range-bridge-${TAG}.txt`, '[1/2] Command=ab12:status');
}

const body = (i, control, next, pos) => ({ index: i, 'avatar-state': `[AS_${i}]`, 'avatar-id': 10 + i, pawn: `[Pawn_${i}]`, alive: true, hidden: false,
  primary: i === 0, 'is-active-state': i === control, 'in-control': i === control, 'is-next': i === next, position: pos, hand: i === control ? '[BP_AR]' : '[BP_Pistol]' });
function facts(control, next, moved) {
  const pos = [[0, 0, 100], [500, 0, 100], [1000, 0, 100]];
  if (moved !== undefined) pos[moved] = [3000, 200, 100];
  return { probe: 'three-body-facts', word: 'read', level: 'ShootingRange_P',
    mode: { 'class-name': 'BP_ShootingRangeGameMode_C', 'max-avatars-per-player': 3, 'initial-avatars-per-player': 3, 'options-string': '?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3' },
    'game-state': { 'max-avatars-per-player': 3, 'max-avatars-by-script-reader': 3 },
    player: { 'avatar-states': 3, 'valid-avatar-states': 3, 'primary-avatar-id': 10, 'in-control-index': control, 'redeploy-actor': null,
      bodies: [0, 1, 2].map(i => body(i, control, next, pos[i])), next: { first: `[Pawn_${next}]`, 'body-index': next, earlier: { same: true, 'ms-ago': 2500 } } },
    others: [{ bot: true, 'avatar-states': 3, pawns: 3, 'live-pawns': 3, 'hidden-pawns': 2, 'primary-index': 0, 'active-index': 0, loadout: { stored: { 'primary-weapons': 3, 'secondary-weapons': 3, armor: 3 } } }],
    'others-count': 1, 'world-pawns': { count: 6 },
    loadout: { stored: { 'primary-weapons': 3, 'secondary-weapons': 3, armor: 3 }, built: { 'primary-weapons': 3, 'secondary-weapons': 3, armor: 3 } },
    hud: { 'store-kind': 'object', 'local-avatar-stores': 3, 'local-active-avatar-id': 10 + control } };
}
const inventory = i => ({ word: 'setup', setup: { body: `Pawn ...Pawn_${i}`, 'in-hand': 'BP_AR', items: [
  { kind: 'BP_AR_Heavy_C', slot: 1, weapon: 1, melee: 0 }, { kind: 'BP_Pistol_C', slot: 2, weapon: 1, melee: 0 },
  { kind: 'BP_Knife_C', slot: 4, weapon: 1, melee: 1 }, { kind: 'BP_RedeployThrow_Equipment_C', slot: 32, weapon: 0, melee: 0 }] } });
const subject = extra => Object.assign({ seen: true, settled: true, 'class-name': 'BP_Puck_C', 'slots-changed-since-first-sight': false,
  meshes: [{ component: 'Mesh', 'mesh-asset': 'SM_Puck', 'slot-count': 1, slots: ['MI_Puck_Blue'] }], niagara: [] }, extra);

function rangeSession(dir) {
  common(dir, ['Three-body Practice ready. Use Swap to cycle bodies. The puck color follows the next body.', 'menu return: launcher reports the main menu ready again', `session ${TAG} completed with the game still running`],
    ['Loading the local practice range...', 'Three-body Practice ready. Use Swap to cycle bodies. The puck color follows the next body.', 'Main menu ready. Customize in LOCKER, then choose PRACTICE and START. Keep this launcher open.'], []);
  const s = (n, probe, word, data) => put(dir, `feel-${TAG}-script-${n}-${probe}${word ? '-' + word : ''}.json`, data);
  s(1, 'three-body-facts', 'read', facts(0, 1)); s(2, 'three-body-facts', 'read', facts(0, 1));
  s(3, 'item-switch', 'setup', inventory(0)); s(4, 'screen-shot', 'shot-start', { taken: 'start' });
  s(5, 'first-aim-2', 'swap', { word: 'swap', swap: 'scheduled' }); s(6, 'three-body-facts', 'read', facts(1, 2)); s(7, 'item-switch', 'setup', inventory(1));
  s(9, 'first-aim-2', 'swap', { word: 'swap', swap: 'scheduled' }); s(10, 'three-body-facts', 'read', facts(2, 0)); s(11, 'item-switch', 'setup', inventory(2));
  s(13, 'first-aim-2', 'swap', { word: 'swap', swap: 'scheduled' }); s(14, 'three-body-facts', 'read', facts(0, 1)); s(15, 'item-switch', 'setup', inventory(0));
  s(17, 'first-aim-2', 'state', { state: { events: [[1, 'swap (word): Pawn _0 -> Pawn _1']] } });
  s(19, 'three-body-look', 'start', { started: true });
  s(22, 'three-body-look', 'collect', { state: { why: 'all-read', subjects: { hand: { seen: true }, flight: { seen: true }, disc: { seen: true } }, 'material-pages': 1 } });
  s(23, 'three-body-look', 'hand', { subject: subject({}) });
  s(24, 'three-body-look', 'flight', { subject: subject({ 'show-trail': true, 'is-client': true, 'trail-colour': { r: 0, g: 0, b: 1, a: 1 }, 'ability-team-colour': { r: 0, g: 0, b: 1, a: 1 } }) });
  s(25, 'three-body-look', 'disc', { subject: subject({}) });
  s(26, 'three-body-look', 'materials-1', { materials: [{ path: '/Game/MI_Puck_Blue', parent: 'M_Puck', 'base-material': 'M_Puck', 'is-instance': true, scalars: [], vectors: [['Tint', {}]], textures: [] }] });
  s(29, 'three-body-look', 'stop', { stopped: true });
  const asked = [[1, 'start'], [2, 'swap-1'], [3, 'swap-2'], [4, 'swap-3'], [5, 'puck 1'], [6, 'puck hand first'], [7, 'puck flight first'], [8, 'puck disc first']];
  s(31, 'screen-shot', 'state', { asked, 'asked-count': asked.length, failed: 0 });
  asked.forEach((a, i) => put(dir, `shot-${TAG}-${String(i + 1).padStart(3, '0')}.png`, ''));
  s(32, 'three-body-facts', 'read', facts(0, 1, 1));
  put(dir, `feel-${TAG}-puck.json`, { saved: true });
  const report = { installed: true, active: true, controlled: 'Alpha', target: 'Beta', flightTarget: null, tintedSlots: 2, trail: false, visibleLabels: 2, puckBadge: false, alphaWasPrimary: true, error: null };
  [1, 2, 3, 4].forEach(n => put(dir, `feel-${TAG}-three-body-status-${n}.json`, { presentation: report, 'swap-queue': { active: true, bodies: 3, resumed: 0, cancelled: 0, errors: [] }, 'max-avatars': 3 }));
  put(dir, `practice-readiness-${TAG}.json`, { ready: true, avatars: 3 });
  put(dir, `range-bridge-${TAG}.txt`, ['[1/2] Command=ab12:localpresentation', '[1/2] Local presentation groups=4', '[1/2] Command=cd34:restoreweapons', '[1/2] Command=ef56:menu'].join('\n'));
}

function reader(dir) {
  const r = spawnSync(PYTHON, [path.join(ROOT, 'tools/read-three-body-stage1.py'), TAG, '--logs', dir], { encoding: 'utf8', env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' }) });
  assert.ok(!r.error, 'python could not be started: ' + r.error);
  const m = /^OUTCOME: (\S+)/m.exec(r.stdout || '');
  return { code: r.status, letter: m && m[1], out: r.stdout + r.stderr };
}
const fresh = name => { const d = path.join(TMP, name); fs.mkdirSync(d); return d; };

test('A: three bodies, setup complete; every reading present, exit 0', () => {
  const d = fresh('A'); rangeSession(d);
  const r = reader(d);
  assert.strictEqual(r.letter, 'A', r.out);
  assert.strictEqual(r.code, 0, r.out);
  assert.strictEqual((r.out.match(/possessed the body that was next\s+\| yes/g) || []).length, 3, r.out);
  assert.match(r.out, /a ring of three .*: yes/);
  assert.match(r.out, /the redeployed body is the body that was next: yes/);
});

test('A with a missing swap read is not a clean reading (exit 1)', () => {
  const d = fresh('A-missing'); rangeSession(d);
  fs.unlinkSync(path.join(d, `feel-${TAG}-script-10-three-body-facts-read.json`));
  const r = reader(d);
  assert.strictEqual(r.letter, 'A', r.out);
  assert.strictEqual(r.code, 1, r.out);
  // Marked by the reader, not a crash: the press lines are !!, and the sections after it are still printed.
  assert.doesNotMatch(r.out, /Traceback|could not read this section/);
  assert.match(r.out, /^!! MISSING \| press 2: after /m);
  assert.match(r.out, /^!! MISSING \| press 3: before /m);
  assert.match(r.out, /== 6\. Nothing of the owner's was touched/);
});

test('B: three bodies, then a setup step stops; the launcher went back to the menu', () => {
  const d = fresh('B');
  common(d, [`session ${TAG} stopped: three bodies: the launcher went back to the menu without a ready range (its reason: the last lines of its log below)`],
    ['Loading the local practice range...', 'WARNING: Three-body Practice could not finish setup. Three-body Practice failed at mod/restore-local-sponsors.js. Expected "installed":true.', 'Main menu ready. Customize in LOCKER, then choose PRACTICE and START. Keep this launcher open.'], []);
  const r = reader(d);
  assert.strictEqual(r.letter, 'B', r.out);
  assert.match(r.out, /passed the roster check/);
  assert.strictEqual(r.code, 0, r.out);
});

test('C: the game gives two bodies (the launcher\'s own roster check)', () => {
  const d = fresh('C');
  common(d, [`session ${TAG} stopped: three bodies: the launcher went back to the menu without a ready range`],
    ['Loading the local practice range...', 'Main menu ready. Customize in LOCKER, then choose PRACTICE and START. Keep this launcher open.'],
    ['WARNING: Three-body Practice could not finish setup. Three-body Practice expected three local avatars. The range reported 2.']);
  const r = reader(d);
  assert.strictEqual(r.letter, 'C', r.out);
  assert.match(r.out, /the roster check ended with two bodies/);
  assert.strictEqual(r.code, 0, r.out);
});

// The launcher's Write-Warning, hidden and redirected, is broken at about 120 columns (MEASURED by the checker:
// '...The range ' / 'reported 2.'). A wrapped C must stay C, never B with 'passed the roster check'.
const MENU = 'Main menu ready. Customize in LOCKER, then choose PRACTICE and START. Keep this launcher open.';
test('C wrapped as measured (stdout, two lines) is still C', () => {
  const d = fresh('C-wrapped');
  common(d, [`session ${TAG} stopped: three bodies: the launcher went back to the menu without a ready range`],
    ['Loading the local practice range...', 'WARNING: Three-body Practice could not finish setup. Three-body Practice expected three local avatars. The range ', 'reported 2.', MENU], []);
  const r = reader(d);
  assert.strictEqual(r.letter, 'C', r.out);
  assert.doesNotMatch(r.out, /passed the roster check/);
  assert.match(r.out, /The range reported 2\./);
  assert.strictEqual(r.code, 0, r.out);
});

test('C wrapped over several lines, one break inside a word, is still C', () => {
  const d = fresh('C-wrapped-more');
  common(d, [`session ${TAG} stopped: three bodies: the launcher went back to the menu without a ready range`],
    ['Loading the local practice range...', 'WARNING: Three-body Practice could not finish setup. Three-body Practice', 'expected three local av', 'atars. The range', 'reported', '2.', MENU], []);
  const r = reader(d);
  assert.strictEqual(r.letter, 'C', r.out);
  assert.doesNotMatch(r.out, /passed the roster check/);
  assert.strictEqual(r.code, 0, r.out);
});

test('B wrapped over lines is still B, with its whole reason', () => {
  const d = fresh('B-wrapped');
  common(d, [`session ${TAG} stopped: three bodies: the launcher went back to the menu without a ready range`],
    ['Loading the local practice range...', 'WARNING: Three-body Practice could not finish setup. Three-body Practice failed at mod/restore-local-sponsors.js. Expected ', '"installed":true.', MENU], []);
  const r = reader(d);
  assert.strictEqual(r.letter, 'B', r.out);
  assert.match(r.out, /passed the roster check/);
  assert.match(r.out, /Expected "installed":true\./);
  assert.strictEqual(r.code, 0, r.out);
});

test('the series file keeps an earlier try; only the last try is read, the earlier one is noted', () => {
  const d = fresh('A-series'); rangeSession(d);
  const now = fs.readFileSync(path.join(d, `series-${TAG}.txt`), 'utf8');
  put(d, `series-${TAG}.txt`, ['===== series started Tue 12/08/2026  9:00:00.00 =====', '9:00 the runner patch does not fit tools\run-hands-off-session.ps1 as it is now; nothing is started', '9:00 series finished', now.replace('series started', '===== series started Wed 12/09/2026 10:00:00.00 =====')].join('\n'));
  const r = reader(d);
  assert.strictEqual(r.letter, 'A', r.out);
  assert.strictEqual(r.code, 0, r.out);
  assert.match(r.out, /2 tries are recorded/);
});

test('D: the travel is refused and the launcher ends before a range', () => {
  const d = fresh('D');
  common(d, [`session ${TAG} stopped: The launcher exited while waiting for 'practice range loaded|Three-body Practice ready'.`],
    ['Loading the local practice range...'], ['C:\\x\\start-merged.ps1 : Three-body Practice could not start. GWorld is not ready']);
  const r = reader(d);
  assert.strictEqual(r.letter, 'D', r.out);
  assert.match(r.out, /travel was refused/);
  assert.strictEqual(r.code, 0, r.out);
});

test('D: the two-body batch ran instead (switch lost) is reported and is not clean', () => {
  const d = fresh('D-batch');
  common(d, ['Original two-body practice range loaded (NativeLocal, v68): 40 setup steps ran in-game in 900 ms.', `session ${TAG} completed with the game still running`],
    ['Loading the local practice range...', 'Original two-body practice range loaded (NativeLocal, v68): 40 setup steps ran in-game in 900 ms.'], []);
  const r = reader(d);
  assert.strictEqual(r.letter, 'D', r.out);
  assert.match(r.out, /did not reach it/);
  assert.strictEqual(r.code, 1, r.out);
});

test('a failed patch removal in the series file makes the reading not clean', () => {
  const d = fresh('A-patch'); rangeSession(d);
  fs.appendFileSync(path.join(d, `series-${TAG}.txt`), '\n9:10 !!!!! THE RUNNER PATCH COULD NOT BE TAKEN OUT: git apply -R failed.');
  const r = reader(d);
  assert.strictEqual(r.code, 1, r.out);
});

// ---- The reviewers' findings of 2026-12-09: outcome S, the end of the session by outcome, odd reply shapes.
const STOP = `session ${TAG} stopped: three bodies: the launcher went back to the menu without a ready range (its reason: the last lines of its log below)`;
const warned = (name, reason) => {
  const d = fresh(name);
  common(d, [STOP], ['Loading the local practice range...', 'WARNING: Three-body Practice could not finish setup. ' + reason, MENU], []);
  return d;
};
const edit = (d, name, f) => put(d, name, f(fs.readFileSync(path.join(d, name), 'utf8')));
const crashed = d => edit(d, `hands-off-${TAG}.txt`, t => t.replace('(closed by this runner)', '(ENDED BY ITSELF)').replace('0x00000000', '0xC0000005'));
const clean = r => { assert.doesNotMatch(r.out, /Traceback|could not read this section/, r.out); assert.match(r.out, /== 6\. Nothing of the owner's was touched/, r.out); };

for (const [label, reason] of [
  ['an unknown setup warning', 'Something nobody has seen before happened.'],
  ['a script without a structured result', 'No structured result from recovery-status.js. See logs/local-script-result.txt.'],
  ['the game exiting during setup', 'The project game exited while running the local script.'],
  ['a script time-out', 'The local game did not return a script result before the timeout.'],
  ['the readiness arm (before the roster check)', 'Practice initialization input restriction could not be armed.']]) {
  test(`S: ${label} is "setup stopped, bodies not established", exit 1, reason in full`, () => {
    const r = reader(warned('S-' + label.replace(/\W+/g, '-'), reason));
    assert.strictEqual(r.letter, 'S', r.out);
    assert.match(r.out, /setup stopped, bodies not established/);
    assert.ok(r.out.includes(reason), 'the reason in full: ' + r.out);
    assert.doesNotMatch(r.out, /passed the roster check/);
    assert.strictEqual(r.code, 1, r.out);
    clean(r);
  });
}

test('B: every launcher text after the roster check is B (wrapped inside a word as well)', () => {
  for (const reason of ['Original simulation setup failed: no scheduler', 'The swap queue did not bind all three bodies.', 'Three-body labels and puck colors did not initialize. x',
    'The 3-body Practice roster changed during setup.', 'Practice initialization did not complete for the requested roster.']) {
    const r = reader(warned('B-' + reason.slice(0, 12).replace(/\W+/g, '-'), reason));
    assert.strictEqual(r.letter, 'B', reason + '\n' + r.out);
    assert.strictEqual(r.code, 0, r.out);
  }
  const d = fresh('B-cut');
  common(d, [STOP], ['Loading the local practice range...', 'WARNING: Three-body Practice could not finish setup. The swap queue did not bi', 'nd all three bodies.', MENU], []);
  assert.strictEqual(reader(d).letter, 'B');
});

test('A with a crashed game (ENDED BY ITSELF, "the game had already ended") is not clean and points to the crash dump', () => {
  const d = fresh('A-crash'); rangeSession(d); crashed(d);
  edit(d, `hands-off-${TAG}.txt`, t => t.replace('completed with the game still running', 'completed; the game had already ended'));
  const r = reader(d);
  assert.strictEqual(r.letter, 'A', r.out);
  assert.strictEqual(r.code, 1, r.out);
  assert.match(r.out, /^!! ERROR\s+\| how the session ended/m);
  assert.match(r.out, /^!! ERROR\s+\| how the game ended/m);
  assert.match(r.out, /read-crash-dump\.py latest/);
});

test('B with a crashed game is not clean and points to the crash dump', () => {
  const d = warned('B-crash', 'Three-body Practice failed at mod/restore-local-sponsors.js. Expected "installed":true.'); crashed(d);
  const r = reader(d);
  assert.strictEqual(r.letter, 'B', r.out);
  assert.strictEqual(r.code, 1, r.out);
  assert.match(r.out, /read-crash-dump\.py latest/);
});

test('B whose runner stopped on its time-out instead of the menu line is not clean', () => {
  const d = warned('B-timeout', 'The swap queue did not bind all three bodies.');
  edit(d, `hands-off-${TAG}.txt`, t => t.replace(STOP, `session ${TAG} stopped: Timed out waiting for 'practice range loaded|Three-body Practice ready'.`));
  const r = reader(d);
  assert.strictEqual(r.letter, 'B', r.out);
  assert.strictEqual(r.code, 1, r.out);
});

test('D: the session stopped by the runner\'s time-out is not clean', () => {
  const d = fresh('D-timeout');
  common(d, [`session ${TAG} stopped: Timed out waiting for 'practice range loaded|Three-body Practice ready'.`], ['Loading the local practice range...'], []);
  const r = reader(d);
  assert.strictEqual(r.letter, 'D', r.out);
  assert.match(r.out, /runner timed out/);
  assert.strictEqual(r.code, 1, r.out);
});

test('D: no game process was ever seen is not clean', () => {
  const d = fresh('D-nogame');
  common(d, [`session ${TAG} stopped: The launcher exited while waiting for 'practice range loaded|Three-body Practice ready'.`], [], ['C:\\x\\start-merged.ps1 : Three-body Practice could not start. GWorld is not ready']);
  edit(d, `hands-off-${TAG}.txt`, t => t.replace(/game exit code .*\(closed by this runner\)/, 'no game process was ever seen'));
  const r = reader(d);
  assert.strictEqual(r.letter, 'D', r.out);
  assert.strictEqual(r.code, 1, r.out);
});

test('D: a Write-Error cut at 119 characters inside a word keeps its whole reason', () => {
  const d = fresh('D-cut');
  const whole = 'C:\\Users\\x\\Documents\\MineScape\\SpectreMerge\\tools\\start-merged.ps1 : Three-body Practice could not start. GWorld is not ready';
  common(d, [`session ${TAG} stopped: The launcher exited while waiting for 'practice range loaded|Three-body Practice ready'.`], ['Loading the local practice range...'],
    [whole.slice(0, 119), whole.slice(119), 'At line:1 char:1', '+ CategoryInfo          : NotSpecified: (:) [Write-Error], WriteErrorException']);
  const r = reader(d);
  assert.strictEqual(r.letter, 'D', r.out);
  assert.match(r.out, /travel was refused: ".*GWorld is not ready"/);
  assert.strictEqual(r.code, 0, r.out);
});

test('D: the runner never started; its own error is read from runner-<tag>.err', () => {
  const d = fresh('D-nostart');
  put(d, `series-${TAG}.txt`, '===== series started x =====\n9:00 starting threebody1\n9:00 finished threebody1 (runner exit 1)');
  put(d, `runner-${TAG}.err`, 'A Spectre client is already running. Close it first.\n');
  const r = reader(d);
  assert.strictEqual(r.letter, 'D', r.out);
  assert.match(r.out, /never started\. Its own error: "A Spectre client is already running/);
  assert.strictEqual(r.code, 1, r.out);
  clean(r);
});

test('"The range reported 3." is not read as "neither 2 nor 3", and is not determined', () => {
  const r = reader(warned('R-3', 'Three-body Practice expected three local avatars. The range reported 3.'));
  assert.strictEqual(r.letter, 'R?', r.out);
  assert.doesNotMatch(r.out, /neither 2 nor 3/);
  assert.match(r.out, /saw 3 pawns but did not pass/);
  assert.strictEqual(r.code, 1, r.out);
});

test('odd reply shapes are marked, never a crash, and the rest is still printed', () => {
  const shapes = {
    'bodies as strings': d => { const f = facts(0, 1); f.player.bodies = ['a', 'b', 'c']; put(d, `feel-${TAG}-script-1-three-body-facts-read.json`, f); },
    'bodies as an error text': d => { const f = facts(0, 1); f.player.bodies = 'ERROR: no player'; put(d, `feel-${TAG}-script-1-three-body-facts-read.json`, f); },
    'a body row with an error field': d => { const f = facts(0, 1); f.player.bodies[1].error = 'ERROR: pawn gone'; put(d, `feel-${TAG}-script-1-three-body-facts-read.json`, f); },
    'null indices after a press': d => { const f = facts(1, 2); f.player['in-control-index'] = null; f.player.next['body-index'] = null; put(d, `feel-${TAG}-script-6-three-body-facts-read.json`, f); },
    'materials as strings': d => put(d, `feel-${TAG}-script-26-three-body-look-materials-1.json`, { materials: ['x', 'y'] }),
    'a facts file that is not JSON': d => put(d, `feel-${TAG}-script-14-three-body-facts-read.json`, '{not json'),
    'the readiness reply a list': d => put(d, `practice-readiness-${TAG}.json`, [1, 2]),
    'status 1 an error text': d => put(d, `feel-${TAG}-three-body-status-1.json`, 'ERROR: x'),
    'item-switch items a string': d => put(d, `feel-${TAG}-script-3-item-switch-setup.json`, { setup: { items: 'none', body: 'x' } }),
  };
  for (const [label, spoil] of Object.entries(shapes)) {
    const d = fresh('odd-' + label.replace(/\W+/g, '-')); rangeSession(d); spoil(d);
    const r = reader(d);
    assert.strictEqual(r.code, 1, label + '\n' + r.out);
    assert.match(r.out, /^!! /m, label);
    clean(r);
  }
});

test('A whose readiness reply is not ready, or has the wrong number of bodies, is not clean', () => {
  for (const reply of [{ ready: false, avatars: 3 }, { ready: true, avatars: 2 }]) {
    const d = fresh('A-ready-' + reply.avatars + reply.ready); rangeSession(d);
    put(d, `practice-readiness-${TAG}.json`, reply);
    const r = reader(d);
    assert.strictEqual(r.letter, 'A', r.out);
    assert.match(r.out, /^!! ERROR\s+\| readiness reply/m);
    assert.strictEqual(r.code, 1, r.out);
  }
});

test('a rangebatch command in the bridge slice is not clean', () => {
  const d = fresh('A-rangebatch'); rangeSession(d);
  fs.appendFileSync(path.join(d, `range-bridge-${TAG}.txt`), '\n[1/2] Command=aa11:rangebatch');
  const r = reader(d);
  assert.match(r.out, /^!! ERROR\s+\| rangebatch commands/m);
  assert.strictEqual(r.code, 1, r.out);
});

test("the command's own alarm about the batch file is labelled as such, not as a patch failure", () => {
  const d = fresh('A-alarm'); rangeSession(d);
  fs.appendFileSync(path.join(d, `series-${TAG}.txt`), '\n9:10 !!!!! logs\\range-setup-result.txt WAS written during this run: the two-body batch ran');
  const r = reader(d);
  assert.match(r.out, /^\s+ok\s+\| runner patch taken out, runner as before/m);
  assert.match(r.out, /^!! ERROR\s+\| the command's own alarm/m);
  assert.strictEqual(r.code, 1, r.out);
});

test('the patch applies to a copy of the runner and comes out byte for byte', () => {
  const liveBefore = sha(RUNNER);
  // Outside the repository: git apply run inside the live work tree would take the patch's paths from its root.
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'three-body-stage1-patch-'));
  test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'tools'));
  const copy = path.join(dir, 'tools/run-hands-off-session.ps1');
  fs.copyFileSync(RUNNER, copy);
  const original = sha(copy);
  // As the command calls it: with core.autocrlf=true (this machine's system setting) apply and reverse leave CRLF.
  const git = (...a) => spawnSync('git', ['-c', 'core.autocrlf=false', ...a], { cwd: dir, encoding: 'utf8' });
  assert.notStrictEqual(git('apply', '-R', '--check', PATCH).status, 0, 'the patch must not look applied before it is applied');
  assert.strictEqual(git('apply', '--check', PATCH).status, 0, 'apply --check');
  assert.strictEqual(git('apply', PATCH).status, 0, 'apply');
  const patched = fs.readFileSync(copy, 'utf8');
  assert.match(patched, /\[switch\]\$ThreeBodies/);
  assert.match(patched, /if \(\$ThreeBodies\) \{ \$arguments \+= '-ThreeBodies' \}/);
  assert.match(patched, /Wait-Log \$rangeReady 240/);
  assert.match(patched, /'threebody' \{/);
  // The patched copy parses as PowerShell (parsed only, nothing of it runs).
  const ps = spawnSync('powershell', ['-NoProfile', '-Command', `$t=$null;$e=$null;[void][System.Management.Automation.Language.Parser]::ParseFile('${copy.replace(/'/g, "''")}',[ref]$t,[ref]$e);$e.Count`], { encoding: 'utf8' });
  assert.strictEqual((ps.stdout || '').trim(), '0', 'parse errors: ' + ps.stdout + ps.stderr);
  // Its status script, run against stand-ins: it calls report() and GetMaxAvatarsPerPlayer() and nothing else.
  const m = /\$threeBodyStatus = '((?:[^']|'')*)'/.exec(patched);
  assert.ok(m, 'status script found');
  const script = m[1].replace(/''/g, "'");
  const calls = [];
  const report = () => { calls.push('report'); return { installed: true, active: true, tintedSlots: 0 }; };
  const queue = { active: true, bindings: [{}, {}, {}], resumed: 1, cancelled: 0, errors: [], dispose: () => calls.push('dispose') };
  const lib = { GetGameState: () => ({ GetMaxAvatarsPerPlayer: () => { calls.push('max'); return 3; } }) };
  let out = JSON.parse(vm.runInNewContext(script, { GWorld: {}, LibGameplay: lib, global: { localThreeBodyPresentation: { report, dispose: () => calls.push('dispose') }, localSwapQueue: queue } }));
  assert.deepStrictEqual(calls, ['report', 'max']);
  assert.strictEqual(out['swap-queue'].bodies, 3);
  assert.strictEqual(out.presentation.active, true);
  out = JSON.parse(vm.runInNewContext(script, { GWorld: {}, LibGameplay: lib, global: { localThreeBodyPresentation: null } }));
  assert.strictEqual(out.presentation, null);
  assert.strictEqual(out['swap-queue'], 'absent');
  assert.strictEqual(vm.runInNewContext(script, { global: {} }), 'Aux');
  // Out again.
  assert.strictEqual(git('apply', '-R', '--check', PATCH).status, 0, 'apply -R --check');
  assert.strictEqual(git('apply', '-R', PATCH).status, 0, 'apply -R');
  assert.strictEqual(sha(copy), original, 'the copy is byte for byte as before');
  assert.strictEqual(sha(RUNNER), liveBefore, 'the live runner was not touched');
});

test('the command puts the patch in before the runner and takes it out after it on every path', () => {
  const text = fs.readFileSync(CMD, 'utf8');
  const at = s => text.indexOf(s);
  assert.ok(at("autocrlf=false apply -R --check %PATCH% > nul") > 0 && at("autocrlf=false apply --check %PATCH%") > at("autocrlf=false apply -R --check %PATCH% > nul"), 'both checks before anything');
  assert.ok(at('"%GIT%" -c core.autocrlf=false apply %PATCH%') > at('call :backup'), 'applied after the settings copy');
  assert.ok(at('-ThreeBodies -IdleSeconds 5') > at('"%GIT%" -c core.autocrlf=false apply %PATCH%'), 'runner after the patch');
  assert.ok(at(':restore') > at('-ThreeBodies -IdleSeconds 5'), 'restore after the runner');
  // After the patch goes in, no path jumps to done before :restore.
  const between = text.slice(at('"%GIT%" -c core.autocrlf=false apply %PATCH%'), at(':restore'));
  assert.ok(!/goto done/.test(between), 'no goto done between apply and restore');
  assert.match(between, /goto restore/);
  assert.match(text, /!!!!! THE RUNNER PATCH COULD NOT BE TAKEN OUT/);
  // Every stage the reader relies on is in the list.
  for (const s of ['threebody,script:mod/probe/three-body-facts.js:read:2', 'item-switch.js:setup', 'first-aim-2.js:swap:4', 'first-aim-2.js:state', 'three-body-look.js:start', ',puck,threebody,idle,', 'screen-shot.js:state', ',threebody,leave '])
    assert.ok(text.includes(s), s);
  assert.strictEqual((text.match(/first-aim-2\.js:swap:4/g) || []).length, 3);
  // The series file is appended to, never overwritten; an earlier try's runner output is kept under another name.
  assert.match(text, /series started %date% %time% =====\s*>> %SERIES%/);
  assert.doesNotMatch(text, /[^>]> %SERIES%/);
  assert.ok(at('call :keep') > 0 && at('call :keep') < at('"%GIT%" -c core.autocrlf=false apply %PATCH%'), 'earlier runner output kept before the patch goes in');
  // The command reviewer's points: exit codes recorded, a second start recorded, hashes checked, names to the second.
  assert.match(text, /^setlocal DisableDelayedExpansion\r?$/m);
  const runner = at('-ThreeBodies -IdleSeconds 5');
  const nextLine = text.slice(text.indexOf('\n', runner) + 1, text.indexOf('\n', text.indexOf('\n', runner) + 1));
  assert.match(nextLine, /finished %TAG% \(runner exit %errorlevel%\) >> %SERIES%/, 'the runner exit code on the line right after the runner');
  assert.match(text, /reader exit %errorlevel%/);
  assert.match(text, /the reader was not run: Python was not found/);
  assert.match(text.split(/\r?\n/).find(l => l.startsWith('if exist logs\\hands-off-%TAG%.txt')), />> %SERIES%/, 'a second start is recorded in the series file');
  assert.match(text, /\[0-9A-F\]\{64\}/, 'a hash file is accepted only with 64 hex characters');
  assert.match(text, /NOT proven unchanged/);
  assert.match(text, /yyyy-MM-dd-HHmmss/);
  assert.doesNotMatch(text, /^\s*pause\b|set \/p/im, 'startable detached: no pause, no prompt');
  // Every line ends in CR LF (cmd.exe reads labels and goto targets reliably only so).
  const raw = fs.readFileSync(CMD);
  let lf = 0, crlf = 0;
  for (let i = 0; i < raw.length; i++) if (raw[i] === 10) { lf++; if (i > 0 && raw[i - 1] === 13) crlf++; }
  assert.ok(lf > 0 && crlf === lf, `line ends: ${lf} LF, ${crlf} of them CR LF`);
  assert.strictEqual(raw.filter(b => b === 13).length, lf, 'no lone CR');
});

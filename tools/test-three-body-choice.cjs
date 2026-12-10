// Offline test of mod/probe/three-body-choice.js against a stand-in player state that keeps the game's rule for the
// next body as tools/pending/three-body/design.md F4 reads it from the image: from the place after the body in
// control, wrapping, the first body that is not the one in control and is alive. The stand-in is ours: this shows
// the probe's logic, not the game's answers.
const vm = require('vm'), fs = require('fs'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'mod/probe/three-body-choice.js'), 'utf8');
let passed = 0, failed = 0;
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : ': ' + String(detail).slice(0, 400))); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function makeGame(opt = {}) {
  const mk = id => { const pawn = { alive: true, IsAlive() { return this.alive; }, toString: () => '[Pawn_' + id + ']' }; return { id, getAvatarId: () => id, getPawn: () => pawn, toString: () => '[State_' + id + ']' }; };
  let listed = (opt.ids || [1, 2, 3]).map(mk);
  const g = { writes: 0, calls: 0, seen: [] };
  let controlPawn = listed[0].getPawn();
  let slot = null;
  const update = () => {
    g.calls++; g.seen.push(listed.map(st => st.id));
    slot = null;
    const at = listed.findIndex(st => st.getPawn() === controlPawn);
    if (at < 0) return;
    for (let k = 1; k <= listed.length; k++) { const st = listed[(at + k) % listed.length]; const p = st.getPawn(); if (p === controlPawn || !p.alive) continue; slot = st; break; }
  };
  const ps = {
    get AvatarStates() { return listed.slice(); },
    set AvatarStates(v) { g.writes++; if (opt.listReadOnly) return; if (opt.setterThrowsOn === g.writes) throw Error('list refused'); listed = Array.from(v); },
    GetNextUncontrolledAvatar: () => (slot ? slot.getPawn() : null),
    UpdateNextAvatarState: () => { if (opt.updateThrows) throw Error('update refused'); update(); },
    GetActiveRedeployActor: () => (opt.redeployActor ? { toString: () => '[Puck_1]' } : null),
    IsRedeployInProgress: () => !!opt.redeploying
  };
  const pc = { PlayerState: ps, K2_GetPawn: () => controlPawn, toString: () => (opt.controller || '[BP_SpectreShootingRangeController_C_1]') };
  // The HUD's player stores as the game makes them reachable (global.debug.MobXStore.players, a Map of rows with
  // owner, isSwapInProgress and isSwapPending; bundle 183290-183291). opt.noStoreRow leaves out the local row.
  const row = { owner: ps, isSwapInProgress: !!opt.swapping, isSwapPending: !!opt.swapPending };
  const players = new Map([[1, { owner: {}, isSwapInProgress: false, isSwapPending: false }]]);
  if (!opt.noStoreRow) players.set(2, row);
  g.row = row;
  update(); g.calls = 0; g.seen = [];
  if (opt.nextIsControl) slot = listed[0];
  g.possess = i => { controlPawn = listed[i].getPawn(); update(); g.calls = 0; g.seen = []; };
  g.kill = i => { listed[i].getPawn().alive = false; };
  g.order = () => listed.map(st => st.id);
  g.nextId = () => (slot ? slot.id : null);
  const ctx = { GWorld: {}, LocalRangeController: pc, LibJavascript: { GetNetMode: () => opt.netMode || 0 }, JSON, String, Array, Error,
    debug: { MobXStore: { players } } };
  ctx.global = ctx;
  vm.createContext(ctx);
  g.run = word => { ctx.scriptStageWord = word; return JSON.parse(vm.runInContext(SRC, ctx)); };
  return g;
}

// 1. read
{
  const g = makeGame();
  const r = g.run('read');
  check('read: three bodies in the list order', r.now.count === 3 && same(r.now.ids, [1, 2, 3]), JSON.stringify(r.now));
  check('read: in control 0, next 1 (the ring)', r.now['in-control-index'] === 0 && r.now['next-index'] === 1 && r.now['next-id'] === 2, JSON.stringify(r.now));
  check('read: says it only reads, writes nothing, calls nothing', r['read-only'] === true && g.writes === 0 && g.calls === 0);
  check('read is the default word', g.run('').word === 'read');
}
// 2. choose from the first body, and back
{
  const g = makeGame();
  const a = g.run('choose');
  check('choose: the other body becomes the next', a.chosen === true && a.after['next-id'] === 3 && g.nextId() === 3, JSON.stringify(a));
  check('choose: the list is back as it was', a['order-as-before'] === true && same(g.order(), [1, 2, 3]) && same(a.write['order-restored'], [1, 2, 3]), JSON.stringify(a.write));
  check('choose: the list was written twice and the game\'s routine called once, on the changed list', g.writes === 2 && g.calls === 1 && same(g.seen[0], [1, 3, 2]) && a['list-took-the-write'] === true, JSON.stringify([g.writes, g.calls, g.seen]));
  check('choose: the body in control is the same', a['in-control-unchanged'] === true && a.after['in-control-index'] === 0);
  check('choose: says it does not only read', a['read-only'] === false);
  const b = g.run('choose');
  check('choose again: back to the ring\'s body, without writing the list', b.chosen === true && b.after['next-id'] === 2 && b.write['list-written'] === false && g.writes === 2 && g.calls === 2, JSON.stringify(b));
  check('choose again: the routine saw the list as it stands', same(g.seen[1], [1, 2, 3]) && b['list-took-the-write'] === null && b['order-as-before'] === true);
  const c = g.run('choose');
  check('a third choose goes to the other body again', c.chosen === true && c.after['next-id'] === 3);
}
// 3. from each body
for (const [i, ringNext, other] of [[1, 3, 1], [2, 1, 2]]) {
  const g = makeGame();
  g.possess(i);
  const r = g.run('read');
  check('in body ' + i + ': the ring\'s next is id ' + ringNext, r.now['next-id'] === ringNext && r.now['in-control-index'] === i, JSON.stringify(r.now));
  const a = g.run('choose');
  check('in body ' + i + ': choose gives id ' + other, a.chosen === true && a.after['next-id'] === other && same(g.order(), [1, 2, 3]), JSON.stringify(a));
}
// 4. ring: the game's rule again
{
  const g = makeGame();
  g.run('choose');
  const r = g.run('ring');
  check('ring: back to the game\'s own next body', r.before['next-id'] === 3 && r.after['next-id'] === 2 && r.call === 'called' && g.writes === 2, JSON.stringify(r));
}
// 5. refusals: nothing written, nothing called
for (const [name, opt, text] of [['two bodies', { ids: [1, 2] }, 'not three bodies'], ['a registered redeploy actor', { redeployActor: true }, 'a redeploy actor is registered'],
  ['a redeploy in progress', { redeploying: true }, 'a redeploy is in progress']]) {
  const g = makeGame(opt);
  const r = g.run('choose');
  check('choose refused with ' + name, typeof r.refused === 'string' && r.refused.includes(text) && r.write === undefined && g.writes === 0 && g.calls === 0, JSON.stringify(r));
}
// 5b. a swap under way, the swap's state not readable, the stored next body being the body in control: refused
for (const [name, opt, text] of [['a swap in progress', { swapping: true }, 'a swap is in progress'], ['a swap pending', { swapPending: true }, 'a swap is pending'],
  ['no player store row for the local player', { noStoreRow: true }, 'not readable'], ['the next body the body in control', { nextIsControl: true }, 'the next body is the body in control']]) {
  const g = makeGame(opt);
  const r = g.run('choose');
  check('choose refused with ' + name, typeof r.refused === 'string' && r.refused.includes(text) && r.write === undefined && g.writes === 0 && g.calls === 0, JSON.stringify(r));
}
{
  const g = makeGame({ swapping: true });
  const r = g.run('ring');
  check('ring refused with a swap in progress, nothing called', typeof r.refused === 'string' && r.refused.includes('a swap is in progress') && r.call === undefined && g.calls === 0, JSON.stringify(r));
  const h = makeGame({ redeploying: true });
  const s = h.run('ring');
  check('ring refused with a redeploy in progress, nothing called', typeof s.refused === 'string' && s.refused.includes('a redeploy is in progress') && h.calls === 0, JSON.stringify(s));
  const k = makeGame();
  k.row.isSwapInProgress = undefined;
  check('a swap state that reads as undefined refuses', /not readable/.test(String(k.run('choose').refused)) && k.writes === 0 && k.calls === 0);
  const ok = makeGame();
  const t = ok.run('choose');
  check('the swap state is in the reply, false and false, when choose goes ahead', t.before['swap-in-progress'] === false && t.before['swap-pending'] === false && t.chosen === true, JSON.stringify(t.before));
}
{
  const g = makeGame({ netMode: 1 });
  check('refused outside a standalone game', g.run('choose').refused === 'original standalone range required' && g.writes === 0);
  const h = makeGame({ controller: '[SomeOtherController_1]' });
  check('refused outside the range', h.run('read').refused === 'original standalone range required');
}
// 6. a list that does not take the write
{
  const g = makeGame({ listReadOnly: true });
  const r = g.run('choose');
  check('a list that does not take the write: said so, nothing chosen', r['list-took-the-write'] === false && r.chosen === false && r['order-as-before'] === true && r.after['next-id'] === 2, JSON.stringify(r));
}
// 7. a write or the routine that throws: the list is put back
{
  const g = makeGame({ setterThrowsOn: 1 });
  const r = g.run('choose');
  check('the first write throwing: no call, list as before', /list refused/.test(r.write.threw) && r.write.called === false && same(g.order(), [1, 2, 3]) && r.chosen === false, JSON.stringify(r.write));
  const h = makeGame({ updateThrows: true });
  const s = h.run('choose');
  check('the routine throwing: the list is put back', /update refused/.test(s.write.threw) && same(h.order(), [1, 2, 3]) && same(s.write['order-restored'], [1, 2, 3]) && s['order-as-before'] === true, JSON.stringify(s.write));
  const k = makeGame({ setterThrowsOn: 2 });
  const t = k.run('choose');
  check('the restoring write throwing: said so, and the order is not as before', /list refused/.test(String(t.write['order-restored'])) && t['order-as-before'] === false, JSON.stringify(t));
}
// 8. the other body dead: the game's routine keeps the live one
{
  const g = makeGame();
  g.kill(2);
  const r = g.run('choose');
  check('the other body dead: asked, not chosen, list as before', r.asked['other-alive'] === false && r.chosen === false && r.after['next-id'] === 2 && same(g.order(), [1, 2, 3]), JSON.stringify(r));
}
// 9. engine kinds, unknown word, the text
{
  const g = makeGame();
  const r = g.run('engine');
  check('engine: sixteen kinds, each a kind or an error text, nothing written or called', Object.keys(r.kinds).length === 16 && Object.values(r.kinds).every(v => typeof v === 'string') && r['read-only'] === true && g.writes === 0 && g.calls === 0, JSON.stringify(r.kinds));
  check('unknown word is an error text', g.run('nonsense').error === 'ERROR: unknown word' && g.writes === 0);
  check('the word is cleared after use', g.run('choose') && g.run('').word === 'read');
  check('the text never possesses, never presses, never sets a view', !/TryPossessOtherPawn|ForceViewRotation|SetControlRotation|UMTInput|SetActor|K2_SetActor/.test(SRC));
  check('the text writes the list in exactly two places', (SRC.match(/ps\.AvatarStates=/g) || []).length === 2);
  check('the text is under the bridge\'s limit', Buffer.byteLength(SRC) < 65534, Buffer.byteLength(SRC));
}
console.log('three-body choice offline test: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

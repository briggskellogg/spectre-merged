'use strict';
// Offline tests of the command layer against the fake world, with planted faults.
// Each planted fault is a change to one file's source, loaded in memory only
// (no file is written); the fault is caught when at least one test fails.
// Run: node agent/command/test-command.cjs
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const assert = require('node:assert/strict');

const DIR = __dirname;

function load(mutant) {
  for (const k of Object.keys(require.cache)) if (k.startsWith(DIR + path.sep) && k !== __filename) delete require.cache[k];
  if (mutant) {
    const file = path.join(DIR, mutant.file);
    const src = fs.readFileSync(file, 'utf8');
    if (!src.includes(mutant.from)) throw new Error('Fault ' + mutant.name + ': text not found in ' + mutant.file);
    const m = new Module(file, module);
    m.filename = file; m.paths = Module._nodeModulePaths(DIR);
    m._compile(src.replace(mutant.from, mutant.to), file);
    m.loaded = true;
    require.cache[file] = m;
  }
  const r = n => require(path.join(DIR, n));
  return {orders: r('orders.cjs'), events: r('events.cjs'), handover: r('handover.cjs'), speaking: r('speaking.cjs'),
    places: r('places.cjs'), executor: r('executor.cjs'), fake: r('fake-executor.cjs'), layer: r('layer.cjs'),
    tools: r('tools.cjs'), radio: r('radio-typed.cjs'), settings: r('settings.cjs')};
}

// A world: clock, fake executor, layer, tools; run(ms) advances in sample steps.
function world(M, opts = {}) {
  const settings = M.settings.makeSettings(opts.settings || {});
  const clock = M.fake.createClock(0);
  const fake = M.fake.createFakeExecutor({clock, settings, unavailable: opts.unavailable || []});
  const layer = new M.layer.CommandLayer({executor: fake, now: clock.now, settings});
  const tools = M.tools.createCommandTools(layer);
  const run = ms => { for (let t = 0; t < ms; t += settings.sampleMs) { clock.advance(settings.sampleMs); fake.step(settings.sampleMs); layer.tick(); } };
  return {settings, clock, fake, layer, tools, run};
}
// A spy executor: records start and cancel calls, everything available unless told.
function spyExecutor(owner = 'alpha', off = new Set()) {
  const calls = [], listeners = new Set();
  return {calls, emit: ev => { for (const l of listeners) l(ev); },
    state: () => ({ready: true, map: 'm', owner, bodies: ['alpha', 'beta', 'omega'].map(c => ({callsign: c, alive: true, point: {x: 0, y: 0, z: 0}, velocity: {x: 0, y: 0, z: 0}, yaw: 0, pitch: 0, item: null, action: null, health: 100})), bomb: {state: 'none', carrier: null, site: null, point: null, plantedBy: null, plantedAt: null}}),
    places: () => [{name: 'b site', point: {x: 1, y: 2, z: 3}}],
    available: (b, t) => ({available: !off.has(t)}),
    start: (b, id, o) => { calls.push(['start', b, id, o.type]); return {accepted: true}; },
    cancel: (b, id, r) => { calls.push(['cancel', b, id, r]); return true; },
    onEvent: l => { listeners.add(l); return () => listeners.delete(l); }};
}
const tick = (clock, ms) => clock.advance(ms);

const TESTS = [];
const test = (name, fn) => TESTS.push({name, fn});

// ---------- orders ----------
test('order to the owner\'s own body is refused by the layer', M => {
  const w = world(M);
  const r = w.tools.call('order', {body: 'alpha', order: 'hold'});
  assert.equal(r.ok, false); assert.equal(r.results[0].reason, 'owner_body');
  assert.equal(w.layer.book.current('alpha'), null);
});
test('order to the owner\'s own body is refused by the order book itself', M => {
  const ex = spyExecutor('beta');
  const book = new M.orders.OrderBook({executor: ex, now: () => 0, ownerBody: () => 'beta'});
  const r = book.issue('beta', {type: 'hold', params: {}});
  assert.equal(r.ok, false); assert.equal(r.reason, 'owner_body');
  assert.equal(ex.calls.length, 0);
});
test('"all" orders only the two bodies the owner is not in', M => {
  const w = world(M);
  const r = w.tools.call('order', {body: 'all', order: 'hold'});
  assert.equal(r.ok, true);
  assert.deepEqual(r.results.map(x => x.body), ['beta', 'omega']);
  assert.equal(w.layer.book.current('alpha'), null);
});
test('a new order replaces the old one: one alive, the old ended "replaced", inputs released', M => {
  const ex = spyExecutor('alpha');
  const ended = [];
  const book = new M.orders.OrderBook({executor: ex, now: () => 0, ownerBody: () => 'alpha', onEnd: (b, o) => ended.push(o)});
  const a = book.issue('beta', {type: 'hold', params: {}});
  const b = book.issue('beta', {type: 'follow_me', params: {}});
  assert.ok(a.ok && b.ok);
  assert.equal(book.aliveCount('beta'), 1);
  assert.equal(book.current('beta').type, 'follow_me');
  assert.equal(ended.length, 1); assert.equal(ended[0].status, 'replaced'); assert.equal(ended[0].id, a.order.id);
  assert.ok(ex.calls.some(c => c[0] === 'cancel' && c[2] === a.order.id));
});
test('an order not available in the game is refused per order, and the old order keeps running', M => {
  const w = world(M, {unavailable: ['throw_puck']});
  assert.ok(w.tools.call('order', {body: 'beta', order: 'hold'}).ok);
  const r = w.tools.call('order', {body: 'beta', order: 'throw_puck', place: 'mid'});
  assert.equal(r.ok, false); assert.equal(r.results[0].reason, 'not_available');
  assert.equal(w.layer.book.current('beta').type, 'hold');
});
test('unknown place and bad parameters are refused with a reason a voice can say', M => {
  const w = world(M);
  const r1 = w.tools.call('order', {body: 'beta', order: 'go_to', place: 'nowhere'});
  assert.equal(r1.results[0].reason, 'unknown_place'); assert.ok(r1.results[0].say.length > 5);
  const r2 = w.tools.call('order', {body: 'beta', order: 'go_to'});
  assert.equal(r2.results[0].reason, 'bad_params');
  const r3 = w.tools.call('order', {body: 'beta', order: 'use_ability', slot: 'ultimate'});
  assert.equal(r3.results[0].reason, 'bad_slot');
});
test('tool input with an unknown parameter is refused', M => {
  const w = world(M);
  const r = w.tools.call('order', {body: 'beta', order: 'hold', speed: 9});
  assert.equal(r.ok, false); assert.equal(r.reason, 'bad_input');
});
test('a tool cannot pass the layer\'s internal point', M => {
  const w = world(M);
  const r = w.tools.call('order', {body: 'beta', order: 'go_to', point: {x: 1, y: 1, z: 1}});
  assert.equal(r.ok, false);
  assert.equal(M.orders.checkOrder({type: 'go_to', params: {point: {x: 1, y: 1, z: 1}}}).ok, false);
});
test('go_to runs to its end: arrived, then done, and the body is free', M => {
  const w = world(M);
  w.tools.call('order', {body: 'beta', order: 'go_to', place: 'mid'});
  w.run(6000);
  assert.equal(w.layer.book.current('beta'), null);
  const last = w.layer.book.lastEnded('beta');
  assert.equal(last.status, 'done');
  assert.ok(w.fake.log.some(e => e.kind === 'arrived' && e.body === 'beta'));
});
test('stop and all stop cancel, never touching the owner\'s body', M => {
  const w = world(M);
  w.tools.call('order', {body: 'all', order: 'follow_me'});
  const r = w.tools.call('stop', {body: 'all'});
  assert.deepEqual(r.results.map(x => x.body), ['beta', 'omega']);
  assert.equal(w.layer.book.current('beta'), null); assert.equal(w.layer.book.current('omega'), null);
  assert.equal(w.layer.book.lastEnded('beta').status, 'cancelled');
});
test('a down body takes no orders and its order ends', M => {
  const w = world(M);
  w.tools.call('order', {body: 'omega', order: 'hold'});
  w.fake.hit('omega', 200);
  assert.equal(w.layer.book.current('omega'), null);
  const r = w.tools.call('order', {body: 'omega', order: 'hold'});
  assert.equal(r.results[0].reason, 'body_down');
});
test('when the owner swaps INTO a body, its running order is cancelled', M => {
  const w = world(M);
  w.tools.call('order', {body: 'beta', order: 'go_to', place: 'a site'});
  w.run(500);
  w.fake.ownerSwap('beta');
  assert.equal(w.layer.owner, 'beta');
  assert.equal(w.layer.book.current('beta'), null);
  assert.equal(w.layer.book.lastEnded('beta').endReason, 'owner_took_control');
  assert.equal(w.tools.call('order', {body: 'beta', order: 'hold'}).results[0].reason, 'owner_body');
});

// ---------- events ----------
test('an event for an unknown body or with missing facts is refused', M => {
  assert.equal(M.events.checkEvent({kind: 'hit', body: 'delta', at: 0, facts: {health: 5}}).ok, false);
  assert.equal(M.events.checkEvent({kind: 'hit', body: 'beta', at: 0, facts: {}}).ok, false);
  assert.equal(M.events.checkEvent({kind: 'hit', body: 'beta', at: 0, facts: {health: 5, colour: 'x'}}).ok, false);
  assert.equal(M.events.checkEvent({kind: 'hit', body: 'beta', at: 0, facts: {health: 5}}).ok, true);
});
test('an order event naming the wrong body is refused and does not end the order', M => {
  const w = world(M);
  const r = w.tools.call('order', {body: 'beta', order: 'hold'});
  const id = r.results[0].order.id;
  w.fake.emitRaw({kind: 'order_done', body: 'omega', at: w.clock.now(), facts: {orderId: id}});
  assert.equal(w.layer.book.current('beta').id, id);
  assert.ok(w.layer.rejected.some(x => x.why === 'wrong-body'));
});
test('a late order event for an ended order is ignored', M => {
  const w = world(M);
  const id = w.tools.call('order', {body: 'beta', order: 'hold'}).results[0].order.id;
  w.tools.call('order', {body: 'beta', order: 'follow_me'});
  w.fake.emitRaw({kind: 'order_failed', body: 'beta', at: 0, facts: {orderId: id, reason: 'late'}});
  assert.equal(w.layer.book.current('beta').type, 'follow_me');
  assert.equal(w.layer.ignored.length, 1);
});

// ---------- handover: the owner's example ----------
test('owner plants at b site, then leaves: the body defends its plant', M => {
  const w = world(M);
  w.fake.ownerMoveTo('b site'); w.run(8000);
  assert.ok(w.fake.ownerStartPlant().ok); w.run(4500);
  assert.equal(w.fake.state().bomb.state, 'planted');
  w.fake.ownerLook('w'); w.run(1000);
  w.fake.ownerSwap('beta');
  const h = w.layer.handovers.at(-1);
  assert.equal(h.body, 'alpha'); assert.equal(h.rule, 1); assert.equal(h.order.type, 'defend');
  assert.equal(w.layer.book.current('alpha').type, 'defend');
  assert.equal(w.layer.book.current('alpha').params.place, 'b site');
});
test('owner leaves mid-plant with plant available: the body finishes the plant', M => {
  const w = world(M);
  w.fake.ownerMoveTo('b site'); w.run(8000);
  w.fake.ownerStartPlant(); w.run(2000);
  w.fake.ownerSwap('omega');
  assert.equal(w.layer.handovers.at(-1).rule, 2);
  assert.equal(w.layer.book.current('alpha').type, 'plant');
  w.run(5000);
  assert.equal(w.fake.state().bomb.state, 'planted');
  assert.equal(w.fake.state().bomb.plantedBy, 'alpha');
});
test('owner leaves mid-plant with plant not available: the body holds and asks for orders', M => {
  const w = world(M, {unavailable: ['plant']});
  w.fake.ownerMoveTo('b site'); w.run(8000);
  w.fake.ownerStartPlant(); w.run(2000);
  w.fake.ownerSwap('beta');
  const h = w.layer.handovers.at(-1);
  assert.equal(h.rule, 2); assert.equal(h.order.type, 'hold'); assert.equal(h.ask, 'plant_unavailable');
  const said = []; for (let i = 0; i < 20; i++) { w.run(100); const l = w.layer.speaker.next(); if (l) { said.push(l); w.layer.speaker.linePlaying(false); } }
  assert.ok(said.some(l => l.body === 'alpha' && l.kind === 'ask_orders' && l.facts.reason === 'plant_unavailable'));
});
test('handover does not defend without a plant (a dropped bomb nearby is not a plant)', M => {
  const S = M.settings.makeSettings();
  const rec = {body: 'alpha', enteredAt: 0, threats: [], samples: [{t: 9000, point: {x: 0, y: 0, z: 0}, velocity: {x: 0, y: 0, z: 0}, yaw: 90, action: null, alive: true}]};
  const all = () => true;
  for (const bomb of [{state: 'dropped', point: {x: 10, y: 0, z: 0}, plantedBy: null}, {state: 'carried', point: null, plantedBy: null},
    {state: 'planted', point: {x: 10, y: 0, z: 0}, plantedBy: 'beta'}, {state: 'planted', point: {x: 5000, y: 0, z: 0}, plantedBy: 'alpha'}]) {
    const d = M.handover.decideHandover(rec, {now: 10000, settings: S, bomb, available: all, lastOrder: null});
    assert.notEqual(d.order.type, 'defend', JSON.stringify(bomb));
  }
});
test('handover: a body the owner leaves under fire watches the threat', M => {
  const w = world(M);
  w.run(1000);
  w.fake.contact('alpha', 200); w.run(500);
  w.fake.ownerSwap('beta');
  const h = w.layer.handovers.at(-1);
  assert.equal(h.rule, 3); assert.equal(h.order.type, 'watch'); assert.equal(h.order.params.yaw, 200);
});
test('handover: a moving body keeps going the same way', M => {
  const w = world(M);
  w.fake.ownerMoveTo('a site'); w.run(1000);
  w.fake.ownerSwap('beta');
  const h = w.layer.handovers.at(-1);
  assert.equal(h.rule, 6); assert.equal(h.order.type, 'go_to');
  assert.ok(h.order.params.point.y > w.fake.state().bodies[0].point.y);
});
test('handover: a still body with nothing under way holds, looking where the owner looked', M => {
  const w = world(M);
  w.fake.ownerLook('s'); w.run(3000);
  w.fake.ownerSwap('beta');
  const h = w.layer.handovers.at(-1);
  assert.equal(h.rule, 7); assert.equal(h.order.type, 'watch'); assert.equal(h.order.params.yaw, 180);
});
test('handover: a quick visit gives back the body\'s old order; a long stay does not', M => {
  const w = world(M);
  w.tools.call('order', {body: 'beta', order: 'watch', direction: 'e'});
  w.fake.ownerSwap('beta'); w.run(500); w.fake.ownerSwap('alpha');
  assert.equal(w.layer.handovers.at(-1).body, 'beta'); assert.equal(w.layer.handovers.at(-1).rule, 5);
  assert.equal(w.layer.book.current('beta').type, 'watch'); assert.equal(w.layer.book.current('beta').params.direction, 'e');
  const w2 = world(M);
  w2.tools.call('order', {body: 'beta', order: 'go_to', place: 'a site'});
  w2.fake.ownerSwap('beta'); w2.run(10000); w2.fake.ownerSwap('alpha');
  assert.notEqual(w2.layer.handovers.at(-1).rule, 5);
});
test('handover with nothing available: no order, the body asks', M => {
  const S = M.settings.makeSettings();
  const rec = {body: 'alpha', enteredAt: 0, threats: [], samples: [{t: 0, point: {x: 0, y: 0, z: 0}, velocity: {x: 0, y: 0, z: 0}, yaw: 0, action: 'planting', alive: true}]};
  const d = M.handover.decideHandover(rec, {now: 100, settings: S, bomb: null, available: () => false, lastOrder: null});
  assert.equal(d.order, null); assert.ok(d.ask);
});

// ---------- speaking ----------
function speaker(M, over = {}) {
  const clock = M.fake.createClock(100000);
  const sp = new M.speaking.Speaker({now: clock.now, settings: M.settings.makeSettings(over)});
  sp.setOwner('alpha');
  return {clock, sp};
}
const ev = (kind, body, at, facts) => ({kind, body, at, facts});
test('no line while the owner speaks, and not until a moment after', M => {
  const {clock, sp} = speaker(M);
  sp.ownerSpeaking(true);
  sp.event(ev('arrived', 'beta', clock.now(), {place: 'mid'}));
  assert.equal(sp.next(), null);
  tick(clock, 1000); assert.equal(sp.next(), null);
  sp.ownerSpeaking(false); assert.equal(sp.next(), null);
  tick(clock, 700); const l = sp.next(); assert.ok(l); assert.equal(l.body, 'beta');
});
test('no line while another line plays; one line at a time', M => {
  const {clock, sp} = speaker(M);
  sp.event(ev('arrived', 'beta', clock.now(), {}));
  sp.event(ev('arrived', 'omega', clock.now(), {}));
  const a = sp.next(); assert.ok(a);
  assert.equal(sp.next(), null);           // handed out, not yet finished
  tick(clock, 3500); assert.equal(sp.next(), null);   // past the net gap, still not reported finished
  sp.linePlaying(true); tick(clock, 4000); assert.equal(sp.next(), null);
  sp.linePlaying(false); const b = sp.next(); assert.ok(b); assert.notEqual(a.body, b.body);
});
test('the net gap keeps two bodies from speaking back to back', M => {
  const {clock, sp} = speaker(M);
  sp.event(ev('arrived', 'beta', clock.now(), {}));
  sp.event(ev('arrived', 'omega', clock.now(), {}));
  assert.ok(sp.next()); sp.linePlaying(false);
  tick(clock, 1000); assert.equal(sp.next(), null);
  tick(clock, 2100); assert.ok(sp.next());
});
test('a stale contact call is dropped, not said late', M => {
  const {clock, sp} = speaker(M);
  sp.ownerSpeaking(true);
  sp.event(ev('contact', 'beta', clock.now(), {bearing: 90}));
  tick(clock, 4000); sp.ownerSpeaking(false); tick(clock, 700);
  assert.equal(sp.next(), null);
  assert.ok(sp.dropped.some(d => d.line.kind === 'contact' && d.why === 'stale'));
});
test('priority: down before contact before an order result', M => {
  const {clock, sp} = speaker(M);
  sp.event(ev('order_done', 'beta', clock.now(), {orderId: 'beta-1'}));
  sp.event(ev('contact', 'omega', clock.now(), {bearing: 1}));
  sp.event(ev('down', 'beta', clock.now(), {}));
  assert.equal(sp.next().kind, 'down');
});
test('the owner\'s body never speaks; entering a body drops its queued lines', M => {
  const {clock, sp} = speaker(M);
  assert.equal(sp.event(ev('contact', 'alpha', clock.now(), {bearing: 1})), false);
  sp.event(ev('arrived', 'beta', clock.now(), {}));
  sp.setOwner('beta');
  assert.equal(sp.next(), null);
});
test('a quiet body asks for orders, and not again too soon', M => {
  const {clock, sp} = speaker(M);
  tick(clock, 30000); sp.tick();
  const l = sp.next(); assert.ok(l); assert.equal(l.kind, 'ask_orders'); sp.linePlaying(false);
  let more = 0;
  for (let i = 0; i < 60; i++) { tick(clock, 1000); sp.tick(); const n = sp.next(); if (n) { if (n.body === l.body && n.kind === 'ask_orders') more++; sp.linePlaying(false); } }
  assert.equal(more, 0, 'asked again within 60 s');
  tick(clock, 31000); sp.tick();
  assert.ok(sp.pending().some(x => x.body === l.body && x.kind === 'ask_orders'));
});
test('an order resets a body\'s quiet time', M => {
  const {clock, sp} = speaker(M);
  tick(clock, 29000); sp.noteOrder('beta'); sp.noteOrder('omega'); tick(clock, 2000); sp.tick();
  assert.equal(sp.pending().length, 0);
});
test('an arrival that ends an order is said once, as the result', M => {
  const {clock, sp} = speaker(M);
  sp.event(ev('arrived', 'beta', clock.now(), {place: 'mid'}));
  sp.event(ev('order_done', 'beta', clock.now(), {orderId: 'beta-1'}));
  assert.deepEqual(sp.pending().map(l => l.kind), ['order_result']);
});

// ---------- places, tools, radio ----------
test('places: mark from the owner\'s point; call signs and "all" are not place names', M => {
  const w = world(M);
  w.fake.ownerMoveTo('mid'); w.run(6000);
  const r = w.tools.call('mark_place', {name: 'Window'});
  assert.equal(r.ok, true);
  assert.deepEqual(w.layer.places.get('fake-map', 'window').point, w.fake.state().bodies[0].point);
  assert.equal(w.tools.call('mark_place', {name: 'beta'}).ok, false);
  assert.equal(w.tools.call('mark_place', {name: 'all'}).ok, false);
  assert.ok(w.tools.call('list_places', {}).places.includes('window'));
});
test('tool definitions match the layer: names, bodies and orders', M => {
  const defs = M.tools.definitions;
  assert.deepEqual(defs.map(d => d.name).sort(), ['get_squad_state', 'list_places', 'mark_place', 'order', 'stop']);
  const o = defs.find(d => d.name === 'order').parameters.properties;
  assert.deepEqual(o.order.enum, M.orders.ORDER_TYPES);
  assert.deepEqual(o.body.enum, [...M.orders.BODIES, 'all']);
  for (const d of defs) { assert.equal(d.type, 'client'); assert.equal(d.expects_response, true); }
});
test('handlers return JSON strings', M => {
  const w = world(M);
  const s = w.tools.handlers.get_squad_state({});
  assert.equal(typeof s, 'string'); assert.equal(JSON.parse(s).owner, 'alpha');
});
test('typed radio parses lines into tool calls', M => {
  const p = M.radio.parse;
  assert.deepEqual(p('beta go to a site'), {kind: 'tool', name: 'order', params: {body: 'beta', order: 'go_to', place: 'a site'}});
  assert.deepEqual(p('omega hold'), {kind: 'tool', name: 'order', params: {body: 'omega', order: 'hold'}});
  assert.deepEqual(p('all stop'), {kind: 'tool', name: 'stop', params: {body: 'all'}});
  assert.deepEqual(p('alpha watch main'), {kind: 'tool', name: 'order', params: {body: 'alpha', order: 'watch', place: 'main'}});
  assert.deepEqual(p('beta watch nw'), {kind: 'tool', name: 'order', params: {body: 'beta', order: 'watch', direction: 'nw'}});
  assert.equal(p('delta hold').kind, 'error');
});
test('typed radio: the owner\'s plant example end to end', M => {
  const radio = M.radio.createRadio({print: () => {}});
  for (const l of ['owner go b site', 'wait 8', 'owner plant', 'wait 4.5', 'owner swap beta', 'wait 2']) radio.run(l);
  assert.ok(radio.out.some(s => /does\s+alpha: defend b site \(handover\)/.test(s)));
  assert.ok(radio.out.some(s => /says\s+ALPHA \[report\].*defending_plant/.test(s)));
});
test('the executor check refuses an incomplete executor; the unavailable executor refuses every order', M => {
  assert.equal(M.executor.checkExecutor({state() {}}).ok, false);
  const clock = M.fake.createClock(0);
  const layer = new M.layer.CommandLayer({executor: M.executor.createUnavailableExecutor(), now: clock.now});
  const r = layer.order('beta', 'hold', {});
  assert.equal(r.ok, false); assert.equal(r.results[0].reason, 'game_not_ready');
});
test('no file in the folder holds a drive path, a user folder or a key-like value', () => {
  // The patterns are built from pieces so that this file does not match itself.
  const bs = String.fromCharCode(92);
  const drive = new RegExp('\\b[A-Za-z]' + ':' + '[' + bs + bs + '/][A-Za-z]');
  const users = new RegExp('[' + bs + bs + '/]' + 'Us' + 'ers' + '[' + bs + bs + '/]', 'i');
  const keyLike = new RegExp('\\bsk' + '_[A-Za-z0-9]{16,}');
  for (const f of fs.readdirSync(DIR)) {
    const t = fs.readFileSync(path.join(DIR, f), 'utf8');
    assert.ok(!drive.test(t), f + ' has a drive path');
    assert.ok(!users.test(t), f + ' has a user folder');
    assert.ok(!keyLike.test(t), f + ' has a key-like value');
  }
});

// ---------- the checker's (V2g) additions ----------
test('V2g: a late swap event for another body never makes the layer order the owner\'s body', M => {
  const ex = spyExecutor('alpha');
  const layer = new M.layer.CommandLayer({executor: ex, now: () => 5000});
  ex.emit({kind: 'swapped_in', body: 'beta', at: 4000, facts: {from: 'alpha'}});
  ex.emit({kind: 'swapped_out', body: 'alpha', at: 4000, facts: {to: 'omega'}});
  assert.equal(layer.owner, 'alpha');
  assert.ok(!ex.calls.some(c => c[0] === 'start' && c[1] === 'alpha'), 'start was sent to the owner\'s body');
});
test('V2g: in the stand-in world a late swapped_in after two swaps leaves the owner as the game says', M => {
  const w = world(M); w.run(500);
  w.fake.ownerSwap('beta'); w.run(500); w.fake.ownerSwap('omega'); w.run(500);
  w.fake.emitRaw({kind: 'swapped_in', body: 'beta', at: w.clock.now() - 900, facts: {from: 'alpha'}});
  assert.equal(w.layer.owner, 'omega');
  assert.ok(!w.layer.handovers.some(h => h.body === 'omega'));
});
test('V2g: a swap in and out faster than one sample gives the old order back', M => {
  const w = world(M);
  w.tools.call('order', {body: 'beta', order: 'watch', direction: 'e'});
  w.fake.ownerSwap('beta'); w.fake.ownerSwap('alpha');
  const h = w.layer.handovers.at(-1);
  assert.equal(h.body, 'beta'); assert.equal(h.rule, 5);
  assert.equal(w.layer.book.current('beta').params.direction, 'e');
});
test('V2g: leave a body, come back within a second: the body the owner is back in has no order and is not ordered', M => {
  const w = world(M);
  w.fake.ownerLook('n'); w.run(3000);
  w.fake.ownerSwap('beta'); w.run(300);
  assert.equal(w.layer.book.current('alpha').origin, 'handover');
  w.fake.ownerSwap('alpha'); w.run(300);
  assert.equal(w.layer.owner, 'alpha');
  assert.equal(w.layer.book.current('alpha'), null);
  assert.equal(w.layer.book.lastEnded('alpha').endReason, 'owner_took_control');
});
test('V2g: leaving a body after a long stay does not bring back the follow order it had', M => {
  const w = world(M);
  w.tools.call('order', {body: 'beta', order: 'follow_me'});
  w.fake.ownerSwap('beta'); w.run(5000); w.fake.ownerSwap('alpha');
  const h = w.layer.handovers.at(-1);
  assert.equal(h.body, 'beta'); assert.notEqual(h.order.type, 'follow_me');
});
test('V2g: the owner\'s body goes down, then the owner swaps: no handover task for the dead body', M => {
  const w = world(M); w.run(500);
  w.fake.hit('alpha', 200); w.run(200);
  w.fake.ownerSwap('beta'); w.run(200);
  assert.ok(!w.layer.handovers.some(h => h.body === 'alpha'));
  assert.equal(w.layer.book.current('alpha'), null);
});
test('V2g: a body down then alive again (a new round) speaks again', M => {
  const w = world(M);
  w.fake.hit('beta', 200); w.run(200);
  w.fake.revive('beta'); w.run(200);
  w.fake.contact('beta', 45); w.run(100);
  assert.ok(w.layer.speaker.pending().some(l => l.body === 'beta' && l.kind === 'contact'));
});
test('V2g: quiet asks: standing order gives reason standing_order; an order that ends by itself gives none', M => {
  const {clock, sp} = (() => { const clock = M.fake.createClock(100000);
    const orders = {beta: 'defend', omega: 'go_to'};
    const sp = new M.speaking.Speaker({now: clock.now, settings: M.settings.makeSettings(), orderOf: b => orders[b] || null});
    sp.setOwner('alpha'); return {clock, sp}; })();
  tick(clock, 31000); sp.tick();
  const p = sp.queue.filter(l => l.kind === 'ask_orders');
  assert.equal(p.length, 1); assert.equal(p[0].body, 'beta');
  assert.equal(p[0].facts.reason, 'standing_order'); assert.equal(p[0].facts.order, 'defend');
});
test('V2g: no body asks for orders while the owner speaks, over 40 s in the layer', M => {
  const w = world(M);
  w.layer.speaker.ownerSpeaking(true);
  for (let i = 0; i < 400; i++) { w.run(100); assert.equal(w.layer.speaker.next(), null); }
});
test('V2g: an urgent line does not jump a line still awaited: never two bodies at once', M => {
  const {clock, sp} = speaker(M);
  sp.event(ev('arrived', 'beta', clock.now(), {}));
  assert.ok(sp.next());
  tick(clock, 1500); sp.event(ev('down', 'omega', clock.now(), {}));
  assert.equal(sp.next(), null);
  sp.linePlaying(false); assert.equal(sp.next().kind, 'down');
});
test('V2g: an urgent hit from the same body skips the per-body gap', M => {
  const {clock, sp} = speaker(M);
  sp.event(ev('arrived', 'beta', clock.now(), {}));
  assert.ok(sp.next()); sp.linePlaying(false);
  tick(clock, 1500); sp.event(ev('hit', 'beta', clock.now(), {health: 40}));
  const l = sp.next(); assert.ok(l); assert.equal(l.kind, 'hit');
});
test('V2g: any queued line older than 10 s is dropped; of two contacts only the newest stays', M => {
  const {clock, sp} = speaker(M);
  sp.ownerSpeaking(true);
  sp.event(ev('order_done', 'beta', clock.now(), {orderId: 'beta-1'}));
  sp.event(ev('contact', 'omega', clock.now(), {bearing: 10}));
  sp.event(ev('contact', 'omega', clock.now(), {bearing: 20}));
  assert.equal(sp.pending().filter(l => l.kind === 'contact').length, 1);
  tick(clock, 11000); sp.ownerSpeaking(false); tick(clock, 700);
  assert.equal(sp.next(), null);
  assert.ok(sp.dropped.some(d => d.line.kind === 'order_result' && d.why === 'stale'));
});
test('V2g: a start the executor refuses leaves the body with no order alive', M => {
  const ex = spyExecutor('alpha');
  const book = new M.orders.OrderBook({executor: ex, now: () => 0, ownerBody: () => 'alpha'});
  assert.ok(book.issue('beta', {type: 'hold', params: {}}).ok);
  ex.start = () => ({accepted: false, reason: 'x'});
  const r = book.issue('beta', {type: 'follow_me', params: {}});
  assert.equal(r.reason, 'start_refused'); assert.equal(book.current('beta'), null);
  assert.equal(book.lastEnded('beta').status, 'failed');
});
test('V2g: a call sign used as a place never reaches a body; the game cannot define one', M => {
  const w = world(M);
  assert.equal(w.tools.call('order', {body: 'beta', order: 'go_to', place: 'omega'}).results[0].reason, 'unknown_place');
  assert.equal(w.layer.places.define('fake-map', 'Alpha', {x: 0, y: 0, z: 0}).ok, false);
  assert.equal(w.layer.places.define('fake-map', 'omega door', {x: 0, y: 0, z: 0}).ok, false);
});

// ---------- planted faults ----------
const FAULTS = [
  // The checker's (V2g) own ten
  {name: 'V2g: swap event facts decide the owner', file: 'layer.cjs', from: "case 'swapped_out': case 'swapped_in': this.sync(); break;", to: "case 'swapped_in': if (ev.body !== this.owner) this.changeOwner(ev.body); break;"},
  {name: 'V2g: sub-sample visit not resumed', file: 'handover.cjs', from: "if (!last && quick) return", to: "if (false) return"},
  {name: 'V2g: a down body never speaks again', file: 'speaking.cjs', from: 'if (this.down.delete(body))', to: 'if (false)'},
  {name: 'V2g: quiet ask during a self-ending order', file: 'speaking.cjs', from: 'if (type && !STANDING.has(type)) continue;', to: ''},
  {name: 'V2g: handover runs for a dead body', file: 'layer.cjs', from: 'if (prevBody && prevBody.alive === false) return;', to: ''},
  {name: 'V2g: old lines never stale', file: 'speaking.cjs', from: "this._drop(l => now - l.at > this.S.staleMs, 'stale');", to: ''},
  {name: 'V2g: duplicate contacts kept', file: 'speaking.cjs', from: 'if (KEEP_NEWEST.has(kind)) this._drop', to: 'if (false) this._drop'},
  {name: 'V2g: refused start leaves the order alive', file: 'orders.cjs', from: "this.end(body, record.id, 'failed', started && started.reason || 'start-refused');", to: ''},
  {name: 'V2g: urgent lines wait the per-body gap', file: 'speaking.cjs', from: 'if (!urgent && now - this.lastBodyAt.get(l.body)', to: 'if (now - this.lastBodyAt.get(l.body)'},
  {name: 'V2g: urgent lines jump an awaited line', file: 'speaking.cjs', from: 'if (this.ownerTalking || this.playing || this.awaitingSince !== null) return null;', to: "if (this.ownerTalking || this.playing || (this.awaitingSince !== null && !this.queue.some(l => URGENT.has(l.kind)))) return null;"},
  {name: 'V2g: place names starting with a call sign accepted', file: 'places.cjs', from: "|| RESERVED.has(n.split(' ')[0])", to: ''},
  // The author's (V2f)
  {name: 'order to the owner\'s body accepted (order book)', file: 'orders.cjs', from: "if (body === this.ownerBody()) return refuse('owner_body');", to: ''},
  {name: '"all" includes the owner\'s body', file: 'layer.cjs', from: "if (body === 'all') return BODIES.filter(b => b !== this.owner);", to: "if (body === 'all') return BODIES.slice();"},
  {name: 'two orders alive on one body (old not ended)', file: 'orders.cjs', from: "if (old) this.end(body, old.id, 'replaced', 'new order');", to: ''},
  {name: 'replaced order not released', file: 'orders.cjs', from: "if (status === 'replaced' || status === 'cancelled')", to: "if (status === 'cancelled')"},
  {name: 'not-available ignored', file: 'orders.cjs', from: 'if (!avail || avail.available !== true)', to: 'if (!avail)'},
  {name: 'line queued and said while the owner speaks', file: 'speaking.cjs', from: 'if (this.ownerTalking || this.playing ||', to: 'if (this.playing ||'},
  {name: 'no wait after the owner stops', file: 'speaking.cjs', from: 'if (now - this.ownerStoppedAt < this.S.resumeAfterOwnerMs) return null;', to: ''},
  {name: 'two lines handed out at once', file: 'speaking.cjs', from: '|| this.awaitingSince !== null) return null;', to: ') return null;'},
  {name: 'no net gap', file: 'speaking.cjs', from: 'if (now - this.lastNetAt < (urgent ? this.S.urgentGapMs : this.S.netGapMs)) return false;', to: ''},
  {name: 'ask for orders repeated too soon', file: 'speaking.cjs', from: 'if (now - this.lastIdleAsk.get(b) < this.S.askRepeatMs) continue;', to: ''},
  {name: 'stale contact said late', file: 'speaking.cjs', from: "l.kind === 'contact' && now - l.at > this.S.contactStaleMs", to: 'false'},
  {name: 'owner\'s body speaks', file: 'speaking.cjs', from: "if (!BODIES.includes(body) || body === this.owner)", to: 'if (!BODIES.includes(body))'},
  {name: 'priority ignored', file: 'speaking.cjs', from: 'ready.sort((a, b) => a.priority - b.priority || a.at - b.at);', to: 'ready.sort((a, b) => a.at - b.at || b.priority - a.priority);'},
  {name: 'handover defends without a plant', file: 'handover.cjs', from: "bomb.state === 'planted' && bomb.plantedBy === record.body &&", to: "bomb.state !== 'none' &&"},
  {name: 'handover plants when plant is not available', file: 'handover.cjs', from: "if (av('plant')) return", to: 'if (true) return'},
  {name: 'handover resumes after a long stay', file: 'handover.cjs', from: 'now - record.enteredAt <= S.resumeWithinMs', to: 'true'},
  {name: 'handover ignores threats', file: 'handover.cjs', from: 'if (threat) return', to: 'if (false) return'},
  {name: 'handover: moving threshold wrong', file: 'handover.cjs', from: 'if (sp > S.movingCmPerS', to: 'if (sp >= 0'},
  {name: 'owner entering a body keeps its order running', file: 'layer.cjs', from: "this.book.cancel(next, 'owner_took_control');", to: ''},
  {name: 'event for the wrong body accepted', file: 'events.cjs', from: "if (event.kind !== 'order_done' && event.kind !== 'order_failed') return 'ok';", to: "return 'ok';"},
  {name: 'event for an unknown body accepted', file: 'events.cjs', from: "if (!BODIES.includes(raw.body)) return {ok: false, reason: 'unknown-body'};", to: ''},
  {name: 'extra facts accepted', file: 'events.cjs', from: "if (!test) return {ok: false, reason: 'extra-fact:' + k};", to: 'if (!test) continue;'},
  {name: 'call sign accepted as a place name', file: 'places.cjs', from: "if (RESERVED.has(n) || RESERVED.has(n.split(' ')[0])) return {ok: false, reason: 'place_name_reserved'};", to: ''},
  {name: 'unknown tool parameter accepted', file: 'tools.cjs', from: "if (extra.length) return bad('Unknown parameter: ' + extra.join(', ') + '.');", to: ''},
  {name: 'internal point accepted from a tool', file: 'orders.cjs', from: "if (fromTool && keys.some(k => INTERNAL_ONLY.has(k))) return refuse('bad_params');", to: ''},
  {name: 'down body still takes orders', file: 'layer.cjs', from: "if (!sb || !sb.alive) { results.push({body: b, ...refuse('body_down')}); continue; }", to: ''},
  {name: 'radio parses "all stop" as an order', file: 'radio-typed.cjs', from: "case 'stop': case 'cancel': return {kind: 'tool', name: 'stop', params: {body}};", to: "case 'stop': case 'cancel': return order('hold');"}
];

function runAll(M) {
  let passed = 0; const failed = [];
  for (const t of TESTS) {
    try { t.fn(M); passed++; } catch (e) { failed.push({name: t.name, error: String(e && e.message || e).split('\n')[0]}); }
  }
  return {passed, failed};
}

const main = runAll(load());
for (const f of main.failed) console.log('FAIL  ' + f.name + ': ' + f.error);
let caught = 0;
for (const fault of FAULTS) {
  let r;
  try { r = runAll(load(fault)); } catch (e) { console.log('FAULT ERROR ' + fault.name + ': ' + e.message); continue; }
  if (r.failed.length) caught++; else console.log('MISSED fault: ' + fault.name);
}
load();
console.log(`${main.passed} passed, ${main.failed.length} failed; ${caught} of ${FAULTS.length} faults caught`);
process.exitCode = main.failed.length === 0 && caught === FAULTS.length ? 0 : 1;

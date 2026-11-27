'use strict';
// Offline tests of the squad ownership boundary. No game, network or SDK.
const test = require('node:test'), assert = require('node:assert/strict');
const {SquadCommandRouter, CALLSIGNS} = require('../agent/squad-command-router.cjs');
const {createSquadTools} = require('../agent/squad-tools.cjs');

const SQUAD = [{id: 'body-a', callsign: 'alpha', alive: true}, {id: 'body-b', callsign: 'beta', alive: true}, {id: 'body-o', callsign: 'omega', alive: true}];
function fixture(execute = async () => ({ok: true, status: 'completed'}), release = () => true) {
  const calls = [], releases = [], timers = new Map();
  let tick = 0, serial = 0, commandSerial = 0, revision = 0;
  const executor = {capabilities: ['reload', 'follow', 'move_to_marker', 'fire_burst'],
    execute: (e, l) => { calls.push({e, l}); return execute(e, l); },
    release: e => { releases.push(e); return release(e); }};
  const r = new SquadCommandRouter(executor, {now: () => tick, schedule: fn => { timers.set(++serial, fn); return serial; }, cancelTimer: id => timers.delete(id)});
  r.beginSession('map-1'); r.setConnected(true);
  const update = (humanBodyId = 'body-a', bodies = SQUAD, extra = {}) => r.update({sessionId: 'map-1', revision: ++revision, ready: true, humanBodyId, bodies, ...extra});
  update();
  // The lease an agent would have read; 0 for a body that is not currently listed.
  const lease = body => { const b = r.status().bodies.find(x => x.callsign === body); return b ? b.lease : 0; };
  const request = (body, extra = {}) => ({id: 'cmd-' + (++commandSerial), sessionId: 'map-1', body, lease: lease(body), action: 'reload', ...extra});
  const controller = body => r.status().bodies.find(b => b.callsign === body).controller;
  return {r, calls, releases, timers, update, request, lease, controller, executor, advance: ms => { tick += ms; }, fire: () => { for (const [id, fn] of [...timers]) { timers.delete(id); fn(); } }};
}
const hang = () => { const pending = []; return {execute: () => new Promise(resolve => pending.push(resolve)), pending}; };

test('callsigns carry the colours the project uses', () => {
  assert.deepEqual(CALLSIGNS, {alpha: 'yellow', beta: 'blue', omega: 'red'});
});

test('the human body is never commandable; the other two are, each on its own', async () => {
  const f = fixture();
  assert.deepEqual(['alpha', 'beta', 'omega'].map(f.controller), ['human', 'agent', 'agent']);
  assert.equal((await f.r.command(f.request('alpha'))).reason, 'human-controlled');
  assert.equal((await f.r.command(f.request('beta'))).ok, true);
  assert.equal((await f.r.command(f.request('omega'))).ok, true);
  assert.deepEqual(f.calls.map(c => c.e.bodyId), ['body-b', 'body-o']);
  assert.deepEqual(f.releases.map(x => x.bodyId), ['body-b', 'body-o']);
  assert.equal(f.calls.length, 2);
});

test('two bodies can act at the same time; one body takes one command at a time', async () => {
  const h = hang(), f = fixture(h.execute);
  const beta = f.r.command(f.request('beta')), omega = f.r.command(f.request('omega'));
  await Promise.resolve(); await Promise.resolve();
  assert.equal(h.pending.length, 2);
  assert.equal((await f.r.command(f.request('beta'))).reason, 'busy');
  h.pending.forEach(resolve => resolve({ok: true}));
  assert.equal((await beta).ok, true); assert.equal((await omega).ok, true);
});

test('when the human switches into a body, only that body is taken from the agent', async () => {
  const h = hang(), f = fixture(h.execute);
  const beta = f.r.command(f.request('beta')), omega = f.r.command(f.request('omega'));
  await Promise.resolve(); await Promise.resolve();
  const omegaLease = f.lease('omega'), staleBeta = f.request('beta', {id: 'late'});
  f.update('body-b');                                   // the human is now Beta
  assert.deepEqual(['alpha', 'beta', 'omega'].map(f.controller), ['agent', 'human', 'agent']);
  assert.equal((await beta).ok, false);                  // Beta's action was cancelled
  assert.equal(f.calls[0].l.isCurrent(), false);
  assert.equal(f.releases.at(-1).bodyId, 'body-b');
  assert.equal(f.lease('omega'), omegaLease);            // Omega was not disturbed
  assert.equal(f.calls[1].l.isCurrent(), true);
  h.pending[1]({ok: true}); assert.equal((await omega).ok, true);
  h.pending[0]({ok: true});                              // a late completion changes nothing
  assert.equal((await f.r.command(staleBeta)).reason, 'human-controlled');
  assert.equal(f.controller('alpha'), 'agent');          // the body the human left can now be commanded
});

test('a command issued before a switch cannot reach the body afterwards', async () => {
  const f = fixture();
  const old = f.request('beta');
  f.update('body-b'); f.update('body-a');                // human went into Beta and came back
  assert.equal(f.controller('beta'), 'agent');
  assert.equal((await f.r.command(old)).reason, 'stale-command');
  assert.equal(f.calls.length, 0);
});

test('death and transition (swap in progress, puck redeploy) revoke only the affected body', async () => {
  const h = hang(), f = fixture(h.execute);
  const omega = f.r.command(f.request('omega'));
  await Promise.resolve(); await Promise.resolve();
  f.update('body-a', [SQUAD[0], SQUAD[1], {...SQUAD[2], inTransition: true}]);
  assert.equal((await omega).ok, false);
  assert.equal(f.controller('omega'), 'none'); assert.equal(f.controller('beta'), 'agent');
  assert.equal((await f.r.command(f.request('omega'))).reason, 'body-unavailable');
  f.update('body-a', [SQUAD[0], {...SQUAD[1], alive: false}, SQUAD[2]]);
  assert.equal((await f.r.command(f.request('beta'))).reason, 'body-unavailable');
  assert.equal(f.controller('omega'), 'agent');          // Omega's transition ended; it is commandable again
});

test('disconnect and a new session cancel everything; old leases are dead', async () => {
  const h = hang(), f = fixture(h.execute);
  const before = f.request('beta', {id: 'kept'}), pending = f.r.command(f.request('omega'));
  await Promise.resolve(); await Promise.resolve();
  f.r.setConnected(false);
  assert.equal((await pending).ok, false);
  assert.deepEqual(['beta', 'omega'].map(f.controller), ['none', 'none']);
  f.r.setConnected(true);
  assert.equal((await f.r.command(before)).reason, 'stale-command');
  f.r.beginSession('map-2');
  assert.equal((await f.r.command(f.request('beta'))).reason, 'stale-command');
});

test('a deadline releases that body even when the executor never answers', async () => {
  const h = hang(), f = fixture(h.execute);
  const beta = f.r.command(f.request('beta', {durationMs: 500})), omega = f.r.command(f.request('omega', {durationMs: 4000}));
  await Promise.resolve(); await Promise.resolve();
  f.advance(600); f.timers.get(1)(); f.timers.delete(1);  // Beta's deadline fires
  assert.equal((await beta).reason, 'command-timeout');
  assert.equal(f.releases.at(-1).bodyId, 'body-b');
  assert.equal(f.calls[1].l.isCurrent(), true);          // Omega keeps going
  assert.equal(f.controller('beta'), 'agent');            // and Beta is available again, under a new lease
  h.pending[1]({ok: true}); assert.equal((await omega).ok, true);
});

test('if a release cannot be confirmed, everything stops and stays stopped', async () => {
  const h = hang(); let failing = false;
  const f = fixture(h.execute, () => !failing);
  const omega = f.r.command(f.request('omega'));
  await Promise.resolve(); await Promise.resolve();
  failing = true;
  f.update('body-b');                                    // Beta is revoked; its release fails
  assert.match(String(f.r.status().fault), /release/i);
  assert.equal((await omega).ok, false);
  assert.deepEqual(f.r.status().bodies.map(b => b.controller).filter(c => c === 'agent'), []);
  failing = false; f.update('body-a');
  assert.equal((await f.r.command(f.request('omega'))).reason, 'router-fault');
});

test('bad rosters and stale snapshots never grant control', async () => {
  const f = fixture();
  assert.equal(f.r.update({sessionId: 'map-1', revision: 1, ready: true, humanBodyId: 'body-a', bodies: SQUAD}).reason, 'stale-snapshot');
  assert.equal(f.r.update({sessionId: 'other', revision: 99, ready: true, humanBodyId: 'body-a', bodies: SQUAD}).reason, 'stale-snapshot');
  const bad = [
    [SQUAD[0], SQUAD[1], {...SQUAD[2], id: 'body-b'}],                       // duplicate id
    [SQUAD[0], SQUAD[1], {...SQUAD[2], callsign: 'beta'}],                   // duplicate callsign
    [SQUAD[0], SQUAD[1], {...SQUAD[2], callsign: 'gamma'}],                  // unknown callsign
    [...SQUAD, {id: 'body-x', callsign: 'alpha', alive: true}],              // too many bodies
    [SQUAD[1], SQUAD[2]]                                                     // the human's body is not in the roster
  ];
  for (const bodies of bad) {
    assert.equal(f.update('body-a', bodies).reason, 'invalid-roster');
    assert.deepEqual(f.r.status().bodies, []);
    assert.equal((await f.r.command(f.request('beta', {lease: 0}))).ok, false);
    f.update();                                                             // a good roster restores service
    assert.equal(f.controller('beta'), 'agent');
  }
  assert.equal(f.update(null, SQUAD).reason, 'invalid-roster');              // ready, but nobody is the human
  assert.equal(f.update(null, SQUAD, {ready: false}).ok, true);              // loading: valid, nothing commandable
  assert.deepEqual(['alpha', 'beta', 'omega'].map(f.controller), ['none', 'none', 'none']);
  assert.equal(f.calls.length, 0);
});

test('invalid, unsupported, unimplemented and repeated commands never reach the executor', async () => {
  const f = fixture();
  assert.equal((await f.r.command(f.request('gamma'))).reason, 'unknown-body');
  assert.equal((await f.r.command(f.request('beta', {action: 'teleport'}))).reason, 'unsupported-action');
  assert.equal((await f.r.command(f.request('beta', {action: 'equip', payload: {slot: 'primary'}}))).reason, 'not-implemented');
  assert.equal((await f.r.command(f.request('beta', {action: 'move_to_marker', payload: {}}))).reason, 'invalid-parameters');
  assert.equal((await f.r.command(f.request('beta', {payload: {script: 'x'}}))).reason, 'invalid-parameters');
  assert.equal((await f.r.command(f.request('beta', {durationMs: 60000}))).reason, 'invalid-duration');
  assert.equal((await f.r.command(f.request('beta', {action: 'fire_burst', durationMs: 2000}))).reason, 'invalid-duration');
  assert.equal(f.calls.length, 0);
  const once = f.request('beta');
  assert.equal((await f.r.command(once)).ok, true);
  assert.equal((await f.r.command({...once, lease: f.lease('beta')})).reason, 'duplicate-command');
  assert.equal(f.calls.length, 1);
});

test('stopping one body leaves the other running; stop_all stops both', async () => {
  const h = hang(), f = fixture(h.execute);
  const beta = f.r.command(f.request('beta')), omega = f.r.command(f.request('omega'));
  await Promise.resolve(); await Promise.resolve();
  assert.equal(f.r.stopBody('beta').ok, true);
  assert.equal((await beta).reason, 'stop');
  assert.equal(f.calls[1].l.isCurrent(), true);
  assert.equal(f.controller('beta'), 'agent');
  assert.equal(f.r.stopAll().ok, true);
  assert.equal((await omega).reason, 'stop');
  assert.deepEqual(['beta', 'omega'].map(f.controller), ['agent', 'agent']);
});

test('the original two-body range is the same rules with two callsigns', async () => {
  const f = fixture();
  f.update('body-a', SQUAD.slice(0, 2));
  assert.deepEqual(f.r.status().bodies.map(b => [b.callsign, b.controller]), [['alpha', 'human'], ['beta', 'agent']]);
  assert.equal((await f.r.command(f.request('omega'))).reason, 'body-unavailable');
  assert.equal((await f.r.command(f.request('beta'))).ok, true);
});

test('the tool surface is plain data and reports truthfully', async () => {
  const f = fixture(), tools = createSquadTools(f.r);
  assert.deepEqual(tools.definitions.map(d => d.name), ['get_squad_state', 'command_body', 'stop_body', 'stop_all']);
  assert.deepEqual(tools.definitions[1].parameters.properties.body.enum, ['alpha', 'beta', 'omega']);
  JSON.stringify(tools.definitions);                      // serialisable as-is for any provider
  const state = JSON.parse(tools.handlers.get_squad_state());
  assert.deepEqual(state.bodies.map(b => b.colour), ['yellow', 'blue', 'red']);
  assert.deepEqual(state.capabilities, ['reload', 'follow', 'move_to_marker', 'fire_burst']);
  const beta = state.bodies.find(b => b.callsign === 'beta');
  const result = JSON.parse(await tools.handlers.command_body({id: 'tool-1', sessionId: state.sessionId, body: 'beta', lease: beta.lease, action: 'reload'}));
  assert.equal(result.ok, true);
  assert.equal(JSON.parse(await tools.handlers.command_body({id: 'tool-2', sessionId: state.sessionId, body: 'alpha', lease: 0, action: 'reload'})).reason, 'human-controlled');
  assert.equal(JSON.parse(tools.handlers.stop_body({body: 'nobody'})).reason, 'unknown-body');
  assert.equal(JSON.parse(tools.handlers.stop_all()).ok, true);
});

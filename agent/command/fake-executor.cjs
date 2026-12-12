'use strict';
// A stand-in world for tests and the typed radio. NOT the game: three bodies on a
// flat plane, a few named places, one bomb, straight-line movement at one speed.
// Nothing here is measured from the game except the speed (see settings.cjs).
// The owner's own hands are stood in for by the owner* methods.
const {BODIES, DIRECTIONS} = require('./orders.cjs');
const {makeSettings} = require('./settings.cjs');

const FAKE_MAP = 'fake-map';
const FAKE_PLACES = Object.freeze([
  {name: 'spawn', point: {x: 0, y: 0, z: 0}},
  {name: 'mid', point: {x: 1500, y: 1500, z: 0}},
  {name: 'a site', point: {x: 0, y: 3000, z: 0}},
  {name: 'b site', point: {x: 3000, y: 0, z: 0}},
  {name: 'b main', point: {x: 3000, y: -1500, z: 0}}
]);
const SITES = Object.freeze(['a site', 'b site']);
const SITE_RADIUS_CM = 400;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const yawTo = (from, to) => ((Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI) + 360) % 360;

function createFakeExecutor({clock, settings = makeSettings(), owner = 'alpha', unavailable = []} = {}) {
  if (!clock || typeof clock.now !== 'function') throw new TypeError('A clock is required');
  const listeners = new Set();
  const off = new Set(unavailable);            // entries "type" or "body:type"
  const bodies = new Map(BODIES.map((b, i) => [b, {
    callsign: b, alive: true, point: {x: i * 100, y: 0, z: 0}, velocity: {x: 0, y: 0, z: 0},
    yaw: 0, pitch: 0, item: 'rifle', action: null, health: 100, charges: {primary: 2, secondary: 2, tertiary: 1},
    task: null,      // the order the fake is carrying out for this body
    ownerGoal: null  // where the owner is walking this body
  }]));
  const bomb = {state: 'carried', carrier: owner, site: null, point: null, plantedBy: null, plantedAt: null};
  let ownerBody = owner, plantUntil = null, plantBody = null;
  const log = [];

  const emit = (kind, body, facts = {}) => {
    const ev = {kind, body, at: clock.now(), facts};
    log.push(ev);
    for (const l of Array.from(listeners)) l(ev);
  };
  const placePoint = name => { const p = FAKE_PLACES.find(q => q.name === name); return p ? {...p.point} : null; };
  const siteAt = point => SITES.find(s => dist(placePoint(s), point) <= SITE_RADIUS_CM) || null;
  const setVel = (b, goal, speed) => {
    const d = dist(b.point, goal);
    if (d < 1) { b.velocity = {x: 0, y: 0, z: 0}; return; }
    b.velocity = {x: (goal.x - b.point.x) / d * speed, y: (goal.y - b.point.y) / d * speed, z: 0};
    b.yaw = yawTo(b.point, goal);
  };
  const stop = b => { b.velocity = {x: 0, y: 0, z: 0}; };

  const api = {
    // ----- the executor interface (executor.cjs) -----
    state() {
      return {ready: true, map: FAKE_MAP, owner: ownerBody,
        bodies: Array.from(bodies.values()).map(b => ({callsign: b.callsign, alive: b.alive, point: {...b.point},
          velocity: {...b.velocity}, yaw: b.yaw, pitch: b.pitch, item: b.item, action: b.action, health: b.health})),
        bomb: {...bomb, point: bomb.point ? {...bomb.point} : null}};
    },
    places() { return FAKE_PLACES.map(p => ({name: p.name, point: {...p.point}})); },
    available(body, type) {
      if (!bodies.has(body)) return {available: false, reason: 'no-such-body'};
      if (off.has(type) || off.has(body + ':' + type)) return {available: false, reason: 'not-in-this-build'};
      if (!bodies.get(body).alive) return {available: false, reason: 'down'};
      return {available: true};
    },
    start(body, orderId, order) {
      const b = bodies.get(body);
      if (!b || body === ownerBody) return {accepted: false, reason: 'owner-body'};
      if (!api.available(body, order.type).available) return {accepted: false, reason: 'not-available'};
      b.task = {id: orderId, type: order.type, params: order.params, startedAt: clock.now(), phase: 'start'};
      b.action = null;
      return {accepted: true};
    },
    cancel(body, orderId) {
      const b = bodies.get(body);
      if (b && b.task && b.task.id === orderId) { b.task = null; stop(b); if (b.action === 'planting' && plantBody === body) { plantUntil = null; plantBody = null; } b.action = null; }
      return true;
    },
    onEvent(listener) { listeners.add(listener); return () => listeners.delete(listener); },

    // ----- the owner's hands (stand-ins) -----
    ownerMoveTo(name) { const p = placePoint(name); if (!p) return false; bodies.get(ownerBody).ownerGoal = p; return true; },
    ownerStop() { const b = bodies.get(ownerBody); b.ownerGoal = null; stop(b); },
    ownerLook(direction) { const y = DIRECTIONS[String(direction).toLowerCase()]; if (y === undefined) return false; bodies.get(ownerBody).yaw = y; return true; },
    ownerAim(on = true) { bodies.get(ownerBody).action = on ? 'aiming' : null; },
    ownerStartPlant() { return beginPlant(ownerBody); },
    ownerSwap(to) {
      if (!bodies.has(to) || to === ownerBody || !bodies.get(to).alive) return false;
      const from = ownerBody, fb = bodies.get(from);
      fb.ownerGoal = null; stop(fb);
      if (plantBody === from) { plantUntil = null; plantBody = null; }
      // A plant cut short by the swap: the fake keeps the body "planting" so the
      // handover record shows it; the layer decides what happens next.
      ownerBody = to;
      const tb = bodies.get(to);
      tb.task = null; stop(tb);
      emit('swapped_out', from, {to});
      emit('swapped_in', to, {from});
      if (fb.action === 'planting') { fb.action = null; emit('plant_interrupted', from, {reason: 'swapped'}); }
      return true;
    },
    // ----- the world's events (stand-ins) -----
    contact(body, bearing, distanceCm = 2000) { emit('contact', body, {bearing, distanceCm}); },
    hit(body, damage) {
      const b = bodies.get(body); b.health = Math.max(0, b.health - damage);
      emit('hit', body, {health: b.health, damage});
      if (b.health === 0) { b.alive = false; b.task = null; stop(b); emit('down', body, {}); }
    },
    revive(body) { const b = bodies.get(body); if (b) { b.alive = true; b.health = 100; } },
    emitRaw(ev) { for (const l of Array.from(listeners)) l(ev); },
    setAvailable(type, yes) { if (yes) off.delete(type); else off.add(type); },
    body(name) { const b = bodies.get(name); return b ? {...b, point: {...b.point}, task: b.task && {...b.task}} : null; },
    log,

    // Advance the world by ms (call after moving the shared clock forward).
    step(ms) {
      const s = ms / 1000;
      for (const b of bodies.values()) {
        if (!b.alive) continue;
        if (b.callsign === ownerBody) {
          if (b.ownerGoal) {
            setVel(b, b.ownerGoal, settings.fakeSpeedCmPerS);
            if (dist(b.point, b.ownerGoal) <= settings.fakeSpeedCmPerS * s) { b.point = {...b.ownerGoal}; b.ownerGoal = null; stop(b); }
          }
        } else if (b.task) runTask(b, s);
        b.point = {x: b.point.x + b.velocity.x * s, y: b.point.y + b.velocity.y * s, z: b.point.z};
      }
      if (plantUntil !== null && clock.now() >= plantUntil) finishPlant();
    }
  };

  function beginPlant(body) {
    const b = bodies.get(body);
    if (bomb.state !== 'carried' || bomb.carrier !== body) return {ok: false, reason: 'no-bomb'};
    const site = siteAt(b.point);
    if (!site) return {ok: false, reason: 'not-at-site'};
    stop(b); b.ownerGoal = null; b.action = 'planting';
    plantUntil = clock.now() + settings.fakePlantMs; plantBody = body;
    return {ok: true, site};
  }
  function finishPlant() {
    const body = plantBody, b = bodies.get(body);
    plantUntil = null; plantBody = null;
    b.action = null;
    const site = siteAt(b.point);
    Object.assign(bomb, {state: 'planted', carrier: null, site, point: {...b.point}, plantedBy: body, plantedAt: clock.now()});
    emit('bomb_planted', body, {site, point: {...b.point}});
    if (b.task && b.task.type === 'plant') { const id = b.task.id; b.task = null; emit('order_done', body, {orderId: id}); }
  }
  function done(b) { const id = b.task.id; b.task = null; stop(b); emit('order_done', b.callsign, {orderId: id}); }
  function fail(b, reason) { const id = b.task.id; b.task = null; stop(b); emit('order_failed', b.callsign, {orderId: id, reason}); }
  function goalOf(params) { return params.point ? params.point : null; }

  function runTask(b, s) {
    const t = b.task, p = t.params, speed = settings.fakeSpeedCmPerS;
    const elapsed = clock.now() - t.startedAt;
    switch (t.type) {
      case 'go_to': {
        const g = goalOf(p);
        if (dist(b.point, g) <= settings.fakeArriveCm) { emit('arrived', b.callsign, p.place ? {place: p.place} : {point: {...g}}); done(b); return; }
        setVel(b, g, speed); if (dist(b.point, g) <= speed * s) { b.point = {...g}; stop(b); }
        return;
      }
      case 'hold': stop(b); return;
      case 'follow_me': {
        const o = bodies.get(ownerBody);
        if (dist(b.point, o.point) > 300) setVel(b, o.point, speed); else stop(b);
        return;
      }
      case 'watch': stop(b); b.yaw = p.yaw !== undefined ? p.yaw : p.direction !== undefined ? DIRECTIONS[p.direction] : yawTo(b.point, p.point); return;
      case 'defend': {
        const g = goalOf(p), r = Math.min(p.radiusCm || 300, 300);
        if (dist(b.point, g) > r) { t.moved = true; setVel(b, g, speed); if (dist(b.point, g) <= speed * s) { b.point = {...g}; stop(b); } }
        else { stop(b); if (p.yaw !== undefined) b.yaw = p.yaw; if (t.phase === 'start') { t.phase = 'set'; if (t.moved) emit('arrived', b.callsign, p.place ? {place: p.place} : {point: {...g}}); } }
        return;
      }
      case 'shoot_at': stop(b); if (elapsed >= 500) done(b); return;
      case 'throw_puck': stop(b); if (elapsed >= 300) done(b); return;
      case 'use_ability': {
        stop(b);
        if (t.phase === 'start') {
          if (!(b.charges[p.slot] > 0)) { emit('out_of_charges', b.callsign, {slot: p.slot}); fail(b, 'no-charges'); return; }
          b.charges[p.slot]--; t.phase = 'used';
          if (b.charges[p.slot] === 0) emit('out_of_charges', b.callsign, {slot: p.slot});
        }
        if (elapsed >= 300) done(b);
        return;
      }
      case 'plant': {
        if (t.phase === 'start') {
          const r = beginPlant(b.callsign);
          if (!r.ok) { fail(b, r.reason); return; }
          t.phase = 'planting';
        }
        return; // finishPlant ends it
      }
      default: fail(b, 'unknown-order');
    }
  }

  return api;
}

// A shared clock the tests move by hand.
function createClock(start = 0) { let t = start; return {now: () => t, advance: ms => { t += ms; return t; }}; }

module.exports = {createFakeExecutor, createClock, FAKE_MAP, FAKE_PLACES, SITES};

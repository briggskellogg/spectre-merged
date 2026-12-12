'use strict';
// The orders a body can be given, their checking, and the order book:
// one order at a time per body, a new order replaces the old one, and every
// order ends exactly once (done, failed, replaced, cancelled).
const {CALLSIGNS} = require('../squad-command-router.cjs');
const {isPoint} = require('./places.cjs');

const BODIES = Object.freeze(Object.keys(CALLSIGNS)); // alpha, beta, omega
const DIRECTIONS = Object.freeze({n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315,
  north: 0, east: 90, south: 180, west: 270});
const SLOTS = Object.freeze(['primary', 'secondary', 'tertiary']);
const END = Object.freeze(['done', 'failed', 'replaced', 'cancelled']);

// For each order: which parameters it takes. "place" is a named place, "point"
// is only for orders the layer makes itself (the handover), never from a tool.
const SPECS = Object.freeze({
  go_to:       {one: ['place', 'point'], optional: []},
  hold:        {one: null, optional: []},
  follow_me:   {one: null, optional: []},
  watch:       {one: ['place', 'direction', 'yaw', 'point'], optional: []},
  shoot_at:    {one: ['target', 'place'], optional: []},
  throw_puck:  {one: ['place'], optional: []},
  use_ability: {one: null, required: ['slot'], optional: ['place']},
  plant:       {one: null, optional: []},
  defend:      {one: ['place', 'point'], optional: ['radiusCm', 'yaw']}
});
const ORDER_TYPES = Object.freeze(Object.keys(SPECS));
const INTERNAL_ONLY = new Set(['point', 'yaw', 'radiusCm']);

// Short reasons a voice can say. The wording of the bodies' own lines is the
// voice side's; these are tool results, read out by the agent as it likes.
const SAY = Object.freeze({
  unknown_body: 'There is no body by that call sign.',
  owner_body: 'That is the body you are in. Orders go to the other two.',
  unknown_order: 'That order does not exist.',
  bad_params: 'That order is missing something or has something extra.',
  unknown_place: 'I do not know that place. Mark it first.',
  bad_direction: 'I do not know that direction.',
  bad_slot: 'The ability slot must be primary, secondary or tertiary.',
  not_available: 'That order is not available in the game yet.',
  body_down: 'That body is down.',
  game_not_ready: 'The game is not ready.',
  start_refused: 'The game refused the order.'
});

function refuse(reason, extra = {}) { return {ok: false, reason, say: SAY[reason] || reason, ...extra}; }

// Check an order's shape. `fromTool` true refuses the layer's internal parameters.
function checkOrder(order, {fromTool = true} = {}) {
  if (!order || typeof order !== 'object' || Array.isArray(order)) return refuse('bad_params');
  const spec = SPECS[order.type];
  if (!spec) return refuse('unknown_order');
  const params = order.params === undefined ? {} : order.params;
  if (!params || typeof params !== 'object' || Array.isArray(params)) return refuse('bad_params');
  const keys = Object.keys(params);
  const allowed = new Set([...(spec.one || []), ...(spec.required || []), ...(spec.optional || [])]);
  // A place the layer has resolved carries its point beside its name.
  const resolvedPlace = !fromTool && params.place !== undefined && params.point !== undefined;
  if (resolvedPlace && allowed.has('place')) allowed.add('point');
  if (keys.some(k => !allowed.has(k))) return refuse('bad_params');
  if (fromTool && keys.some(k => INTERNAL_ONLY.has(k))) return refuse('bad_params');
  if (spec.one) {
    const given = spec.one.filter(k => params[k] !== undefined && !(resolvedPlace && k === 'point'));
    if (given.length !== 1) return refuse('bad_params');
  }
  for (const k of spec.required || []) if (params[k] === undefined) return refuse('bad_params');
  if (params.place !== undefined && (typeof params.place !== 'string' || !params.place.trim())) return refuse('unknown_place');
  if (params.point !== undefined && !isPoint(params.point)) return refuse('bad_params');
  if (params.direction !== undefined && !Object.hasOwn(DIRECTIONS, String(params.direction).toLowerCase())) return refuse('bad_direction');
  if (params.yaw !== undefined && (typeof params.yaw !== 'number' || !Number.isFinite(params.yaw))) return refuse('bad_params');
  if (params.radiusCm !== undefined && (typeof params.radiusCm !== 'number' || params.radiusCm <= 0)) return refuse('bad_params');
  if (params.target !== undefined && (typeof params.target !== 'string' || !/^[A-Za-z0-9_. -]{1,40}$/.test(params.target))) return refuse('bad_params');
  if (params.slot !== undefined && !SLOTS.includes(params.slot)) return refuse('bad_slot');
  return {ok: true};
}

class OrderBook {
  // executor: see executor.cjs. ownerBody(): the call sign the owner is in now.
  // onEnd(body, order): called once when an order ends.
  constructor({executor, now, ownerBody, onEnd = () => {}}) {
    this.executor = executor; this.now = now; this.ownerBody = ownerBody; this.onEnd = onEnd;
    this.alive = new Map(BODIES.map(b => [b, null]));
    this.last = new Map(BODIES.map(b => [b, null]));  // the last order that ended, per body
    this.seq = 0;
  }

  current(body) { const o = this.alive.get(body); return o ? {...o, params: {...o.params}} : null; }
  lastEnded(body) { const o = this.last.get(body); return o ? {...o, params: {...o.params}} : null; }
  owns(body, orderId) { const o = this.alive.get(body); return !!o && o.id === orderId; }
  bodyOf(orderId) { for (const [b, o] of this.alive) if (o && o.id === orderId) return b; return null; }

  // Issue an already resolved order. Returns {ok, order} or a refusal.
  issue(body, order, {origin = 'tool'} = {}) {
    if (!BODIES.includes(body)) return refuse('unknown_body');
    if (body === this.ownerBody()) return refuse('owner_body');
    const check = checkOrder(order, {fromTool: false});
    if (!check.ok) return check;
    const avail = this.executor.available(body, order.type, order.params || {});
    if (!avail || avail.available !== true) return refuse('not_available', {detail: avail && avail.reason || 'not-available'});
    // The old order ends before the new one starts: never two alive on one body.
    const old = this.alive.get(body);
    if (old) this.end(body, old.id, 'replaced', 'new order');
    const record = {id: `${body}-${++this.seq}`, body, type: order.type, params: {...(order.params || {})},
      origin, startedAt: this.now(), status: 'running'};
    this.alive.set(body, record);
    let started;
    try { started = this.executor.start(body, record.id, {type: record.type, params: {...record.params}}); }
    catch (e) { started = {accepted: false, reason: 'executor-error'}; }
    if (!started || started.accepted !== true) {
      this.end(body, record.id, 'failed', started && started.reason || 'start-refused');
      return refuse('start_refused', {detail: started && started.reason || 'start-refused'});
    }
    return {ok: true, order: this.current(body) || {...record}};
  }

  // End the body's order with the given status. Late or foreign ids are ignored.
  end(body, orderId, status, reason) {
    if (!END.includes(status)) throw new TypeError('Bad end status');
    const o = this.alive.get(body);
    if (!o || o.id !== orderId) return false;
    this.alive.set(body, null);
    o.status = status; o.endReason = reason || status; o.endedAt = this.now();
    if (status === 'replaced' || status === 'cancelled') {
      try { if (this.executor.cancel(body, o.id, status) !== true) o.releaseUnconfirmed = true; }
      catch (e) { o.releaseUnconfirmed = true; }
    }
    this.last.set(body, o);
    this.onEnd(body, {...o, params: {...o.params}});
    return true;
  }

  cancel(body, reason = 'cancelled') {
    const o = this.alive.get(body);
    return o ? this.end(body, o.id, 'cancelled', reason) : false;
  }

  aliveCount(body) { return this.alive.get(body) ? 1 : 0; }
}

module.exports = {OrderBook, checkOrder, refuse, SAY, SPECS, ORDER_TYPES, BODIES, DIRECTIONS, SLOTS, END};

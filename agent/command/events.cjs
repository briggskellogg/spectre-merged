'use strict';
// The events the game side reports per body, with the time and the facts each carries.
// An event is {kind, body, at, facts}. `at` is the game side's time in ms on the
// same clock the layer was given. Every event is checked before the layer uses it.
const {BODIES} = require('./orders.cjs');
const {isPoint} = require('./places.cjs');

const num = v => typeof v === 'number' && Number.isFinite(v);
const str = v => typeof v === 'string' && v.length > 0 && v.length <= 64;

// kind -> {required facts: test, optional facts: test}
const KINDS = Object.freeze({
  arrived:           {req: {}, opt: {place: str, point: isPoint}},
  contact:           {req: {bearing: num}, opt: {distanceCm: num, enemy: str, place: str}},
  hit:               {req: {health: num}, opt: {damage: num, bearing: num}},
  down:              {req: {}, opt: {by: str}},
  bomb_planted:      {req: {site: str}, opt: {point: isPoint}},
  bomb_defused:      {req: {site: str}, opt: {}},
  plant_interrupted: {req: {}, opt: {site: str, reason: str}},
  out_of_charges:    {req: {slot: str}, opt: {}},
  swapped_in:        {req: {}, opt: {from: str}},
  swapped_out:       {req: {}, opt: {to: str}},
  order_done:        {req: {orderId: str}, opt: {}},
  order_failed:      {req: {orderId: str, reason: str}, opt: {}}
});
const EVENT_KINDS = Object.freeze(Object.keys(KINDS));

function checkEvent(raw) {
  if (!raw || typeof raw !== 'object') return {ok: false, reason: 'not-an-event'};
  const spec = KINDS[raw.kind];
  if (!spec) return {ok: false, reason: 'unknown-kind'};
  if (!BODIES.includes(raw.body)) return {ok: false, reason: 'unknown-body'};
  if (!num(raw.at)) return {ok: false, reason: 'no-time'};
  const facts = raw.facts === undefined ? {} : raw.facts;
  if (!facts || typeof facts !== 'object' || Array.isArray(facts)) return {ok: false, reason: 'bad-facts'};
  for (const [k, test] of Object.entries(spec.req)) if (!test(facts[k])) return {ok: false, reason: 'missing-fact:' + k};
  for (const [k, v] of Object.entries(facts)) {
    const test = spec.req[k] || spec.opt[k];
    if (!test) return {ok: false, reason: 'extra-fact:' + k};
    if (!test(v)) return {ok: false, reason: 'bad-fact:' + k};
  }
  const copy = {};
  for (const [k, v] of Object.entries(facts)) copy[k] = isPoint(v) ? {x: v.x, y: v.y, z: v.z} : v;
  return {ok: true, event: Object.freeze({kind: raw.kind, body: raw.body, at: raw.at, facts: Object.freeze(copy)})};
}

// An order event must name the body whose order it is. `book` is the OrderBook.
// Returns 'ok', 'stale' (the order already ended: ignore) or 'wrong-body'.
function checkOrderEvent(event, book) {
  if (event.kind !== 'order_done' && event.kind !== 'order_failed') return 'ok';
  const id = event.facts.orderId;
  if (book.owns(event.body, id)) return 'ok';
  const owner = book.bodyOf(id);
  if (owner && owner !== event.body) return 'wrong-body';
  // An id of the form "<body>-<n>" that names another body is wrong even after it ended.
  const prefix = id.split('-')[0];
  if (BODIES.includes(prefix) && prefix !== event.body) return 'wrong-body';
  return 'stale';
}

module.exports = {checkEvent, checkOrderEvent, EVENT_KINDS, KINDS};

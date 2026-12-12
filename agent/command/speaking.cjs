'use strict';
// When a body speaks. The layer decides WHEN and WHAT KIND; the voice side
// decides the words. Out comes one line at a time: {body, kind, facts, at}.
//
// The front end must tell the layer:
//   ownerSpeaking(true/false)  - the owner's microphone has speech (or stopped)
//   linePlaying(true/false)    - any line (a body's or the agent's reply) is playing (or ended)
// and ask next() for the line to say now. next() hands out at most one line
// until linePlaying(false) is reported (or lineTimeoutMs passes).
const {BODIES} = require('./orders.cjs');

// Lower number = more urgent. Urgent kinds skip the per-body gap and use a shorter net gap.
const PRIORITY = Object.freeze({down: 0, hit: 1, contact: 2, objective: 3, order_result: 4, out_of_charges: 4,
  ask_orders: 5, arrived: 6, report: 6});
const URGENT = new Set(['down', 'hit']);
// Orders that do not end by themselves (orders.cjs, README table).
const STANDING = new Set(['hold', 'watch', 'defend', 'follow_me']);
const FROM_EVENT = Object.freeze({down: 'down', hit: 'hit', contact: 'contact', bomb_planted: 'objective',
  bomb_defused: 'objective', plant_interrupted: 'objective', order_done: 'order_result', order_failed: 'order_result',
  out_of_charges: 'out_of_charges', arrived: 'arrived'});
// Kinds of which only the newest per body is kept in the queue.
const KEEP_NEWEST = new Set(['contact', 'hit', 'ask_orders', 'report', 'arrived']);

class Speaker {
  // orderOf(body) -> the type of the body's running order, or null (from the layer).
  constructor({now, settings, orderOf = () => null}) {
    this.now = now; this.S = settings; this.orderOf = orderOf;
    this.queue = [];
    this.owner = null;
    this.ownerTalking = false; this.ownerStoppedAt = -Infinity;
    this.playing = false; this.awaitingSince = null;
    this.lastNetAt = -Infinity;
    this.lastBodyAt = new Map(BODIES.map(b => [b, -Infinity]));
    this.lastActivity = new Map(BODIES.map(b => [b, now()]));
    this.lastIdleAsk = new Map(BODIES.map(b => [b, -Infinity]));
    this.down = new Set();
    this.dropped = [];   // {line, why}: for tests and the typed radio
  }

  setOwner(body) {
    this.owner = body;
    this._drop(l => l.body === body, 'owner-entered-body');
    if (body) this.lastActivity.set(body, this.now());
  }
  ownerSpeaking(on) { if (this.ownerTalking && !on) this.ownerStoppedAt = this.now(); this.ownerTalking = !!on; }
  linePlaying(on) { this.playing = !!on; if (!on) this.awaitingSince = null; }
  activity(body) { if (this.lastActivity.has(body)) this.lastActivity.set(body, this.now()); }
  // The game shows the body alive again (a new round): it may speak again.
  alive(body) { if (this.down.delete(body)) this.activity(body); }

  _drop(pred, why) {
    const keep = [];
    for (const l of this.queue) { if (pred(l)) this.dropped.push({line: l, why}); else keep.push(l); }
    this.queue = keep;
  }

  _push(body, kind, facts, at) {
    if (!BODIES.includes(body) || body === this.owner) { this.dropped.push({line: {body, kind, facts, at}, why: 'owner-body'}); return false; }
    if (this.down.has(body) && kind !== 'down') { this.dropped.push({line: {body, kind, facts, at}, why: 'body-down'}); return false; }
    if (KEEP_NEWEST.has(kind)) this._drop(l => l.body === body && l.kind === kind, 'replaced-by-newer');
    this.queue.push({body, kind, facts: {...facts}, at, priority: PRIORITY[kind]});
    if (this.queue.length > this.S.queueMax) {
      const worst = this.queue.reduce((w, l) => (l.priority > w.priority || (l.priority === w.priority && l.at < w.at)) ? l : w);
      this._drop(l => l === worst, 'queue-full');
    }
    return true;
  }

  // An event (already checked by events.cjs).
  event(ev) {
    this.activity(ev.body);
    if (ev.kind === 'down') { this.down.add(ev.body); this._drop(l => l.body === ev.body, 'body-down'); }
    const kind = FROM_EVENT[ev.kind];
    if (!kind) return false;
    const facts = {event: ev.kind, ...ev.facts};
    // An arrival that ends the order is said once, as the order's result.
    if (ev.kind === 'order_done') {
      const arr = this.queue.find(l => l.body === ev.body && l.kind === 'arrived');
      if (arr) { if (arr.facts.place) facts.place = arr.facts.place; this._drop(l => l === arr, 'merged-into-result'); }
    }
    return this._push(ev.body, kind, facts, ev.at);
  }
  // An order given to a body counts as activity (resets its quiet time).
  noteOrder(body) { this.activity(body); }
  // An ask for orders with a reason (from the handover): not limited by askRepeatMs.
  ask(body, reason) { this.activity(body); this.lastIdleAsk.set(body, this.now()); return this._push(body, 'ask_orders', {reason}, this.now()); }
  // A plain report (from the handover): what the body is now doing.
  report(body, what, facts = {}) { return this._push(body, 'report', {what, ...facts}, this.now()); }

  // Quiet asks: a body with no event and no new order for askAfterQuietMs asks, at most once per
  // askRepeatMs. With no order: reason 'idle'. On a standing order (hold, watch, defend,
  // follow_me): reason 'standing_order' with the order's type. A body on an order that ends
  // by itself (go_to, plant, ...) does not ask: that order's result will speak.
  tick() {
    const now = this.now();
    for (const b of BODIES) {
      if (b === this.owner || this.down.has(b)) continue;
      if (now - this.lastActivity.get(b) < this.S.askAfterQuietMs) continue;
      if (now - this.lastIdleAsk.get(b) < this.S.askRepeatMs) continue;
      if (this.queue.some(l => l.body === b && l.kind === 'ask_orders')) continue;
      const type = this.orderOf(b);
      if (type && !STANDING.has(type)) continue;
      this.lastIdleAsk.set(b, now);
      this._push(b, 'ask_orders', type ? {reason: 'standing_order', order: type} : {reason: 'idle'}, now);
    }
  }

  // The line to say now, or null.
  next() {
    const now = this.now();
    if (this.awaitingSince !== null && now - this.awaitingSince >= this.S.lineTimeoutMs) this.awaitingSince = null;
    // Stale lines go whether or not anything can be said now.
    this._drop(l => l.kind === 'contact' && now - l.at > this.S.contactStaleMs, 'stale');
    this._drop(l => now - l.at > this.S.staleMs, 'stale');
    if (this.ownerTalking || this.playing || this.awaitingSince !== null) return null;
    if (now - this.ownerStoppedAt < this.S.resumeAfterOwnerMs) return null;
    const ready = this.queue.filter(l => {
      const urgent = URGENT.has(l.kind);
      if (now - this.lastNetAt < (urgent ? this.S.urgentGapMs : this.S.netGapMs)) return false;
      if (!urgent && now - this.lastBodyAt.get(l.body) < this.S.perBodyGapMs) return false;
      return true;
    });
    if (!ready.length) return null;
    ready.sort((a, b) => a.priority - b.priority || a.at - b.at);
    const line = ready[0];
    this.queue = this.queue.filter(l => l !== line);
    this.lastNetAt = now; this.lastBodyAt.set(line.body, now); this.awaitingSince = now;
    return {body: line.body, kind: line.kind, facts: {...line.facts}, at: line.at};
  }

  pending() { return this.queue.map(l => ({body: l.body, kind: l.kind, at: l.at})); }
}

module.exports = {Speaker, PRIORITY, FROM_EVENT};

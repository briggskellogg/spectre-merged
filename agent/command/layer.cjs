'use strict';
// The command layer: ties the orders, events, handover, speaking and places
// to one executor. tools.cjs exposes it to a voice agent; radio-typed.cjs to typed lines.
const {OrderBook, checkOrder, refuse, BODIES, SAY} = require('./orders.cjs');
const {checkEvent, checkOrderEvent} = require('./events.cjs');
const {HandoverRecorder, decideHandover} = require('./handover.cjs');
const {Speaker} = require('./speaking.cjs');
const {Places} = require('./places.cjs');
const {checkExecutor, availabilityTable} = require('./executor.cjs');
const {makeSettings} = require('./settings.cjs');
const {CALLSIGNS} = require('../squad-command-router.cjs');

// Which parameter of which order names a place that must become a point.
const PLACE_TO_POINT = new Set(['go_to', 'watch', 'shoot_at', 'throw_puck', 'use_ability', 'defend']);

class CommandLayer {
  constructor({executor, now, settings = makeSettings(), places = new Places()}) {
    const c = checkExecutor(executor);
    if (!c.ok) throw new TypeError('Executor incomplete: ' + c.reason);
    if (typeof now !== 'function') throw new TypeError('A clock (now) is required');
    this.ex = executor; this.now = now; this.S = settings; this.places = places;
    this.owner = null; this.map = null;
    this.rejected = [];       // events refused: {event, why}
    this.ignored = [];        // late order events for orders already ended
    this.handovers = [];      // every handover decision, for tests and the radio
    this.ended = [];          // every order that ended
    this.taken = new Map();   // body -> the order it had when the owner entered it
    this.book = new OrderBook({executor, now, ownerBody: () => this.owner, onEnd: (b, o) => this.ended.push(o)});
    this.speaker = new Speaker({now, settings, orderOf: b => { const o = this.book.current(b); return o ? o.type : null; }});
    this.recorder = new HandoverRecorder(settings);
    this.unsubscribe = executor.onEvent(ev => this.onEvent(ev));
    this.sync();
  }

  // Read the game's state; pick up the map's places and the owner's body.
  sync() {
    const st = this.ex.state();
    if (!st || !st.ready) return st;
    if (st.map !== this.map) {
      this.map = st.map;
      for (const p of this.ex.places() || []) this.places.define(st.map, p.name, p.point, 'game');
    }
    if (st.owner && st.owner !== this.owner) this.changeOwner(st.owner, st);
    // A body the game shows alive again (a new round) may speak again.
    for (const b of st.bodies || []) if (b && b.alive === true) this.speaker.alive(b.callsign);
    return st;
  }

  // Call often (every settings.sampleMs): samples the owner's body, runs idle asks.
  tick() {
    const st = this.sync();
    if (st && st.ready) this.recorder.sample(this.now(), st);
    this.speaker.tick();
  }

  changeOwner(next, st = this.ex.state()) {
    const prev = this.owner, now = this.now();
    if (next === prev || !BODIES.includes(next)) return;
    const record = this.recorder.snapshot(now);
    // The body the owner enters gives up its order (kept for a quick return).
    const cur = this.book.current(next);
    if (cur) { this.taken.set(next, {order: cur, at: now}); this.book.cancel(next, 'owner_took_control'); }
    else this.taken.delete(next);
    this.owner = next;
    this.speaker.setOwner(next);
    this.recorder.enter(next, now);
    if (!prev || record.body !== prev) return;
    const prevBody = st && st.bodies ? st.bodies.find(b => b.callsign === prev) : null;
    if (prevBody && prevBody.alive === false) return;
    const t = this.taken.get(prev);
    this.taken.delete(prev);
    const decision = decideHandover(record, {now, settings: this.S, bomb: st && st.bomb,
      available: type => { const a = this.ex.available(prev, type, {}); return !!(a && a.available === true); },
      lastOrder: t && t.at === record.enteredAt ? t.order : null});
    let issued = null;
    if (decision.order) issued = this.book.issue(prev, decision.order, {origin: 'handover'});
    if (issued && !issued.ok) decision.ask = decision.ask || 'handover_refused';
    if (decision.ask) this.speaker.ask(prev, decision.ask);
    else if (decision.report) this.speaker.report(prev, decision.report, decision.order && decision.order.params.place ? {place: decision.order.params.place} : {});
    this.speaker.noteOrder(prev);
    this.handovers.push({at: now, body: prev, to: next, ...decision, issued: issued ? issued.ok : null});
  }

  onEvent(raw) {
    const c = checkEvent(raw);
    if (!c.ok) { this.rejected.push({event: raw, why: c.reason}); return false; }
    const ev = c.event;
    const oc = checkOrderEvent(ev, this.book);
    if (oc === 'wrong-body') { this.rejected.push({event: raw, why: 'wrong-body'}); return false; }
    if (oc === 'stale') { this.ignored.push(ev); return false; }
    switch (ev.kind) {
      // A swap event only makes the layer read the game's state: the state's owner
      // decides. A late or repeated swap event can never make the layer take the
      // owner's real body for a body it may order (checker V2g).
      case 'swapped_out': case 'swapped_in': this.sync(); break;
      case 'order_done': this.book.end(ev.body, ev.facts.orderId, 'done'); break;
      case 'order_failed': this.book.end(ev.body, ev.facts.orderId, 'failed', ev.facts.reason); break;
      case 'down': this.book.cancel(ev.body, 'down'); break;
      default: break;
    }
    if (ev.body === this.owner) this.recorder.noteEvent(ev);
    // A plant cut short by a swap is spoken for by the handover, not twice.
    if (ev.kind === 'plant_interrupted' && ev.facts.reason === 'swapped') { this.speaker.activity(ev.body); return true; }
    if (ev.kind !== 'swapped_in' && ev.kind !== 'swapped_out') this.speaker.event(ev);
    return true;
  }

  targets(body) {
    if (body === 'all') return BODIES.filter(b => b !== this.owner);
    return [body];
  }

  // Resolve a tool's order into the executor's terms; place names become points.
  resolve(type, params) {
    const out = {...params};
    if (params.place !== undefined && PLACE_TO_POINT.has(type)) {
      const p = this.places.get(this.map, params.place);
      if (!p) return refuse('unknown_place', {place: params.place});
      out.place = p.name; out.point = p.point;
    }
    return {ok: true, params: out};
  }

  order(body, type, params = {}) {
    const st = this.sync();
    if (!st || !st.ready) return {ok: false, results: [refuse('game_not_ready')]};
    if (body !== 'all' && !BODIES.includes(body)) return {ok: false, results: [refuse('unknown_body', {body})]};
    const chk = checkOrder({type, params}, {fromTool: true});
    if (!chk.ok) return {ok: false, results: [{body, ...chk}]};
    const results = [];
    for (const b of this.targets(body)) {
      if (b === this.owner) { results.push({body: b, ...refuse('owner_body')}); continue; }
      const sb = st.bodies.find(x => x.callsign === b);
      if (!sb || !sb.alive) { results.push({body: b, ...refuse('body_down')}); continue; }
      const r = this.resolve(type, params);
      if (!r.ok) { results.push({body: b, ...r}); continue; }
      const res = this.book.issue(b, {type, params: r.params}, {origin: 'tool'});
      if (res.ok) this.speaker.noteOrder(b);
      results.push(res.ok ? {body: b, ok: true, order: summary(res.order)} : {body: b, ...res});
    }
    return {ok: results.length > 0 && results.every(r => r.ok), results};
  }

  stop(body) {
    if (body !== 'all' && !BODIES.includes(body)) return {ok: false, results: [refuse('unknown_body', {body})]};
    const results = [];
    for (const b of this.targets(body)) {
      if (b === this.owner) { results.push({body: b, ...refuse('owner_body')}); continue; }
      const had = this.book.current(b);
      this.book.cancel(b, 'stopped');
      this.taken.delete(b);
      this.speaker.noteOrder(b);
      results.push({body: b, ok: true, stopped: had ? had.type : null});
    }
    return {ok: results.every(r => r.ok), results};
  }

  markPlace(name) {
    const st = this.sync();
    if (!st || !st.ready || !this.owner) return refuse('game_not_ready');
    const ob = st.bodies.find(b => b.callsign === this.owner);
    const r = this.places.mark(this.map, name, ob.point);
    return r.ok ? {ok: true, name: r.name, by: this.owner} : {ok: false, reason: r.reason, say: r.reason === 'place_name_reserved' ? 'That name is a call sign or a reserved word.' : 'That name cannot be used.'};
  }

  listPlaces() { return {ok: true, map: this.map, places: this.places.list(this.map).map(p => p.name)}; }

  squadState() {
    const st = this.sync();
    if (!st || !st.ready) return {ok: true, ready: false, say: SAY.game_not_ready, bodies: []};
    const avail = availabilityTable(this.ex, BODIES);
    return {ok: true, ready: true, map: st.map, owner: this.owner,
      bodies: st.bodies.map(b => {
        const o = this.book.current(b.callsign);
        const near = this.places.nearest(st.map, b.point, 600);
        return {callsign: b.callsign, colour: CALLSIGNS[b.callsign], controlledBy: b.callsign === this.owner ? 'owner' : 'orders',
          alive: b.alive, health: b.health, near: near ? near.name : null, order: o ? summary(o) : null,
          canDo: Object.keys(avail[b.callsign]).filter(t => avail[b.callsign][t])};
      }),
      bomb: {state: st.bomb.state, site: st.bomb.site, carrier: st.bomb.carrier}};
  }

  close() { this.unsubscribe(); }
}

function summary(o) {
  const s = {id: o.id, type: o.type, origin: o.origin, status: o.status};
  if (o.params.place) s.place = o.params.place;
  if (o.params.direction) s.direction = o.params.direction;
  if (o.params.target) s.target = o.params.target;
  if (o.params.slot) s.slot = o.params.slot;
  return s;
}

module.exports = {CommandLayer};

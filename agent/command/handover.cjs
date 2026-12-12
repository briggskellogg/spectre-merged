'use strict';
// The handover: a record of the owner's last seconds in the body they are in,
// and the rule that gives that body its next task when the owner leaves it.
// The rule is a fixed ordered list; the first line that matches wins (README).

const speedOf = v => v ? Math.hypot(v.x, v.y, v.z || 0) : 0;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));

class HandoverRecorder {
  constructor(settings) { this.settings = settings; this.body = null; this.samples = []; this.threats = []; this.enteredAt = null; }

  // Start a new record when the owner enters a body.
  enter(body, now) { this.body = body; this.samples = []; this.threats = []; this.enteredAt = now; }

  // One look at the owner's body (from executor.state()).
  sample(now, state) {
    if (!state || !state.ready || !state.owner) return;
    if (state.owner !== this.body) this.enter(state.owner, now);
    const b = state.bodies.find(x => x.callsign === state.owner);
    if (!b) return;
    const last = this.samples[this.samples.length - 1];
    if (last && now - last.t < this.settings.sampleMs) return;
    this.samples.push({t: now, point: {...b.point}, velocity: {...b.velocity}, yaw: b.yaw, pitch: b.pitch,
      item: b.item, action: b.action, health: b.health, alive: b.alive});
    this.trim(now);
  }

  // A hit or contact on the owner's body (events.cjs event).
  noteEvent(ev) {
    if (ev.body !== this.body) return;
    if ((ev.kind === 'contact' || ev.kind === 'hit') && typeof ev.facts.bearing === 'number') this.threats.push({t: ev.at, bearing: ev.facts.bearing, kind: ev.kind});
    else if (ev.kind === 'hit') this.threats.push({t: ev.at, bearing: null, kind: 'hit'});
  }

  trim(now) {
    const from = now - this.settings.recordMs;
    this.samples = this.samples.filter(s => s.t >= from);
    this.threats = this.threats.filter(s => s.t >= from);
  }

  snapshot(now) { this.trim(now); return {body: this.body, enteredAt: this.enteredAt, samples: this.samples.map(s => ({...s})), threats: this.threats.map(t => ({...t}))}; }
}

// The rule. record: HandoverRecorder.snapshot(); ctx: {now, bomb, available(type) -> boolean,
// lastOrder: the order the body had when the owner took it (or null), settings}.
// Returns {rule, why, order: {type, params}|null, ask: string|null, report: string|null}.
function decideHandover(record, ctx) {
  const S = ctx.settings, now = ctx.now, av = ctx.available;
  const last = record.samples[record.samples.length - 1] || null;
  const fallback = (rule, why, ask, report) => av('hold')
    ? {rule, why, order: {type: 'hold', params: {}}, ask, report}
    : {rule, why, order: null, ask: ask || 'nothing_available', report};
  const watchOr = (rule, why, yaw, report) => av('watch') && typeof yaw === 'number'
    ? {rule, why, order: {type: 'watch', params: {yaw}}, ask: null, report}
    : fallback(rule, why, null, report);

  const quick = ctx.lastOrder && record.enteredAt !== null && now - record.enteredAt <= S.resumeWithinMs && av(ctx.lastOrder.type);
  // A visit shorter than one sample leaves no record: nothing is known but the old order (checker V2g).
  if (!last && quick) return {rule: 5, why: 'the owner was in the body only briefly (no sample)', order: {type: ctx.lastOrder.type, params: {...ctx.lastOrder.params}}, ask: null, report: 'resuming'};
  if (!last || last.alive === false) return fallback(0, 'no record of the body, or it is down', null, 'holding');

  // 1. Own plant nearby: defend it.
  const bomb = ctx.bomb;
  if (bomb && bomb.state === 'planted' && bomb.plantedBy === record.body && bomb.point && dist(last.point, bomb.point) <= S.defendNearCm) {
    if (av('defend')) return {rule: 1, why: 'the owner planted here and was still near the bomb',
      order: {type: 'defend', params: {point: {...bomb.point}, radiusCm: S.defendRadiusCm, yaw: last.yaw, ...(bomb.site ? {place: bomb.site} : {})}},
      ask: null, report: 'defending_plant'};
    return fallback(1, 'own plant nearby, but defend is not available', 'defend_unavailable', null);
  }
  // 2. Mid-plant: finish it if the game can, else hold and ask.
  if (last.action === 'planting') {
    if (av('plant')) return {rule: 2, why: 'the owner left in the middle of a plant', order: {type: 'plant', params: {}}, ask: null, report: 'finishing_plant'};
    return fallback(2, 'mid-plant, but plant is not available', 'plant_unavailable', null);
  }
  // 3. Under fire: hold and watch the threat.
  const threat = record.threats.filter(t => now - t.t <= S.fightRecentMs).pop();
  if (threat) return watchOr(3, 'hit or contact in the last seconds', threat.bearing === null ? last.yaw : threat.bearing, 'under_fire');
  // 4. Was fighting: hold and watch where the owner aimed.
  const fought = record.samples.some(s => now - s.t <= S.fightRecentMs && (s.action === 'aiming' || s.action === 'firing'));
  if (fought) return watchOr(4, 'aimed or fired in the last seconds', last.yaw, 'holding_angle');
  // 5. A quick visit: give back the order the body had.
  if (quick)
    return {rule: 5, why: 'the owner was in the body only briefly', order: {type: ctx.lastOrder.type, params: {...ctx.lastOrder.params}}, ask: null, report: 'resuming'};
  // 6. On the move: keep going a little the same way, then the executor holds there.
  const sp = speedOf(last.velocity);
  if (sp > S.movingCmPerS && av('go_to')) {
    const k = S.leadMs / 1000;
    const point = {x: last.point.x + last.velocity.x * k, y: last.point.y + last.velocity.y * k, z: last.point.z};
    return {rule: 6, why: 'the owner was moving', order: {type: 'go_to', params: {point}}, ask: null, report: 'moving_on'};
  }
  // 7. Otherwise: hold where it is, looking where the owner looked.
  return watchOr(7, 'nothing under way', last.yaw, 'holding');
}

module.exports = {HandoverRecorder, decideHandover};

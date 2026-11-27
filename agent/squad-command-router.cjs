'use strict';

// Ownership boundary for a squad: the socket an agent plugs into.
//
// One human plays one body; an agent may command each of the other living
// bodies, independently and at the same time. This is the three-character
// form the project is aiming at (Alpha yellow, Beta blue, Omega red) and it
// also covers the original two-body range (Alpha and Beta). It generalizes
// clone-command-router.cjs, which stays as the two-body form.
//
// No network, microphone, provider SDK or game attachment lives here. The host
// supplies snapshots of who is who from the real game, and an executor that
// turns an accepted command into original game input for one body. Rules the
// router enforces so the executor cannot be handed a bad command:
//   - Body identity, callsign and the human's body come only from host snapshots.
//   - A command names a body by callsign and carries that body's current lease.
//     The lease changes whenever the body stops being commandable or a command
//     on it ends early, so a late or repeated command cannot reach a body the
//     human has since entered, or one that died or was moved by a puck.
//   - One command per body at a time; bodies do not block each other.
//   - Taking a body away (swap, death, transition, disconnect, new session)
//     cancels only that body's command and releases only that body's inputs.
//   - If the executor cannot confirm it released a body's inputs, everything
//     stops and stays stopped: a new executor is required.
// The executor MUST recheck lease.isCurrent() before every input write and
// synchronously release the named body's held inputs in release().
const ACTIONS = new Set(['hold', 'follow', 'move_to_marker', 'look_at_marker', 'reload', 'equip', 'use_ability', 'fire_burst']);
const CALLSIGNS = Object.freeze({alpha: 'yellow', beta: 'blue', omega: 'red'});
const identifier = value => typeof value === 'string' && /^[A-Za-z0-9_.:-]{1,96}$/.test(value);

function validatePayload(action, payload) {
  const allowed = action.endsWith('_marker') ? ['marker'] : action === 'equip' ? ['slot'] : action === 'use_ability' ? ['slot', 'alternate'] : [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || Object.keys(payload).some(k => !allowed.includes(k))) return false;
  if (action.endsWith('_marker') && !identifier(payload.marker)) return false;
  if (action === 'equip' && !['primary', 'secondary', 'melee'].includes(payload.slot)) return false;
  if (action === 'use_ability' && (!['primary', 'secondary', 'tertiary', 'puck'].includes(payload.slot) ||
      (payload.alternate !== undefined && typeof payload.alternate !== 'boolean'))) return false;
  return true;
}

class SquadCommandRouter {
  constructor(executor, {now = Date.now, schedule = setTimeout, cancelTimer = clearTimeout} = {}) {
    if (!executor || typeof executor.execute !== 'function' || typeof executor.release !== 'function')
      throw new TypeError('An original-input executor and synchronous release are required');
    this.executor = executor; this.now = now; this.schedule = schedule; this.cancelTimer = cancelTimer;
    this.session = null; this.revision = -1; this.connected = false; this.snapshot = null; this.fault = null;
    // Per callsign: lease number, the body id the agent may command (or null), and the pending command.
    this.slots = new Map(Object.keys(CALLSIGNS).map(c => [c, {lease: 0, owner: null, pending: null}]));
    this.acceptedIds = new Set();
  }

  beginSession(sessionId) {
    if (!identifier(sessionId)) throw new TypeError('Invalid session identity');
    this.revokeAll('session-change');
    this.session = sessionId; this.revision = -1; this.snapshot = null; this.connected = false;
    this.acceptedIds.clear();
    return this.status();
  }

  // Take one body away from the agent: cancel its command, release its inputs, renew its lease.
  revoke(callsign, reason) {
    const slot = this.slots.get(callsign);
    const previousOwner = slot.owner;
    slot.lease++; slot.owner = null;
    if (slot.pending) {
      slot.pending.abort.abort(reason);
      this.cancelTimer(slot.pending.timer);
      slot.pending.cancel(reason);
      slot.pending = null;
    }
    if (previousOwner) {
      try {
        if (this.executor.release({sessionId: this.session, bodyId: previousOwner, callsign, reason}) !== true)
          throw Error('Executor did not confirm synchronous input release');
      } catch (error) { this.setFault(String(error.message || error)); }
    }
  }

  revokeAll(reason) { for (const callsign of this.slots.keys()) this.revoke(callsign, reason); }

  setFault(message) {
    if (this.fault) return;
    this.fault = message;
    // Nothing may keep running once a release could not be confirmed.
    for (const [callsign, slot] of this.slots) if (slot.owner || slot.pending) this.revoke(callsign, 'release-failed');
  }

  setConnected(value) {
    if (typeof value !== 'boolean') throw new TypeError('Connection state must be boolean');
    if (value !== this.connected) { this.revokeAll(value ? 'connected' : 'disconnected'); this.connected = value; }
    this.assign();
    return this.status();
  }

  update(snapshot) {
    if (!snapshot || snapshot.sessionId !== this.session || !Number.isSafeInteger(snapshot.revision) || snapshot.revision <= this.revision)
      return {ok: false, reason: 'stale-snapshot'};
    const bodies = snapshot.bodies;
    const valid = Array.isArray(bodies) && bodies.length >= 1 && bodies.length <= this.slots.size &&
      bodies.every(b => b && identifier(b.id) && Object.hasOwn(CALLSIGNS, b.callsign) && typeof b.alive === 'boolean' &&
        (b.inTransition === undefined || typeof b.inTransition === 'boolean')) &&
      new Set(bodies.map(b => b.id)).size === bodies.length && new Set(bodies.map(b => b.callsign)).size === bodies.length &&
      typeof snapshot.ready === 'boolean' &&
      (snapshot.humanBodyId === null || bodies.some(b => b.id === snapshot.humanBodyId)) &&
      // A ready world always has the human in exactly one body.
      (!snapshot.ready || snapshot.humanBodyId !== null);
    if (!valid) {
      this.revokeAll('invalid-roster'); this.snapshot = null; this.revision = snapshot.revision;
      return {ok: false, reason: 'invalid-roster'};
    }
    // Copy borrowed engine values; never retain a mutable proxy from the game.
    const next = {sessionId: snapshot.sessionId, revision: snapshot.revision, ready: snapshot.ready, humanBodyId: snapshot.humanBodyId,
      bodies: bodies.map(b => ({id: b.id, callsign: b.callsign, alive: b.alive, inTransition: b.inTransition === true}))};
    for (const [callsign, slot] of this.slots) {
      const proposed = this.eligibleOwner(callsign, next);
      if (proposed !== slot.owner) this.revoke(callsign, 'ownership-change');
    }
    this.snapshot = next; this.revision = snapshot.revision; this.assign();
    return {ok: true, ...this.status()};
  }

  eligibleOwner(callsign, snapshot = this.snapshot) {
    if (!snapshot || !snapshot.ready || !this.connected || this.fault) return null;
    const body = snapshot.bodies.find(b => b.callsign === callsign);
    if (!body || !body.alive || body.inTransition || body.id === snapshot.humanBodyId) return null;
    return body.id;
  }

  assign() { for (const [callsign, slot] of this.slots) slot.owner = this.eligibleOwner(callsign); }

  status() {
    const bodies = (this.snapshot ? this.snapshot.bodies : []).map(b => {
      const slot = this.slots.get(b.callsign);
      const human = b.id === this.snapshot.humanBodyId;
      return {callsign: b.callsign, colour: CALLSIGNS[b.callsign], alive: b.alive, inTransition: b.inTransition,
        controller: human ? 'human' : slot.owner ? 'agent' : 'none', lease: slot.lease, busy: !!slot.pending};
    });
    return {sessionId: this.session, connected: this.connected, ready: !!(this.snapshot && this.snapshot.ready), fault: this.fault, bodies,
      capabilities: Array.from(this.executor.capabilities || []).filter(a => ACTIONS.has(a))};
  }

  async command(request) {
    if (!request || !identifier(request.id) || request.sessionId !== this.session) return {ok: false, reason: 'stale-command'};
    if (!Object.hasOwn(CALLSIGNS, request.body)) return {ok: false, reason: 'unknown-body'};
    const callsign = request.body, slot = this.slots.get(callsign);
    if (this.fault) return {ok: false, reason: 'router-fault'};
    if (this.snapshot && this.snapshot.bodies.some(b => b.callsign === callsign && b.id === this.snapshot.humanBodyId))
      return {ok: false, reason: 'human-controlled'};
    if (!slot.owner) return {ok: false, reason: 'body-unavailable'};
    if (request.lease !== slot.lease) return {ok: false, reason: 'stale-command'};
    if (!ACTIONS.has(request.action)) return {ok: false, reason: 'unsupported-action'};
    if (!(this.executor.capabilities || []).includes(request.action)) return {ok: false, reason: 'not-implemented'};
    if (slot.pending) return {ok: false, reason: 'busy'};
    if (this.acceptedIds.has(request.id)) return {ok: false, reason: 'duplicate-command'};
    if (this.acceptedIds.size >= 4096) return {ok: false, reason: 'session-command-limit'};
    const payload = request.payload || {};
    if (!validatePayload(request.action, payload)) return {ok: false, reason: 'invalid-parameters'};
    const duration = request.durationMs === undefined ? 2000 : request.durationMs;
    if (!Number.isInteger(duration) || duration < 1 || duration > (request.action === 'fire_burst' ? 1000 : 5000))
      return {ok: false, reason: 'invalid-duration'};

    const lease = slot.lease, bodyId = slot.owner, sessionId = this.session;
    const abort = new AbortController(), expiresAt = this.now() + duration;
    let cancel;
    const cancelled = new Promise(resolve => { cancel = reason => resolve({ok: false, reason}); });
    const isCurrent = () => !abort.signal.aborted && this.session === sessionId && slot.lease === lease &&
      slot.owner === bodyId && this.now() < expiresAt && !this.fault;
    const record = {abort, cancel, timer: null};
    this.acceptedIds.add(request.id);
    slot.pending = record;
    record.timer = this.schedule(() => { this.revoke(callsign, 'command-timeout'); this.assign(); }, duration);
    const envelope = Object.freeze({id: request.id, sessionId, callsign, bodyId, lease, action: request.action,
      payload: Object.freeze({...payload}), expiresAt});
    try {
      const result = await Promise.race([Promise.resolve().then(() => {
        if (!isCurrent()) return {ok: false, reason: 'ownership-changed'};
        return this.executor.execute(envelope, {signal: abort.signal, isCurrent, expiresAt});
      }), cancelled]);
      if (!isCurrent()) return {ok: false, reason: abort.signal.reason || 'ownership-changed'};
      if (!result || typeof result.ok !== 'boolean') return {ok: false, reason: 'invalid-executor-result'};
      return result;
    } catch (error) {
      return {ok: false, reason: 'executor-error', detail: String(error.message || error)};
    } finally {
      if (slot.pending === record) {
        slot.pending = null; this.cancelTimer(record.timer); abort.abort('command-ended');
        // Release only this body's inputs, never another body's or the human's device.
        try {
          if (this.executor.release({sessionId, bodyId, callsign, reason: 'command-ended'}) !== true) throw Error('Input release failed');
        } catch (error) { this.setFault(String(error.message || error)); }
      }
    }
  }

  // Stop one body's current action; it stays commandable under a new lease.
  stopBody(callsign) {
    if (!Object.hasOwn(CALLSIGNS, callsign)) return {ok: false, reason: 'unknown-body'};
    this.revoke(callsign, 'stop'); this.assign();
    return {ok: !this.fault, ...this.status()};
  }

  stopAll() { this.revokeAll('stop'); this.assign(); return {ok: !this.fault, ...this.status()}; }

  stop(reason = 'stopped') { this.revokeAll(reason); this.connected = false; return this.status(); }
}

module.exports = {SquadCommandRouter, CALLSIGNS, ACTIONS: Array.from(ACTIONS)};

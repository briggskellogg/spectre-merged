'use strict';

// Offline-tested ownership boundary. No network, microphone or game attachment.
// The eventual original-input executor MUST recheck lease.isCurrent() before
// every input write and synchronously release its held inputs in release().
const actions = new Set(['hold', 'follow', 'move_to_marker', 'look_at_marker',
  'reload', 'equip', 'use_ability', 'fire_burst']);
const identifier = value => typeof value === 'string' && /^[A-Za-z0-9_.:-]{1,96}$/.test(value);

class CloneCommandRouter {
  constructor(executor, {now = Date.now, schedule = setTimeout, cancelTimer = clearTimeout} = {}) {
    if (!executor || typeof executor.execute !== 'function' || typeof executor.release !== 'function')
      throw new TypeError('An original-input executor and synchronous release are required');
    this.executor = executor; this.now = now; this.schedule = schedule; this.cancelTimer = cancelTimer;
    this.epoch = 0; this.session = null; this.revision = -1; this.connected = false;
    this.snapshot = null; this.owner = null; this.pending = null; this.fault = null;
    this.acceptedIds = new Set();
  }
  beginSession(sessionId) {
    if (!identifier(sessionId)) throw new TypeError('Invalid session identity');
    this.invalidate('session-change');
    this.session = sessionId; this.revision = -1; this.snapshot = null; this.connected = false;
    this.acceptedIds.clear();
    // A failed release requires a new executor, not a silent reset.
    return this.status();
  }
  invalidate(reason) {
    const previousOwner = this.owner;
    this.epoch++; this.owner = null;
    if (this.pending) {
      this.pending.abort.abort(reason);
      this.cancelTimer(this.pending.timer);
      this.pending.cancel(reason);
      this.pending = null;
    }
    if (previousOwner) {
      try {
        const released = this.executor.release({sessionId:this.session, avatarId:previousOwner, reason});
        if (released !== true) throw Error('Executor did not confirm synchronous input release');
      } catch (error) { this.fault = String(error.message || error); }
    }
  }
  setConnected(value) {
    if (typeof value !== 'boolean') throw new TypeError('Connection state must be boolean');
    if (value !== this.connected) { this.invalidate(value ? 'connected' : 'disconnected'); this.connected = value; }
    this.assignOwner();
    return this.status();
  }
  update(snapshot) {
    if (!snapshot || snapshot.sessionId !== this.session || !Number.isSafeInteger(snapshot.revision) || snapshot.revision <= this.revision)
      return {ok:false, reason:'stale-snapshot'};
    const bodies = snapshot.bodies;
    if (!Array.isArray(bodies) || bodies.length !== 2 || bodies.some(b=>!b || !identifier(b.id) || typeof b.alive !== 'boolean') ||
        bodies[0].id === bodies[1].id || !bodies.some(b=>b.id === snapshot.humanAvatarId) ||
        typeof snapshot.ready !== 'boolean' || typeof snapshot.handoffPending !== 'boolean') {
      this.invalidate('invalid-roster'); this.snapshot = null; this.revision = snapshot.revision;
      return {ok:false, reason:'invalid-roster'};
    }
    // Copy borrowed engine values; never retain a mutable proxy from the game.
    const next = {sessionId:snapshot.sessionId, revision:snapshot.revision, ready:snapshot.ready,
      handoffPending:snapshot.handoffPending, humanAvatarId:snapshot.humanAvatarId,
      bodies:bodies.map(b=>({id:b.id,alive:b.alive}))};
    const proposed = this.eligibleOwner(next);
    if (proposed !== this.owner) this.invalidate('ownership-change');
    this.snapshot = next; this.revision = snapshot.revision; this.assignOwner();
    return {ok:true, ...this.status()};
  }
  eligibleOwner(snapshot = this.snapshot) {
    if (!snapshot || !snapshot.ready || snapshot.handoffPending || !this.connected || this.fault) return null;
    return snapshot.bodies.find(b=>b.id !== snapshot.humanAvatarId && b.alive)?.id || null;
  }
  assignOwner() { this.owner = this.eligibleOwner(); }
  status() {
    return {sessionId:this.session, epoch:this.epoch, humanAvatarId:this.snapshot?.humanAvatarId || null,
      agentAvatarId:this.owner, available:!!this.owner && !this.fault, busy:!!this.pending,
      fault:this.fault, capabilities:Array.from(this.executor.capabilities || []).filter(a=>actions.has(a))};
  }
  async command(request) {
    if (!request || !identifier(request.id) || request.sessionId !== this.session || request.epoch !== this.epoch)
      return {ok:false, reason:'stale-command'};
    if (!actions.has(request.action)) return {ok:false, reason:'unsupported-action'};
    if (!this.owner || this.fault) return {ok:false, reason:'clone-unavailable'};
    if (!(this.executor.capabilities || []).includes(request.action)) return {ok:false, reason:'not-implemented'};
    if (this.pending) return {ok:false, reason:'busy'};
    if (this.acceptedIds.has(request.id)) return {ok:false, reason:'duplicate-command'};
    if (this.acceptedIds.size >= 4096) return {ok:false, reason:'session-command-limit'};
    const payload = request.payload || {};
    const allowed = request.action.endsWith('_marker') ? ['marker'] : request.action === 'equip' ? ['slot'] : request.action === 'use_ability' ? ['slot','alternate'] : [];
    if (!payload || typeof payload !== 'object' || Array.isArray(payload) || Object.keys(payload).some(k=>!allowed.includes(k)) ||
        (request.action.endsWith('_marker') && !identifier(payload.marker)) ||
        (request.action === 'equip' && !['primary','secondary','melee'].includes(payload.slot)) ||
        (request.action === 'use_ability' && (!['primary','secondary','tertiary','puck'].includes(payload.slot) ||
          (payload.alternate !== undefined && typeof payload.alternate !== 'boolean'))))
      return {ok:false, reason:'invalid-parameters'};
    const duration = request.durationMs === undefined ? 2000 : request.durationMs;
    if (!Number.isInteger(duration) || duration < 1 || duration > (request.action === 'fire_burst' ? 1000 : 5000))
      return {ok:false, reason:'invalid-duration'};
    const epoch = this.epoch, avatarId = this.owner, sessionId = this.session;
    const abort = new AbortController(), expiresAt = this.now() + duration;
    let cancel;
    const cancelled = new Promise(resolve=>{cancel=reason=>resolve({ok:false,reason});});
    const isCurrent = () => !abort.signal.aborted && this.epoch === epoch && this.session === sessionId &&
      this.owner === avatarId && this.now() < expiresAt && !this.fault;
    const record = {abort,cancel,timer:null};
    this.acceptedIds.add(request.id);
    this.pending = record;
    record.timer = this.schedule(()=>this.invalidate('command-timeout'),duration);
    const envelope = Object.freeze({id:request.id,sessionId,epoch,avatarId,action:request.action,payload:Object.freeze({...payload}),expiresAt});
    try {
      const result = await Promise.race([Promise.resolve().then(()=>{
        if (!isCurrent()) return {ok:false,reason:'ownership-changed'};
        return this.executor.execute(envelope,{signal:abort.signal,isCurrent,expiresAt});
      }),cancelled]);
      if (!isCurrent()) return {ok:false,reason:abort.signal.reason || 'ownership-changed'};
      if (!result || typeof result.ok !== 'boolean') return {ok:false,reason:'invalid-executor-result'};
      return result;
    } catch (error) {
      return {ok:false,reason:'executor-error',detail:String(error.message || error)};
    } finally {
      if (this.pending === record) {
        this.pending = null; this.cancelTimer(record.timer); abort.abort('command-ended');
        // Release only this agent's inputs, never the human's input device.
        try {
          if (this.executor.release({sessionId,avatarId,reason:'command-ended'}) !== true) throw Error('Input release failed');
        } catch (error) { this.fault=String(error.message || error); this.invalidate('release-failed'); }
      }
    }
  }
  cancelAction() { this.invalidate('voice-stop'); this.assignOwner(); return {ok:!this.fault,...this.status()}; }
  stop(reason = 'stopped') { this.invalidate(reason); this.connected = false; return this.status(); }
}

module.exports = {CloneCommandRouter};

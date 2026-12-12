'use strict';
// The interface the game side must implement for the command layer.
// Nothing here talks to the game. A real executor is a later step: it needs
// the probe runs of track V1 to say which orders the game can carry out.
//
// An executor is an object with these methods (all synchronous; long work is
// reported later by events through the listener given to onEvent):
//
//   state() -> {
//     ready: boolean,                 // false while loading, in a menu, or unknown
//     map: string,                    // the map's name (places are kept per map)
//     owner: 'alpha'|'beta'|'omega'|null,   // the body the owner is in now
//     bodies: [{callsign, alive: boolean, point: {x,y,z} (cm), velocity: {x,y,z} (cm/s),
//               yaw: number (deg), pitch: number (deg), item: string|null,
//               action: 'planting'|'aiming'|'firing'|null, health: number}],
//     bomb: {state: 'none'|'carried'|'dropped'|'planted'|'defused', carrier: callsign|null,
//            site: string|null, point: {x,y,z}|null, plantedBy: callsign|null, plantedAt: ms|null}
//   }
//   places() -> [{name, point}]       // the map's own named places (may be empty)
//   available(callsign, orderType, params) -> {available: boolean, reason?: string}
//       // per order AND per body: "not available" is a normal answer, never an error
//   start(callsign, orderId, {type, params}) -> {accepted: boolean, reason?: string}
//       // params carry resolved points: place names are already turned into {point, place}
//   cancel(callsign, orderId, reason) -> true
//       // synchronous: the body's held inputs are released before it returns true
//   onEvent(listener) -> unsubscribe function
//       // listener({kind, body, at, facts}); kinds and facts in events.cjs
//
// Rules for a real executor (carried over from agent/integration-contract.json and
// agent/SQUAD-SOCKET.md): only the game's own routines and input for that one body;
// never the owner's body; no teleport, no written health, no keyboard injection;
// recheck before every input write that the order is still the body's current one;
// cancel() releases synchronously and returns true.
const {ORDER_TYPES} = require('./orders.cjs');

const METHODS = Object.freeze(['state', 'places', 'available', 'start', 'cancel', 'onEvent']);

function checkExecutor(ex) {
  if (!ex || typeof ex !== 'object') return {ok: false, reason: 'no-executor'};
  const missing = METHODS.filter(m => typeof ex[m] !== 'function');
  return missing.length ? {ok: false, reason: 'missing:' + missing.join(',')} : {ok: true};
}

// A table of which orders a body can carry out, for get_squad_state.
function availabilityTable(ex, bodies) {
  const out = {};
  for (const b of bodies) {
    out[b] = {};
    for (const t of ORDER_TYPES) {
      let a;
      try { a = ex.available(b, t, {}); } catch (e) { a = {available: false, reason: 'executor-error'}; }
      out[b][t] = !!(a && a.available === true);
    }
  }
  return out;
}

// An executor that can do nothing: what the layer reports before the game side exists.
function createUnavailableExecutor() {
  return {
    state: () => ({ready: false, map: 'none', owner: null, bodies: [], bomb: {state: 'none', carrier: null, site: null, point: null, plantedBy: null, plantedAt: null}}),
    places: () => [],
    available: () => ({available: false, reason: 'game-not-connected'}),
    start: () => ({accepted: false, reason: 'game-not-connected'}),
    cancel: () => true,
    onEvent: () => () => {}
  };
}

module.exports = {METHODS, checkExecutor, availabilityTable, createUnavailableExecutor};

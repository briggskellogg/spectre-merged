'use strict';
// Named places per map: a name the owner says, and the point it stands for.
// No coordinates are guessed here: a map's places come from the game side
// (the executor's own list) or from mark_place, which saves the point the
// owner's body stands on now.
const {CALLSIGNS} = require('../squad-command-router.cjs');

// Words that can never be a place name: a body's call sign, "all", "me".
const RESERVED = new Set([...Object.keys(CALLSIGNS), 'all', 'me', 'everyone', 'squad']);

function normalName(name) {
  if (typeof name !== 'string') return null;
  const n = name.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!/^[a-z0-9][a-z0-9 _-]{0,39}$/.test(n)) return null;
  return n;
}

function isPoint(p) {
  return !!p && typeof p === 'object' && ['x', 'y', 'z'].every(k => typeof p[k] === 'number' && Number.isFinite(p[k]));
}

class Places {
  constructor() { this.maps = new Map(); }

  _map(map) {
    if (typeof map !== 'string' || !map) throw new TypeError('A map name is required');
    if (!this.maps.has(map)) this.maps.set(map, new Map());
    return this.maps.get(map);
  }

  // Define a place; source is 'game' (from the executor) or 'marked' (by the owner).
  define(map, name, point, source = 'game') {
    const n = normalName(name);
    if (!n) return {ok: false, reason: 'bad_place_name'};
    if (RESERVED.has(n) || RESERVED.has(n.split(' ')[0])) return {ok: false, reason: 'place_name_reserved'};
    if (!isPoint(point)) return {ok: false, reason: 'bad_point'};
    this._map(map).set(n, {name: n, point: {x: point.x, y: point.y, z: point.z}, source});
    return {ok: true, name: n};
  }

  get(map, name) {
    const n = normalName(name);
    if (!n || !this.maps.has(map)) return null;
    const p = this.maps.get(map).get(n);
    return p ? {name: p.name, point: {...p.point}, source: p.source} : null;
  }

  list(map) {
    if (!this.maps.has(map)) return [];
    return Array.from(this.maps.get(map).values()).map(p => ({name: p.name, source: p.source}));
  }

  // The place nearest a point, for reports ("near b site"); null if none within maxCm.
  nearest(map, point, maxCm = Infinity) {
    if (!isPoint(point) || !this.maps.has(map)) return null;
    let best = null, bestD = Infinity;
    for (const p of this.maps.get(map).values()) {
      const d = Math.hypot(p.point.x - point.x, p.point.y - point.y, p.point.z - point.z);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best && bestD <= maxCm ? {name: best.name, distanceCm: Math.round(bestD)} : null;
  }

  // mark_place: save the owner's body's current point under a name.
  mark(map, name, ownerPoint) { return this.define(map, name, ownerPoint, 'marked'); }
}

module.exports = {Places, normalName, isPoint, RESERVED};

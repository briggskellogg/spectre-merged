'use strict';
// Every number the command layer uses, in one place.
// Most of them are GUESSES from the design study (round 1, T3, proposals 4 and 6):
// nothing in the game has measured them. Change them here and nowhere else.
// Distances are in centimetres (the engine's unit), times in milliseconds.

const DEFAULTS = Object.freeze({
  // Handover (handover.cjs)
  recordMs: 5000,              // GUESS (T3 p4): how much of the owner's last time in a body is kept
  sampleMs: 100,               // GUESS (T3 p4: 10 a second): how often the owner's body is sampled
  defendNearCm: 500,           // GUESS (T3 p4: 5 m): the body is near its own plant if within this
  defendRadiusCm: 800,         // GUESS (T3 p4: 8 m): handed to the executor as the defend radius
  movingCmPerS: 150,           // GUESS (T3 p4): faster than this counts as "on the move"
  leadMs: 1500,                // GUESS (T3 p4: 1.5 s ahead): where a moving body keeps going to
  fightRecentMs: 2000,         // GUESS (T3 p4: 2 s): aimed, fired, hit or saw a contact this recently
  resumeWithinMs: 2000,        // DECIDED here: owner back out of a body this soon -> its old order resumes

  // Speaking up (speaking.cjs)
  perBodyGapMs: 6000,          // GUESS (T3 p6): at most one line per body per 6 s (urgent kinds excepted)
  netGapMs: 3000,              // GUESS (T3 p6): at most one line on the whole net per 3 s (urgent kinds excepted)
  urgentGapMs: 1000,           // DECIDED here: urgent kinds (down, hit) still wait this long on the net
  contactStaleMs: 3000,        // GUESS (T3 p6): a contact call older than this is dropped
  staleMs: 10000,              // DECIDED here: any other queued line older than this is dropped
  askAfterQuietMs: 30000,      // GUESS (T3 p6): a body with no order and no event this long asks for orders
  askRepeatMs: 90000,          // GUESS (T3 p6): an idle ask is not repeated by the same body sooner than this
  resumeAfterOwnerMs: 600,     // GUESS (T3 p6): wait this long after the owner stops speaking
  lineTimeoutMs: 8000,         // DECIDED here: a line handed out and never reported finished is taken as over after this
  queueMax: 12,                // DECIDED here: the queue keeps at most this many lines (lowest priority dropped first)

  // Fake world (fake-executor.cjs only)
  fakeSpeedCmPerS: 420,        // the speed measured for the match bots (logs/match-combat-facts-1-codexmatch1203q.json, via T3/T3c)
  fakePlantMs: 4000,           // GUESS: not measured in this game
  fakeArriveCm: 100            // GUESS: "arrived" within this distance
});

function makeSettings(overrides = {}) {
  const out = {...DEFAULTS};
  for (const [k, v] of Object.entries(overrides)) {
    if (!Object.hasOwn(DEFAULTS, k)) throw new TypeError('Unknown setting: ' + k);
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new TypeError('Bad value for setting ' + k);
    out[k] = v;
  }
  return Object.freeze(out);
}

module.exports = {DEFAULTS, makeSettings};

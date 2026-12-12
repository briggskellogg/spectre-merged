'use strict';
// A typed stand-in for the voice: lines like "beta go to b site", "omega hold",
// "all stop", "alpha watch b main" are parsed by fixed rules (no model) into the
// same tool calls a voice agent would make, against the fake world.
// Lines starting with "owner" stand in for the owner's own hands (not radio):
//   owner go <place> | owner plant | owner look <dir> | owner aim | owner swap <body>
//   owner talk | owner quiet         (the owner's microphone has speech / stopped)
// Other lines: wait <seconds> | contact <body> <bearing> | hit <body> <damage>
//   unavailable <order> | available <order> | status | places | mark <name>
// Usage: node agent/command/radio-typed.cjs < lines.txt   (or type lines; one per line)
const readline = require('node:readline');
const {createFakeExecutor, createClock} = require('./fake-executor.cjs');
const {CommandLayer} = require('./layer.cjs');
const {createCommandTools} = require('./tools.cjs');
const {makeSettings} = require('./settings.cjs');
const {BODIES, DIRECTIONS, SLOTS} = require('./orders.cjs');

const LINE_MS = 1500;  // how long the stand-in "plays" a line (the real front end reports this)

function parse(text, knownPlace = () => false) {
  const words = text.trim().toLowerCase().replace(/[,.!?]/g, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return {kind: 'none'};
  const [w0, ...rest] = words;
  const restText = rest.join(' ');
  if (w0 === 'wait') { const s = Number(rest[0]); return Number.isFinite(s) && s >= 0 ? {kind: 'wait', ms: Math.round(s * 1000)} : {kind: 'error', say: 'wait needs seconds'}; }
  if (w0 === 'owner') return {kind: 'owner', verb: rest[0], arg: rest.slice(1).join(' ')};
  if (w0 === 'contact' || w0 === 'hit') return {kind: 'world', verb: w0, body: rest[0], value: Number(rest[1])};
  if (w0 === 'unavailable' || w0 === 'available') return {kind: 'avail', yes: w0 === 'available', order: rest[0]};
  if (w0 === 'status') return {kind: 'tool', name: 'get_squad_state', params: {}};
  if (w0 === 'places') return {kind: 'tool', name: 'list_places', params: {}};
  if (w0 === 'mark') return {kind: 'tool', name: 'mark_place', params: {name: restText}};
  const body = w0;
  if (!BODIES.includes(body) && body !== 'all') return {kind: 'error', say: 'start with a call sign or all'};
  const verb = rest[0] || '', args = rest.slice(1);
  const strip = (a, lead) => (lead.includes(a[0]) ? a.slice(1) : a).join(' ');
  const order = (o, extra = {}) => ({kind: 'tool', name: 'order', params: {body, order: o, ...extra}});
  switch (verb) {
    case 'stop': case 'cancel': return {kind: 'tool', name: 'stop', params: {body}};
    case 'hold': return order('hold');
    case 'follow': return order('follow_me');
    case 'plant': return order('plant');
    case 'go': case 'move': case 'push': return order('go_to', {place: strip(args, ['to', 'on'])});
    case 'defend': return order('defend', {place: strip(args, ['at'])});
    case 'watch': { const a = strip(args, ['the']); return Object.hasOwn(DIRECTIONS, a) ? order('watch', {direction: a}) : order('watch', {place: a}); }
    case 'shoot': { const a = strip(args, ['at']); return knownPlace(a) ? order('shoot_at', {place: a}) : order('shoot_at', {target: a}); }
    case 'throw': { const a = args[0] === 'puck' ? args.slice(1) : args; return order('throw_puck', {place: strip(a, ['at', 'to'])}); }
    case 'use': {
      const slot = args[0]; const at = args.indexOf('at');
      if (!SLOTS.includes(slot)) return {kind: 'error', say: 'use primary, secondary or tertiary'};
      return at > 0 ? order('use_ability', {slot, place: args.slice(at + 1).join(' ')}) : order('use_ability', {slot});
    }
    default: return {kind: 'error', say: 'unknown order'};
  }
}

function createRadio({unavailable = [], settings = makeSettings(), print = s => process.stdout.write(s + '\n')} = {}) {
  const clock = createClock(0);
  const fake = createFakeExecutor({clock, settings, unavailable});
  const layer = new CommandLayer({executor: fake, now: clock.now, settings});
  const tools = createCommandTools(layer);
  const ts = () => (clock.now() / 1000).toFixed(1).padStart(6) + 's';
  let playingUntil = null;
  const seenTask = new Map();
  const out = [];
  const say = s => { out.push(s); print(s); };

  fake.onEvent(ev => {
    if (['swapped_in', 'swapped_out', 'bomb_planted', 'order_done', 'order_failed', 'arrived', 'plant_interrupted', 'down'].includes(ev.kind))
      say(`${ts()}  game  ${ev.body}: ${ev.kind}${Object.keys(ev.facts).length ? ' ' + JSON.stringify(ev.facts) : ''}`);
  });
  const watchTasks = () => {
    for (const b of BODIES) {
      const o = layer.book.current(b);
      const key = o ? o.id : null;
      if (seenTask.get(b) !== key) {
        seenTask.set(b, key);
        if (o) say(`${ts()}  does  ${b}: ${o.type}${o.params.place ? ' ' + o.params.place : ''}${o.origin === 'handover' ? ' (handover)' : ''}`);
      }
    }
  };
  const step = () => {
    clock.advance(settings.sampleMs);
    fake.step(settings.sampleMs);
    layer.tick();
    if (playingUntil !== null && clock.now() >= playingUntil) { layer.speaker.linePlaying(false); playingUntil = null; }
    const line = layer.speaker.next();
    if (line) {
      layer.speaker.linePlaying(true); playingUntil = clock.now() + LINE_MS;
      say(`${ts()}  says  ${line.body.toUpperCase()} [${line.kind}] ${JSON.stringify(line.facts)}`);
    }
    watchTasks();
  };

  function run(text) {
    const p = parse(text, name => !!layer.places.get(layer.map, name));
    say(`${ts()}  >     ${text}`);
    switch (p.kind) {
      case 'none': break;
      case 'error': say(`${ts()}  ?     ${p.say}`); break;
      case 'wait': for (let t = 0; t < p.ms; t += settings.sampleMs) step(); break;
      case 'avail': fake.setAvailable(p.order, p.yes); say(`${ts()}  set   ${p.order} ${p.yes ? 'available' : 'not available'}`); break;
      case 'world': if (p.verb === 'contact') fake.contact(p.body, p.value); else fake.hit(p.body, p.value); break;
      case 'owner': {
        let r;
        if (p.verb === 'go') r = fake.ownerMoveTo(p.arg);
        else if (p.verb === 'plant') r = fake.ownerStartPlant();
        else if (p.verb === 'look') r = fake.ownerLook(p.arg);
        else if (p.verb === 'aim') r = (fake.ownerAim(true), true);
        else if (p.verb === 'swap') r = fake.ownerSwap(p.arg);
        else if (p.verb === 'talk') r = (layer.speaker.ownerSpeaking(true), true);
        else if (p.verb === 'quiet') r = (layer.speaker.ownerSpeaking(false), true);
        else r = 'unknown';
        say(`${ts()}  owner ${JSON.stringify(r)}`);
        watchTasks();
        break;
      }
      case 'tool': {
        const r = tools.call(p.name, p.params);
        say(`${ts()}  tool  ${p.name} ${JSON.stringify(p.params)} -> ${JSON.stringify(r)}`);
        watchTasks();
        break;
      }
    }
  }
  return {run, layer, fake, clock, tools, out};
}

if (require.main === module) {
  const radio = createRadio();
  const rl = readline.createInterface({input: process.stdin, terminal: false});
  rl.on('line', l => { if (l.trim() && !l.trim().startsWith('#')) radio.run(l); });
}

module.exports = {parse, createRadio};

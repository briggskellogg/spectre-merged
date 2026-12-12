'use strict';
// The tools a voice agent gets, over a CommandLayer. Inputs are checked here;
// results are short objects a model can read out. handlers[name](params) returns
// a JSON string (the form the existing agent/squad-tools.cjs uses for client tools).
const {ORDER_TYPES, BODIES} = require('./orders.cjs');
const definitions = require('./tool-definitions.json').tools.map(t => t.tool_config);

const ORDER_PARAM_KEYS = ['place', 'direction', 'target', 'slot'];
const ALLOWED = Object.freeze({
  get_squad_state: [], list_places: [],
  order: ['body', 'order', ...ORDER_PARAM_KEYS],
  stop: ['body'],
  mark_place: ['name']
});
const bad = say => ({ok: false, reason: 'bad_input', say});

function checkInput(name, params) {
  if (!Object.hasOwn(ALLOWED, name)) return bad('No such tool.');
  if (params === undefined || params === null) params = {};
  if (typeof params !== 'object' || Array.isArray(params)) return bad('Parameters must be an object.');
  const extra = Object.keys(params).filter(k => !ALLOWED[name].includes(k) && params[k] !== null && params[k] !== '');
  if (extra.length) return bad('Unknown parameter: ' + extra.join(', ') + '.');
  return null;
}
const lower = v => typeof v === 'string' ? v.trim().toLowerCase() : v;

function createCommandTools(layer) {
  const call = (name, params = {}) => {
    const err = checkInput(name, params);
    if (err) return err;
    params = params || {};
    switch (name) {
      case 'get_squad_state': return layer.squadState();
      case 'list_places': return layer.listPlaces();
      case 'mark_place': return typeof params.name === 'string' ? layer.markPlace(params.name) : bad('A name is required.');
      case 'stop': {
        const body = lower(params.body);
        if (body !== 'all' && !BODIES.includes(body)) return bad('Body must be alpha, beta, omega or all.');
        return layer.stop(body);
      }
      case 'order': {
        const body = lower(params.body), type = lower(params.order);
        if (body !== 'all' && !BODIES.includes(body)) return bad('Body must be alpha, beta, omega or all.');
        if (!ORDER_TYPES.includes(type)) return bad('Unknown order.');
        const p = {};
        for (const k of ORDER_PARAM_KEYS) if (params[k] !== undefined && params[k] !== null && params[k] !== '') p[k] = k === 'target' ? String(params[k]) : lower(params[k]);
        return layer.order(body, type, p);
      }
    }
    return bad('No such tool.');
  };
  const handlers = {};
  for (const d of definitions) handlers[d.name] = params => JSON.stringify(call(d.name, params));
  return {definitions, handlers, call};
}

module.exports = {createCommandTools, definitions};

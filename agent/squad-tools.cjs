'use strict';
// Provider-neutral tool surface over SquadCommandRouter: what an agent sees.
// `definitions` are plain JSON-schema tool descriptions; `handlers` take the
// tool's parameters and return a JSON string. Nothing here starts a
// conversation, opens a microphone or holds credentials: whichever agent is
// plugged in registers these with its own SDK (for ElevenLabs, as client tools).
const {CALLSIGNS, ACTIONS} = require('./squad-command-router.cjs');

function createSquadTools(router) {
  const bodies = Object.keys(CALLSIGNS);
  const definitions = [
    {name: 'get_squad_state',
      description: 'Read who controls each body (human, agent or none), whether it is alive or busy, its current lease, and which actions are actually implemented. Call this first and again after any rejection.',
      parameters: {type: 'object', properties: {}, additionalProperties: false}},
    {name: 'command_body',
      description: 'Have one body that the human is not playing carry out a single bounded action. Use the lease reported for that body by get_squad_state. The result says what actually happened; an accepted command is not proof of success.',
      parameters: {type: 'object', additionalProperties: false, required: ['id', 'sessionId', 'body', 'lease', 'action'],
        properties: {
          id: {type: 'string', description: 'A new unique id for this command.'},
          sessionId: {type: 'string'},
          body: {type: 'string', enum: bodies, description: bodies.map(b => `${b} (${CALLSIGNS[b]})`).join(', ')},
          lease: {type: 'integer'},
          action: {type: 'string', enum: ACTIONS},
          payload: {type: 'object', description: 'marker for *_marker actions; slot for equip; slot and optional alternate for use_ability.'},
          durationMs: {type: 'integer', minimum: 1, maximum: 5000}}}},
    {name: 'stop_body',
      description: 'Cancel one body\'s current action and release its inputs. The body stays available under a new lease.',
      parameters: {type: 'object', additionalProperties: false, required: ['body'], properties: {body: {type: 'string', enum: bodies}}}},
    {name: 'stop_all',
      description: 'Cancel every agent-driven action at once.',
      parameters: {type: 'object', properties: {}, additionalProperties: false}}
  ];
  const handlers = {
    get_squad_state: () => JSON.stringify(router.status()),
    command_body: async parameters => JSON.stringify(await router.command(parameters)),
    stop_body: parameters => JSON.stringify(router.stopBody(parameters && parameters.body)),
    stop_all: () => JSON.stringify(router.stopAll())
  };
  return {definitions, handlers};
}

module.exports = {createSquadTools};

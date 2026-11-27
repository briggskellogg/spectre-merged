'use strict';
// Register these client tools in a later explicitly started ElevenLabs session.
// This file does not start a conversation or access credentials/microphones.
// https://elevenlabs.io/docs/eleven-agents/customization/tools/client-tools
function createClientTools(router) {
  return {
    get_clone_state: () => JSON.stringify(router.status()),
    command_clone: async parameters => JSON.stringify(await router.command(parameters)),
    stop_clone: () => JSON.stringify(router.cancelAction())
  };
}
module.exports = {createClientTools};

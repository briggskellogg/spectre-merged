# The agent socket

What an agent plugs into to drive the characters the player is not playing. Status on November 26, 2026: the socket's logic exists and is tested offline; nothing in the game calls it yet.

## What exists

| File | What it is |
|---|---|
| `squad-command-router.cjs` | The ownership boundary for up to three bodies: Alpha (yellow), Beta (blue), Omega (red). |
| `squad-tools.cjs` | The tool surface an agent sees: four tools as plain JSON-schema definitions plus handlers. |
| `clone-command-router.cjs`, `eleven-client-tools.cjs` | The earlier two-body form, unchanged. |
| `../tools/test-squad-command-router.cjs` | 14 offline tests. Run with `node --test tools/test-squad-command-router.cjs`. |

The router has no network, microphone, provider SDK or game attachment. Any agent that can call tools can use it; for ElevenLabs the four tools are registered as client tools.

## The four tools

- `get_squad_state`: who controls each body (`human`, `agent` or `none`), whether it is alive, in transition or busy, its lease, and which actions are implemented.
- `command_body`: one bounded action for one body the human is not playing. Needs the body's callsign and its current lease.
- `stop_body`: cancel one body's action. The body stays available under a new lease.
- `stop_all`: cancel every agent-driven action.

Actions the router accepts: `hold`, `follow`, `move_to_marker`, `look_at_marker`, `reload`, `equip`, `use_ability`, `fire_burst`. It only passes on the ones the executor says it implements.

## What the rules guarantee

- The human's body can never be commanded.
- The two other bodies are commanded independently and can act at the same time; each takes one command at a time.
- When the human switches into a body, only that body is taken from the agent. Its action is cancelled and its inputs released; the third body carries on.
- A command issued before a switch, a death, a puck redeploy, a disconnect or a new session cannot reach a body afterwards: every such change renews the body's lease.
- A command has a deadline (up to 5 seconds, 1 second for a burst); when it passes, the body's inputs are released even if the executor never answered.
- If the executor cannot confirm it released a body's inputs, everything stops and stays stopped.
- Results are the executor's, passed through unchanged: an accepted command is not reported as a success.

## What the game side must supply (not built yet)

1. **Snapshots** from the real game on every change: `{sessionId, revision, ready, humanBodyId, bodies: [{id, callsign, alive, inTransition}]}`. `revision` only goes up. `inTransition` is true for a body that is being swapped into or out of, or being moved by a puck. Callsigns are assigned by the game, never by the agent.
2. **An executor** with `capabilities` (the actions it really implements), `execute(envelope, lease)` and a synchronous `release({bodyId, callsign, reason})` that returns `true`. It must turn a command into the original game's own input for that one body, check `lease.isCurrent()` before every input write, and never teleport, write health or run arbitrary script.

The lead for the executor, read from the game's script and not yet tried: each body has its own input object (`pawn.FixedTickInputProxy.FixedTickInput`), which is where a non-possessed body's input would be written.

## What is not decided

- How a third body is created. The game's script treats bodies per player as a game-mode parameter, which suggests it can be done through the game's own rules; this has not been tried.
- Which teammate a thrown puck is for. The original game has one other body, so it has no such choice; this is new design.
- What the agent is told about the world beyond ownership (positions, what each body sees).

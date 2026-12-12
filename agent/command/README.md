# The command layer (offline)

The layer between a voice agent and the game. A voice agent calls its tools; the layer checks each order, gives it to one body through an executor (the game side), follows the events the game side reports, decides what a body does when the owner leaves it, and decides when a body speaks.

Status on 2026-12-11: built and tested offline only, against a stand-in world (`fake-executor.cjs`). **No order has been carried out by the game.** Nothing here talks to the game, a microphone, a network or an account. No key is read or needed.

## What is not established in the game

- No body the owner is not in has ever been made to walk, look, shoot, throw a puck, use an ability or plant in our range. One try moved a body 13 cm (round-1 study T3, checked by T3c against `logs/feel-rangefacts1-script-*.json`).
- In the original match, every body a player was not in stood still. Bodies acting on orders are new behaviour built from the game's parts, not recovered behaviour.
- The three-body range has no bomb and no sites. The plant example below runs only in the stand-in world.
- Every number in `settings.cjs` marked GUESS is a guess, not a measurement.
- Which orders a real executor can offer is the job of the probe runs (track V1). Until then, the layer is used with the stand-in or with `createUnavailableExecutor()`, which refuses every order.

## Files

| File | What it is |
|---|---|
| `settings.cjs` | Every number in one place, each marked GUESS or DECIDED. |
| `orders.cjs` | The orders, their checking, and the order book (one order per body). |
| `events.cjs` | The events per body and their facts; checks every event. |
| `executor.cjs` | The interface the game side must implement; an executor that refuses everything. |
| `fake-executor.cjs` | The stand-in world: three bodies, five named places, one bomb, two sites. |
| `handover.cjs` | The record of the owner's last seconds in a body, and the handover rule. |
| `speaking.cjs` | When a body speaks: priorities, limits, asking for orders, never over the owner. |
| `places.cjs` | Named places per map; mark_place. |
| `layer.cjs` | Ties the parts to one executor. |
| `tools.cjs`, `tool-definitions.json` | The five tools a voice agent gets. |
| `radio-typed.cjs` | Typed lines instead of a voice, against the stand-in world. |
| `test-command.cjs` | The tests, with planted faults. |

Run the tests: `node agent/command/test-command.cjs`. Try the typed radio: `node agent/command/radio-typed.cjs` and type lines (see below), or pipe a file of lines into it.

## The orders

Each order goes to one body by call sign (`alpha`, `beta`, `omega`), or to `all` (the two bodies the owner is not in). An order to the owner's own body is refused with a reason a voice can say. A body has one order at a time: a new order replaces the old one. Every order ends exactly once: `done`, `failed` (with the game side's reason), `replaced` or `cancelled`.

| Order | Takes | Ends by itself |
|---|---|---|
| `go_to` | `place` | yes, on arrival |
| `hold` | nothing | no |
| `follow_me` | nothing | no |
| `watch` | `place` or `direction` (n, ne, e, se, s, sw, w, nw) | no |
| `shoot_at` | `target` or `place` | yes |
| `throw_puck` | `place` | yes |
| `use_ability` | `slot` (primary, secondary, tertiary), optional `place` | yes |
| `plant` | nothing | yes, when planted |
| `defend` | `place` | no |
| `stop` (a tool, not an order) | `body` or `all` | cancels the order |

Before an order starts, the layer asks the executor whether this order is available for this body. "Not available" is a normal answer, refused per order with `reason: not_available`; the body's old order keeps running. If the order passes that check but the executor then refuses to start it (`start_refused`), the old order has already ended as `replaced` and the body has no order.

A place name becomes a point in the layer. The executor gets both the name and the point.

## The events

Each event is `{kind, body, at, facts}`; `at` is in ms on the layer's clock.

| Kind | Facts |
|---|---|
| `arrived` | `place` or `point` |
| `contact` | `bearing` (deg); optional `distanceCm`, `enemy`, `place` |
| `hit` | `health`; optional `damage`, `bearing` |
| `down` | optional `by` |
| `bomb_planted` | `site`; optional `point` |
| `bomb_defused` | `site` |
| `plant_interrupted` | optional `site`, `reason` |
| `out_of_charges` | `slot` |
| `swapped_in`, `swapped_out` | optional `from`, `to` |
| `order_done` | `orderId` |
| `order_failed` | `orderId`, `reason` |

An event with an unknown kind or body, a missing fact or an extra fact is refused. An order event that names a different body than the order's own is refused (`wrong-body`). An order event for an order that already ended is ignored.

## The state a tool can ask for

`get_squad_state` returns: whether the game is ready; the map; the body the owner is in; per body its colour, who controls it (`owner` or `orders`), alive, health, the nearest named place, its order (type, place, where it came from: `tool` or `handover`) and the orders the game can carry out for it; the bomb (state, site, carrier).

## The handover rule

When the owner leaves a body, the layer looks at the record of the owner's last 5 seconds in it (place, speed, view, item, the action under way, hits and contacts) and gives the body its next task. The first line that matches wins:

1. **The owner planted the bomb in this body and the body is within 5 m of it: defend it**, watching where the owner last looked. Reason: the owner's own example ("planting a bomb then going to defend it would be logical"). If defend is not available: hold and ask for orders.
2. **The owner left in the middle of a plant: finish the plant** if the game says a body the owner is not in can plant. Otherwise hold and ask for orders. Reason: the owner's example; a plant cut short is the one case where guessing would waste the round, so the body asks.
3. **The body was hit or saw a contact in the last 2 seconds: hold and watch the threat.** Reason: walking off under fire is the worst choice; the threat's bearing is the best fact we have.
4. **The owner aimed or fired in the last 2 seconds: hold and watch that way.** Reason: the owner was holding an angle.
5. **The owner was in the body for 2 seconds or less and it had an order: give the order back.** Reason: a quick swap in and out should not wipe what the body was doing. A visit so short that the body was never sampled also gives the order back, before line 1 (nothing else is known).
6. **The body was moving faster than 150 cm/s: keep going 1.5 seconds ahead the same way, then stand.** Reason: the owner was on the way somewhere; stopping dead in the open is worse.
7. **Otherwise: hold, watching where the owner last looked.** Reason: nothing under way to carry on.

If the body is down, it gets no task. If neither the chosen order nor `hold` is available, the body gets no order and asks for orders. The body the owner enters gives up its order (`cancelled`, reason `owner_took_control`); the layer keeps it for line 5.

The numbers (5 s, 5 m, 8 m defend radius, 2 s, 150 cm/s, 1.5 s) are guesses from the round-1 design study, kept in `settings.cjs`. The 2 s for line 5 was decided here.

## When a body speaks

The layer decides when and what kind; the voice side chooses the words. `speaker.next()` hands out at most one line `{body, kind, facts, at}`.

- Priority, most urgent first: `down`, `hit`, `contact`, `objective` (bomb planted or defused, plant interrupted), `order_result` and `out_of_charges`, `ask_orders`, `arrived` and `report`.
- At most one line per body per 6 s and one on the whole net per 3 s. `down` and `hit` skip the per-body limit and wait only 1 s on the net.
- Never while the owner speaks, never until 0.6 s after the owner stops, never while another line plays. The front end must report `ownerSpeaking(true/false)` and `linePlaying(true/false)`. A line handed out and never reported is taken as over after 8 s.
- A contact call older than 3 s is dropped; any other line older than 10 s is dropped. Of contacts, hits, asks, reports and arrivals, only the newest per body is kept.
- The owner's body never speaks. When the owner enters a body, its queued lines are dropped.
- A body with no event and no new order for 30 s asks for orders, and not again within 90 s. With no order the reason is `idle`; on a standing order (`hold`, `watch`, `defend`, `follow_me`) the reason is `standing_order` with the order's type. A body on an order that ends by itself does not ask. An ask with a reason (from the handover) is said regardless of the 90 s.
- A body that went down speaks again once the game's state shows it alive (a new round).
- A queued line, an ask included, older than 10 s is dropped: an owner who talks for longer loses it.
- An arrival that ends an order is said once, as the order's result.

## How the layer learns which body the owner is in

Only from `state().owner`. A `swapped_in` or `swapped_out` event makes the layer read the state at once; the event's own facts never change the owner. So a late or repeated swap event cannot make the layer treat the owner's real body as one it may order. If the game's state lags its swap event, the layer catches up at the next `tick()`; until then the executor's own rule (never drive the owner's body) is the only guard.

## What the game side (the executor) must offer

See `executor.cjs` for the exact shapes. In short: `state()` (ready, map, the owner's body, per body place, velocity, view, item, the action under way, health, alive; the bomb), `places()`, `available(body, order)` per body and per order, `start(body, orderId, order)`, `cancel(body, orderId)` that releases the body's inputs before it returns `true`, and `onEvent(listener)` for the events above.

The rules carried over from `agent/integration-contract.json` and `agent/SQUAD-SOCKET.md`: only the game's own routines and input for that one body; never the owner's body; no teleport, no written health, no keyboard injection; before every input write, check that the order is still the body's current one.

## The typed radio

Radio lines: `beta go to b site`, `omega hold`, `all stop`, `alpha watch b main`, `beta watch nw`, `omega follow me`, `beta throw puck at mid`, `omega use primary at a site`, `beta plant`, `omega defend b site`, `status`, `places`, `mark window`.

Lines that stand in for the owner's hands (not radio): `owner go <place>`, `owner plant`, `owner look <dir>`, `owner aim`, `owner swap <body>`, `owner talk`, `owner quiet`. Others: `wait <seconds>`, `contact <body> <bearing>`, `hit <body> <damage>`, `unavailable <order>`, `available <order>`.

The stand-in world's places: `spawn`, `mid`, `a site`, `b site`, `b main`. They are made up for the stand-in; they are not the game's.

## How this relates to the existing files

- Used by `require`: the call signs and colours from `../squad-command-router.cjs`.
- Replaces, for orders with an end and a handover, the command path of `../squad-command-router.cjs` and `../squad-tools.cjs` (bounded actions of at most 5 s with leases). The new order book keeps their discipline: one order per body, the owner's body never ordered, the inputs released synchronously on cancel.
- The tool definitions take the shape of `../voice/hosted-tool.json`. The companion's tool route (`../voice/server.cjs`) still answers "game unavailable" with the old tool names; wiring it to this layer is a later step.

## Example lines (the voice side's choice; examples only)

"Alpha. Charge set, B site. Holding." / "Alpha. Plant interrupted. Orders?"

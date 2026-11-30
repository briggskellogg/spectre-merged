# The voice layer (ElevenLabs agents): what the current documentation says, and the smallest local arrangement

Written 2026-11-29. File-only: nothing was created on any account, no key was read, no session was started, the game was not launched.

Marks: **READ** = read in a file (path:line) or on a documentation page (URL, read 2026-11-29). **MEASURED** = a number in a named log or recording (there are none here: no voice session has ever run). **INFERRED** = my reasoning, not checked. Every documentation statement is READ from the page named; all pages were read on 2026-11-29 through a page-to-text summariser, so exact wording should be rechecked on the page before code depends on it.

Nothing in this note says anything about the running game. The game side of the agent socket is still not built (READ: agent/SQUAD-SOCKET.md:3, :119-124).

---

## 1. Client tools: declaring them, receiving a call, returning a result

### Declaring (on the agent, server side)
- A client tool has `type: "client"`, `name` (case-sensitive, must equal the handler name in code), `description`, `parameters` (JSON Schema object with `properties`, `required`), and `expects_response` (the dashboard's "Wait for response"; when true the agent waits and appends the result to its context). READ: https://elevenlabs.io/docs/eleven-agents/customization/tools/client-tools.md
- Tools are now their own workspace objects: `POST https://api.elevenlabs.io/v1/convai/tools` with body `{tool_config: {...}, response_mocks?}`; response carries the tool `id`. Client-tool fields include `expects_response` (default false), `response_timeout_secs` (default 20, range 1..120, or -1 = wait forever, needs `expects_response`), `execution_mode` (`immediate` | `post_tool_speech` | `async`), plus `pre_tool_speech`, `tool_call_sound`, `interruption_mode`, `tool_error_handling_mode`, `dynamic_variables`, `assignments`. READ: https://elevenlabs.io/docs/api-reference/tools/create.md
- The agent references tools by id: `conversation_config.agent.prompt.tool_ids`. The inline `tools` array on the agent is deprecated ("use tool_ids instead"). READ: https://elevenlabs.io/docs/api-reference/agents/create.md

### Receiving and answering in the official JavaScript SDK
- Package `@elevenlabs/client`; `Conversation.startSession({ agentId | signedUrl | conversationToken, connectionType?, overrides?, clientTools, onConnect, onDisconnect, onMessage, onError, onStatusChange, onModeChange, ... })`. READ: https://elevenlabs.io/docs/eleven-agents/libraries/java-script.md and the client-tools page above.
- `clientTools` is an object of `async (params) => result` handlers keyed by tool name; the returned value is what the agent receives (the Python SDK notes it may be a JSON string). READ: client-tools page.
- Instance methods: `endSession()`, `sendUserMessage(text)`, `sendContextualUpdate(text)` (informs without prompting a reply), `sendUserActivity()`, `setVolume`, `setMicMuted`. READ: java-script.md.
- Voice sessions default to WebRTC, text-only sessions to WebSocket. READ: java-script.md.
- Client results are untrusted (they come from the user's device); an exception's message in the Python SDK is passed to the agent and may be spoken. READ: client-tools page.

### Raw WebSocket level
- Endpoint `wss://api.elevenlabs.io/v1/convai/conversation?agent_id=...` (public agent) or the `signed_url` returned for a private agent. READ: https://elevenlabs.io/docs/eleven-agents/libraries/web-sockets.md
- Server to client `client_tool_call`: `{type: "client_tool_call", client_tool_call: {tool_name, tool_call_id, parameters: {...}}}`. READ: https://elevenlabs.io/docs/eleven-agents/customization/events/client-events.md
- Client to server `client_tool_result`: `{type: "client_tool_result", tool_call_id: string, result: string, is_error: boolean, error_type?: "user_rejected"|"external_server"|"external_client"|"customer_auth"|"client_timeout"|"unknown"}`. Note `result` is a string. READ: https://elevenlabs.io/docs/eleven-agents/api-reference/eleven-agents/websocket
- Other client messages: `conversation_initiation_client_data` (`conversation_config_override`, `dynamic_variables`, `user_id`, ...), `user_message` (`text`), `contextual_update` (`text`, optional `context_id`: a newer update with the same id supersedes the old one in the model's view), `user_activity`, `pong` (`event_id`, answering `ping` after `ping_ms`), `user_audio_chunk`. READ: websocket reference and client-to-server-events.md.
- Other server events worth handling: `conversation_initiation_metadata`, `ping`, `audio`, `user_transcript`, `agent_response`, `agent_response_correction` (after an interruption), `agent_tool_response`, `agent_chat_response_part` (text deltas, always sent in text-only mode), `vad_score`. Results over 64 KB are truncated. READ: client-events.md.

## 2. Starting a session without the key in a page
- Signed URL (WebSocket): `GET https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=<id>` with header `xi-api-key: <key>`; response `{signed_url: "wss://..."}`; expires after 15 minutes, the conversation must start in that window and may then run longer. READ: https://elevenlabs.io/docs/eleven-agents/customization/authentication.md
- Conversation token (WebRTC): `GET https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=<id>` (optional `participant_name`, `branch_id`, `version_id`, `environment`); response `{token, conversation_id}`; passed to `startSession({conversationToken})`. The reference page does not list the header or the token's lifetime; same `xi-api-key` header is INFERRED. READ: https://elevenlabs.io/docs/api-reference/conversations/get-webrtc-token.md
- Agent setting `platform_settings.auth.enable_auth: true` makes the agent private (signed URL/token required). Alternative: an origin allowlist (up to 10 hostnames, exact match). One method per agent. READ: authentication.md, agents/create.md.
- "Never expose your ElevenLabs API key on the client side." READ: web-sockets.md.

## 3. Create, update, list agents
- Create: `POST /v1/convai/agents/create`, only `conversation_config` required; optional `platform_settings`, `name`, `tags`, `workflow`. Prompt at `conversation_config.agent.prompt.prompt`, model at `...prompt.llm`, opening line at `conversation_config.agent.first_message` (empty = waits for the user), voice at `conversation_config.tts.voice_id`, tools at `...prompt.tool_ids`. Response `{agent_id}`. READ: https://elevenlabs.io/docs/api-reference/agents/create.md
- Update: `PATCH /v1/convai/agents/{agent_id}`, all body fields optional (partial update); all agents are versioned now, optional `branch_id` query. READ: https://elevenlabs.io/docs/api-reference/agents/update.md
- List: `GET /v1/convai/agents`, `page_size` (default 30), `cursor`, search/sort filters. READ (search-result summary only, page not opened): https://elevenlabs.io/docs/api-reference/agents/list.md
- Runtime overrides (prompt, first message, voice, `text_only`) need overrides enabled on the agent's Security tab / `platform_settings.overrides`. READ: chat-mode.md, agents/create.md.
- Multi-voice: up to 10 voices per agent under `conversation_config.tts.supported_voices` (`label`, `voice_id`, `description`); the model speaks `<Label>text</Label>` to switch voice; undefined labels fall back to the default voice. READ: https://elevenlabs.io/docs/eleven-agents/customization/voice/multi-voice-support.md. INFERRED: this lets ONE agent speak as "Alpha" and "Omega" in two voices without two sessions.

## 4. Restricting the key; cost
- Keys can be scope-restricted ("limit which API endpoints the key can access"), given a custom credit limit, IP-allowlisted (1..100 public IPs/CIDRs), and personal keys can expire (15 min .. 30 days, default never). The page does not name the agents permission or the unit/reset period of the credit limit. Personal keys need a full seat. READ: https://elevenlabs.io/docs/overview/administration/workspaces/api-keys.md
- Cost: $0.080 per voice minute beyond the plan's included minutes (Free 15, Starter 75, Creator 275, Pro 1,238 ...); LLM usage billed separately "at cost", deducted from credits; text messages $0.010 each (the page's table columns look misaligned, so the text price is uncertain); burst over the concurrency cap $0.16/min, on by default, can be switched off. READ: https://elevenlabs.io/pricing/agents (a "first month for $1" offer was showing).
- INFERRED order of magnitude: a 30-minute voice match is about 30 voice minutes (~$2.40 at the overage rate, or that many included minutes) plus LLM. A text-only rehearsal with ~200 messages would be ~$2 at $0.010 each. Estimates; they depend on the plan, the model chosen and how much the agent talks.

## 5. Testing without a microphone; plain call-outs
- Text-only ("chat mode"): agent setting `conversation_config.conversation.text_only: true`, or per session `overrides: {conversation: {textOnly: true}}` (raw: `conversation_config_override.conversation.text_only`, "use to avoid audio pricing"). Must handle `agent_response` to see replies; drive it with `sendUserMessage` / `user_message`. Client tools work the same way (INFERRED: the tool path does not depend on audio). READ: https://elevenlabs.io/docs/eleven-agents/guides/chat-mode.md, websocket reference.
- Simulated conversations: `POST /v1/convai/agents/{id}/simulate-conversation` is marked "Deprecated. This endpoint will be removed on 31 Oct 2026" (that date has passed); replacement is agent tests (`/v1/convai/agent-testing/create`, `/v1/convai/agents/{id}/run-tests`, CLI `elevenlabs agents test`) with Simulation, Next-reply and Tool-call test types; simulation tests can mock tools; simulation is "public alpha". READ: https://elevenlabs.io/docs/api-reference/agents/simulate-conversation.md, search summary of https://elevenlabs.io/docs/eleven-agents/customization/agent-testing.md. Whether tests are billed: not stated (unknown).
- Better for us (INFERRED): a local text-only session whose client tools hit the offline router with a fake executor (the 14 offline tests already use one, READ: SQUAD-SOCKET.md:96) exercises the real tool path end to end with no game and no microphone.
- Plain TTS for call-outs: `POST https://api.elevenlabs.io/v1/text-to-speech/{voice_id}`, header `xi-api-key`, body `{text, model_id}` (default `eleven_multilingual_v2`), query `output_format` (default `mp3_44100_128`). READ: https://elevenlabs.io/docs/api-reference/text-to-speech/convert.md. Flash v2.5: ElevenLabs states ~75 ms model latency (inference only) and 1 credit per 2 characters (launch blog); not checked on a doc page. INFERRED: fixed call-outs ("Alpha planting", "Omega down") can be generated once and cached as files, so they cost credits once and add no latency in play.

## 6. Limits that matter
- Tool round-trip latency: no published figure found. ElevenLabs' latency guidance names the LLM as the largest contributor and offers pre-tool speech so the agent talks while the tool runs. READ: https://elevenlabs.io/blog/voice-agent-latency-optimization (search summary). Must be MEASURED in our own session. INFERRED: expect it to be dominated by one LLM turn (hundreds of ms to seconds), which is why the router's bounded actions (≤5 s, READ: SQUAD-SOCKET.md:115) suit it and per-frame aiming does not.
- Client tool timeout: default 20 s, max 120 s (READ: tools/create.md). Our handlers return within the router's own deadline (≤5 s), well inside.
- Concurrency per plan, voice / chat-only: Free 4/100, Starter 6/150, Creator 10/250, Pro 20/500, Scale 30/750. READ: chat-mode.md. So two agents (two sessions) at once on one account is within every plan's limit (INFERRED from the table). The real limit is one microphone: two voice sessions would both hear the player (INFERRED).

---

## Comparison with the November files

| Item | File (READ) | Status |
|---|---|---|
| Doc URL `/docs/eleven-agents/customization/tools/client-tools` | eleven-client-tools.cjs:4, integration-contract.json:4 | Still valid (the `.md` form of it was read today). |
| Handlers return `JSON.stringify(...)` | eleven-client-tools.cjs:7-9, squad-tools.cjs:76-79 | Fits: raw `result` is a string; SDK accepts a returned value. |
| Tool names `get_clone_state`, `command_clone`, `stop_clone`, two bodies | eleven-client-tools.cjs:6-10, integration-contract.json:21-25 | Outdated by the project's own design: superseded by the four squad tools for three bodies (SQUAD-SOCKET.md:95). The provider side does not care about names. |
| `"waitForResponse": true` | integration-contract.json:22-24 | Outdated name: the API field is `expects_response` (dashboard "Wait for response"). Add `response_timeout_secs` (e.g. 10). |
| Tools would be put on the agent inline | (implicit) | Outdated: inline `tools` deprecated; create each tool with `POST /v1/convai/tools`, then put the ids in `prompt.tool_ids`. |
| `contextual updates for compact ownership/readiness changes` | integration-contract.json:36 | Fits, and better now: `contextual_update` has `context_id`, so a "squad state" update can replace the previous one instead of piling up. |
| "Do not put API secrets in game scripts or the client" | integration-contract.json:35 | Fits the current docs exactly (signed URL / token from a server-side helper). |
| squad-tools definitions | squad-tools.cjs:53-74 | Fit the `parameters` JSON-Schema shape. Unverified against ElevenLabs' schema subset: `additionalProperties`, `integer` with `minimum/maximum`, and `payload: {type:'object'}` with no `properties` may be rejected or need per-property descriptions; `get_squad_state`/`stop_all` have empty properties. INFERRED risk, found only when the tool is created (which writes to the account). The `action` enum serialises correctly as an array (checked with node: squad-command-router.cjs:207 exports `Array.from(ACTIONS)`). |
| Lease/session ids the model must copy | squad-tools.cjs:59-64 | Works but costs a state call before each command; `dynamic_variables` on the tool or a contextual update carrying the lease could cut a round trip (INFERRED, design choice). |

## The smallest local arrangement (sketch, nothing built)

```
key file (outside the repo, e.g. %USERPROFILE%\.spectre-merged\elevenlabs.key)
   |  read once, held in memory, never printed or logged
local helper process (Node 24: global fetch and WebSocket available; node --version gave v24.18.0)
   |-- GET /v1/convai/conversation/get-signed-url (or /token) with xi-api-key  -> signed URL
   |-- serves http://127.0.0.1:<port>/voice.html  (page gets only the signed URL/token)
   |-- local WebSocket to the page: tool calls in, results out
   |-- owns SquadCommandRouter + createSquadTools(router) (agent/squad-*.cjs)
   |-- later: game snapshots + executor from the bridge (NOT BUILT)
voice.html (browser, microphone)
   Conversation.startSession({signedUrl or conversationToken, clientTools: {
     get_squad_state, command_body, stop_body, stop_all  -> forwarded to the helper}})
```
- Text-only variant (no page, no microphone): the helper itself opens the raw WebSocket to the signed URL, sends `conversation_initiation_client_data` with `text_only: true`, answers `ping` with `pong`, answers each `client_tool_call` with `client_tool_result{tool_call_id, result: JSON string, is_error}`, and types commands with `user_message`. This is the first thing to run (with a fake executor), because it costs text messages, not voice minutes, and needs no game.
- Alpha/Omega voices: one agent with `supported_voices` labelled Alpha and Omega (INFERRED to suffice for "pseudo voice interaction"); a second session (orchestrator plus one per body, as the owner floated) is allowed by concurrency but would need its own input channel; recommended only after one session works.
- The key file path must be listed in `.gitignore` or sit outside the repository (the repository's .gitignore does not cover it today: READ .gitignore lists downloads/, runtime/, logs/, upstream/, bin/, obj/, __pycache__/ only). The helper must refuse to start if the key file is inside the repo, and must never echo it in logs or errors.
- What is missing on the game side (unchanged, READ SQUAD-SOCKET.md:119-124): snapshots from the real game and an executor that writes one body's own input. Until those exist, a voice session can only command the offline router with a fake executor. The original game had no third body and no agent command path; this voice layer is new design on top of recovered behaviour, not recovered code (INFERRED from SQUAD-SOCKET.md:128-129).

### Steps that touch the owner's account (each needs the owner's explicit yes, every time)
| Step | Creates something | Spends |
|---|---|---|
| Creating the API key (owner does it in the dashboard; scope to agents + TTS, credit limit, optional IP allowlist, expiry) | yes (owner) | no |
| `POST /v1/convai/tools` x4 | 4 tools | no (INFERRED) |
| `POST /v1/convai/agents/create` / `PATCH` | agent / new version | no (INFERRED) |
| `GET get-signed-url` / `token` | conversation slot | no by itself (INFERRED) |
| Any session (text) | conversation record | $0.010 per message + LLM (READ pricing page; ambiguous) |
| Any session (voice) | conversation record | $0.08/min beyond included + LLM |
| Agent tests / simulation runs | test objects | not stated |
| TTS call-outs | none | credits per character |
| `GET /v1/convai/agents` (list) | no | no |

### Sizes (estimates)
- Helper + text-only raw WebSocket client + fake executor: about half a day of work, depends on the ElevenLabs schema accepting squad-tools' definitions as they are.
- Voice page with `@elevenlabs/client`: a few hours more; depends on loading the SDK in a local page (bundle or CDN) and the microphone permission in the chosen browser.
- Real game commands: depend entirely on the not-built executor and snapshots; not estimable from the voice side.

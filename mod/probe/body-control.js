// PROBE WITH TRIALS, for one unattended test session only (bodyctl1). Not part of any build and not
// a step of any setup. Terms: tools/pending/command/probe1/terms.md. Never with a player at the controls.
//
// The question: can a body the player is not in be made to move, look and shoot by the game's own AI
// controller, and does everything come back as it was? The original game never moved a player's second
// body (MEASURED logs/match-combat-facts-1-codexmatch1203q.json: every uncontrolled body had velocity 0),
// so this is new behaviour built from the game's parts. A reading "did not move" is a valid result.
//
// Bodies are named by the order of the player state's AvatarStates: alpha, beta, omega (READ
// mod/three-body-presentation.js 226-232). One global: global.bodyControl. One AI controller is spawned
// for the whole session (at the first trial) and destroyed by the word 'release'.
//
// WHAT EACH WORD CHANGES IN THE GAME'S STATE (and how it is undone):
//   facts      nothing (reads; keeps the start readings as the baseline).
//   move-a     spawns one AI controller of the range dummy's own controller class (only if none is held
//              yet) and stops its logic; beta: possessed by it, one move request toward a point about
//              300 cm along the game's navigation path to the dummy; position at every look (16 ms) for
//              3 s; then by itself: StopMovement, UnPossess, and the body's owner and Pawn.PlayerState put
//              back where they differ from before. Left changed: beta's place and facing (not put back).
//   move-b     as move-a, with beta's Role set to 3 before possession and put back to the value read
//              before right after the UnPossess (read back).
//   move-c     as move-a (role as is) if A moved beta, else as move-b if B moved it; on omega. Skipped,
//              with its rule, when neither moved.
//   hold       beta possessed again (in C's way, else role as is) and held for D, E and F; the hold lets
//              go by itself after 40 s (deadline inside the game). F: reads only.
//   look       D: the controller's focal point set (K2_SetFocalPoint) to the dummy's chest; yaw and pitch
//              read at every look for 2 s. Undone by K2_ClearFocus at 'unhold'.
//   shoot      E: one call of the AI controller's own shot routine (the one the game's BotShootEnemy task
//              calls); the gun's clip and trigger read for 2 s. NOT undone: one round of beta's clip.
//   unhold     clears the focus, StopMovement, UnPossess, role and owner and Pawn.PlayerState put back.
//   release    lets go of everything this file holds (timers, a hold, a running trial), then removes the
//              controller it spawned: the game mode's own DestroyBot if callable, else K2_DestroyActor;
//              then, if its player state is still in the game state's player array, K2_DestroyActor on it.
//              Reports what is left.
//   who-<n>    nothing (which controller holds which body; each body's owner and pawn player state; the next
//              uncontrolled body; the AI controller count and NumBots).
//   (A move request the game refuses reads 'move refused'; a look of a move trial that throws ends the trial,
//    lets go and halts. G sends no input while the probe's controller still holds a body.)
//   swap-<n>   G: the game's swap input (UseDualitySwap, pressed 60 ms) by the engine's test input, as
//              mod/probe/through-gate.js 92 sends it; who is in control at every look for 3 s.
//   puck       G: the puck input (DualityEquipment 60 ms, then Fire 70 ms 1.1 s later), as
//              mod/probe/through-gate.js 90-91; the redeploy and the bodies' places for 5 s. Moves a body.
//   final      nothing (reads, compared with the baseline).
//   report-a, report-b, report-c, report-d, report-e, report-swap-<n>, report-puck: nothing (records).
//
// A trial stops and everything is released at the first fault that leaves a body in an unknown state
// (a controller left on it, a role not back, the player's own body changed, a release step that threw);
// every later trial word then answers "halted" and does nothing. Every call goes through need(): a
// routine that is not there is reported by name and the trial is skipped, never passed silently.
//
// Routines and where they were read or measured (labels as in the terms):
//   SpawnActorFromClass (LibSpectreGameplay)  bundle 10606, 38413; spawned this class in rangefacts1
//   Possess, UnPossess, StopMovement, MoveToLocation, GetMoveStatus, StopLogic, K2_DestroyActor
//                                             called on this class in rangefacts1 (feel-rangefacts1-script-6/7)
//   K2_SetFocalPoint, K2_ClearFocus           present on the dummy's controller (codexdiag1203c
//                                             bot-control-facts surfaces); never called before this
//   '^AAUPoB9NhwxFxvBLyyiwUupgv'              the SpectreAIController routine BotShootEnemy_C calls
//                                             (logs/bot-combat-blueprints-codexbot1203d.json); one call on
//                                             the dummy's controller spent one round (codexgrant1203j)
//   DestroyBot (the game mode)                bundle 50454 (the game mode removes a bot controller)
//   FindPathToLocationSynchronously           mod/probe/through-gate.js 23
//   test input ('^AAgNh6FqdtXuHkP3IqNE87lBE') mod/probe/through-gate.js 20, 35
//   Role (property write)                     mod/configure-native-local.js 21-23 (STAND-IN, named)
(function () {
    if (typeof GWorld === 'undefined') return 'Aux';
    const word = String(global.scriptStageWord || 'facts');
    global.scriptStageWord = undefined;
    const VERSION = 1, PROBE = 'body-control', MAX_REPLY = 40000;
    const LOOK_MS = 16, TRIAL_MS = 3000, TRIAL_CAP_MS = 8000, HOLD_MS = 40000, FOCUS_MS = 2000, SHOT_MS = 2000;
    const SWAP_MS = 3000, PUCK_MS = 5000, MAX_ROWS = 260, GOAL_CM = 300, MIN_PATH_CM = 150;
    const MOVED_CM = 100, STIRRED_CM = 20;
    const NAMES = ['alpha', 'beta', 'omega'];
    const SHOT_KEY = '^AAUPoB9NhwxFxvBLyyiwUupgv', INPUT_KEY = '^AAgNh6FqdtXuHkP3IqNE87lBE';
    const say = v => { let s; try { s = JSON.stringify(v); } catch (e) { return '{"error":"ERROR: reply not serializable"}'; }
        return s.length > MAX_REPLY ? JSON.stringify({ probe: PROBE, word, error: 'ERROR: reply exceeded bound', characters: s.length }) : s; };
    const text = e => { try { return String(e).slice(0, 160); } catch (x) { return 'error without text'; } };
    // A refusal by this file's own rule (the trial is 'skipped'), told apart from a failure by its message.
    const SKIP = /^(missing routine|halted|the player is in|no range dummy|no valid navigation|the navigation path|a body is already held)/;
    const skipped = e => SKIP.test(read(() => String(e && e.message !== undefined ? e.message : e), ''));
    const read = (f, fallback) => { try { const v = f(); return v === undefined ? null : v; } catch (e) { return fallback === undefined ? null : fallback; } };
    const name = o => o ? read(() => String(o).slice(0, 100), 'unreadable') : 'none';
    const vec = v => v ? [Math.round(v.X), Math.round(v.Y), Math.round(v.Z)] : null;
    const round = x => typeof x === 'number' ? Math.round(x * 10) / 10 : null;
    // A routine by name: a data property that is a function, found on the object or its prototypes.
    // Returns null when it is not there; callers report the label and do not go on.
    function need(object, key) {
        if (!object) return null;
        let o = object;
        for (let depth = 0; o && depth < 10; depth++) {
            const d = read(() => Object.getOwnPropertyDescriptor(o, key));
            if (d) return !d.get && !d.set && typeof d.value === 'function' ? d.value : null;
            o = read(() => Object.getPrototypeOf(o));
        }
        const v = read(() => object[key]);
        return typeof v === 'function' ? v : null;
    }
    function call(object, key, label, args) {
        const f = need(object, key);
        if (!f) throw Error('missing routine: ' + label);
        return f.apply(object, args || []);
    }
    const existing = global.bodyControl;
    const pc = typeof LocalRangeController === 'undefined' ? null : LocalRangeController;

    // ---- the world and the bodies
    function scoped(st) {
        return !!st && GWorld === st.world && LocalRangeController === st.pc &&
            read(() => LibJavascript.GetNetMode(GWorld)) === 0 && !global.Merged;
    }
    function roster(ps) {
        const states = Array.from(ps.AvatarStates);
        return states.map((s, i) => ({ name: NAMES[i] || ('body-' + i), state: s, pawn: read(() => s.getPawn()) }));
    }
    function charges(state) {
        return ['getPrimaryEquipment', 'getSecondaryEquipment', 'getTertiaryEquipment'].map(k => read(() => {
            const it = state[k](); return it ? it.GetItemCount() : null; }));
    }
    function gun(pawn) {
        const item = read(() => pawn.GetPrimaryEquippedItem());
        const g = item && typeof ASpectreWeapon !== 'undefined' ? read(() => ASpectreWeapon.Cast(item)) : null;
        return { item: name(item), firearm: !!g, clip: g ? read(() => g.GetCurrentAmmoInClip()) : null,
            total: g ? read(() => g.GetCurrentAmmo()) : null, firing: read(() => pawn.IsFiring()) };
    }
    function aiList() {
        const k = typeof AAIController !== 'undefined' ? AAIController : null;
        if (!k) return null;
        return read(() => Array.from(LibGameplay.GetAllActorsOfClass(GWorld, k).OutActors), null);
    }
    function playerArray() {
        return read(() => Array.from((LibGameplay.GetGameMode(GWorld).GameState || LibGameplay.GetGameState(GWorld)).PlayerArray));
    }
    function findDummy() {
        const k = typeof ASpectrePlayerPawn !== 'undefined' ? ASpectrePlayerPawn : AActor;
        const all = read(() => Array.from(LibGameplay.GetAllActorsOfClass(GWorld, k).OutActors), []) || [];
        return all.find(a => /ShootingRange_Dummy/.test(name(a))) || null;
    }
    function bodyFacts(st, b) {
        const p = b.pawn;
        return { body: b.name, pawn: name(p), 'player-in': read(() => st.pc.K2_GetPawn() === p) ? 1 : 0,
            role: read(() => p.GetLocalRole()), controller: name(read(() => p.Controller)),
            'controller-is': whoHolds(st, p), 'pawn-player-state': name(read(() => p.PlayerState)),
            'owning-player-state-is-player': read(() => p.GetOwningPlayerState() === st.ps) ? 1 : 0,
            'avatar-player-state-is-player': read(() => b.state.getPlayerState() === st.ps) ? 1 : 0,
            alive: read(() => p.IsAlive()), at: read(() => vec(p.K2_GetActorLocation())),
            yaw: read(() => Math.round(p.K2_GetActorRotation().Yaw)), charges: charges(b.state), gun: gun(p),
            input: name(read(() => p.FixedTickInputProxy.FixedTickInput)) };
    }
    function whoHolds(st, p) {
        const c = read(() => p.Controller);
        if (!c) return 'none';
        if (c === st.pc) return 'player';
        if (st.ai && c === st.ai) return 'probe-ai';
        return 'other';
    }
    function worldFacts(st) {
        const ais = aiList(), arr = playerArray();
        return { bodies: st.bodies.map(b => bodyFacts(st, b)), 'player-body': nameOf(st, read(() => st.pc.K2_GetPawn())),
            'next-uncontrolled': nameOf(st, read(() => st.ps.GetNextUncontrolledAvatar())),
            'ai-controllers': ais ? ais.length : null, 'ai-controller-names': ais ? ais.slice(0, 6).map(name) : null,
            'player-array': arr ? arr.length : null, 'num-bots': read(() => LibGameplay.GetGameMode(GWorld).NumBots),
            money: read(() => st.ps.GetMoney()), spendable: read(() => st.ps.GetSpendableAmountMoney()),
            sponsor: name(read(() => st.ps.GetSponsor())), 'max-avatars': read(() => LibGameplay.GetGameState(GWorld).GetMaxAvatarsPerPlayer()),
            dummy: name(st.dummy), 'dummy-at': read(() => vec(st.dummy.K2_GetActorLocation())),
            'probe-ai': st.ai ? name(st.ai) : 'none' };
    }
    function nameOf(st, pawn) {
        if (!pawn) return 'none';
        const b = st.bodies.find(x => x.pawn === pawn);
        return b ? b.name : 'other: ' + name(pawn);
    }

    // ---- the controller and one possession
    function fault(st, why) {
        if (!st.halted) st.halted = String(why).slice(0, 160);
        st.faults.push(String(why).slice(0, 160));
    }
    function ensureController(st, rec) {
        if (st.ai) return st.ai;
        if (st.destroyed) throw Error('the controller was already removed by release');
        const dctrl = read(() => st.dummy.Controller);
        if (!dctrl) throw Error('the dummy has no controller to take the class from');
        const k = read(() => dctrl.GetClass());
        if (!k || !/BP_Spectre_AIController_Dummy_C/.test(name(k)))
            throw Error('the dummy controller class is not BP_Spectre_AIController_Dummy_C: ' + name(k));
        const spawn = need(LibSpectreGameplay, 'SpawnActorFromClass');
        if (!spawn) throw Error('missing routine: spawn-actor-from-class');
        const ai = spawn.call(LibSpectreGameplay, GWorld, k, st.bodies[1].pawn.GetTransform()) || null;
        if (!ai) throw Error('the spawn returned nothing');
        st.ai = ai; st.aiState = read(() => ai.PlayerState);
        rec.steps.push('spawned ' + name(ai) + ' with player state ' + name(st.aiState));
        for (const [key, label] of [['Possess', 'possess'], ['UnPossess', 'unpossess'], ['StopMovement', 'stop-movement'],
            ['MoveToLocation', 'move-to-location'], ['GetMoveStatus', 'get-move-status'], ['StopLogic', 'stop-logic'],
            ['K2_DestroyActor', 'destroy-actor'], ['K2_GetPawn', 'get-pawn']])
            if (!need(ai, key)) st.missing.push(label);
        if (st.missing.length) throw Error('missing routine on the controller: ' + st.missing.join(', '));
        call(ai, 'StopLogic', 'stop-logic', ['body-control']);
        return ai;
    }
    // Takes body b with the probe's controller. mode: 'as-is' or 'role-3'. Throws on any refusal, after
    // undoing what it did. Returns the record of what was changed (for letGo).
    function take(st, b, mode, rec) {
        const p = b.pawn;
        if (st.halted) throw Error('halted: ' + st.halted);
        if (st.holding) throw Error('a body is already held: ' + st.holding.body.name);
        if (read(() => st.pc.K2_GetPawn()) === p) throw Error('the player is in ' + b.name + ': it is never taken');
        if (read(() => p.IsAlive()) !== true) throw Error(b.name + ' is not alive');
        if (read(() => p.Controller)) throw Error(b.name + ' has a controller: ' + name(read(() => p.Controller)));
        if (read(() => p.FixedTickInputProxy.FixedTickInput)) throw Error(b.name + ' holds an input');
        const ai = ensureController(st, rec);
        if (read(() => ai.K2_GetPawn())) throw Error('the probe controller already holds ' + name(read(() => ai.K2_GetPawn())));
        const h = { body: b, mode, player: read(() => st.pc.K2_GetPawn()), roleBefore: read(() => p.GetLocalRole()),
            ownerBefore: read(() => p.GetOwner()), stateBefore: read(() => p.PlayerState), roleSet: false, focus: false };
        if (mode === 'role-3') {
            p.Role = 3; h.roleSet = true;
            rec.steps.push('role ' + h.roleBefore + ' -> ' + read(() => p.GetLocalRole()));
            if (read(() => p.GetLocalRole()) !== 3) { p.Role = h.roleBefore; throw Error('the role did not read 3 after the write'); }
        }
        st.holding = h;
        try {
            call(ai, 'Possess', 'possess', [p]);
            call(ai, 'StopLogic', 'stop-logic', ['body-control']);
        } catch (e) { rec.steps.push('possess threw: ' + text(e)); letGo(st, 'possession failed', rec); throw e; }
        if (read(() => p.Controller) !== ai) { letGo(st, 'not possessed', rec); throw Error(b.name + ' was not possessed'); }
        if (read(() => st.pc.K2_GetPawn()) !== h.player) { letGo(st, 'the player body changed', rec); throw Error('the player body changed at possession'); }
        rec.steps.push('possessed ' + b.name + ' (' + mode + ')');
        return h;
    }
    // Lets go of the held body; never throws. Returns a check of the body after.
    function letGo(st, why, rec) {
        const h = st.holding;
        if (!h) return null;
        const p = h.body.pawn, ai = st.ai, steps = [];
        const s = (label, f) => { try { f(); steps.push(label + ':1'); } catch (e) { steps.push(label + ':0 ' + text(e)); st.releaseErrors.push(label + ': ' + text(e)); } };
        if (h.focus) s('clear-focus', () => call(ai, 'K2_ClearFocus', 'clear-focus'));
        if (read(() => p.Controller) === ai) {
            s('stop-movement', () => call(ai, 'StopMovement', 'stop-movement'));
            s('unpossess', () => call(ai, 'UnPossess', 'unpossess'));
        }
        if (h.roleSet && read(() => p.GetLocalRole()) !== h.roleBefore) s('role-put-back', () => { p.Role = h.roleBefore; });
        if (read(() => p.GetOwner()) !== h.ownerBefore) s('owner-put-back', () => call(p, 'SetOwner', 'set-owner', [h.ownerBefore]));
        if (read(() => p.PlayerState) !== h.stateBefore) s('pawn-player-state-put-back', () => { p.PlayerState = h.stateBefore; });
        st.holding = null;
        const check = { why: String(why).slice(0, 60), steps, 'no-controller': read(() => p.Controller) ? 0 : 1,
            'role-as-before': read(() => p.GetLocalRole()) === h.roleBefore ? 1 : 0, role: read(() => p.GetLocalRole()),
            'player-same-body': read(() => st.pc.K2_GetPawn()) === h.player ? 1 : 0,
            'owner-as-before': read(() => p.GetOwner()) === h.ownerBefore ? 1 : 0,
            'pawn-player-state-as-before': read(() => p.PlayerState) === h.stateBefore ? 1 : 0,
            'controller-holds-nothing': ai && read(() => ai.K2_GetPawn()) ? 0 : 1, alive: read(() => p.IsAlive()) === true ? 1 : 0 };
        check.clean = check['no-controller'] && check['role-as-before'] && check['player-same-body'] && check['owner-as-before'] &&
            check['pawn-player-state-as-before'] && check['controller-holds-nothing'] && check.alive && !steps.some(x => /:0/.test(x)) ? 1 : 0;
        if (!check.clean) fault(st, 'release of ' + h.body.name + ' not clean (' + why + ')');
        if (rec) rec.release = check;
        return check;
    }
    function clearTimers(st) {
        for (const t of st.timers.splice(0)) { try { clearInterval(t); } catch (e) {} try { clearTimeout(t); } catch (e) {} }
    }
    // Every watcher stops its own timer when it is done (so 'final' can read that none is left).
    function every(st, ms, f) {
        let t = null;
        const stop = () => { try { clearInterval(t); } catch (e) {} const i = st.timers.indexOf(t); if (i >= 0) st.timers.splice(i, 1); };
        t = setInterval(() => { try { f(stop); } catch (e) { st.errors.push(text(e)); stop(); } }, ms);
        st.timers.push(t); return t;
    }
    function after(st, ms, f) {
        let t = null;
        t = setTimeout(() => { const i = st.timers.indexOf(t); if (i >= 0) st.timers.splice(i, 1); try { f(); } catch (e) { st.errors.push(text(e)); } }, ms);
        st.timers.push(t); return t;
    }

    // ---- moves: positions decide, never the velocity (rangefacts1: speed 171 read while the place stood still)
    function judgeMove(rows, goal) {
        if (!rows.length) return { letter: 'not read', rows: 0 };
        const f = rows[0], l = rows[rows.length - 1];
        let max = 0, fast = 0;
        for (const r of rows) max = Math.max(max, Math.hypot(r[1] - f[1], r[2] - f[2]));
        for (let i = 0, j = 0; i < rows.length; i++) {
            while (j < rows.length && rows[j][0] - rows[i][0] < 250) j++;
            if (j < rows.length) fast = Math.max(fast, Math.hypot(rows[j][1] - rows[i][1], rows[j][2] - rows[i][2]) * 1000 / (rows[j][0] - rows[i][0]));
        }
        const out = { rows: rows.length, 'max-from-start-cm': Math.round(max), 'end-from-start-cm': Math.round(Math.hypot(l[1] - f[1], l[2] - f[2])),
            'top-speed-cm-s': Math.round(fast), 'end-to-goal-cm': goal ? Math.round(Math.hypot(l[1] - goal.X, l[2] - goal.Y)) : null,
            'max-velocity-read': Math.max(0, ...rows.map(r => typeof r[4] === 'number' ? r[4] : 0)) };
        out.letter = max >= MOVED_CM ? 'moved' : max >= STIRRED_CM ? 'stirred' : 'did not move';
        return out;
    }
    function goalFor(st, p) {
        const from = p.K2_GetActorLocation(), to = st.dummy.K2_GetActorLocation();
        const path = UNavigationSystemV1.FindPathToLocationSynchronously(GWorld, from, to, p, null);
        if (!path || !path.IsValid()) throw Error('no valid navigation path from the body');
        const pts = JSON.parse(JSON.stringify(path.PathPoints)).map(q => ({ X: q.X, Y: q.Y, Z: q.Z }));
        let length = 0;
        for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i].X - pts[i - 1].X, pts[i].Y - pts[i - 1].Y);
        if (pts.length < 2 || length < MIN_PATH_CM) throw Error('the navigation path is too short (' + Math.round(length) + ' cm)');
        let left = Math.min(GOAL_CM, length), goal = null;
        for (let i = 1; i < pts.length && !goal; i++) {
            const a = pts[i - 1], b = pts[i], seg = Math.hypot(b.X - a.X, b.Y - a.Y);
            if (seg >= left || i === pts.length - 1) { const t = seg > 0 ? Math.min(1, left / seg) : 1; goal = { X: a.X + (b.X - a.X) * t, Y: a.Y + (b.Y - a.Y) * t, Z: a.Z + (b.Z - a.Z) * t }; }
            else left -= seg;
        }
        return { goal, path: { points: pts.length, 'length-cm': Math.round(length), partial: read(() => path.IsPartial()) ? 1 : 0 } };
    }
    function startTrial(st, label, bodyName, mode) {
        const rec = { trial: label, body: bodyName, mode, state: 'starting', steps: [], rows: [], errors: [] };
        st.trials[label] = rec;
        const b = st.bodies.find(x => x.name === bodyName);
        try {
            if (!st.dummy) throw Error('no range dummy: no goal');
            const g = goalFor(st, b.pawn);
            rec.goal = vec(g.goal); rec.path = g.path; rec.before = bodyFacts(st, b);
            const h = take(st, b, mode, rec);
            const ai = st.ai, began = Date.now();
            rec['move-code'] = call(ai, 'MoveToLocation', 'move-to-location', [g.goal, 50, true, true, true, false, null, true]);
            rec.during = bodyFacts(st, b);
            rec['player-array-during'] = (playerArray() || []).length;
            const sample = () => {
                const v = b.pawn.K2_GetActorLocation(), u = read(() => b.pawn.GetVelocity());
                rec.rows.push([Date.now() - began, Math.round(v.X), Math.round(v.Y), Math.round(v.Z), u ? Math.round(Math.hypot(u.X, u.Y)) : null,
                    read(() => call(ai, 'GetMoveStatus', 'get-move-status'), 'error'), read(() => b.pawn.Controller === ai) ? 1 : 0]);
            };
            sample();
            if (typeof rec['move-code'] !== 'number' || rec['move-code'] === 0) { finishTrial(st, rec, 'move refused'); return rec; }
            rec.state = 'moving';
            every(st, LOOK_MS, () => {
                if (rec.state !== 'moving') return;
                if (!scoped(st)) { rec.state = 'world left'; clearTimers(st); return; }
                // A look that throws must not leave the body held with no watcher: it ends the trial and halts.
                try {
                    const ms = Date.now() - began;
                    if (read(() => st.pc.K2_GetPawn()) !== h.player) { finishTrial(st, rec, 'the player body changed'); return; }
                    if (rec.rows.length < MAX_ROWS) sample();
                    if (ms >= TRIAL_MS || ms >= TRIAL_CAP_MS) finishTrial(st, rec, '3 s recorded');
                } catch (e) { rec.errors.push('watcher: ' + text(e)); fault(st, 'the move watcher threw'); finishTrial(st, rec, 'watcher error'); }
            });
        } catch (e) {
            rec.errors.push(text(e));
            if (st.holding) letGo(st, 'error', rec);
            rec.state = skipped(e) ? 'skipped' : 'failed';
            rec.why = text(e);
        }
        return rec;
    }
    function finishTrial(st, rec, why) {
        clearTimers(st);
        rec.state = 'done'; rec.ended = why;
        letGo(st, why, rec);
        rec.judged = judgeMove(rec.rows, rec.goal ? { X: rec.goal[0], Y: rec.goal[1] } : null);
        // A move request the game refused is its own reading, never "did not move".
        if (why === 'move refused') rec.judged.letter = 'move refused';
        rec.after = bodyFacts(st, st.bodies.find(x => x.name === rec.body));
    }
    function moveLetter(rec) { return rec && rec.judged ? rec.judged.letter : null; }
    function chosenMode(st) {
        if (moveLetter(st.trials.a) === 'moved') return 'as-is';
        if (moveLetter(st.trials.b) === 'moved') return 'role-3';
        return null;
    }

    // ---- reports
    function trialReport(st, label) {
        const r = st.trials[label];
        if (!r) return { trial: label, state: 'not run' };
        const out = Object.assign({}, r);
        out.rows = (r.rows || []).slice();
        return out;
    }
    function head(st) { return { probe: PROBE, version: VERSION, word, halted: st ? st.halted || null : null, faults: st ? st.faults.slice(0, 8) : [] }; }

    try {
        // ---- facts: the baseline (once per range entry)
        if (word === 'facts') {
            if (read(() => LibJavascript.GetNetMode(GWorld)) !== 0 || !pc || !String(pc).includes('ShootingRangeController') || global.Merged)
                return say({ probe: PROBE, version: VERSION, word, error: 'ERROR: the standalone range is required' });
            if (existing && existing.world === GWorld) return say(Object.assign(head(existing), { error: 'ERROR: facts already read in this range entry' }));
            if (existing && existing.ai && existing.world !== GWorld) existing.timers && clearTimers(existing);
            const ps = pc.PlayerState;
            const st = { world: GWorld, pc, ps, bodies: roster(ps), dummy: findDummy(), ai: null, aiState: null, holding: null,
                trials: {}, timers: [], faults: [], errors: [], releaseErrors: [], missing: [], halted: null, destroyed: false,
                released: null, swaps: {}, puck: null, who: {} };
            if (st.bodies.length !== 3 || st.bodies.some(b => !b.pawn)) return say({ probe: PROBE, version: VERSION, word, error: 'ERROR: three bodies are required', bodies: st.bodies.length });
            global.bodyControl = st;
            st.baseline = worldFacts(st);
            return say(Object.assign(head(st), { baseline: st.baseline }));
        }
        const st = existing;
        if (!st || !scoped(st)) return say({ probe: PROBE, version: VERSION, word, error: 'ERROR: facts not read in this range entry' });
        let m;
        if ((m = /^move-([abc])$/.exec(word))) {
            const t = m[1];
            if (st.trials[t]) return say(Object.assign(head(st), { error: 'ERROR: trial ' + t + ' already run' }));
            if (st.halted) { st.trials[t] = { trial: t, state: 'halted', why: st.halted }; return say(Object.assign(head(st), { trial: st.trials[t] })); }
            if (st.released) return say(Object.assign(head(st), { error: 'ERROR: released already; no trial after release' }));
            if (Object.values(st.trials).some(r => r.state === 'moving')) return say(Object.assign(head(st), { error: 'ERROR: a trial is still moving' }));
            let body = 'beta', mode = t === 'b' ? 'role-3' : 'as-is';
            if (t === 'c') {
                mode = chosenMode(st); body = 'omega';
                if (!mode) { st.trials.c = { trial: 'c', body, state: 'skipped', why: 'by the rule: neither A nor B moved beta (A ' + moveLetter(st.trials.a) + ', B ' + moveLetter(st.trials.b) + ')' };
                    return say(Object.assign(head(st), { trial: st.trials.c })); }
            }
            const rec = startTrial(st, t, body, mode);
            return say(Object.assign(head(st), { trial: { trial: rec.trial, body: rec.body, mode: rec.mode, state: rec.state, why: rec.why || null,
                'move-code': rec['move-code'] === undefined ? null : rec['move-code'], goal: rec.goal || null, path: rec.path || null, steps: rec.steps, errors: rec.errors } }));
        }
        if ((m = /^report-([abcde])$/.exec(word))) {
            const t = m[1];
            if (t === 'd' || t === 'e') return say(Object.assign(head(st), { trial: st.trials[t] || { trial: t, state: 'not run' } }));
            return say(Object.assign(head(st), { trial: trialReport(st, t) }));
        }
        if (word === 'hold') {
            if (st.trials.f) return say(Object.assign(head(st), { error: 'ERROR: hold already used' }));
            const mode = chosenMode(st) || 'as-is', b = st.bodies[1];
            const rec = st.trials.f = { trial: 'f', body: b.name, mode, state: 'starting', steps: [], errors: [] };
            if (st.halted) { rec.state = 'halted'; rec.why = st.halted; return say(Object.assign(head(st), { trial: rec })); }
            if (st.released) { rec.state = 'skipped'; rec.why = 'released already'; return say(Object.assign(head(st), { trial: rec })); }
            try {
                rec.before = bodyFacts(st, b);
                take(st, b, mode, rec);
                const h = st.holding;
                after(st, HOLD_MS, () => { if (st.holding === h) { rec.deadline = 'the hold let go by its deadline'; letGo(st, 'deadline', rec); rec.state = 'released by deadline'; } });
                const ais = st.ai, aps = read(() => ais.PlayerState);
                rec.during = bodyFacts(st, b);
                rec.f = { 'pawn-player-state-is-player': read(() => b.pawn.PlayerState === st.ps) ? 1 : 0,
                    'pawn-player-state-is-ai': read(() => b.pawn.PlayerState === aps) ? 1 : 0,
                    'owning-player-state-is-player': rec.during['owning-player-state-is-player'],
                    'avatar-player-state-is-player': rec.during['avatar-player-state-is-player'],
                    'charges-before': rec.before.charges, 'charges-during': rec.during.charges,
                    'player-money': read(() => st.ps.GetMoney()), 'player-money-at-start': st.baseline.money,
                    'ai-money': read(() => aps.GetMoney()), 'player-sponsor': name(read(() => st.ps.GetSponsor())),
                    'player-sponsor-at-start': st.baseline.sponsor, 'ai-sponsor': name(read(() => aps.GetSponsor())),
                    'player-array': (playerArray() || []).length, 'num-bots': read(() => LibGameplay.GetGameMode(GWorld).NumBots) };
                const f = rec.f;
                f.kept = f['owning-player-state-is-player'] && f['avatar-player-state-is-player'] && f['player-money'] === f['player-money-at-start'] &&
                    f['player-sponsor'] === f['player-sponsor-at-start'] && JSON.stringify(f['charges-before']) === JSON.stringify(f['charges-during']) ? 1 : 0;
                rec.state = 'holding';
            } catch (e) { rec.errors.push(text(e)); rec.state = skipped(e) ? 'skipped' : 'failed'; rec.why = text(e); if (st.holding) letGo(st, 'error', rec); }
            return say(Object.assign(head(st), { trial: rec }));
        }
        if (word === 'look') {
            const rec = st.trials.d = { trial: 'd', state: 'starting', rows: [], errors: [] };
            const h = st.holding;
            if (!h) { rec.state = 'skipped'; rec.why = 'no body held (the hold did not take)'; return say(Object.assign(head(st), { trial: rec })); }
            if (!need(st.ai, 'K2_SetFocalPoint') || !need(st.ai, 'K2_ClearFocus')) {
                rec.state = 'skipped'; rec.why = 'missing routine: set-focal-point or clear-focus (not established)'; return say(Object.assign(head(st), { trial: rec })); }
            const p = h.body.pawn, ai = st.ai;
            const eye = read(() => p.K2_GetActorLocation());
            const target = st.dummy ? read(() => { const v = st.dummy.K2_GetActorLocation(); v.Z += 35; return v; }) : null;
            if (!eye || !target) { rec.state = 'skipped'; rec.why = 'no dummy point to look at'; return say(Object.assign(head(st), { trial: rec })); }
            rec.target = vec(target);
            rec['wanted-yaw'] = Math.round(Math.atan2(target.Y - eye.Y, target.X - eye.X) * 180 / Math.PI);
            const rot = () => { const a = read(() => p.K2_GetActorRotation()), c = read(() => ai.GetControlRotation());
                return [a ? round(a.Yaw) : null, c ? round(c.Yaw) : null, c ? round(c.Pitch) : null]; };
            rec.before = rot();
            const began = Date.now();
            try { call(ai, 'K2_SetFocalPoint', 'set-focal-point', [target]); h.focus = true; }
            catch (e) { rec.state = 'failed'; rec.why = text(e); fault(st, 'focus call threw'); letGo(st, 'focus call threw', rec); return say(Object.assign(head(st), { trial: rec })); }
            rec.state = 'looking';
            every(st, LOOK_MS, stop => {
                if (rec.state !== 'looking') { stop(); return; }
                const ms = Date.now() - began;
                if (st.holding !== h) { rec.state = 'done'; rec.ended = 'the hold ended'; stop(); return; }
                if (rec.rows.length < MAX_ROWS) rec.rows.push([ms].concat(rot()));
                if (ms >= FOCUS_MS) {
                    stop(); rec.state = 'done'; rec.ended = '2 s recorded'; rec.after = rot();
                    const off = (y) => y === null ? null : Math.round(Math.abs(((y - rec['wanted-yaw']) % 360 + 540) % 360 - 180));
                    rec['body-off-deg'] = off(rec.after[0]); rec['controller-off-deg'] = off(rec.after[1]);
                    rec.letter = rec['body-off-deg'] !== null && rec['body-off-deg'] <= 15 ? 'looked (body turned)' :
                        rec['controller-off-deg'] !== null && rec['controller-off-deg'] <= 15 ? 'looked (controller only)' : 'did not look';
                }
            });
            return say(Object.assign(head(st), { trial: { trial: 'd', state: rec.state, target: rec.target, 'wanted-yaw': rec['wanted-yaw'], before: rec.before } }));
        }
        if (word === 'shoot') {
            const rec = st.trials.e = { trial: 'e', state: 'starting', rows: [], errors: [] };
            const h = st.holding;
            if (!h) { rec.state = 'skipped'; rec.why = 'no body held'; return say(Object.assign(head(st), { trial: rec })); }
            const p = h.body.pawn, ai = st.ai;
            const item = read(() => p.GetPrimaryEquippedItem()), g = item && typeof ASpectreWeapon !== 'undefined' ? read(() => ASpectreWeapon.Cast(item)) : null;
            const why = !g ? 'the held body has no firearm in hand' : read(() => g.MyPawn) !== p ? 'the gun is not the held body\'s' :
                !(read(() => g.GetCurrentAmmoInClip()) > 0) ? 'the clip is empty' : read(() => p.IsFiring()) !== false ? 'the body is already firing' :
                !need(ai, SHOT_KEY) ? 'missing routine: the bot shot routine' : null;
            if (why) { rec.state = 'skipped'; rec.why = why; return say(Object.assign(head(st), { trial: rec })); }
            const clip = () => [read(() => g.GetCurrentAmmoInClip()), read(() => p.IsFiring()) ? 1 : 0, read(() => g.GetCurrentState())];
            rec.gun = name(g); rec.before = clip();
            const began = Date.now();
            try { call(ai, SHOT_KEY, 'bot-shot'); rec.calls = 1; }
            catch (e) { rec.state = 'failed'; rec.why = text(e); fault(st, 'the shot call threw'); letGo(st, 'shot call threw', rec); return say(Object.assign(head(st), { trial: rec })); }
            rec.immediate = clip(); rec.state = 'watching';
            every(st, 100, stop => {
                if (rec.state !== 'watching') { stop(); return; }
                const ms = Date.now() - began;
                if (rec.rows.length < 40) rec.rows.push([ms].concat(clip()));
                if (ms >= SHOT_MS) {
                    stop(); rec.state = 'done'; rec.after = clip();
                    rec.spent = typeof rec.before[0] === 'number' && typeof rec.after[0] === 'number' ? rec.before[0] - rec.after[0] : null;
                    rec.letter = rec.spent > 0 ? 'shot' : 'not shot';
                    if (rec.after[1]) { rec.letter += ', trigger still held'; fault(st, 'the trigger was still held 2 s after the shot'); letGo(st, 'trigger held', rec); }
                }
            });
            return say(Object.assign(head(st), { trial: { trial: 'e', state: rec.state, gun: rec.gun, before: rec.before, immediate: rec.immediate } }));
        }
        if (word === 'unhold') {
            const rec = st.trials.f;
            clearTimers(st);
            for (const t of ['d', 'e']) if (st.trials[t] && /^(looking|watching)$/.test(st.trials[t].state)) { st.trials[t].state = 'cut'; st.trials[t].ended = 'unhold came first'; }
            if (!st.holding) return say(Object.assign(head(st), { unhold: 'nothing held', trial: rec || null }));
            const check = letGo(st, 'unhold', rec);
            if (rec) { rec.after = bodyFacts(st, rec ? st.bodies.find(b => b.name === rec.body) : st.bodies[1]); rec.state = 'released'; }
            return say(Object.assign(head(st), { unhold: check, trial: rec }));
        }
        if (word === 'release') {
            if (st.released) return say(Object.assign(head(st), { error: 'ERROR: released already', released: st.released }));
            clearTimers(st);
            const r = st.released = { steps: [] };
            for (const t of Object.keys(st.trials)) if (/^(moving|looking|watching|holding|starting)$/.test(st.trials[t].state)) { st.trials[t].state = 'cut'; st.trials[t].ended = 'release'; }
            if (st.holding) r['let-go'] = letGo(st, 'release word', null);
            const ai = st.ai, aps = st.aiState;
            if (ai) {
                const listed = () => (aiList() || []).indexOf(ai) >= 0 && read(() => UJavascriptLibrary.IsPendingKill(ai)) !== true;
                r['controller-role'] = read(() => ai.GetLocalRole());
                if (read(() => ai.K2_GetPawn())) r.steps.push('the controller still holds ' + name(read(() => ai.K2_GetPawn())) + ': not removed');
                else {
                    const gm = read(() => LibGameplay.GetGameMode(GWorld));
                    if (need(gm, 'DestroyBot')) { try { call(gm, 'DestroyBot', 'destroy-bot', [ai]); r.steps.push('destroy-bot:1'); } catch (e) { r.steps.push('destroy-bot:0 ' + text(e)); } }
                    else r.steps.push('destroy-bot: missing routine');
                    if (listed()) { try { call(ai, 'K2_DestroyActor', 'destroy-actor'); r.steps.push('destroy-actor:1'); } catch (e) { r.steps.push('destroy-actor:0 ' + text(e)); } }
                    const arr = playerArray() || [];
                    if (aps && arr.indexOf(aps) >= 0 && read(() => UJavascriptLibrary.IsPendingKill(aps)) !== true) {
                        try { call(aps, 'K2_DestroyActor', 'destroy-actor'); r.steps.push('destroy-left-player-state:1'); } catch (e) { r.steps.push('destroy-left-player-state:0 ' + text(e)); } }
                }
                r['controller-left'] = listed() ? 1 : 0;
                r['ai-player-state-left'] = aps && (playerArray() || []).indexOf(aps) >= 0 ? 1 : 0;
                st.destroyed = true;
            } else { r['controller-left'] = 0; r['ai-player-state-left'] = 0; r.steps.push('no controller was spawned'); }
            r.now = worldFacts(st);
            r['ai-controllers-as-start'] = r.now['ai-controllers'] === st.baseline['ai-controllers'] ? 1 : 0;
            r['player-array-as-start'] = r.now['player-array'] === st.baseline['player-array'] ? 1 : 0;
            r['bodies-free'] = r.now.bodies.every(b => b['controller-is'] === 'none' || b['controller-is'] === 'player') ? 1 : 0;
            r['release-errors'] = st.releaseErrors.slice(0, 8);
            r.clean = !r['controller-left'] && !r['ai-player-state-left'] && r['ai-controllers-as-start'] && r['player-array-as-start'] && r['bodies-free'] && !st.releaseErrors.length ? 1 : 0;
            return say(Object.assign(head(st), { released: r }));
        }
        if ((m = /^who-(\d)$/.exec(word))) {
            const w = st.who[m[1]] = { 'player-body': nameOf(st, read(() => st.pc.K2_GetPawn())),
                bodies: st.bodies.map(b => ({ body: b.name, 'controller-is': whoHolds(st, b.pawn), role: read(() => b.pawn.GetLocalRole()), alive: read(() => b.pawn.IsAlive()),
                    'owner-is-player': read(() => b.pawn.GetOwner() === st.pc) ? 1 : 0, 'pawn-player-state': name(read(() => b.pawn.PlayerState)) })),
                'next-uncontrolled': nameOf(st, read(() => st.ps.GetNextUncontrolledAvatar())),
                'ai-controllers': (aiList() || []).length, 'num-bots': read(() => LibGameplay.GetGameMode(GWorld).NumBots) };
            w.one = w.bodies.filter(b => b['controller-is'] === 'player').length === 1 && w.bodies.every(b => b['controller-is'] === 'player' || b['controller-is'] === 'none') ? 1 : 0;
            return say(Object.assign(head(st), { who: w }));
        }
        if ((m = /^swap-(\d)$/.exec(word)) || word === 'puck') {
            const key = m ? m[1] : null;
            const rec = { state: 'starting', rows: [], errors: [] };
            if (key) { if (st.swaps[key]) return say(Object.assign(head(st), { error: 'ERROR: swap ' + key + ' already sent' })); st.swaps[key] = rec; }
            else { if (st.puck) return say(Object.assign(head(st), { error: 'ERROR: puck already sent' })); st.puck = rec; }
            if (!st.released) { rec.state = 'skipped'; rec.why = 'not released yet: G comes after release'; return say(Object.assign(head(st), { g: rec })); }
            if (st.holding) { rec.state = 'skipped'; rec.why = 'a body is held'; return say(Object.assign(head(st), { g: rec })); }
            // A release that was not clean can leave the probe's controller on a body: no input is sent then.
            if (st.ai && st.bodies.some(b => whoHolds(st, b.pawn) === 'probe-ai')) { rec.state = 'skipped'; rec.why = 'the probe controller still holds a body'; return say(Object.assign(head(st), { g: rec })); }
            const input = need(UMTInputBlueprintFunctionLibrary, INPUT_KEY);
            if (!input) { rec.state = 'skipped'; rec.why = 'missing routine: the engine test input'; return say(Object.assign(head(st), { g: rec })); }
            const tap = (action, ms) => { input.call(UMTInputBlueprintFunctionLibrary, st.pc, action, 0); after(st, ms, () => input.call(UMTInputBlueprintFunctionLibrary, st.pc, action, 1)); };
            const began = Date.now();
            rec.before = nameOf(st, read(() => st.pc.K2_GetPawn()));
            rec['at-before'] = st.bodies.map(b => read(() => vec(b.pawn.K2_GetActorLocation())));
            if (key) tap('UseDualitySwap', 60);
            else { tap('DualityEquipment', 60); after(st, 1100, () => tap('Fire', 70)); }
            rec.state = 'watching';
            let last = rec.before;
            every(st, key ? LOOK_MS : 100, stop => {
                if (rec.state !== 'watching') { stop(); return; }
                const ms = Date.now() - began, now = nameOf(st, read(() => st.pc.K2_GetPawn()));
                if (key) { if (now !== last && rec.rows.length < MAX_ROWS) rec.rows.push([ms, now]); last = now; }
                else if (rec.rows.length < 60) rec.rows.push([ms, now, read(() => st.ps.GetActiveRedeployActor()) ? 1 : 0].concat(st.bodies.map(b => read(() => vec(b.pawn.K2_GetActorLocation())))));
                if (ms >= (key ? SWAP_MS : PUCK_MS)) {
                    stop(); rec.state = 'done'; rec.after = now;
                    if (key) rec.letter = rec.after !== rec.before ? 'swapped (' + rec.before + ' -> ' + rec.after + ')' : 'no swap';
                    else {
                        const seen = rec.rows.some(r => r[2] === 1);
                        const moved = st.bodies.map((b, i) => { const a = rec['at-before'][i], z = read(() => vec(b.pawn.K2_GetActorLocation()));
                            return a && z ? Math.round(Math.hypot(z[0] - a[0], z[1] - a[1])) : null; });
                        rec['moved-cm'] = moved; rec['redeploy-seen'] = seen ? 1 : 0;
                        rec.letter = seen || moved.some(x => x !== null && x >= 100) ? 'puck thrown (a redeploy seen or a body moved)' : 'no redeploy seen, no body moved';
                    }
                }
            });
            return say(Object.assign(head(st), { g: { state: rec.state, before: rec.before } }));
        }
        if ((m = /^report-swap-(\d)$/.exec(word))) return say(Object.assign(head(st), { g: st.swaps[m[1]] || { state: 'not run' } }));
        if (word === 'report-puck') return say(Object.assign(head(st), { g: st.puck || { state: 'not run' } }));
        if (word === 'final') {
            const now = worldFacts(st), base = st.baseline;
            const c = {
                'same-bodies': now.bodies.every((b, i) => b.pawn === base.bodies[i].pawn) ? 1 : 0,
                'all-alive': now.bodies.every(b => b.alive === true) ? 1 : 0,
                'roles-as-start': now.bodies.every((b, i) => b.role === base.bodies[i].role) ? 1 : 0,
                'one-body-player-held': now.bodies.filter(b => b['controller-is'] === 'player').length === 1 ? 1 : 0,
                'others-free': now.bodies.every(b => b['controller-is'] === 'player' || b['controller-is'] === 'none') ? 1 : 0,
                'ai-controllers-as-start': now['ai-controllers'] === base['ai-controllers'] ? 1 : 0,
                'player-array-as-start': now['player-array'] === base['player-array'] ? 1 : 0,
                'num-bots-as-start': now['num-bots'] === base['num-bots'] ? 1 : 0,
                'money-as-start': now.money === base.money ? 1 : 0, 'sponsor-as-start': now.sponsor === base.sponsor ? 1 : 0,
                'owning-states-player': now.bodies.every(b => b['owning-player-state-is-player'] && b['avatar-player-state-is-player']) ? 1 : 0,
                'no-timers': st.timers.length === 0 ? 1 : 0, 'nothing-held': st.holding ? 0 : 1 };
            c['as-start'] = Object.keys(c).every(k => c[k] === 1) ? 1 : 0;
            return say(Object.assign(head(st), { final: c, now, letters: letters(st) }));
        }
        return say(Object.assign(head(st), { error: 'ERROR: unknown word' }));
    } catch (e) {
        try { if (existing && existing.holding) letGo(existing, 'error in word ' + word, null); } catch (x) {}
        return say({ probe: PROBE, version: VERSION, word, error: 'ERROR: ' + text(e) });
    }
    function letters(st) {
        const t = st.trials, L = r => r ? (r.judged ? r.judged.letter : r.letter || r.state) : 'not run';
        return { a: L(t.a), b: L(t.b), c: L(t.c), d: L(t.d), e: L(t.e), f: t.f && t.f.f ? (t.f.f.kept ? 'state kept' : 'state not kept') : (t.f ? t.f.state : 'not run'),
            released: st.released ? (st.released.clean ? 'released clean' : 'not released clean') : 'not released',
            swap: Object.keys(st.swaps).map(k => L(st.swaps[k])), puck: L(st.puck) };
    }
})();

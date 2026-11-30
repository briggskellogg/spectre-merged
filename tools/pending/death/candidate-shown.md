# The dying dummy shown: a client copy's Role (candidate, 2026-11-29, file-only)

Nothing was launched. Files: `mod/candidate/dummy-client-copy.js` (new), `tools/test-dummy-client-copy.cjs` (new),
`tools/pending/death/deathshow-runs.json` (new: runs `deathshow1`, `deathshow2`). No existing file was changed.
Scratch: `...\scratchpad\dummy-candidates\` (death-routine.txt, breaks.cjs).

## The reading under test (not measured)

The mesh's tick animates a mesh whose owner is Role 3 in a non-client game only by a fixed-tick step. Any other
mesh ticks with the frame's time every frame. On a real client a dying enemy is a Role-1 copy; here the dummy pawn
is Role 3. The candidate gives the dummy pawn Role 1 and lets the game's own code do the rest.

## Premises, checked before building (all hold)

1. **Where the Role lives.** READ `logs/range-properties.tsv` 42: Actor `Role`, offset 276 = 0x114, size 1.
   RemoteRole is line 35, offset 112 = 0x70. The values are numbers: the bundle compares `GetLocalRole() === 3`
   (READ, bundle 23560, 46606).
2. **The mesh tick reads it.**
   - READ image 0x30d3a0c..0x30d3a32: owner = mesh+0xa8. When the owner is present, its +0x114 is >= 3 and
     0x55e00b0() != 3, then dil = 0.
     - That branch (0x30d3a48..0x30d3a61) calls the parent tick 0x57946a0 only with mesh+0x1028 as the step, and
       sets +0x1028 to 0.
     - When +0x1028 is 0, it goes to 0x30d3a90, where dil = 0 skips the call.
   - Otherwise (0x30d3a39..0x30d3a46, 0x30d3a95..0x30d3aa1) it calls the parent tick with the frame's time:
     - at once if 0x30d4120 is true (mesh+0x100a is one of its inputs, 0x30d41e3);
     - otherwise after the fixed step, or with the frame's time when +0x1028 is 0.
   - With Role 1 the owner test fails, so the mesh takes the every-frame path. That this means pose evaluation is
     INFERRED.
3. **The death routine and the Role.**
   - READ (scratch death-routine.txt, 0x32d0720..0x32d1a84): the routine's own body reads no +0x114.
   - Of its direct callees, four touch +0x114:
     - 0x32e2390 (READ 0x32e23b1, 0x32e23d3, 0x32e2417..0x32e2421):
       - pawn+0x4f0 is written only for Role 3;
       - anim+0x600 is written only for an owner with Role 3;
       - mesh+0x100a is written for every Role.
     - 0x3297030 tests Role 3 on the object 0x32eb010 returns (rsi at 0x32d17fe, so not the pawn as written;
       INFERRED).
     - 0x3193b20 and 0x319ef20 copy or clear a struct's +0x114 (not an actor's Role).
   - 0x32c2940 is an indirect jump through a table (0x32c2947) and was not followed: open.
   - The callees' callees were not searched.
   - The bridge's qualification test reads no Role (READ `tools/LocalDeathPresentation.h` 133-153).
4. **The lifecycle adapter does not read the Role.** READ `mod/restore-local-dummy-lifecycle.js` 13-22. It looks up
   `state.onDamage` on each health callback (line 31), so a wrapper on that property is reached.
5. **The dummy's OnDeathBP graph has no Role or authority test.**
   - READ `logs/dummy-blueprint-v42d.txt`, the dummy's OnDeathBP (hex `46…1d0c010000…`) calls its ubergraph at
     0x10c.
   - At 0x10c there is a jump to 0xa7. From there:
     1. FlushNetDormancy;
     2. a bool is set (LetBool on an instance variable);
     3. `^AA6KUtnPDoCti-LEzkyGqyua-` (outer NetPushModelHelpers, `logs/range-objects.tsv` 21193; called with self,
        22 and a name);
     4. a local call by name (the OnRep, whose body is `040b53`, empty);
     5. the OnDeath0 broadcast;
     6. return.
   - That the bool is `bIsDead` is INFERRED (from the RepNotify pattern).
   - No pawn class in the bundle calls GetLocalRole or HasAuthority (READ: 93 grep hits, all on other classes).
6. **Where the player's bodies get theirs.** READ `mod/configure-native-local.js` 16-19: a plain reflected
   `p.Role=2`. The candidate writes `p.Role=1` the same way.

## The order, and the one thing that cannot be had

The graph runs inside the bridge's death routine (READ `LocalDeathPresentation.h` 16-21, 0x32d0d02..0x32d0d53).
The routine's 0x32e2390 call comes later, at 0x32d0ec5. So "Role 1 before the death call" and "the graph under
Role 3" cannot both be true while the bridge's piece is on.

The candidate does the following:
1. It makes the adapter's own call first, under Role 3, as today.
2. It writes Role 1 right after, in the same script call. That is before the bridge's next 50 ms delivery.
3. With the piece on, the graph therefore runs under Role 1. Its own bytecode tests nothing (5 above).
4. Its OnDeath0 listeners are in no file, so the respawn is a term to measure (8), not a fact.
5. With the piece off, the graph runs inside the call under Role 3. The record's `graph-ran-in-call` says which
   order happened.

The damage feedback's consumer hook was not used. It runs one script tick later (`setTimeout(flush,0)`,
`restore-local-damage-feedback.js`), and no order against the bridge's timer is known.

## Stand-ins

- The Role value, 1.
- RemoteRole stays as it is. A real copy had RemoteRole 3; that value is recorded (`remote-role`), not served.
- The moment, at-death: the adapter's zero-health call, which is itself the existing stand-in for the replicated
  death state.
- The moment, from-start: install time, then a 200 ms scan. INFERRED bound: a new dummy can be Role 3 for up to one
  scan.

## Words and record

- `install-at-death`: only a pawn that the adapter has just sent into its death graph, with health at or below 0,
  is written. It is written once, and only if it was Role 3.
- `install-from-start`: every dummy is written as soon as it is seen.
- `report` and `remove`. Remove puts the Role back on dummies that are still alive and still Role 1. It leaves dead
  and gone pawns as they are, and leaves a Role someone else has changed since. It unwraps only if its own wrapper
  is still in place.
- Per death the record keeps: the ms, the pawn, role-before, role-after, what was called, the adapter's result, the
  hp, graph-ran-in-call and the write's outcome.
- Per change it keeps: the ms, the pawn, why, role-before, role-after, remote-role, role-now and put-back.
- On any error it stops writing and ends the scan, keeps `stopped` and `errors`, and the adapter's call keeps
  passing through.

## Test

`node --test tools/test-dummy-client-copy.cjs`: **15 tests, 15 pass**. The candidate runs behind the real lifecycle
adapter, with a fake bridge (remembers the first entry, then runs the routine and the graph) and fake timers.

What it covers:
- the words;
- at-death with the bridge on and with it off;
- a repeat death call;
- from-start, including a dummy that dies before the scan sees it;
- a dummy that is not Role 3;
- a dummy that is already gone;
- a throwing setter and a throwing getter;
- a write that does not take;
- a throwing scan;
- remove: a dead pawn left, a Role changed by someone else left, a wrapper on top left in place;
- a double install, and a switch of mode;
- refusals.

Fourteen breaks, each caught by one to three checks (scratch breaks.cjs):
- the word not cleared;
- no Aux;
- at-death writing living dummies;
- any Role overwritten;
- no put-back;
- put-back on a dead dummy;
- unconditional unwrap;
- an error that does not stop it;
- an unguarded scan;
- an unguarded timer;
- no already-installed answer;
- the adapter call skipped;
- the result not passed through;
- the write not checked.

## Runs (tools/pending/death/deathshow-runs.json)

- `deathshow1` (install-at-death) and `deathshow2` (install-from-start). Both use the stage list of deathfacts1,
  plus the candidate's install as script 1, its report as script 7 and its remove as script 15, all before 'leave'.
- Control: death65b (MEASURED in `logs/feel-death65b-script-2-hit-reaction-watch-collect.json`):
  - hp 100, 91, 82, 72, 46, 20, 0;
  - the montage clock runs to 0.528 while head-z stays 68.1;
  - physics comes on at +613;
  - pawn 1 appears at +1,497.
- Deciding terms:
  - movement in five or more consecutive 16 ms samples within the montage's rows (the single +39 ms turn counts
    for nothing);
  - physics at the montage's end, 450 to 900 ms after the kill;
  - exactly one new dummy at 1,497 +-60 ms;
  - the feedback PASS lines;
  - hp falling on each shot in deathshow2;
  - the game alive 30 s after leaving.
- Each run's last term says what each outcome would mean for the reading.

## Open

- Whether Role 1 holds in the game (facts `local-role`).
- Whether the routine and the respawn run unchanged under it.
- 0x32c2940's target, and the routine's callees at depth two.
- mesh+0x1028 and mesh+0x100a cannot be read by any probe (no reflected name).
- What RemoteRole 1 instead of 3 changes.
- Everything about the running game here is unmeasured.

## Second reading

Second reader, 2026-11-29. File-only; nothing was launched. I re-derived each premise rather than taking it as given.

**Premises re-derived.**
- **The role at +0x114: holds.** Its compare shape `cmp byte ptr [reg+0x114], 3` occurs across the image (READ, a scan of `client-image.bin`).
- **The bridge never reads the role: holds.**
  - The qualification test (READ tools/LocalDeathPresentation.h 131-153) and the ring decision (174-209) never read the role.
  - The ring is remembered only on the window thread, and the death call comes at a later timer tick (245-255). So a write made synchronously right after the adapter's `OnDeathBP` call lands before the routine. The thread is INFERRED to be the one the adapter's health callback runs on, because death65b's rings were remembered (MEASURED there, status 4).
- **The adapter: holds.**
  - It passes only `BP_Spectre_Bot_ShootingRange_Dummy_C_` pawns (mod/restore-local-dummy-lifecycle.js 15).
  - It returns 'Original range death graph' only when health ≤ 0 and bIsDead is false (17-19).
  - The health callback fires once per fall to zero (31).
  - So `install-at-death` cannot write a living dummy or the player's bodies. The scan uses the dummy class only, plus the name prefix.
- **Function flags: hold.** Neither the death function's flags 0x80401 nor the override's 0x8080800 carry a net flag (READ 42-43). No callspace test applies to the Role-1 pawn on either call.

**A fault found and fixed: a dead body left at Role 1.**
- **Why it matters.**
  - The respawn is not in the dummy's own graph. The `OnDeath0` listener is the spawner `BP_ShootingRange_BotSpawn_C` (`OnDeath`, `SpawnBot`; MEASURED members in logs/dummy-death-contract-v43a.txt). Its bytecode is in no file.
  - The old pawn is destroyed today (FIRST-PRINCIPLES.md 405, MEASURED).
  - Under Role 1 that removal may be refused:
    - READ: the engine's life-span setter, image+0x55e1ce0 (name INFERRED by shape: InitialLifeSpan +0xa8, then the role test). It arms its timer only for Role 3 or a torn-off actor (+0x68 bit 0x40), at 0x55e1d05..0x55e1d20.
    - INFERRED, from the UE 4.27 source and not found in the image by three pattern scans: DestroyActor refuses a non-authority actor without bNetForce.
- **The fault.** `remove` left every dead changed body at Role 1 ('left: dead'). A corpse the range failed to remove would then stay a client copy after the candidate was gone.
- **Fix.**
  - `dispose` puts the Role back on every changed body still in the world, dead or alive, if it still reads 1. The counter `restored-dead` replaces `left-dead`.
  - `report` gains `lingering-dead`: changed bodies that are dead and not pending kill.
- **Tests.**
  - Test 12 now expects a dead body to be restored.
  - A new test covers a body the range did not remove: it lingers, is counted, and is put back, while the next dummy stays untouched.
  - Two new breaks cover the fault and the counter.
  - `node --test tools/test-dummy-client-copy.cjs`: 16 of 16 pass, and all 16 breaks are caught.
- **Run terms changed** (deathshow-runs.json and tools/pending/block-1129/runs.json). Script 15 reads `gone + restored-dead = 1`. A new meaning (e') covers `lingering-dead` 1.

**Not a fault, noted.**
- `install-at-death` acts after the adapter's call returns. With the bridge's piece off, the graph and the spawner's listener run under Role 3 inside the call (the test covers this).
- `remove` before `leave` is in both runs.

**Unverified.**
- The spawner's removal path.
- Whether DestroyActor's role refusal is in this image.
- That the routine, montage and ragdoll behave under Role 1 (everything in the running game).

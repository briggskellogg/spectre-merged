# Sprint speed: where the original makes a sprinting body faster (file-only reading, 2026-11-29)

No game was started. Image offsets are image-relative (runtime/client-image.bin, saved base 0x7ff7831e0000).
Marks: READ (file and line, or image offset), MEASURED (a number in a named log), INFERRED (reasoning; from what).
Scratch scripts: C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\sprint-speed
(lens.py: decodes the name length from a hashed name; vt3.py: finds vtables by slot shape; calls.py, disp.py, leas.py: targeted searches).

## 0. Two tools that made this possible

- Hashed names keep their length: (b64(c1)<<12 | b64(c2)<<6 | b64(c3)) >> 1 over the three characters after `^`
  (alphabet A-Z a-z 0-9 + -). Checked: `DidDamage` -> `^AAS...` = 9; the 8-character kill function `^AAQ...` = 8 (READ FIRST-PRINCIPLES.md 99, 272).
- Native gameplay tags are registered by 0x333e000..0x3350000 into a struct returned by 0x3361ce0; each block
  `lea r13, [wide string]` ... `movsd [rsi+off]` (READ). Found: `Ability.Status.Sprinting` (string 0x76958c0, lea 0x3341f14)
  -> +0x138; `Ability.Status.Walking` (0x7695890, lea 0x3342114) -> +0x144; `Effect.IgnoreWeaponMoveSpeedModifier`
  (0x7696480, lea 0x3348d90) -> +0x420 (store 0x3348ed7).

## 1. The native getters (READ)

| Script name (bundle 38474-38483) | thunk (logs/native-symbols.tsv) | body |
|---|---|---|
| GetMaxMoveSpeed (15 chars) | 0x36c6d70 (row 3282) | attribute set at pawn+0x500 (SpectreMovementSet: JumpHeight, MaxAcceleration, MaxMoveSpeed, RedeploySpeedScale; logs/range-objects.tsv 17632-17635), field +0x90, needs pawn+0x4f8. 600 measured is not the fallback (fallback is 1.0 at 0x7d75564), so pawn+0x4f8 is set (INFERRED). |
| GetRedeploySpeedScale (plain name) | 0x36c6d10 | same set, +0xac. Confirms +0x500 is that set. |
| walk / crouch modifier | not tied (the 20- and 22-character pure float rows 3228, 3265, 3328, 3238 jump through the run-time table) | the anim snapshot 0x34543a0 stores the constants 0x3f049ba6 = 0.518 and 0x3eae147b = 0.34 at 0x34544c3/0x34544ca; the movement step 0x309ef70 multiplies MaxMoveSpeed by 0.34 (crouching, vfunc 0x598) or 0.518 (0x32db910) (constants 0x7d7529c, 0x7d7536c). Walking is a fixed factor read on the pawn's own state, no weapon. |
| base (weapon) modifier, 22 chars | 0x36c71d0 (row 3331) -> 0x32e1ac0 | `[pawn+0x4f8]+0x128 has Effect.IgnoreWeaponMoveSpeedModifier ? 1.0 : equipped item ([pawn+0x5c8]) vfunc 0x7f0` |
| GetCurrentMaxSpeedModifier | pawn virtual slot 0x798 = 0x32e1bf0 (pawn table 0x768d610, the table tools/pending/death/kill-server-half.md 15 uses). The 26-character rows 3300 (0x36c6dd0, run-time table) is the likely thunk (INFERRED); row 3245 (0x36c6ef0 -> 0x32e2310) is a ratio of the set at pawn+0x8c0, not speed. | below |

Slot 0x798 = 0x32e1bf0 (READ 0x32e1bf0-0x32e1eea):

    m  = IgnoreWeaponMoveSpeedModifier on [pawn+0x4f8] ? 1.0 : item.vfunc 0x7f0        (item = pawn+0x5c8, else +0x640)
    L  = [[pawn+0x438]+0x488]+0x9b8          (movement component -> its state holder -> the SPRINT value)
    s  = m * ((item.vfunc 0x860 - 1) * L + 1)
    then, for a weapon (0x3443040): aim blends (item +0x1084/+0x1088/+0x10a4, 0x34580a0 on the view state pawn+0x520, GetADSFrac 0x32e1f10); at rest they are 1.

The weapon table is image+0x76ab4e8 (READ: its first three entries have the pawn table's shape: own, 0x1a11940, 0x3bccc30;
slot 0x7f0 reads +0x108c, a field next to the +0x1084/+0x1088/+0x10a4 that 0x32e1bf0 reads directly from the item). Slots:
0x7f0 = 0x3444400 `return item+0x108c` (the weapon's speed factor; 0.84 for the pistol, MEASURED as current-max-speed-modifier
0.84 with L = 0), 0x850 = `+0x1334`, 0x858 = `+0x1338`, 0x860 = `+0x1330`. No native code writes +0x1330/+0x1334/+0x1338/+0x108c
(READ, disp.py over the code section: only these four readers and one unrelated store at 0x4446e3f), so they are the weapon's
authored defaults (INFERRED). Their pistol values are not in the files (runtime/inspected-assets holds only the script bundles).

GetMaxSpeed 504 = 600 x 0.84 (MEASURED, logs/feel-sprint1-script-2-sprint-facts-collect-0.json, once.speed); that the movement
component's GetMaxSpeed calls slot 0x798 is INFERRED from the numbers (its table was not found).

## 2. Where sprint enters (READ, 0x3271040 = the movement component's simulation step)

Only two native readers of the Sprinting tag through the tag struct exist (calls.py over all 206 calls of 0x3361ce0: +0x138 only
at 0x32713eb). That step, per simulation step, with r14 = the ASC found from the component's owner (0x2505dd0, the
ability-system-interface lookup) and rbx = the state holder:

    gate: [comp+0x498] != 0, [[comp+0x498]+0xc8] != 0 (the fixed-tick input object: 0x2266340 looks actions up by name in it), byte [comp+0x230] == 0
    sprinting = r14 has Ability.Status.Sprinting AND NOT Ability.Status.Walking AND NOT crouching (vfunc 0x598)
    target    = sprinting ? 1.0 : 0;  time = sprinting ? item.vfunc 0x858 (+0x1338) : item.vfunc 0x850 (+0x1334)
    L'        = 0x309c0b0(L, target, time, dt) = L + (target-L)(1 - 10^(-dt/time))   (k = ln 10 = 2.3026 at 0x7d75940; time <= 0 gives target at once)
    if |L'| <= 0.1: L' = 0                                                          (0x32714a1, constant 0.1 at 0x7d75100)
    holder+0x9b8 = L' quantised to 20 bits (+0x9bc the integer)
    at L' == 0 or 1: equip-state calls 0x32e67a0 / 0x32e66f0 on the held item
    then the ordinary move: 0x3275170

The holder: rbx = holder itself when holder+0x31 (authority) or +0x32 (local) or [[holder+0x78]+0x158]+0xb9, else holder+0x38 (the copy)
(READ 0x327107b-0x32710dd; the same field meanings as the view-state holder in tools/LocalDiagnostics.h 233-243).

So, in the original: sprint does not touch MaxMoveSpeed or any attribute. The Sprinting tag drives one simulated value L
(0 to 1) in the movement state, and L blends the held weapon's speed factor towards `factor x item+0x1330`. With
`+0x1330 = 1/0.84` the result is bare-hands speed 600; the real pistol value is not in the files (INFERRED that the
authored value makes sprint faster; not READ).

**The inference "sprint = moving at bare-hands speed with the firearm lowered" is half confirmed:** the lowering is
confirmed (one value L drives the speed blend, the gait and the held item's equip state); "bare-hands speed" is not: the
speed during sprint is `item factor x item+0x1330`, a per-weapon authored number, and the tag that really gives bare-hands
speed is a different one, `Effect.IgnoreWeaponMoveSpeedModifier` (no script grants it; bundle 55305 only declares it).

What else L drives (READ; what each shows a player is INFERRED):
- gait: 0x32dd750 returns 2 when L > 0 (3 crouching, 1 otherwise), read by the animation snapshot at 0x32d8e61;
- weapon code reads holder+0x9b8 at 0x3435a27 and 0x343ad36 (the lowered weapon pose, INFERRED); also 0x32c4c12, 0x32fc20e, 0x309d822 (not read);
- the equip-state calls above when L reaches 0 or 1.
- No field-of-view or sound reader of L or of the tag was found in the native readers listed; the bundle reads the tag nowhere
  except where the probe looks (grep `Sprinting`: 18936, 19003, 19017, 45677, 54996). A sprint sound or FOV change, if any, is not in these files.

## 3. Why it does not happen here: the step, as exactly as the files allow

MEASURED (logs/feel-sprint1-script-2-sprint-facts-collect-0.json, rows 2503-3703 ms and the next three passes): tag 1, one
sprint effect, machine 'sprinting', and `max-speed` 504 on every row. Since current-max-speed-modifier is 0.84 exactly on
the same run (`once.speed`), `(item+0x1330 - 1) x L = 0` holds during sprint: either L stayed 0 or the pistol's +0x1330 is 1.
(Side note: `speed` falls to 0 about 650 ms into each sprint while forward is held, e.g. 3153 ms: the body is at a wall,
as notes.md feared. Only the first ~650 ms of each sprint are speed data; max-speed is unaffected.)

Not the cause (READ): the backend config (runtime/backend has no "sprint" anywhere, grep); an attribute (no sprint attribute
in SpectreMovementSet, and the tag effect has no modifier, bundle 45671-45680); MaxMoveSpeed (unchanged by design).
Unlikely (INFERRED): the holder copy (view-state holders here have authority = 1, tools/LocalDiagnostics.h log lines in
logs, "holder authority(+0x31)=1", so rbx would be the holder the getter reads, if the movement holder is set the same way);
the 0.1 snap (simulation steps are 62.5 a second both in the original and here, FIRST-PRINCIPLES.md 119-120, so the
first step's size is the same as in the original).

Candidates that the files cannot decide between:

- **C1, the step's gate.** [comp+0x498] or its +0xc8 (the fixed-tick input object) is empty, or byte comp+0x230 is set,
  for the player's body in net mode 0. Then L is never computed while movement still runs (0x3275170 is called after the gate).
- **C2, a different ability system.** The step tests the ASC from the interface lookup on the component's owner (0x2505dd0);
  the effect fills the avatar state's `SpectreAbilitySystem`, which is where the probe saw the tag (pawn.hasTag, bundle 8380-8386).
  The player has two bodies and two avatar states; if the interface lookup returns another component, L stays 0.
- **C3, the weapon value.** The pistol's +0x1330 is 1 (the original pistol does not sprint faster) or not filled. Then L rises,
  the weapon lowers, and the speed stays 504.

Read-only facts that tell them apart in a running game (a script can reach all of them, INFERRED from the bundle's own use):
1. While sprinting, a picture: is the pistol lowered? Lowered -> L > 0 -> C3. Not lowered -> C1 or C2.
2. Identity of the three ability systems: `pawn.GetSpectreAbilitySystemComponent()` (bundle 8404), `pawn.GetAvatarState().SpectreAbilitySystem`
   (8380), `LibAbilitySystem.GetAbilitySystemComponent(pawn)` (8416, the interface lookup), and `HasMatchingGameplayTag(Sprinting)` on each
   during sprint. Different objects and no tag on the third -> C2.
3. The 22-character base-modifier getter (thunk 0x36c71d0, name not known, so not callable by name) is not needed: 0.84 = m already.
4. C1 needs native reads (comp+0x230, comp+0x498, holder+0x9b8): not reachable from script; would need a bridge diagnostic
   like `logViewState` (tools/LocalDiagnostics.h 228), i.e. a bridge build, not in this task.

## 4. Recovery

None that is ready, and none without first knowing which candidate holds:
- C2: `LibSpectreGameplay.AddLooseGameplayTag(asc, tag)` exists (bundle 8404); adding Ability.Status.Sprinting to the ASC the
  movement step reads, on SprintingState entry and removing it on exit, would let the game's own step produce L and the speed.
  Stand-ins: who grants the tag (a script mirroring the state machine instead of the effect). Only valid if fact 2 shows the split.
- C1: no script-reachable property is known for comp+0x230 or comp+0x498 (the movement component's 43 functions and its
  properties are hashed and not in the dumps); a fix needs the bridge.
- C3: nothing to recover; the original would behave the same with that weapon.
- Not a recovery: granting `Effect.IgnoreWeaponMoveSpeedModifier` gives 600 through the game's own code, but it is another
  effect's path (no lowering, and the speed is 600 regardless of +0x1330). It would be a substitute, not the original sprint.

## Open issues

- The pistol's +0x1330/+0x1334/+0x1338 values: not in the files.
- The movement component's table and its GetMaxSpeed body: not found; that GetMaxSpeed uses slot 0x798 is inferred from 600 x 0.84.
- Which ASC 0x2505dd0 returns for the player's body, and the movement holder's +0x31/+0x32 flags: not read.
- The hashed walk/crouch getters (20/22 characters) jump through the run-time table; their bodies are not readable from the file.
- The tag struct offset +0x42c (tested in the same step; when present it calls 0x326f780(comp, 1)) is not named.

## Second reading (2026-11-30)

File-only; no game or runner started. Re-read from the image: the gate, the holder/copy choice and the tag tests of the step
(READ 0x327107b-0x3271517), 0x309c0b0 (`L + (target-L)(1-exp(-2.3026 dt/T))`, T <= 0 gives target at once) and the getter
0x32e1bf0 (L at [[pawn+0x438]+0x488]+0x9b8, `(vfunc 0x860 - 1) * L + 1`, times m). They hold as written. Not redone: the scan of
all 206 calls of 0x3361ce0.

Refuted: the dismissal of the 0.1 snap. The snap tests the new value (READ 0x327149a-0x32714b7): starting from L = 0, the first
step gives `1 - 10^(-dt/T)` with T = item+0x1338 (vfunc 0x858), and if that is <= 0.1 it becomes 0 again, so L can never leave 0
when dt/T <= 0.0458 (INFERRED, arithmetic). "Steps are 62.5 a second" is about the fixed-tick manager; the dt this step gets is
not shown to be 1/62.5: the variable caller (0x3270de0-0x3270e88) passes its own dt untouched whenever holder+0x108 is 0 or
[comp+0x498]+0xc8+0x248 is empty, and the fixed caller (0x3270f50-0x3270fe9) cuts its dt into steps of [comp+0x154] with the
remainder as the last step, so a dt shorter than one step goes in whole (READ). What dt the callers receive is not read.
So a fourth candidate stands beside C1-C3:
- **C4, the snap.** The step runs and the tag is seen, but each step's first move from 0 is <= 0.1 and is snapped back.
  From outside it looks like C1 (no speed, no lowering). Separating it needs the step's dt and the pistol's +0x1338: native reads.

One more READ fact: if the step runs, r14 (the ASC from 0x2505dd0) is dereferenced at 0x327140e without a null test, so a null
lookup with a running step would crash the game. sprint1 closed cleanly, so either the lookup is not null or the step never gets
past its gate (INFERRED).

MEASURED (logs/feel-sprint1-script-2/-7-sprint-facts-collect-0.json, scratch windows2.cjs): the tag is on from Fk+1000 to
Fk+2146..2153 in all 8 windows; speed 503.3 for 7 rows, then 0 from about Fk+1650 (wall), as this file said; walking and
wants-crouch 0 in every window; sampling ended by 'sample cap' at 19951 ms in both passes, so `pawn === K2_GetPawn()` identity
held (the probe's letters rely on wrapper identity: MEASURED for the pawn only).

Verdict: the reading stands except the snap; the failing step is still undecided between C1, C2, C3 and C4.

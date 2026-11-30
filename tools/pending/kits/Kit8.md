# Muu Robotics (Sponsor_Kit8, items named Vanguard): the three items, where each stops, and why

Written offline on November 29, 2026. File-only research: nothing was run, nothing existing was changed. Labels: READ
(file:line), MEASURED (recording or log), INFERRED (from what). "Bundle" is
`runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`. Recording:
`logs/feel-names1-kit-names-Sponsor_Kit8.json`. Fact sheet: `tools/pending/kits/walk-facts.txt` 54-60. The same walk in
wide1, wide2, v63all, death65, death65b, sound65, listen1 and barrier1 gives the same picture for all three slots (MEASURED,
checked: projectile class, drift, exploded, place, hit actor, new classes, dummy tags; table in section 4).
Sound table: `logs/feel-names1-script-2-sound-names-stop.json` (mod/probe/sound-names.js counts every PlayInstantSound and
StartLoopingSound call on the vision manager, by name).

Earlier notes that touch this kit: tools/pending/abilities2/placed-and-targeted.md 296-317, tools/pending/abilities2/projectiles.md
19, 68, 75-76, 222-226, tools/pending/kits/Recon.md 273-297 (second reader's remarks on drift and the display hook).

Mechanism tags used: `server-spawn-missing`, `state-machine-never-started`, `projectile-display-init-unhooked`,
`explosion-cue-not-executed`, `effect-needs-damaged-ally`.

What all three slots share (MEASURED, fact sheet 58-60): the slot key equips the item, the left press throws (the ability's
machine goes Equipped, for the Secondary also ThrowProjectile, then None), commit is called once, the self tags
`Ability.Status.PreventVaultAnimation` / `Ability.Status` come and go, and the charge count never changes (1 -> 1, 2 -> 2):
"takes a charge no". The charge is the same in every kit of the walk (e.g. Pinnacle's flash 2 -> 2, fact sheet 11), so it is
not this kit's cause and is left out below (where the count was taken in the original is not established here).

---

## Primary: Patches, the healing robot (`BP_Vanguard_Primary_Equipment_C`)

### 1. The original (READ)
- Ability `GA_Vanguard_Primary_Throw_C` > `JSGA_ThrowProjectile` (bundle 20014) > `StateMachineEquippableItemAbility`
  (MEASURED chain, recording slot 0 `what`). `K2_ActivateAbility` starts `ThrowSM` at 'Equipping' (20066-20068); the throw
  state `TP_ProjectileThrowState` (11417-11453) spawns `ProjectileClassToUse` from the release point (or
  `UnderhandProjectileClassToUse` for an underhand throw, 11430-11434).
- Thrown: `GAP_Vanguard_Primary_Moving_C` > `JS_Vanguard_Primary_Moving` (23519) > `JS_BaseProjectile` (MEASURED chain),
  fuse 14.5 s (MEASURED `setup`). Its collision is the `UtilityActor` profile, the mesh has none (23522-23523).
- The projectile carries the robot. `HealBotClass` (property, 23594) is the robot class; `AuraActor` is a replicated
  property with `OnRep_AuraActor` (23526): for other clients it swaps models, it binds the robot's `OnBotShuttingDown` to
  `DisableProjectileCollision` (23547) and gives the projectile the robot's team for vision. For the owner the swap comes
  from `OnProjectileInitialInterpolationCompleted` (23562). `HandleDestroyed` (23541) destroys the robot with the
  projectile. `IsRelevantToRewind` / `PrepareRewind` (23569-23583) let enemy shots hit the robot's sphere along the
  projectile's history, and move the robot mesh to the projectile's movement position: the robot travels with the
  projectile.
- The robot `JS_Kit8_HealingRobot` (22755) is an overlap actor: health 50, ignores own-team damage (22782-22784), its own
  ability system, a radius decal shown to its own team only (22787-22799), a device Niagara effect. Machine `HealingBotSM`:
  BotWindUp (1 s; scales the collision and decal up, plays wind-up and activate sounds; 22556-22584) -> BotActive (9 s,
  22616-22632) -> BotWindDown (2 s, scales down, wind-down sound; 22649-22674) -> BotShutDown (effects off, sphere radius 0, collision
  off, `OnBotShuttingDown`, 22703-22716). Group BotActive_Group carries two loops, 'Vanguard_Primary_Device' (hover) and
  'Vanguard_Primary_Heal' (22529-22531, 22765-22766). At no health it detaches from its parent and shuts down (22533-22539);
  on damage it plays hit or destroyed sounds (22540-22542, 22831-22838).
- What heals: not in script. INFERRED: the native overlap actor applies the effect values handed to it at spawn
  (`EffectOverrides`, passed to `SpectreSpawnActor` in the sibling 23755) to own-team pawns inside its sphere.
- What the player sees and hears: a thrown device that becomes a hovering robot, a team-coloured radius, a heal for team
  mates inside it for about 12 s, the hover and heal loops, and enemies can shoot it down.

### 2. Here (MEASURED, recording slot 0)
Slot key 354, left press 1454; the projectile is seen at 1708 (owner the player's body, role 3, fuse 14.5, life 0). It does
not explode or get destroyed within the slot (samples to 6704; `exploded` absent). No other new actor class
(`new-classes` only the projectile): no robot. `drift-max` 104647 cm at 4509 (actor location and movement position about
1 km apart). No dummy tag, dummy health 78 -> 78. No Vanguard_Primary sound in the sound table (neither loop, no one-shot).

### 3. Where it stops
At `JS_Vanguard_Primary_Moving.ReceiveBeginPlay` (23557-23568), the robot's spawn.
- READ: on a client, a role-3 projectile marks itself the owner's and returns (23559-23564). The rest computes the owner
  pawn (23566) and a spawn transform from the actor's place and rotation (23567) and ends: both locals are never used. Traces
  of the stripped server half: two unused locals, `HealBotClass` read nowhere in this class, a replicated `AuraActor` that
  nothing assigns, `HandleAuraDestroyed` removed from the robot's `OnDestroyed` (23543) but never added.
- In standalone `IS_CLIENT` is true and the projectile is role 3 (MEASURED `role` 3), so even the remaining lines after the
  return do not run here; and they spawn nothing anyway.
- Sibling with the server lines intact (READ): `Vanguard_Primary_Static.OnExplode` (23745-23765), same module family, same
  `HealBotClass` and `EffectOverrides` properties: `LibSpectre.SpectreSpawnActor(this, HealBotClass, transform,
  pawn.K2_GetAbilitySystemComponent(), pawn.GetTeamNum(), EffectOverrides, pawn)`, then the robot's team, then
  `this.AuraActor = robot`, with no role gate.
- Second stop, behind the first: the robot's machine. READ: `JS_Kit8_HealingRobot.ReceiveBeginPlay` (22787-22799) makes
  materials and sets the decal's opacity; no `activateStateMachine`. The intact sibling spawner (23755-23762) does not start
  it either. Siblings that start their actor machine in their own `ReceiveBeginPlay`: 3980, 4905, 5355, 30703, 31097
  (READ). From the robot's own graph the first state is BotWindUp: nothing transitions into it (READ: the only transitions are
  22582 to BotActive, 22631 to BotWindDown, 22538 and 22673 to BotShutDown). So the start sat in a block this client does not carry (INFERRED, as for the trap,
  tools/pending/presentation3/trap.md 1a). Not measured: no robot ever existed.
- Cause class SERVER-LINES-STRIPPED; tags `server-spawn-missing` (the robot) and `state-machine-never-started` (its machine).
- Even when it works, the heal cannot show against a static dummy: it heals own-team pawns (INFERRED above) and the player's
  body starts at 100 with `Cheat.UnlimitedHealth` (MEASURED `before.tags`). Tag `effect-needs-damaged-ally`.

### 4. Adapter coverage
None. The explosion-actor step spawns what a projectile's `ExplosionActorClass` names on its explosion
(`mod/restore-local-explosion-actors.js` 1-30); this projectile names none (MEASURED `setup.projectile-defaults.effect`
none) and its robot is made at begin play by script code, not by the explosion. The bridge's projectile display hook
covers four classes by name (`tools/LocalProjectilePresentation.h` 182-183); `JS_Vanguard_Primary_Moving` has its own
`ReceiveBeginPlay` and is not among them (READ).

### 5. Smallest recovery
A stand-in for the one stripped server step only: after the game's own `ReceiveBeginPlay` of a `JS_Vanguard_Primary_Moving`
owned by the local player's body, make the call the intact sibling makes (23755-23762) with the transform the surviving
line 23567 computes, set the robot's team and the projectile's `AuraActor`, and add `HandleAuraDestroyed` to the robot's
`OnDestroyed` (the Remove at 23543 names the listener). Then let the game's own code do the rest: start the robot's machine
at BotWindUp the way its siblings start theirs (one `activateStateMachine` after spawn), and call the projectile's own
`OnRep_AuraActor` once so its client half (shutdown binding, vision team) runs, since a property set locally does not
replicate to itself (INFERRED; whether the script layer calls OnRep on the setter is not established). Label SIBLING-IDIOM
for the spawn and the machine start. Not covered by evidence and therefore left out: attaching the robot to the projectile.
The detach at 22536 and the rewind code (23580-23583) say it travelled with the projectile, but no line says how it was
attached (socket, rule); INFERRED only. Caveat: the drift of 104647 cm means the actor's place may not be the place the
projectile is simulated at, so the spawn place must be checked first (see 6).

### 6. How an unattended run could show it
Same walk, slot 0, with the stand-in behind its own switch. Read: `new-classes` gaining the robot's Blueprint class (the
probe lists every new actor class); the sound table gaining 'Vanguard_Primary_Device' and 'Vanguard_Primary_Heal' loops and
the wind-up/activate one-shots; the projectile's `destroyed-at` near 14.5 s (needs the slot or a watch to last 16 s). The
probe does not read an overlap actor's machine: a one-line addition reading the robot's `ActorSM` running state and current
state at 1, 5, 11 and 14 s (as `mod/probe/trap-watch.js` does for the trap) would show WindUp -> Active -> WindDown ->
ShutDown. Its place: record the robot's and the projectile's `K2_GetActorLocation()` at first sight against the dummy's.
The heal itself needs a damaged own-team body: drop the other body's health first (without the cheat tag) and read its
health while it stands in the radius; with the cheat on, read `heal-effects` / the heal tag instead.

---

## Secondary: Dazzler, the steered flash drone (`BP_Vanguard_Secondary_Equipment_C`)

### 1. The original (READ)
- Ability `GA_Vanguard_Secondary_C` > `JSGA_ThrowProjectile` > `StateMachineEquippableItemAbility` (MEASURED chain).
- Thrown: `GAP_Vanguard_Secondary_TS_C` > `GAP_Vanguard_Secondary` (22201) > `JS_Soldier_FlashProjectile` (68347) >
  `JS_GrenadeProjectile` > `JS_BaseProjectile` (MEASURED chain), fuse 1 s (MEASURED).
- Its own `ReceiveBeginPlay` (22217-22231): team from the owner pawn, explosion collision off (22223), its machine
  `GAP_VanguardSecondarySM` started at 'StartingUp' (22224), a team stencil for the mesh. The machine's Active_Group
  (22130-22183) steers it every fixed tick: velocity = the thrower's view direction times `SpeedCurve` over the fuse
  (22137-22145, 22158-22160), banks the visual mesh into turns (22163-22180), and shows the thrower a segmented lifetime bar
  (22146-22152, 22161-22162).
- At the fuse the flash parent's `OnExplode` (68356-68406), on authority (68358): turns the explosion sphere on, takes every
  live pawn inside it with line of sight (allies too, `bCanFlashAllies` true, 68350), and applies
  `FlashedGameplayEffectClass` with a duration from the look-angle and distance curves (68371-68399).
- What the player sees and hears: a small drone that follows where the thrower looks for one second, then a blinding flash
  for everyone in its radius who can see it; sound 'S_Vanguard_Secondary_DestroyPoof' (name from the sound table).

### 2. Here (MEASURED, recording slot 1)
Left press 8455; projectile seen 8608 (owner the player's body, role 3); the ability's machine in ThrowProjectile at 9204
and 9704. It explodes by its own event at 9539 (+1084 ms, the 1 s fuse) and is destroyed at 9638. The explosion's hit
`Location` is (-2903, 31291, -34388), `hit-actor` null; `drift-max` 53024 cm. No tag on the dummy or on the player (no
`Effect.Flashed`), dummy 78 -> 78. 'S_Vanguard_Secondary_DestroyPoof' asked 1, played 1 (sound table). Every other run
explodes it at a different far place, e.g. (-51877, -9650, -19344) in v63all, (44354, 61827, -38782) in death65 (MEASURED).
For comparison, Pinnacle's flash in the same walk: drift 0, dummy and self get `Effect.Flashed` (fact sheet 11).

### 3. Where it stops
At the flash's overlap test (68362-68364): the drone explodes several hundred metres from the range, under the floor, so the
sphere holds no pawn. The flash code itself is the game's own, ungated here (`HasAuthority()` true for a role-3 projectile)
and proven on Pinnacle's flash in this very walk.
- MEASURED: the place is garbage (hit `Location`, `hit-actor` null), and differs run to run.
- READ: the bridge's projectile display initialization is put on four script `ReceiveBeginPlay` functions by name
  (`tools/LocalProjectilePresentation.h` 182-183: `JS_RedeployThrow_Projectile`, `JS_GrenadeProjectile`,
  `JS_Soldier_FlashProjectile`, `JS_Soldier_SplinterSubProjectile`). `GAP_Vanguard_Secondary` has its own
  `ReceiveBeginPlay` (22217) and reaches its parents through `super`, which does not pass through the hooked function object
  (tools/pending/abilities2/projectiles.md point 4, SPECTRE-MERGED.md 25: the flash and the splinter child had to be named
  although `JS_GrenadeProjectile` was hooked). So the Dazzler is not hooked although its parent is.
- Sibling, MEASURED: Pinnacle's flash, the Dazzler's direct parent with the same `OnExplode`, exploded at
  (61577, 3222, -65502) before the hook (`logs/pinnacle-flash-v45c.txt`) and at the range after it (`logs/pinnacle-flash-v47a.txt`;
  drift 0 and dummy flashed in names1).
- INFERRED, not established: that the missing display initialization is what puts the drone's collision at the garbage
  place. The hook's header says it supplies "no actor transforms, projectile velocities or collision results"
  (LocalProjectilePresentation.h 2-3), and the unhooked Tertiary below (drift 77-88 k) lands right, so the link is the
  sibling's measured before/after, not a read mechanism. A second candidate, not excluded: the drone's own steering
  overrides the movement component's velocity every fixed tick (22144) on a movement state that is not the actor's.
- Also open: the drone turns its explosion sphere off at begin play (22223) and the flash turns it on and asks for overlaps in
  the same frame (68360-68364). Pinnacle's flash never turns it off, so whether the query sees pawns right after the switch is
  not established until the drone explodes at the right place.
- Cause class NOT-ESTABLISHED (the garbage place is measured, its cause is the sibling's measured fix, not a read path).
  Tag `projectile-display-init-unhooked`.

### 4. Adapter coverage
None. No `ExplosionActorClass` (MEASURED effect none), and the flash needs none: the game's own `OnExplode` applies it. The
display hook does not cover the class (READ above).

### 5. Smallest recovery
Put the bridge's existing projectile display initialization on `GAP_Vanguard_Secondary`'s `ReceiveBeginPlay` too: one more
class name in the v60 selector list (LocalProjectilePresentation.h 183), behind its own switch, nothing else. Modelled on
Pinnacle's flash, its parent, whose garbage explosion this exact step fixed (measured v45c -> v47a). Label SIBLING-IDIOM.
Two cautions: the v61 build that widened the hook to every projectile class also ended the game (FIRST-PRINCIPLES.md, run
ver61), so this class goes in alone; and the hook's admission test also checks the movement component's table and a state
flag (LocalProjectilePresentation.h 196-211) that are not established for this class: if the log line "installed class=" is
there but the drone still explodes far away, the hook did not admit it and the cause is open. No stand-in is needed: nothing
of the server's is missing for this item.

### 6. How an unattended run could show it
Same walk, slot 1. Read in the recording: the projectile's `drift-max` (expect near 0, as Pinnacle's flash), `where` (expect
near the dummy or the range floor, around (-1000, -8700, 0..100)) and `hit-actor`; `tag-changes` with `side` "dummy" gaining
`Effect.Flashed`, `GameplayCue.Effects.Flashed` (as Pinnacle's flash gives, fact sheet 11) and probably on "self" too
(allies are flashed, the thrower faces the drone's path). The bridge log must show the hook installed on the class.

---

## Tertiary: the Pathmaker, a thrown shield dome (`BP_Vanguard_Tertiary_Pathmaker_Equipment_C`)

### 1. The original (READ)
- Ability `GA_Vanguard_Tertiary_Pathmaker_C` > `JSGA_ThrowProjectile` > `StateMachineEquippableItemAbility` (MEASURED chain).
- Thrown: `GAP_Vanguard_Tertiary_RedeployShield_C` > `JS_BaseProjectile` (MEASURED chain; not the redeploy family
  `JS_BaseRedeployThrow_Projectile` 42719), fuse 0 (explodes on impact), `ExplosionActorClass` `BP_Vanguard_Tertiary_TS_C`,
  spawned without rotation (MEASURED `setup`).
- The effect actor: INFERRED `BP_Vanguard_Tertiary_TS_C` is a Blueprint child of `JS_Kit8_RecallShield` (23273): its native
  class is ASpectreOverlapActor (MEASURED `overlaps`), it is the only Tertiary actor class in the Kit8 script, its loop is
  named 'Vanguard_Tertiary_ShieldRecall' (23284) and the item icon is `T_ICON_Vanguard_ShieldRecall-01` (logs/native-objects.tsv
  43387). The chain itself is not recorded.
- `JS_Kit8_RecallShield`: health 150, ignores own-team damage, a shield static mesh with collision, a sphere, a radius decal
  and a "RecallDecal" zone decal, Niagara shield and destroyed effects (23275-23301). Machine `SheildRecallSM`: ShieldGrow
  (`bIsInitialState` 23130; 1 s, grow sound; 23127-23145) -> ShieldActive (20 s, 23174-23188) -> ShieldShuttingDown
  (collision off, health off; 23205-23217). ShieldDestroyed at no health (23317-23320, 23226-23238). Group
  ShieldActive_Group plays the loop 'Vanguard_Tertiary_ShieldRecall' (23114-23117). Shots on it play a hit sound
  (23321-23329).
- What the dome does to someone inside or to bullets beyond the collision of its mesh: not in script (Blueprint/native).
  What "Recall"/"Redeploy" adds (the RecallDecal, the puck's `RecallSucceededSpawnedActorClass` at 42511) is not established.
- What the player sees and hears: a device that lands and grows a team dome for about 20 s that blocks and soaks 150 damage,
  the loop while it stands, a time-out or a destroyed sound at the end.

### 2. Here (MEASURED, recording slot 2)
Left press 15455; projectile seen 15709; explodes by its event at 16375 at (-922, -8609, 0) on `SM_TL_Bld_Floor2_511`, the
range floor; destroyed 16472. `BP_Vanguard_Tertiary_TS_C` is first seen at 16409 and is still counted at every sample to
the end of the slot (`overlaps` 1 at 16705 ... 20905). The explosion-actor stand-in made it: its report goes from
bound/exploded/spawned 4 to 5 between `before` and `end`, and its `cue-tag` counter from 0 to 1 (the projectile names an
explosion cue that the stand-in only counts). Sounds 'S_Vanguard_Tertiary_HitGround' and 'S_Vanguard_Tertiary_Explo' played
once each. The loop 'Vanguard_Tertiary_ShieldRecall' is not in the sound table at all (not asked). No dummy tag, 78 -> 78.
The fact sheet's verdict "effect: yes (effect actor)" is the actor's existence only. Same in all nine runs.

### 3. Where it stops
After the spawn: the dome exists, but its machine does not run (INFERRED; the probe does not read an effect actor's machine).
- READ: `JS_Kit8_RecallShield.ReceiveBeginPlay` (23303-23308) only adds a health listener under `IS_CLIENT`; no
  `activateStateMachine`. The stand-in sets nothing on the actor after the spawn (`mod/restore-local-explosion-actors.js`
  54-56). `bIsInitialState` is read only natively (no script reader among its 22 uses), and the trap's machine, also an
  overlap actor's never started by script, was measured not running (trap.md section 0), so INFERRED: no native start
  either.
- MEASURED support: the group's loop is never asked for, while loops of actor machines that are started in script are
  (e.g. 'Recon_Reveal', `JS_Recon_Reveal` started at 31097, asked 1 in the same table).
- Siblings that start their machine in their own `ReceiveBeginPlay`: 3980, 4905, 5355, 30703, 31097 (READ). First state
  ShieldGrow: flagged initial (23130) and nothing transitions into it (READ: the only transitions are 23144 to ShieldActive, 23187 to
  ShieldShuttingDown, 23319 to ShieldDestroyed).
- Consequences (INFERRED from the graph): no grow, no 20 s timer, so the dome never times out or shuts down (nothing else
  destroys it); no loop; the hit and destroyed handlers `onHandleNoHealth` / `onHandlePointDamage` (23317, 23321) have no
  binding in script (a further trace of stripped server lines; the IceBlock idiom 33433-33434 binds them in a state).
- Smaller, cosmetic: the projectile's explosion cue is not executed (MEASURED `cue-tag` 1; stand-in header 54-55, no reader
  left at 67891). Tag `explosion-cue-not-executed`; not recoverable from the client (nothing says how it was executed).
- Against a static dummy the dome cannot show its purpose (blocking enemy fire); the dummy does not shoot and the dome ignores
  own-team damage (23298). Part of this item is NEEDS-ANOTHER-PLAYER.
- Cause class SERVER-LINES-STRIPPED (the start; not directly measured). Tag `state-machine-never-started`.

### 4. Adapter coverage
The explosion-actor step covers the spawn (MEASURED). It covers no machine start, by design (its header 54-56). The same gap
as Dead Zone's field (tools/pending/kits/AugmentedReality.md, tag `state-machine-never-started`) and the trap.

### 5. Smallest recovery
After the stand-in has spawned a `JS_Kit8_RecallShield` (or any overlap actor whose script start is missing), start its own
machine once in its initial state, `ActorSM.activateStateMachine('ShieldGrow')`: the idiom of the five siblings above, the
state from its own `bIsInitialState` and graph. Then the game's own states run the grow, the 20 s, the shutdown, the loop and
the sounds. Label SIBLING-IDIOM. The two health handlers would need binding in the states' own way (IceBlock 33433-33434) to
react to enemy shots; that matters only with another player and is INFERRED in where it goes; leave it out until an enemy can
shoot. One shared step for this, Dead Zone's field and the trap is the natural grouping, each class named, behind its own switch.
What ShieldShuttingDown leads to (no timer to Destroyed, no destroy in script) is not in the client: the dome would stay after
shutting down unless the Blueprint ends it; not established.

### 6. How an unattended run could show it
Same walk, slot 2, then a 25 s watch. Read: the sound table gaining 'Vanguard_Tertiary_ShieldRecall' (asked, played) and the
grow and time-out one-shots; a watch on the dome (as trap-watch.js) reading `ActorSM` running/current at 0.5, 2, 15 and 23 s:
ShieldGrow -> ShieldActive -> ShieldShuttingDown; the dome's `ShieldStaticMesh` collision going off at about 21 s. Today, with
no change, the same watch would confirm the cause: running false, current None.

---

## 4. Runs compared (MEASURED)
Slot 0 drift / exploded; slot 1 drift / place / hit; slot 2 drift / place / hit / effect actor:
- names1: 104647 / no; 53024 / (-2903, 31291, -34388) / none; 82431 / (-922, -8609, 0) / floor / yes
- wide1: 105195 / no; 53007 / (-2893, 31295, -34358) / none; 81251 / (-922, -8609, 0) / floor / yes
- wide2, death65b, sound65, listen1: the same within a few metres
- v63all: slot 1 at (-51877, -9650, -19344); death65: (44354, 61827, -38782); barrier1: (-27252, 16513, -65263); slot 2 always on
  the floor, effect actor always made.

## Not established
1. Whether `JS_Vanguard_Primary_Moving`'s actor place at begin play is at the range (the probe records only the largest
   drift, not the places), so where a stand-in-spawned robot would appear.
2. How the robot was attached to the moving projectile (socket, rules), if it was.
3. Whether the script layer calls `OnRep_AuraActor` when the property is set locally.
4. What heals: the native overlap actor's effect application (INFERRED), the heal amount and radius (Blueprint).
5. The Primary's underhand class (`UnderhandProjectileClassToUse`, 11430-11434): the probe never presses for an underhand
   throw and does not read it; it may be `Vanguard_Primary_Static` (whose spawn is intact), not established.
6. Whether the Dazzler's garbage place comes from the unhooked display initialization or from its steering; whether the hook
   admits its movement component.
7. Whether the flash's overlap query sees pawns in the frame the sphere is switched back on (22223 vs 68360-68364).
8. That `BP_Vanguard_Tertiary_TS_C` derives from `JS_Kit8_RecallShield` (chain not recorded), and that its machine is not
   running (not read by any probe).
9. What the dome does beyond its mesh collision and what "Recall"/"RedeployShield" means for it.
10. Where the item charges were consumed in the original (all kits show no change).

## Second reading

Second reader, file-only, 2026-11-29. Bundle = shipping-bundle.js; names1 = logs/feel-names1-kit-names-Sponsor_Kit8.json.

Primary (Patches): CONFIRMED.
- READ 23557-23568: with IS_CLIENT true and role 3 the begin play sets localClientIsOwner, adds the interpolation
  listener and returns at 23563, so here even the two unused locals (23566-23567) never run. HealBotClass is declared
  (23594, 23676) and read only by Vanguard_Primary_Static (23754-23755); `this.AuraActor =` occurs only at 23759.
- READ 22556-22753: no robot state sets bIsInitialState (the only flag in 22450-23300 is the dome's 23130), so the
  robot's start must name its state; BotWindUp is the only state nothing transitions into (22582, 22631, 22538, 22673).
  A no-argument start (the idiom of 1063 / 12842) would have no initial state here (INFERRED).
- MEASURED names1 slot 0: the probe's slot ended before the 14.5 s fuse, so what the projectile does at its fuse is not
  recorded by this walk. drift-max is the gap between the actor location and the movement component's state location
  (mod/probe/kit-abilities.js 361-368), not the actor's place.
- Missed: a third Kit8 spawn path in the bundle, JSGA_Kit8_Aura / SpawnAuraState (22352-22461): an older aura ability
  that spawns and K2_AttachToActor(...,2,2,2) its bodies (22394, 22406). It is not the item here, but it is the only
  attach call in the Kit8 module and is a candidate idiom for the robot-on-projectile attach, still INFERRED.

Secondary (Dazzler): PARTLY.
- READ projectiles.md 7 and logs/pinnacle-flash-v45c.txt: a fuse explosion's hit carries a position and a zero normal;
  names1's "where" is the same quantity (hit.Location, kit-abilities.js 348). The v45c -> v47a comparison is like for like.
- Correction to the report: "the unhooked Tertiary lands right" is not a counter-example of the same kind. The Tertiary
  (chain RedeployShield > JS_BaseProjectile, whose own begin play is 67954 and is not among the four hooked names,
  LocalProjectilePresentation.h 183, the v60 list) also has a large drift (82431 cm, names1) but explodes by impact on the floor
  (hit actor SM_TL_Bld_Floor2_511), while the Dazzler explodes by fuse with no hit. MEASURED pattern across names1:
  hooked Pinnacle flash drift 0, fuse hit at the range; unhooked Tertiary drift 82431, impact at the range; unhooked
  Dazzler drift 53024, fuse hit far away. INFERRED: the fuse hit position follows the movement component's state
  (the drifted one), an impact follows the real sweep. So whether the Dazzler's actor and sphere are really far away,
  or only its fuse hit position is, is NOT ESTABLISHED; the flash's GetOverlappingActors is on a component of the actor.
- The report's open point on the sphere switched off at begin play (22223) and on in the frame it is queried
  (68362-68364): a sibling does exactly this and works. READ 68486-68500: JS_Soldier_SplinterSubProjectile switches
  its sphere off at begin play and on (3) at explode before GetOverlappingComponents; MEASURED names1 Soldier slot 0
  dummy 100 -> 86. That makes the same-frame query an unlikely cause (INFERRED; different query function and mode).
- Simpler explanations not excluded: the steered velocity (22143-22144, eye forward times SpeedCurve) could carry the
  drone past the dummy within 1 s; no place along the path is recorded. The walk's presses are what a throw needs.
- Recovery: adding the class to the hook list is carried by the parent's measured before/after, nothing more.

Tertiary (Pathmaker dome): PARTLY.
- READ 23303-23308 no start, 23130 the only initial flag, transitions 23144 / 23187 / 23319: confirmed.
- Weakness in the report's reasoning: the trap used as evidence of "no native start" has no bIsInitialState on its first
  state (READ 11690-11697, AreaControlSlowTrap_InactiveState), so the trap's measured "not running" says nothing about
  a machine whose state is flagged initial. The supporting evidence that stands is the loop never asked for (MEASURED,
  sound table) and the IceBlock / Recon siblings. Whether the dome's machine is running remains NOT ESTABLISHED until
  a probe reads ActorSM on BP_Vanguard_Tertiary_TS_C.
- Missed, closer sibling for the recovery: a spawner starting its spawned actor's machine with no argument, which uses
  the state flagged bIsInitialState (READ 1063, 12842 `spawnedActor.WallSM.activateStateMachine()`; 76896-76898).
  The explosion-actor stand-in is the spawner here, and the dome's state is flagged, so the no-argument start uses the
  game's own flag rather than a name written by us. Either form starts ShieldGrow.
- Chain BP_Vanguard_Tertiary_TS_C > JS_Kit8_RecallShield is still not recorded (names1 records only the class name).

Charges: the same no-change on all three is MEASURED; the decision is native (projectiles.md 8), not Kit8-specific.

# Three bodies: two spectres on the HUD. A read-only study (2026-12-12)

Nothing was launched. Only reading tools were used, plus viewing four pictures. "bundle N" is line N of
`runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`. Other files are named relative to the project.
Tags: READ (file and line), LOOKED AT (picture), INFERRED (with what it rests on).

## Summary (at most 40 lines)

1. The spectre display is `JS_PlayerStatusSpectreStatusWrapper` (bundle 96588-96659). It holds a `UWidgetSwitcher` `AvatarSwitcher`, two `AvatarStateWidget`s `SpectreStatusWidget0`/`1` and a `CallToActionWidget`. All four are BindWidget fields, so their layout lives in an asset (READ 96628-96643).
2. It assumes exactly two bodies (READ 96594-96596). Widget 0 gets store entry [0] and widget 1 gets entry [1]. The switcher shows page 1 when widget 0's body is the viewed one, otherwise page 0 (READ 96602). The swap call-to-action takes the first inactive entry with `find` (READ 96610-96611). Entry [2] (omega) is never given a widget.
3. With three bodies (INFERRED from 96595-96602 and 183328-183332, store order = `ps.AvatarStates` order): with alpha in control the page shows beta, with beta it shows alpha, and with omega it shows alpha. The page never follows the puck key's choice. Omega never appears, and in omega beta never appears.
4. The per-body widget is general. `AvatarStateWidget.SetWidgetAvatarState(ps, avatarState, index)` (READ 184644-184729) reads only its own body's store, through `DataStores.avatars.get(id)`: health, armour, ally, active, alive, healed, drained, negative effects. Its updates come from its own Autoruns. The subclass `JS_AvatarBottomBarWidget` (READ 89769-89817, "owned by the JS_PlayerStatusSpectreStatusWrapper", 89872) adds the portrait `Portrait.SetPlayerStateAndAvatarIndex(ps, index)` and damage/heal sounds. The portrait follows `ps.AvatarPortraitChanged` through the game's own two-argument form with its own class method (READ 191212-191227).
5. Nothing inside these classes calls an "other avatar" getter. Two instances given two different bodies therefore show two different bodies (READ 184654-184728, 191131-191140). Only the wrapper's own Autoruns (96591-96604) pick the bodies.
6. Placement: no script sets the wrapper's parent, slot, anchors or size. No script class has it as a BindWidget field (grep). It sits in an asset tree that the script cannot name, and no `WBP_` or HUD layout path is in the bundle or in Config. A session has to read its parent and slot.
7. The store step made a further game widget with `new k(outer)` (k = `b1.GetClass()`), added it with `row.AddChildToHorizontalBox(w3)` and set its slot by new `FMargin`/`FSlateChildSize` structs. It removed it with `w.CleanupDisposers()` and `row.RemoveChild(w)`, and put the first panel's slot back from saved numbers (`mod/candidate/three-body-store-2.js` 164-168, 754-770, 625-629, 652-654, 659).
8. Our steps and the HUD: the loaded colours step writes only the waiting bodies' world markers (`PlayerIndicator.Label`, `IndicatorIcon.Color`; `mod/three-body-colours.js` 23-27, 267). The older-route presentation step draws look-alike labels (`mod/three-body-presentation.js` 33-80). The HUD-cue candidate (in no start, never run) would tint the puck icon and the portrait shadow. No step touches the spectre display's body.
9. Other one-spectre places: the top-bar header (two slots, the last non-primary wins, so omega; 195955-195962), the scoreboard row (index 1 only; 99665-99667 and 183570-183572), and the minimap footstep (`GetNextUncontrolledAvatar`, 66673). The redeploy icon and countdown are per player and show one travel only (92586-92612, 93403-93440, 96725-96746). The call-to-action uses `find` (96611). In the range only the bottom-bar portrait and the redeploy parts are on screen (LOOKED AT).
10. Pictures (threebody10-001, threebody11-010, twopucks1-003, twopucks1-005): bottom centre shows the armour 0, health 100, ONE portrait with "F3" under it, abilities E X C, and ammo. The puck icon "F4" is at bottom right. One spectre shown in every picture.
11. PROPOSAL (section 8): leave the game's wrapper untouched. Make ONE more instance of the class of `SpectreStatusWidget0` (the bottom-bar class) with the store's form, `new k(outer)`. Put it in the wrapper's parent beside the wrapper. Give it the missing body: the one that is neither in control nor the one on the game's page, by the game's own `SetWidgetAvatarState(ps, state, ps.AvatarStates index)`. Retarget at a switch with the colours step's 1 ms timer, one look per frame. Health and the rest stay current through the class's own Autoruns, so the step adds no delegate. Mark the chosen body (`ps.GetNextUncontrolledAvatar()`) by dimming the other entry with `SetRenderOpacity`, the game's own dimming form (92595-92601). Colour each entry with `Portrait.SetShadowColor` (the game's routine, 88592; visibility unproven). Removal: `CleanupDisposers`, `RemoveChild`, then every number put back. The step is inert unless there are 3 bodies and the cap is 3.
12. New engine forms the proposal needs (try each alone first): the wrapper lookup by `GetAllWidgetsOfClass` with this class as a global; the add form for whatever the parent turns out to be, and its slot setters; `SetWidgetAvatarState` from a step; `Portrait.SetShadowColor`; `SetRenderOpacity`; `ps.GetAvatarStatePortraitFromIndex(2)`; `IsBoundToObject` for the removal check; possibly `InsertChildAt`.
13. Main risks: the parent's type is unknown (it may be a canvas, so the entry could land in the wrong place); the "F3" label and frame may belong to the wrapper and not the entry; the portrait for index 2 may be null and so hidden (191118-191119, 191186-191187); the Blueprint may show the "active" look for one frame after a switch; extra damage sounds (89813-89816); a rebuilt HUD orphans the entry.

## Not settled (each needs a game session to measure)

- The wrapper's parent widget, its class, the slot class and the slot numbers. How many wrapper instances exist, and whether the class name is reachable as a global.
- The run-time class of `SpectreStatusWidget0`/`1` (expected: an asset subclass of `JS_AvatarBottomBarWidget`). Whether page i of `AvatarSwitcher` is `SpectreStatusWidget` i.
- Where the "F3" key label and the frame are drawn: in the wrapper, in the bottom-bar widget, or elsewhere.
- The order of the player store's `avatarStates` against `ps.AvatarStates` (INFERRED equal, from 183328-183332).
- `ps.GetAvatarStatePortraitFromIndex(0..2)`: does index 2 give a texture?
- Whether `Portrait.SetShadowColor` shows anything on the bottom-bar portrait (`MaterialDynamic`, `ShadowOffset`).
- What the Blueprint draws on `IsActiveChanged(true)`.
- Whether a removed instance's `Destruct` runs, so the portrait's `AvatarPortraitChanged` binding goes away (191114-191117, 191223-191227).
- The HUD feature flags in practice (`bFeatureHeaderTeams`, `bFeatureMinimap`, `bFeatureScoreboard`): asset values. The pictures show no header and no minimap.
- Nothing here has been run. No part of the proposal may be called working.

---

## 0. What else is under runtime/inspected-assets

READ (folder listing): `Spectre/Config/` holds `DefaultEngine.ini`, `DefaultGame.ini` and `DefaultInput.ini`. `Spectre/Content/ScriptBundles/` holds `shipping-bundle.js` (214,616 lines). There are no widget assets.

READ `Config/DefaultGame.ini` 250-313: menu screens are tied to layout classes (`/Game/UI/InGame/...HUD_..._C`), for example the scoreboard `HUD_Scoreboard_Menu` (line 252). No line names the in-game HUD layout or the spectre status widget.

READ (grep): the bundle has no `WBP_` string and no `/Game/...` path to a HUD layout. Only two textures (34493, 40136).

Conclusion (INFERRED from the three reads above): the parts of the spectre display that come from an asset cannot be read here.

## 1. The widgets that show the spectre

| class | defined (bundle) | what it shows | data from |
|---|---|---|---|
| `JS_PlayerStatusSpectreStatusWrapper` (UUserWidget) | 96568-96659 | holds `AvatarSwitcher` (UWidgetSwitcher), `SpectreStatusWidget0`, `SpectreStatusWidget1` (AvatarStateWidget), `CallToActionWidget` (JS_CallToActionWidget); all BindWidget (96628-96643) | `DataStores.local.lastActiveViewedPlayer` (96592), `DataStores.local.lastActiveViewedAvatar` (96600), `DataStores.players.get(id).avatarStates` (96608-96611), `DataStores.game.currentRoundState` (96621) |
| `AvatarStateWidget` (UUserWidget, base) | 184601-184881 | numbers and states handed to Blueprint events: `HealthChanged`, `ArmorChanged`, `IsActiveChanged`, `IsAliveChanged`, `IsAllyChanged`, `OnBeingHealedUpdated`, `OnUpdateHasNegativeEffectApplied`, `OnAvatarTargetChanged` (all BlueprintImplementableEvent, 184821-184877) | its own body's store `DataStores.avatars.get(avatarState.AvatarHandle.AvatarHandle)` (184654-184655): `health`, `healthMax`, `armor`, `armorMax`, `relationship`, `isActive`, `isAlive`, `isBeingHealed`, `overheal`, `isBeingDrained`; the ability system's owned tags (184720-184722); round state 3 forces full health (184663-184667) |
| `JS_AvatarBottomBarWidget` (extends AvatarStateWidget) | 89749-89874 | the portrait (`Portrait`, a `JS_PortraitWidget`, 89820-89822), `LowHealthBackground` (UBorder) coloured to `OverhealColor` or transparent at each health change (89782-89790), the spectre's damage and heal sounds (89792-89817) | `SetWidgetAvatarState` → `Portrait.SetPlayerStateAndAvatarIndex(playerState, avatarIndex)` (89776-89781) |
| `JS_PortraitWidget` | 191072-~191340 | the face (`PortraitImage`, UImage with a dynamic material, 191122, 191231-191233); dead look (`SetPlayerIsDead`, 191191-191196); shadow colour and offset (191197-191211) | `PlayerState.GetAvatarStatePortraitFromIndex(AvatarIndex)` (191138); updated on `PlayerState.AvatarPortraitChanged` (191212-191222) |
| `JS_CallToActionWidget` | 87822-~87930 | the swap "call to action" (enabled/disabled) | `SetCallToActionEnabled(isSwapCalledToAction)` from the wrapper (96616) |

More detail:
- READ 89872: the class comment of `JS_AvatarBottomBarWidget` says it "shows the player portrait on the bottom bar of the hud" and "is owned by the JS_PlayerStatusSpectreStatusWrapper (!)". The wrapper declares its two status widgets only as `AvatarStateWidget` (96633-96639). INFERRED (from the comment): at run time they are bottom-bar widgets. Not measured.
- Health, armour, down/dead, being healed and negative effects reach the screen only through Blueprint events (READ 184821-184877). How they are drawn is asset-defined and NOT READ.
- The swap key hint ("F3" in the pictures): no script line in these classes writes a key name. Which widget draws it is NOT ESTABLISHED. LOOKED AT: it sits directly under the portrait.
- What is not in the spectre display. The puck state, the swap-queued notice and the travel countdown are separate, per-player widgets:
  - `JS_RedeployEquipmentWidget`, the puck icon (READ 92586-92612). It dims to 0.2 while redeploying or targeting, and `PendingSwapPanel` shows on `isSwapPending`.
  - `JS_RedeployCountdownWidget` (READ 93385-93440).
  - `JS_RedeployStatusWidget` (READ 96718-96765).
  All three read `DataStores.local.viewTargetPlayer` (the player), not a body.
- The weapon of the spectre: no read in these classes (READ 184644-184729, 89776-89817).

How the wrapper is made and kept up to date: READ 96589-96625. `Construct` sets up four Autoruns: the fill (96591-96598), the page (96599-96604), the call-to-action (96605-96619) and the round reset (`ResetStatus`, a Blueprint event, at round state 3; 96620-96626). No tick: `DisableNativeTick` (96657). Who constructs the wrapper is NOT READ (asset).

## 2. How "the spectre" is found, and every one-spectre assumption

- READ 96592-96596: `avatarStateArray = [...lastActiveViewedPlayer.avatarStates.values()]`. Then `SpectreStatusWidget0.SetWidgetAvatarState(owner, avatarStateArray[0].owner, 0)` and `SpectreStatusWidget1.SetWidgetAvatarState(owner, avatarStateArray[1].owner, 1)`. **Exactly two, by position.**
- READ 96600-96603: `AvatarSwitcher.SetActiveWidgetIndex(SpectreStatusWidget0.WidgetAvatarState === viewTargetAvatar.owner ? 1 : 0)`. **"The other one of two."**
- READ 96610-96614: `inactiveAvatarState = avatarStateArray.find(a => !a.isActive)`. This is the first inactive body in store order, not the chosen one.
- READ 183287 and 183328-183337: the player store's `avatarStates` is a `Map` filled once, in the constructor, from `playerState.AvatarStates` in that order. READ: no other `avatarStates.set` on a player store (the only other hit is the global avatar map, 181577).
  - INFERRED: entries [0], [1], [2] are alpha, beta, omega, if the list order at construction is the order the colours step names (`mod/three-body-colours.js`; the store step names panel n "body n of ps.AvatarStates", `mod/candidate/three-body-store-2.js` 50).
  - MEASURED earlier (`logs/store4-readings.txt` line 142, the third panel's display path "game"): `localPlayerStateStore.avatarStates.get(<omega's id>)` returned a store. So the map holds omega.
- READ 183170-183180: `lastActiveViewedAvatar` is the viewed body's store, and undefined when that body is dead. A dead viewed body therefore leaves the page as it was (INFERRED from 96600-96601).
- Is anything written for a list of bodies? Yes, the per-body widgets:
  - `AvatarStateWidget` takes any avatar state and index (184644).
  - `JS_PortraitWidget.SetFromAvatarState` / `SetFromPlayerStateAndAvatarHandle` loop over `GetAvatarStates()` (191141-191168). Its assert message names only states 0 and 1 (191153), but the loop is general.
  - The world markers are per pawn (`updateIndicatorIcon`, 78212-78221).
- The containers are all written for two bodies; see section 6.

## 3. Placement

- READ: no script line sets a parent, slot, anchors, position, size or padding for `JS_PlayerStatusSpectreStatusWrapper` or its children. Every field is BindWidget (96628-96643, 89819-89826, 191230-191233).
- READ 94840-94891: `JS_InGameHUDWidget` binds a `Canvas` (UCanvasPanel), header, announcers, practice widget, minimap and buy-request widgets. It does not bind the wrapper.
- READ 97259-97262: `JS_SpectreHUDWidget` binds only `KillCeremonyWidget`. Its class comment calls it deprecated and the `JS_InGameHUDWidget` comment says parts are still in Blueprint (94917, 97288).
- READ 101352-101390: the HUD actor `ScriptHUD` has no field for either in-game widget (its fields: `Features`, `EndOfMatchScoreboard`, `Scoreboard`, `BuyMenu`, maps, `InGameMenu`, class fields).
- INFERRED (from the three reads above): the wrapper sits somewhere in an asset-defined widget tree. A script reaches it only by a class search, as kept steps do for other game widgets: `UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],X.GetDefaultObject().GetClass(),false).FoundWidgets` (`mod/restore-local-offline-ui.js` 16, 26, 56; that step is in every start, `tools/range-setup-manifest.ps1` 43).
- Reachable named children: from the wrapper, `AvatarSwitcher`, `SpectreStatusWidget0`, `SpectreStatusWidget1`, `CallToActionWidget`. From a status widget, `Portrait` and `LowHealthBackground`. From the portrait, `PortraitImage`. The wrapper's parent and slot are reachable only by `GetParent()` and `.Slot`, forms the store step used on its panels (`three-body-store-2.js` 209, 321, 761).
- LOOKED AT (section 7): the display sits at the bottom centre, between the health box and the ability icons.

## 4. How the store step made and placed a further game widget (`mod/candidate/three-body-store-2.js`)

READ, with its line numbers. MEASURED in sessions store2, store3 and store4, per its header (48) and the commit record. The engine accepted every form it uses.

| purpose | form | line |
|---|---|---|
| reach the game widgets | `LibScript.GetHUD()`, `.BuyMenu`, `menu.PlayerStatusBody1` | 152-154, 320 |
| find the row | `b1.GetParent()`; class check `LibSystem.GetPathName(row.GetClass())` against `UMG.HorizontalBox` | 321-323 |
| check the row | `row.GetChildrenCount()`, `row.GetChildAt(i)` | 324 |
| the class | `const k=b1.GetClass()` | 754 |
| make it | `const w3=new k(menu)` (outer = the menu widget) | 755 |
| set fields before adding | `w3.BodyDisplayType=…`, `w3.bIsPrimary=…`, an own property `w3.ShowInventoryWeapons=fn` | 758-760 |
| read slots | `UHorizontalBoxSlot.Cast(b1.Slot)`; `s.Size`, `s.Padding`, `s.HorizontalAlignment` read as numbers | 761-762, 162 |
| add it | `const slot3=row.AddChildToHorizontalBox(w3)` (the game's form, bundle 118327); check `w3.GetParent()===row` | 765-767 |
| set slots | `new FSlateChildSize()` (`SizeRule`, `Value`), `new FMargin()` (`Left`…`Bottom`), `s.SetPadding(m)`, `s.SetSize(z)`, `s.SetHorizontalAlignment(n)` | 164-168, 768-770 |
| bind it to a body | the game's own `w.SetPlayerState(ps)`; fallback `w.CleanupDisposers()` then `w.Autorun(fn)` (the fallback was not needed in store4: "binding game", `logs/store4-readings.txt` 142) | 565-574 |
| visibility | `w.GetVisibility()`, `w.SetVisibility(n)` | 774-775, 622-624 |
| colour, text | `m.SetBrushColor(new FLinearColor)`, `m.SetColorAndOpacity(FLinearColor)` on images, `SetText(FText.AsInvariant(...))`, `FSlateColor.SpecifiedColor` | 350, 403-411 |
| delegates | `d.Add(fn)` / `d.Remove(fn)` for its own function; `d.Add(cell,cell.handlePurchasePressed)` / `d.Remove(cell,cell.handlePurchasePressed)` only with the cell's own class method; `d.Broadcast()`, `d.IsBound()`; `OnMouseButtonDownEvent.Bind(fn)`, `.Unbind()`, `.Execute(new FGeometry(), new FPointerEvent())` | 541-553, 599-600, 714, 783, 618, 729 |
| remove it | `w.CleanupDisposers()`; `S.row.RemoveChild(w)`; check `w.GetParent()!==S.row` | 626-629 |
| put the layout back | first panel's slot set again from saved numbers by new structs; check `row.GetChildrenCount()===2` and the order | 652-654, 659 |
| own properties put back | `delete w.X` then compare with the prototype's | 633-639 |

READ, the lesson in its header (36-39): a slot struct read from a slot is live. Keep slots as numbers and write new structs.

## 5. What our three-body steps do to the HUD, and which body the game's display shows

- `mod/three-body-colours.js` (loaded by the three-body start, `tools/start-merged.ps1` 71). It writes each waiting body's `PlayerIndicator` `Label` and `IndicatorIcon.Color` (READ 23-27, 232-272) and restores them (411-415). It follows `ps.GetNextUncontrolledAvatar()` (290). It does not touch the spectre display.
- `mod/candidate/three-body-colours-2.js`: the same marker writes (READ 29, 239-274, 440).
- `mod/three-body-presentation.js`: look-alike `UJavascriptWidget` labels "BODY <name>", "PUCK <name>" at (24, 64) and (24, 98), name badges over the waiting bodies, and a puck badge (READ 33-80, 238-239). It is loaded only on the older route (`tools/three-body-practice.ps1` 35). The batch route lists the puck key step, colours, the paint-root step and puck paint (`tools/start-merged.ps1` 70-73). INFERRED from the pictures: none of these labels is on screen in threebody10/11 or twopucks1.
- `mod/candidate/three-body-hud-cue.js` (in no start, never run): would colour the puck icon's `DisplayImage` and `Portrait.SetShadowColor` on both status widgets. Its study is `tools/pending/three-body/cue-and-choice.md`.
- Puck key (`three-body-puck-key-2.js`, `-4`, `-5`), puck paint, two pucks: no HUD writes (grep count 0). The exception is a comment in two-pucks (25, 45) that the HUD keeps its countdown.
- Store step: the buy menu's panels only (section 4).

Which body the game's single display shows (INFERRED from READ 96595-96602, with store order alpha, beta, omega):

| in control | page shown | body never shown |
|---|---|---|
| alpha | page 1 = beta | omega |
| beta | page 0 = alpha | omega |
| omega | page 0 = alpha | beta |

- It does not change when the puck key selects the other body. The key's `chooseOther` reorders `ps.AvatarStates`, calls `UpdateNextAvatarState()` and puts the order back in the same call (READ `three-body-puck-key-2.js` 188-201). The wrapper reads the player store, which is built once (183328). INFERRED: not affected.
- It changes after a body switch, through `lastActiveViewedAvatar` (96600), as in the table.
- The selected ("next") body is `ps.GetNextUncontrolledAvatar()`. It is used by the swap (bundle 19709) and the colours step (290), never by the wrapper.

## 6. Other HUD places that assume one spectre

| place (bundle) | assumption | in the practice range? |
|---|---|---|
| wrapper call-to-action, 96610-96616 | first inactive store entry, not the chosen body | on screen (part of the bottom bar); whether the range ever calls to action is not read |
| top-bar header `JS_PlayerStateWidget.SetPortraitPlayerState`, 195955-195962; `JS_PlayerHeaderWidget`, 102398-102421 | two slots; every non-primary body goes to `AvatarWidgetSecondary`, so the last (omega) wins | only if `bFeatureHeaderTeams` is on in practice (asset; 94810); LOOKED AT: no header in the pictures |
| scoreboard row, 99661-99668; store getter `secondaryAvatar`, 183570-183572 | `FirstCharacter` index 0, `SecondCharacter` index 1 (the first non-primary); omega never shown | only if the scoreboard opens in the range (`bFeatureScoreboard`, asset); not looked at |
| minimap player icon footsteps, 66669-66680 | `GetNextUncontrolledAvatar()`: one other body | minimap: LOOKED AT none on screen in the range |
| minimap icon hearing zone, 66631, 66641 | per body (`!isActive`): works for any number | as above |
| ability icons `evaluateFireAbilityState`, 93616-93636 | blocked or inactive by the next body only | yes; the semantics fit "the chosen body" |
| puck icon `JS_RedeployEquipmentWidget`, 92586-92612; countdown `JS_RedeployCountdownWidget`, 93403-93440; `JS_RedeployStatusWidget`, 96725-96765 | one redeploy per player (`redeployState`, `redeployFinishTime` on the player store, 183289-183294) | yes. With the two-pucks candidate (stage 15) only one travel can be shown at a time (INFERRED) |
| objective carried by spectre, 93153-93158 | one "spectre" notice with a portrait by index | no bomb in the range |
| end-round announcement portraits, 88656, 88664 | index 0 only | match only |
| spectre alert container, 97077-97079 | any inactive body's death → "Elimination" | works for any body |
| `JS_AvatarBottomBarWidget` damage sound, 89813-89816 | plays for the displayed inactive body | today only the page's body; omega's damage makes no sound (INFERRED) |
| world markers `PlayerIndicator`, 78212-78221 | per pawn | fine; our colours step names them |

## 7. Pictures (LOOKED AT, whole frames, 1280×720)

- `logs/shot-threebody10-001.png`:
  - Bottom centre, left to right: a box with a shield "0" and "100"; one portrait (helmeted face) with "F3" under it; three ability icons with "E X C"; "∞".
  - Bottom right: a faint puck icon with "F4".
  - Left edge, about y=446: an arrow with a red dot (INFERRED: an off-screen marker).
  - Spectres shown on the HUD: one.
- `logs/shot-threebody11-010.png`: the same layout and the same helmeted portrait. One spectre.
- `logs/shot-twopucks1-003.png`: the same layout with a different portrait (a face with ears and a red visor), ammo "12 / 48", and the weapon list at the right. Bottom centre is mostly covered by a white flash. One spectre.
- `logs/shot-twopucks1-005.png`:
  - The same layout and the ear-and-visor portrait; one spectre on the bottom bar.
  - Off the bar: a yellow ring with a down arrow at about (545, 690), and a blue ring at the left edge (about 30, 440). INFERRED: off-screen markers of the two other bodies (yellow alpha, blue beta), so the world markers show both other bodies while the bar shows one.
- Two faces appear across these pictures. Which body each belongs to is not readable from the picture.

## 8. PROPOSAL (not built, not run)

### What to create, and where
1. Find the local wrapper with the kept step's search form:
   `UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],JS_PlayerStatusSpectreStatusWrapper.GetDefaultObject().GetClass(),false).FoundWidgets`, filtered by `GetOwningPlayer()===pc`.
   - If the class global is not reachable: as a fallback, search a reachable base class and test for `AvatarSwitcher` plus `SpectreStatusWidget0`.
2. Take `k = wrapper.SpectreStatusWidget0.GetClass()`. This is the asset's bottom-bar class, the same widget the game shows.
   - Make `w = new k(wrapper)`. This is the store's `new k(outer)`, with a different class and outer.
   - Do not copy the whole wrapper. A second wrapper's own Autoruns (96591-96604) would bind it to entries [0] and [1] and choose the same page as the first, so both would show the same body. They re-run at every switch, because the page Autorun reads `lastActiveViewedAvatar`. Fighting them would be needed after every switch.
3. Add `w` to `wrapper.GetParent()`, beside the wrapper.
   - If that parent is a HorizontalBox: `AddChildToHorizontalBox` (the store's form). Then slot numbers copied from the wrapper's slot, set by new structs.
   - If it is a canvas or an overlay, the add and slot forms differ (section "new forms").
   - The side (left or right of the game's portrait) is a layout choice for the owner. Keeping it fixed avoids reordering forms.

### How the second entry is tied to its body (and what would defeat it)
- Call the game's own `w.SetWidgetAvatarState(ps, M, ps.AvatarStates.indexOf(M))` (BlueprintCallable, 184762-184766), after `w` is in its parent so that `Portrait` is bound.
- `M` is the body that is neither in control nor on the game's page. The game's page body is `(viewed === store[0]) ? store[1] : store[0]` (96602), or simply the `WidgetAvatarState` of the switcher's active page.
- The index matters only for the portrait (`GetAvatarStatePortraitFromIndex`, 191138). The wrapper passes the store position (96595). INFERRED: it equals the `ps.AvatarStates` index.
- Nothing inside the class reads an "other body" getter (READ 184644-184729, 89776-89817, 191131-191140). Only the wrapper's Autoruns choose bodies, and the new entry is not under them.
- A switch changes `M`. One look per engine frame by the colours step's timer (setInterval 1 ms plus `LibSystem.GetFrameCount`, `mod/three-body-colours.js` 30-38, 470; MEASURED there) reads the body in control and the page body. On a change it calls `SetWidgetAvatarState` again. That call does its own `CleanupDisposers` and re-binds (184645-184659).

### How both stay up to date
- They use only the class's own listeners: the store Autoruns for health, armour, ally, active, alive, heal or drain and negative effects (184660-184728), and the portrait's `AvatarPortraitChanged.Add(this, this.handlePortraitChanged)` (191219). The second is the accepted two-argument form with the class's own method, made by the class itself.
- The step binds no delegate. Its only callback is its timer.

### Colour and the selected mark
- Colour: `w.Portrait.SetShadowColor(<body hue>)`. This is the game's routine, which the game calls with `AllyRelativeColor` (88592). The same is done on the game's visible page. The hue is the colours step's palette. Whether the bottom-bar portrait shows a shadow is not established (191199-191201; `cue-and-choice.md` Check 3).
  - Not `LowHealthBackground`: the game rewrites it at every health change (89785-89790).
- Selected (`ps.GetNextUncontrolledAvatar()`): full opacity. The other spectre entry gets `SetRenderOpacity(0.5)`. This is the game's own way of dimming an unavailable HUD item (92595-92601), and no game Autorun writes RenderOpacity on these widgets (READ 96591-96625). Before any write, read the original opacity and shadow colour of the game's two status widgets.

### Removal
1. Stop the timer.
2. `w.CleanupDisposers()`, then `parent.RemoveChild(w)` (the store's forms). Check `w.GetParent()!==parent` and the parent's child count and order as before.
3. Put back every written number: the game widgets' opacity and shadow colour, and any sibling slot touched, from saved numbers by new structs.
4. Check that the portrait's binding is gone with `ps.AvatarPortraitChanged.IsBoundToObject(w.Portrait)` (the game's form, 97212). It depends on `Destruct` running (191114-191117). If it stays bound it is harmless (the handler checks `PlayerState` and index, 191213), but report it.

Also: remove and re-make when the wrapper found is a different object (HUD rebuilt), when the range is left, or when the roster changes.

### Inert without three bodies
As the store step: the standalone range, `ps.AvatarStates.length===3`, `GetMaxAvatarsPerPlayer()===3` and three distinct states (`three-body-store-2.js` 147-150, 304-308). Otherwise return and say why, and create nothing.

### New engine call forms (not used by the store step), to try alone first
1. `JS_PlayerStatusSpectreStatusWrapper` as a global, and `GetAllWidgetsOfClass(...)` with it. The search form runs every start with other classes (`restore-local-offline-ui.js` 16).
2. `w.GetOwningPlayer()` (offline-ui 56: kept, but new to the store step).
3. `new k(wrapper)` with k = the bottom-bar class and a widget outer that is not a menu (the same form, a new class).
4. The add form for the wrapper's real parent: `AddChildToHorizontalBox` (known) or `AddChildToCanvas` / `AddChildToOverlay` / `AddChild` / `InsertChildAt` (new). Plus that slot class's setters: for a canvas `UCanvasPanelSlot.Cast`, `SetPosition`, `SetSize(FVector2D)`, `SetAnchors(FAnchors)`, `SetAlignment`, `SetAutoSize`, `SetZOrder` (all new).
5. `w.SetWidgetAvatarState(ps, state, index)` from a step (the game calls it from script, 96595).
6. `w.Portrait.SetShadowColor(FLinearColor)` (written in the HUD-cue candidate, never run).
7. `SetRenderOpacity(n)` on a game widget (game form 92595).
8. `ps.GetAvatarStatePortraitFromIndex(i)` read, for i = 0, 1, 2.
9. `delegate.IsBoundToObject(obj)` (game form 97212).
10. `wrapper.AvatarSwitcher.GetActiveWidgetIndex()` and `GetActiveWidget()` reads (game forms 97083; the HUD-cue probe would read the first).

Not new: `GetClass`, `GetParent`, `GetChildrenCount`, `GetChildAt`, `GetChildIndex`, `RemoveChild`, `CleanupDisposers`, `SetVisibility`, `GetVisibility`, `new FLinearColor`, setInterval with `GetFrameCount`, `ps.GetNextUncontrolledAvatar()`, `pc.K2_GetPawn().AvatarState`.

### What could go wrong
- The parent is unknown. If it is a canvas, the new entry lands at (0, 0) or overlaps until positioned. If it is the bar's row of four boxes, an add at the end puts it after the ammo box, and placing it beside the portrait needs `InsertChildAt`.
- The visible frame, the "F3" label and the call-to-action may belong to the wrapper. The new entry would then be a bare portrait without them (NOT ESTABLISHED, see section 1).
- `GetAvatarStatePortraitFromIndex(2)` may return null. The image is then hidden (191118-191119, 191186-191187), so omega's entry would be blank.
- For up to one frame after a switch, the entry shows the body now in control. `IsActiveChanged(true)` fires, and the Blueprint's active look is unknown.
- Sounds: the entry adds damage and heal sounds for the second waiting body (89792-89817). If it ever showed the same body as the game's page, the sounds would double.
- Round reset: the wrapper's `ResetStatus` (96620-96626) is not called for the new entry. Range relevance is unknown.
- HUD rebuilt or range left: the entry is orphaned unless the step watches the wrapper's identity.
- The engine may refuse a form that the offline stand-in accepts (project memory: the stand-in accepted forms the engine refused). Every form above must be tried alone in the game first.
- The puck key's temporary reorder of `ps.AvatarStates` (`three-body-puck-key-2.js` 195-200) happens inside one call. INFERRED: the timer never sees it, because script runs on one thread.

### What a session must read before building (one probe, read-only)
1. Wrappers: their count, the owner, `GetParent()` with its class path, `.Slot` with its class path and slot numbers, and the parent's children with their class paths and order.
2. `AvatarSwitcher.GetChildrenCount()`, and `GetChildAt(i)===SpectreStatusWidget i`.
3. The class paths of `SpectreStatusWidget0`/`1`, and each one's `WidgetAvatarState` id against the `ps.AvatarStates` ids.
4. The active page with each body in control.
5. `GetAvatarStatePortraitFromIndex(0..2)`, the portraits' `MaterialDynamic` presence and `ShadowOffset`.
6. A picture of the bottom bar in each of the three bodies.


## Corrections found by the build (December 12, evening)

The author and the checker of the HUD build read this study's citations against the game's script. Three statements above are wrong:

- It calls the insert form (InsertChildAt) new to the game. The game already uses it (bundle 169655). The step uses the add forms anyway.
- It gives the dim value as 0.5. The game's own value at bundle 92596 is 0.2, and the step uses 0.2.
- Its form for making a widget at run time leaves out SetOwningPlayer, which the game calls (bundle 60604, 61279, 65823, 75647, 75655).

Bundle 88592 (the shadow colour) is the announcer's portrait, not the bottom bar's. It shows that the routine is the game's own, not that it shows on this widget.

Confirmed as right: the bottom-bar widget at 89769 (its SetWidgetAvatarState at 89776-89781 calls the base routine and then the portrait's), the base class at 184623 (an early return on the same body at 184644), the game's call form at 96595-96596, the portrait's bind and unbind at 191212-191227, and the wrapper at 96588-96659 (also read by the lead).

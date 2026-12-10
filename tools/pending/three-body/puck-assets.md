# The game's own puck in the client's files (December 9)

Task: find out from the client's files what the original puck looks like and how its materials are built, so the owner's three pictures can be compared with it. Nothing was launched. Marks: READ (file and line), MEASURED (a file produced here or a log), INFERRED.

## Result in one line

**Stopped at step 2.** All 30 content archives of the installed client have an encrypted index. Under the rules of this task nothing was extracted, no key was used and no way around the encryption was tried. So the material parameters, the parent material and the textures are **not read**, and there is no contact sheet.

## 1. Where the client's content is

- The installed client is `runtime/client/LATEST_STOCK/`, unpacked from `downloads/LATEST_STOCK.zip`. Its entries are listed in `downloads/client-inventory.json`, written by `tools/inspect-client-archive.py` (READ, lines 6-10).
- The content is in `runtime/client/LATEST_STOCK/Spectre/Content/Paks/`: `pakchunk0-WindowsClient.pak` (4,381,419,795 bytes) and `pakchunk0_s1` … `pakchunk0_s29` (30 `.pak` files, each with a `.sig`). READ `downloads/client-inventory.json` 3705-4060; MEASURED by listing the folder.
- `runtime/inspected-assets/` holds only `Spectre/Config/Default{Engine,Game,Input}.ini` and `Spectre/Content/ScriptBundles/shipping-bundle.js` (MEASURED, listing). No `.uasset` exists anywhere under `runtime/` or `downloads/` (MEASURED, `find`).
- How those files were taken out is not written down in the notes. The repository has, since the v50 baseline commit `af19cfa`, a community extraction guide (`downloads/community-wiki.md` 43-464), a QuickBMS script made from it (`tools/spectre-latest.bms`, by `tools/prepare-wiki-script.py`) and a C file named `tools/wiki-embedded-decrypt.c`, plus `runtime/quickbms/`. INFERRED: the bundle was taken out that way. **None of these was used or opened beyond the first lines in this round.**

## 2. Can the archive's index be read as it is: no

MEASURED with a reader of my own (scratchpad `pak_trailer.py`; it reads only the last 256 bytes of each pak and the first bytes of its index, without any key). Output in the scratchpad `trailers.json`. For all 30 paks:

- the pak trailer magic `0x5A6F12E1` is at 204 bytes from the end; the version is 11;
- the "encrypted index" flag is **1**; the encryption-key GUID is all zeros;
- the index does not start with a mount-point string (an unencrypted v11 index starts with a short length and `../../../`). The first four bytes read as lengths like 266,906,590;
- the first 64 KiB of each index has an entropy of 7.98 to 7.998 bits per byte, the value of encrypted (or random) data;
- the compression name in the trailer is `Zlib`, not Oodle.

So no entry names can be listed from the archives as they are, and the per-file data could not be checked either (the file table that would locate them is in the encrypted index). Steps 3 to 5 were not done.

## 3. What is known without the archive

From an object list taken from the running game in an earlier run (MEASURED `logs/range-objects.tsv`; rows by first column). These are the packages that were loaded in the range whose path contains Puck, Duality or Redeploy (sounds left out):

- mesh `/Game/Gameplay/Duality/Base/Meshes/SK_DualityPuck`, with `SK_DualityPuck_InkData` and `SK_DualityPuck_PhysicsAsset` (78723, 78725, 79042);
- material instances `/Game/Gameplay/Duality/Base/Materials/MI_DualityPuck_Body` and `MI_DualityPuck_Body_2`, both of class `MaterialInstanceConstant` (79043-79044, 79055-79056; class row 1983);
- textures `/Game/Gameplay/Duality/Base/Textures/T_DualityPuck_BCL`, `T_DualityPuck_BCL_02`, `T_DualityPuck_LightMasks`, `T_DualityPuck_FXMasks` (79045-79052), `T_Puck_Center_Mask` (67464);
- material function `/Game/Shared/MaterialFunctions/MF_Puck_Electric` (68187);
- interface icons `/Game/UI/SharedAssetsFrosted/Icons/SpectrePuckIcon_Left` and `_Right` (24407-24410); also `/Game/UI/NewMain/SpectrePuckButton`, `/Game/UI/Main/MainMenu/Shared/LoadingSpinner_SpectrePuck`, the lobby prop `/Game/Data/LiveSceneCapture/Props/BP_LobbyProp_Puck`;
- recall effects `/Game/Gameplay/Duality/Recall/MaterialInstances/MI_Duality_Recall_Traveler_Cloud` and `/Game/Gameplay/Duality/Recall/NiagaraSystems/NS_Duality_Recall_Puck`.

The object list gives names and classes only; it does not show the parent of a material instance. The packages loaded just before the puck (79035-79041) are the heavy rifle's (`M_Spectre_HoloUI_Master`, `T_AR_Heavy_Barrel_BCL/LightMasks/FXMasks`, `MF_HSVtoRGB`, `DynamicBranch`); being next in load order does not show which material is the puck's parent.

What the names suggest (INFERRED from names only, not read):
- The texture set `BCL` + `LightMasks` + `FXMasks` is the same set the game's weapons use (`T_AR_Heavy_Barrel_BCL`, `_LightMasks`, `_FXMasks` above). INFERRED: the puck's parent is probably the same kind of master material as the weapons'. The community guide describes `BCL` as base colour with line art in alpha (`downloads/community-wiki.md` 466-479; a community note, not a reading of the game).
- Two instances with two colour textures (`BCL` and `BCL_02`) fit a mesh with two material slots. Whether these are the two shell halves, or a body and a core, is not known.
- `T_Puck_Center_Mask` and `MF_Puck_Electric` suggest an animated glowing centre handled inside the material.

## 4. The owner's pictures (looked at, impression only)

Looked at with the Read tool: `reference/puck-blue.webp`, `puck-red.webp`, `puck-yellow.webp`. Pillow is not installed (MEASURED: `import PIL` fails), so no copy or contact sheet was made.

My impression: each is the same rendered object in one colourway. One shell half is painted in the colour, with two black clamps and a chevron-and-bars marking (white on blue and red, black on yellow). A black frame in the middle holds a glowing square in the colour, with four short glowing bars and a bracket in the colour. The other half is matte black, with a coloured trim on its outer edge. There are small differences between the three: on the black half the blue picture shows a silver strip, while the red and yellow pictures show one black clamp. The style looks like an illustration, not a picture taken in the game; this is not checked.

## 5. Comparison: what can and cannot be said

None of the questions in step 6 can be answered from the files in this round:
- whether the original has two shell halves, a glowing core, clamps or a chevron: NOT READ (the mesh and textures are in the encrypted archives);
- which parts take a colour through the material's own parameters (one tint, two halves, the glow): NOT READ (parameter names and values not read; the parent material not identified).

What can still be said for the planning (INFERRED):
- Two material instances mean a dynamic instance can be made per slot, so if the two slots are the two halves, each half could get its own value. This is only possible if their parent offers a colour parameter.
- Parts of the pictures that sit in the colour texture (the chevron marking, its white or black colour, the clamps) would not change through a tint parameter if they are painted into `BCL`; changing them would need other textures, which the rules do not allow without the owner's word.
- Only the projectile trail's `'Color'` parameter is READ so far (bundle 68129, per `puck-swap.md` 95).

## How the gap could be closed without touching the archive

This is the owner's choice; none of it was done.
1. **From script in a test run** (design.md stage 0): read from the live `MI_DualityPuck_Body` / `_Body_2` their parent material's name and the parameters the instances set (scalar, vector, texture), and take a picture of the puck in hand, in flight and landed. This reads the game's own data through the engine without decrypting anything. It needs a run authorised by the owner.
2. **Decrypting the archives** (the community route already present in the repository): this goes against this task's rule not to defeat the client's protection. It needs the owner's own decision, and it was not done here.

## What I could not establish

1. Any entry list of the archives (the index is encrypted).
2. The parent material of `MI_DualityPuck_Body` and `MI_DualityPuck_Body_2`, and any of their parameter names or values.
3. What the original puck looks like: no texture or mesh was read, and no picture of the puck from a run was found among the logs whose names mention puck or redeploy.
4. Whether the mesh's two slots are the two shell halves.
5. What `MF_Puck_Electric` exposes, and whether the core's glow has a colour parameter.
6. How `runtime/inspected-assets` was made (not written down; INFERRED as the community route).

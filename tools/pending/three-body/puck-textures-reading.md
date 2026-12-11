# The puck's textures as picture files: what is read, what the owner gets, how pictures come back (December 10)

Written before any run. Nothing was launched, nothing was built, no content archive was opened. Marks: MEASURED (a log of an earlier session), READ (file and line), INFERRED (anything else, said why).

Owner's words: "the puck needs to be recolored" and "give me the asset for the puck. I can recolor it by hand".

Files: the probe `mod/probe/three-body-puck-textures.js`, its offline test `tools/test-three-body-puck-textures.cjs` (stand-ins; passes), the session `tools/pending/three-body/stage7/run-stage7.cmd` (made by `make_stage7_cmd.py`), its terms `stage7/terms.md`, the reader `tools/read-three-body-stage7.py`.

## 1. What is already known about the paint (no new reading needed)

- The parameter names are not unknown any more: they were MEASURED in session threebody1 (`logs/feel-threebody1-script-26-three-body-look-materials-1.json`) and threebody0 (`-script-36-...materials-1.json`). The puck in hand (`BP_RedeployThrow_Equipment_C`, component `ItemMesh`, mesh `SK_DualityPuck`) has two slots, each holding a dynamic instance the game made (`MaterialInstanceDynamic_...`) whose parent is `MI_DualityPuck_Body` (slot 0) or `MI_DualityPuck_Body_2` (slot 1). Both are `MaterialInstanceConstant`s over `MI_Spectre_Weapon_Master` over `M_Spectre_Weapon_Master`. Their texture parameters: `Base Color + Linework` = `T_DualityPuck_BCL` (Body) or `T_DualityPuck_BCL_02` (Body_2), `Light Masks` = `T_DualityPuck_LightMasks`, `FX Masks` = `T_DualityPuck_FXMasks` (both slots). `colours-and-labels.md` 57 already names `Base Color + Linework` as MEASURED. `puck-assets.md` 72 ("parameter names not read") is older than those sessions.
- The thrown puck (`GAP_RedeployThrowProjectile_C`, component `Mesh`, `SM_DualityPuck`) holds the two constant instances themselves, slot 0 `MI_DualityPuck_Body_2`, slot 1 `MI_DualityPuck_Body` (MEASURED `logs/feel-threebody0-script-34-three-body-look-flight.json`): the reverse order of the hand. The landed disc (`PuckStaticMesh`) holds two dynamic instances of the game's over `_Body_2` and `_Body` in that order (MEASURED `-script-35-...disc.json`, `-script-36`).
- So the shell's green is in the two colour textures (`BCL`, `BCL_02`), shared by the hand, the throw and the disc. The masks are data (which parts glow, where effects go), not paint (INFERRED from their names and from `puck-assets.md` 42).

## 2. Every engine routine the probe calls, and what is READ about it

The decisive limit first: **the calling form of the rendering routines is not READ in any file of this repository.** The game's script bundle has typings only for its own script classes (READ: `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js` 66816, `{ kind: 21, parameters: [...] }` records of script methods) and never calls `UKismetRenderingLibrary` or `UCanvas.K2_DrawTexture` (MEASURED by grep: no hit for `CreateRenderTarget2D`, `BeginDrawCanvas`, `DrawTexture`, `ExportRenderTarget`, `ImportFile`; `colours-and-labels.md` 57 found the same). The threebody3 reply (`logs/feel-threebody3-script-3-three-body-choice-engine.json`, written by `mod/probe/three-body-choice.js` 131-149) gives the KIND only (`typeof` = `function` for all sixteen). The engine's object list names the class's 21 functions with rewritten names (`logs/native-objects.tsv` rows 21002-21022, outer `KismetRenderingLibrary` at row 2690), so not even the routine list can be matched by name. **The calls below follow Unreal Engine 4.27's published declarations (INFERRED: from the engine's public headers as I know them, not read here).** Each routine is called once per file in one form; no variant is tried. The probe's word `routines` reads, before anything is called, each routine's kind and its script arity (`.length`) and whether the script exposes the two engine enums (`ETextureRenderTargetFormat`, `EBlendMode`; both exist in the engine's object list, `logs/native-objects.tsv` rows 9126 and 8889). Whether the owner accepts calls made on that basis is the owner's decision before the launch (terms).

| Probe line | Routine as called | Basis |
|---|---|---|
| 242 | `UKismetRenderingLibrary.CreateRenderTarget2D(GWorld, width, height, format, clearColour, false)` | INFERRED 4.27: `(WorldContextObject, Width, Height, Format, ClearColor, bAutoGenerateMipMaps)`, returns the render target |
| 245 | `UKismetRenderingLibrary.BeginDrawCanvasToRenderTarget(GWorld, target)`, then `.Canvas` and `.Context` of the reply | INFERRED 4.27: out parameters `Canvas`, `Size`, `Context`. READ that out parameters come back as fields of the reply: `GetAllInventoryItems().OutItems` (`mod/three-body-colours.js` 220, MEASURED working in threebody5) |
| 252 | `canvas.K2_DrawTexture(texture, (0,0), (w,h), (0,0), (1,1), white, opaque, 0, (0.5,0.5))` | INFERRED 4.27: `(RenderTexture, ScreenPosition, ScreenSize, CoordinatePosition, CoordinateSize, RenderColor, BlendMode, Rotation, PivotPoint)` |
| 258 | `UKismetRenderingLibrary.EndDrawCanvasToRenderTarget(GWorld, context)` | INFERRED 4.27; called whenever the begin returned, also when the draw failed |
| 265 | `UKismetRenderingLibrary.ExportRenderTarget(GWorld, target, folder, '<texture>.png')` | INFERRED 4.27: `(WorldContextObject, TextureRenderTarget, FilePath, FileName)`, returns nothing; INFERRED: an 8-bit target is written as PNG, a 16-bit float one as EXR or HDR. The reader tells the format by the file's first bytes |
| 299 | `UKismetRenderingLibrary.ImportFileAsTexture2D(GWorld, absolute path)` | INFERRED 4.27: `(WorldContextObject, Filename)`, returns a new texture or nothing for a missing or unreadable file |
| 308 | `M.CreateDynamicMaterialInstance(GWorld, material)` | READ: the bundle calls it with these two arguments (`shipping-bundle.js` 2373 and 39092 through `LibMaterial`; `UKismetMaterialLibrary.CreateDynamicMaterialInstance(this, ...)` at eight sites) |
| 311, 315 | `instance.SetTextureParameterValue('Base Color + Linework', texture)` | READ: `shipping-bundle.js` 91334 (`dynamicMaterial.SetTextureParameterValue('Texture', verbIcon)`); the name MEASURED (section 1) |
| 312, 341 | `component.SetMaterial(slot, material)` | READ: `shipping-bundle.js` 5517 and 6712 |
| reads | `GetNumMaterials`, `GetMaterial`, `GetMaterialSlotNames`, `IsVisible`, `SkeletalMesh`/`StaticMesh`, `Parent`, `GetBaseMaterial`, `Scalar/Vector/TextureParameterValues` with `ParameterInfo.Name` | READ: `mod/probe/three-body-look.js` 214-257, MEASURED working (threebody0, threebody1) |
| reads | `texture.Blueprint_GetSizeX()` / `GetSizeY()` | READ: `shipping-bundle.js` 91330 |
| reads | `texture.SRGB` | not READ anywhere; read inside a guard, its value or failure shown; if unreadable the probe takes the colour parameter as sRGB and the masks as not (INFERRED from their names) |
| 176 | the test input by name: `UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'](controller, action, 0 or 1)`, actions `DualityEquipment` and `AbilityCancel` | READ: `mod/probe/three-body-key-walk.js` 94, 97, 166-173, 195; MEASURED working in threebody4b and threebody6 |

Formats (INFERRED, 4.27 numbering, used only when the script exposes no enum object; the reply says which, `format-source`): `RTF_RGBA8` = 2 for the masks, `RTF_RGBA8_SRGB` = 3 for the colour textures, `BLEND_Opaque` = 0. Why two formats (INFERRED from how the engine's canvas and render targets handle gamma): an sRGB texture is sampled into linear values, and only an sRGB target writes them back as the same 8-bit values; a mask texture is not sRGB and keeps its values in a linear target. If `RTF_RGBA8_SRGB` does not mean 3 in this build, the colour files come out in another format or darker: the reader prints each file's kind, size and PNG header, and the owner sees the picture.

Paths (READ `tools/run-hands-off-session.ps1` 119-121, 344-345): the runner gives every script stage the logs folder as `global.scriptStageLogs` (the repository's `logs`); the probe takes its parent and adds `runtime/puck-textures/<folder>`. The folder words are spelled in character codes in the probe (the engine rewrites reflected names in script text, string literals included; the runner spells the logs folder the same way, 330-331). No reply carries an absolute path. The session command makes the four folders before the run.

Words (READ `tools/run-hands-off-session.ps1` 332-338): the runner splits a stage at `:` into file, word and seconds and refuses a word outside `[A-Za-z0-9._-]`. So the words are `apply-swap`, `apply-alpha`, `apply-beta`, `apply-omega` (the probe also takes `apply:<x>` from a caller that can send it).

Size: the bridge takes a script of at most 65,535 characters (READ `tools/LocalRangeBridge.cpp` 643); the probe is under 60,000 (checked by the test). Replies are kept under 7,000 characters by paging (`page-<n>`) and refused above 8,191.

## 3. What the owner will get (after the session has run, not before)

In `runtime/puck-textures/original/` (outside the repository; `runtime/` is ignored by git, READ `.gitignore` 2):

| File | What it is |
|---|---|
| `T_DualityPuck_BCL.png` | the paint of one shell half (`MI_DualityPuck_Body`, slot 0 of the hand): colour, and in its alpha whatever the game keeps there (the community guide says line art, `downloads/community-wiki.md` 466-479: a community note, not a reading) |
| `T_DualityPuck_BCL_02.png` | the paint of the other half (`MI_DualityPuck_Body_2`, slot 1 of the hand) |
| `T_DualityPuck_LightMasks.png` | the light masks of both halves (data: which parts light up) |
| `T_DualityPuck_FXMasks.png` | the effect masks of both halves (data) |

Each at the texture's own size (the probe reads it from the texture). The two to recolour are the `BCL` files; the masks are exported so that the owner can see which parts glow, and are not loaded back. Not established before the run: whether the files are PNG (section 2), whether the alpha channel was kept in the same file (the reader says, per file, whether the alpha channel holds more than one value; if not, the alpha was not kept and a separate route is needed: the canvas cannot write alpha alone without a material that shows it), and whether the texture's sharpest level was in memory when drawn (the puck in hand is close to the camera; not measured).

## 4. How the owner hands recoloured pictures back

Into `runtime/puck-textures/alpha/`, `runtime/puck-textures/beta/` and `runtime/puck-textures/omega/` (made by the session command), under the SAME file names as the originals: `T_DualityPuck_BCL.png` and `T_DualityPuck_BCL_02.png`, at the same size, as PNG with the alpha channel kept as it came. A body whose folder holds only one of the two keeps the game's paint on the other half. The probe word `apply-alpha` (`-beta`, `-omega`) loads them through the engine's own import and shows them on the puck in hand; `restore` puts the game's materials back. This session (threebody7) does NOT use the owner's folders: it proves the way back with `apply-swap`, which loads the two exported files themselves and shows each on the other half. Showing the owner's pictures on every puck of the body in control (in hand, thrown, landed) is a later step, not written here.

## 5. These pictures never enter the repository

The repository is public. The exported textures are the game's art; the owner's recoloured pictures are derived from it. Both live only under `runtime/puck-textures/`. No file of this stage copies them anywhere: the probe's replies (saved under `logs/`, also ignored by git, `.gitignore` 3) hold texture names, sizes, formats and return values only; the reader prints file names, byte sizes, the PNG header and a yes or no for the alpha channel, never pixels; the command lists names, sizes and times of the files (`logs/threebody7-puck-textures-before.txt`, `-after.txt`). The screen pictures the session takes (`logs/shot-threebody7-*.png`) are pictures of the screen, as in earlier sessions, and stay in `logs/`. Nothing here is to be committed except the seven files named at the top.

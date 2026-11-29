# v63 research: the two overlap component classes and how their objects are constructed

File-only research, November 28-29. Nothing was launched. Labels: READ (from the saved image `runtime/client-image.bin` or a source file), MEASURED (from a saved dump or log, file named), INFERRED (from what, said). Addresses are RVAs, image+0x... . Saved image base: 0x7ff7831e0000 (READ: entry [7] of table image+0x7662308, at image+0x7662340, holds 0x7ff7862a1670 = base + 0x30c1670, the tick).

Helper scripts used (scratch, not part of the project): `C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\v63\` - `findrip.py` (every rel32 / rip-relative displacement in code that resolves to an RVA), `absref.py` (every 8-byte absolute pointer to an RVA anywhere in the saved image), `win.py`, `callfield.py`, `fieldref.py`, `reach.py`, `objfields.py`, `jsonkeys.py`.

## 1. Who stores the two interface tables

READ (findrip.py over code 0x1000..0x704d000): each table has exactly one rip-relative reference in the whole code, and absref.py finds no absolute pointer to either table, to either primary table, to either constructor or to either class-constructor wrapper anywhere in the saved image.

| | SpectreOverlapComponent | SpectreAbilityOverlapComponent |
|---|---|---|
| store of the interface table | image+0x30c0c9a `lea rax,[rip+0x45a1667]` (= image+0x7662308), image+0x30c0ca1 `mov [rbx+0x228],rax` | image+0x3523826 `lea rax,[rip+0x41bbebb]` (= image+0x76df6e8), image+0x352382d `mov [rbx+0x228],rax` |
| function holding it | image+0x30c0c40, the C++ default constructor (`this` in rcx; calls image+0x3be4be0 then the parent constructor image+0x5783ab0 with that result; returns rax = this at image+0x30c0e23) | image+0x35237f0, the class-constructor wrapper with the ability constructor inlined into it (see 2) |
| primary table (object+0) | image+0x7661d40 (stored at image+0x30c0c70) | image+0x76df148 (stored at image+0x3523818) |
| table at object+0x30 | image+0x76622d8 | image+0x76df788 |
| entry [0] of the primary table | image+0x30c0e30 (scalar deleting destructor: calls image+0x30b0d20, frees if flag bit 0) | image+0x351b290 |
| entry [7] of the interface table | image+0x30c1670 (the tick) | image+0x30c1670 (READ: image+0x76df720 holds base+0x30c1670) |
| instance size | 0x2c0 (READ: `mov r9d,0x2c0` image+0x3693ac3; MEASURED: class+0xa8 = 0x2c0 in `runtime/acid-overlap-native-v44a.json`) | 0x340 (READ: `mov r9d,0x340` image+0x351c111) |

READ: the ability path stores the base table first and then its own. image+0x35237f0: `mov rbx,[rcx]`; `test rbx,rbx; je`; `call image+0x30c0c40` (the base constructor, called directly, not through any class object) at image+0x3523805; then stores image+0x76df148 at +0, image+0x76df788 at +0x30, image+0x76df6e8 at +0x228, and initialises fields +0x2c0..+0x338 and +0x2d8.

READ: no other class uses either table (only these two stores exist). The destructors do not store either table (no second reference exists). There is no RTTI pointer to either table.

INFERRED (from the base constructor calling the parent constructor with the result of image+0x3be4be0, the stock `FObjectInitializer::Get()` pattern): image+0x30c0c40 is the no-argument constructor `USpectreOverlapComponent()`; the class itself takes no FObjectInitializer.

MEASURED (`runtime/acid-overlap-native-v44a.json`, a live memory dump of a v44a run, base there 0x7ff7a32b0000 from the components' +0 = 0x7ff7aa911d40 = base+0x7661d40): Default__SpectreOverlapComponent and six instances (DetonationOverlapComponent x2, FlashOverlapComponent x3, DetectionOverlapComponent, VisionOverlapTriggerComponent) all hold +0 = image+0x7661d40, +0x30 = image+0x76622d8, +0x228 = image+0x7662308. No ability-class object is in that dump.

## 2. How each class object is built

READ: each class has a GetPrivateStaticClass-style body that allocates 0x260 bytes (the UClass size in this build, `mov edx,0x260` image+0x3693a85 / image+0x351c0d3, or bump allocation from a pool) and calls the UClass static constructor image+0x3a2b720 with:

| caller argument | SpectreOverlapComponent (image+0x3693900, call at image+0x3693b0d) | SpectreAbilityOverlapComponent (image+0x351bf50, call at image+0x351c15b) | meaning (stock 4.27 order, matches the callee's stores below) |
|---|---|---|---|
| rcx | allocated memory | allocated memory | this |
| edx, r8 | built from a decoded string, length 0x17 = 23 (image+0x3693956 `mov eax,0x17`) | length 0x1e = 30 (image+0x351bfa8) | EC_StaticConstructor, name |
| r9d | 0x2c0 | 0x340 | instance size |
| [rsp+0x20] | 0x10 | 0x10 | alignment |
| [rsp+0x28] | 0x10000004 | 0x10000004 | class flags (CLASS_Intrinsic, CLASS_Config) |
| [rsp+0x30] | r14 | rsi | cast flags |
| [rsp+0x38] | image+0x73eae30 "Engine" | image+0x73eae30 "Engine" | config name |
| [rsp+0x40] | 0xc7 | 0xc7 | object flags (Public, Standalone, MarkAsNative, Transient, MarkAsRootSet) |
| [rsp+0x48] | **image+0x36947f0** | **image+0x35237f0** | class constructor |
| [rsp+0x50] | image+0x1a27ce0 | image+0x1a27ce0 | vtable-helper caller (a shared `xor eax,eax; ret`) |
| [rsp+0x58] | image+0x1a11940 | image+0x1a11940 | AddReferencedObjects (a shared `ret 0`) |

READ: the class object is kept in image+0x8e53a08 (SpectreOverlapComponent; stored image+0x3693ab7 and image+0x3693b19) and image+0x8e4e8c8 (SpectreAbilityOverlapComponent; image+0x351c105, image+0x351c167). The package string after the call is image+0x76b6f78 "/Script/Spectre" in both. image+0x351bf50 calls image+0x3693900 at image+0x351c262 (its super-class function), so the ability class derives from SpectreOverlapComponent.

INFERRED: which body is which name rests on the name lengths (23 = "SpectreOverlapComponent", 30 = "SpectreAbilityOverlapComponent"), the derivation (the ability wrapper calls the base constructor; the ability body calls the base body), and, for the base class, the dump below. The names themselves are stored encoded and were not decoded.

The class-constructor wrappers, READ:
- image+0x36947f0 (SpectreOverlapComponent): `mov rcx,[rcx]` / `test rcx,rcx` / `jne image+0x30c0c40` / `ret`. [rcx] is the FObjectInitializer's object.
- image+0x35237f0 (SpectreAbilityOverlapComponent): `push rbx; sub rsp,0x20; mov rbx,[rcx]; test rbx,rbx; je ...; call image+0x30c0c40; ...stores...; add rsp,0x20; pop rbx; ret`.

READ: image+0x36947f0 is referenced only by the lea at image+0x3693ad8; image+0x35237f0 only by the lea at image+0x351c126; image+0x30c0c40 only by image+0x36947f6 (jne) and image+0x3523805 (call).

## 3. Where the class-constructor pointer lives in a class object

READ, the UClass static constructor image+0x3a2b720 (stack arguments are at the caller's offset + 0x40 here):
```
3a2b75d mov rax, qword ptr [rsp + 0x88]   ; caller [rsp+0x48] = class constructor
3a2b765 mov qword ptr [rdi + 0xd8], rax
3a2b76c mov rax, qword ptr [rsp + 0x90]   ; vtable-helper caller
3a2b774 mov qword ptr [rdi + 0xe0], rax
3a2b77b mov rax, qword ptr [rsp + 0x98]   ; AddReferencedObjects
3a2b783 mov qword ptr [rdi + 0xe8], rax
3a2b796 mov eax, dword ptr [rsp + 0x68]   ; class flags
3a2b79a bts eax, 7                        ; | CLASS_Native
3a2b7a4 mov dword ptr [rdi + 0x118], eax
```
Also: +0xf8 cast flags, +0x11c config name (the pointer is parked in the name field as stock does).

READ, the engine's object-construction routine image+0x3be4940 (StaticConstructObject_Internal; rcx = parameters, [rcx] = class in rsi, [rcx+0x28] = template):
```
3be4aa0 call 0x3be2160               ; allocate the object (StaticAllocateObject)
3be4aa5 cmp byte ptr [rsp + 0x40], 0 ; recycled subobject? then skip construction
3be4aad jne 0x3be4ae8
3be4ac3 lea rcx, [rsp + 0x60]
3be4acd call 0x3be3630               ; FObjectInitializer constructor (object, template, ...)
3be4ad2 mov rcx, rax
3be4ad5 call qword ptr [rsi + 0xd8]  ; the class constructor, plain
3be4adb lea rcx, [rsp + 0x60]
3be4ae0 call 0x3be3760               ; ~FObjectInitializer (post-construct initialisation)
```
READ, the default-object routine image+0x3a29281 `call qword ptr [rbx + 0xd8]` after FObjectInitializer(class+0x110, ...).

So: **class+0xd8, stored plain** (READ). No XOR or other transform at the store or at any of the four calls found. The XOR key 0xb7af68eb3ba6ff9c appears 14 times in code (READ, byte search); every use found is a function object's +0x108 (image+0x3a2cdf2, image+0x3a2d34a, image+0x3a32add, image+0x3bbb61d and others), none touches +0xd8 of a class.

MEASURED (`runtime/acid-overlap-native-v44a.json`, entry `SpectreOverlapComponent@260fe4b9e80`, base 0x7ff7a32b0000): class+0 = image+0x74bbf38 (the UClass table the static constructor stores at image+0x3a2b753), **class+0xd8 = image+0x36947f0**, +0xe0 = image+0x1a27ce0, +0xe8 = image+0x1a11940, +0xa8 = 0x2c0 (size), +0x88 = 0x10 (alignment), +0x110 = 0x2609a55a080 (= the dump's Default__SpectreOverlapComponent), +0x118 = 0x30f000a4, +0x48 = 0x260fd49e980 (super class). The default object's +0x18 is the class (vendor layout: class at +0x18).

Other UClass fields READ from code: +0x48 super struct (UClass::Bind image+0x3a29ff9), +0x110 default object (image+0x3a2925f, image+0x1c387a9).

## 4. Does every construction go through class+0xd8?

READ, the four calls of the class constructor found (all callers of the FObjectInitializer constructor image+0x3be3630, which has exactly 4 callers):
- image+0x3be4ad5 in StaticConstructObject_Internal (870 call sites of image+0x3be4940 in code).
- image+0x3a29281 in the default-object routine.
- image+0x1c387cf and image+0x5510d0e: inline allocate (image+0x3be2160) + FObjectInitializer(object, class+0x110, ...) + `call [class+0xd8]`. Functions not identified.

READ: the deferred spawn image+0x5981600 calls image+0x1a58170 (at image+0x5982aeb), which calls image+0x3be4940 (at image+0x1a58205). So actors made by spawn are constructed through the actor class's class+0xd8, which is the normal route.

The structural argument, READ + INFERRED: the only instructions that write image+0x7662308 or image+0x76df6e8 into an object are inside image+0x30c0c40 and image+0x35237f0. image+0x30c0c40 is reached only from the two wrappers. The wrappers' addresses appear in the image only as the arguments of the registration call, which stores them at class+0xd8. So any code in the image that gives an object one of the two tables does so by calling a pointer that came from class+0xd8 (or from a copy of it, see 5). INFERRED from this: there is no path in the image that builds one of these components by a direct C++ constructor call or by copying the table from a template. The FObjectInitializer's post-construct step copies property values, and +0x228 is not a property (INFERRED from stock behaviour, not read here).

Default subobjects and script-made components, READ from the script bundle (`shipping-bundle.js`): every use is `CreateDefaultSubobject(USpectreOverlapComponent.StaticClass, ...)` or `CreateDefaultSubobject(USpectreAbilityOverlapComponent.StaticClass, ...)` in a script actor class (FlashOverlapComponent, DetonationOverlapComponent, DetectionOverlapComponent, VisionOverlapTriggerComponent, AbilityOverlap and others). No `extends USpectreOverlapComponent`, no NewObject or AddComponent of either class. INFERRED (stock UE4): CreateDefaultSubobject and the instancing of template subobjects both go through StaticConstructObject_Internal. The exact code of FObjectInitializer::CreateDefaultSubobject in this image was not located.

Exceptions that are known:
- A recycled subobject (image+0x3be4aa5) skips construction entirely; the object keeps the +0x228 it had. READ.
- Objects that already exist when the bridge changes the class keep the image table; v60's existing per-object install is still needed for them. INFERRED (construction already ran).
- Code outside the image (other modules) was not examined. The script engine is in the image (the JavascriptGeneratedClass class is in `logs/range-objects.tsv` row 276); INFERRED that it uses the engine's routines.

## 5. Derived classes

READ, UClass::Bind image+0x3a29f00 (virtual, called through [vtable+0x288]):
```
3a29ff9 mov rdi, qword ptr [rbx + 0x48]     ; super class
3a2a006 cmp qword ptr [rbx + 0xd8], rbp     ; any of the three pointers missing?
3a2a02b call qword ptr [rax + 0x288]        ; super->Bind()
3a2a031 mov r8, qword ptr [rbx + 0xd8]
3a2a038 test r8, r8
3a2a03b jne 0x3a2a04b
3a2a03d mov r8, qword ptr [rdi + 0xd8]      ; copy the super's class constructor
3a2a044 mov qword ptr [rbx + 0xd8], r8
```
So a derived class takes its parent's pointer by value when it is bound, only if its own is null. A class bound after the parent's pointer is replaced gets the replacement; one bound before keeps the original. READ.

READ: two more copy sites. image+0x3bb2d15..0x3bb2d38 copies +0xd8, +0xe0, +0xe8 from one class to another when the source carries internal flag bit 25 (INFERRED: EInternalObjectFlags::Native). Its function is in an encoded-pointer region and was not identified. image+0x3a28dae saves +0xd8/+0xe0/+0xe8 into a 0x60-byte record and image+0x3a28c0a writes them back. INFERRED: this is the stock record that saves and restores a class's native data when a class object is overwritten in place, a reload path not expected in a shipping run.

Derived classes in the content: none found.
- MEASURED (`logs/range-objects.tsv`): 60 objects have class SpectreOverlapComponent (1dde748a100) or SpectreAbilityOverlapComponent (1dde748a380). That is 17 + 43 including both default objects, and every component in the listing has exactly one of the two native classes.
- READ (script bundle): no class extends either.
- Not established: whether a Blueprint asset that is never loaded in the range derives from either. The listing does not record super classes.

## 6. A read-only check for range setup (before changing anything)

Everything below only reads. Reading image data is not writing it.
1. `C = *(image+0x8e53a08)`, `A = *(image+0x8e4e8c8)`. Each must be non-null and outside the image. The bridge can also find them by name in the object array, as v60 already does, and must get the same addresses.
2. `C+0 == A+0 == image+0x74bbf38` (the native UClass table).
3. `C+0xd8 == image+0x36947f0`, `A+0xd8 == image+0x35237f0` (plain, no XOR). Also log `x ^ 0xb7af68eb3ba6ff9c` so a transformed value would show.
4. `C+0xe0 == A+0xe0 == image+0x1a27ce0`, `C+0xe8 == A+0xe8 == image+0x1a11940`.
5. `C+0xa8 == 0x2c0`, `A+0xa8 == 0x340`. `(C+0x118 & 0x10000084) == 0x10000084`, and the same for A.
6. `A+0x48 == C`.
7. `D = C+0x110`, `E = A+0x110`. `D+0x18 == C`, `E+0x18 == A`. `D+0 == image+0x7661d40`, `D+0x228 == image+0x7662308`. `E+0 == image+0x76df148`, `E+0x228 == image+0x76df6e8`.
8. Walk the object array. Count the objects whose +0x18 is C or A, and how many of them have +0x228 = an image table, the bridge's copy, or anything else (expect zero "else"). Count the class objects (+0x18 = the UClass class) whose super chain (+0x48) reaches C or A but which are neither C nor A (expect zero: derived classes).
9. Bytes check, reading the code: image+0x36947f0 starts `48 8b 09 48 85 c9 0f 85` and image+0x35237f0 starts `40 53 48 83 ec 20 48 8b 19`.

READ: these bytes were checked against `runtime/client-image.bin` (image+0x36947f0: `48 8b 09 48 85 c9 0f 85 44 c4 a2 ff c3`; image+0x35237f0: `40 53 48 83 ec 20 48 8b 19 48 85 db 0f`).

After a later change, the same walk at each spawn completion (v60's existing hook) can count components found already on the bridge's table versus ones it still had to move. A non-zero "had to move" count for an object made after the change would disprove section 4.

## 7. Risks of replacing C+0xd8 and A+0xd8 with a bridge wrapper

The wrapper design under study: `obj = [rcx]`; call the original wrapper with rcx; then, if obj is non-null and `obj+0x228 == image+0x7662308`, set it to the bridge's copy 0; if it is `== image+0x76df6e8`, set it to copy 1. Decide by the value found, not by the class.

- **Both classes are needed.** READ: the ability wrapper calls image+0x30c0c40 directly, so replacing only C+0xd8 would never reach ability objects.
- **Order.** READ: the wrapper returns before `~FObjectInitializer` (image+0x3be4ae0) runs. INFERRED: so +0x228 is set before post-construct initialisation, before PostInitProperties, before component registration and before any tick. Not established: whether anything between construction and first tick rewrites +0x228. Nothing in the image writes these tables except the two constructors (READ). A memcpy of a whole object was not searched for.
- **Threads.** READ: `runtime/inspected-assets/Spectre/Config/DefaultEngine.ini` line 498 `s.AsyncLoadingThreadEnabled=True`, line 499 `s.EventDrivenLoaderEnabled=True`. INFERRED (stock 4.27): objects exported from packages can then be constructed on the async loading thread. Not established: whether any component of these classes is ever loaded from a package in this game. The components seen are made by script-class constructors. So the wrapper must be safe off the game thread: no logging through non-thread-safe paths, only reads of finished data and one write into the new object. The bridge's table copies and the guarded tick copy must be complete before the class pointer is published. The pointer swap itself is one aligned 8-byte store; use InterlockedCompareExchange64 against the expected original. A reader on another thread sees either the old or the new value (INFERRED: x64 aligned store).
- **Garbage collector.** INFERRED: the collector does not read or write class+0xd8 (it uses +0xe8 and the token stream). The class objects carry RF_MarkAsRootSet (0xc7, READ) and are never collected. Objects made by the wrapper are ordinary objects. The bridge's table copies must live for the whole process (they are static in the DLL, READ `LocalOverlapIdentity.h` line 7).
- **Class objects re-created.** READ: the registration body returns the existing class if image+0x8e53a08 / image+0x8e4e8c8 is set (image+0x3693916 `jne`). So the class is created once. The save/restore record (image+0x3a28dae / image+0x3a28c0a) restores whatever value it saved. Not established when, if ever, it runs in this game.
- **Derived classes** (none found): a class bound later inherits the wrapper (section 5). The by-value check handles it. A derived class bound earlier would keep the original and would not be covered.
- **Objects already constructed**, and recycled subobjects: unchanged, still need v60's per-object install.
- **Worlds other than the range.** The wrapper would move every new component, including ones in other worlds such as a front end. v60's guard lends the driver only for `localIdentityWorld` and otherwise calls the original sort (READ `LocalOverlapIdentity.h` lines 19-28). INFERRED: those components behave as without the bridge.
- **The protection module.** Known (FIRST-PRINCIPLES.md correction): game image pages changed by v19/v20 (code), v61 (read-only data) and v62 (code) were followed by the end at unreal-runtime.dll+1. MEASURED in runs (the same file): v60 writes heap fields (component+0x228, function+0x108 holding a bridge address under the XOR, world+0x48) and runs past 300 s. READ: the class objects are outside the image (saved image: image+0x8e53a08 holds 0x1f3f674a380, base 0x7ff7831e0000; dump: 0x260fe4b9e80). The registration allocates them from a pool or the allocator, not from image memory. Not known: whether the protection checks that a class's constructor pointer points into the image. A write to C+0xd8 is a new kind of heap write. It is closest to v60's function+0x108 write, which also points engine-called data at bridge code, but v60 stores that one XOR'd and a class constructor is plain. Not established by any run.

## Not established

- The decoded names in the two registration bodies (identity rests on lengths, derivation, and the base class's dump).
- Live values for the ability class object (no dump holds it).
- Whether any component of these classes is ever constructed off the game thread in this game.
- The functions holding image+0x1c387cf, image+0x5510d0e and image+0x3bb2d15.
- Whether the protection inspects UClass fields or heap pointers into non-image code.
- Code in other modules that might construct these objects.

## Second reading

Second reader, November 29. File-only; nothing launched. I re-derived each claim myself. My scripts: `C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\v63\r2_refs.py` (rel32 and absolute-pointer search, my own), `r2_json.py` (fields from the v44a dump), `r2_xor.py` (every use of the XOR key).

Verdicts:
- C1 CONFIRMED. READ: image+0x30c0c9a lea gives 0x30c0ca1+0x45a1667 = image+0x7662308, stored at image+0x30c0ca1. image+0x3523826 lea gives image+0x76df6e8, stored at image+0x352382d. My own search over 0x1000..0x704d000 finds one rel32 reference to each table, two to image+0x30c0c40 (image+0x36947f6 jne, image+0x3523805 call), one each to the two wrappers (image+0x3693ad8, image+0x351c126). Three other hits are false (they decode as other instructions). Zero absolute pointers to any of the five, at any alignment, with base 0x7ff7831e0000 or 0x7ff7a32b0000. LIMIT (INFERRED): this image contains obfuscated code (movabs keys, encoded names, image+0x3bb2d4d). A target computed arithmetically would not show in any reference search. So "only reference" means "only plainly encoded reference".
- C2 CONFIRMED, one small slip. READ: the lea, the r9d sizes, the stores to image+0x8e53a08 / image+0x8e4e8c8 and the calls to image+0x3a2b720 are as stated. The call to the base body is the instruction at image+0x351c261, not image+0x351c262. The name-to-body mapping for the base class is MEASURED, not only inferred: in the v44a dump the object named SpectreOverlapComponent has +0xd8 = image+0x36947f0. For the ability class the mapping remains INFERRED (lengths, derivation, and the range listing's 3 objects named AbilityOverlap of class 1dde748a380, which the bundle creates with USpectreAbilityOverlapComponent).
- C3 CONFIRMED. READ: image+0x3a2b75d/0x3a2b765 (rsp+0x88 in the callee = caller rsp+0x48 after push and sub 0x30), image+0x3be4ad5, image+0x3a29281. MEASURED (r2_json.py on `runtime/acid-overlap-native-v44a.json`): class +0 = image+0x74bbf38, +0x48 super, +0xa8 = 0x2c0, +0xd8 = image+0x36947f0, +0xe0 = image+0x1a27ce0, +0xe8 = image+0x1a11940; default object and six instances +0x228 = image+0x7662308. READ (r2_xor.py): the key occurs 14 times in code, every use is a +0x108 field; none touches +0xd8.
- C4 PARTLY. The structural argument (only two table stores, reachable only through the wrappers, whose only stored copy is class+0xd8) follows, within the C1 limit. The supporting count is incomplete: the FObjectInitializer constructor image+0x3be3630 has 4 callers (READ, confirmed), but the destructor image+0x3be3760 has 16 (READ). The other 12 (image+0x232af9f, 0x39d13da, 0x39d618d, 0x39d7331, 0x3be774a, 0x3be7af9, 0x3be7d38, 0x3be81bd, and the 4 known) include direct C++ constructions of engine classes that store their own tables (READ, e.g. image+0x3be7713) and loops over 0x1a0-byte initializer records. None of them calls a class+0xd8 nearby, and none stores our tables, so they do not break the claim. READ: the two unknown sites image+0x1c387cf and image+0x5510d0e both call [class+0xd8] with the class default object as template; they also go through class+0xd8. Not verified: that post-construct initialisation leaves +0x228 alone (stock inference only).
- C5 PARTLY. READ: UClass::Bind copy at image+0x3a2a031..0x3a2a044 and the three-pointer copy at image+0x3bb2d15 are as stated. I did not read image+0x3a28dae / image+0x3a28c0a. MEASURED (`logs/range-objects.tsv`): 17 objects of class 1dde748a100 and 43 of 1dde748a380, 60 in all. But the listing has no super-class column, so it cannot show the absence of a derived class; a derived class would be a separate class address with its own objects. The report's phrase "every component in the listing has exactly one of the two native classes" is wrong as written (the listing has many other components); it holds only for overlap components named as such. READ (bundle grep of every mention): only CreateDefaultSubobject, type metadata and property uses; no class extends either.
- C6 CONFIRMED. READ: image+0x3523805 call image+0x30c0c40, then image+0x352382d stores image+0x76df6e8.
- C7 CONFIRMED for what it claims. READ (saved image): image+0x8e53a08 = 0x1f3f674a380 and image+0x8e4e8c8 = 0x1f3f6740100, both non-null and outside the image range. Whether the protection checks heap class fields: not established.

What the report missed, that a v63 design would trip over (READ from source unless labelled):
1. Teardown would leave dangling tables. `removeOriginalOverlapIdentity` (tools/LocalOverlapIdentity.h lines 294-313, called from removeNativeLocal, tools/LocalRangeBridge.cpp line 139, and on configure failure, lines 347 and 354) restores +0x228 only for objects in `localOverlapBindings` (256 slots, lines 9 and 306-310) and then frees the guarded tick copy (line 312). A component moved by a class-constructor wrapper is not in that list. After teardown its +0x228 would point at `localOverlapTable[type]+1`, whose entry [7] (localOverlapTable[i][8], line 332) is freed code. INFERRED: a crash on that component's next tick. v63 must put the two class pointers back first, then walk the whole object array and restore every object whose +0x228 is a bridge table, and only then release the copy (or never release it).
2. Order at setup. localOverlapTable[i][8] is filled only after the tick copy exists (lines 329-333). The class pointers must be swapped after that and, to leave no gap, before v60's walk at line 359 (INFERRED).
3. Wider reach than v60. v60 skips objects with +0x28 flag 0x10 and objects whose actor is not in the range world (lines 47-52). A class wrapper moves every new component: class-default subobjects (MEASURED: 39 of the 43 ability objects in the range listing have an encoded name and a class default object as outer, e.g. Default__JS_SwapBeacon) and components of any other world. The guard falls back to the original sort outside the range world (lines 19-28), but the copied tick would then run for those components too. This was never run.
4. The first reader's own reference searches cannot see obfuscated computed addresses (C1 limit).

Not established by me: the save/restore at image+0x3a28dae / image+0x3a28c0a; the ability class's live values; any off-thread construction; anything about the protection.

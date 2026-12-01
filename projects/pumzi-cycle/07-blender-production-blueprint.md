# 07 · BLENDER PRODUCTION BLUEPRINT

**Target:** Blender **4.2 LTS** or newer (Eevee Next · Principled BSDF v2 · AgX).
Older versions work with renamed sockets and the legacy Eevee engine — see §10.
**Scene file:** `kifuko_master.blend` · **Seed script:** `blender/build_kifuko.py`
**Honesty note:** nothing in this document has been executed inside Blender in this repository.
The script is syntax-checked, not render-tested. Treat timings and the driver behaviour as
*expected*, and verify on first run.

---

## 1. STAGE 1 — SCENE PLANNING

### 1.1 Units and scale

| Setting | Value | Reason |
| --- | --- | --- |
| Unit system | Metric | — |
| Unit scale | **1.0** | 1 Blender unit = 1 metre. Non-negotiable. |
| Length unit | Meters | — |
| Clip start / end | 1.0 / 1500.0 m | 60 km machine, but only ~1.5 km is ever in-frame with depth |
| FPS | **24** | the breath is 240 frames |
| Frame range | 1–240 (one cycle), playback loop | — |
| Gravity / physics | default; **no simulation** | this world is pressure, not particles |

**Do not** build at "centimetre units ×100 scale". Every downstream decision (DOF, dust
extinction, rivet pitch, sun angle) is calibrated to metres.

### 1.2 Collection structure

```
KIFUKO_MASTER
├── 00_REFERENCE       # P01 sheet empties, blueprints, scale plate, measurement guides (excluded from render)
├── 01_BLOCKOUT        # massing only: bays, ribs, floors, human proxies at 1.68 m
├── 02_PRIMARY_FORMS   # final silhouette geometry: rib arches, hoop bands, vault webs, catwalks
├── 03_SECONDARY       # clamps, bolts, welts, toggles, instruments, rope, chains
├── 04_MECHANICAL      # valve column, arms, manifolds, vascular couplings, drag-bridges
├── 05_MATERIALS_LIGHTS # emission backers, area lights, vat volumes, dust domains
├── 06_CAMERAS         # CAM_* and their targets
├── 07_PRINT_PARTS     # only if a physical asset is commissioned (see §9)
└── XX_HERO            # character/creature assets, linked in from hero_tisa.blend
```

### 1.3 Naming convention (enforced by the script)

```
<SET>_<CLASS>_<NAME>.<TYPE>
BAY12_RIB_ARCH_A03          GALLERY_PANEL_G07        HERO_TISA_body
CLAMP_FLANGE_20M            LIGHT_PANEL_BACKER_07    CAM_LUNG_WIDE
```

Rules: uppercase · underscore separators · three-letter type suffix where ambiguous
(`.cam`, `.lgt`, `.emp`, `.vol`) · **no spaces, never** · instance duplicates carry `_INST`
prefix so `Select Similar > Prefix` cleans fast.

---

## 2. STAGE 2 — BLOCKOUT (Pass 1, ~4 h)

Proportion first, detail never. The blockout is judged at 320 × 134 px, and it must still read.

1. **Human proxy** — 1.68 m capsule + head sphere, one per camera setup. This is the scale
   ruler for the whole production. If the proxy looks wrong, the set is wrong.
2. **Bay 12 massing** — a 247.7 × 61.9 × 144.5 m box, then the barrel vault as a 12-sided arch
   profile extruded 61.9 m, ribs at 10.32 m.
3. **Gallery massing** — 20.64 m diameter tube, 400 m long, panels knocked in as flat quads at
   20.64 m intervals (flat is fine here; bulge comes in Pass 3).
4. **Roundhouse** — 61.9 m cylinder, 96 m deep, with 7 arm levels at 12 m.
5. **Cameras** — place all 6 now, with the proxies. Camera decisions before detail is the single
   biggest time-saver in environment work.

**Gate B1:** does every shot read as *humans inside something enormous*? If not, stop and fix
dimensions — not lighting.

---

## 3. STAGE 3 — MODELLING (Passes 2–4, ~26 h)

### 3.1 Asset breakdown, technique and budget

| Asset | Technique | Unique tris | Instances | Notes |
| --- | --- | --- | --- | --- |
| `RIB_ARCH` | Curve → bevel profile → convert; 1.8 m deep I-section | 9 k | 144 (bay) / 12 (gallery) | one profile, two depths |
| `HOOP_BAND` | Curve, swept; chamfered | 4 k | 320 | 8.24 m vertical pitch |
| `PANEL_FRAME` | Mesh, 9-bolt flange, 60 mm lip | 12 k | 4,100 (bay) | the module everything measures to |
| `PANEL_MEMBRANE` | Grid + shape-key bulge (see §6.2) | 18 k | 4,100 | thin (Solidify 1.2–2.0 mm) |
| `PANEL_WELT` | Curve sweep around the lip | 6 k | 4,100 | 14 mm proud, irregular radius |
| `CLAMP_BOLT` | Instanced 40 mm hex + washer | 300 | 36,900 | 9 per panel; use a single instancer per panel |
| `CATWALK` | Modular 10.32 m bay: grating plane (alpha or geo), rail, kick plate | 14 k | 260 | the floor grid of Bay 12 |
| `VALVE_COLUMN` | 12 m cylinder, 7 arm rings, bosses | 60 k | 1 | Roundhouse hero asset |
| `YOKE` | Steel clavicle brace, 6 mm plate + rivets | 5 k | 266 | hanging cast |
| `PLUMB` | Lathe (screw modifier or spin) 96 mm bell | 1.2 k | 40 | hero prop: model it properly |
| `NARE` | 11 mm brass barrel + cracked glass lens | 900 | 1 (hero) | inset into the face, do not boolean a crowd |
| `VAT_TROUGH` | Glass box, thin walls, inner volume | 3 k | 96 | use a volume, not a mesh of bubbles |
| `HUMAN_BASE` | Sculpt + retopo; 5 pose variants | 120 k | 40 | see §3.3 |
| `HERO_TISA` | Separate file `hero_tisa.blend`, linked | 180 k | 1 | full costume, see §3.4 |
| **Bay vault webs** | Geometry-nodes instance of frame+membrane on a vault surface | 20 k (nodes) | — | build once, vary by seed |

**Total unique geometry ≈ 350 k tris; rendered ≈ 4–6 M tris via instances.** That is a comfortable
target for Cycles on 8 GB VRAM with instancing; it is not comfortable for Eevee if the membrane
instances are also transmissive — test early (§10).

### 3.2 Hard-surface rules

- **Bevel everything.** Pressure-vessel plate has a 3–6 mm eased edge. A 90° edge catches light as
  a CG tell. Use Bevel modifier 3 mm, 2 segments, harden normals **off** (we want the softened
  edge), or a weighted-normal mesh.
- **Rivets are geometry,** not normal maps, within 5 m of camera; a normal map beyond that.
- **Booleans:** only for the panel aperture in a wall. Apply, then clean with
  `Mesh > Clean Up > Merge by Distance` (0.0001) and check for n-gons on visible faces.
- **No subdivision surface on plate.** Use bevel + weighted normals. Subsurf on sheet metal is
  the fastest way to make steel look like rubber.

### 3.3 Crowd bodies

Five pose variants (walk, stand-plumb, carry, kneel-measure, hang) is enough for 40 visible bodies.
Each is a sculpt with **clean deformation topology only where it moves** (shoulders, elbows, knees,
waist); elsewhere triangle density is irrelevant because the body is dressed. Hands: model **one**
hand properly (left, gloved; right, bare) and reuse; the rest are mitts. Nobody will see a crowd
hand at 1080 credits.

**Age/variation:** do not sculpt 5 ages. Drive age with **material** (Family 05 scar layer + a
pigment mask + tattoo stamp) — that is exactly how the world's own logic works (C4: age = paleness
+ inscription), so the technical shortcut and the design are the same idea.

### 3.4 Hero asset — `hero_tisa.blend`

| Group | Content | Target |
| --- | --- | --- |
| `TISA_body` | base mesh, 1.68 m, asymmetry baked | 60 k |
| `TISA_face` | head + veil anchor points | 18 k |
| `TISA_veil` | 9 pleats, 0.8 mm foil, cloth sim optional | 9 k |
| `TISA_coat` | canvas, 4 toggle ladders, yoke, cinched waist | 34 k |
| `TISA_hands` | left (8 thimbles) + right (bare, inked) | 22 k |
| `TISA_gear` | plumb + chain, nare, knife, span-chain, ink pot, ledger plate | 30 k |
| `TISA_rig` | 45-bone deform rig, plumb chain on 12-bone dynamics-free chain | — |

**Attachment points that must be physically plausible** (this is the rule the skill demands):
- Plumb chain is **hung from a sewn leather loop at the coat's left hip**, load taken by the coat's
  waist cinch — *not* by the fabric alone.
- Thimbles are **friction-fit over the distal phalanx**, open-ended, so the fingertip is still bare.
- Nare is **inserted into the right nostril and clipped to the septum**; there is a visible brass
  bridge across the columella. It cannot "float".
- Yoke (Choir) transfers load through the **clavicles** into a chest strap — never through the neck.
- Veil is held by **two temple clips and a brow band**; it must have a visible structural reason not
  to slide.

### 3.5 The membrane (the one asset that must be exact)

A 20.64 m panel is **12 × 12 sub-cells of 1.72 m**. Each sub-cell is a convex pillow, apex ≈ 140 mm
at the panel centre, tapering to 0 at the shared cell boundary (the clamp line). Model as a single
grid with a **displacement field**, computed once, then stored as a **shape key** so the breath can
animate it (§6.2). Do not use a Displace modifier with noise — the mesh must be analytically smooth
or the sub-cell grid will wobble under animation.

```
h(u,v) = A * sin(pi*u) * sin(pi*v) * falloff(cellDistanceToPanelCentre)
A = 0.14 m (apex), evaluated per sub-cell in local cell coordinates
```

---

## 4. STAGE 4 — MATERIALS & TEXTURES

Author the nine shader families in `06-material-specifications.md`. Build them **once** in a
`kifuko_materials.blend` and append, never re-author per set.

| Task | Detail |
| --- | --- |
| Texture sets | 4K for hero panels/hero character, 2K for set dressing, 1K for instanced bolts |
| Format | OpenEXR (16-bit) for masks and roughness; PNG 8-bit only for albedo; **no JPEG** for anything with a hard edge |
| UDIMs | not needed — use object-space masks and instancer index instead |
| Triplanar | plate textures on instanced geometry: triplanar via object coordinates to avoid UV seams on 4,100 panels |
| Bake | bake the panel's occlusion + ink mask once, reuse; do **not** bake per-instance |
| Pack | `File > External Data > Pack Resources` before handoff |

**Colour management:** `View Transform = AgX`; look `AgX - Medium High Contrast` if available
(look names vary by version — if absent, use AgX with an exposure of +0.2). Exposure −0.3 for
interiors lit by their own ceiling; +0.4 for the exterior flank. Never use Filmic (legacy) — its
highlight rolloff flattens the amber core we need.

---

## 5. STAGE 5 — LIGHTING & RENDERING

### 5.1 The lighting rig (interiors)

**No key light.** The set is lit by its own ceiling. This is both the design and the technical plan.

| Layer | Object | Type | Settings |
| --- | --- | --- | --- |
| 1 | `LIGHT_PANEL_BACKER_xx` | Emissive plane, 20.64 m², behind each membrane | Emission `#FFB08A`, strength **2.5–4.0**, not visible to camera (ray visibility: camera off) |
| 2 | `LIGHT_PANEL_AREA_xx` | Area light 18 m², 0.5 m behind the membrane | 2600 K, 400–900 W, spread 120°, camera-invisible |
| 3 | `LIGHT_SHAFT_xx` | Spot at each mirror duct | 5200 K → tint `#E8C9A0`, 1500 W, cone 18°, volumetric-enabled |
| 4 | `LIGHT_VAT_xx` | Area under the grating | `#C8E24A`, 120 W, only in vat sets |
| 5 | `LIGHT_BRASS_xx` | Point, 1900 K, 15 W | guttering: add a Noise-driven strength driver at 24 fps if animating |

**Why both emissive plane and area light:** the emissive plane gives you the *visual* hotspot and
halation; the area light gives you the *physically useful* radiance and a clean noise profile.
One without the other costs you either believability or render time.

### 5.2 Atmosphere

- `VOL_DUST` = a cube domain per bay with **Principled Volume**, density 0.0016, anisotropy 0.35,
  colour `#E9E2D4` at 2 % saturation. Two domains (near 0.0016, deep 0.0035) for depth stacking.
- Extinction over 144 m must be visible. If P03 renders "clean", raise density before touching grade.
- Cycles volumetrics: step rate 0.3, max steps 1024, clamp indirect **off** (clamping kills shafts).

### 5.3 Cameras

| ID | Shot | Lens (36 mm sensor) | Height | f-stop | Notes |
| --- | --- | --- | --- | --- | --- |
| `CAM_LUNG_WIDE` | P03 | 24 mm | 1.20 m, +28° tilt | f/8 | deep focus; human must be ~1 % of frame |
| `CAM_LUNG_ACROSS` | warm-sky horizon | 32 mm | 84 m bridge | f/5.6 | the "ceiling is a sky" shot |
| `CAM_GALLERY_WALK` | P04 | 40 mm | 1.65 m | f/4 | one-point, chain occlusion left |
| `CAM_CHOIR_EYE` | P05 | 85 mm | hanging eye level | f/2.0 | compress 30 bodies |
| `CAM_SEAM_MACRO` | P07 | 100 mm macro | 12 cm from welt | f/4 | focus on welt crease |
| `CAM_HERO_PORTRAIT` | P02 | 85 mm | eye level | f/1.8 | focus on hovering fingertips |
| `CAM_FLANK_EXT` | P06 | 24 mm | 1.7 m | f/11 | 0.025 scale ratio |

**Breath-locked camera:** add a driver to each camera's Z location:
`0.045 * sin(2*pi*frame/240 + phase)` — 40–90 mm of drift, phase-offset per camera. The camera is
strapped to a breathing building. Set phase so the drift is *against* the action, never with it.

### 5.4 Render settings

| | Preview (Eevee Next) | Final (Cycles) |
| --- | --- | --- |
| Samples | 32 TAA | 1024 adaptive, threshold 0.02 |
| Denoise | — | OpenImageDenoise, **prefilter: accurate, albedo+normal** |
| Resolution | 1920 × 804 | **3840 × 1608** (2.39:1) |
| Bounces | — | total 12, diffuse 3, glossy 4, transmission **12**, volume 2 |
| Caustics | off | off (use fake glints; real caustics will not resolve in budget) |
| Light tree | — | on (helps 4,100 emitters) |
| Clamp indirect | — | 2.0 (except volumetric shots: off) |
| Motion blur | — | on, shutter 0.35, for animation only |
| Film | transparent off, grain added in grade | same |

Eevee Next caveats: screen-space transmission will **not** resolve 4,100 backlit membranes.
For Eevee previews, disable transmission on distant panels and substitute an emissive card — the
look will differ. Do not sign off a final on an Eevee frame.

---

## 6. STAGE 6 — ANIMATION

### 6.1 The 10-second breath

240 frames at 24 fps. Inhale frames 1–96, hold 97–120, exhale 121–240.

```
MSTR_Breath (Empty) custom property "b"  →  driver:
    0.5 + 0.5*sin(2*pi*(frame-1)/240)
```

Everything reads from `MSTR_Breath`:
- panel shape-key value → `0.72 + 0.28*b`
- valve arm rotation → `b * 0.6°`
- dust drift speed → `0.4 + 0.6*b`
- choir pitch (in sound) → `b` mapped to ±40 cents

**Delivery:** the project has no fast motion. If a shot needs speed, it is the wrong shot.

### 6.2 Membrane breath (driver, exact)

```
Driver: shape_key "Bulge".value
Expression:  0.72 + 0.28*(0.5 + 0.5*sin(2*pi*(frame-1)/240))
```

Uses only simple-expression functions (`sin`, `pi`, `frame`) — no Python auto-exec required.
Verify with the driver editor that it evaluates without a warning triangle.

### 6.3 Camera drift (driver, exact)

```
Camera Z (or the Z of its parent empty):
Expression:  0.045*sin(2*pi*(frame-1)/240 + PHASE)
PHASE per camera: CAM_LUNG_WIDE 0.0 · CAM_GALLERY_WALK 2.1 · CAM_CHOIR_EYE 3.9
```

### 6.4 Shot list for a 3-minute proof-of-concept (optional)

| # | Shot | Frames | Purpose |
| --- | --- | --- | --- |
| 1 | Flank exterior, 24 mm | 1–240 | establish the world and the scale |
| 2 | Gallery walk, 40 mm | 1–240 | introduce a person and a seam |
| 3 | Seam macro, 100 mm | 1–240 | prove the material |
| 4 | Main Lung wide, 24 mm | 1–240 | the amber sky and the black stars |
| 5 | Choir, 85 mm | 1–240 | the machine's telemetry is human |
| 6 | Hero portrait, 85 mm | 1–240 | the face of the decision |

---

## 7. THE SEED SCRIPT

`blender/build_kifuko.py` builds the scene skeleton and nothing decorative:

```
python build_kifuko.py                      # build in the current file
blender -b -P build_kifuko.py -- --save     # build and save kifuko_master.blend
```

What it does:
1. Sets metric units, fps 24, frame range 1–240, AgX, Cycles.
2. Creates the 8 collections from §1.2.
3. Creates the 11 materials from `06`, name-tolerantly across 4.x/3.x sockets.
4. Builds one **panel assembly** (frame + convex membrane + welt + 9 bolts) at true scale.
5. Builds a **Lumen Gallery** module: 400 m tube, 12 panels, 12 ribs, floor plate, lights.
6. Builds a **Bay 12** massing with rib arches and a vault grid of instanced panels.
7. Adds `MSTR_Breath`, the two drivers, volumetric dust, and 6 cameras.
8. Prints a verification report (dimensions, counts, material list).

What it deliberately does **not** do: sculpt, UV unwrap, texture, rig, or claim printability.

---

## 8. STAGE 7 — HANDOFF

| Consumer | Deliverable | Format | Notes |
| --- | --- | --- | --- |
| **Render pipeline** | `kifuko_master.blend` (packed) | .blend | linked `hero_tisa.blend`; both packed |
| **Game / real-time** | set piece, decimated | glTF 2.0 (binary .glb), Y-up | bake panel emission into an emissive card; transmission unsupported cheaply |
| **DCC interchange** | per-set | USD | preserves instancing + collections |
| **Compositing** | per-shot | OpenEXR multilayer, 16-bit, ACEScg or AgX-appropriate | keep Cryptomatte for panel/figure separation |
| **Animation** | character + camera | FBX 7.4 binary | bake the drivers to keys before export — drivers do not survive |
| **Fabrication** | *only if commissioned* | 3MF / STL | see §9 |

**Before export:** apply modifiers on fabrication copies only; pack resources; ensure no missing
image warnings; `File > External Data > Report Missing Files` must return empty; record Blender
version in the file's custom properties.

---

## 9. FABRICATION (NOT AUTHORISED — reference only)

No physical object has been commissioned for this project. If one is, the only defensible route
is a **seam-clamp / plumb-weight desk object**, not the character.

If commissioned, the gates are non-negotiable:
watertight manifold shells · normals outward · wall ≥ 1.2 mm at 1:10 scale in resin · no trapped
resin (drain holes ≥ 3 mm) · supports ≥ 45° · build volume verified · slicer preview inspected ·
a physical test print measured. **Until then, this project has no validated printable asset**, and
no document may imply otherwise.

---

## 10. VERSION & RISK REGISTER

| Risk | Trigger | Mitigation |
| --- | --- | --- |
| Socket names differ (3.3 → 4.0+) | Principled input lookup fails | script uses a name-tolerant setter over `('Subsurface Weight','Subsurface')` etc. |
| Eevee engine name | `BLENDER_EEVEE_NEXT` (4.2+) vs `BLENDER_EEVEE` (≤4.1) | script tries both and falls back |
| 4,100 transmissive instances = memory blowout | crash on render start | 3 LODs: hero panel (full), mid (facade shell), far (emissive card). Swap by distance. |
| 60 km machine eats the file | viewport crawl | never model 60 km. Model 400 m of gallery + 250 m bay, then instance *by collection* per bay. |
| Driver warnings | auto-exec disabled | simple expressions only; verify no yellow triangle |
| Volumetric noise | long render times | two density layers + denoise prefilter; do not chase a clean plate |
| AgX look names | version drift | script sets view transform only; looks are set by hand |

---

**TEXMEXLITE**
**NEXUS REALITY ENGINE**
*IMAGINATION → CINEMATIC REALITY → PHYSICAL FORM*

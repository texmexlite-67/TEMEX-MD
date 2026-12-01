# 08 · QUALITY GATES

Nothing ships from this project because it looks good. It ships because it passes these gates
in order. A failure at any level sends the asset back — it is never "fixed in the grade".

---

## GATE 0 — CANON COMPLIANCE (automatic fail)

Run this against every image, asset and frame. Any single ❌ rejects the deliverable.

| # | Check | Evidence |
| --- | --- | --- |
| 0.1 | Every warm light source is traceable to dermal tissue, Orra red dye, or a lamp in a lamp-void | point at the source in the frame |
| 0.2 | No blue light, no neon, no screen, no hologram, no glowing type | empty search of the frame |
| 0.3 | Skin panels are convex **into** the room, welted, clamp-bolted, framed in steel | silhouette check |
| 0.4 | Tattoos are iron-gall blue-black, silhouette **darker** than the glow, tally-script only | zoom to 200 % |
| 0.5 | Every human has one brass nare, right nostril only | head close-up |
| 0.6 | Stitch Order: veil cropped at nose, 8 thimbles, 2 bare fingers, Orra red | costume check |
| 0.7 | Age is legible as paleness + scars; children are unbroken and un-inked | crowd check |
| 0.8 | No right angles at human scale; every corner rolled or chamfered | edge inspection |
| 0.9 | Sky is ochre→violet behind resin; the sun is a smear, never a disc | exterior frames only |
| 0.10 | No Latin text, no barcodes, no QR-like blocks, no modern logos | full-res scan |

---

## GATE 1 — CREATIVE

| Question | Pass condition |
| --- | --- |
| Is the concept distinctive in one sentence? | *The only warm light comes through people* — and the frame depends on it |
| Is the human–world relationship legible without exposition? | a stranger can say what the person is paying for |
| Does the contrast carry a story? | the organic element is what the scene is *about*; the machine is what it costs |
| Are the world rules internally coherent? | pressure, light, construction and labour all point the same way |
| Is the design recognisable across views? | Tisa reads at 40 px; a panel reads as a Kifuko panel from any angle |

---

## GATE 2 — VISUAL

| Check | Threshold |
| --- | --- |
| Focal hierarchy | amber mass → human silhouette → rivet texture → dust. If texture wins, reject. |
| Silhouette | figure readable at 1/12 panel width; no limb merges into the grid |
| Anatomy | 5 fingers, 3 visible joints per finger, no fused digits, no extra limbs — **re-roll, never retouch** |
| Material response | dermis probe (06 §7A) passes: hot core, dense rim, red edge, ink silhouetted |
| Composition | 12 × 12 grid respected; no frame is 50/50 organic/mechanical |
| Atmosphere | depth extinction visible over 144 m; dust present in every shaft |
| Aspect ratio | 2.39:1 environments · 1.85:1 character · 4:5 portrait · 3:2 sheet |

---

## GATE 3 — TECHNICAL (3D)

| Check | Requirement |
| --- | --- |
| Units | metric, 1 unit = 1 m, unit scale 1.0 |
| Dimensions | panel 20.64 · rib pitch 10.32 · bay 247.68 × 61.92 × 144.48 |
| Naming | `<SET>_<CLASS>_<NAME>`, uppercase, no spaces |
| Collections | the 8 canonical collections; nothing loose in the scene root |
| Modifiers | applied on export copies only; presentation file keeps them live |
| Normals | outward on all closed shells; membranes double-sided by design |
| Topology | plate = bevel + weighted normals (no subsurf); membrane = clean quad grid |
| Drivers | simple expressions only, no yellow warning triangles, no Python auto-exec dependency |
| Missing assets | `File > External Data > Report Missing Files` returns empty |
| Textures | packed before handoff; EXR for masks, no JPEG on hard edges |
| Render | finals on Cycles, denoised, AgX, 3840 × 1608 |
| Reproducibility | Blender version recorded in file custom properties |

---

## GATE 4 — FABRICATION (dormant)

**No fabrication asset exists in this project.** This gate is closed until a physical object is
commissioned, and it cannot be passed by opinion:

- [ ] watertight, manifold, single-shell-or-intersecting-shells resolved
- [ ] wall thickness ≥ 1.2 mm at final scale (resin) or ≥ 2 × nozzle (FDM)
- [ ] no trapped resin/powder; drain holes ≥ 3 mm where hollow
- [ ] overhangs ≤ 45° or supported, with support access checked
- [ ] joints/pins toleranced and test-fitted
- [ ] fits the actual build volume
- [ ] slicer preview inspected layer by layer
- [ ] physical test print measured

Until every box is checked **with evidence**, the words *printable*, *print-ready* and *validated*
must not appear next to any asset from this project.

---

## SHOT APPROVAL CARD (print one per shot)

```
SHOT ID .........  CAM .............  FRAME RANGE ..........

CANON 0.1 [ ]  0.2 [ ]  0.3 [ ]  0.4 [ ]  0.5 [ ]
      0.6 [ ]  0.7 [ ]  0.8 [ ]  0.9 [ ]  0.10[ ]

FOCAL      amber mass?        Y / N   where: .................
           human readable?    Y / N   px height: ..............
           texture wins?      Y / N   -> reject if Y

LIGHT      source justified?  Y / N   what: ...................
           shadows violet?    Y / N   never black
           hot spot present?  Y / N

SCALE      human : machine ratio ..........  target ..........

ANATOMY    hands OK?  Y / N     faces OK?  Y / N

ATMOS      dust in shafts?  Y / N     extinction visible?  Y / N

VERDICT    PASS  /  RE-ROLL  /  RE-LIGHT  /  RE-BUILD
REASON ....
```

---

## RED FLAGS — phrases that mean the gate was skipped

| Phrase | Why it is a red flag |
| --- | --- |
| "It'll read better in motion" | motion does not fix a silhouette |
| "I'll fix the hand in post" | retouching anatomy hides a design failure; re-roll |
| "The glow is just an emission shader" | breaks Law 1: the light must have a cause |
| "Roughly 20 m" | every number in this project is a span multiple |
| "We'll add rivets in texture" | within 5 m, rivets are geometry |
| "It's basically printable" | it is not; run Gate 4 or say nothing |
| "Stylise it a bit" | stylisation is how the palette law dies |

---

## CONTINUITY LEDGER

Keep one row per approved frame. If a frame's anchors do not match the ledger, it is not canon.

| Frame | Set | Key anchors held | Deviations recorded | Verdict |
| --- | --- | --- | --- | --- |
| P01 | sheet | veil · thimbles · nare · scars · plumb | — | not yet generated |
| **P02** (`reference/kifuko_p02_hero_portrait.jpg`) | gallery | 1 bare hand · amber originates behind · plumb absent · thimbles · nare · sternum tallies · oxide/tallow/amber palette · ink silhouetted | ❌ 0.6 veil sits over the **eyes**, not cropped at the nose · ❌ 0.3 panel is **round and ~1.5 m**, not a 20.64 m square · ❌ plumb missing · ⚠️ sternum bare of the coat closure | **PASS as tonal reference · REJECT as continuity/modelling reference** |
| **P03** (`reference/kifuko_p03_main_lung.jpg`) | bay 12 | amber pillowed ceiling · black star failures in the outer ring · cold ochre shafts · dust · catwalk grid · single human with a plumb · no exit visible | ❌ 0.10 tattoo glyphs drift toward Latin-like squiggles at full res · ❌ scale: human reads ~10 % of frame height, not ~1 % · ⚠️ vault reads nearer 40 m than 247 m | **PASS as composition + light reference · REJECT as scale reference** |
| P04 | gallery | panel spacing · pools · no exit | — | not yet generated |
| P05 | roundhouse | crossing view · yokes · teardrops | — | not yet generated |
| P06 | flank | 96 m hull · stilts · smear sun | — | not yet generated |
| P07 | macro | welt · 9 bolts · ink silhouetted | — | not yet generated |
| P08 | shrine | 31 m · bone pins · brass lamp | — | not yet generated |

**Note on the two generated frames:** both were produced from the prompts in `05`, and both
failed at least one Gate 0 check. That is the expected behaviour of the gate system, not a
defect in it — the frames are retained because they prove the *lighting and palette* thesis,
which is the thing most likely to be lost in later iterations. Do not promote either to a
modelling reference. Re-roll P02 with the veil explicitly cropped at the nose and a square
20.64 m panel behind her.

---

**TEXMEXLITE**
**NEXUS REALITY ENGINE**
*IMAGINATION → CINEMATIC REALITY → PHYSICAL FORM*

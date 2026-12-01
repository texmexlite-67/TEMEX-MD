# KIFUKO
## THE PUMZI CYCLE · Book One

![The Main Lung — Bay Twelve](reference/kifuko_p03_main_lung.jpg)

> Two centuries after the sky set like resin, the last 42,117 humans survive by becoming the
> lungs of a 60-kilometre breathing machine — sealing its rusting seams with their own living,
> tattooed skin, and paying for their air in centimetres of themselves.

**Visual thesis — the one sentence everything obeys:**

> ## THE ONLY WARM LIGHT IN THE WORLD COMES THROUGH PEOPLE.

---

## WHAT THIS IS

A complete, original post-human civilisation package built with the
[TEXMEXLITE NEXUS REALITY ENGINE](../../skills/texmexlite-nexus/SKILL.md): world bible, hero
design, architecture, cinematic prompt pack, PBR material specification, and a Blender
production blueprint with an executable scene-seed script.

It is **not** a mood board. Every dimension is derived, every material has a number, every
continuity rule is auditable, and the honesty boundaries are written down.

---

## THE IDEA IN FIVE LINES

1. A climate-intervention aerosol cured the sky into a lid. No rain for 187 years.
2. Airborne glass-dust makes the open air lethal, so the survivors moved into a dead
   60 km refinery — the Works — and renamed it **Kifuko**, *the Envelope*.
3. The cheapest gas-tight, self-repairing gasket in the world is **living human dermis**.
4. So people are the machine's lungs: 20.64 m panels of tattooed skin, clamped into steel,
   backlit by lamps in a 700 mm service void that lamp-walkers crawl.
5. Age is paid in strips. Children are unbroken. The old are pale pages of data.
   When the Main Lung fails, the bill comes due in bodies.

**The horror is not that people are plugged in. It is that people are cladding.**

---

## DOCUMENTS

| # | File | What it establishes |
| --- | --- | --- |
| 01 | [`01-world-bible.md`](01-world-bible.md) | Era, humanity, technology, environment, visual grammar, 12 continuity rules, the Book One story |
| 02 | [`02-art-direction.md`](02-art-direction.md) | The contrast engine, palette with linear values, backlight doctrine, lighting + composition system |
| 03 | [`03-hero-character.md`](03-hero-character.md) | Tisa Kilele — anatomy, asymmetry inventory, 4-layer costume, props, arc, sheet spec, prompt anchors |
| 04 | [`04-environment-architecture.md`](04-environment-architecture.md) | The modular system and 6 canonical sets, dimensioned |
| 05 | [`05-image-prompt-pack.md`](05-image-prompt-pack.md) | 9 prompt packages: spine, anchors, negatives, camera, variations, model-specific notes |
| 06 | [`06-material-specifications.md`](06-material-specifications.md) | 10 surface families with numeric PBR, wear logic, texture scales, validation probes |
| 07 | [`07-blender-production-blueprint.md`](07-blender-production-blueprint.md) | Collections, asset table, topology, drivers, lighting rig, render settings, handoff |
| 08 | [`08-quality-gates.md`](08-quality-gates.md) | Canon checks, shot approval card, red flags, continuity ledger |
| — | [`blender/build_kifuko.py`](blender/build_kifuko.py) | Executable scene seed: 8 collections, 11 materials, panel module, gallery, bay, roundhouse, 6 breath-locked cameras |

---

## CANON AT A GLANCE

```
WORLD      Kifuko · the Pumzi Cycle · A187 · 42,117 people
MEASURE    1.72 m span · 20.64 m panel (12x12) · 10.32 m rib · 247.7 x 61.9 x 144.5 m bay
CLOCK      10 s breath (4 in / 1 hold / 5 out) = 240 frames @ 24 fps
LIGHT      amber-rose backlit dermis · cochineal Orra red · nothing else warm
BODY       nare in the right nostril · scars = debt paid · paleness = age · ink = data
HERO       Tisa Kilele, 34, Span-Setter, Seam-Ninth — the hand that decides whose skin
OBJECT     the Wall That Was Orra — 31 m of continuously fed graft
CRISIS     1,400 panels short in the Main Lung
```

### The four master laws

| Law | Statement |
| --- | --- |
| **1** | One warm hue. Amber-rose dermis and Orra red are the only saturated warm colours. Every warm light must have a cause. |
| **2** | Skin bulges. Panels are convex into the room under the lamp-void's lower pressure — never flat, never concave. |
| **3** | Measure in bodies. Everything is a multiple of the 1.72 m span, so human scale is provable in frame. |
| **4** | The ten-second breath quantises all motion. Nothing in this world moves at its own tempo. |

---

## REFERENCE FRAMES

| Frame | Verdict |
| --- | --- |
| ![P02](reference/kifuko_p02_hero_portrait.jpg) | **P02 · hero portrait.** Passed as tonal reference — one warm source, ink silhouetted, thimbles, nare, oxide steel. Failed on continuity: the veil sits over the eyes (canon: cropped at the nose) and the panel is round instead of a 20.64 m square. *Do not model from this.* |
| ![P03](reference/kifuko_p03_main_lung.jpg) | **P03 · Main Lung.** Passed as composition and light reference — amber pillowed ceiling, black star failures, cold ochre shafts. Failed on scale: the human reads ~10 % of frame height instead of ~1 %. |

Both failures are logged in the continuity ledger in `08`. The gate system working correctly
looks like this.

---

## USING the BLENDER SEED

```bash
blender -b -P blender/build_kifuko.py -- --save
blender -b -P blender/build_kifuko.py -- --save --bay-cols 12 --bay-rows 3
```

It builds collections, materials, one true-scale panel assembly, a 400 m Lumen Gallery, a
Bay Twelve massing, a Roundhouse massing, dust domains, and six cameras whose height is driven
by the 240-frame breath cycle. It prints a verification report and states what it has **not**
validated.

---

## STATUS & HONESTY

| Field | State |
| --- | --- |
| World bible | **locked** |
| Art direction | **locked** |
| Character / environment design | **locked to sheet stage** |
| Prompt pack | **ready to run** |
| Blender blueprint | **ready for blockout** |
| Blender script | syntax-checked and logic-tested against a `bpy` stub — **never executed inside Blender** |
| Render-tested materials | **0 of 10** |
| Validated printable assets | **0** — no fabrication has been commissioned, and none may be called printable without slicer evidence |

---

## NEXT ACTION

**Re-roll P01 — the neutral five-view character sheet.**

Everything downstream (all cinematic frames, the Blender hero build, the crowd variants) is
blocked behind one accepted orthographic sheet. Generate it with the `P01` prompt from `05`,
check it against Gate 0 and the continuity anchors in `03 §8`, and only then start the
blockout in `07 Stage 2`.

---

**TEXMEXLITE**
**NEXUS REALITY ENGINE**
*IMAGINATION → CINEMATIC REALITY → PHYSICAL FORM*

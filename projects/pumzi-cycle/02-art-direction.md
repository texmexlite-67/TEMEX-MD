# 02 · ART DIRECTION

**Project:** KIFUKO / The Pumzi Cycle · **Discipline lead:** colour, light, contrast, composition
**Authority:** this document overrides any prompt that conflicts with the Four Master Laws (`01-world-bible.md` §7.1).

---

## 1. THE CONTRAST ENGINE

Kifuko is built on one engineered collision, deployed with discipline rather than variety.
Every frame is a negotiation between the two columns below. If a frame is not negotiating,
it is not Kifuko.

| | **ORGANIC POLE** | **MECHANICAL POLE** |
| --- | --- | --- |
| **Material** | dermis, scar, membrane, algae, glass-fall dust | rolled steel, cast iron, brass, glass gauge, rope |
| **Geometry** | convex, irregular, welted, sagging under load | rectilinear, chamfered, rivet-pitched, modular |
| **Scale** | 1.72 m — a body | 20.6 m panel → 247.7 m bay → 60 km machine |
| **Light** | warm, internal, transmitted, flickering with pulse | cold, directional, reflected, steady, dust-scattered |
| **Colour** | amber-rose, cochineal red, ink blue-black | oxide rust, tallow grey, graphite, violet shadow |
| **Time** | ages, heals, rejects, needs feeding | rusts, wears, is patched, is measured |
| **Sound** | breath, pulse, wet stitch, choir | clack, tick, whistle, hydraulic sigh |
| **Moral weight** | what we are willing to give | what we are willing to build |

**Rule of deployment:** the mechanical pole is always *the majority of the frame*. The organic
pole is always *the reason to look*. Never 50/50 — imbalance is the drama.

---

## 2. PALETTE

Values given as **sRGB hex** for design and as **linear RGB** for shader/light use
(Blender expects scene-linear; these are converted, not guessed).

### 2.1 The machine side (chroma suppressed)

| Name | Hex | Linear (r, g, b) | Use |
| --- | --- | --- | --- |
| Oxide Red | `#8C4A2A` | 0.258, 0.068, 0.027 | dominant hull plate, mid-tone |
| Oxide Deep | `#7A3B22` | 0.190, 0.043, 0.017 | shadow-side plate |
| Oxide Bleed | `#3A1D14` | 0.038, 0.011, 0.006 | crevice, rivet shadow, grime at contact |
| Tallow Grey | `#B8AE9C` | 0.464, 0.410, 0.330 | canvas, cast fittings, painted institutional surfaces |
| Cold Steel | `#6E7A80` | 0.148, 0.186, 0.212 | new repair plate (coldest object in a room) |
| Graphite | `#23211F` | 0.015, 0.014, 0.012 | gaskets, rope, machine interiors, silhouette mass |
| Brass | `#9C7B3A` | 0.331, 0.196, 0.043 | instruments, nare, plumb, thimbles |

### 2.2 The human side (the only saturated warm)

| Name | Hex | Linear (r, g, b) | Use |
| --- | --- | --- | --- |
| Gut Amber (emissive core) | `#FFB08A` | 1.000, 0.428, 0.256 | panel backlight, hottest point of any frame |
| Dermis Rose (transmitted) | `#F2C9A8` | 0.888, 0.578, 0.390 | skin body colour, backlit rim |
| Orra Red | `#6E1B22` | 0.153, 0.011, 0.017 | cochineal dye — Stitch Order only |
| Iron-Gall Ink | `#1B2740` | 0.011, 0.021, 0.052 | tattoo line, the only cool blue in the palette |
| Scar Ivory | `#D8C6B4` | 0.694, 0.559, 0.442 | welt tissue, harvest quilters |

### 2.3 Life-support and world

| Name | Hex | Use |
| --- | --- | --- |
| Vat Chartreuse | `#B7D13F` | algae mass (emissive 0.6), the only saturated green |
| Vat Glow | `#C8E24A` | vat transmission core |
| Sky Ochre | `#8C7A6E` | lid at horizon |
| Sky Violet | `#4A3B55` | lid at zenith |
| Sun Smear | `#E8C9A0` | occluded sun disc (never sharp) |
| Glass-Fall | `#E9E2D4` | drifting flakes, dust in shafts |
| Sea Glint | `#A9BFC6` | vitreous sheet specular |

### 2.4 Palette discipline

- **Total saturation budget per frame:** ≤ 8 % of pixels may exceed 45 % saturation, and they
  must be amber, cochineal or chartreuse. Everything else lives under 25 % saturation.
- **No blue light.** Cool light in Kifuko is *grey-violet* and always low-intensity. There
  is no moon, no neon, no cyan practical. This alone separates the film from 95 % of sci-fi.
- **Green is a warning.** Chartreuse only appears where life support is working too hard.
  It is never comfortable.
- **Ink is the only blue.** Tattoo line is the coldest human element; it is also how pressure
  data is stored, so the blue literally means *information*.

---

## 3. THE BACKLIGHT PROBLEM (the signature shot)

The money shot of this project is a **backlit dermal seam**. It must be designed as a lighting
problem, not painted as a glow, or it will look like a lamp.

**Physical stack (outside → inside):**

1. Outer steel flange, 60 mm, oxide-banded, 9 bolts on a 0.4 m pitch.
2. Welted fold of dermis over the lip, 14 mm proud, wet, scar-ivory.
3. Dermis membrane, 1.2–2.0 mm, tattooed, pulled convex into the room by the lower-pressure lamp-void behind it.
4. The **lamp-void**: a 700 mm service gap holding three brass lamps on a wire, tended by lamp-walkers.
   *This is the physical cause of the glow — never light a membrane from the room side.*
5. Vascular manifold brass nipples at lower corner, weeping a bead of brine.

**Why it reads as skin and not as gel:**

- **Subsurface transmission, not emission.** Light passes through the membrane; the membrane
  is not a light. Set `Transmission Weight 0.55`, `Subsurface Weight 0.35`, `Subsurface Radius
  (0.35, 0.12, 0.07)`, `Subsurface Scale 0.03`, `Roughness 0.28`, `IOR 1.4`.
- **Thickness variation.** The panel is thinnest at the centre of each 1.4 m sub-cell (bulge
  apex) and thickest at the welt. Model this as a real scale gradient or a painted thickness
  map — it is what creates the soft hot core fading to a dense rim.
- **Ink blocks light.** The iron-gall tattoo is denser than the dermis. Tattoo lines must
  read **darker than the surrounding glow**, i.e. *silhouetted against the light*. A tattoo
  that glows is wrong (see C3).
- **Veins are visible only where light is strongest.** Keep vein contrast in the top 20 % of
  the luminance range, or they read as dirt.
- **Bulge must be geometrically true.** A 20.6 m panel sags/bulges ~140 mm at apex under
  40 Pa. At 1.72 m eye height this is unmistakable parallax as the camera moves. This is the
  single most expensive and most valuable detail in the film.

---

## 4. LIGHTING DOCTRINE

Four sources, never more, ranked by authority:

| Rank | Source | Temperature | Behaviour |
| --- | --- | --- | --- |
| 1 | **Dermal panels** | 2500–2900 K | Area/emissive. Local. Always behind or beside something. Never a fill. |
| 2 | **Vat terraces** | 3800 K chartreuse | Bounce from below, sickly, weak, only in low bays |
| 3 | **Mirror-duct daylight** | 5200 K but *occluded and dirty* | Cold shafts through dust, ochre-shifted, sharp falloff |
| 4 | **Brass lamps** (oil/tallow) | 1900 K | Tiny, handheld, guttering — the only light a person controls |

**Rules**

- Nothing is lit from above and front at the same time. Overhead light is *always* the deadly,
  cold, occluded daylight; comfort is always *low* and *lateral*.
- Shadows are never black — the atmosphere scatters to violet `#4A3B55` at 0.02 linear.
- Contrast ratio target for interiors: **key practical 1.0 → deepest shadow 0.008**, giving a
  long soft toe. Do not crush. Dust haze provides the toe.
- Every set needs one visible **hot spot** (the sub-pixel-bright core of a seam or a lamp
  filament) to give the eye a bloom anchor.

---

## 5. COMPOSITION SYSTEM

- **Grid:** 12 × 12 — the same twelve as the panel and the bay. Compose to a 12-unit grid, not
  thirds. A human figure occupies 0.6 units at bay scale.
- **Verticality:** the world is ribs. Lean on vertical repetition and one horizontal band of
  repair stratigraphy to break it.
- **Focal hierarchy:** (1) amber mass → (2) human silhouette against it → (3) rivet texture →
  (4) dust depth. If the eye lands on texture first, the frame fails.
- **Depth:** three layers minimum — foreground occlusion (clamp, rope, railing), mid action,
  deep atmosphere. Kifuko is a film of *things in front of the camera*.
- **Aspect ratio:** **2.39:1** for environment masters; **1.85:1** for character; **4:5** for
  portrait/print; **3:2** for orthographic character sheets.

---

## 6. SHOT GRAMMAR (reusable)

| Shot | Function | Lens impression | Example |
| --- | --- | --- | --- |
| **The Span** | establish scale — one human against a grid | 24 mm, camera at 1.2 m | Tisa dwarfed by a rib bay |
| **The Seam** | signature beauty | 40 mm, tight on backlit dermis | tattoo silhouetted in amber |
| **The Load** | the Choir | 85 mm, long lens compression | 30 hanging bodies at different depths |
| **The Reading** | intimacy | 85 mm, shallow, breath-paced drift | fingers tracing names in a margin |
| **The Whistle** | terror | 18 mm, handheld, dutch 4° | dust jet cutting a corridor |
| **The Ledger** | body-as-text | 100 mm macro | harvest scar quilting in raking light |

**Camera rhythm:** every shot drifts by 40–90 mm over its duration — the same amplitude the
machine's breathing causes in the structure. **The camera is strapped to the building.**

---

## 7. SIGNAGE & TYPE

- **Span-Script** (tattoo/stencil data face): monoline, hand-punched, chisel-cut. Glyphs are
  tally marks — ‖ ‖ ‖ ‖ ‖ — plus a long stroke for a span, and stacked chevrons for pressure
  direction. Numerals are counts of strokes, not symbols. Never decorative; always countable.
- **Stencil capitals** (institutional paint, on steel): condensed, 1:3.2 ratio, worn through
  to oxide. Used for bay numbers and warnings in Kilimi.
- **Penalty for violation:** any frame with Latin graffiti, barcodes, QR-like blocks, neon
  lettering or glowing type is off-canon and must be re-shot.

---

## 8. MOOD BOARD — DESCRIPTORS (text-only, no external art referenced)

`cathedral boiler room` · `abattoir stained glass` · `wound photographed like architecture` ·
`municipal patience` · `hymn sung by pressure gauges` · `a body used as weather` ·
`the tenderness of a repair log` · `starved romanticism` · `lamplight on greasy steel` ·
`dust suspended in a decision`

**Anti-mood:** heroic, glossy, heroic-grimdark, comedic, cute, fetish, wet-organic, H.R. Giger
pastiche, "cyberpunk with a twist", post-apocalyptic scrap-kingdom.

---

**TEXMEXLITE**
**NEXUS REALITY ENGINE**
*IMAGINATION → CINEMATIC REALITY → PHYSICAL FORM*

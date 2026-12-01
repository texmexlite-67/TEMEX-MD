# 05 · AI IMAGE PROMPT PACK

**Rule of use:** every prompt is **SPINE + SUBJECT + ANCHORS + CAMERA + LIGHT + GRADE + NEGATIVES**.
Never send a bare subject line. The spine does the coherence work; the anchors do the continuity work.
No image model is exactly repeatable — use seeds, image prompts or reference images where the tool
supports them, and accept variation in everything except the anchors.

---

## 0 · THE UNIVERSAL SPINE (prepend to every prompt)

```
Biomechanical post-human world. A 60-kilometre pressure-vessel city called Kifuko, built from
173 years of salvaged oxide-red steel plate banded in three rust tones with cold-grey repair
patches, riveted on a 0.40 m pitch, every corner rolled or chamfered, no right angles at human
scale. Its walls are sealed with convex panels of living, tattooed human skin stretched into
steel flanges and clamped with nine bolts, glowing dim amber-rose from behind like stained
glass. Suspended glass-dust in every light shaft. Brass instruments, leather, rope and oiled
canvas. No electronics, no screens, no neon. Palette limited to oxide rust, tallow grey,
graphite, bone ivory, and one warm hue only: the amber-rose of backlit human dermis.
```

---

## 1 · GLOBAL NEGATIVE CONSTRAINTS

Most models accept a negative prompt field; for models that do not, append these to the prompt as
"avoid: …" in natural language. Do not paste this block into a positive-prompt-only model.

```
NEGATIVES (global):
neon, cyberpunk, holograms, glowing runes, screens, UI overlays, chrome, plastic, glossy clean
surfaces, wet organic slime, H.R. Giger pastiche, bio-mech tentacles, tubes for decoration,
floating parts, symmetrical composition, lens flare, chromatic aberration overlays, HDR halos,
cartoon, anime, 3D-render plastic look, toy, miniature, tilt-shift, fisheye, watermark, text,
signature, logo, barcode, QR code, Latin lettering, garbled glyphs, modern clothing, zips,
zippers, sneakers, fantasy armour, steampunk goggles, high heels, make-up, airbrushed skin,
extra fingers, fused fingers, extra limbs, duplicate subjects, third arm, melted hands,
deformed anatomy, two bare hands (hero has one gloved), eyes visible through the veil cloth,
warm light with no visible source, blue moonlight, green sky, rain, clouds, birds in a clear sky
```

**Anatomy handling:** request hands "at rest, fingers slightly separated, seen at three-quarter
angle" — hands in profile or gripping are where models fail. If a hand fails, re-roll rather
than repair; this production treats malformed anatomy as a hard stop (see `08-quality-gates.md`).

---

## 2 · MODEL ADAPTATION NOTES

| Target | Adjustment |
| --- | --- |
| **Midjourney v6/v7** | Paste spine + subject as one paragraph; add `--ar 239:100 --style raw --stylize 150` for environments, `--ar 3:2 --stylize 90` for sheets. Use `--no` for the short negative list. Prefer `--style raw` — the default stylization adds the exact gloss we forbid. |
| **Stable Diffusion / Flux (local)** | Put the negative block in the negative field. Environment masters at 1536×640; character sheets at 1536×1024. Guidance 3.5–5.0 (Flux) or CFG 6–7.5 (SD). Fix the seed once continuity is acceptable. |
| **DALL·E / natural-language models** | Drop comma-lists; write 2 short paragraphs, end with one explicit "Do not include…" sentence. These models resist aspect-ratio command — reframe instead. |
| **Image-guided / reference workflows** | Feed the accepted P01 sheet as an image prompt for all later character frames at 0.35–0.5 strength. Never feed a *cinematic* frame back as a modelling reference. |

---

## 3 · PROMPT INDEX

| ID | Image | Ratio | Use |
| --- | --- | --- | --- |
| **P01** | Hero character sheet, 5 views | 3:2 | Modelling reference (primary) |
| **P02** | Hero portrait — backlit seam | 4:5 | Key art / casting |
| **P03** | Main Lung cathedral | 2.39:1 | Establishing master |
| **P04** | Lumen Gallery | 2.39:1 | Corridor / walk |
| **P05** | The Counterweight Choir | 2.39:1 | Ritual set piece |
| **P06** | The Flank — exterior scale proof | 2.39:1 | Scale establishing |
| **P07** | Seam clamp macro | 3:2 | Material / detail insert |
| **P08** | The Wall That Was Orra | 4:5 | Shrine / climax |
| **P09** | Material swatch sheet | 3:2 | Shader reference |

---

## P01 · HERO CHARACTER SHEET

**Purpose:** the only acceptable modelling reference for Tisa. Five consistent views, neutral light.

```
[SPINE]
Character reference sheet, five views of the same person on a neutral grey background with
flat, even, shadowless studio lighting and no vignette: front view, left profile, back view,
three-quarter front at thirty degrees, and a strip of four detail crops along the bottom
(face under veil, right hand, left hand, flank scars). Feet aligned on a thin horizontal
scale line.

SUBJECT: TISA KILELE, a 34-year-old woman, 1.68 m, lean, slightly stooped, narrow shoulders,
long-fingered cutter's hands. She wears a short pleated steel-foil veil cropped at the tip of
the nose with nine vertical pleats and two brass temple clips, the left one bent out of true;
a tallow-grey oiled canvas coat to mid-calf with four vertical ladders of bone toggles down the
flanks and ribs, a pleated steel shoulder yoke, and a full sleeve on the left arm only — the
right arm is bare. Eight brass thimbles on her left hand; her right hand is bare with
blue-black ink-stained fingertips. A bell-shaped cast-brass plumb weight hangs on a chain at
her left hip. A leather span-chain with twelve brass beads sits at her waist. A small brass
breath-meter is set into her right nostril, its glass hairline-cracked. Three small blue-black
ink tally marks are inked on her sternum. Three quilted nine-centimetre harvest scars cross
her right flank; two more on her left lower back. Layered leather ankle boots with glass soles.

CAMERA: orthographic, no perspective convergence, even 5600 K softbox lighting from both sides,
figure filling 80 percent of frame height, identical proportions in every view.
GRADE: neutral, desaturated, accurate materials, no cinematic contrast, no colour cast.
[SPINE] + [NEGATIVES]
```

**Continuity anchors:** veil cropped at nose · 9 pleats · bent left clip · four toggle ladders ·
left sleeve only · 8 thimbles left / bare right · plumb at left hip · nare right nostril ·
3 sternum tallies · 3 + 2 scars.
**Fail conditions:** proportions differ between views · both hands bare · veil covers the eyes ·
coat is clean or symmetric · a second nare.
**Variations:** (a) same sheet with the veil held in her hand (act III reference); (b) sheet with
outer coat removed showing underbinding and full scar map. Change only that variable.

---

## P02 · HERO PORTRAIT — BACKLIT SEAM

**Purpose:** the signature key art. Proves the light logic.

```
[SPINE]
Medium close portrait of TISA KILELE [insert P01 anchors], standing close to a convex panel of
living tattooed human skin clamped into a riveted steel flange. The panel is the only light
source: it presses warm amber-rose light through the membrane behind her, rimming her jaw,
veil edge and bare right forearm, and silhouetting the blue-black tally-script tattoo on the
panel behind her head. Her pleated steel veil is cropped at the nose and lit like a blade edge.
Her right hand is raised, fingertips blue-black with ink, hovering two centimetres from the
skin surface without touching it, as if measuring. Her breath fogs faintly. Dust turns slowly
in the warm air. The steel around the panel is oxide red with cold-grey repair patches.

CAMERA: 85 mm equivalent, chest-up, eye level, shallow depth of field, focus on the hovering
fingertips and the veil edge, background panel falling into soft amber falloff.
LIGHT: single motivated source — the dermal panel behind and camera-left; no fill; deepest
shadows fall to violet-grey, not black.
GRADE: long soft toe, no crushed blacks, slight halation only on the hottest part of the panel.
AR: 4:5.
[SPINE] + [NEGATIVES]
```

**Anchors:** one bare hand only · fingers not touching · veil wedge · amber originates *behind* her.
**Variations:** (a) wider, showing her dwarfed by a 20.64 m panel; (b) the same frame at 2550 K
vs 2900 K to choose the world temperature — change only colour temperature.

---

## P03 · MAIN LUNG — CATHEDRAL

```
[SPINE]
Interior of an immense pressure hall, 247 metres wide and 148 metres tall, seen from the floor
looking up. The barrel-vaulted ceiling is a quilt of four thousand one hundred convex panels of
living tattooed human skin, each 20.64 metres square, clamped into a grid of riveted oxide-red
steel ribs and hoop bands. The panels glow dim amber-rose from behind, so the entire ceiling is
a warm sky, softly pillowed, welted at every edge, tattooed in blue-black tally script. In the
outer ring of the vault, hundreds of panels have failed: they read as black stars punched
through the warm ceiling, with laced, freckled edges and thin jets of grey dust. Below, a grid
of narrow rusted catwalks crosses an eighteen-metre drop to a pit of warm brine where brass
manifolds vanish into haze. A single human figure, one point six eight metres tall, stands on a
catwalk in the lower third of the frame, holding a brass plumb weight on a chain; four cold
ochre daylight shafts cut down through dust from mirror ducts far above. Rope, chains and valve
stems hang in the foreground.

CAMERA: 24 mm equivalent, camera at 1.2 metres above the catwalk, tilted up 28 degrees, deep
focus, foreground occlusion on the left third, human figure at the lower-right third
intersecting a rib line.
LIGHT: the ceiling is the key and it is behind everything; the only directional light is the
four dirty ochre shafts; no frontal fill on any surface.
GRADE: ochre-shifted cold light, amber-rose warm mass, violet in the deepest shadow, heavy
atmospheric dust extinction over 150 metres.
AR: 2.39:1.
[SPINE] + [NEGATIVES]
```

**Anchors:** amber ceiling + black star failures in the outer ring · one human at 1/150 scale ·
4 cold shafts · catwalk grid over a pit.
**Calculate, don't guess:** at 144.5 m height and 1.68 m human, the figure is 1.1 % of frame
height in a full-height vertical view — in a 2.39:1 frame it is roughly 14 px tall at 1080p.
That is the *point*. If a render makes the human large, it has failed the scale test.
**Variations:** (a) from a clamp-bridge at 84 m looking across the vault (the "warm sky" horizon);
(b) the Whistle — the same frame with one dust jet slicing diagonally through the space.

---

## P04 · LUMEN GALLERY

```
[SPINE]
Interior of a circular steel gallery, 20.6 metres in diameter, running into haze. Riveted
oxide-red plate floor worn to a black shine down the centre lane; hoop-banded walls interrupted
every 20.6 metres by a convex panel of backlit tattooed human skin, welted and nine-bolt
clamped, each panel casting an amber pool across the floor at six-metre intervals. From the rib
vault above, four mirror-ducts drop dirty ochre daylight at 45 degrees, striking the floor
between panel pools. A pleated-steel-veiled cutter and two workers in tallow canvas walk away
from camera in the centre lane, small against the wall. A brass instrument cluster and a
hanging chain occupy the foreground left. Glass-dust hangs in every shaft. The far end of the
gallery is occluded — no daylight, no horizon.

CAMERA: 40 mm equivalent, camera at 1.65 metres, one-point perspective down the gallery,
horizontal centre line at chest height, deep focus, foreground chain cutting the left edge.
LIGHT: amber pools from panels at 6 m spacing; cold ochre shafts from above; no frontal fill.
GRADE: warm pools against cold ambient, dust extinction, desaturated steel, saturated amber.
AR: 2.39:1.
[SPINE] + [NEGATIVES]
```

**Anchors:** panel every 20.64 m · pools on floor · 4 shafts · no visible exit · foreground occlusion.

---

## P05 · THE COUNTERWEIGHT CHOIR

```
[SPINE]
Interior of a sixty-two-metre-diameter cylindrical well, ninety-six metres deep, open to a
fourteen-metre oculus at the top through which dirty ochre daylight and drifting glass-flakes
fall. A central twelve-metre valve column carries seven radial arms; from each arm, rows of
suspended human figures hang on eight-millimetre steel ropes, each body braced by a steel yoke
across the collarbones and weighted by a bell-shaped brass plumb weight, their legs thin and
atrophied, their torsos pale and covered in blue-black tally-script tattoos — no scars, because
they never gave skin, they gave weight. Their mouths are open, singing. Two hundred and sixty
figures hang at different depths. The walls spiral with one hundred and eighty-seven chiselled
numbers, each digit 1.4 metres tall. The floor is a shallow pool of brine, forty millimetres
deep, reflecting the hanging bodies. A ring of backlit skin panels at pool level rims the
lowest bodies in amber.

CAMERA: 85 mm equivalent from a catwalk at mid-height, looking across at the hanging figures at
their own eye level, compression stacking thirty bodies into the frame, oculus light behind
them, figures partially silhouetted.
LIGHT: cruel cold ochre from above through the oculus; warm amber rim from the panel ring below;
the contradiction is the subject of the image.
GRADE: cold upper half, warm lower third, deep violet mid-tones, floating glass-dust.
AR: 2.39:1.
[SPINE] + [NEGATIVES]
```

**Anchors:** crossing view (not from below) · yokes · brass teardrops · tattooed unscarred torsos ·
187 chiselled digits · brine pool reflections.
**Do not:** make them look like chandeliers, like angels, like executions, or like a fetish;
they are workers at their instruments.

---

## P06 · THE FLANK — EXTERIOR SCALE PROOF

```
[SPINE]
Exterior wide shot. A ninety-six-metre-high wall of riveted oxide-red steel plate rises from a
salt pan at seventy-one degrees, banded horizontally in three rust tones with cold-grey repair
patches, studded with hundreds of twenty-metre convex panels of living tattooed skin that
protrude like blisters, glowing faint amber, welted at the flanges. Ladder chutes, drag-bridges
and a forty-metre valve chimney venting steam at ten-second intervals. Two tiny surveyors in
waxed, blistered outside-coats stand on two-point-four-metre glass-soled stilts, roped together,
casting long shadows across cracked salt. Four hundred metres out, the surface of the sea has
skinned over into a sheet of glass that flexes over moving water, catching a cold glint. The sky
is a cured polymer lid: ochre at the horizon, bruised violet at the zenith, the sun a smeared
coin behind resin at twenty-two degrees, no clouds with structure. Glass-flakes drift.

CAMERA: 24 mm equivalent, camera at 1.7 metres, wide horizontal composition, the machine
occupying the right two-thirds, the two surveyors as a 0.025 ratio against the hull, the sea a
thin band across the left third.
LIGHT: sourceless diffuse ochre daylight; the only contrast is the machine's darkness and the
amber blisters.
GRADE: desaturated ochre, violet zenith, no blue, halation on the smeared sun.
AR: 2.39:1.
[SPINE] + [NEGATIVES]
```

**Anchors:** 96 m hull · 71° slope · blister panels · 2.4 m stilt crew · glass sea flexing ·
smear sun at 22°.

---

## P07 · SEAM CLAMP MACRO (detail insert / material proof)

```
[SPINE]
Extreme close-up, three-quarter angle, of the junction where a panel of living tattooed human
skin folds over the lip of a riveted oxide-red steel flange and is clamped by nine steel bolts
on a 0.40-metre pitch. The fold stands fourteen millimetres proud and is welted, wet, the colour
of scar ivory, with a bead of brine caught in the crease. Behind the membrane, warm amber-rose
light passes through one point two millimetres of dermis, revealing a fine capillary network
and the blue-black iron-gall tally-script tattoo silhouetted darker than the glow. A brass
vascular nipple at the lower corner sweats condensation. Steel is pitted, freckled with
glass-dust, oxide-black in the crevices. Depth of field falls off within eight centimetres.

CAMERA: 100 mm macro equivalent, camera 12 cm from the seam, aperture equivalent f/4, focus on
the welt crease, background a soft amber field with no discernible shape.
LIGHT: transmitted light only from behind the membrane, plus one grazing 4200 K sliver on the
steel to reveal pitting.
GRADE: high micro-contrast, warm core, cold steel, no bloom except the hottest core.
AR: 3:2.
[SPINE] + [NEGATIVES]
```

**Purpose:** this frame is the **shader truth test**. If the membrane cannot be distinguished from
gelatin, plastic or lamp-diffuser by this image alone, the material spec is wrong (`06`).

---

## P08 · THE WALL THAT WAS ORRA

```
[SPINE]
A thirty-one-metre-tall, twenty-metre-wide wall of skin, not one sheet but one hundred and
eighty-seven years of overlapping graft layered forty deep at the edges, a stratigraphy of
membrane: near-charcoal amber at the oldest courses, tea-brown in the middle, rose and wet at
the newest. The entire wall is tattooed with the names of every donor since the founding, in
blue-black shrinking tally script spiralling inward, hundreds of thousands of marks. It is held
by no steel: two hundred and fourteen polished bone pins driven into a stone footing. The wall
weeps continuously; a two-millimetre brine film runs down it into a shallow channel on the
floor. A single brass lamp burns at the footing, guttering, the only flame in the world. A
single keeper stands at the coupling, small and still, feeding the wall by hand.

CAMERA: 35 mm equivalent, camera at 1.5 metres, slight upward tilt, wall filling the frame,
lamp at the lower left third, keeper as a small dark silhouette against the oldest amber.
LIGHT: transmission from within the wall is the only light on it; the brass lamp underlights
the footing and the keeper; everything outside the wall falls to violet.
GRADE: the dimmest warm image in the set, long toe, no highlight clipping, visible grain.
AR: 4:5.
[SPINE] + [NEGATIVES]
```

---

## P09 · MATERIAL SWATCH SHEET

```
[SPINE]
A flat, evenly lit reference sheet of nine material samples laid on a neutral mid-grey surface,
each a 20 cm square, shot straight down with no perspective: (1) oxide-red rolled steel plate,
pitted, rivet heads in a corner; (2) cold-grey repair plate with weld bead; (3) tallow-grey
oiled canvas with a bone toggle; (4) pleated steel foil at nine-millimetre pitch; (5) backlit
tattooed dermis at point six transmission, tattoo lines silhouetted; (6) scar-ivory welt tissue,
wet, with a bead of brine; (7) patinated cast brass with fingerprints; (8) chartreuse algae
suspended in glass; (9) grey graft moss on a steel edge. Above each sample, a small handwritten
span-script tally mark in blue-black ink.
CAMERA: orthographic top-down, even 5600 K light, no reflections, no shadows.
GRADE: neutral, accurate, no cinematic grade.
AR: 3:2.
[SPINE] + [NEGATIVES]
```

---

## 4 · PRODUCTION REFERENCE SET (for the Blender build)

Cinematic frames are **not** modelling references. Before modelling, capture or generate:

1. **P01 sheet** — front, left, back, 3/4, detail strip. (Required.)
2. **Orthographic environment elevations** — one gallery cross-section and one bay vault bay,
   drawn as flat greyscale "blueprints" with spans marked. Ask for "technical orthographic
   elevation, no perspective, line-work only, no colour".
3. **Scale plate** — P03 or P06 with a 1.72 m human and a dimension line, to lock the numbers.
4. **Detail inserts** — P07 plus a clamp/flange close-up at the same light.
5. **Material sheet** — P09, for shader authoring.
6. **Silhouette test** — deliberately request "flat black silhouette only, no internal detail"
   for Tisa and for the bay, to validate read at small size.

**Known limitation to state honestly:** image models will not hold a 12 × 12 panel grid for 4,100
panels, nor a consistent 0.40 m rivet pitch at 150 m. Those come from *geometry and instancing*
in Blender, not from generation. Use the images for design intent and material truth; use the
build plan (`07`) for accuracy.

---

## 5 · ITERATION DISCIPLINE

1. Generate **P01** first. Do not generate any other image until the sheet is accepted.
2. Lock seed / image-prompt reference from P01 and reuse everywhere.
3. Change **one variable per iteration** — light temperature, camera height, or damage state.
4. Keep an accepted-frames folder and a rejection log with the *reason* (fail conditions above).
5. Stop when the frame passes the quality gates, not when it looks pretty.

---

**TEXMEXLITE**
**NEXUS REALITY ENGINE**
*IMAGINATION → CINEMATIC REALITY → PHYSICAL FORM*

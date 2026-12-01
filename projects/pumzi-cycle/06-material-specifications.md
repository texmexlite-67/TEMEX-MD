# 06 · MATERIAL SPECIFICATIONS

**Target:** Blender 4.2 LTS+ (Principled BSDF v2 socket names) · Cycles-first, Eevee Next-compatible
**Status:** *specified*, not yet validated. Every value must be confirmed against a render of the
material probe scene (§7) before it is trusted in a sequence.

> Socket names changed in Blender 4.0 (`Subsurface` → `Subsurface Weight`,
> `Transmission` → `Transmission Weight`, `Emission` → `Emission Color`). If you are on 3.x,
> use the older labels — the numbers are the same. All scripted values in
> `blender/build_kifuko.py` use a name-tolerant setter for exactly this reason.

---

## 1. HOW VALUES ARE GIVEN

- **Hex** = design/approval colour, sRGB.
- **Linear** = the value to type into a script or a socket (Blender stores scene-linear).
  Converted with the sRGB transfer function, **not** by dividing by 255.
- **Roughness** is a mean; add ±0.06–0.12 variation from a map or you get plastic.
- **Metallic** is either 0 or ~1 in this world. There are no half-metals; a semi-metal reads as
  painted plastic and instantly breaks the palette.
- No material in Kifuko is fully clean. Every shader carries a **contamination layer**: glass-dust
  (0.85 albedo, 0.95 roughness), oil film, or brine.

---

## 2. FAMILY 01 — OXIDE STEEL PLATE (the machine's hide)

| Channel | Value |
| --- | --- |
| Base Color | `#8C4A2A` → linear **(0.262, 0.068, 0.023)** |
| Metallic | **0.85** (rust is dielectric; keep 0.85 so the specular still reads as metal) |
| Roughness | **0.62** (range 0.50–0.78) |
| IOR | 1.45 (leave default) |
| Anisotropy | 0.0 (roll direction varies per plate — do not make it uniform) |
| Coat | 0.0 |
| Normal | pitting 0.5–6 mm; rivet heads 40 mm domes; hammer dents 30–120 mm |

**Layering (in order, all masks, never one noise):**
1. `PlateMask` — per-plate object index, drives band tone (three tones) and roll direction.
2. `Rust` — two octaves of Voronoi + a masked Pointiness (concavity → oxide black `#3A1D14`).
3. `RepairPatch` — 4 % of area, cold grey `#6E7A80`, metallic 0.95, roughness 0.42, hard-edged.
4. `HandPolish` — narrow 0.4 m band at 1.1 m height along walkways, roughness −0.22, albedo +0.05.
5. `Dust` — top-facing, 0.85 albedo, roughness 0.95, 0.15–0.6 mm.
6. `BrineTrail` — downward streaks under any wet junction, roughness 0.30, darkening 0.9.

**Wear logic:** dust on top surfaces; polish at hand height; oxide-black in every crevice; nothing
worn on vertical south faces (no wind in this world — the lid blocks it). **This absence of wind
erosion is a subtle but powerful continuity detail: surfaces are dirty, not scoured.**

**Texture scale:** plate pitting 0.5–6 mm · rivet pitch 400 mm · band height 1.4–5.6 m.

---

## 3. FAMILY 02 — TALLOW CANVAS & CLOTH

| Channel | Value |
| --- | --- |
| Base Color | `#B8AE9C` → linear **(0.480, 0.423, 0.333)** |
| Metallic / Roughness | 0.0 / **0.78** |
| Sheen | 0.35, sheen roughness 0.6 (oiled fibres) |
| Subsurface | 0.0 |
| Normal | weave 0.6 mm, folds 40–160 mm, fray at hems |

**Variation:** three cloth states — *new* (slightly lighter, 0.74 roughness), *oiled* (darker,
0.62 roughness at the chest/front), *stained* (oxide at cuffs, 0.80). Fray is geometry or alpha,
never a texture alone at close range.

---

## 4. FAMILY 03 — PLEATED STEEL FOIL (veil, yoke)

| Channel | Value |
| --- | --- |
| Base Color | `#6E7A80` → linear **(0.156, 0.194, 0.216)** |
| Metallic | **1.0** |
| Roughness | **0.28** (0.20–0.38, higher in the pleat valleys) |
| Anisotropy | **0.65**, rotation along the pleat direction (9 mm pitch) |
| Normal | pleat geometry must be real — this material is *about* the pleat catching a rim light |

**Fingerprints:** a smudge map at 0.06 opacity, roughness variation only. Do not add colour.
This is the single most important shader for the hero's silhouette read.

---

## 5. FAMILY 04 — BACKLIT TATTOOED DERMIS (the signature)

This is the material the whole project lives or dies on. It must be **transmissive, not emissive.**

| Channel | Value | Why |
| --- | --- | --- |
| Base Color | `#F2C9A8` → linear **(0.888, 0.584, 0.392)** | warm dermis, not pink plastic |
| Roughness | **0.28** | soft sheen; wet patches → 0.14 |
| IOR | **1.40** | skin, not glass |
| Metallic | 0.0 | — |
| **Transmission Weight** | **0.55** | light passes *through*; this is what makes it glow |
| **Subsurface Weight** | **0.35** | thin-tissue scatter; without it the transmission reads as gel |
| **Subsurface Radius** | **(0.35, 0.12, 0.07) m** | red travels furthest — the red edge is the tell |
| **Subsurface Scale** | **0.03** | 3 cm — tuned to a 1.2–2.0 mm membrane |
| Coat Weight / Roughness | 0.15 / 0.15 | the wet film that catches the practical |
| Emission | **0.0** | ← **no emission.** The glow must come from geometry behind it |
| Thickness | 1.2 mm at sub-cell centre → 2.0 mm at welt (real scale gradient) | drives hot core → dense rim |
| Alpha | 1.0 | it is a solid membrane; do not fake it with alpha |

**Ink layer:** iron-gall `#1B2740` → linear **(0.011, 0.021, 0.052)**.
- Line width **1.2 mm**, hand-punched monoline, edges irregular ±0.2 mm.
- Ink is *opaque to light*: it must **silhouette darker than the surrounding membrane**.
  Implement as a mix that raises density / lowers transmission by 85 % along the ink mask, plus a
  slight roughness bump (0.55) and a 0.1 mm displacement.
- Ink ages: browns to `#2A2320` at the surface on 20+ year panels. Newest panels are blue-black.

**Veins:** 0.3–0.8 mm, only visible where transmitted luminance is in the top 20 % of range;
implement as a thin `Transmission Weight` boost, not a colour. Veins as colour = dirt.
**Capillaries:** 0.05–0.15 mm, one scale octave only, at grazing angles.

**Failure state — "the Weeping":** roughness 0.10, brine run-off mask, ink bleed at 12 % opacity,
`Subsurface Weight` 0.30. **Failure state — "the Eating":** laced alpha holes clustered in 30–80 mm
nests, edges browned `#4A3A2E`, backlight breaking through as pinholes.

---

## 6. FAMILY 05–09

### 05 · Scar & Welt Tissue
`#D8C6B4` → **(0.694, 0.559, 0.436)** · roughness **0.18** (wet) · IOR 1.42 ·
Subsurface 0.50, radius (0.6, 0.25, 0.15), scale 0.02 · Coat 0.30/0.10 ·
relief: welt raised **14 mm** at 12 mm width, stipple 0.4 mm. **Never symmetric, never a clean
line** — it is a body, not a seam allowance.

### 06 · Patinated Cast Brass
`#9C7B3A` → **(0.331, 0.196, 0.043)** · metallic **1.0** · roughness **0.35** (range 0.22 polished
contact → 0.55 in crevices) · patina mix 0–35 % toward `#4E6B52` at 0.72 roughness, driven by
cavity mask and by "touch" vertex paint (hands polish what they hold) · fingerprints as roughness
only. Cast, not machined: 0.3 mm surface waviness, parting-line flash.

### 07 · Algae Glass (vats)
Glass: transmission **0.90**, roughness **0.10**, IOR 1.33, thin-walled (real 12 mm) ·
Interior volume: absorption density 2.2/m, colour chartreuse `#B7D13F` → **(0.470, 0.653, 0.055)** ·
Emission strength **0.35** on the algae mass only (`#C8E24A`) so it self-lights the terrace below.
Scum line at the waterline, roughness 0.55, 3 mm.

### 08 · Graft Moss
`#7A8068` → **(0.190, 0.216, 0.135)** · roughness 0.92 · subsurface 0 · 4–30 mm nodules in
colonies on welts and crevices only. Its presence = a seam that has held for years. Absence = a
seam someone is worried about. **Use it as narrative signage, not decoration.**

### 09 · Vitreous Sea
Surface sheet: transmission **0.97**, roughness **0.04**, IOR 1.50, thickness 3 mm,
thin-film interference (300–800 nm) concentrated at crack stars · subsurface water body beneath:
absorption 0.35/m toward `#1C2A30`, slow 40-second swell (the sea still moves) ·
crack network: Voronoi, 0.4–4 m polygons, 2 mm gap, brightest glint at grazing angles.

### 10 · Glass-Dust (universal contamination)
`#E9E2D4` → **(0.804, 0.760, 0.681)** · roughness 0.95 · metallic 0 · applied as a top-facing
weighted layer at 0.2–1.0 mm depth, **never** uniform: it settles in creases, on ledges, in
still air, and is *absent* on working surfaces (hands clear it).

---

## 7. VALIDATION PROBES (mandatory before sequence work)

Build one probe scene, render at 1024², compare against `P09` in the prompt pack.

| Probe | Setup | Pass condition |
| --- | --- | --- |
| **A · Transmission** | dermis sphere, single warm area light behind, black environment | centre hot, rim dense, red edge visible, **no** internal "glow" without a light behind |
| **B · Ink** | flat dermis plane, ink strokes, backlit | ink reads darker than membrane, edges irregular, no ink bleed to glow |
| **C · Pleat** | foil veil, one hard rim light at 20° | pleats produce a clean bright/dark ladder at 9 mm |
| **D · Steel** | plate with rivets, 3-point studio | reads as metal at 0.85 metallic; rust reads dielectric; no plastic sheen |
| **E · Dust** | gallery wall segment, dusty vs cleared | dust visibly settles *on* forms and is thinner on contact surfaces |
| **F · Scale** | 1.72 m human against panel | figure reads correctly at 1/12 panel width |

**Fail the material, not the render.** If probe A looks like a paper lantern, the transmission is
too high or the geometry behind it is too bright — fix the cause (dim the interior, raise
thickness variation) rather than adding a falloff.

---

## 8. NOISE & DETAIL DISCIPLINE

- **No shader noise on primary forms.** A 250 m wall with high-frequency noise becomes mud at
  distance and destroys the rib read. Use 3 macro scales only: plate (1.4 m), panel (20.64 m),
  bay (247.7 m).
- **Detail budget:** each material gets one macro, one meso, one micro scale. Never a fourth.
- **Grain:** film grain is added in the grade (1.2 % at 4K), not in shaders.
- **Bump vs displace:** bump for anything under 10 mm; real displacement only for the welt (14 mm)
  and the panel bulge (140 mm), where parallax is the point.

---

## 9. QUICK TABLE (copy into a spreadsheet)

| # | Material | Hex | Linear RGB | Metallic | Rough | Key extra |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | Oxide steel | `#8C4A2A` | 0.262, 0.068, 0.023 | 0.85 | 0.62 | rust/repair/polish layers |
| 02 | Tallow canvas | `#B8AE9C` | 0.480, 0.423, 0.333 | 0.0 | 0.78 | sheen 0.35 |
| 03 | Steel foil | `#6E7A80` | 0.156, 0.194, 0.216 | 1.0 | 0.28 | anisotropy 0.65 |
| 04 | **Backlit dermis** | `#F2C9A8` | 0.888, 0.584, 0.392 | 0.0 | 0.28 | trans 0.55, SSS 0.35, no emission |
| 04b | Iron-gall ink | `#1B2740` | 0.011, 0.021, 0.052 | 0.0 | 0.55 | 85 % light block |
| 05 | Scar welt | `#D8C6B4` | 0.694, 0.559, 0.436 | 0.0 | 0.18 | SSS 0.50, wet coat |
| 06 | Cast brass | `#9C7B3A` | 0.331, 0.196, 0.043 | 1.0 | 0.35 | cavity patina |
| 07 | Algae glass | `#B7D13F` | 0.470, 0.653, 0.055 | 0.0 | 0.10 | trans 0.90, emit 0.35 |
| 08 | Graft moss | `#7A8068` | 0.190, 0.216, 0.135 | 0.0 | 0.92 | colonies only |
| 09 | Vitreous sea | `#A9BFC6` | 0.396, 0.528, 0.573 | 0.0 | 0.04 | trans 0.97, thin film |
| 10 | Glass-dust | `#E9E2D4` | 0.804, 0.760, 0.681 | 0.0 | 0.95 | top-facing mask |

---

**TEXMEXLITE**
**NEXUS REALITY ENGINE**
*IMAGINATION → CINEMATIC REALITY → PHYSICAL FORM*

# 04 · ENVIRONMENT DESIGN & ARCHITECTURE

**Structure:** 6 canonical sets. Every image, every Blender scene and every shot must be
traceable to one of these six. New sets require a baraza entry (a written reason) — this is
how the production stays coherent.

---

## 1. THE MODULAR SYSTEM (build once, repeat everywhere)

Kifuko is a **repair-built** architecture. It was not designed; it was assembled from salvaged
atmospheric-refinery plate over 173 years. That gives us a repeatable module and a repeatable
*irregularity*.

### 1.1 Dimensional ladder

| Unit | Value | Derivation |
| --- | --- | --- |
| Span | 1.72 m | standard adult arm-span |
| **Rib pitch** | 6 spans = **10.32 m** | structural bay of the original refinery |
| Plate course height | 1.4 m | maximum single-person lift |
| Rivet pitch | **0.40 m** | two rivets per course height + corner |
| Seam panel ("a Twelve") | 12 × 12 spans = **20.64 m** | graft module |
| Sub-cell | **1.72 m** | one span — each panel is a 12 × 12 quilt of sub-cells |
| Gallery radius | 12 spans = **20.64 m** | a Twelve, revolved |
| Bay | 12 × 12 panels = **247.7 m** | the great halls |
| Bay length | 6 rib pitches = 61.9 m ≈ 60 m |  |
| Machine | 12 bays + Main Lung = **~60 km** | the whole |

### 1.2 Material stratigraphy (the "sedimentary" look)

Every large surface is banded horizontally in **three oxide tones** (deep `#3A1D14`, mid
`#8C4A2A`, fresh `#7A3B22`) with occasional cold-grey `#6E7A80` repair patches. Bands are
1–4 plate-courses tall, never vertical, never rhythmic for more than three bands. This reads
as geology, and it is the single cheapest way to make a 250 m wall feel 173 years old.

### 1.3 Structural logic (why it looks this way)

- The envelope is a **pressure vessel**, so everything is curved or chamfered. **No 90° exterior
  corner anywhere at human scale** — every junction is either a rolled curve (min radius 0.35 m)
  or a 45° chamfer gusset.
- Load travels through **ribs** (rolled I-sections, 1.8 m deep) at 10.32 m pitch, and through
  **hoop bands** at 8.24 m vertical pitch.
- Graft panels sit *between* ribs, clamped to hoop-and-rib flanges — so the architecture
  **frames** the skin in a hard grid. This is Law 2 made structural: the grid is why the
  bulge is legible.
- Anywhere a panel is missing you see **the Whale**: a dark inner plenum of struts and louvres
  behind the membrane, the machine's "inside the chest" space. Never show a hole that goes
  straight to daylight — it would break the enclosure fantasy.

---

## 2. SET 01 — THE LUMEN GALLERY (primary corridor set)

**Function:** the connective tissue of the machine; where people walk, queue, read names,
work, and die in traffic. This is the *most shot* set in the film.

| Property | Value |
| --- | --- |
| Form | a 20.64 m diameter circular gallery, running 400 m between bays |
| Floor | riveted steel plate, 1.4 m courses, walked to a black shine in the centre lane |
| Walls | hoop-banded steel, six courses, interrupted every 20.64 m by a **dermal panel** (4 compass positions, staggered) |
| Panels | 19 per 400 m at 20.64 m spacing, convex 140 mm inward, welted, 9-bolt flanges, backlit amber |
| Ceiling | rib vault with 4 mirror-ducts per 60 m, choked with dust; light arrives as 4 cold shafts |
| Occupancy | 40 people visible maximum; the gallery is *never* crowded — crowds are a bay thing |
| Sound | sole clicks, thimble ticks, nare clicks, the choir leaking through a wall, one Whistle |

**Lighting:** amber pools at 6 m intervals from the panels; cold shaft from above at 45°,
hitting the floor at a rivet row; foreground always has a hanging chain or valve stem.

**Narrative use:** the walk; the Reading of the Seam; the first Whistle.

---

## 3. SET 02 — BAY TWELVE / THE MAIN LUNG (the cathedral set)

**Function:** the failing heart of the world. The set that must produce awe.

| Property | Value |
| --- | --- |
| Volume | 247.7 m wide × 61.9 m long × **144.5 m tall** (84 spans, 7 panel courses) |
| Panels | **4,100** — 1,700 on the upper walls, 2,400 on the vault |
| Vault | barrel vault of rib arches at 10.32 m, panels in the webs between them: from below, the ceiling is a **quilt of amber pillows** |
| Floor | a grid of rusted catwalks over an 18 m drop to the **exchange pit**, where the Blood loop turns |
| Vertical access | four **clamp-bridges** (walkable flanges) at 28 m intervals, hanging from rib nodes |
| Smell | copper, boiled rice, wet canvas |
| Sound | a 10-second tidal inhale/exhale of the whole structure — the walls move 40–90 mm |
| Damage | the outer ring (1,400 panels) is freckled, then laced — light shows through as constellations |

**The shot:** from the floor, the ceiling is a warm sky. When the outer ring begins to fail, the
warm sky develops **black stars**. That is the film's central image and its title card.

**Lighting:** no key light at all. The room is *lit by its own ceiling*. The only directionality
comes from mirror-ducts cutting 4 shafts down through 140 m of dust. Everything below is warm
underlight — faces are lit from above by cold, from behind by amber. Never light a face from
the front here.

**Blender note:** this set is a repetition + variation problem, not a modelling problem. Build
one panel assembly, one rib, one bridge; instance; then break 60 of them deliberately.

---

## 4. SET 03 — THE ROUNDHOUSE / THE CANTOR'S WELL (the choir set)

**Function:** where the Counterweight Choir hangs; where the Count is chiselled; the film's
spiritual centre.

| Property | Value |
| --- | --- |
| Form | a 61.9 m diameter cylinder, 96 m deep, open to a mirror-duct oculus at the top |
| Structure | a central valve column (12 m diameter) with 7 radial valve arms at 12 m vertical spacing |
| Choir | 38 suspended bodies per arm level — **266 people in one frame** |
| Suspension | 8 mm steel rope from valve arm to steel yoke; each body weighted with a brass teardrop |
| Walls | the **Count**: 187 chiselled numbers in a spiral, 1.4 m tall digits, descending to the floor |
| Floor | a shallow brine pool 40 mm deep — boots, no shoes, no dry footprints |
| Oculus | 14 m, open to the lid sky; glass-fall drifts in and settles on the pool |
| Sound | a single note held for 10 seconds, then a chord change; the room *is* the instrument |

**Lighting:** the oculus is the coldest, cruellest light in the film (dirty 5200 K, ochre-shifted);
the bodies below are rimmed in amber from a ring of dermal panels at pool level. Two-source
contradiction: *above, the sky that killed us; below, the skin that holds us.*

**Design rule (Baba Mzigo):** the Choir is never shot from directly below in a way that makes
them look ornamental/chandelier-like. Shoot **across**, at eye height of a hanging person,
so the audience must meet them as people.

---

## 5. SET 04 — THE VAT TERRACES (life-support set)

**Function:** where the air is made; the only green; the least human space.

| Property | Value |
| --- | --- |
| Form | 9 stepped terraces, each 20.64 m deep, 4.2 m riser, wrapping a 144.5 m curve |
| Troughs | glass-walled algae troughs 1.72 m wide, 0.9 m deep, running the terrace length |
| Structure | salvaged steel grating over a concrete gut (original refinery concrete — the only concrete in the world) |
| Atmosphere | humid, warm, chartreuse; condensation on every surface; smell of iron and cut grass |
| Operators | 11 people per shift, in rubber aprons over tallow canvas; they are the *only* people who are wet |
| Hazard | the Blood loop's warm returns run beneath the grating — a fall is a scalding |

**Lighting:** vat emission (chartreuse, 0.6 strength) from **below** the grating; every face is
lit from underneath and looks ill. Zero amber except one distant doorway. This set exists to
make the audience miss the amber.

**Narrative use:** the short-cycle graft culture. Tisa's discovery happens here, on her knees,
with her bare hand in the trough.

---

## 6. SET 05 — THE FLANK (exterior set)

**Function:** the machine seen from outside; the only wide-open frame in the film.

| Property | Value |
| --- | --- |
| Ground | salt pan → glass dune; the Vitreous Sea begins 400 m out |
| Machine | the hull rises 96 m out of the rift at a 71° slope, studded with **panel blisters** (each 20.64 m, protruding 140 mm, dim amber at night, ochre by day) |
| Details | ladder-chutes, drag-bridges for outside crews, glass-fall shelters, a 40 m valve chimney venting steam at 10-second intervals |
| Crews | Dry Ministry in waxed outside-coats on 2.4 m glass-soled stilts; they walk in pairs, roped |
| Horizon | the lid meets the sea in an ochre haze band 6 km out; the sun is a smear at 22° |
| Weather | glass-fall drifting at 0.4 m/s; visibility 2 km; no wind above 3 m/s (the lid blocks it) |

**The exterior is where Law 3 pays off:** at 96 m of hull, a human on stilts is 2.4 m — a
0.025 ratio. Scale is *proved*, not asserted.

**Lighting:** flat, sourceless, ochre; the only contrast is the machine's own darkness and its
amber blisters. Exterior light is the enemy of the film's warmth — do not linger.

---

## 7. SET 06 — THE WALL THAT WAS ORRA (shrine set)

**Function:** the holiest object in the world; a 31 m wall of continuously maintained graft.

| Property | Value |
| --- | --- |
| Form | a 31 m tall by 20.64 m wide panel — **1.5 panels tall**, the only non-modular graft in Kifuko |
| Surface | not one membrane but **187 years of overlapping sheets** — 40+ layers at the edges, a stratigraphy of skin |
| Ink | the entire wall is tattooed with **the names of every donor since A14**, in shrinking script, spiralling |
| Colour | the oldest layers are amber-black, near charcoal; the newest are rose; the middle is the colour of tea |
| Frame | no steel. It is held by **bone pins** (human femur sections, 214 of them) driven into a stone footing |
| Wet | always wet — it weeps continuously; a 2 mm brine film; the floor below is a shallow channel |
| Guard | one keeper, always present, whose only job is to feed the vascular coupling |

**Lighting:** a single brass lamp at the footing, 1900 K, guttering. The wall is otherwise lit
only by its own transmission — **the dimmest warm thing in the film**. Camera must be at
f/1.4-equivalent; everything else falls to violet.

**Narrative use:** Tisa reads the margin and finds Orra's suppressed method in the oldest
layers — the short-cycle graft is *written on the body of the founder*, in her own hand.

---

## 8. WAYFINDING & SIGNAGE SYSTEM

| Element | Spec |
| --- | --- |
| Bay numbers | stencilled, 1.4 m tall, condensed 1:3.2, tallow-grey paint worn to oxide |
| Pressure arrows | chevrons stacked three-high, 400 mm, punched into plate |
| Panel IDs | 12-stroke tally + bay glyph, tattooed into the panel margin by the seeding cutter |
| Danger marks | a **single vertical bar over a Hand glyph** — "do not cut here" |
| Floor lanes | two 600 mm painted lines, worn, marking the walk vs. the lift lane |
| Never | pictograms of modern safety, universal symbols, arrows with rounded ends, Latin text |

---

## 9. ENVIRONMENT CONTINUITY ANCHORS

```
KIFUKO INTERIOR: riveted oxide-banded steel in three rust tones with cold-grey repair patches,
hoop bands and ribs on a 10.32 m pitch, every corner rolled or chamfered, no right angles at
human scale. Convex dermal panels 20.64 m square framed by steel flanges, welted edges,
9-bolt clamps, glowing amber from behind, tattooed in blue-black tally script. Rivet rows on a
0.40 m pitch. Suspended glass-dust in every light shaft. Floor plates walked to a black shine.
Brass instruments, leather, rope, canvas. No screens, no neon, no clean surfaces, no daylight
that is not dirty and ochre-shifted.
```

---

**TEXMEXLITE**
**NEXUS REALITY ENGINE**
*IMAGINATION → CINEMATIC REALITY → PHYSICAL FORM*

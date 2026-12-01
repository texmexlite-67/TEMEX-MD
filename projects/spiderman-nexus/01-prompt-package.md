# 01 · PROMPT PACKAGE — WEBSLINGER, NEXUS TREATMENT

**Input:** one supplied production still (masked-off, standing three-quarter, red/blue suit).
**Deliverable:** one cinematic character artwork, NEXUS art direction applied.
**Engine:** TEXMEXLITE NEXUS REALITY ENGINE v1.0.0

---

## 1. PROJECT IDENTITY

| Field | Value |
| --- | --- |
| Title | **WEBSLINGER — NEXUS TREATMENT** |
| Premise | The web-slinger, alone in an abandoned pressure hall, lit by one warm industrial source behind him and one cold shaft above. |
| Intent | A re-render of the supplied still as *designed* concept art, not a redraw of the photograph. |
| Aspect | 2:3 portrait hero art |

**Assumptions stated rather than hidden**

1. **The figure is masked.** The reference shows the face; this artwork is presented as a
   character piece, so the mask carries identity. It also keeps the deliverable about the
   *design* rather than about a performer's likeness.
2. The NEXUS lighting doctrine is applied (one warm motivated source behind, one cold hard
   shaft above, violet shadows, dust) — that is what "using the skill" means here.
3. Costume is the reference costume, not a redesign: red torso with black webbing, black
   spider emblem, black waist belt with centre buckle, dark navy side panels, red gloves with
   black wrist bands, fine sunburst webbing texture.

---

## 2. ART DIRECTION

| Pole | Content |
| --- | --- |
| Warm | one amber source *behind* the subject — sodium industrial lamp in a recess, so the rim does the work |
| Cold | one hard shaft from a high broken window, 5500 K, cutting dust, falling across the shoulder |
| Ground | oxide-red rolled steel plate, riveted, banded, walked to a black shine |
| Atmosphere | suspended glass-dust, thin volumetric shafts, no fog machine cliché |
| Palette | oxide rust · graphite · navy · one saturated red (the suit) · one amber (the light) |
| Grade | long soft toe, no crushed blacks, halation only at the lamp core, grain 1.2 % |

---

## 3. MASTER PROMPT

```
Cinematic character artwork, 2:3 portrait. SPIDER-MAN masked, in the classic red-and-blue
suit: red torso and upper arms with fine raised black webbing, black spider emblem on the
chest, black waist belt with a small centre buckle, dark navy side and shoulder panels with
sunburst texture, red gloves with black wrist bands, large white reflective eye lenses on a
red mask with black web lines. He stands in three-quarter view on a riveted oxide-red steel
gantry inside an abandoned pressure hall, one hand at his side trailing a thin web-line that
recoils into his wrist, head turned back over his shoulder toward the camera.

MATERIAL: suit fabric is a tight engineered weave with micro-texture and a soft sheen, dusty
at the knees and forearms; the black panels are matte; the eye lenses are glossy and catch
both light sources. Everything is worn, never clean.

LIGHT: a single warm amber industrial lamp recessed in the wall BEHIND him at shoulder height,
rimming his silhouette in amber and backlighting the dust; a hard cold 5500 K shaft falls from
a broken high window, cutting across the steel and one shoulder; deepest shadows fall to
violet-grey, never black; no fill from camera.

ENVIRONMENT: vast rusted pressure vessel interior, horizontal bands of repair plate in three
oxide tones, rivet rows on a regular pitch, hanging chains and a valve stem occluding the
foreground left, catwalk railings behind, glass-dust suspended in the shafts, no visible exit.

CAMERA: 50 mm equivalent, camera at chest height, shallow depth of field on the mask and
emblem, foreground occlusion, dust extinction into the deep background.

GRADE: desaturated oxide and graphite, one saturated red, one warm amber, violet shadow,
long soft toe, subtle anamorphic halation at the lamp only, fine film grain.
```

## 4. CONTINUITY ANCHORS

```
masked · white eye lenses · red webbing web-lines · black spider emblem · black waist belt
with centre buckle · navy side panels · red gloves with black wrist bands · one hand trailing
a web-line · warm source behind · cold shaft above · oxide steel · riveted plate · suspended dust
```

## 5. NEGATIVE CONSTRAINTS

```
unmasked face, actor likeness, portrait photograph, CGI plastic suit, chrome, neon, cyberpunk,
holograms, glowing eyes, extra limbs, six arms, fused fingers, melted hands, floating web
strands with no origin, cartoon, anime, toy, miniature, tilt-shift, lens flare overlay,
watermark, signature, logo, text, garbled lettering, cartoonish anatomy, clean fabric,
motion-blur smear, HDR halo, oversaturated teal-and-orange grade, blue rim light
```

## 6. VARIATIONS (one variable at a time)

| ID | Change |
| --- | --- |
| V1 | Crouched on the gantry instead of standing — silhouette test |
| V2 | Exterior: on a wet rooftop under the amber city, same lighting logic |
| V3 | Full-length 2.39:1, figure at 8 % of frame height — scale test |

---

## 7. QUALITY GATES APPLIED

- [ ] Silhouette readable at 40 px
- [ ] One warm source, traceable in frame; one cold source, traceable
- [ ] Anatomy: 5 fingers per hand, no fused digits — reject and re-roll rather than retouch
- [ ] Suit texture survives a 200 % zoom (webbing, sunburst, weave)
- [ ] No face, no likeness, no lettering
- [ ] Shadows violet, never crushed black

---

**TEXMEXLITE**
**NEXUS REALITY ENGINE**
*IMAGINATION → CINEMATIC REALITY → PHYSICAL FORM*

---

## 8. OUTCOME — GENERATED FRAME

**File:** [`spiderman_nexus_hero.jpg`](spiderman_nexus_hero.jpg) · selected by the user from two candidates.

**Production note, stated honestly:** the first attempt passed the supplied still as an *image
reference* and failed on every model. The accepted frame was produced **text-to-image**, working
from the written costume and pose description above. So the still informed the design by
description, not by pixel guidance. For a closer match, re-run with the still as an image prompt
at 0.35–0.5 strength on a model that supports it.

### Gate result — PASS, with deviations logged

| Check | Result |
| --- | --- |
| Masked; no performer likeness | ✅ |
| One warm source, visible in frame | ✅ recessed amber lamp, camera-left of the figure |
| One cold source, visible in frame | ✅ daylight shaft from the broken high window |
| Shadows violet-grey, not crushed | ✅ |
| Suit detail survives 200 % zoom | ✅ webbing, sunburst side panels, micro-weave, dust at the boots |
| Anatomy (visible hand) | ✅ five readable fingers, no fusion |
| Foreground occlusion | ✅ hanging chain, left third |
| Dust in the shafts | ✅ |
| Palette discipline | ✅ oxide + graphite + navy, one red, one amber |
| **Brief: three-quarter, head turned back to camera** | ❌ near-profile, looking away down the hall |
| **Brief: spider emblem visible** | ❌ not in frame at this angle |
| **Brief: web-line from the wrist** | ⚠️ line reads as passing behind the leg; origin ambiguous |

**Verdict:** the strongest of the two candidates and canon-clean, but it is a *mood* frame, not a
*design* frame — the emblem and the face-forward read are both missing, so it cannot serve as the
character reference. It can serve as the environment/lighting reference, which is what the frame
is actually excellent at.

### Recommended next action

Re-run **V1** from §6 — crouched on the gantry, emblem square to camera — and keep this frame as
the lighting plate. Change **one** variable (pose), not the grade.

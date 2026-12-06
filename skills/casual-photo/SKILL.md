# SKILL: casual-photo

**Trigger:** `.mypictoai` (aliases: `.pictoai`, `.casualphoto`, `.casualpic`)

**Goal:** Turn a user's real selfie into a natural, casual photograph — the kind a
friend would take on a phone — without the plastic "AI-generated" look.

---

## When this skill applies

The user sends a photo and asks for a casual version of themselves. They may also
reply to their own photo with the command.

If they send **no photo**, do not guess and do not generate from a text prompt —
that produces a stranger, not them. Ask for a selfie instead.

---

## Workflow

### Step 1 — Acquire the source image

Accept, in priority order:

1. An image attached to the current message
2. An image the command is a **reply** to
3. Their WhatsApp profile picture, if they explicitly ask for it

Reject anything under 200×200 px or over 10 MB, and say why.

### Step 2 — Read the subject

Extract, in plain language:

- **Face and skin tone** — keep it exactly as it is. This is the identity anchor.
- **Hair** — length, texture, colour, how it falls.
- **Build and posture** — do not slim, widen, or straighten without being asked.
- **What they are wearing** — keep the garment and colour unless asked to change.

**Never** change: skin tone, body shape, age, facial structure, or apparent gender.
Changing those is not a style edit, it is a different person.

### Step 3 — Build the prompt

Use this template verbatim, substituting the `{}` slots:

```
Casual phone photograph of {subject description from Step 2}, taken by a friend
on a recent afternoon. {lighting}. {setting}. Shot on a modern smartphone,
slight natural lens softness, shallow depth of field, real skin texture with
visible pores, no beauty filter, no skin smoothing, candid relaxed posture,
{expression}. Natural colour grading, authentic ambient light, unstaged.
```

**Lighting presets** (pick from the user's words, else default):

| User says | Lighting |
|---|---|
| (nothing) | soft overcast daylight, even and flat |
| golden / sunset / evening | warm low golden-hour sun, long soft shadows |
| indoor / room / home | soft window light from the side, warm interior bounce |
| night / city | ambient street light, gentle highlights, some shadow |
| studio / professional | large softbox at 45 degrees, calm even fill |

**Setting presets:**

| User says | Setting |
|---|---|
| (nothing) | a quiet street corner with blurred greenery behind |
| beach / sea | sandy beach at the waterline, soft horizon |
| café / coffee | a café table by the window, cup and notebook nearby |
| city / street | busy pavement, blurred pedestrians in the background |
| home / bedroom | a lived-in room, soft furnishings, warm lamps |

**Negative prompt** (always append):

```
no plastic skin, no airbrushed face, no exaggerated features, no extra fingers,
no warped background text, no watermark, no logo, no oversaturation
```

### Step 4 — Generate

Call the configured image model with the prompt + negative prompt, keeping the
source image as the identity reference where the provider supports it.

### Step 5 — Deliver

Send the result as an **image with a caption**, never as a file attachment.
Caption format:

```
📸 *YOUR CASUAL SHOT*

_Style: {lighting} · {setting}_
Reply with the same command and a word like "beach" or "golden" to reshoot.
```

### Step 6 — Handle refusal

If the provider blocks the request or returns nothing, say so plainly:

> "The image service refused that one — try a different lighting or setting."

Never silently substitute a placeholder image, and never return the original
photo while implying it was generated.

---

## Hard rules

1. **Consent is per-photo.** Never reuse a photo the user sent earlier without
   them attaching or replying to it again.
2. **No face swaps.** Do not put their face on someone else's body.
3. **No minors in altered states.** If the subject appears to be a minor, only
   plain casual edits (lighting, background) are permitted.
4. **No nudity or suggestive edits**, regardless of prompt.
5. **Say what was changed.** The caption states the lighting and setting used.

---

## Provider configuration

The skill is provider-agnostic. Set exactly one of these in `.env`:

```bash
IMAGE_MODEL_API_KEY=          # OpenAI / Stability / Replicate style key
IMAGE_MODEL_ENDPOINT=         # full URL of the generate endpoint
IMAGE_MODEL_NAME=             # optional model id
```

With none set, `.mypictoai` reports that image generation is not configured and
shows the prompt it *would* have sent — so the workflow is still inspectable.

# BAZE // 3D — React + Vite

The single-file room, rebuilt as a real project. Same look, same engine, same
offline "oracle" — but now it actually runs.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # → dist/
npm run preview  # serve the build
```

---

## Why the original didn't work

The single-file version (`uploads/index.html`) rendered **nothing**: a black
screen stuck on "INITIALISING 3D ROOM". Three bugs, any one of them fatal,
because the whole thing lived in a single top-level `<script>` — the first throw
kills everything after it, including `App.init()`.

### 1. `setMoodColors` threw a TypeError — *fatal*

```js
function setMoodColors(m){
  const a=hexToRgb(m.accent), b=hexToRgb(m.bg2), c=hexToRgb(m.bg3);
  //                                    ^^^^^^          ^^^^^^
  //                      MOODS only define `bg: [a,b,c]` — bg1/bg2/bg3 never exist
}
```

`hexToRgb(undefined)` → `TypeError: Cannot read properties of undefined
(reading 'slice')`. This is called from `R.start()` during `init()`.

**Fix:** `src/engine/renderer.ts` reads the real palette (`m.bg[0..2]`), and
`hexToRgb` in `src/lib/utils.ts` now tolerates `undefined`, 3-digit hex and
garbage by returning `[0,0,0]` instead of throwing.

### 2. `apiLabel` used before its `let` declaration — *fatal*

```js
apiLabel = gl.getParameter(...)   // line 485  ← assignment
...
let apiLabel='WebGL 1';           // line 498  ← declaration (temporal dead zone)
```

`ReferenceError: Cannot access 'apiLabel' before initialization` — thrown while
the renderer was being constructed, so the WebGL scene never started.

**Fix:** it's a readonly class field, assigned once in the constructor after the
context exists.

### 3. `vAlpha` / `vY` shader mismatch — *silent*

The line shader declared `varying float vY` but its body used `vAlpha`:

```glsl
varying float vY;  ...  gl_FragColor = vec4(uA, vAlpha);
```

The fragment shader failed to compile, so the floor grid and the wireframe shell
silently drew nothing (`gl.getShaderInfoLog` only went to the console).

**Fix:** the varying is named `vAlpha` in both stages.

---

## What changed structurally

| original | now |
|---|---|
| one 51 KB `<script>` | 45 modules under `src/` |
| mutable global `state` + hand-written `render*()` | typed store + React state, `useRoom()` |
| `innerHTML` string templates | JSX components |
| `onclick=` reassigned on every render | props / handlers |
| CSS in `<style>` | `src/styles.css` (unchanged rules) |
| — | `SceneRenderer.dispose()`, animation-frame pause/resume |

Layout follows the original's own module banners:
`store → moods → audio → oracle → ui → webgl`.

### Behaviour preserved
7 moods · 6-member default crew · check-ins reset daily · seeded LCG oracle
(vibe / plan / talk / 8h energy forecast) · procedural WebAudio pad with
feedback delay + compressor · icosphere core with FBM vertex displacement ·
additive particles · drag-to-orbit, wheel-zoom, click-an-orb picking ·
Ultra/High/Balanced/Battery presets · localStorage persistence ·
keyboard `1–7 / o / d / s / h / f / Esc`.

### Behaviour fixed
- Toasts: the original toggled `.show` on **one** pill; the port renders a
  stack, so `.toast` was reworked into a flex column of pills.
- `vite.config.ts` got `server.allowedHosts` / `preview.allowedHosts` so it can
  be served from a proxied preview host without a host-header rejection.
- `vite.config.ts` is **async** (`defineConfig(async ({mode}) => …)`) — Vite
  accepts that, but the `await import('./.vite-source-tags.js')` never resolves
  unless that file exists; it's wrapped in `try/catch`, so it's inert. Drop a
  `.vite-source-tags.js` beside it to enable source tagging.

---

## Verified

Ran headless Chromium against both builds (WebGL via SwiftShader):

```
ORIGINAL single-file        PORT
canvas 300x150 (never sized)  canvas 1440x900
mood buttons   0              mood buttons   7
crew rows      0              crew rows      6
boot overlay   stuck          boot overlay   gone
PAGE ERRORS: ReferenceError  PAGE ERRORS:   none
             (apiLabel)

interactions: mood switch → --accent #3fe3c4 → #ff7a45 ·
oracle vibe/plan/talk render · battery preset → 180 particles ·
add member → 7 rows · reload persists accent + roster
```

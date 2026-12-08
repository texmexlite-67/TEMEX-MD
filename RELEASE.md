# TEXMEX-MD v2.1.0

Release covering the NEXUS theme engine, the 3D room, and the Nodewave portfolio.

---

## What's new in 2.1.0

### Seven-theme interface
Every accent in the dashboard is now a CSS custom property, so the whole UI
repaints from a single attribute change — no reload, no reflow.

| Theme     | Accent    | Character                |
|-----------|-----------|--------------------------|
| Mint      | `#2effa6` | terminal green (default) |
| Ice       | `#38bdf8` | arctic blue              |
| Violet    | `#a855f7` | deep purple              |
| Sakura    | `#ff6fa5` | soft pink                |
| Ember     | `#ff7a45` | burnt orange             |
| Gold      | `#e8b93a` | brushed brass            |
| Crimson   | `#ff4d5e` | deep red                 |

Access it from the swatch button in the topbar, or press `T` to cycle.
The choice persists in `localStorage` under `mc.theme` and is applied by an
inline guard in `<head>` **before first paint**, so there is no colour flash.

The canvas sparklines and the memory bar read `--acc` at draw time and repaint
on theme change.

### 3D room (`/room/`)
The BAZE room is embedded as a dashboard view. It is lazy-loaded — the iframe
carries no `src` until you first open the tab. Ships with reload and
fullscreen controls.

### Nodewave portfolio (`/nodewave/`)
A React + Tailwind community portfolio: roster, bot fleet, command catalog
and a sandbox console that resolves against the real catalog.

It carries its own independent theme tuner (6 accents, light/dark, radius,
density, glow, motion) persisted under `nodewave.theme`. Both theme systems
are isolated from each other — Nodewave is served in its own document so its
`--bg` / `--line` / `--ink` tokens cannot leak into the dashboard.

Shortcuts: `⌘K` command palette · `T` theme tuner · `Esc` close.

---

## Layout

```
TEXMEX-MD-v2.1.0/
├── index.js                  entry point
├── package.json
├── lib/server.js             express server + dashboard API
├── plugins/                  17 command modules
├── data/texmex-db.json       clean schema shell (no live state)
├── public/
│   ├── index.html            NEXUS dashboard (copy of mission.html)
│   ├── mission.html          dashboard source of truth
│   ├── classic.html          previous cream-on-ink dashboard
│   ├── room/                 compiled 3D room
│   ├── nodewave/             compiled Nodewave portfolio
│   └── fonts/                15 self-hosted woff2 files
└── apps/                     rebuildable source
    ├── baze-3d/              Vite + React source for public/room
    └── nodewave/             Vite + React source for public/nodewave
```

---

## Install

```bash
npm install
cp .env.example .env        # then edit
npm start
```

The dashboard is served on the port in `.env` (default `20241`).

### Rebuilding the embedded apps

Both are built with `base: './'` so their asset paths stay relative —
this matters, because absolute `/assets/` paths would collide with the
dashboard root.

```bash
cd apps/baze-3d && npm install && npm run build
# then copy dist/* into ../../public/room/
```

```bash
cd apps/nodewave && npm install && npm run build
# then copy dist/* into ../../public/nodewave/
```

Note: `npm run build` emits `src="/assets/…"` (absolute) even with
`base: './'` because the reference lives in `index.html`. Rewrite to
`./assets/…` after building, or the deployed copy will 404.

---

## Before deploying to Vercel

`vercel.json` rewrites only `/`, `/dashboard` and `/health`. The embedded
apps will 404 on Vercel as shipped, because `cleanUrls: true` and
`trailingSlash: false` strip the trailing slash that directory indexing
relies on.

Add these rewrites:

```json
{ "source": "/room",                "destination": "/public/room/index.html" },
{ "source": "/nodewave",            "destination": "/public/nodewave/index.html" },
{ "source": "/room/assets/(.*)",    "destination": "/public/room/assets/$1" },
{ "source": "/nodewave/assets/(.*)","destination": "/public/nodewave/assets/$1" },
{ "source": "/nodewave/fonts/(.*)", "destination": "/public/nodewave/fonts/$1" }
```

---

## Not included

- `.env` — excluded, contains your local secrets. Use `.env.example`.
- `node_modules/` — run `npm install`.
- Live runtime state — `data/texmex-db.json` ships as a schema shell with
  empty contacts, groups and sudo lists. Your deployment's contacts are not
  in this archive.
- Session credentials — never packaged.

---

## Roster data note

The names, commit counts and uptimes in the Nodewave roster are placeholder
values in `apps/nodewave/src/data.ts`. Replace them with real figures before
publishing.

---

Bot: 189 commands / 418 aliases / 17 modules.

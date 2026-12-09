# TEXMEX-MD v2.2.0

Released 2026-11-20 · 192 commands / 428 aliases / 19 plugin modules

## What's new since v2.1.0

### Greetings without a prefix
Bare `hi` or `hello` now replies `poa` and sends a **one-tap action sheet**
(`.menu`, `.alive`, `.ping`, `.sticker`, `.ai`, `.help`). Tapping a row runs
the real prefixed command — the user never types a prefix.

- 10-minute per-chat cooldown so it stays quiet.
- Groups only answer when the bot is mentioned or quoted.
- Owner toggle: `.greet on | off | status`.

Files: `lib/greetings_quick.js`, `plugins/greet.js`, hook in `lib/handler.js`.

### Anti-View-Once
View-once media is captured to the **owner's own DM** before it expires.

Binding semantics — no notification in the chat, no visible change for the
sender. Global owner toggle plus a per-group `inherit | on | off` override.
Groups excluded from the freeze path (frozen DMs get a single grey tick).

File: `plugins/antiviewonce.js`.

### Nodewave — server-backed invite
The *Open invite* section carries a WhatsApp **channel** link stored on the
server, so every visitor sees the same one rather than a per-browser value.

```
GET  /api/invite   → { ok, url }
POST /api/invite   → normalise and save
```

Accepts a channel (`whatsapp.com/channel/…`), a group invite
(`chat.whatsapp.com/…`), or a bare code. All normalise to one canonical form.
Saves are optimistic and roll back if the server rejects them.

### Nodewave Channels + reactions
A **Channels** section lists broadcast channels, each with a five-emoji
reaction bar (`👍 🔥 ❤️ 😂 😮`) backed by a server-side tally.

```
GET    /api/channels           → { channels, reactions, canCreate }
POST   /api/channels           → add     (auth-gated)
DELETE /api/channels/:id       → remove  (auth-gated)
POST   /api/channels/:id/react → react   (emoji allowlisted)
```

## ⚠️ Set DASHBOARD_KEY

Channel creation and deletion are gated by `checkDashboardAuth`. **When
`DASHBOARD_KEY` is unset, that check is a no-op** — `if (!config.dashboardKey)
return next()` — so those write routes are effectively open to anyone who can
reach the port. Set it in `.env` before exposing the dashboard:

```
DASHBOARD_KEY=some-long-random-string
```

Reads stay public, which is intended: the page renders the invite link and
channel list for every visitor.

## Upgrade notes

- `data/texmex-db.json` is **not** included in this archive. The app creates it
  on first run (`lib/store.js`). This also stops real contact and group data
  from being published with the source.
- `session/` is excluded for the same reason — pair with `.pair` after installing.
- Nodewave is prebuilt in `public/nodewave/`; rebuild with
  `cd nodewave-app && npm install && npm run build`, then copy `dist/` over
  `public/nodewave/` and rebase absolute `/assets/` paths to `./assets/`.

## Verified

- Greeting harness: 29/29 assertions.
- Invite API: channel, group, `www.`/trailing-slash, bare code normalise;
  junk host → 400.
- Channels API: create → 200, duplicate → 409, non-channel URL → 400,
  bad emoji → 400, delete → 200.
- Fresh browser profile with empty `localStorage` still shows the invite link —
  confirming it is server-side, not per-browser.

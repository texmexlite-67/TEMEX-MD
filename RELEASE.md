# TEXMEX-MD v2.3.0

Released 2026-11-20 · 197 commands / 443 aliases / 20 plugin modules

## What's new since v2.2.0

### `.chreact` — channel auto-react

Reacts to every new post on any WhatsApp channel the bot follows.

```
.chreact on | off | status
.arc grow            # preset: 🔥 💚 ⚡
.arc fire | love | hype | clean
.arc 🔥              # custom single emoji
.arc 🔥 💚 ⚡        # custom pool
.arc count 1..3      # reactions per post
```

Channel posts are identified by their `@newsletter` JID, handled in
`handleMessagesUpsert` before command parsing. Messages with `fromMe` are
skipped so the bot never reacts to its own posts. Stats (posts seen, reacted)
are tracked in `settings.channelStats`.

Files: `plugins/chreact.js`, hook in `lib/handler.js`.

### `.delete` — group message removal

```
.delete     (.del .rm .purge)   reply to the message
.botadmin   (.delstatus)        can the bot delete here?
```

Open to **every member** by request, not just admins. The bot performs the
revoke, so its own admin status decides what WhatsApp will honour — `.botadmin`
reports that before anyone needs it. No `.delete N` for bulk removal: the bot
keeps no message cache.

Files: `plugins/group.js`.

### Multi-provider AI chain

Twelve providers, tried in order, first success wins:

| # | Provider | Env var |
|---|---|---|
| 1 | DeepSeek | `DEEPSEEK_API_KEY` |
| 2 | Groq | `GROQ_API_KEY` |
| 3 | Gemini | `GEMINI_API_KEY` |
| 4 | Cerebras | `CEREBRAS_API_KEY` |
| 5 | Mistral | `MISTRAL_API_KEY` |
| 6 | OpenRouter | `OPENROUTER_API_KEY` |
| 7 | Together | `TOGETHER_API_KEY` |
| 8 | Hugging Face | `HF_TOKEN` |
| 9 | GitHub Models | `GITHUB_TOKEN` |
| 10 | OpenAI | `OPENAI_API_KEY` |
| 11 | Ollama | `OLLAMA_URL` |
| 12 | **Pollinations** | *none* |

`.aimodels` shows the live chain. `askTexmexAi()` keeps its string contract and
returns a `⚠️` notice on total failure; `askTexmexAiDetailed()` exposes
`{ text, provider, tried, errors }`.

**Pollinations free tier allows 1 reply / 45 s per IP.** It is keyless and
always available but not suitable for a busy group — add `GROQ_API_KEY`
(free, no card) to make `.ai` usable.

Files: `lib/ai.js`.

### 90% bandwidth reduction

Render's free tier is 100 GB/month. An always-open dashboard tab cost
~11.4 GB/month on polling alone; it is now ~1.1 GB.

| Change | Effect |
|---|---|
| Timers paused while `document.hidden` | background tabs cost nothing |
| Relaxed cadence after 90 s idle | status 5s→30s, telemetry 3s→20s |
| ETag/304 on every `GET /api/*` | unchanged payloads ≈ 200 B |
| `?lean=1` on `/api/status` | 15 363 B → 1 729 B (−89%) |

Measured: 0 requests during 9 s hidden, resume on return, UI unchanged.

Files: `public/index.html`, `lib/server.js`.

### Responsive dashboard

Fluid from 320px to ultrawide.

Two real bugs fixed:

1. **The sidebar could not be opened on a phone.** The CSS supported
   `.side.open` but nothing ever added the class. Added a hamburger button,
   scrim, tap-outside/Escape close, and a resize guard.
2. **`all:unset` resets `box-sizing` to `content-box`.** `.nav button`
   overflowed its drawer by 38px; `.pf-go` ran past the screen edge. Five
   instances found and fixed, plus a global catch-all.

Breakpoints at 1180 / 1024 / 820 / 640 / 480, landscape rule, and 16px inputs
under 480px so iOS does not zoom on focus.

### Branded pairing code

`CUSTOM_PAIRING_CODE=TEXMEXMD` was already configured but inert —
`USE_CUSTOM_PAIRING_CODE` defaulted to `false`, the client never sent
`useCustom`, and the server ignored it. All three fixed; `TEXMEXMD` is now the
default for every pairing request.

On phones the QR is hidden (you cannot scan a QR with the phone you are
pairing) and the 8-digit code is shown large.

```
POST /api/pair {"phone":"254700000001","useCustom":true}
→ {"ok":true,"slotId":"srv-2","code":"TEXM-EXMD"}
```

**Limitation:** Baileys can only supply a custom code for a number that has
never linked this bot. WhatsApp issues a random code otherwise — server-side,
not fixable here. The code is also the same for every user, so it is guessable;
acceptable for a personal bot, not for public pairing.

## Breaking changes

- `lib/ai.js` no longer falls back to OpenAI/Groq/Gemini implicitly — they are
  positions in the chain, and a provider is only used if its key is set.
- `.ai` errors now come back as `⚠️ …` text rather than an empty string.

## Deployment

See `deploy/DEPLOY.md`. The bot needs a real Node host with a persistent
filesystem (Koyeb or Railway); the static webapp can go to Wasmer Edge.
The repo root **cannot** deploy to Wasmer — `npm start` requires an npm binary
that WASIX does not provide.

## Verified

- 197 commands / 443 aliases / 20 modules load cleanly
- `.chreact` / `.arc` — 8/8 assertions
- channel-reaction hook — targets `@newsletter`, references the post id
- `.delete` — 4/4 mock-socket assertions
- pairing — real code `TEXM-EXMD` issued by WhatsApp
- egress — 0 requests while hidden, resumed on return, 90% cut
- responsive — 7 widths, zero horizontal overflow

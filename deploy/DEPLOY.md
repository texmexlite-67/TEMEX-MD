# Deploying TEXMEX-MD — split deployment

The project is two different workloads and they need two different hosts.

| Part | What it is | Where it goes | Why |
|---|---|---|---|
| **Bot** | Long-running WhatsApp daemon | Koyeb (or Railway / Fly / VPS) | Needs a persistent filesystem and a live WebSocket |
| **Webapp** | Nodewave + classic shell | Wasmer Edge (static) | Pure static files, no server code |

Deploying the **repo root** to Wasmer Edge fails with
`Binary npm not runable in Wasmer yet`. Wasmer's Anybuild detects
`package.json`, selects the Node provider, and then must run `npm start` inside
WASIX — where there is no `npm` binary. Nothing you add to `dependencies` fixes
that; the fix is to stop sending a Node project to a WASIX runtime.

---

## Part 1 — Bot on Koyeb

`koyeb.yaml` is already configured. Two things must be set in the dashboard,
because they are secrets and this file is committed.

### 1. Create the persistent volumes

Without these, **every redeploy wipes `session/` and `data/`** — you re-pair
each time and lose settings, channels and reaction counts. This is exactly the
failure that already took down the local session once.

```
Volume texmex-session  →  mount /app/session
Volume texmex-data     →  mount /app/data
```

`koyeb.yaml` declares both. Confirm they appear under the service's
**Volumes** tab after the first deploy.

### 2. Set the secrets

Koyeb dashboard → your service → **Environment variables**:

| Variable | Required | Purpose |
|---|---|---|
| `SESSION_ID` | **strongly recommended** | Portable session string. If the disk is ever wiped, the bot re-pairs itself from this instead of dying. Generate it from the dashboard's *Session backup* panel after pairing. |
| `DEEPSEEK_API_KEY` | for `.ai` | From `platform.deepseek.com` → API Keys |
| `DASHBOARD_KEY` | recommended | Locks `POST /api/invite` and the channel write routes. While unset, `checkDashboardAuth` is a no-op and anyone can change your invite link. |
| `OWNER_NUMBER` | recommended | Your number, country code, no `+` — e.g. `254712345678` |

Never commit these. `.dockerignore` already excludes `.env`, `session/` and
`data/` from the image build.

### 3. Deploy

```bash
# Koyeb CLI, from the repo root
koyeb deploy
```

Or connect the GitHub repo in the Koyeb UI and point it at `koyeb.yaml`.

### 4. Verify

```bash
curl https://<your-app>.koyeb.app/health
```

Then open `https://<your-app>.koyeb.app/` and pair, or send `.pair` from your
phone once `OWNER_NUMBER` is set.

### Railway instead?

`railway.json` is already correct — `startCommand` is `node index.js` and the
healthcheck is `/health`. Railway volumes: add a volume mounted at `/app/data`
and another at `/app/session` in the service settings, then set the same four
environment variables.

---

## Part 2 — Webapp on Wasmer Edge

### 1. Build the static payload

```bash
bash scripts/build-wasmer-webapp.sh
```

This rebuilds Nodewave, copies `public/nodewave` + `public/classic.html` into
`deploy/wasmer-webapp/`, and **deletes any `package.json`** from that folder.
With no `package.json`, Wasmer cannot select the Node provider — the `npm`
error becomes impossible rather than worked around.

Expected output:

```
✓ Payload ready: deploy/wasmer-webapp
  files: 68
  size : 2.1M
  package.json present: 0 (must be 0)
```

### 2. Put your Wasmer username in the configs

`deploy/wasmer-webapp/wasmer.toml`:

```toml
[package]
name = "YOUR-USERNAME/texmex-webapp"
```

`deploy/wasmer-webapp/app.yaml`:

```yaml
owner: YOUR-USERNAME
```

Both currently say `REPLACE-WITH-YOUR-WASMER-USER`.

### 3. Deploy

```bash
cd deploy/wasmer-webapp
wasmer login          # once
wasmer deploy
```

Wasmer prints a URL like `https://texmex-webapp-<you>.wasmer.app`.

### 4. Order matters

Deploy the **bot first**, then the webapp. Nodewave calls `/api/invite` and
`/api/channels`. On Wasmer Edge those endpoints do not exist — the static
bundle will fall back to its cached invite link and the channel list will be
empty. That is graceful, not broken, but the full experience needs both.

If you want one URL for everything, put the bot behind a custom domain and
serve the webapp from the same origin via a reverse proxy — otherwise you have
two hosts and only the bot instance has the live data.

---

## What will not work on Wasmer Edge, ever

| Requirement | Wasmer Edge |
|---|---|
| Long-lived WebSocket to WhatsApp | request-scoped WASIX instances |
| `session/` + `data/` surviving restarts | ephemeral filesystem |
| ffmpeg for stickers / audio / video | no native binaries |
| `node-webpmux`, `msedge-tts` | WASIX gaps |
| `npm start` as a deploy script | `npm` is a native binary; not provided |

There is no configuration that changes this. It is a runtime mismatch, not a
missing dependency.

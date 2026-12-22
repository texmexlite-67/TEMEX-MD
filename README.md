<div align="center">

<!-- ══════════════════════════════════════════════════════════════════════ -->
<!--                    ANIMATED SCI-FI CAP BANNER                         -->
<!-- ══════════════════════════════════════════════════════════════════════ -->

<img src="https://readme-typing-svg.demolab.com?font=Orbitron&weight=900&size=42&duration=2600&pause=800&color=E9DFC9&center=true&vCenter=true&multiline=true&width=900&height=140&lines=%E2%9A%A1+TEXMEX-MD+%2F%2F+CYBER-MD+NEXUS+%E2%9A%A1;MULTI-DEVICE+WHATSAPP+ENGINE" alt="TEXMEX-MD" />

<a href="https://github.com/texmexlite-67/TEMEX-MD">
  <img src="https://img.shields.io/badge/VERSION-2.4.0-E9DFC9?style=for-the-badge&labelColor=0C0C0B" alt="version" />
</a>
<img src="https://img.shields.io/badge/COMMANDS-200-E9DFC9?style=for-the-badge&labelColor=0C0C0B" alt="commands" />
<img src="https://img.shields.io/badge/ALIASES-448-E9DFC9?style=for-the-badge&labelColor=0C0C0B" alt="aliases" />
<img src="https://img.shields.io/badge/NODE-%E2%89%A520-E9DFC9?style=for-the-badge&labelColor=0C0C0B" alt="node" />

<br><br>

```
╔══════════════════════════════════════════════════════════════════════════╗
║                                                                          ║
║     ████████╗███████╗██╗  ██╗███╗   ███╗███████╗██╗  ██╗                ║
║     ╚══██╔══╝██╔════╝╚██╗██╔╝████╗ ████║██╔════╝╚██╗██╔╝                ║
║        ██║   █████╗   ╚███╔╝ ██╔████╔██║█████╗   ╚███╔╝                 ║
║        ██║   ██╔══╝   ██╔██╗ ██║╚██╔╝██║██╔══╝   ██╔██╗                 ║
║        ██║   ███████╗██╔╝ ██╗██║ ╚═╝ ██║███████╗██╔╝ ██╗                ║
║        ╚═╝   ╚══════╝╚═╝  ╚═╝╚═╝     ╚═╝╚══════╝╚═╝  ╚═╝                ║
║                                                                          ║
║               ⟁  C Y B E R - M D   N E X U S  ⟁                         ║
║                                                                          ║
╚══════════════════════════════════════════════════════════════════════════╝
```

### **`OWNER`** ⟶ `TEXMEX-MD` &nbsp;·&nbsp; **`REPO`** ⟶ [`github.com/texmexlite-67/TEMEX-MD`](https://github.com/texmexlite-67/TEMEX-MD)

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=500&size=16&duration=3000&pause=1000&color=9B968C&center=true&vCenter=true&width=760&lines=Self-hosted.+No+cloud+vendor+lock-in.;Settings+explorer+%C2%B7+6+themes+%C2%B7+speedtest+%C2%B7+music+%C2%B7+video+status;Single-grey-tick+DM+freeze+shield+%C2%B7+177+commands" alt="tagline" />

<br>

<a href="#-quick-start"><img src="https://img.shields.io/badge/GET_STARTED-E9DFC9?style=for-the-badge&labelColor=0C0C0B" /></a>
<a href="#-command-getting-around"><img src="https://img.shields.io/badge/EXPLORE_COMMANDS-E9DFC9?style=for-the-badge&labelColor=0C0C0B" /></a>
<a href="#-new-in-v200"><img src="https://img.shields.io/badge/WHAT'S_NEW-E9DFC9?style=for-the-badge&labelColor=0C0C0B" /></a>

</div>

---

> ⚡ **TEXMEX-MD** — a self-hosted, environment-adaptive Multi-Device WhatsApp engine.
> **188 commands** across **17 plugin modules**, a Nothi-style web control room, and a
> single-grey-tick DM freeze shield. Deploy anywhere you control the box.


## ✨ Key Capabilities

1. **4-Way Authentication & Portable Sessions**
   - **Web Pairing Dashboard (`/`):** Generate an 8-character WhatsApp Phone Pairing Code (including branded `TEXM-EXMD` code!), scan live auto-refreshing QR codes, toggle bot settings, view live logs, and export/import `TEXMEX-MD~...` sessions directly in your browser.
   - **Portable `SESSION_ID` (`TEXMEX-MD~...`):** Compressed gzip+base64 credential string so stateless hosts (Heroku, Koyeb, Railway) restore your session instantly on every restart.
   - **Headless ENV Pairing (`PAIRING_NUMBER`):** Set `PAIRING_NUMBER=2547XXXXXXXX` in env vars to print your 8-digit pairing code directly in server logs.
   - **Terminal QR:** Compact UTF-8 QR code rendered in console logs.
2. **Adaptive Runtime Engine (`lib/env.js`)**
   - Automatically resolves `PORT` → `SERVER_PORT` → `7860` (HuggingFace) → `3000`.
   - Automatically falls back to writable temp storage on read-only container root filesystems.
   - Hybrid Sticker Engine: uses fast prebuilt **Sharp** binaries first and seamlessly falls back to **FFmpeg**, stamping `Pack: TEXMEX-MD | Author: TEXMEX-MD` EXIF metadata via pure-JS `node-webpmux`.
   - Full Baileys v7 **LID (`@lid`) + Phone Number (`@s.whatsapp.net`)** compatibility in groups and DMs.
3. **188 Built-In Commands (415 Aliases) Across 17 Modular Plugins**
   - **Core, Bio & Public Tunnel (`plugins/core.js`):** `.menu` (Sci-Fi Nexus + Anime AI DP), `.alive`, `.botdp`, `.ping`, `.runtime`, `.owner`, `.repo`, `.sysinfo`, `.web`, `.ports`, `.tunnel` / `.publicurl` / `.shareweb` (Official Cloudflare All-Devices HTTPS URL)
   - **AI Neural Voice & Audio Status Studio (`plugins/voice.js`):** `.tts` / `.say` / `.speak`, `.bibleaudio`, `.prayeraudio`, `.motivateaudio`, `.quoteaudio`, `.psychaudio`, `.voiceai`, `.pushvoice` (Voice Note directly to WhatsApp Status), `.setvoice` (Andrew, Aria, Kenyan Chilemba/Asilia, British Ryan, Swahili Rafiki), `.autovoice <on|off>`
   - **Downloader Hub (`plugins/downloader.js`):** `.ytmp4` / `.youtube` (YouTube Video Downloader), `.ytmp3` / `.play` (YouTube Audio), `.instagram` / `.ig`, `.facebook` / `.fb`, `.tiktok` / `.tt` (No-Watermark HD), `.mediafire` / `.mf`, `.img` (High-Res Image Downloader), `.video` / `.videod` (Universal Video Downloader)
   - **Movies & Streaming (`plugins/movies.js` + `lib/movies.js`):** `.movie` / `.films` / `.watch` / `.cinema` — `.movie Inception` (plot, cast, poster from Wikipedia + Wikidata), `.movie where Inception US` (legal streaming offers via JustWatch), `.movie find dracula` + `.movie options 2` + `.movie pick 1` (free public-domain films from the Internet Archive, 15 variants per title)
   - **Data, Airtime & WiFi (`plugins/bundles.js` + `lib/bundles.js`):** `.bundles`, `.buy`, `.airtime`, `.wifi`, `.myorders`, `.networks` — 40 bundles across 4 carriers, E.164-guessed carrier, USSD handoff
   - **Group Controller (`plugins/group.js`):** `.gclink`, `.tag`, `.tagall`, `.hidetag`, `.adminstag`, `.chatmute` (`.chat mute`), `.chatunmute` (`.chat unmute`), `.pin`, `.unpin`, `.kick` (`.kickmember`), `.add` (`.addmember`), `.invitemember`, `.gstatusmention` (Group Status Mention), `.gprofile`, `.gabout`, `.antilink`, `.antilinkwarn`, `.antispam`, `.antistatusmention`, `.antibadword`, `.addword`, `.delword`, `.welcome`, `.goodbye`, `.setwelcome`, `.setgoodbye`, `.warn`, `.resetwarn`, `.warnings`, `.revoke`, `.ginfo`, `.setgname`, `.gsettings`, `.approveall`, `.poll`
   - **Mind, Spirit, Bible & 10 Specialized Prayers (`plugins/mind_spirit.js`):** `.motivate`, `.quote`, `.psychology`, `.affirm`, `.advice`, `.bible` (live Scripture lookup), `.spiritual`, `.prayer`, `.morningprayer`, `.nightprayer`, `.fastingprayer`, `.warfareprayer`, `.healingprayer`, `.breakthroughprayer`, `.protectionprayer`, `.examprayer`, `.familyprayer`, `.thanksgivingprayer`, `.prayerlist`
   - **Push to Status Hub (`plugins/status.js`):** `.pushstatus` (`.tostatus`, `.poststatus`, `.upstatus`, `.push to status` — push any replied image/video/audio/text or generated category to WhatsApp Status), `.pushbible`, `.pushprayer`, `.pushmotivate`, `.pushpsych`, `.pushquote`, `.autostatuspush <on|off> [mins] [category]`, `.statusaudience`
   - **Stickers, ViewOnce & Status (`plugins/media.js`):** `.sticker` (`.s`), `.take`, `.toimg`, `.vv` (Unlock View-Once), `.vvdm` (Silent View-Once to DM), `.save` (Status Saver), `.getpp`
   - **Cyber Utilities (`plugins/tools.js`):** `.tr` (Translate), `.weather`, `.define`, `.wiki`, `.calc`, `.qr`, `.short`, `.github`, `.currency`, `.base64`, `.time`, `.quoted`
   - **AI, Anime & Fun (`plugins/ai_fun.js`):** `.ai` / `.gpt` / `.texmex` (with rolling conversation memory), `.aiclear`, `.chatbot <off|dm|group|all>`, `.summarize`, `.explain`, `.code`, `.imagine` / `.aiimg`, `.animeai` / `.animedp`, `.waifu`, `.neko`, `.fancy`, `.joke`, `.fact`, `.truth`, `.dare`, `.8ball`, `.flip`, `.roll`
   - **Owner Matrix, Force-Extended Bold Bio & CD (`plugins/owner.js`):** `.setbio`, `.syncbio`, `.resetbio`, `.autobiolink`, `.cd` (Command Cooldown & Deploy Guide), `.anticall <on|off|reject|block>`, `.setbotdp`, `.fullpp`, `.delbotpp`, `.menuimage`, `.mode <public|private>`, `.setprefix`, `.multiprefix`, `.autostatus`, `.autoreactstatus`, `.antidelete <off|chat|dm>`, `.autoread`, `.autotyping`, `.autorecording`, `.addsudo`, `.delsudo`, `.listsudo`, `.block`, `.unblock`, `.join`, `.leave`, `.getsession`, `.reload`, `.restart`
4. **Automated GitHub Actions CI/CD (`.github/workflows/ci-cd.yml`)**
   - Automatically runs `npm run doctor` & `npm test`, builds and pushes multi-platform container images (`ghcr.io/texmexlite-67/temex-md:latest`), and triggers optional cloud deploy webhooks (`DEPLOY_WEBHOOK_URL`) on every push to `main`.

---

## ✨ New in v2.4.0

<table>
<tr>
<td width="50%" valign="top">

### 🔓 Non-prefix style (DMs only)

In a private chat the dot is optional — type `menu`, `ytmp3`,
`pair` and they run as written. Groups and Status always keep
the prefix, and greetings are left to `autoGreet`, so "hi"
still opens its shortcut sheet.

```
menu         # same as .menu, in a DM only
ytmp3 lofi   # arguments work the same way
```

</td>
<td width="50%" valign="top">

### 📋 `.menu` — boxed list + section sheet

The whole menu prints as one monospace block — every command on
its own line as `| □ \`.cmd\`` with its emoji, closed by a rule,
the signature and the live count. Underneath sits a tappable
sheet: **🌐 Website · 💻 GitHub · 👑 Owner · 🔗 Pair · 🧩 Plugins ·
📋 All Menu**. Nothing to type.

Every other command answers and nothing else follows it. The
*Next* selection sheet that used to push a `pick 1` prompt after
every single command has been deleted outright — the rows pointed
at `.pick`, a command that no longer existed, so the sheet was
both pure noise and impossible to act on. `.menu` keeps its own
native picker; that is the only sheet the bot sends.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🔑 `.pair` — pairing code in chat

```
.pair                     # bot link on PM2 port 20241
.pair 254712345678        # 8-digit code, free slot auto-picked
```

Members get their own code without touching the dashboard.

</td>
<td width="50%" valign="top">

### 🚦 Terms-of-service gates (all **OFF** by default)

```
.settings allowDpChange on
.settings allowSessionExport on
.settings promptAccess on
.approve 254712345678      # owner adds a member
.pending                   # who is waiting
```

Checked against `OWNER_NUMBER`, so a client who pairs the bot to
their own WhatsApp is never treated as the real owner.

</td>
</tr>
</table>

`.music` is gone — `.ytmp3` owns audio now, and `.song` / `.play`
no longer collide with it.

---

## ✨ New in v2.3.0

<table>
<tr>
<td width="50%" valign="top">

### 📡 Channel auto-react

`.chreact on` makes the bot react to every new post on any
channel it follows — engagement for a growing channel.

```
.chreact on | off | status
.arc grow          # 🔥 💚 ⚡
.arc 🔥 🙏         # custom pool
.arc count 2       # reactions per post
```

Owner-only. Posts are detected by their `@newsletter` JID and
skipped when `fromMe`, so the bot never reacts to itself.

</td>
<td width="50%" valign="top">

### 🗑️ `.delete` in groups

Reply to any message and send `.delete` — removed for
everyone. Open to **all members**, not just admins.

```
.delete  (.del .rm .purge)
.botadmin  # is the bot allowed to delete here?
```

WhatsApp still requires bot-admin rights to revoke someone
else's message; the failure is reported plainly instead of
being gated.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🧠 Multi-provider AI chain

Twelve providers in priority order — DeepSeek, Groq, Gemini,
Cerebras, Mistral, OpenRouter, Together, HuggingFace,
GitHub Models, OpenAI, Ollama, and keyless Pollinations.

```
.aimodels   # the live chain
.ai <ask>
```

Add any key to move that provider up. Failures are reported,
never silently swapped.

</td>
<td width="50%" valign="top">

### 📉 90% less bandwidth

Render's free tier is 100 GB/month. An always-open dashboard
burned ~11 GB/month on polling alone. Now ~1 GB.

- Polling pauses entirely while the tab is hidden
- Relaxed cadence after 90s idle
- ETag/304 on every `GET /api/*`
- `?lean=1` cuts `/api/status` from 15.4 KB to 1.7 KB

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 📱 Responsive dashboard

Fluid from 320px to ultrawide, with a real mobile drawer.

The sidebar previously could not be opened on a phone at all —
nothing added the `.open` class. Fixed, plus five instances of
`all:unset` resetting `box-sizing` to `content-box`, which made
nav items and buttons overflow their containers.

</td>
<td width="50%" valign="top">

### 🔢 Branded pairing code

`TEXMEXMD` is requested for every pairing attempt. On phones
the QR is hidden — you cannot scan a QR with the phone you are
pairing — and the 8-digit code is shown large instead.

```
POST /api/pair { phone, useCustom: true }
→ { "code": "TEXM-EXMD" }
```

Custom codes only apply to numbers that have never linked this
bot; WhatsApp issues random codes otherwise.

</td>
</tr>
</table>

---

## ✨ New in v2.2.0

<table>
<tr>
<td width="50%" valign="top">

### 👋 Greetings without a prefix

Say `hi` or `hello` and the bot answers `poa` — no prefix needed.

```
hi                      # → poa + one-tap menu
hello                   # same
```

The reply is a **single-tap sheet** of six actions
(`.menu`, `.alive`, `.ping`, `.sticker`, `.ai`, `.help`);
tapping one runs the real command. A 10-minute per-chat
cooldown keeps it from becoming noise, and groups only
answer when the bot is mentioned or quoted.

```bash
.greet on|off|status    # owner-only toggle
```

</td>
<td width="50%" valign="top">

### 👁️ Anti-View-Once

View-once media is captured and sent to **your own DM**
before it can vanish.

- No notification in the chat, no visible change
  for the sender — binding semantics.
- Global toggle for the owner.
- Per-group `inherit | on | off` override for group admins.

```bash
.antiviewonce           # available in the explorer
```

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🌊 Nodewave — server-backed invite

The *Open invite* section now carries a **WhatsApp channel**
link, stored on the server so every visitor sees the same one:

```
GET  /api/invite    → { ok, url }
POST /api/invite    → normalise + save
```

Accepts a channel (`whatsapp.com/channel/…`), a group
invite (`chat.whatsapp.com/…`), or a bare code — all
normalised to one canonical form. Saves are optimistic
with rollback if the server rejects them.

</td>
<td width="50%" valign="top">

### 🎛️ Nodewave Channels + reactions

A **Channels** section lists every broadcast channel,
each with a five-emoji reaction bar.

```
GET    /api/channels           → { channels, reactions, canCreate }
POST   /api/channels           → add (auth-gated)
DELETE /api/channels/:id       → remove (auth-gated)
POST   /api/channels/:id/react → react (allowlisted)
```

> **Note:** creation is gated by `DASHBOARD_KEY`.
> While it is unset, `checkDashboardAuth` is a no-op and
> writes are open — set the key in `.env` to lock it down.

</td>
</tr>
</table>

---

## ✨ New in v2.0.0

<table>
<tr>
<td width="50%" valign="top">

### ⚙️ Settings Explorer
One command to see and change every setting.

```bash
.settings                    # full control panel
.settings prefix !           # change the prefix
.settings mode private       # public | private | group
.settings autoRead on        # toggle behaviour
.settings theme nothi        # switch look
```

Reads, validates, and writes 16+ live config values
without touching a file.

</td>
<td width="50%" valign="top">

### 🎨 6 Reply Themes
```bash
.theme              # list all presets
.theme nothi        # cream on ink
.theme cyber        # default sci-fi
.theme neon         # synthwave pink
.theme matrix       # terminal green
.theme sky          # soft blue
.theme ember        # warm amber
```
Changes how every bot reply renders.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 📶 WiFi Speed Test
```bash
.speedtest
```
Live latency, download and upload against
Cloudflare's speed endpoint, with a grade.

</td>
<td width="50%" valign="top">

### 🎧 Audio Downloader
```bash
.ytmp3 lofi beats
.ytmp3 https://youtu.be/…    # direct link
```
Search or paste a link, download audio
straight to the chat.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🎬 Video → Status
```bash
.tostatusvideo                     # reply to a video
.tostatusvideo https://… My caption
```
Push any video straight to your WhatsApp
Status with a caption.

</td>
<td width="50%" valign="top">

### ❄️ Single-Grey-Tick Freeze
```bash
.self freeze on      # all DMs appear undelivered
.user freeze 2547…   # one specific person
.freezelist          # who is frozen
.unfreeze all        # restore normal ✓✓
```
The bot stays online but frozen senders never
receive a delivery receipt — they sit on **✓**
exactly like a block or a powered-off phone.
Groups are never affected.

</td>
</tr>
</table>

---

## 🧭 Command Getting-Around

The web control room now has an **interlinked command explorer** — every command
links to its relatives, so you can walk the graph instead of reading a list.

<div align="center">
<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=500&size=15&duration=2800&pause=900&color=E9DFC9&center=true&vCenter=true&width=720&lines=.settings+%E2%9F%B6+.theme+%E2%9F%B6+.menu;.pair+%E2%9F%B6+.ytmp3+%E2%9F%B6+.voice;.selffreeze+%E2%9F%B6+.userfreeze+%E2%9F%B6+.freezelist" alt="interlinked" />
</div>

| Category | What's inside | Start here |
|---|---|---|
| **Core** | menu, ping, settings, theme, hypertext, servers | `.settings` |
| **Downloader** | ytmp3, ytmp4, tiktok, instagram, facebook | `.ytmp3` |
| **Status** | tostatusvideo, pushstatus, statusaudience, autostatuspush | `.tostatusvideo` |
| **Group** | antilink, antispam, kick, add, tag, pin, welcome | `.gsettings` |
| **Media** | movie, sticker, emoji, viewonce | `.movie` |
| **Tools** | speedtest, bundles, buy, airtime, wifi, hypertext, math, qr | `.bundles` |
| **AI** | ai, imagine, animeai, chatbot | `.ai` |
| **Mind & Spirit** | bible, prayer, motivate, psychology | `.bible` |
| **Voice** | tts, voice, bibleaudio | `.voice` |
| **Owner** | selffreeze, userfreeze, broadcast, restart | `.selffreeze` |

---


## 🚀 Media Engines (v2.1)

The download path was rebuilt after YouTube began enforcing its PO Token wall.
Every InnerTube *player* client now answers `LOGIN_REQUIRED` to datacenter IPs,
and `yt-search` crashes outright on the new `lockupViewModel` layout.

<table>
<tr>
<td width="50%" valign="top">

### 🎧 SnapTube-style downloader
```
.ytmp3 Burna Boy Last Last
.ytmp4 <youtube-url>
```

**Why it works now**

| Stage | Engine |
|---|---|
| Search | InnerTube `ANDROID_VR` |
| Fetch | bundled `yt-dlp` binary |

No `python3` needed — the bot bootstraps a standalone
PyInstaller build on first use.

</td>
<td width="50%" valign="top">

### 🎨 Chat themes — self, chat, everyone
```
.theme                       # list all 7
.theme matrix self           # only you
.theme neon chat             # everyone here
.theme gold all              # every chat (owner)
.theme status                # what's active
.theme reset chat|self|all
```

Themes are scoped and isolated: a group theme never
leaks into a DM, and a self theme never affects others.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### ✨ Animated HD text
```
.hypertext TEXMEX               # to this chat
.hypertext GOOD MORNING --group
.hypertext BIG NEWS --status
.hypertext HELLO --preset fire --size square
```

Renders real HD video (up to 1080×1920) with 7 styles:
`neon` `glitch` `chrome` `fire` `frost` `gold` `rainbow`

### 🗂️ Tap-to-pick menus
```
.menu          # opens a native WhatsApp list sheet (tap, don't type)
.pick 3        # works on every client, even ones that drop lists
categories     # browse by category, then pick a number
```
Falls back to numbered text automatically when a client refuses lists.

### 📸 `.mypictoai` — casual photo studio
```
.mypictoai a girl in a black hoodie at golden hour
.skill         # list loaded skill files
.whodis        # show a member's profile photo + name
```
Prompt sculpting is driven by `skills/casual-photo/SKILL.md`. Without an
`IMAGE_MODEL_API_KEY` the bot shows you the resolved prompt instead of
pretending it rendered something.

### 🖼️ 4K status posts
```
.status4k      # reply to an image/video → posts it to your status in HD
```

</td>
<td width="50%" valign="top">

### 🧭 Scoping model
```
self  →  only you see it
chat  →  everyone in this chat
all   →  every chat (owner only)
```

`.theme status` shows which layer is winning and
`.theme reset <scope>` peels it back.

</td>
</tr>
</table>

---


## 📶 Data & Airtime Purchasing

Browse and buy mobile data, airtime and home Wi-Fi across **Safaricom, Airtel,
Telkom and MTN** — 40 plans with live 2026 retail pricing.

```
.bundles                   # all four carriers
.bundles safaricom         # one carrier, numbered
.bundles airtel 2gb        # search by size
.bundles best              # cheapest per GB

.buy 3                     # buy #3 from what you just browsed
.buy saf-m1000             # or buy by code
.buy confirm               # turn the quote into an order

.airtime 100               # airtime, carrier auto-detected
.airtime 5000 mtn          # explicit carrier
.wifi                      # home fibre / router plans
.myorders                  # your order history
.networks                  # USSD menus per carrier
```

<h3>How a purchase actually completes</h3>

<table>
<tr><td width="50%" valign="top">

**What the bot does**

1. Prices the bundle and shows cost-per-GB
2. Detects your carrier from your number
   (`0712`→Safaricom, `0733`→Airtel, `0110`→Telkom)
3. Generates the exact USSD, e.g. `*544*1000#`
4. Gives you a **tap-to-dial** `tel:` link
5. Records the order as `pending`

</td><td width="50%" valign="top">

**What it deliberately does not do**

A bot has no SIM, so it cannot dial USSD — that is a
handset operation. It also will not report a payment
it did not verify.

To auto-settle, plug a provider into
`settleOrder()` in `lib/bundles.js`:

```bash
BUNDLE_PROVIDER=daraja
BUNDLE_PROVIDER_KEY=...
```

Until then orders stay `pending` and you finish
with the USSD. That is honest, not broken.

</td></tr>
</table>

**Supported USSD menus**

| Carrier | Data | Menu |
|---|---|---|
| Safaricom | `*544*<amount>#` | `*544#` |
| Airtel | `*544*<amount>#` | `*544#` |
| Telkom | `*544*<amount>#` | `*544#` |
| MTN (UG) | `*150*1*1*<amount>#` | `*150#` |

> Prices reflect published 2026 retail rates and will drift. Update the `RAW`
> table at the top of `lib/bundles.js` when a carrier changes its pricing.

---

## 🖥️ Hosted Dashboard

The dashboard is served **by the bot itself** — no third-party host, no
project to keep in sync:

```
http://127.0.0.1:20241
```

It calls itself on the same origin, so there is nothing to configure.
`.pair` prints every address the bot answers on (loopback + LAN) when a
member needs it.

`npm run deploy` still targets Vercel, but that deployment has been retired —
every previous URL now returns **404**. Keep it disabled unless you
re-create the project deliberately.

---


## 🎬 Movies

```
.movie                      # hub + popular free classics
.movie Inception            # full card: plot, cast, poster, links
.movie where Inception      # where to watch legally (subscription/rent/buy)
.movie where Inception US   # pick a region
.movie find dracula         # free films you can download NOW
.movie options 2            # every file variant for hit #2
.movie pick 1               # download one specific variant
.movie link 2               # just the archive page
.movie trailer Dune         # YouTube trailer link
.movie open Inception       # 6 browser options (JustWatch, Archive, Letterboxd…)
.movie tv Breaking Bad      # TV series lookup + where it streams
.movie tv Stranger Things GB  # with a region override
```

<table>
<tr><td width="50%" valign="top">

**Metadata for any film**

Pulled from Wikipedia + Wikidata — no API key needed:

- Plot, year, runtime, genres
- Director and top-billed cast
- Poster image
- Wikipedia link

</td><td width="50%" valign="top">

**Free films, actually delivered**

Public-domain titles from the Internet Archive:

- `Nosferatu` · `Night of the Living Dead`
- `Dracula 1931` · `Carnival of Souls`
- `His Girl Friday` and ~29,000 more

Files under 48 MB are sent straight to chat;
larger ones return the download page.

</td></tr>
</table>

> **This bot will not scrape pirate sites.** Everything `.movie get` and
> `.movie pick` deliver comes from archive.org public-domain collections with a
> verifiable free licence, so the bot stays legal to run publicly.
>
> `.movie where` uses **JustWatch** to show the licensed platforms for your
> region — subscriptions, rentals, purchases and free-with-ads. That is the
> legitimate answer to "where can I watch this?", and it is the only
> recommendation the bot gives for copyrighted films.

**Sources, and why**

| Source | Status | Use |
|---|---|---|
| Wikipedia REST + Wikidata | ✅ free, no key | all film metadata |
| Internet Archive | ✅ free, no key | free film downloads |
| JustWatch GraphQL | ✅ free, no key | legal streaming offers |
| iTunes Search API | ❌ returns 0 results | — |
| TMDB / OMDb | ⚠️ needs a paid key | optional upgrade |

**Region coverage** — JustWatch licenses differ per country, so `.movie where`
takes an optional ISO country. Kenya has limited catalogue coverage; `US`, `GB`,
`ZA` and `NG` return richer results.

---


## 🖥️ Pairing Dashboard

`http://127.0.0.1:20241/` — the page where a new user actually links their
number. Send `.pair` in chat to get every address it answers on, or
`.pair <number>` to have the 8-digit code handed to you directly.

<table>
<tr><td width="50%" valign="top">

**Right-hand drawer menu**

Everything a first-timer needs, one tap away:

- **Global Pairing** → open server, get an 8-digit code
- **Country Code** → 204 E.164 dial codes
- **Settings** → prefix, mode, freeze, vault
- **Theme** → 8 palettes, remembered
- **Bible & Motivation** → daily verse
- **Bot Health** → live endpoint check

</td><td width="50%" valign="top">

**Cursor-reactive sci-fi hero**

The README's title, rebuilt for the browser:

- 45–150 particles in an animated constellation
- Lines link to each other **and to your cursor**
- **Click or tap fires a shockwave** that pushes the field apart
- Follows mouse on desktop, finger on Android
- Pauses off-screen to save phone battery
- Respects `prefers-reduced-motion`

</td></tr>
</table>

**Themes** — Nothi Ink · Cyber Violet · Signal Cyan · Ember · Mint · Rose Quartz ·
Paper (light) · Follow system. Stored in `localStorage`, applied instantly, and every
surface (topbar, panels, hero, drawer) carries its own token so light mode never
leaks a dark panel.

**The field is honest about your hardware** — it swaps its hint to
*"Tap the field to fire a shockwave"* on touch devices, and stops drawing the
moment it scrolls out of view.

---


## 📱 TEXMEX BOT (mobile control app)

An installable PWA that starts, stops and restarts the bot from your phone.

```bash
# runs on its own port, its own PM2 process
pm2 startOrReload ecosystem.config.cjs --only texmex-bot
# then open (same Wi-Fi as the PC):
#   http://<pc-ip>:20242
```

| | |
|---|---|
| **Port** | `20242` (independent of the bot's `20241`) |
| **Controls** | START · STOP · RESTART |
| **Install** | Android/Chrome → ⋮ → *Add to Home screen* · iOS/Safari → Share → *Add to Home Screen* |
| **Lock it down** | set `TEXMEX_BOT_KEY` to require a key on every button press |

**Why it is a separate process** — if the app were served by the bot itself,
pressing STOP would kill the server hosting the app and you could never press
START again. `texmex-bot` controls the bot *through PM2*, so it outlives it:

```
phone ──:20242──▶ texmex-bot ──pm2──▶ texmex-md ──:20241──▶ WhatsApp
                  (always up)          (start/stop/restart)
```

A **restart bounces the process, not the session** — `session/` stays on disk,
so nobody is logged out and no QR rescan is needed. The status strip reports the
real PM2 state, WhatsApp link, uptime, restart count, version and memory, plus
every LAN address the phone can reach.

---

## 🎧 Soundtrack

A player docks bottom-left after a couple of seconds. Two moods, plus your own files.

| Control | What it does |
|---|---|
| **Ambient** | A-minor 9 pad — the unresolved interval slowed edits live on |
| **Slow Drift** | D-minor equivalent, slower filter sweep, deeper detune |
| **Play / Pause** | Or press `Space` anywhere outside a text field |
| **Volume** | Slider, works instantly |
| **Slow my own file** | Drop an mp3/wav/m4a/ogg — it plays at **0.82×** through the reverb |

**Everything is synthesised at runtime with the Web Audio API.** No audio file is
downloaded, hosted, or licensed:

- Seven detuned sine/triangle oscillators in a minor-9 voicing
- A **reverb impulse generated in the browser** from decaying noise — this is the
  same "hall tail" a slowed+reverb edit gets, built from scratch
- Slow LFO amplitude drift so the pad breathes instead of sitting flat
- A low-pass at 1.75 kHz keeps it warm and never harsh

**Why not YouTube?** Ripping audio from a YouTube URL breaks YouTube's Terms of
Service, and "no copyright" tracks on YouTube are usually still licensed — the
label means *no copyright claim on that platform*, not *public domain*. A
self-contained synth sidesteps the whole question: nothing is copied, so there is
nothing to license, and it keeps working inside a sandboxed preview with no
network at all.

**Verified by measurement, not by flags.** The engine exposes an analyser tap, and
the test suite reads real sample data:

```
playing   → peak 0.0269
paused    → peak 0.000007   (2 000× quieter)
volume 42 vs 12 → 0.0239 → 0.0065
slowed user file → peak 0.0491
```

---


## 🎵 Music

```
.spotify blinding lights     # search Spotify catalogue
.apple daft punk             # search Apple Music
.track 2                     # full card: artwork, links, lyrics
.shazam                      # reply to a voice note to identify it
.shazam starboy              # ...or search by name
```

| Command | Source | Reality |
|---|---|---|
| `.apple` | iTunes Search API | ✅ Apple's own public endpoint — no key, no login |
| `.spotify` | Deezer catalogue | ✅ real metadata + 30s preview |
| `.shazam` | AudD / ACRCloud | ⚠️ **needs a key** |

**Why `.spotify` reads Deezer:** Spotify's Web API needs a client secret, and their
anonymous token endpoint returns **403 URL Blocked** from datacentre IPs. Deezer's
public API returns the same shape — title, artist, album, duration, artwork, and a
playable 30-second preview — so you get a real result instead of an error. Every
card links out to real Spotify search.

**Why Shazam needs a key:** Shazam's own endpoint is Cloudflare-guarded and wants an
Apple-signed device token, so a bot can't call it. AudD (10 free lookups/day) and
ACRCloud are the supported routes. Add `AUDD_API_KEY=` to `.env` and replying
`.shazam` to a voice note starts working — no code changes.

**Until a key is set, the bot says so plainly** rather than pretending it listened.
`.shazam <song>` searches both catalogues by name and always works.

---

## 🌐 Endpoints

All endpoints are served by the embedded control room. There is **no hosted
instance** — run it yourself and point your own domain at it.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/` | Nothi-style control room |
| `GET` | `/health` | Liveness probe for your host |
| `GET` | `/api/status` | Full engine + cluster state |
| `GET` | `/api/plugins` | 188 commands, grouped by category |
| `GET` | `/api/freeze` | Current freeze state |
| `POST` | `/api/freeze/self` | Toggle self-freeze |
| `POST` | `/api/freeze/user` | Freeze one number |
| `POST` | `/api/freeze/unfreeze` | Lift freezes |
| `POST` | `/api/pair` | Request pairing code |
| `GET` | `/api/session` | Export session ID |
| `POST` | `/api/session/import` | Import session ID |
| `GET` | `/api/logs` | Live runtime stream |

<div align="center">

**`TEXMEX-MD`** · [`GitHub`](https://github.com/texmexlite-67/TEMEX-MD) · self-hosted, no vendor lock-in

<sub>⚡ Developed by TEXMEX with ❤️</sub>

</div>


## 🚀 Quick Start (Local / VPS / Termux)

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure .env (or config.env)
cp .env.example .env

# 3. Check environment health
npm run doctor

# 4. Start TEXMEX-MD
npm start
```

Open **`http://localhost:3000`** in your browser to generate an 8-digit Pairing Code, scan the QR code, or export your `TEXMEX-MD~...` `SESSION_ID`.

---

## ☁️ Deploying Across Platforms

### 1. Heroku
- Uses `Procfile` and `app.json` (includes FFmpeg + Node.js buildpacks).
- First pair locally or on the live Heroku Web URL (`https://<your-app>.herokuapp.com`), click **Export SESSION_ID** (or run `.getsession` in WhatsApp), and paste the `TEXMEX-MD~...` value into Heroku **Config Vars → `SESSION_ID`**.

### 2. Render / Koyeb / Railway
- Connect your repository — `koyeb.yaml` and `railway.json` auto-configure the Docker runtime and `/health` endpoint.
- Set `SESSION_ID`, `OWNER_NUMBER`, and optional `DASHBOARD_KEY` in Environment Variables.
- Set `KEEP_ALIVE_URL=https://your-own-domain.example` (or attach UptimeRobot to `/health`) to keep the process warm.

### 3. Pterodactyl / Katabump / Bot Panels
- Upload the project files to your panel server.
- Rename `config.env.example` to `config.env` in the Panel File Manager and fill in `OWNER_NUMBER` / `PAIRING_NUMBER` or `SESSION_ID`.
- Set Startup File to `index.js` (Node.js 20 image). TEXMEX-MD automatically binds `SERVER_PORT` so you can also open the Web Pairing Dashboard via your panel's allocated port!

### 4. Docker / Docker Compose / Hugging Face Spaces
```bash
docker compose up -d --build
```
Session and database files persist automatically in `./session` and `./data`. On Hugging Face Spaces (Docker SDK), TEXMEX-MD auto-detects `SPACE_ID` and listens on port `7860`.

### 5. Ubuntu / Debian VPS (PM2 24/7)
```bash
bash scripts/install-vps.sh
npm run pm2
npm run pm2:logs
```

### 6. Android Termux
```bash
bash scripts/termux-setup.sh
npm start
```

---

## ⚙️ Environment Variables Reference

| Variable | Default | Description |
|---|---|---|
| `BOT_NAME` | `TEXMEX-MD` | Bot display name across menus, stickers & dashboard |
| `OWNER_NAME` | `TEXMEX-MD` | Owner display name in menus & VCard |
| `OWNER_NUMBER` | *(empty)* | Owner WhatsApp number (digits only, e.g. `254712345678`) |
| `SUDO_NUMBERS` | *(empty)* | Comma-separated extra admin numbers |
| `PREFIX` | `.` | Primary command prefix |
| `MULTI_PREFIX` | `false` | Accept `.` `!` `/` `#` `$` `-` simultaneously |
| `MODE` | `public` | `public` (everyone) or `private` (owner & sudo only) |
| `SESSION_ID` | *(empty)* | Portable `TEXMEX-MD~...` credential string |
| `PAIRING_NUMBER` | *(empty)* | Phone number for automatic console pairing code on startup |
| `USE_CUSTOM_PAIRING_CODE` | `false` | Request branded `TEXM-EXMD` 8-char pairing code |
| `ANTI_DELETE` | `dm` | Recover deleted messages: `dm`, `chat`, or `off` |
| `AUTO_STATUS_VIEW` | `true` | Auto-view contacts' WhatsApp Status broadcasts |
| `AUTO_STATUS_REACT` | `false` | Auto-react to WhatsApp Statuses with `STATUS_REACT_EMOJI` |
| `ANTI_CALL` | `off` | Incoming call handling: `off`, `reject`, or `block` |
| `DASHBOARD_KEY` | *(empty)* | Optional password locking sensitive Web Dashboard actions |
| `OPENAI_API_KEY` / `GROQ_API_KEY` / `GEMINI_API_KEY` | *(empty)* | Optional AI keys (falls back to built-in zero-key AI if unset) |

---

*Built with precision for **TEXMEX-MD** · Universal Multi-Device WhatsApp Bot.*

/**
 * TEXMEX-MD — MOVIE COMMANDS
 * ---------------------------------------------------------------------------
 *   .movie <title>            full film card: plot, cast, poster, where to watch
 *   .movie find <title>       search films you can watch right now (public domain)
 *   .movie get <n>            download and send the n-th "find" result
 *   .movie trailer <title>    hand back the YouTube trailer link
 *   .movie link <n>           share link instead of downloading
 *   .movies                   explain the command + popular picks
 *
 * HONESTY NOTE
 *   Deliverable films come only from the Internet Archive public-domain
 *   collections, with a verifiable free licence. The bot will not scrape pirate
 *   sites — that would get a public bot taken down.
 */

import {
  searchTitles,
  lookupFilm,
  searchArchive,
  resolveArchiveFilm,
  resolveArchiveOptions,
  streamingOptions,
  lookupShow,
  downloadToFile,
  fmtBytes,
  cleanup,
  tmpPath
} from '../lib/movies.js';

import { sciFiCard } from '../lib/style.js';

// per-chat state so ".movie get 2" follows the previous ".movie find"
function stateStore() {
  if (!globalThis.__texmexMovieState) globalThis.__texmexMovieState = new Map();
  return globalThis.__texmexMovieState;
}

// WhatsApp caps media uploads around 64 MB on most paths; stay well under.
const MAX_SEND_BYTES = 48 * 1024 * 1024;

const POPULAR = [
  'Night of the Living Dead',
  'Nosferatu',
  'Metropolis',
  'Dracula 1931',
  'The Little Shop of Horrors',
  'Charade',
  'His Girl Friday',
  'Carnival of Souls'
];

export default [
  {
    name: 'movie',
    aliases: ['movies', 'film', 'films', 'cinema', 'flick', 'watch'],
    category: 'media',
    desc: 'Look up a film, or find and download free public-domain movies',
    usage:
      '.movie <title> | .movie find <title> | .movie get <n> | .movie trailer <title> | .movie link <n>',
    react: '🎬',
    async execute({ sock, m, args, prefix }) {
      const a = args.map((x) => String(x));
      const sub = (a[0] || '').toLowerCase();

      // ── .movie find <title> ──────────────────────────────────────────────
      if (sub === 'find' || sub === 'search' || sub === 'free') {
        const q = a.slice(1).join(' ').trim() || 'classic';
        await m.reply(`🎬 Searching free films for *${q}*…`);

        let hits = [];
        try {
          hits = await searchArchive(q, 8);
        } catch (e) {
          await m.reply(`⚠️ The film archive is unreachable right now: ${e.message}`);
          return;
        }

        if (!hits.length) {
          await m.reply(
            sciFiCard('NO FREE FILMS FOUND 🎬', [
              `Nothing in the public-domain archive matches *${q}*.`,
              '',
              'Try a classic instead:',
              ...POPULAR.slice(0, 5).map((t) => `▸ ${t}`),
              '',
              `Full film info: *${prefix}movie ${q}*`
            ])
          );
          return;
        }

        stateStore().set(m.chat, { hits, at: Date.now() });

        const lines = hits.map(
          (h, i) => `${i + 1}. *${h.title}*${h.year ? ` (${h.year})` : ''}\n     _${h.downloads.toLocaleString()} downloads_`
        );
        lines.push(
          '',
          `Send one  *${prefix}movie get <number>*`,
          `Share link  *${prefix}movie link <number>*`,
          '',
          '_All titles are public domain or openly licensed._'
        );

        await m.reply(sciFiCard(`FREE FILMS // ${q.toUpperCase()} 🎬`, lines));
        return;
      }

      // ── .movie get <n> / .movie link <n> ─────────────────────────────────
      if (sub === 'get' || sub === 'send' || sub === 'download' || sub === 'link' || sub === 'share') {
        const st = stateStore().get(m.chat);
        const n = Number.parseInt(a[1], 10);

        if (!st?.hits?.length) {
          await m.reply(
            `⚠️ Search first: *${prefix}movie find <title>*\nthen *${prefix}movie get 1*`
          );
          return;
        }
        if (!Number.isFinite(n) || n < 1 || n > st.hits.length) {
          await m.reply(`⚠️ Pick a number between 1 and ${st.hits.length}.`);
          return;
        }

        const pick = st.hits[n - 1];

        // link mode — no download
        if (sub === 'link' || sub === 'share') {
          await m.reply(
            sciFiCard('FILM LINK 🎬', [
              `🎬 *${pick.title}*`,
              pick.year ? `Year  ${pick.year}` : '',
              '',
              `Watch / download here:`,
              pick.detailsUrl,
              '',
              `_Direct file appears on the page under "Download Options"._`
            ].filter(Boolean))
          );
          return;
        }

        // download mode
        await m.reply(`🎬 Resolving *${pick.title}*…`);

        let film;
        try {
          film = await resolveArchiveFilm(pick.identifier);
        } catch (e) {
          await m.reply(`⚠️ Could not read that film's files: ${e.message}`);
          return;
        }
        if (!film?.file?.url) {
          await m.reply(
            `⚠️ *${pick.title}* has no downloadable video file.\n` +
              `Open it instead: ${pick.detailsUrl}`
          );
          return;
        }

        const size = film.file.size;
        if (size > MAX_SEND_BYTES) {
          await m.reply(
            sciFiCard('FILM TOO LARGE TO SEND 🎬', [
              `🎬 *${film.title}*`,
              `Size  *${fmtBytes(size)}* — WhatsApp cannot carry that here.`,
              '',
              'Get it directly:',
              pick.detailsUrl,
              '',
              `_Tip: ${prefix}movie link ${n} gives you the same page._`
            ])
          );
          return;
        }

        const dest = tmpPath('mp4');
        let sent = false;

        try {
          await downloadToFile(film.file.url, dest, { maxBytes: MAX_SEND_BYTES });
          const buf = await (await import('node:fs/promises')).readFile(dest);

          if (buf.byteLength < 20000) throw new Error('Downloaded file looked empty.');

          await sock.sendMessage(
            m.chat,
            {
              video: buf,
              mimetype: 'video/mp4',
              fileName: `${film.title.replace(/[^\w\s-]/g, '').slice(0, 50)}.mp4`,
              caption: sciFiCard('FILM DELIVERED 🎬', [
                `🎬 *${film.title}*`,
                film.year ? `Year  ${film.year}` : '',
                `Size  ${fmtBytes(buf.byteLength)}`,
                `File  *${film.file.name}*`,
                '',
                `_Public domain — share freely._`
              ].filter(Boolean))
            },
            { quoted: m.raw }
          );
          sent = true;
        } catch (e) {
          if (e.tooLarge) {
            await m.reply(
              sciFiCard('FILE TOO LARGE 🎬', [
                `*${film.title}* is bigger than the send limit.`,
                '',
                'Watch it here:',
                pick.detailsUrl
              ])
            );
          } else {
            await m.reply(
              `⚠️ Download failed: *${e.message}*\nWatch it here: ${pick.detailsUrl}`
            );
          }
        } finally {
          await cleanup(dest);
        }

        if (sent) return;
        return;
      }

      // ── .movie options <n> → every download variant ─────────────────────
      // ── .movie open <title> → one-tap browser links ──────────────────────
      // Some unlicensed download indexes were requested as sources. Those
      // sites sit behind Cloudflare bot protection and serve unlicensed
      // copies, so the bot does NOT scrape them. What it does instead is hand
      // the user a clean, honest set of browser destinations — so they can
      // watch in their own browser, not through a scrape.
      if (sub === 'open' || sub === 'browser' || sub === 'sources' || sub === 'links') {
        const q = a.slice(1).join(' ').trim();
        if (!q) {
          await m.reply(
            sciFiCard('OPEN IN BROWSER 🌐', [
              `Open a film in your browser instead of downloading it.`,
              '',
              `*Usage*`,
              `  ${prefix}movie open Inception`,
          `  ${prefix}movie tv Breaking Bad`,
              `  ${prefix}movie open Dune 2021`,
              '',
              `Gives you direct search links for the sites you already use.`,
              `_The bot does not scrape piracy sites — that is what gets a number banned._`
            ])
          );
          return;
        }

        await m.reply(`🔎 Building browser links for *${q}*…`);

        // Resolve the film so the links carry the right year
        let film = null;
        try {
          film = await lookupFilm(q);
        } catch {
          film = null;
        }

        const title = film?.title || q;
        const year = film?.year ? ` ${film.year}` : '';
        const enc = encodeURIComponent(`${title}${year}`);

        // Legal-first ordering. Everything here is a *search page* on a site the
        // USER opens in their own browser — the bot itself fetches nothing.
        const links = [
          ['JustWatch — official streams', film?.justwatchUrl || `https://www.justwatch.com/us/search?q=${enc}`],
          ['Internet Archive — free films', `https://archive.org/search?query=${enc}&and[]=mediatype%3A%22movies%22`],
          ['YouTube — trailer', `https://www.youtube.com/results?search_query=${enc}+trailer`],
          ['Google — every option', `https://www.google.com/search?q=${enc}+watch+online`],
          ['Letterboxd — reviews & where to watch', `https://letterboxd.com/search/${enc}/`],
          ['TMDB — cast, crew, similar', `https://www.themoviedb.org/search?query=${enc}`]
        ];

        const browserPreferred = process.env.MOVIE_BROWSER_URL || '';

        const lines = [
          `🎬 *${title}*${film?.year ? ` (${film.year})` : ''}`,
          film?.plot ? `\n_${String(film.plot).slice(0, 150)}_` : '',
          '',
          '*Open in your browser*',
          ...links.map(([label, url], i) => `${i + 1}. ${label}\n    ${url}`)
        ].filter(Boolean);

        if (browserPreferred) {
          lines.push('', `*Your saved source*`, browserPreferred.replace('{query}', enc));
        }

        lines.push(
          '',
          `_Tap any link — it opens in WhatsApp's in-app browser or Chrome._`,
          `_Set MOVIE_BROWSER_URL in .env to add your own site as option 5._`
        );

        await m.reply(sciFiCard('OPEN IN BROWSER 🌐', lines));
        return;
      }

      if (sub === 'options' || sub === 'sources' || sub === 'qualities' || sub === 'files') {
        const st = stateStore().get(m.chat);
        const n = Number.parseInt(a[1], 10);

        if (!st?.hits?.length) {
          await m.reply(`⚠️ Search first: *${prefix}movie find <title>*`);
          return;
        }
        if (!Number.isFinite(n) || n < 1 || n > st.hits.length) {
          await m.reply(`⚠️ Pick a number between 1 and ${st.hits.length}.`);
          return;
        }

        const hit = st.hits[n - 1];
        await m.reply(`🔎 Reading available files for *${hit.title}*…`);

        let res;
        try {
          res = await resolveArchiveOptions(hit.identifier);
        } catch (e) {
          await m.reply(`⚠️ Could not read that item: ${e.message}`);
          return;
        }
        if (!res?.options?.length) {
          await m.reply(`⚠️ No downloadable files for *${hit.title}*.\n${hit.detailsUrl}`);
          return;
        }

        // keep state so ".movie pick <i>" can act on it
        stateStore().set(m.chat, { hits: st.hits, options: res.options, optionsTitle: res.title, at: Date.now() });

        const shown = res.options.slice(0, 10);
        const lines = [
          `🎬 *${res.title}*${res.year ? ` (${res.year})` : ''}`,
          `_${String(res.licence).slice(0, 70)}_`,
          '',
          '*Available files*'
        ];
        shown.forEach((o, i) => {
          const fit = o.size <= MAX_SEND_BYTES ? '✅' : '🔗';
          lines.push(
            `${i + 1}. ${o.label.toUpperCase()} · *${fmtBytes(o.size)}* · ${o.ext}  ${fit}`
          );
        });
        if (res.options.length > shown.length) {
          lines.push(`_…and ${res.options.length - shown.length} more on the page_`);
        }
        lines.push(
          '',
          '✅ = sendable to chat   🔗 = link only',
          '',
          `Send one  *${prefix}movie pick <number>*`,
          `Or send all info  *${prefix}movie link ${n}*`
        );

        await m.reply(sciFiCard('DOWNLOAD OPTIONS 🎬', lines));
        return;
      }

      // ── .movie pick <i> → download one specific variant ─────────────────
      if (sub === 'pick' || sub === 'choose') {
        const st = stateStore().get(m.chat);
        const i = Number.parseInt(a[1], 10);

        if (!st?.options?.length) {
          await m.reply(
            `⚠️ Run *${prefix}movie options <number>* first to see the variants.`
          );
          return;
        }
        if (!Number.isFinite(i) || i < 1 || i > st.options.length) {
          await m.reply(`⚠️ Pick between 1 and ${st.options.length}.`);
          return;
        }

        const opt = st.options[i - 1];

        if (opt.size > MAX_SEND_BYTES) {
          await m.reply(
            sciFiCard('FILE TOO LARGE 🎬', [
              `*${opt.label.toUpperCase()}* is *${fmtBytes(opt.size)}*.`,
              'That is over the WhatsApp send limit.',
              '',
              'Download it directly:',
              opt.url
            ])
          );
          return;
        }

        await m.reply(`⬇️ Downloading *${opt.label.toUpperCase()}* · ${fmtBytes(opt.size)}…`);

        const dest = tmpPath(opt.ext);
        try {
          await downloadToFile(opt.url, dest, { maxBytes: MAX_SEND_BYTES });
          const buf = await (await import('node:fs/promises')).readFile(dest);
          if (buf.byteLength < 20000) throw new Error('File looked empty.');

          await sock.sendMessage(
            m.chat,
            {
              video: buf,
              mimetype: opt.ext === 'mp4' ? 'video/mp4' : 'video/mp4',
              fileName: opt.name.slice(0, 60),
              caption: sciFiCard('FILM DELIVERED 🎬', [
                `🎬 *${st.optionsTitle || 'Film'}*`,
                `Quality  *${opt.label.toUpperCase()}*`,
                `Size     ${fmtBytes(buf.byteLength)}`,
                `Format   ${opt.ext.toUpperCase()}`,
                '',
                '_Public domain — share freely._'
              ])
            },
            { quoted: m.raw }
          );
        } catch (e) {
          await m.reply(
            e.tooLarge
              ? `⚠️ Too large to send.\nDownload: ${opt.url}`
              : `⚠️ Download failed: ${e.message}\nDirect: ${opt.url}`
          );
        } finally {
          await cleanup(dest);
        }
        return;
      }

      // ── .movie where <title> → legal streaming options ──────────────────
      if (sub === 'where' || sub === 'stream' || sub === 'watch' || sub === 'legal') {
        const q = a.slice(1).join(' ').trim();
        if (!q) {
          await m.reply(`🎬 Usage: *${prefix}movie where <film title>*`);
          return;
        }

        const region = (a.find((x) => /^[a-z]{2}$/i.test(x) && x !== q) || '').toUpperCase();
        await m.reply(`🔎 Checking where *${q}* is available…`);

        let res;
        try {
          res = await streamingOptions(q, region || undefined);
        } catch (e) {
          await m.reply(`⚠️ Lookup failed: ${e.message}`);
          return;
        }
        if (!res) {
          await m.reply(
            `⚠️ Could not resolve *${q}*.\n` +
              `Try the exact title, e.g. *${prefix}movie where The Matrix*`
          );
          return;
        }

        const lines = [
          `🎬 *${res.title}*${res.year ? ` (${res.year})` : ''}`,
          `Region  *${res.country}*`,
          res.description ? `\n_${res.description.slice(0, 160)}_` : ''
        ].filter(Boolean);

        const fmtList = (arr, icon) =>
          arr.slice(0, 6).map((o) => `${icon} ${o.name}${o.price ? ` · ${o.price}` : ''}`);

        if (res.offers.free.length) lines.push('', '*Free*', ...fmtList(res.offers.free, '▸'));
        if (res.offers.flatrate.length) lines.push('', '*Included with a subscription*', ...fmtList(res.offers.flatrate, '▸'));
        if (res.offers.ads.length) lines.push('', '*Free with ads*', ...fmtList(res.offers.ads, '▸'));
        if (res.offers.rent.length) lines.push('', '*Rent*', ...fmtList(res.offers.rent, '▸'));
        if (res.offers.buy.length) lines.push('', '*Buy*', ...fmtList(res.offers.buy, '▸'));

        if (!res.total) {
          lines.push(
            '',
            `Nothing licensed in *${res.country}* right now.`,
            `Try another region: *${prefix}movie where ${res.title} US*`
          );
        }

        lines.push('', `*All options*  ${res.justwatchUrl}`);

        await m.reply(sciFiCard('WHERE TO WATCH 🎬', lines));
        return;
      }

      // ── .movie tv <series> → TV/season lookup ───────────────────────────
      if (sub === 'tv' || sub === 'series' || sub === 'show') {
        const q = a.slice(1).join(' ').trim();
        if (!q) {
          await m.reply(
            sciFiCard('TV SERIES 📺', [
              `Look up a TV show and see where it streams.`,
              '',
              `*Usage*`,
              `  ${prefix}movie tv Breaking Bad`,
              `  ${prefix}movie tv Stranger Things GB`,
              '',
              `_Region is optional — defaults to your configured region._`
            ])
          );
          return;
        }

        const regionMatch = a.slice(1).find((x) => /^[a-zA-Z]{2}$/.test(x));
        const title = a.slice(1).filter((x) => x !== regionMatch).join(' ').trim();

        await m.reply(`📺 Looking up *${title}*…`);

        let show;
        try {
          show = await lookupShow(title, regionMatch ? regionMatch.toUpperCase() : undefined);
        } catch (e) {
          await m.reply(`⚠️ Lookup failed: ${e.message}`);
          return;
        }
        if (!show) {
          await m.reply(`🔍 Could not find a series called *${title}*.`);
          return;
        }

        const lines = [
          `📺 *${show.title}*${show.year ? ` (${show.year})` : ''}`,
          `Region  *${show.country}*`,
          show.description ? `\n_${show.description.slice(0, 170)}_` : ''
        ].filter(Boolean);

        const fmt = (arr, icon) => arr.slice(0, 6).map((o) => `${icon} ${o.name}${o.price ? ` · ${o.price}` : ''}`);

        if (show.offers.free.length) lines.push('', '*Free*', ...fmt(show.offers.free, '▸'));
        if (show.offers.flatrate.length) lines.push('', '*Included with a subscription*', ...fmt(show.offers.flatrate, '▸'));
        if (show.offers.ads.length) lines.push('', '*Free with ads*', ...fmt(show.offers.ads, '▸'));
        if (show.offers.rent.length) lines.push('', '*Rent (per episode/season)*', ...fmt(show.offers.rent, '▸'));
        if (show.offers.buy.length) lines.push('', '*Buy*', ...fmt(show.offers.buy, '▸'));

        if (!show.total) {
          lines.push('', `Nothing licensed in *${show.country}*.`, `Try: *${prefix}movie tv ${show.title} US*`);
        }

        lines.push('', `*All seasons & episodes*  ${show.justwatchUrl}`);
        await m.reply(sciFiCard('TV SERIES 📺', lines));
        return;
      }

      // ── .movie trailer <title> ───────────────────────────────────────────
      if (sub === 'trailer' || sub === 'preview') {
        const q = a.slice(1).join(' ').trim();
        if (!q) {
          await m.reply(`🎬 Usage: *${prefix}movie trailer <film title>*`);
          return;
        }
        const yt = `https://www.youtube.com/results?search_query=${encodeURIComponent(q + ' official trailer')}`;
        const film = await lookupFilm(q).catch(() => null);

        await m.reply(
          sciFiCard('TRAILER 🎬', [
            film?.title ? `🎬 *${film.title}*${film.year ? ` (${film.year})` : ''}` : `🎬 *${q}*`,
            '',
            'Trailers on YouTube:',
            yt,
            '',
            `Download audio/video  *${prefix}ytmp4 <link>*`
          ])
        );
        return;
      }

      // ── .movie <title> → full film card ──────────────────────────────────
      const titleQuery = a.join(' ').trim();

      if (!titleQuery) {
        // no args → help + popular picks
        const lines = [
          '*Look up any film*',
          `  ${prefix}movie Inception`,
          '',
          '*Free films you can download now*',
          `  ${prefix}movie find dracula`,
          `  ${prefix}movie get 1`,
          '',
          '*Where to watch legally*',
          `  ${prefix}movie where Inception`,
          `  ${prefix}movie open Inception`,
          `  ${prefix}movie tv Breaking Bad`,
          '',
          '*Other*',
          `  ${prefix}movie options 1`,
          `  ${prefix}movie pick 2`,
          `  ${prefix}movie trailer Dune`,
          '',
          '*Try one of these public-domain classics*',
          ...POPULAR.slice(0, 6).map((t) => `▸ ${t}`)
        ];
        await m.reply(sciFiCard('MOVIE HUB 🎬', lines));
        return;
      }

      // search ranked titles, then resolve the best match
      let candidate = titleQuery;
      try {
        const results = await searchTitles(titleQuery, 5);
        const exact = results.find(
          (r) => r.title.toLowerCase() === titleQuery.toLowerCase()
        );
        // prefer a result that actually mentions "film" in the snippet
        const filmish = results.find((r) => /film|movie/i.test(r.snippet));
        candidate = exact?.title || filmish?.title || results[0]?.title || titleQuery;
      } catch {}

      let film = null;
      try {
        film = await lookupFilm(candidate);
      } catch {}

      // If the first guess was not a film, try once more with "<title> film"
      if (film && !film.looksLikeFilm) {
        try {
          const alt = await lookupFilm(`${candidate} film`);
          if (alt?.looksLikeFilm) film = alt;
        } catch {}
      }

      if (!film) {
        await m.reply(
          sciFiCard('NOT FOUND 🎬', [
            `I could not resolve *${titleQuery}*.`,
            '',
            'Try the full title, e.g. *The Matrix Reloaded*',
            `Or search free films: *${prefix}movie find ${titleQuery}*`
          ])
        );
        return;
      }

      if (!film.looksLikeFilm) {
        await m.reply(
          sciFiCard('NOT A FILM 🎬', [
            `*${film.title}* is not a film I can describe.`,
            film.description ? `_${film.description}_` : '',
            '',
            `Search free films instead: *${prefix}movie find ${titleQuery}*`
          ].filter(Boolean))
        );
        return;
      }

      // Trim the plot so the card stays readable in chat
      const plot = film.plot.length > 420 ? film.plot.slice(0, 417).trimEnd() + '…' : film.plot;

      const lines = [
        `🎬 *${film.title}*${film.year ? ` (${film.year})` : ''}`,
        film.description ? `_${film.description}_` : '',
        '',
        plot,
        '',
        film.director?.length ? `*Director*  ${film.director.join(', ')}` : '',
        film.cast?.length ? `*Cast*  ${film.cast.slice(0, 5).join(', ')}` : '',
        film.genres?.length ? `*Genre*  ${film.genres.slice(0, 3).join(', ')}` : '',
        film.runtime ? `*Runtime*  ${film.runtime} min` : '',
        '',
        `*Read more*  ${film.url}`,
        `*Trailer*  ${prefix}movie trailer ${film.title}`,
        `*Watch free*  ${prefix}movie find ${film.title}`
      ].filter((l) => l !== '');

      // send the poster as the card image when there is one
      if (film.poster) {
        try {
          await sock.sendMessage(
            m.chat,
            { image: { url: film.poster }, caption: sciFiCard('MOVIE INFO 🎬', lines) },
            { quoted: m.raw }
          );
          return;
        } catch {
          // fall through to text if the poster will not load
        }
      }

      await m.reply(sciFiCard('MOVIE INFO 🎬', lines));
    }
  }
];

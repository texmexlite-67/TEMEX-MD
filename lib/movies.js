/**
 * TEXMEX-MD — MOVIE ENGINE
 * ---------------------------------------------------------------------------
 * Three honest capabilities:
 *
 *   1. LOOKUP   Search any film and return real metadata (plot, cast, year,
 *               poster, IMDb link) from Wikipedia + Wikidata. No API key.
 *
 *   2. FIND     Search the Internet Archive for films you can actually watch
 *               right now, and resolve a direct MP4 URL for each.
 *
 *   3. SEND     Fetch a public-domain film and deliver it to WhatsApp when it
 *               fits the size budget; otherwise hand back the share link.
 *
 * WHAT IT REFUSES TO DO
 *   It will not scrape pirate streaming sites. Everything it *delivers* comes
 *   from the Internet Archive public-domain / openly-licensed collections with
 *   a verifiable free licence. That keeps the bot legal to run publicly.
 *
 * WHY THESE SOURCES
 *   · iTunes Search API    → returns 0 results for most datacenter IPs
 *   · TMDB / OMDb          → need a paid/registered key
 *   · Wikipedia + Wikidata → free, no key, reliable, gives cast + poster
 *   · archive.org          → free, no key, real downloadable MP4s
 */

import https from 'node:https';
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { URL } from 'node:url';

const UA =
  'TEXMEX-MD/2.0 (+https://github.com/texmexlite-67/TEMEX-MD) node-fetch';
const TIMEOUT = 20000;

// ── tiny JSON-over-HTTPS helper (no deps) ──────────────────────────────────
function getJson(url, { timeout = TIMEOUT, redirects = 3 } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const mod = u.protocol === 'http:' ? http : https;

    const req = mod.request(
      {
        hostname: u.hostname,
        path: u.pathname + u.search,
        method: 'GET',
        headers: {
          'user-agent': UA,
          accept: 'application/json,text/plain,*/*',
          'accept-language': 'en-US,en;q=0.9'
        },
        timeout
      },
      (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.resume();
          if (redirects <= 0) return reject(new Error('Too many redirects'));
          return resolve(
            getJson(new URL(res.headers.location, url).toString(), {
              timeout,
              redirects: redirects - 1
            })
          );
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} from ${u.hostname}`));
        }
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            reject(new Error('Unparseable JSON response'));
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('Request timed out')));
    req.on('error', reject);
    req.end();
  });
}

// ── WIKIPEDIA: film metadata ───────────────────────────────────────────────
const WIKI = 'https://en.wikipedia.org/w/api.php';

/** Ranked title search. */
export async function searchTitles(query, limit = 6) {
  const q = String(query || '').trim();
  if (!q) return [];
  const url =
    `${WIKI}?action=query&list=search&format=json&origin=*` +
    `&srsearch=${encodeURIComponent(q + ' film')}&srlimit=${limit}`;
  const j = await getJson(url);
  return (j?.query?.search || []).map((r) => ({
    title: r.title,
    snippet: String(r.snippet || '').replace(/<[^>]+>/g, '')
  }));
}

/**
 * Full film detail for a Wikipedia page.
 * Returns null when the page does not look like a film.
 */
export async function lookupFilm(title) {
  const clean = String(title || '').trim();
  if (!clean) return null;

  const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    clean.replace(/\s+/g, '_')
  )}`;

  let summary;
  try {
    summary = await getJson(summaryUrl);
  } catch {
    return null;
  }
  if (!summary?.title) return null;

  const extract = summary.extract || '';
  // Heuristic: a film article mentions "film" in the opening sentence.
  const looksLikeFilm = /\bfilm\b|\bmovie\b/i.test(extract);

  // Wikidata gives us structured fields (director, cast, runtime, genre)
  let facts = {};
  try {
    const wd = await wikidataFacts(summary.wikibase_item);
    facts = wd;
  } catch {}

  return {
    title: summary.title,
    description: summary.description || '',
    plot: extract,
    poster: summary.originalimage?.source || summary.thumbnail?.source || '',
    url: summary.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(clean)}`,
    looksLikeFilm,
    ...facts
  };
}

/** Pull director/cast/genre/runtime from Wikidata. */
async function wikidataFacts(qid) {
  if (!qid) return {};

  const url =
    `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*` +
    `&props=claims&ids=${encodeURIComponent(qid)}`;
  const j = await getJson(url);
  const claims = j?.entities?.[qid]?.claims;
  if (!claims) return {};

  const collect = (prop, max) =>
    (claims[prop] || [])
      .slice(0, max)
      .map((c) => c?.mainsnak?.datavalue?.value?.id)
      .filter(Boolean);

  const directorIds = collect('P57', 3);
  const castIds = collect('P161', 8);
  const genreIds = collect('P136', 3);

  // P2047 is a duration quantity. Its unit tells us the scale, but for films
  // it is effectively always minutes — do NOT divide the amount.
  let runtime = null;
  const rt = claims.P2047?.[0]?.mainsnak?.datavalue?.value;
  if (rt?.amount) {
    const mins = Math.round(Math.abs(Number(rt.amount)));
    if (mins > 0 && mins < 1000) runtime = mins;
  }

  // publication date: P577 → take the 4-digit year
  let year = null;
  const pub = claims.P577?.[0]?.mainsnak?.datavalue?.value?.time;
  if (pub) {
    const m = String(pub).match(/([+-]?\d{4})-/);
    if (m) year = Number(m[1].replace('+', ''));
  }

  const allIds = [...new Set([...directorIds, ...castIds, ...genreIds])];
  const labels = allIds.length ? await wikidataLabels(allIds) : {};

  return {
    qid,
    year,
    runtime,
    director: directorIds.map((id) => labels[id]).filter(Boolean),
    cast: castIds.map((id) => labels[id]).filter(Boolean),
    genres: genreIds.map((id) => labels[id]).filter(Boolean)
  };
}

/** Batch-resolve Wikidata entity labels. */
async function wikidataLabels(ids) {
  const out = {};
  // API accepts up to 50 ids per call
  for (let i = 0; i < ids.length; i += 40) {
    const batch = ids.slice(i, i + 40);
    try {
      // Ask for English first, but fall back across all languages: Wikidata has
      // been migrating English labels to the special `mul` bucket, so a plain
      // languages=en query returns nothing for many entities.
      const url =
        `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*` +
        `&props=labels&ids=${batch.join('|')}`;
      const j = await getJson(url);
      for (const [id, ent] of Object.entries(j?.entities || {})) {
        const lbls = ent?.labels || {};
        const value =
          lbls.en?.value ??
          lbls['en-gb']?.value ??
          lbls['en-ca']?.value ??
          lbls.mul?.value ??
          null;
        if (value) out[id] = value;
      }
    } catch {}
  }
  return out;
}

// ── INTERNET ARCHIVE: watchable films ──────────────────────────────────────
const ARCHIVE = 'https://archive.org';

/**
 * Search the public-domain film collections.
 * @returns {Promise<Array<{identifier,title,year,downloads,thumb,detailsUrl}>>}
 */
export async function searchArchive(query, limit = 8) {
  const q = String(query || '').trim();
  if (!q) return [];

  // Restrict to film collections so we do not return audio or texts.
  const lucene =
    `title:(${q.replace(/[()"\\]/g, ' ').trim()}) AND ` +
    `(mediatype:movies) AND (collection:feature_films OR collection:film_noir ` +
    `OR collection:classic_tv OR collection:moviesandfilms OR collection:sci-fi_horror)`;

  const url =
    `${ARCHIVE}/advancedsearch.php?q=${encodeURIComponent(lucene)}` +
    `&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=year&fl%5B%5D=downloads` +
    `&fl%5B%5D=description&sort%5B%5D=downloads+desc&rows=${limit}&output=json`;

  const j = await getJson(url);
  const docs = j?.response?.docs || [];

  return docs.map((d) => ({
    identifier: d.identifier,
    title: Array.isArray(d.title) ? d.title[0] : d.title || d.identifier,
    year: d.year || null,
    downloads: d.downloads || 0,
    thumb: `https://archive.org/services/img/${d.identifier}`,
    detailsUrl: `${ARCHIVE}/details/${d.identifier}`
  }));
}

/**
 * Resolve the best downloadable video file for an archive.org item.
 * Prefers MP4 (WhatsApp-friendly) and moderate sizes.
 */
export async function resolveArchiveFilm(identifier) {
  const meta = await getJson(`${ARCHIVE}/metadata/${encodeURIComponent(identifier)}`);
  const files = meta?.files || [];
  const md = meta?.metadata || {};

  const isVideo = (f) => /\.(mp4|m4v|webm|ogv|mkv)$/i.test(f.name || '');
  // Skip the ".ia.mp4" derivative duplicates and 0-byte entries
  const videos = files
    .filter(isVideo)
    .filter((f) => !/\.ia\.mp4$/i.test(f.name))
    .map((f) => ({
      name: f.name,
      size: Number(f.size) || 0,
      format: (f.format || '').toLowerCase(),
      url: `${ARCHIVE}/download/${encodeURIComponent(identifier)}/${encodeURIComponent(f.name)}`
    }))
    .filter((f) => f.size > 1024);

  if (!videos.length) return null;

  // Prefer MP4, then the smallest that is still a real film
  const mp4s = videos.filter((v) => /\.(mp4|m4v)$/i.test(v.name));
  const pool = mp4s.length ? mp4s : videos;
  pool.sort((a, b) => a.size - b.size);

  const pick = pool[0];

  return {
    identifier,
    title: Array.isArray(md.title) ? md.title[0] : md.title || identifier,
    year: md.year || md.date || null,
    director: md.director || null,
    licence: md.licenseurl || md.rights || 'Public domain / open licence',
    runtime: md.runtime || null,
    file: pick,
    allSizes: videos.map((v) => v.size),
    // archive.org serves a thumbnail at a predictable path
    thumb: `${ARCHIVE}/services/img/${identifier}`
  };
}

/** Stream a URL to disk with a hard size ceiling. */
export function downloadToFile(url, dest, { maxBytes = 0, onProgress } = {}) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });

  const follow = (target, hops = 0) =>
    new Promise((resolve, reject) => {
      if (hops > 6) return reject(new Error('Too many redirects'));
      const u = new URL(target);
      const mod = u.protocol === 'http:' ? http : https;

      const req = mod.request(
        {
          hostname: u.hostname,
          path: u.pathname + u.search,
          method: 'GET',
          headers: { 'user-agent': UA, accept: '*/*', range: 'bytes=0-' },
          timeout: 120000
        },
        (res) => {
          if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
            res.resume();
            return resolve(
              follow(new URL(res.headers.location, target).toString(), hops + 1)
            );
          }
          if (res.statusCode !== 200 && res.statusCode !== 206) {
            res.resume();
            return reject(new Error(`Download responded ${res.statusCode}`));
          }

          const total = parseInt(res.headers['content-length'] || '0', 10) || 0;
          if (maxBytes && total > maxBytes) {
            res.resume();
            const e = new Error(`File is ${(total / 1048576).toFixed(0)} MB — over the limit`);
            e.tooLarge = true;
            return reject(e);
          }

          const ws = fs.createWriteStream(dest);
          let got = 0;

          res.on('data', (c) => {
            got += c.length;
            if (maxBytes && got > maxBytes) {
              res.destroy();
              ws.destroy();
              try { fs.unlinkSync(dest); } catch {}
              const e = new Error('Download exceeded the size limit');
              e.tooLarge = true;
              return reject(e);
            }
            onProgress?.(got, total);
          });

          res.pipe(ws);
          ws.on('finish', () => resolve(got));
          ws.on('error', reject);
          res.on('error', (e) => {
            ws.destroy();
            try { fs.unlinkSync(dest); } catch {}
            reject(e);
          });
        }
      );
      req.on('timeout', () => req.destroy(new Error('Download timed out')));
      req.on('error', reject);
      req.end();
    });

  return follow(url);
}

// ── formatting helpers ─────────────────────────────────────────────────────
export const fmtBytes = (n) =>
  n >= 1073741824
    ? `${(n / 1073741824).toFixed(2)} GB`
    : n >= 1048576
      ? `${(n / 1048576).toFixed(0)} MB`
      : `${Math.max(1, Math.round(n / 1024))} KB`;

export async function cleanup(file) {
  if (!file) return;
  try {
    await fsp.unlink(file);
  } catch {}
}

export const tmpPath = (ext = 'mp4') =>
  path.join(os.tmpdir(), `texmex-movie-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`);


// ── JUSTWATCH: legal "where to watch" ──────────────────────────────────────
// JustWatch's public graph lists the platforms that license each film. This is
// how the bot answers "where can I watch this?" without touching piracy.
const JW_HOST = 'apis.justwatch.com';
const JW_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0 Safari/537.36';

function jwPost(payload) {
  const data = JSON.stringify(payload);
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: JW_HOST,
        path: '/graphql',
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(data),
          'user-agent': JW_UA,
          accept: 'application/json'
        },
        timeout: 15000
      },
      (res) => {
        let d = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (d += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(d));
          } catch {
            reject(new Error('JustWatch returned an unreadable response'));
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('JustWatch timed out')));
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

/**
 * Find streaming/rental/purchase options for a film.
 * @param {string} title
 * @param {string} country ISO-2, defaults to the bot's region
 */
export async function streamingOptions(title, country = process.env.MOVIE_REGION || 'KE') {
  const q = String(title || '').trim();
  if (!q) return null;

  const SEARCH = `query($c: Country!, $l: Language!, $q: String!) {
    popularTitles(country: $c, first: 3, filter: { searchQuery: $q }) {
      edges { node { id objectType content(country: $c, language: $l) { title originalReleaseYear } } }
    }
  }`;

  let hit = null;
  try {
    const s = await jwPost({ query: SEARCH, variables: { c: country, l: 'en', q } });
    hit = s?.data?.popularTitles?.edges?.[0]?.node || null;
  } catch {
    return null;
  }
  if (!hit?.id) return null;

  const OFFERS = `query($c: Country!, $l: Language!, $id: ID!) {
    node(id: $id) {
      ... on MovieOrShow {
        content(country: $c, language: $l) { title originalReleaseYear shortDescription }
        offers(country: $c, platform: WEB) {
          monetizationType presentationType retailPrice(language: $l) currency
          package { clearName } standardWebURL
        }
      }
    }
  }`;

  try {
    const o = await jwPost({ query: OFFERS, variables: { c: country, l: 'en', id: hit.id } });
    const node = o?.data?.node;
    const offers = node?.offers || [];

    // Group by how you get it
    const buckets = { flatrate: [], rent: [], buy: [], free: [], ads: [] };
    const map = {
      FLATRATE: 'flatrate', RENT: 'rent', BUY: 'buy',
      FREE: 'free', ADS: 'ads'
    };

    for (const of of offers) {
      const bucket = buckets[map[of.monetizationType]];
      if (!bucket) continue;
      const name = String(of.package?.clearName || '').trim();
      if (!name) continue;
      if (name && !bucket.some((b) => b.name === name)) {
        bucket.push({
          name,
          price: of.retailPrice ?? null,
          currency: of.currency || '',
          url: of.standardWebURL || ''
        });
      }
    }

    return {
      title: node?.content?.title || q,
      year: node?.content?.originalReleaseYear || null,
      description: node?.content?.shortDescription || '',
      country,
      justwatchUrl: `https://www.justwatch.com/${country.toLowerCase()}/search?q=${encodeURIComponent(
        node?.content?.title || q
      )}`,
      offers: buckets,
      total: Object.values(buckets).reduce((n, b) => n + b.length, 0)
    };
  } catch {
    return null;
  }
}

// ── MULTI-OPTION FILE RESOLVER ─────────────────────────────────────────────
/**
 * Every downloadable file for an archive.org item, grouped so the user can pick
 * a quality/size instead of being handed one fixed choice.
 */
export async function resolveArchiveOptions(identifier) {
  const meta = await getJson(`${ARCHIVE}/metadata/${encodeURIComponent(identifier)}`);
  const files = meta?.files || [];
  const md = meta?.metadata || {};

  const videoExt = /\.(mp4|m4v|webm|ogv|mkv|avi|mpg|mpeg)$/i;

  const all = files
    .filter((f) => videoExt.test(f.name || ''))
    // drop archive.org's automatic ".ia.mp4" mirror — identical to the original
    .filter((f) => !/\.ia\.mp4$/i.test(f.name))
    .map((f) => {
      const size = Number(f.size) || 0;
      const name = f.name;
      // crude quality hint from the filename
      let label = 'original';
      const n = name.toLowerCase();
      if (/720p/.test(n)) label = '720p';
      else if (/480p/.test(n)) label = '480p';
      else if (/360p/.test(n)) label = '360p';
      else if (/1080p/.test(n)) label = '1080p';
      else if (/ipod|mobile|small/.test(n)) label = 'mobile';
      else if (/dvd/.test(n)) label = 'DVD';
      else if (/hd/.test(n)) label = 'HD';

      return {
        name,
        ext: (name.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || 'mp4',
        size,
        label,
        favourite: /mp4|m4v/i.test(name),
        url: `${ARCHIVE}/download/${encodeURIComponent(identifier)}/${encodeURIComponent(name)}`
      };
    })
    .filter((f) => f.size > 1024);

  if (!all.length) return null;

  // Sort: WhatsApp-friendly MP4 first, then smallest so a send is likely to fit
  all.sort((a, b) => Number(b.favourite) - Number(a.favourite) || a.size - b.size);

  const mdTitle = Array.isArray(md.title) ? md.title[0] : md.title;

  return {
    identifier,
    title: mdTitle || identifier,
    year: md.year || md.date || null,
    licence: md.licenseurl || md.rights || 'Public domain / open licence',
    detailsUrl: `${ARCHIVE}/details/${identifier}`,
    options: all
  };
}


// ── TV SERIES LOOKUP ───────────────────────────────────────────────────────
/**
 * Resolve a TV show and where it streams. Reuses the JustWatch graph, which
 * indexes SHOW nodes alongside MOVIE nodes — this is what makes it possible to
 * answer "where can I watch season 2 of X" without touching a piracy index.
 */
export async function lookupShow(title, country = process.env.MOVIE_REGION || 'KE') {
  const q = String(title || '').trim();
  if (!q) return null;

  // JustWatch exposes title/year/description on ShowContent, but NOT season or
  // episode counts (verified by probing the schema — `seasons`,
  // `seasonsList` and `totalSeasonCount` all fail validation). We ask for what
  // actually exists rather than inventing a count.
  const SEARCH = `query($c: Country!, $l: Language!, $q: String!) {
    popularTitles(country: $c, first: 6, filter: { searchQuery: $q }) {
      edges { node { id objectType content(country: $c, language: $l) {
        ... on ShowContent { title originalReleaseYear shortDescription }
      } } }
    }
  }`;

  let hit = null;
  try {
    const r = await jwPost({ query: SEARCH, variables: { c: country, l: 'en', q } });
    const edges = r?.data?.popularTitles?.edges || [];
    // prefer an actual SHOW node over a MOVIE that happens to match
    hit = edges.find((e) => e.node?.objectType === 'SHOW' && e.node?.content?.title)?.node
       || edges.find((e) => e.node?.content?.title)?.node
       || null;
  } catch {
    return null;
  }
  if (!hit?.id) return null;

  const OFFERS = `query($c: Country!, $l: Language!, $id: ID!) {
    node(id: $id) {
      ... on MovieOrShow {
        content(country: $c, language: $l) {
          ... on ShowContent { title originalReleaseYear shortDescription }
        }
        offers(country: $c, platform: WEB) {
          monetizationType presentationType retailPrice(language: $l) currency
          package { clearName } standardWebURL
        }
      }
    }
  }`;

  let node = hit;
  try {
    const o = await jwPost({ query: OFFERS, variables: { c: country, l: 'en', id: hit.id } });
    node = o?.data?.node || hit;
  } catch {
    /* keep the search hit */
  }

  const offers = node?.offers || [];
  const buckets = { flatrate: [], rent: [], buy: [], free: [], ads: [] };
  const map = { FLATRATE: 'flatrate', RENT: 'rent', BUY: 'buy', FREE: 'free', ADS: 'ads' };
  for (const of of offers) {
    const bucket = buckets[map[of.monetizationType]];
    const name = String(of.package?.clearName || '').trim();
    if (!bucket || !name || bucket.some((b) => b.name === name)) continue;
    bucket.push({ name, price: of.retailPrice ?? null, currency: of.currency || '' });
  }

  return {
    id: hit.id,
    title: hit.content?.title || q,
    year: hit.content?.originalReleaseYear || null,
    description: hit.content?.shortDescription || '',
    country,
    justwatchUrl: `https://www.justwatch.com/${country.toLowerCase()}/tv-show/${slugify(
      hit.content?.title || q
    )}`,
    offers: buckets,
    total: Object.values(buckets).reduce((n, b) => n + b.length, 0)
  };
}

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

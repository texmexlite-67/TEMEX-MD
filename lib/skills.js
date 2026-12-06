import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';

/**
 * SKILL LOADER
 * ───────────────────────────────────────────────────────────────────────────
 * Skills live in /skills/<name>/SKILL.md. They describe a workflow in plain
 * English; this module parses the structured bits (presets, template) and
 * hands them to the command that needs them.
 */

const SKILLS_DIR = path.resolve(process.cwd(), 'skills');

export function listSkills() {
  try {
    return fs
      .readdirSync(SKILLS_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .filter((name) => fs.existsSync(path.join(SKILLS_DIR, name, 'SKILL.md')));
  } catch {
    return [];
  }
}

/** Load and lightly parse a SKILL.md. */
export function loadSkill(name) {
  const file = path.join(SKILLS_DIR, name, 'SKILL.md');
  if (!fs.existsSync(file)) return null;
  const raw = fs.readFileSync(file, 'utf8');

  // Pull the ```-fenced prompt template out
  const templateMatch = raw.match(/```\n([\s\S]*?)\n```/);
  const template = templateMatch ? templateMatch[1].trim() : '';

  // Pull the markdown tables into { presetName: description } maps
  const tables = {};
  const tableBlocks = raw.match(/(?:^\|.*\|$\n?)+/gm) || [];
  for (const block of tableBlocks) {
    const rows = block
      .trim()
      .split('\n')
      .map((l) => l.split('|').map((c) => c.trim()).filter(Boolean))
      .filter((r) => r.length >= 2 && !/^[-: ]+$/.test(r[0]));
    if (rows.length < 2) continue;
    const [, ...body] = rows; // drop header
    for (const [key, value] of body) {
      if (!key || !value || key === ':---') continue;
      tables[key.toLowerCase()] = value;
    }
  }

  return { name, raw, template, tables, file };
}

/** Resolve a lighting preset from the user's words. */
export function pickLighting(skill, words = '') {
  const w = String(words).toLowerCase();
  const map = [
    [/\b(golden|sunset|evening|sunrise|dusk)\b/, 'warm low golden-hour sun, long soft shadows'],
    [/\b(indoor|room|home|inside|house)\b/, 'soft window light from the side, warm interior bounce'],
    [/\b(night|dark|city night|club)\b/, 'ambient street light, gentle highlights, some shadow'],
    [/\b(studio|professional|pro|portrait)\b/, 'large softbox at 45 degrees, calm even fill'],
    [/\b(overcast|cloud|rain)\b/, 'soft overcast daylight, even and flat'],
    [/\b(sunny|bright|outdoor|outside)\b/, 'bright open daylight, crisp but not harsh']
  ];
  for (const [re, out] of map) if (re.test(w)) return out;
  return 'soft overcast daylight, even and flat';
}

/** Resolve a setting preset from the user's words. */
export function pickSetting(skill, words = '') {
  const w = String(words).toLowerCase();
  const map = [
    [/\b(beach|sea|ocean|coast|shore|water)\b/, 'sandy beach at the waterline, soft horizon'],
    [/\b(cafe|café|coffee|restaurant|bar)\b/, 'a café table by the window, cup and notebook nearby'],
    [/\b(city|street|town|urban|road)\b/, 'busy pavement, blurred pedestrians in the background'],
    [/\b(home|bedroom|room|house|bed)\b/, 'a lived-in room, soft furnishings, warm lamps'],
    [/\b(park|garden|nature|grass|trees)\b/, 'a green park with soft foliage behind'],
    [/\b(gym|workout|fitness)\b/, 'a gym interior, mirrored wall softly out of focus'],
    [/\b(office|work|desk)\b/, 'a modern office desk, daylight through blinds']
  ];
  for (const [re, out] of map) if (re.test(w)) return out;
  return 'a quiet street corner with blurred greenery behind';
}

/** Build the final image prompt from the skill template. */
export function buildPhotoPrompt(subject, words = '') {
  const skill = loadSkill('casual-photo');
  const lighting = pickLighting(skill, words);
  const setting = pickSetting(skill, words);

  const template =
    skill?.template ||
    'Casual phone photograph of {subject}, {lighting}, {setting}, real skin texture, no filter.';

  const prompt = template
    .replace(/\{subject description from Step 2\}/gi, subject)
    .replace(/\{subject\}/gi, subject)
    .replace(/\{lighting\}/gi, lighting)
    .replace(/\{setting\}/gi, setting)
    .replace(/\{expression\}/gi, 'relaxed natural half-smile')
    .replace(/\n+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return { prompt, lighting, setting, skill };
}

export const NEGATIVE_PROMPT =
  'no plastic skin, no airbrushed face, no exaggerated features, no extra fingers, ' +
  'no warped background text, no watermark, no logo, no oversaturation';

// ── IMAGE GENERATION ───────────────────────────────────────────────────────
export function imageGenStatus() {
  const key = process.env.IMAGE_MODEL_API_KEY;
  const endpoint = process.env.IMAGE_MODEL_ENDPOINT;
  return {
    enabled: Boolean(key && endpoint),
    endpoint: endpoint || null,
    model: process.env.IMAGE_MODEL_NAME || null
  };
}

/**
 * Call a generic image-generation endpoint.
 * Expects an OpenAI-images-style contract: { prompt } → { data:[{b64_json|url}] }
 * because that is what most providers expose.
 */
export async function generateImage(prompt, { negativePrompt = NEGATIVE_PROMPT, size = '1024x1024' } = {}) {
  const cfg = imageGenStatus();
  if (!cfg.enabled) {
    return { ok: false, reason: 'unconfigured', message: 'Image generation is not configured.' };
  }

  const payload = JSON.stringify({
    model: cfg.model || undefined,
    prompt,
    negative_prompt: negativePrompt,
    size,
    n: 1,
    response_format: 'b64_json'
  });

  try {
    const json = await new Promise((resolve, reject) => {
      const url = new URL(cfg.endpoint);
      const req = https.request(
        {
          hostname: url.hostname,
          path: url.pathname + url.search,
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'content-length': Buffer.byteLength(payload),
            authorization: `Bearer ${process.env.IMAGE_MODEL_API_KEY}`,
            'user-agent': 'TEXMEX-MD/2.0'
          },
          timeout: 90000
        },
        (res) => {
          let d = '';
          res.on('data', (c) => (d += c));
          res.on('end', () => {
            try {
              resolve(JSON.parse(d));
            } catch {
              reject(new Error(`Unreadable response (HTTP ${res.statusCode})`));
            }
          });
        }
      );
      req.on('timeout', () => req.destroy(new Error('Image generation timed out')));
      req.on('error', reject);
      req.write(payload);
      req.end();
    });

    const item = json?.data?.[0];
    if (item?.b64_json) {
      return { ok: true, buffer: Buffer.from(item.b64_json, 'base64') };
    }
    if (item?.url) {
      return { ok: true, url: item.url };
    }
    return { ok: false, reason: 'no_image', message: json?.error?.message || 'Provider returned no image.' };
  } catch (e) {
    return { ok: false, reason: 'error', message: e.message };
  }
}

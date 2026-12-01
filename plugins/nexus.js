/**
 * TEXMEX-MD · NEXUS REALITY ENGINE runtime bridge
 * ------------------------------------------------
 * Exposes the installed skill in `skills/texmexlite-nexus/` as chat commands.
 * The skill DOCUMENT stays the single source of truth: this plugin only reads
 * its manifest and the project files, it never duplicates their prose.
 *
 * Activation ritual:  cd }TEXMEXLITE // INITIALIZE NEXUS
 *
 * Developed by TEXMEX with ❤️ · https://temex-md.onrender.com/
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sciFiCard, toCyberCaps } from '../lib/style.js';
import { logger } from '../lib/logger.js';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const SKILL_DIR = path.join(ROOT, 'skills', 'texmexlite-nexus');
const PROJECTS_DIR = path.join(ROOT, 'projects');

function readJSON(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}

function loadManifest() {
  return readJSON(path.join(SKILL_DIR, 'manifest.json'));
}

function listProjects() {
  if (!fs.existsSync(PROJECTS_DIR)) return [];
  return fs
    .readdirSync(PROJECTS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const dir = path.join(PROJECTS_DIR, d.name);
      const docs = fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.md'))
        .sort();
      return { slug: d.name, dir, docs };
    });
}

/** Pull the section headings of a markdown document (H2 / H3). */
function headings(file) {
  return readText(file)
    .split('\n')
    .filter((l) => /^#{2,3}\s+/.test(l))
    .map((l) => l.replace(/^#+\s+/, '').replace(/[*`]/g, '').trim())
    .filter(Boolean);
}

/** First non-empty paragraphs after a heading — used for compact previews. */
function sectionPreview(file, needle, maxLines = 4) {
  const lines = readText(file).split('\n');
  const idx = lines.findIndex(
    (l) => /^#{1,3}\s+/.test(l) && l.toLowerCase().includes(needle.toLowerCase())
  );
  if (idx === -1) return [];
  const out = [];
  for (let i = idx + 1; i < lines.length && out.length < maxLines; i++) {
    const line = lines[i].trim();
    if (/^#{1,3}\s+/.test(line)) break;
    if (line && !line.startsWith('|') && !line.startsWith('```')) out.push(line);
  }
  return out;
}

const SECTIONS = {
  identity: 'project identity',
  world: 'world bible',
  art: 'art direction',
  hero: 'hero',
  character: 'hero',
  env: 'environment',
  prompt: 'prompt',
  image: 'prompt',
  material: 'material',
  blender: 'blender',
  render: 'render',
  gate: 'quality gates',
  next: 'next action'
};

export default [
  {
    name: 'nexus',
    aliases: ['texmexlite', 'realityengine', 'nexusengine'],
    category: 'ai',
    desc: 'NEXUS REALITY ENGINE — status, deliverable order and installed creative projects',
    usage: '.nexus [sections | world | art | hero | env | prompt | material | blender]',
    react: '⟁',
    async execute({ m, args }) {
      const manifest = loadManifest();
      if (!manifest) {
        return m.reply(
          sciFiCard('NEXUS // OFFLINE', [
            '❌ Skill manifest not found.',
            `📁 Expected: ${toCyberCaps('skills/texmexlite-nexus/manifest.json')}`,
            '🛠️ Reinstall the skill package to restore the engine.'
          ])
        );
      }

      const projects = listProjects();
      const query = (args[0] || '').toLowerCase();

      if (query && query !== 'status') {
        const project = projects[0];
        if (!project) {
          return m.reply(sciFiCard('NEXUS // NO PROJECT', ['⚠️ No project installed under projects/.']));
        }
        const key = SECTIONS[query] || query;
        const hit = project.docs.find((d) => d.toLowerCase().includes(key.split(' ')[0]));
        if (!hit) {
          return m.reply(
            sciFiCard('NEXUS // UNKNOWN SECTION', [
              `❓ ${toCyberCaps('no document matched')}: ${query}`,
              `📚 ${toCyberCaps('available')}: ${project.docs.map((d) => d.replace(/\.md$/, '')).join(', ')}`
            ])
          );
        }
        const preview = sectionPreview(path.join(project.dir, hit), key, 6);
        return m.reply(
          sciFiCard(`NEXUS // ${hit.replace(/\.md$/, '')}`, [
            ...(preview.length ? preview : ['📄 Open the document in the repository for the full section.']),
            `━━━━━━━━━━━━━━━`,
            `📂 ${toCyberCaps('full file')}: projects/${project.slug}/${hit}`
          ])
        );
      }

      return m.reply(
        sciFiCard('NEXUS REALITY ENGINE', [
          `🛰️ ${toCyberCaps('engine')}: ${manifest.name} v${manifest.version}`,
          `✍️ ${toCyberCaps('author')}: ${manifest.author}`,
          `⚡ ${toCyberCaps('signature')}: ${manifest.signature}`,
          `🧩 ${toCyberCaps('activation')}: ${manifest.activation.token} · ${manifest.activation.runtime_commands
            .map((c) => `.${c}`)
            .join(' / ')}`,
          `━━━━━━━━━━━━━━━`,
          `📦 ${toCyberCaps('installed projects')}: ${projects.length}`,
          ...projects.map((p) => {
            const m2 = readJSON(path.join(p.dir, 'project.json'));
            return `▸ ${m2?.title || p.slug} — ${p.docs.length} docs`;
          }),
          `━━━━━━━━━━━━━━━`,
          `📋 ${toCyberCaps('deliverable order')}:`,
          ...manifest.deliverable_order.slice(0, 6).map((s, i) => `  ${i + 1}. ${s}`),
          `🔎 ${toCyberCaps('deep dive')}: .nexus world | art | hero | env | prompt | material | blender`
        ])
      );
    }
  },
  {
    name: 'kifuko',
    aliases: ['pumzi', 'pumzicycle'],
    category: 'ai',
    desc: 'KIFUKO / THE PUMZI CYCLE — world index of the installed post-human biomechanical project',
    usage: '.kifuko [index | hero | env | materials | prompts | blender]',
    react: '🫁',
    async execute({ m, args }) {
      const project = listProjects().find((p) => p.slug === 'pumzi-cycle');
      if (!project) {
        return m.reply(sciFiCard('KIFUKO // NOT INSTALLED', ['⚠️ projects/pumzi-cycle is missing.']));
      }

      const meta = readJSON(path.join(project.dir, 'project.json'));
      const query = (args[0] || 'index').toLowerCase();

      if (query === 'index') {
        return m.reply(
          sciFiCard('KIFUKO // THE PUMZI CYCLE', [
            `🫁 ${toCyberCaps('premise')}: ${meta?.premise || 'See projects/pumzi-cycle/01-world-bible.md'}`,
            `🎨 ${toCyberCaps('visual thesis')}: ${meta?.visual_thesis || '—'}`,
            `━━━━━━━━━━━━━━━`,
            `📚 ${toCyberCaps('documents')}:`,
            ...project.docs.map((d) => `▸ ${d}`),
            `━━━━━━━━━━━━━━━`,
            `🔎 ${toCyberCaps('inspect')}: .kifuko hero | env | materials | prompts | blender`
          ])
        );
      }

      const map = {
        hero: '03-hero-character.md',
        character: '03-hero-character.md',
        env: '04-environment-architecture.md',
        environment: '04-environment-architecture.md',
        materials: '06-material-specifications.md',
        material: '06-material-specifications.md',
        prompts: '05-image-prompt-pack.md',
        prompt: '05-image-prompt-pack.md',
        blender: '07-blender-production-blueprint.md'
      };

      const file = map[query];
      if (!file) {
        return m.reply(
          sciFiCard('KIFUKO // UNKNOWN VIEW', [
            `❓ ${toCyberCaps('no view')}: ${query}`,
            `📚 ${toCyberCaps('try')}: hero · env · materials · prompts · blender`
          ])
        );
      }

      const topics = headings(path.join(project.dir, file)).slice(0, 10);
      logger.info('NEXUS', `Serving ${file} index (${topics.length} sections)`);
      return m.reply(
        sciFiCard(`KIFUKO // ${file.replace(/^\d+-|\.md$/g, '')}`, [
          `📄 ${toCyberCaps('sections')}:`,
          ...topics.map((t) => `▸ ${t}`),
          `━━━━━━━━━━━━━━━`,
          `📂 projects/pumzi-cycle/${file}`
        ])
      );
    }
  }
];

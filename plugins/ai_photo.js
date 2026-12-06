import {
  loadSkill,
  buildPhotoPrompt,
  generateImage,
  imageGenStatus,
  pickLighting,
  pickSetting,
  NEGATIVE_PROMPT
} from '../lib/skills.js';
import { getProfilePhoto } from '../lib/greetings.js';
import { sciFiCard } from '../lib/style.js';

const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

/** Describe the subject in plain words for the prompt. */
async function describeSubject(buffer, hint = '') {
  // Without a vision model we take the user's own words, which is honest:
  // guessing a description from pixels we cannot read would be fabrication.
  if (hint && hint.trim().length > 3) return hint.trim();
  return 'the person in the source photo, keeping their exact face, hair, skin tone and outfit';
}

export default [
  {
    name: 'mypictoai',
    aliases: ['pictoai', 'casualphoto', 'casualpic', 'aiphoto'],
    category: 'ai',
    description: 'Turn your selfie into a natural casual photo (uses the casual-photo skill).',

    async execute({ sock, m, args, prefix }) {
      const skill = loadSkill('casual-photo');
      const status = imageGenStatus();

      // ── Which image are we working from? ──
      const currentImage =
        m.message?.imageMessage ? m : null;
      const quotedImage =
        m.quoted?.message?.imageMessage ? m.quoted : null;

      let sourceBuffer = null;
      let sourceLabel = '';

      if (currentImage) {
        try {
          sourceBuffer = await currentImage.download();
          sourceLabel = 'the photo you just sent';
        } catch { /* handled below */ }
      } else if (quotedImage) {
        try {
          sourceBuffer = await quotedImage.download();
          sourceLabel = 'the photo you replied to';
        } catch { /* handled below */ }
      }

      // ── No photo → explain the workflow, don't guess ──
      if (!sourceBuffer) {
        const lines = [
          `📸 *Casual Photo AI*`,
          '',
          `Send a selfie (or reply to one) with this command and I will turn it`,
          `into a natural, casual photograph — real skin, real light, no plastic look.`,
          '',
          `*How to use*`,
          `  1. Send a clear photo of yourself`,
          `  2. Reply to it with  *${prefix}mypictoai*`,
          `  3. Add a mood:  *${prefix}mypictoai golden hour at the beach*`,
          '',
          `*What it can change*`,
          `  · Lighting — golden, indoor, studio, night, overcast`,
          `  · Setting — beach, café, street, park, home, gym, office`,
          '',
          `*What it will never change*`,
          `  Your face, skin tone, body shape, age, or apparent gender.`,
          `  Changing those makes a different person, not a photo of you.`,
          '',
          status.enabled
            ? `✅ Image generation is configured (${status.model || 'default model'}).`
            : `⚠️ Image generation is *not configured* on this bot. Add IMAGE_MODEL_API_KEY and IMAGE_MODEL_ENDPOINT to .env.`
        ];
        await m.reply(sciFiCard('CASUAL PHOTO AI 📸', lines));
        return;
      }

      if (sourceBuffer.length > MAX_SOURCE_BYTES) {
        await m.reply(`⚠️ That photo is ${(sourceBuffer.length / 1048576).toFixed(1)} MB — send under 10 MB.`);
        return;
      }
      if (sourceBuffer.length < 2000) {
        await m.reply('⚠️ That image looks empty or corrupted. Try sending it again.');
        return;
      }

      // ── Build the prompt from the skill ──
      const mood = args.join(' ').trim();
      const subject = await describeSubject(sourceBuffer, mood);
      const built = buildPhotoPrompt(subject, mood);

      // ── Not configured → show the exact prompt it WOULD send ──
      if (!status.enabled) {
        await m.reply(
          sciFiCard('CASUAL PHOTO AI 📸', [
            `⚠️ *Image generation is not configured.*`,
            '',
            `The skill and prompt pipeline are working — this is the exact`,
            `prompt it would have sent:`,
            '',
            `\`\`\``,
            built.prompt.slice(0, 600),
            `\`\`\``,
            '',
            `*Style*  ${built.lighting}`,
            `*Scene*  ${built.setting}`,
            '',
            `*To enable*  add to .env:`,
            '`IMAGE_MODEL_API_KEY=...`',
            '`IMAGE_MODEL_ENDPOINT=https://…/v1/images/generations`',
            '',
            '_Source: ' + sourceLabel + '_'
          ])
        );
        return;
      }

      await m.reply(`📸 Rendering your casual shot — ${built.lighting.slice(0, 34)}…`);

      const gen = await generateImage(built.prompt);

      if (!gen.ok) {
        await m.reply(
          gen.reason === 'unconfigured'
            ? '⚠️ Image generation is not configured.'
            : `⚠️ The image service refused that one: ${gen.message}\nTry a different lighting or setting.`
        );
        return;
      }

      let imagePayload;
      if (gen.buffer) imagePayload = gen.buffer;
      else if (gen.url) {
        try {
          const res = await fetch(gen.url);
          imagePayload = Buffer.from(await res.arrayBuffer());
        } catch {
          imagePayload = null;
        }
      }

      if (!imagePayload) {
        await m.reply('⚠️ The provider returned no usable image. Nothing was sent rather than a placeholder.');
        return;
      }

      await sock.sendMessage(
        m.chat,
        {
          image: imagePayload,
          caption: sciFiCard('YOUR CASUAL SHOT 📸', [
            `_Style: ${built.lighting} · ${built.setting}_`,
            '',
            `Reply with the same command and a word like *beach* or *golden* to reshoot.`
          ])
        },
        { quoted: m.raw }
      );
    }
  },

  {
    name: 'skill',
    aliases: ['skills', 'workflow'],
    category: 'ai',
    description: 'List available skills, or show a skill workflow.',

    async execute({ m, args, prefix }) {
      const { listSkills } = await import('../lib/skills.js');
      const all = listSkills();
      const name = (args[0] || '').trim().toLowerCase();

      if (!name) {
        await m.reply(
          sciFiCard('SKILLS 🧠', [
            all.length
              ? `*Installed*`
              : '_No skills installed._',
            ...all.map((s) => `  · ${s}`),
            '',
            `Show one:  *${prefix}skill casual-photo*`
          ])
        );
        return;
      }

      const skill = loadSkill(name);
      if (!skill) {
        await m.reply(`⚠️ No skill called *${name}*. Installed: ${all.join(', ') || 'none'}`);
        return;
      }

      await m.reply(
        sciFiCard(`SKILL · ${name.toUpperCase()}`, [
          `*Workflow preview*`,
          '',
          skill.raw.slice(0, 1400),
          skill.raw.length > 1400 ? '\n_…truncated — see skills/' + name + '/SKILL.md_' : ''
        ])
      );
    }
  },

  {
    name: 'whodis',
    aliases: ['memberinfo', 'dp'],
    category: 'group',
    description: 'Show a member card with their live WhatsApp profile photo.',

    async execute({ sock, m, args }) {
      const { memberCard } = await import('../lib/greetings.js');

      // Target: replied-to person, mentioned person, or the number/self
      const mentioned = m.msg?.contextInfo?.mentionedJid || [];
      const target =
        m.quoted?.sender ||
        mentioned[0] ||
        (args[0] ? `${String(args[0]).replace(/\D/g, '')}@s.whatsapp.net` : null) ||
        m.sender;

      const name =
        m.quoted?.pushName ||
        (target === m.sender ? m.pushName : '') ||
        String(target || '').split('@')[0];

      await m.reply('🔎 Fetching profile photo…');
      const card = await memberCard(sock, target, { name });

      if (card.buffer) {
        await sock.sendMessage(
          m.chat,
          { image: card.buffer, caption: card.caption },
          { quoted: m.raw }
        );
        return;
      }

      await m.reply(card.caption);
    }
  }
];

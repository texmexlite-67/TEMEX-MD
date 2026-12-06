import { pushStatusHD } from '../lib/status-poster.js';
import { sciFiCard } from '../lib/style.js';

const MAX_BYTES = 16 * 1024 * 1024;

/**
 * Pull the media off a message (current or quoted) and report what we found.
 */
async function grabMedia(m) {
  const candidates = [
    { src: m, kind: 'current' },
    { src: m.quoted, kind: 'quoted' }
  ];

  for (const { src, kind } of candidates) {
    if (!src) continue;
    const msg = src.message || {};
    const has =
      msg.imageMessage || msg.videoMessage || src.mtype === 'imageMessage' || src.mtype === 'videoMessage';
    if (!has) continue;

    try {
      const buffer = await src.download();
      const isVideo = Boolean(msg.videoMessage) || /video/i.test(src.mtype || '');
      return {
        buffer,
        isVideo,
        kind,
        mimetype: msg.imageMessage?.mimetype || msg.videoMessage?.mimetype || (isVideo ? 'video/mp4' : 'image/jpeg')
      };
    } catch {
      /* try the next source */
    }
  }
  return null;
}

export default [
  {
    name: 'status4k',
    aliases: ['hdstatus', 'status4k', 's4k', 'statusq', 'statuspost'],
    category: 'status',
    description: 'Post an image or video to WhatsApp Status at full HD/4K resolution.',

    async execute({ sock, m, args, prefix }) {
      const media = await grabMedia(m);

      if (!media) {
        await m.reply(
          sciFiCard('HD STATUS 📺', [
            `Post media to your Status at full quality — no downscale.`,
            '',
            `*How to use*`,
            `  1. Send or forward a photo, or reply to one`,
            `  2. Reply with  *${prefix}status4k*`,
            `  3. Add a caption:  *${prefix}status4k My day so far*`,
            '',
            `*Why it matters*`,
            `WhatsApp normally re-compresses status media to roughly 360p.`,
            `This sends the native dimensions and a preview thumbnail, which`,
            `stops the aggressive re-encode — so 1080p stays 1080p.`,
            '',
            `_Accepting JPEG, PNG and MP4 up to 16 MB._`
          ])
        );
        return;
      }

      if (media.buffer.length > MAX_BYTES) {
        await m.reply(
          `⚠️ That file is ${(media.buffer.length / 1048576).toFixed(1)} MB — keep it under 16 MB.`
        );
        return;
      }

      const caption = args.join(' ').trim();

      try {
        const res = await pushStatusHD(sock, {
          image: media.isVideo ? undefined : media.buffer,
          video: media.isVideo ? media.buffer : undefined,
          caption
        });

        await m.reply(
          sciFiCard('HD STATUS POSTED 📺', [
            `✅ Posted to your Status`,
            media.isVideo ? `🎬 Video · native resolution` : `🖼 Image · ${res.quality}`,
            `👥 Audience  *${res.recipientsCount}* contacts`,
            caption ? `📝 ${caption.slice(0, 80)}` : '',
            '',
            `_Posted from ${media.kind === 'quoted' ? 'the message you replied to' : 'your attachment'}._`
          ].filter(Boolean))
        );
      } catch (e) {
        await m.reply(`⚠️ Could not post to Status: ${e.message}`);
      }
    }
  }
];

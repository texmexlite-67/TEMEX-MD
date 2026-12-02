/**
 * TEXMEX-MD — DATA, AIRTIME & Wi-Fi PURCHASE
 * ---------------------------------------------------------------------------
 *   .bundles                    browse every bundle by carrier
 *   .bundles <carrier>          one carrier's catalogue
 *   .bundles <query>            search (e.g. "airtel 2gb", "under 500")
 *   .bundles best [carrier]     cheapest per GB
 *   .buy <code|#>               quote a bundle + get the USSD
 *   .buy confirm                turn the last quote into an order
 *   .airtime <amount> [carrier] buy airtime
 *   .wifi                       nearby home/Wi-Fi plans
 *   .myorders                   your recent orders
 *   .order <ref>                one order
 *
 * HONEST BOUNDARY — see lib/bundles.js
 *   A bot cannot dial USSD, so it cannot silently subscribe a line. Every
 *   purchase returns the exact code to run, as a tappable `tel:` link. When a
 *   payment provider is configured the order can settle automatically instead.
 */

import {
  CARRIERS,
  CARRIER_KEYS,
  BUNDLES,
  findBundle,
  bundlesFor,
  pickFromList,
  searchBundles,
  describeBundle,
  quote,
  bestValue,
  createOrder,
  getOrder,
  ordersFor,
  updateOrder,
  settleOrder,
  settlementProvider,
  guessCarrier,
  airtimeQuote,
  AIRTIME_PRESETS,
  money,
  dataLabel,
  validityLabel
} from '../lib/bundles.js';

import { sciFiCard, toCyberCaps } from '../lib/style.js';
import { getSettings } from '../lib/store.js';

// ── per-chat browse state, so ".buy 3" can follow ".bundles safaricom" ─────
function browseState() {
  if (!globalThis.__texmexBundleBrowse) globalThis.__texmexBundleBrowse = new Map();
  return globalThis.__texmexBundleBrowse;
}

function lastQuoteStore() {
  if (!globalThis.__texmexLastQuote) globalThis.__texmexLastQuote = new Map();
  return globalThis.__texmexLastQuote;
}

const statusEmoji = { pending: '⏳', paid: '✅', failed: '❌', cancelled: '⛔' };

// ── helpers ────────────────────────────────────────────────────────────────
function carrierList() {
  return CARRIER_KEYS.map((k) => {
    const c = CARRIERS[k];
    const n = bundlesFor(k).length;
    const from = Math.min(...bundlesFor(k).map((b) => b.price));
    return `${c.emoji} *${c.name}* — ${n} bundles from ${money(from, c.currency)}\n     _${c.country === 'KE' ? 'Kenya' : 'Uganda'} · ${c.ussdMenu}_`;
  });
}

/** Trim a long list so WhatsApp does not choke on a huge message. */
function chunk(lines, per = 12) {
  const out = [];
  for (let i = 0; i < lines.length; i += per) out.push(lines.slice(i, i + per));
  return out;
}

function ussdBlock(q) {
  return [
    '',
    `*Run this code on your phone:*`,
    `▸ ${q.ussd}`,
    '',
    `Tap to dial → ${q.telLink}`,
    `_Or dial ${q.menu} and pick the bundle manually._`
  ];
}

export default [
  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'bundles',
    aliases: ['data', 'bundle', 'databundles', 'mbundles', 'packages', 'plans'],
    category: 'tools',
    desc: 'Browse and compare data bundles from Safaricom, Airtel, Telkom and MTN',
    usage: '.bundles [carrier] | .bundles <search> | .bundles best [carrier]',
    react: '📶',
    async execute({ m, args, prefix }) {
      const a = args.map((x) => String(x).toLowerCase());
      const first = a[0] || '';

      // ── .bundles best ────────────────────────────────────────────────────
      if (first === 'best' || first === 'cheap' || first === 'value') {
        const which = a[1] && CARRIERS[a[1]] ? a[1] : null;
        const pool = which ? [bestValue(which)] : CARRIER_KEYS.map((k) => bestValue(k));
        const lines = pool.filter(Boolean).map(
          (b) =>
            `${b.emoji} *${b.carrierName}* ${dataLabel(b)}\n` +
            `     ${money(b.price, b.currency)} · ${money(b.perGb, b.currency)}/GB · ${validityLabel(b)}`
        );
        lines.push('', `Buy one  *${prefix}buy <code>*`, `Codes  *${prefix}bundles ${which || ''}*`.trim());
        await m.reply(sciFiCard('BEST DATA VALUE 📶', lines));
        return;
      }

      // ── .bundles (no args) → carrier overview ────────────────────────────
      if (!first) {
        const lines = carrierList();
        lines.push(
          '',
          `Browse  *${prefix}bundles safaricom*`,
          `Search  *${prefix}bundles airtel 2gb*`,
          `Best    *${prefix}bundles best*`,
          `Buy     *${prefix}buy <code>*`,
          `Airtime *${prefix}airtime <amount>*`
        );
        await m.reply(
          sciFiCard(`DATA BUNDLES // ${BUNDLES.length} PLANS 📶`, lines)
        );
        return;
      }

      // ── .bundles <carrier> [tier] ────────────────────────────────────────
      if (CARRIERS[first]) {
        const tier = a[1] || '';
        const list = bundlesFor(first, tier);

        if (!list.length) {
          const tiers = [...new Set(bundlesFor(first).map((b) => b.t))];
          await m.reply(
            `⚠️ No *${tier}* bundles for ${CARRIERS[first].name}.\n` +
              `Tiers: ${tiers.join(', ')}`
          );
          return;
        }

        browseState().set(m.chat, list);

        const c = CARRIERS[first];
        const lines = list.map((b, i) => describeBundle(b, i + 1));
        lines.push(
          '',
          `Buy  *${prefix}buy <number>*  e.g. *${prefix}buy 1*`,
          `All  *${prefix}bundles ${first}* without a tier shows everything`
        );

        for (const part of chunk(lines, 13)) {
          await m.reply(sciFiCard(`${c.name.toUpperCase()} DATA 📶`, part));
        }
        return;
      }

      // ── .bundles <search query> ──────────────────────────────────────────
      const hits = searchBundles(args.join(' '));

      if (!hits.length) {
        await m.reply(
          `🔍 Nothing matched *${args.join(' ')}*.\n` +
            `Try *${prefix}bundles${prefix ? ' ' : ''}${CARRIER_KEYS.join('|')}* or a size like *2gb*.`
        );
        return;
      }

      browseState().set(m.chat, hits);
      const lines = hits.slice(0, 12).map((b, i) => describeBundle(b, i + 1));
      if (hits.length > 12) lines.push(`_…and ${hits.length - 12} more_`);
      lines.push('', `Buy  *${prefix}buy <number>*`);

      await m.reply(
        sciFiCard(`SEARCH // ${args.join(' ').toUpperCase()} (${hits.length}) 📶`, lines)
      );
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'buy',
    aliases: ['buydata', 'purchase', 'order', 'subscribe'],
    category: 'tools',
    desc: 'Buy a data bundle — get a priced quote and the exact USSD to complete it',
    usage: '.buy <bundle-code|number> [phone] | .buy confirm',
    react: '🛒',
    async execute({ m, args, prefix }) {
      const a = args.map((x) => String(x).trim());
      const first = (a[0] || '').toLowerCase();

      // ── .buy confirm → turn the last quote into an order ─────────────────
      if (first === 'confirm' || first === 'pay' || first === 'yes') {
        const pending = lastQuoteStore().get(m.chat);
        if (!pending) {
          await m.reply(
            `⚠️ Nothing to confirm.\nGet a quote first: *${prefix}buy <code>*`
          );
          return;
        }
        if (Date.now() - pending.at > 10 * 60 * 1000) {
          lastQuoteStore().delete(m.chat);
          await m.reply(`⌛ That quote expired. Start again with *${prefix}buy <code>*`);
          return;
        }

        const order = createOrder({
          bundle: pending.bundle,
          phone: pending.phone,
          user: m.sender,
          chat: m.chat
        });

        const settle = await settleOrder(order);
        if (settle.settled) {
          updateOrder(order.ref, { status: 'paid', settledAt: Date.now(), provider: 'auto' });
          await m.reply(
            sciFiCard(`ORDER ${order.ref} PAID ✅`, [
              `${pending.bundle.emoji} *${order.carrierName}* ${order.bundleLabel}`,
              `Amount  ${money(order.total, order.currency)}`,
              `Number  ${order.phone || 'your line'}`,
              '',
              '_Your bundle is being provisioned._'
            ])
          );
          lastQuoteStore().delete(m.chat);
          return;
        }

        // Not auto-paid → hand over the USSD
        const q = quote(pending.bundle);
        const lines = [
          `${pending.bundle.emoji} *${order.carrierName}* ${order.bundleLabel}`,
          `Amount  ${money(order.total, order.currency)}`,
          `Ref     *${order.ref}*`,
          `Status  ⏳ awaiting you`,
          ...ussdBlock({ ...q, ussd: order.ussd })
        ];
        if (settle.reason) lines.push('', `_${settle.reason}_`);

        await m.reply(sciFiCard(`ORDER ${order.ref} 📶`, lines));
        lastQuoteStore().delete(m.chat);
        return;
      }

      // ── resolve the bundle ───────────────────────────────────────────────
      let bundle = findBundle(first);
      let phone = a.slice(1).join(' ').replace(/\s/g, '');

      // numeric pick → use whatever list was last browsed in this chat
      if (!bundle && /^\d+$/.test(first)) {
        const list = browseState().get(m.chat);
        if (!list) {
          await m.reply(
            `⚠️ Pick a bundle first.\n` +
              `Try *${prefix}bundles* or *${prefix}bundles safaricom*, then *${prefix}buy 2*.` +
              `\nOr buy by code: *${prefix}buy saf-m1000*`
          );
          return;
        }
        bundle = pickFromList(list, first);
        if (!bundle) {
          await m.reply(`⚠️ Pick a number between 1 and ${list.length}.`);
          return;
        }
      }

      if (!bundle) {
        // Maybe they typed a search term instead of a code
        const guess = searchBundles(a.join(' ')).slice(0, 4);
        if (guess.length) {
          lastQuoteStore().set(m.chat, { bundle: guess[0], phone, at: Date.now() });
          const lines = guess.map((b) => describeBundle(b));
          lines.push('', `Codes: ${guess.map((b) => `*${b.code}*`).join(' · ')}`);
          await m.reply(
            sciFiCard(`DID YOU MEAN… 📶`, lines) +
              `\n\nBuy with  *${prefix}buy ${guess[0].code}*`
          );
          return;
        }
        await m.reply(
          `⚠️ No bundle called *${first}*.\n` +
            `Browse with *${prefix}bundles* or buy by code like *${prefix}buy saf-m1000*.`
        );
        return;
      }

      // If the buyer did not give a number, try to infer the carrier
      if (!phone) {
        const guessed = guessCarrier(m.sender.split('@')[0]);
        if (guessed) phone = '';
      }

      // ── quote ────────────────────────────────────────────────────────────
      const q = quote(bundle);
      lastQuoteStore().set(m.chat, { bundle, phone, at: Date.now() });

      const lines = [
        `${bundle.emoji} *${bundle.carrierName}*`,
        `Bundle  ${dataLabel(bundle)} · ${validityLabel(bundle)}`,
        bundle.note ? `Details _${bundle.note}_` : '',
        '',
        `Price   ${money(q.subtotal, q.currency)}`,
        bundle.perGb ? `Per GB  ${money(bundle.perGb, q.currency)}` : 'Per GB  —',
        `Code    *${bundle.code}*`,
        `To      ${phone || 'your own line'}`,
        ...ussdBlock(q),
        '',
        `Confirm order  *${prefix}buy confirm*  _(10 min)_`
      ].filter(Boolean);

      await m.reply(sciFiCard(`QUOTE // ${bundle.carrierName} 📶`, lines));
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'airtime',
    aliases: ['airtime', 'topup', 'sendsms', 'load', 'recharge'],
    category: 'tools',
    desc: 'Buy airtime — pick an amount and get the USSD to load it',
    usage: '.airtime <amount> [carrier]',
    react: '📞',
    async execute({ m, args, prefix }) {
      const amountArg = args.find((x) => /^\d+$/.test(String(x)));
      const carrierArg = args.find((x) => CARRIERS[String(x).toLowerCase()]);
      const amount = Number.parseInt(amountArg, 10);

      if (!amount) {
        const lines = [
          `Buy airtime on any of these:`,
          '',
          ...CARRIER_KEYS.map(
            (k) => `${CARRIERS[k].emoji} *${CARRIERS[k].name}* — ${CARRIERS[k].ussdMenu}`
          ),
          '',
          `*Usage*  ${prefix}airtime 100 safaricom`,
          `Presets ${AIRTIME_PRESETS.map((p) => `*${prefix}airtime ${p}*`).join(' · ')}`
        ];
        await m.reply(sciFiCard('AIRTIME 📞', lines));
        return;
      }

      if (amount < 5) {
        await m.reply('⚠️ The smallest airtime top-up is 5.');
        return;
      }
      if (amount > 100000) {
        await m.reply('⚠️ That is above the 100,000 per-transaction limit.');
        return;
      }

      // Work out the carrier: explicit arg → number prefix → default
      const guessed = guessCarrier(m.sender.split('@')[0]);
      const carrierKey = carrierArg
        ? String(carrierArg).toLowerCase()
        : guessed?.key || 'safaricom';

      const q = airtimeQuote(carrierKey, amount);

      await m.reply(
        sciFiCard(`AIRTIME // ${q.carrier.name.toUpperCase()} 📞`, [
          `${q.carrier.emoji} *${money(q.amount, q.currency)}* airtime`,
          `Number  ${m.sender.split('@')[0]}`,
          '',
          `*Run this code:*`,
          `▸ ${q.ussd}`,
          '',
          `Tap to dial → ${q.telLink}`,
          `_Or open ${q.carrier.ussdMenu} and choose Buy Airtime._`
        ])
      );
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'wifi',
    aliases: ['homewifi', 'wifibundles', 'router', 'fibre', 'broadband'],
    category: 'tools',
    desc: 'Home Wi-Fi / router / fibre plans from nearby providers',
    usage: '.wifi [carrier]',
    react: '📡',
    async execute({ m, args, prefix }) {
      const want = String(args[0] || '').toLowerCase();

      // Home plans are a separate market from mobile bundles: they are monthly
      // and installed against a router or fibre line.
      const PLANS = [
        {
          carrier: 'safaricom',
          name: 'Safaricom Home Fibre',
          emoji: '🟢',
          options: [
            { label: 'Bronze 8Mbps', price: 2900, note: 'Unlimited · 30 days' },
            { label: 'Silver 15Mbps', price: 4100, note: 'Unlimited · 30 days' },
            { label: 'Gold 40Mbps', price: 6500, note: 'Unlimited · 30 days' }
          ],
          how: '*544# → Home Fibre, or the mySafaricom app'
        },
        {
          carrier: 'airtel',
          name: 'Airtel 5G / Xstream',
          emoji: '🔴',
          options: [
            { label: '4G Smart Connect 150GB', price: 1500, note: 'Router · 30 days' },
            { label: 'Unlimited 15Mbps', price: 1999, note: '1TB FUP · 30 days' },
            { label: 'Unlimited 30Mbps', price: 2999, note: '1TB FUP · 30 days' }
          ],
          how: '*544# → Buy Bundles, or the Airtel app'
        },
        {
          carrier: 'telkom',
          name: 'Telkom 4EVA / Fibre',
          emoji: '🔵',
          options: [
            { label: '4EVA Unlimited 30 days', price: 1299, note: 'Mobile broadband' },
            { label: 'Family 135GB', price: 2500, note: 'Shareable · 30 days' }
          ],
          how: '*544# or a Telkom shop'
        }
      ];

      const shown = want && CARRIERS[want] ? PLANS.filter((p) => p.carrier === want) : PLANS;

      if (!shown.length) {
        await m.reply(
          `⚠️ No Wi-Fi plans listed for *${want}*.\n` +
            `Try: ${PLANS.map((p) => p.carrier).join(', ')}`
        );
        return;
      }

      for (const p of shown) {
        const lines = [
          ...p.options.map(
            (o) => `▸ *${o.label}*\n     ${money(o.price, 'KES')} · _${o.note}_`
          ),
          '',
          `How to order  ${p.how}`,
          `Mobile data   *${prefix}bundles ${p.carrier}*`
        ];
        await m.reply(sciFiCard(`${p.name.toUpperCase()} 📡`, lines));
      }
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'myorders',
    aliases: ['orders', 'mybundles', 'purchases', 'history'],
    category: 'tools',
    desc: 'Show your recent bundle and airtime orders',
    usage: '.myorders',
    react: '🧾',
    async execute({ m, args, prefix }) {
      // .myorders <ref> shows one order in detail
      if (args[0]) {
        const o = getOrder(args[0]);
        if (!o) {
          await m.reply(`⚠️ No order *${args[0]}*.`);
          return;
        }
        await m.reply(
          sciFiCard(`ORDER ${o.ref} ${statusEmoji[o.status] || ''}`, [
            `${CARRIERS[o.carrier]?.emoji || '📶'} *${o.carrierName}* ${o.bundleLabel}`,
            `Amount  ${money(o.total, o.currency)}`,
            `Number  ${o.phone || '—'}`,
            `Status  ${statusEmoji[o.status] || ''} ${o.status}`,
            `Placed  ${new Date(o.createdAt).toLocaleString('en-GB')}`,
            o.ussd ? `\nCode    ${o.ussd}` : '',
            o.ussd ? `Tap     tel:${encodeURIComponent(o.ussd)}` : ''
          ].filter(Boolean))
        );
        return;
      }

      const mine = ordersFor(m.sender).slice(-10).reverse();

      if (!mine.length) {
        await m.reply(
          sciFiCard('NO ORDERS YET 🧾', [
            'Buy your first bundle:',
            '',
            `  *${prefix}bundles*      browse plans`,
            `  *${prefix}buy <code>*   get a quote`,
            '',
            `Or airtime: *${prefix}airtime 100*`
          ])
        );
        return;
      }

      const lines = mine.map(
        (o) =>
          `${statusEmoji[o.status] || '•'} *${o.ref}* · ${o.carrierName} ${o.bundleLabel}\n` +
          `     ${money(o.total, o.currency)} · ${new Date(o.createdAt).toLocaleDateString('en-GB')}`
      );
      lines.push('', `Detail  *${prefix}myorders <ref>*`);

      await m.reply(sciFiCard(`YOUR ORDERS (${mine.length}) 🧾`, lines));
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'networks',
    aliases: ['carriers', 'providers', 'telcos', 'isp'],
    category: 'tools',
    desc: 'List supported networks, their USSD menus and bundle counts',
    usage: '.networks',
    react: '🌍',
    async execute({ m, prefix }) {
      const lines = carrierList();
      lines.push(
        '',
        `*USSD menus*`,
        ...CARRIER_KEYS.map((k) => `${CARRIERS[k].emoji} ${CARRIERS[k].name} → ${CARRIERS[k].ussdMenu}`),
        '',
        `Browse  *${prefix}bundles <carrier>*`,
        `Wi-Fi   *${prefix}wifi*`,
        '',
        `_Need a carrier that isn't listed? Add it in lib/bundles.js._`
      );
      await m.reply(sciFiCard('SUPPORTED NETWORKS 🌍', lines));
    }
  }
];

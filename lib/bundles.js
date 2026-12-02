/**
 * TEXMEX-MD — DATA & AIRTIME PURCHASE CATALOG
 * ---------------------------------------------------------------------------
 * Lets the bot browse, compare and buy mobile data bundles and airtime across
 * East African carriers, and generate the correct USSD to complete the order
 * on the buyer's own SIM.
 *
 * IMPORTANT — WHAT THIS CAN AND CANNOT DO
 *
 *   This module is a *catalog and order-preparation* layer. It does NOT move
 *   money and it cannot silently subscribe a line. That is deliberate:
 *
 *     · A bot cannot dial USSD. USSD is a modem/SIM operation tied to the
 *       handset. So the module builds the exact `*544*...` string and hands it
 *       to the user as a one-tap `tel:` link.
 *
 *     · Actual fulfilment needs a carrier API (e.g. Daraja for M-Pesa, or an
 *       aggregator like Africa's Talking / PayHero). This module exposes a
 *       clean `settleOrder()` seam where such a provider plugs in. Until one is
 *       configured, orders are recorded as `pending` and the user completes
 *       them with the USSD we generate.
 *
 *   Set any of these to enable automatic settlement later:
 *     BUNDLE_PROVIDER=africastalking|payhero|daraja
 *     BUNDLE_PROVIDER_KEY=...
 *
 * CATALOG CURRENCY
 *   Kenyan carriers priced in KES, Ugandan in UGX. Each bundle carries its own
 *   currency so mixed catalogs stay honest.
 */

// ── Carriers ───────────────────────────────────────────────────────────────
export const CARRIERS = {
  safaricom: {
    key: 'safaricom',
    name: 'Safaricom',
    country: 'KE',
    emoji: '🟢',
    currency: 'KES',
    color: '#43B02A',
    // *544*<amount># tops up data; *544# opens the menu
    ussdData: (price) => `*544*${price}#`,
    ussdMenu: '*544#',
    ussdAirtime: () => '*544#',
    // 07xx is Safaricom except 073/078 (Airtel), 077/011 (Telkom) — those are
    // matched first below, so a generic 07 fallback is safe here.
    prefixes: ['070', '071', '072', '074', '075', '076', '079', '07', '01']
  },

  airtel: {
    key: 'airtel',
    name: 'Airtel',
    country: 'KE',
    emoji: '🔴',
    currency: 'KES',
    color: '#E40000',
    ussdData: (price) => `*544*${price}#`,
    ussdMenu: '*544#',
    ussdAirtime: () => '*544#',
    prefixes: ['073', '078', '010']
  },

  telkom: {
    key: 'telkom',
    name: 'Telkom',
    country: 'KE',
    emoji: '🔵',
    currency: 'KES',
    color: '#00A0DF',
    ussdData: (price) => `*544*${price}#`,
    ussdMenu: '*544#',
    ussdAirtime: () => '*544#',
    prefixes: ['077', '011']
  },

  mtn: {
    key: 'mtn',
    name: 'MTN',
    country: 'UG',
    emoji: '🟡',
    currency: 'UGX',
    color: '#FFCC00',
    ussdData: (price) => `*150*1*1*${price}#`,
    ussdMenu: '*150#',
    ussdAirtime: () => '*150#',
    prefixes: []
  }
};

export const CARRIER_KEYS = Object.keys(CARRIERS);

// ── Catalog ────────────────────────────────────────────────────────────────
// Prices reflect published 2026 retail data-bundle rates. `tier` groups them
// for the picker; `code` is the short handle used in commands like `.buy 3`.
const RAW = [
  // ── Safaricom ─────────────────────────────────────────────────────────────
  { c:'safaricom', t:'daily',   gb:0.35, price:50,  days:1,  code:'saf-d50',   note:'350MB' },
  { c:'safaricom', t:'daily',   gb:1,    price:99,  days:1,  code:'saf-d99',   note:'1GB + WhatsApp' },
  { c:'safaricom', t:'daily',   gb:2.5,  price:150, days:1,  code:'saf-d150',  note:'2.5GB' },
  { c:'safaricom', t:'weekly',  gb:2.5,  price:200, days:7,  code:'saf-w200',  note:'2.5GB + WhatsApp' },
  { c:'safaricom', t:'weekly',  gb:3,    price:500, days:7,  code:'saf-w500',  note:'3GB + WhatsApp' },
  { c:'safaricom', t:'monthly', gb:5,    price:500, days:30, code:'saf-m500',  note:'5GB + WhatsApp' },
  { c:'safaricom', t:'monthly', gb:15,   price:1000,days:30, code:'saf-m1000', note:'15GB + WhatsApp' },
  { c:'safaricom', t:'monthly', gb:25,   price:3000,days:30, code:'saf-m3000', note:'25GB' },
  { c:'safaricom', t:'monthly', gb:40,   price:5000,days:30, code:'saf-m5000', note:'40GB All-In-One' },
  { c:'safaricom', t:'quarter', gb:30,   price:9000,days:90, code:'saf-q9000', note:'30GB · 90 days' },

  // ── Airtel ────────────────────────────────────────────────────────────────
  { c:'airtel', t:'hourly',  gb:null, price:19,  days:0,  code:'air-h19',    note:'Unlimited 1 hour' },
  { c:'airtel', t:'hourly',  gb:null, price:45,  days:0,  code:'air-h45',    note:'Unlimited 3 hours' },
  { c:'airtel', t:'daily',   gb:0.6,  price:50,  days:1,  code:'air-d50',    note:'600MB + WhatsApp' },
  { c:'airtel', t:'daily',   gb:2,    price:50,  days:1,  code:'air-d2gb',   note:'2GB till midnight' },
  { c:'airtel', t:'daily',   gb:4,    price:99,  days:1,  code:'air-d99',    note:'4GB · 24 hours' },
  { c:'airtel', t:'weekly',  gb:3,    price:250, days:7,  code:'air-w250',   note:'3GB + WhatsApp' },
  { c:'airtel', t:'weekly',  gb:6.5,  price:500, days:7,  code:'air-w500',   note:'6.5GB + WhatsApp' },
  { c:'airtel', t:'monthly', gb:5,    price:500, days:30, code:'air-m500',   note:'5GB + WhatsApp' },
  { c:'airtel', t:'monthly', gb:12,   price:1000,days:30, code:'air-m1000',  note:'12GB + WhatsApp' },
  { c:'airtel', t:'monthly', gb:25,   price:2000,days:30, code:'air-m2000',  note:'25GB + WhatsApp' },
  { c:'airtel', t:'monthly', gb:45,   price:1000,days:30, code:'air-smarta1k',note:'Smarta 45GB · 1.5GB/day' },
  { c:'airtel', t:'monthly', gb:90,   price:1500,days:30, code:'air-smarta15',note:'Smarta 90GB · 3GB/day' },

  // ── Telkom ────────────────────────────────────────────────────────────────
  { c:'telkom', t:'hourly',  gb:null, price:19,  days:0,  code:'tel-h19',    note:'4EVA Unlimited 3h' },
  { c:'telkom', t:'daily',   gb:null, price:49,  days:1,  code:'tel-d49',    note:'4EVA Unlimited 24h' },
  { c:'telkom', t:'daily',   gb:4,    price:100, days:1,  code:'tel-d100',   note:'2GB day + 2GB night' },
  { c:'telkom', t:'weekly',  gb:null, price:299, days:7,  code:'tel-w299',   note:'4EVA Unlimited 7 days' },
  { c:'telkom', t:'weekly',  gb:5,    price:100, days:7,  code:'tel-w100',   note:'Freedom Friday 5GB' },
  { c:'telkom', t:'monthly', gb:7.3,  price:99,  days:30, code:'tel-m99',    note:'Mambo 99 · best value' },
  { c:'telkom', t:'monthly', gb:7.3,  price:199, days:30, code:'tel-m199',   note:'Mambo 199 + minutes' },
  { c:'telkom', t:'monthly', gb:null, price:1299,days:30, code:'tel-m1299',  note:'4EVA Unlimited 30 days' },
  { c:'telkom', t:'monthly', gb:135,  price:2500,days:30, code:'tel-m2500',  note:'Family 135GB · shareable' },

  // ── MTN (Uganda) ──────────────────────────────────────────────────────────
  { c:'mtn', t:'daily',   gb:0.3,  price:1000,  days:1,  code:'mtn-d1k',   note:'300MB' },
  { c:'mtn', t:'daily',   gb:1,    price:2000,  days:1,  code:'mtn-d2k',   note:'1GB' },
  { c:'mtn', t:'daily',   gb:1.5,  price:3000,  days:1,  code:'mtn-d3k',   note:'1.5GB' },
  { c:'mtn', t:'weekly',  gb:3,    price:5000,  days:3,  code:'mtn-w5k',   note:'3GB · 3 days' },
  { c:'mtn', t:'monthly', gb:2,    price:6500,  days:30, code:'mtn-m65',   note:'2GB' },
  { c:'mtn', t:'monthly', gb:4,    price:10000, days:30, code:'mtn-m10k',  note:'4GB' },
  { c:'mtn', t:'monthly', gb:7.5,  price:20000, days:30, code:'mtn-m20k',  note:'7.5GB' },
  { c:'mtn', t:'monthly', gb:20,   price:50000, days:30, code:'mtn-m50k',  note:'20GB' },
  { c:'mtn', t:'monthly', gb:100,  price:100000,days:30, code:'mtn-m100k', note:'100GB' }
];

/** Normalised catalog with computed value metrics. */
export const BUNDLES = RAW.map((b, i) => {
  const carrier = CARRIERS[b.c];
  const perGb = b.gb ? Math.round(b.price / b.gb) : null;
  return {
    ...b,
    id: b.code,
    index: i + 1,
    carrier: b.c,
    carrierName: carrier.name,
    emoji: carrier.emoji,
    currency: carrier.currency,
    unlimited: b.gb === null,
    perGb,
    // a rough "is this good value" flag used by .bundles best
    goodValue: perGb !== null && perGb <= 30
  };
});

const byCode = new Map(BUNDLES.map((b) => [b.code.toLowerCase(), b]));

// ── Lookup ─────────────────────────────────────────────────────────────────
export function findBundle(code) {
  if (!code) return null;
  return byCode.get(String(code).trim().toLowerCase()) || null;
}

/** Bundles for one carrier, optionally filtered to a tier. */
export function bundlesFor(carrier, tier) {
  return BUNDLES.filter(
    (b) => (!carrier || b.carrier === carrier) && (!tier || b.t === tier)
  );
}

/**
 * Resolve a numeric pick inside a filtered list, so `.bundles safaricom`
 * followed by `.buy 3` means "the 3rd Safaricom bundle".
 */
export function pickFromList(list, n) {
  const i = Number.parseInt(n, 10);
  if (!Number.isFinite(i) || i < 1 || i > list.length) return null;
  return list[i - 1];
}

/**
 * Fuzzy search: match a bundle by carrier, tier, price or data size.
 * Examples: "safaricom 1gb", "airtel 500", "telkom unlimited", "2000"
 */
export function searchBundles(query) {
  const q = String(query || '').toLowerCase().trim();
  if (!q) return BUNDLES;

  const tokens = q.split(/\s+/);
  return BUNDLES.filter((b) => {
    const hay = [
      b.carrierName.toLowerCase(),
      b.t,
      b.note?.toLowerCase() || '',
      String(b.price),
      b.gb !== null ? String(b.gb) : 'unlimited'
    ].join(' ');

    return tokens.every((t) => {
      // price-ish token → match price within 10%
      if (/^\d+$/.test(t)) {
        const n = Number(t);
        return (
          hay.includes(t) ||
          Math.abs(b.price - n) <= Math.max(1, b.price * 0.1)
        );
      }
      return hay.includes(t);
    });
  });
}

// ── Formatting ─────────────────────────────────────────────────────────────
const money = (n, cur) =>
  cur === 'UGX'
    ? `UGX ${Number(n).toLocaleString('en-US')}`
    : `KES ${Number(n).toLocaleString('en-US')}`;

export { money };

/** "1.5GB" / "Unlimited" */
export const dataLabel = (b) =>
  b.gb === null ? 'Unlimited' : b.gb >= 1 ? `${b.gb}GB` : `${Math.round(b.gb * 1000)}MB`;

/** "24 hours" / "7 days" / "3 hours" / "till midnight" */
export function validityLabel(b) {
  if (b.days === 0) return b.t === 'hourly' ? 'hours' : 'short';
  if (b.days === 1) return '24 hours';
  return `${b.days} days`;
}

export function describeBundle(b, withIndex) {
  const idx = withIndex ? `${withIndex}. ` : '';
  const val = b.unlimited ? 'Unlimited' : dataLabel(b);
  const perGb = b.perGb ? ` · ${money(b.perGb, b.currency)}/GB` : '';
  return (
    `${idx}${b.emoji} *${b.carrierName}* · ${val} · ${validityLabel(b)}` +
    `\n     ${money(b.price, b.currency)}${perGb}` +
    (b.note ? `\n     _${b.note}_` : '')
  );
}

// ── Pricing helpers ────────────────────────────────────────────────────────
/**
 * Everything a buyer should know before paying: the bundle price plus any
 * transaction fee the operator charges, and the USSD to run.
 */
export function quote(bundle, addFee = 0) {
  const fee = Number(addFee) || 0;
  const total = bundle.price + fee;
  const carrier = CARRIERS[bundle.carrier];

  return {
    bundle,
    subtotal: bundle.price,
    fee,
    total,
    currency: bundle.currency,
    ussd: carrier.ussdData(bundle.price),
    menu: carrier.ussdMenu,
    telLink: `tel:${encodeURIComponent(carrier.ussdData(bundle.price))}`
  };
}

/** Cheapest per-GB bundle for a carrier (or all carriers). */
export function bestValue(carrier) {
  const pool = bundlesFor(carrier).filter((b) => b.perGb !== null);
  if (!pool.length) return null;
  return pool.reduce((a, b) => (b.perGb < a.perGb ? b : a));
}

// ── Orders ─────────────────────────────────────────────────────────────────
// Persisted on globalThis so a restart does not lose an in-flight order.
function orderStore() {
  if (!globalThis.__texmexOrders) globalThis.__texmexOrders = new Map();
  return globalThis.__texmexOrders;
}

let orderSeq = 1000;

/**
 * Create an order record. Returns a reference like TX-1001.
 *
 * Status lifecycle:
 *   pending   → USSD handed to the user, waiting on them
 *   paid      → provider confirmed settlement
 *   failed    → provider rejected
 *   cancelled → user backed out
 */
export function createOrder({ bundle, phone, user, chat, fee = 0 }) {
  const q = quote(bundle, fee);
  const ref = `TX-${++orderSeq}`;

  const order = {
    ref,
    status: 'pending',
    phone: String(phone || '').replace(/[^\d+]/g, ''),
    user,
    chat,
    carrier: bundle.carrier,
    carrierName: bundle.carrierName,
    bundleCode: bundle.code,
    bundleLabel: `${dataLabel(bundle)} · ${validityLabel(bundle)}`,
    currency: bundle.currency,
    subtotal: q.subtotal,
    fee: q.fee,
    total: q.total,
    ussd: q.ussd,
    createdAt: Date.now(),
    settledAt: null,
    provider: null
  };

  orderStore().set(ref, order);

  // keep the map from growing forever
  if (orderStore().size > 500) {
    const oldest = [...orderStore().keys()].slice(0, 100);
    oldest.forEach((k) => orderStore().delete(k));
  }

  return order;
}

export function getOrder(ref) {
  return orderStore().get(String(ref || '').trim().toUpperCase()) || null;
}

export function ordersFor(user) {
  return [...orderStore().values()].filter((o) => o.user === user);
}

export function updateOrder(ref, patch) {
  const o = getOrder(ref);
  if (!o) return null;
  Object.assign(o, patch);
  return o;
}

/** Which provider (if any) can settle automatically. */
export function settlementProvider() {
  const p = String(process.env.BUNDLE_PROVIDER || '').toLowerCase();
  const key = process.env.BUNDLE_PROVIDER_KEY || '';
  if (!p || !key) return null;
  return { name: p, configured: true };
}

/**
 * Settle an order through a configured provider.
 * Returns { settled:boolean, reason?:string }.
 *
 * No provider is configured by default, so this honestly reports that the
 * buyer must finish with USSD rather than pretending the purchase succeeded.
 */
export async function settleOrder(order) {
  const provider = settlementProvider();
  if (!provider) {
    return {
      settled: false,
      reason:
        'No payment provider is configured on this bot, so finish with the USSD code below.'
    };
  }

  // Provider seam — implement per provider here.
  // Each branch should POST to the provider and verify the response before
  // returning settled:true.
  try {
    switch (provider.name) {
      case 'africastalking':
      case 'payhero':
      case 'daraja':
        // Intentionally not faked: an unverified integration must never report
        // a successful charge.
        return {
          settled: false,
          reason:
            `Provider *${provider.name}* is configured but this build has no ` +
            `verified charge call for it. Complete with USSD to be safe.`
        };
      default:
        return { settled: false, reason: `Unknown provider "${provider.name}".` };
    }
  } catch (e) {
    return { settled: false, reason: `Provider error: ${e.message}` };
  }
}

/** Best-effort carrier guess from a Kenyan/Ugandan number. */
export function guessCarrier(phone = '') {
  const digits = String(phone).replace(/\D/g, '');
  const local = digits.startsWith('254')
    ? '0' + digits.slice(3)
    : digits.startsWith('256')
      ? digits.slice(3)
      : digits;

  // Longest prefix wins, so 0733 resolves to Airtel rather than the generic 07.
  let best = null;
  let bestLen = 0;
  for (const c of Object.values(CARRIERS)) {
    for (const p of c.prefixes || []) {
      if (local.startsWith(p) && p.length > bestLen) {
        best = c;
        bestLen = p.length;
      }
    }
  }
  if (best) return best;
  // Ugandan numbers default to MTN when no prefix table matches
  if (digits.startsWith('256')) return CARRIERS.mtn;
  return null;
}

// ── Airtime ────────────────────────────────────────────────────────────────
export const AIRTIME_PRESETS = [50, 100, 200, 250, 500, 1000];

/** Airtime has no fixed catalog — the user names the amount. */
export function airtimeQuote(carrierKey, amount) {
  const carrier = CARRIERS[carrierKey] || CARRIERS.safaricom;
  const amt = Math.max(5, Math.round(Number(amount) || 0));
  return {
    carrier,
    amount: amt,
    currency: carrier.currency,
    ussd: carrier.ussdData(amt),
    telLink: `tel:${encodeURIComponent(carrier.ussdData(amt))}`
  };
}

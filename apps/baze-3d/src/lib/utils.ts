// Tiny math + DOM helpers shared across the room.
export const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T | null =>
  r.querySelector(s) as T | null;

export const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T[] =>
  [...r.querySelectorAll(s)] as T[];

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
export const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

/**
 * FIX (was a crash): the original called hexToRgb(m.bg1/m.bg2/m.bg3) but MOODS
 * only ever defined `bg: [a,b,c]` — so this threw on `undefined.slice(1)` and
 * killed the whole script before init. Accept either shape, never throw.
 */
export const hexToRgb = (h?: string): [number, number, number] => {
  if (typeof h !== 'string') return [0, 0, 0];
  const hex = h.replace('#', '').trim();
  if (hex.length !== 3 && hex.length !== 6) return [0, 0, 0];
  const full =
    hex.length === 3
      ? hex
          .split('')
          .map((c) => c + c)
          .join('')
      : hex;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export const withAlpha = (hex: string, alpha: string) => `${hex}${alpha}`;

/** localStorage that never throws (private mode, quota, SSR). */
export const storage = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* ignore */
    }
  },
};

export const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

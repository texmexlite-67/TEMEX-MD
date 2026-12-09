import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import type { Member, ThemeState, AccentKey } from '../types';
import { MEMBERS, ACCENTS, COMMUNITY } from '../data';

const THEME_KEY = 'nodewave.theme';
const ROSTER_KEY = 'nodewave.roster';
const INVITE_KEY = 'nodewave.invite';
const MAX_GLOW = 1.4;

const DEFAULT_THEME: ThemeState = {
  mode: 'dark',
  accent: 'emerald',
  radius: 'soft',
  density: 'cozy',
  glow: 0.6,
  motion: true,
};

const RADIUS: Record<ThemeState['radius'], string> = {
  sharp: '6px',
  soft: '16px',
  pill: '26px',
};

const DENSITY: Record<ThemeState['density'], string> = {
  compact: '0.8',
  cozy: '1',
};

type Toast = { id: number; msg: string; kind: 'ok' | 'err' };

export interface Channel {
  id: string;
  name: string;
  url: string;
  createdAt: string;
  createdBy: string;
}

export type ReactionMap = Record<string, Record<string, number>>;

interface Store {
  theme: ThemeState;
  setTheme: (patch: Partial<ThemeState>) => void;
  resetTheme: () => void;

  roster: Member[];
  addMember: (m: Member) => void;

  inviteUrl: string;
  setInviteUrl: (url: string) => Promise<{ ok: boolean; error?: string }>;
  resetInviteUrl: () => Promise<void>;

  channels: Channel[];
  reactions: ReactionMap;
  canCreate: boolean;
  reloadChannels: () => Promise<void>;
  addChannel: (name: string, url: string) => Promise<{ ok: boolean; error?: string }>;
  removeChannel: (id: string) => Promise<{ ok: boolean; error?: string }>;
  react: (id: string, emoji: string) => Promise<{ ok: boolean; error?: string }>;

  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;

  activeMember: Member | null;
  openMember: (m: Member | null) => void;

  formOpen: boolean;
  setFormOpen: (v: boolean) => void;

  tunerOpen: boolean;
  setTunerOpen: (v: boolean) => void;

  toasts: Toast[];
  toast: (msg: string, kind?: 'ok' | 'err') => void;
  dismiss: (id: number) => void;
}

const Ctx = createContext<Store | null>(null);

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) } as T;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeState>(() =>
    load<ThemeState>(THEME_KEY, DEFAULT_THEME)
  );

  const [roster, setRoster] = useState<Member[]>(() => {
    try {
      const raw = localStorage.getItem(ROSTER_KEY);
      if (!raw) return MEMBERS;
      const extra = JSON.parse(raw) as Member[];
      return Array.isArray(extra) && extra.length ? [...MEMBERS, ...extra] : MEMBERS;
    } catch {
      return MEMBERS;
    }
  });

  const [inviteUrl, setInviteUrlState] = useState<string>(() => {
    try {
      return localStorage.getItem(INVITE_KEY) || COMMUNITY.inviteUrl;
    } catch {
      return COMMUNITY.inviteUrl;
    }
  });

  const [channels, setChannels] = useState<Channel[]>([]);
  const [reactions, setReactions] = useState<ReactionMap>({});
  const [canCreate, setCanCreate] = useState(false);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [activeMember, openMember] = useState<Member | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [tunerOpen, setTunerOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  /* ── apply theme to the document ── */
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme.mode);
    root.setAttribute('data-motion', theme.motion ? 'on' : 'off');
    root.style.setProperty('--radius', RADIUS[theme.radius]);
    root.style.setProperty('--density', DENSITY[theme.density]);
    root.style.setProperty('--glow', String(theme.glow));

    const a = ACCENTS[theme.accent] ?? ACCENTS.emerald;
    root.style.setProperty('--accent', a.accent);
    root.style.setProperty('--accent-2', a.accent2);
    root.style.setProperty('--on-accent', a.on);

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme.mode === 'dark' ? '#050b09' : '#f3f7f4');

    try {
      localStorage.setItem(THEME_KEY, JSON.stringify(theme));
    } catch {
      /* storage is optional */
    }
  }, [theme]);

  const setTheme = useCallback((patch: Partial<ThemeState>) => {
    setThemeState((t) => ({ ...t, ...patch }));
  }, []);

  const resetTheme = useCallback(() => setThemeState(DEFAULT_THEME), []);

  const toast = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, msg, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 4000);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addMember = useCallback(
    (m: Member) => {
      setRoster((prev) => {
        const next = [...prev, m];
        try {
          localStorage.setItem(ROSTER_KEY, JSON.stringify(next.slice(MEMBERS.length)));
        } catch {
          /* ignore */
        }
        return next;
      });
      toast(`${m.name} added to the roster`);
    },
    [toast]
  );

  // optimistic save — rolls back if the server rejects it
  const setInviteUrl = useCallback(async (url: string): Promise<{ ok: boolean; error?: string }> => {
    const clean = String(url || '').trim();
    const previous = inviteUrl;
    setInviteUrlState(clean);
    try {
      const r = await fetch('/api/invite', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: clean })
      });
      const d = await r.json();
      if (!r.ok || !d.ok) {
        setInviteUrlState(previous);
        return { ok: false, error: d.error || 'could not save the link' };
      }
      setInviteUrlState(d.url ?? clean);
      try {
        localStorage.setItem(INVITE_KEY, d.url ?? clean);
      } catch {
        /* cache only */
      }
      return { ok: true };
    } catch (e) {
      setInviteUrlState(previous);
      return { ok: false, error: 'server unreachable — link not saved' };
    }
  }, [inviteUrl]);

  const resetInviteUrl = useCallback(async () => {
    const previous = inviteUrl;
    setInviteUrlState('');
    try {
      const r = await fetch('/api/invite', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: '' })
      });
      if (!r.ok) throw new Error('failed');
      try {
        localStorage.removeItem(INVITE_KEY);
      } catch {
        /* ignore */
      }
    } catch {
      setInviteUrlState(previous);
    }
  }, [inviteUrl]);

  // hydrate from the server once on mount; localStorage is only a cache
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await fetch('/api/invite');
        const d = await r.json();
        if (alive && d?.ok && typeof d.url === 'string' && d.url) {
          setInviteUrlState(d.url);
          try {
            localStorage.setItem(INVITE_KEY, d.url);
          } catch {
            /* ignore */
          }
        }
      } catch {
        /* offline → keep whatever the cache had */
      }
    })();
    return () => { alive = false; };
  }, []);

  const reloadChannels = useCallback(async () => {
    try {
      const r = await fetch('/api/channels');
      const d = await r.json();
      if (d?.ok) {
        setChannels(Array.isArray(d.channels) ? d.channels : []);
        setReactions(d.reactions || {});
        setCanCreate(Boolean(d.canCreate));
      }
    } catch {
      /* offline — leave the list as-is */
    }
  }, []);

  const addChannel = useCallback(async (name: string, url: string) => {
    try {
      const r = await fetch('/api/channels', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, url })
      });
      const d = await r.json();
      if (!r.ok || !d.ok) return { ok: false, error: d.error || 'could not add the channel' };
      setChannels(Array.isArray(d.channels) ? d.channels : []);
      return { ok: true };
    } catch {
      return { ok: false, error: 'server unreachable' };
    }
  }, []);

  const removeChannel = useCallback(async (id: string) => {
    try {
      const r = await fetch(`/api/channels/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const d = await r.json();
      if (!r.ok || !d.ok) return { ok: false, error: d.error || 'could not remove it' };
      setChannels(Array.isArray(d.channels) ? d.channels : []);
      return { ok: true };
    } catch {
      return { ok: false, error: 'server unreachable' };
    }
  }, []);

  const react = useCallback(async (id: string, emoji: string) => {
    // optimistic bump, reconciled with the server tally
    setReactions((prev) => {
      const tally = { ...(prev[id] || {}) };
      tally[emoji] = (Number(tally[emoji]) || 0) + 1;
      return { ...prev, [id]: tally };
    });
    try {
      const r = await fetch(`/api/channels/${encodeURIComponent(id)}/react`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ emoji })
      });
      const d = await r.json();
      if (!r.ok || !d.ok) return { ok: false, error: d.error };
      if (d.reactions) setReactions(d.reactions);
      return { ok: true };
    } catch {
      return { ok: false, error: 'server unreachable' };
    }
  }, []);

  useEffect(() => {
    reloadChannels();
  }, [reloadChannels]);

  /* ── global shortcuts ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (typing) return;

      if (e.key === 'Escape') {
        setPaletteOpen(false);
        openMember(null);
        setFormOpen(false);
        setTunerOpen(false);
      }
      if (e.key.toLowerCase() === 't') {
        e.preventDefault();
        setTunerOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const value = useMemo<Store>(
    () => ({
      theme,
      setTheme,
      resetTheme,
      roster,
      addMember,
      inviteUrl,
      setInviteUrl,
      resetInviteUrl,
      channels,
      reactions,
      canCreate,
      reloadChannels,
      addChannel,
      removeChannel,
      react,
      paletteOpen,
      setPaletteOpen,
      activeMember,
      openMember,
      formOpen,
      setFormOpen,
      tunerOpen,
      setTunerOpen,
      toasts,
      toast,
      dismiss,
    }),
    [
      theme,
      setTheme,
      resetTheme,
      roster,
      addMember,
      inviteUrl,
      setInviteUrl,
      resetInviteUrl,
      channels,
      reactions,
      canCreate,
      reloadChannels,
      addChannel,
      removeChannel,
      react,
      paletteOpen,
      activeMember,
      formOpen,
      tunerOpen,
      toasts,
      toast,
      dismiss,
    ]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore must be used inside <StoreProvider>');
  return v;
}

export { MAX_GLOW, DEFAULT_THEME };
export type { AccentKey };

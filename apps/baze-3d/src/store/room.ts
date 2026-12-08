import { storage } from '../lib/utils';
import { getMood, MoodId } from '../lib/moods';

export interface Member {
  id: string;
  name: string;
  emoji: string;
}

export interface HistoryEntry {
  t: number;
  mood: MoodId;
}

export type Quality = 'ultra' | 'high' | 'balanced' | 'battery';

export interface Settings {
  quality: Quality;
  particles: number;
  dpr: number;
  glow: number;
  warp: number;
  orbit: boolean;
  wire: boolean;
  freeze: boolean;
  hud: boolean;
  sound: boolean;
}

export interface RoomState {
  group: string;
  members: Member[];
  checkins: Record<string, MoodId>;
  history: HistoryEntry[];
  me: string;
  mood: MoodId;
  selected: string | null;
  checkinDate: string;
  settings: Settings;
}

export const KEY = 'baze3d.v1';

export const DEFAULT_MEMBERS: Member[] = [
  { id: 'm1', name: 'Kevo', emoji: '🎧' },
  { id: 'm2', name: 'Wanjiku', emoji: '🌙' },
  { id: 'm3', name: 'Brian', emoji: '🍿' },
  { id: 'm4', name: 'Shiro', emoji: '✨' },
  { id: 'm5', name: 'Denno', emoji: '🔥' },
  { id: 'm6', name: 'Njoro', emoji: '🛋️' },
];

export const DEFAULT_SETTINGS: Settings = {
  quality: 'high',
  particles: 900,
  dpr: 1.5,
  glow: 1,
  warp: 1,
  orbit: true,
  wire: true,
  freeze: false,
  hud: false,
  sound: false,
};

export const todayKey = () => new Date().toISOString().slice(0, 10);

export const initialState = (): RoomState => ({
  group: 'The Baze',
  members: DEFAULT_MEMBERS.map((m) => ({ ...m })),
  checkins: {},
  history: [],
  me: DEFAULT_MEMBERS[0].id,
  mood: 'chill',
  selected: null,
  checkinDate: todayKey(),
  settings: { ...DEFAULT_SETTINGS },
});

export function save(state: RoomState) {
  storage.set(
    KEY,
    JSON.stringify({
      group: state.group,
      members: state.members,
      checkins: state.checkins,
      history: state.history,
      me: state.me,
      mood: state.mood,
      settings: state.settings,
      checkinDate: state.checkinDate,
    }),
  );
}

/** Load persisted room, or null when there is nothing valid stored. */
export function load(): RoomState | null {
  const raw = storage.get(KEY);
  if (!raw) return null;
  try {
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return null;
    const base = initialState();
    const next: RoomState = {
      ...base,
      group: typeof d.group === 'string' && d.group.trim() ? d.group : base.group,
      members: Array.isArray(d.members) && d.members.length ? d.members : base.members,
      checkins: d.checkins && typeof d.checkins === 'object' ? d.checkins : {},
      history: Array.isArray(d.history) ? d.history : [],
      me: typeof d.me === 'string' ? d.me : base.me,
      mood: (d.mood as MoodId) ?? base.mood,
      selected: null,
      settings: { ...DEFAULT_SETTINGS, ...(d.settings ?? {}) },
      checkinDate: d.checkinDate ?? todayKey(),
    };
    // daily reset: yesterday's moods should not colour today's room
    if (next.checkinDate !== todayKey()) {
      next.checkins = {};
      next.checkinDate = todayKey();
    }
    // guard: `me` must point at somebody who still exists
    if (!next.members.some((m) => m.id === next.me)) next.me = next.members[0]?.id ?? 'm1';
    return next;
  } catch {
    return null;
  }
}

export interface CrewStats {
  cast: Record<string, number>;
  total: number;
  checked: number;
  of: number;
  dominant: MoodId;
  avgEnergy: number;
  spread: number;
}

export function crewStats(state: RoomState): CrewStats {
  const ids = state.members.map((m) => m.id);
  const cast: Record<string, number> = {};
  ids.forEach((id) => {
    const m = state.checkins[id];
    if (m) cast[m] = (cast[m] || 0) + 1;
  });
  const total = Object.values(cast).reduce((a, b) => a + b, 0);
  let dominant: MoodId = state.mood;
  let best = -1;
  for (const k in cast) {
    if (cast[k] > best) {
      best = cast[k];
      dominant = k as MoodId;
    }
  }
  const avgEnergy = total
    ? Object.entries(cast).reduce((a, [k, v]) => a + v * getMood(k).energy, 0) / total
    : getMood(state.mood).energy;
  return { cast, total, checked: total, of: ids.length, dominant, avgEnergy, spread: Object.keys(cast).length };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  RoomState, Settings, crewStats, initialState, load, save, todayKey, CrewStats,
} from '../store/room';
import { getMood, MoodId } from '../lib/moods';

export interface Toast {
  id: number;
  text: string;
}

export function useRoom() {
  const [state, setState] = useState<RoomState>(() => load() ?? initialState());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  // persist on every change
  useEffect(() => {
    save(state);
  }, [state]);

  // daily rollover check (a tab left open past midnight)
  useEffect(() => {
    const i = setInterval(() => {
      setState((s) => {
        const k = todayKey();
        if (s.checkinDate === k) return s;
        return { ...s, checkins: {}, checkinDate: k };
      });
    }, 60_000);
    return () => clearInterval(i);
  }, []);

  const toast = useCallback((text: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400);
  }, []);

  const patch = useCallback((p: Partial<RoomState> | ((s: RoomState) => Partial<RoomState>)) => {
    setState((s) => ({ ...s, ...(typeof p === 'function' ? p(s) : p) }));
  }, []);

  const setSettings = useCallback((p: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...p } }));
  }, []);

  const checkIn = useCallback((id: MoodId) => {
    setState((s) => {
      const history = [...s.history, { t: Date.now(), mood: id }].slice(-240);
      return {
        ...s,
        mood: id,
        checkins: { ...s.checkins, [s.me]: id },
        history,
        selected: s.selected === s.me ? null : s.selected,
      };
    });
  }, []);

  const selectMember = useCallback((id: string | null) => {
    setState((s) => ({ ...s, selected: s.selected === id ? null : id }));
  }, []);

  const addMember = useCallback((name: string, emoji: string) => {
    setState((s) => ({
      ...s,
      members: [...s.members, { id: `m${Date.now()}`, name, emoji }],
    }));
  }, []);

  const removeMember = useCallback((id: string) => {
    setState((s) => {
      const members = s.members.filter((m) => m.id !== id);
      if (!members.length) return s;
      const checkins = { ...s.checkins };
      delete checkins[id];
      return {
        ...s,
        members,
        checkins,
        me: s.me === id ? members[0].id : s.me,
        selected: s.selected === id ? null : s.selected,
      };
    });
  }, []);

  const stats: CrewStats = crewStats(state);
  const effectiveMood: MoodId = state.selected && state.checkins[state.selected]
    ? state.checkins[state.selected]
    : state.mood;

  return {
    state, stats, effectiveMood, toasts,
    toast, patch, setSettings, checkIn, selectMember, addMember, removeMember,
    moodOf: (id: string) => (state.checkins[id] ? getMood(state.checkins[id]) : null),
  };
}

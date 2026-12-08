export type MoodId = 'chill' | 'hype' | 'deep' | 'nostalgia' | 'sleepy' | 'giggle' | 'lowkey';

export interface Mood {
  id: MoodId;
  name: string;
  emoji: string;
  tag: string;
  /** [background deep, background mid, accent glow] */
  bg: [string, string, string];
  accent: string;
  speed: number;
  energy: number;
  chord: [number, number, number, number];
  cut: number;
  lfo: number;
  text: string;
}

export const MOODS: Mood[] = [
  {
    id: 'chill', name: 'Chill', emoji: '🌊', tag: 'sea breeze, low tempo',
    bg: ['#07131f', '#0d2b3a', '#19c7a8'], accent: '#3fe3c4', speed: 0.6, energy: 0.5,
    chord: [110, 164.81, 220, 329.63], cut: 1100, lfo: 0.07,
    text: 'the room breathes slow and nobody is rushing anything',
  },
  {
    id: 'hype', name: 'Hype', emoji: '🔥', tag: 'volume up, chaos allowed',
    bg: ['#1a0710', '#3a0d1f', '#ff4d3d'], accent: '#ff7a45', speed: 1.9, energy: 0.95,
    chord: [146.83, 220, 293.66, 440], cut: 2400, lfo: 0.22,
    text: 'the energy is already loud before anyone speaks',
  },
  {
    id: 'deep', name: 'Deep Talk', emoji: '🌌', tag: '3am truths, zero judgement',
    bg: ['#0a0718', '#1b1140', '#7b5cff'], accent: '#9b7bff', speed: 0.45, energy: 0.35,
    chord: [98, 146.83, 196, 246.94], cut: 820, lfo: 0.05,
    text: 'words come slower and they land heavier',
  },
  {
    id: 'nostalgia', name: 'Nostalgia', emoji: '📼', tag: 'old photos, old jokes, old us',
    bg: ['#1a0f08', '#3a2210', '#ff9e5e'], accent: '#ffb27a', speed: 0.7, energy: 0.5,
    chord: [130.81, 196, 261.63, 392], cut: 1400, lfo: 0.09,
    text: 'everything smells like a screenshot from two years ago',
  },
  {
    id: 'sleepy', name: 'Sleepy', emoji: '😴', tag: 'half asleep, still here',
    bg: ['#060a18', '#131b3a', '#7f8cff'], accent: '#8f9bff', speed: 0.25, energy: 0.2,
    chord: [87.31, 130.81, 174.61, 220], cut: 640, lfo: 0.04,
    text: 'lights are low, replies are slower, nobody is leaving',
  },
  {
    id: 'giggle', name: 'Giggle', emoji: '😂', tag: 'nothing serious allowed',
    bg: ['#0a1408', '#20300f', '#b6ff4d'], accent: '#c6ff5e', speed: 1.4, energy: 0.8,
    chord: [164.81, 246.94, 329.63, 493.88], cut: 2000, lfo: 0.17,
    text: 'one meme away from the whole chat derailing',
  },
  {
    id: 'lowkey', name: 'Lowkey', emoji: '🫥', tag: 'lurking, no pressure',
    bg: ['#0b0d0e', '#1c2224', '#8aa29a'], accent: '#9fb8ae', speed: 0.35, energy: 0.3,
    chord: [103.83, 155.56, 207.65, 261.63], cut: 950, lfo: 0.06,
    text: 'everyone is online, nobody is typing — comfortable silence',
  },
];

const FALLBACK = MOODS[0];

export const getMood = (id: string): Mood =>
  MOODS.find((m) => m.id === id) ?? FALLBACK;

/** Convenience: the three named colours the renderer wants. */
export const moodPalette = (m: Mood) => ({
  accent: m.accent,
  bg1: m.bg[0],
  bg2: m.bg[1],
  bg3: m.bg[2],
});

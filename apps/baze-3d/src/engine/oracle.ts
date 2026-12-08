import { clamp } from '../lib/utils';
import { getMood, MoodId } from '../lib/moods';
import { crewStats, RoomState } from '../store/room';

const VIBES: Record<string, string[]> = {
  chill: ['It is a low-tempo night and the group is actually calm — rare, protect it.'],
  hype: ['Somebody already dropped a clip and now the chat is ungovernable.'],
  deep: ['Everybody is typing long paragraphs. This is the 3am slot.'],
  nostalgia: ['Someone scrolled back far enough to find 2021. Proceed carefully.'],
  sleepy: ['Half the crew is horizontal. Keep the volume where it is.'],
  giggle: ['Three memes deep and no one has said anything real yet.'],
  lowkey: ['Everyone online, nobody talking. Comfortable, not awkward.'],
};

export const PLANS: Record<string, [string, string][]> = {
  chill: [
    ['Sofa sync', 'Someone plays a 40-min mix, everyone reacts with one emoji only'],
    ['No-topic room', 'Voice note chain: say the last good thing that happened'],
    ['Slow scroll', 'Share one photo you never sent anyone'],
  ],
  hype: [
    ['Snippet court', '45 seconds each, best bar or best clip wins the pin'],
    ['Rapid roast', 'Two minutes, no repeating a joke, then it is closed'],
    ['Who said it', 'Pull old quotes, guess the author'],
  ],
  deep: [
    ['One question', 'Each person answers: what are you actually working toward?'],
    ['No-advice rule', 'Vent for 5 minutes, replies must be feelings only'],
    ['Check-in round', 'Honest score out of 10 for the week, no explanation needed'],
  ],
  nostalgia: [
    ['Scroll to 2021', 'Pick one chat moment and retell it wrong on purpose'],
    ['Old voice notes', 'Reply to something you sent two years ago'],
    ['Where are they now', 'Update the group on someone who left the chat'],
  ],
  sleepy: [
    ['Playlist handoff', 'One song each, then whoever is last says goodnight'],
    ['Two-minute recap', 'Say the day in three messages, then mute'],
    ['No demands', 'Camera-free, mic-free, just reactions until the chat fades'],
  ],
  giggle: [
    ['Baze award show', 'Hand out absurd awards for the week'],
    ['Bad edit battle', 'Worst possible edit of a group photo'],
    ['Voice note roulette', 'Random pitch-shift, guess who is talking'],
  ],
  lowkey: [
    ['Silent co-working', 'Everyone mutes and does their own thing for 25 min'],
    ['One-link rule', 'Drop one link, no commentary'],
    ['Lurker roll call', 'React only, no speaking, see who breaks first'],
  ],
};

export const TALK: Record<string, string[]> = {
  chill: [
    'What is the most unnecessary thing you bought this year?',
    'Rate the last week out of 10, defend it.',
    'Who in this chat gives the best advice?',
  ],
  hype: [
    'Who is the loudest when they lose a game?',
    'Best hype song, no skips.',
    'Who would survive a reality show?',
  ],
  deep: [
    'What changed about you that nobody here noticed?',
    'What is the thing you keep postponing?',
    'Who do you call first when it goes wrong?',
  ],
  nostalgia: [
    'What is the most "we were so broke" memory here?',
    'Which era of this group was the funniest?',
    'What did we stop doing that we should bring back?',
  ],
  sleepy: [
    'What is the last thing that made you laugh today?',
    'One word for the day. Go.',
    'Who is definitely still awake?',
  ],
  giggle: [
    'Who has the worst taste in this chat?',
    "Rate everyone's profile photo, be honest.",
    'Most cursed thing you have sent at 2am?',
  ],
  lowkey: [
    'What are you working on quietly?',
    'Drop one thing you are proud of this month.',
    'Who is the best listener here?',
  ],
};

/** Seeded LCG — same seed always produces the same "reading", so it is reproducible. */
export class Oracle {
  private seed = 0;

  setSeed(n: number) {
    this.seed = (n >>> 0) || 1471;
    return this;
  }

  private rnd = () => {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  };

  private pickS = <T,>(a: T[]): T => a[Math.floor(this.rnd() * a.length)];

  vibeLine(state: RoomState): { mood: MoodId; lines: string[] } {
    const st = crewStats(state);
    const d = (st.checked ? st.dominant : state.mood) as MoodId;
    const base = this.pickS(VIBES[d] ?? VIBES.chill);
    const extra: string[] = [];
    if (st.checked === 0) extra.push('No one has checked in yet — you are reading the room solo.');
    else if (st.checked === st.of) extra.push('Full house checked in. Unanimous-ish.');
    else extra.push(`${st.checked} of ${st.of} checked in today.`);
    if (st.spread >= 3) extra.push('The moods are split — a chaotic but good kind of split.');
    if (st.avgEnergy > 0.78) extra.push('Energy is running high, so expect a long night.');
    if (st.avgEnergy < 0.35) extra.push('Energy is low. Do not force activities.');
    extra.push(
      this.pickS(['the room agrees without saying it', 'nobody is in a hurry', 'this is what chill actually looks like']),
    );
    return { mood: d, lines: [base, ...extra] };
  }

  plan(state: RoomState): { n: number; title: string; desc: string }[] {
    const d = crewStats(state).dominant;
    const p = [...(PLANS[d] ?? PLANS.chill)];
    for (let i = p.length - 1; i > 0; i--) {
      const j = Math.floor(this.rnd() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    return p.map(([title, desc], i) => ({ n: i + 1, title, desc }));
  }

  talk(state: RoomState): string {
    const arr = TALK[crewStats(state).dominant] ?? TALK.chill;
    return arr[Math.floor(this.rnd() * arr.length)];
  }

  /** Next 8 hours of predicted vibe. Buckets are clamped to 0..1. */
  energyCurve(state: RoomState): number[] {
    const base = crewStats(state).avgEnergy || 0.5;
    const out: number[] = [];
    for (let i = 0; i < 8; i++) {
      const h = (new Date().getHours() + i) % 24;
      const diurnal = h < 6 ? 0.18 : h < 10 ? 0.55 : h < 14 ? 0.8 : h < 18 ? 0.68 : h < 22 ? 0.9 : 0.55;
      out.push(base * 0.55 + diurnal * 0.65 + (this.rnd() - 0.5) * 0.12);
    }
    return out.map((v) => clamp(v, 0, 1));
  }
}

/** Human-readable mood mix, e.g. "3/6 checked in · 2 different moods · dominant chill". */
export function describeStates(state: RoomState): string {
  const st = crewStats(state);
  const parts = [`${st.checked}/${st.of} checked in`];
  if (st.spread > 1) parts.push(`${st.spread} different moods`);
  parts.push(`dominant ${getMood(st.dominant).name.toLowerCase()}`);
  return parts.join(' · ');
}

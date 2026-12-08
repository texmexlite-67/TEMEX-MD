import { MOODS, MoodId } from '../lib/moods';

interface Props {
  active: MoodId;
  onPick: (id: MoodId) => void;
}

export default function MoodDock({ active, onPick }: Props) {
  return (
    <footer className="dock" id="moodDock">
      {MOODS.map((m) => (
        <button
          key={m.id}
          className={`mood${active === m.id ? ' on' : ''}`}
          title={m.tag}
          onClick={() => onPick(m.id)}
        >
          <span>{m.emoji}</span>
          <b>{m.name}</b>
        </button>
      ))}
    </footer>
  );
}

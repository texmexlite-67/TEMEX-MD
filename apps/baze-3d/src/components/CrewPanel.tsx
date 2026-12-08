import { Member } from '../store/room';
import { getMood, Mood } from '../lib/moods';

interface Props {
  members: Member[];
  me: string;
  selected: string | null;
  hidden: boolean;
  moodOf: (id: string) => Mood | null;
  onSelect: (id: string) => void;
  onCard: (id: string) => void;
  onAdd: () => void;
}

const accentOf = (m: Mood | null) => (m ? m.accent : '#5d6f70');
const energyOf = (m: Mood | null) => (m ? m.energy : 0.22);

export default function CrewPanel({ members, me, selected, hidden, moodOf, onSelect, onCard, onAdd }: Props) {
  return (
    <aside className={`panel left${hidden ? ' hidden' : ''}`} id="crewPanel">
      <div className="panel-head">
        <h3>The Crew</h3>
        <button className="mini" id="addMember" title="add member" onClick={onAdd}>
          +
        </button>
      </div>
      <ul id="crewList">
        {members.map((m) => {
          const mm = moodOf(m.id);
          const accent = accentOf(mm);
          return (
            <li
              key={m.id}
              className={selected === m.id ? 'sel' : ''}
              data-id={m.id}
              onClick={() => onSelect(m.id)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onCard(m.id);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                onCard(m.id);
              }}
            >
              <div
                className="orbdot"
                style={{
                  color: accent,
                  background: `${accent}22`,
                  boxShadow: `0 0 16px -6px ${accent}`,
                }}
              >
                {m.emoji}
              </div>
              <div className="who">
                <b>
                  {m.name}
                  {m.id === me && (
                    <span className="mono" style={{ color: 'var(--accent)' }}>
                      {' '}· you
                    </span>
                  )}
                </b>
                <small>{mm ? `${mm.emoji} ${mm.name}` : 'no check-in'}</small>
              </div>
              <div className="energy">
                <i style={{ width: `${Math.round(energyOf(mm) * 100)}%`, background: accent }} />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="hint">click → spotlight orb · double-click → profile</div>
    </aside>
  );
}

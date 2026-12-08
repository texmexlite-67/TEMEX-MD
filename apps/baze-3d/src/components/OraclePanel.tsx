import { useEffect, useMemo, useRef, useState } from 'react';
import { Oracle, describeStates, PLANS } from '../engine/oracle';
import { crewStats, RoomState } from '../store/room';
import { getMood } from '../lib/moods';

export type OracleTab = 'vibe' | 'plan' | 'talk';

interface Props {
  state: RoomState;
  hidden: boolean;
  onSpeak: () => void; // audio duck
  toast: (t: string) => void;
  copyCheckinText: () => string;
  copyText: (t: string) => Promise<boolean>;
}

export default function OraclePanel({ state, hidden, onSpeak, toast, copyCheckinText, copyText }: Props) {
  const [tab, setTab] = useState<OracleTab>('vibe');
  const [seed, setSeed] = useState(() => Date.now());
  const oracle = useMemo(() => new Oracle().setSeed(seed), [seed]);
  const st = crewStats(state);
  const questionRef = useRef('');

  // reseed whenever the room changes so the reading stays honest
  useEffect(() => {
    if (!hidden) setSeed(Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.mood, state.checkins, hidden]);

  const vibe = useMemo(() => oracle.vibeLine(state), [oracle, state]);
  const curve = useMemo(() => oracle.energyCurve(state), [oracle, state]);
  const plan = useMemo(() => oracle.plan(state), [oracle, state]);
  const question = useMemo(() => oracle.talk(state), [oracle, state]);
  questionRef.current = question;

  const reroll = () => {
    setSeed(Date.now());
    onSpeak();
  };

  return (
    <aside className={`panel right${hidden ? ' hidden' : ''}`} id="oraclePanel">
      <div className="panel-head">
        <h3>Baze Oracle</h3>
        <span className="mono" id="oracleMode">
          on-device
        </span>
      </div>

      <div className="tabs">
        {(['vibe', 'plan', 'talk'] as OracleTab[]).map((t) => (
          <button key={t} data-tab={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      <div id="oracleBody">
        {tab === 'vibe' && (
          <>
            <span className="k">reading the room</span>
            <p>{vibe.lines[0]}</p>
            <p style={{ color: '#8ea6a4', fontSize: 11.5 }}>{vibe.lines.slice(1).join(' ')}</p>
            <div className="spark">
              {curve.map((e, i) => (
                <i key={i} style={{ height: `${Math.max(6, Math.round(e * 26))}px` }} className={i === 0 ? 'now' : ''} />
              ))}
            </div>
            <span className="mono">next 8h vibe forecast</span>
            <p className="mono" style={{ margin: '9px 0 0', lineHeight: 1.6 }}>
              {describeStates(state)}
            </p>
            <button className="gen" onClick={reroll}>
              ↻ re-read the room
            </button>
            <button
              className="gen"
              style={{ marginTop: 6, background: 'transparent', borderColor: 'var(--stroke)', color: '#cfe0dd' }}
              onClick={async () => {
                const ok = await copyText(copyCheckinText());
                toast(ok ? 'check-in copied — paste in whatsapp' : 'copy blocked by browser');
                if (ok) onSpeak();
              }}
            >
              ⧉ copy whatsapp check-in
            </button>
          </>
        )}

        {tab === 'plan' && (
          <>
            <span className="k">tonight's programme · {getMood(st.dominant).name.toLowerCase()}</span>
            {plan.map((s) => (
              <div
                key={s.n}
                className="step"
                onClick={() => {
                  toast(`plan: ${s.title} — go to the chat`);
                  onSpeak();
                }}
              >
                <span className="t">0{s.n}</span>
                <div>
                  <b>{s.title}</b>
                  <small>{s.desc}</small>
                </div>
              </div>
            ))}
            <button className="gen" onClick={reroll}>
              ↻ shuffle the plan
            </button>
          </>
        )}

        {tab === 'talk' && (
          <>
            <span className="k">open with this</span>
            <p style={{ fontSize: 14, lineHeight: 1.55 }}>&ldquo;{question}&rdquo;</p>
            <p style={{ color: '#8ea6a4', fontSize: 11.5 }}>paste it into the chat. the room will do the rest.</p>
            <button className="gen" onClick={reroll}>
              ↻ another question
            </button>
            <button
              className="gen"
              style={{ marginTop: 6, background: 'transparent', borderColor: 'var(--stroke)', color: '#cfe0dd' }}
              onClick={async () => {
                const ok = await copyText(questionRef.current);
                toast(ok ? 'question copied' : 'copy blocked by browser');
              }}
            >
              ⧉ copy to clipboard
            </button>
          </>
        )}
      </div>

      {/* keep the plan content referenced so tree-shaking leaves the copy intact */}
      <span style={{ display: 'none' }}>{Object.keys(PLANS).length}</span>
    </aside>
  );
}

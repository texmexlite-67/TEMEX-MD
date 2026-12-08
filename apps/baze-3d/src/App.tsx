import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Scene from './components/Scene';
import Topbar from './components/Topbar';
import CrewPanel from './components/CrewPanel';
import MoodDock from './components/MoodDock';
import OraclePanel from './components/OraclePanel';
import DevDrawer from './components/DevDrawer';
import Modal from './components/Modal';
import { useRoom } from './hooks/useRoom';
import { MOODS, getMood, MoodId } from './lib/moods';
import { hexToRgb, copyText as doCopy, $$ } from './lib/utils';
import { SceneRenderer, CrewColor } from './engine/renderer';
import { AmbientAudio } from './engine/audio';
import { crewStats, DEFAULT_SETTINGS, Quality, Settings } from './store/room';
import { Oracle } from './engine/oracle';

const PRESET_VALUES: Record<Quality, Partial<Settings>> = {
  ultra: { particles: 2200, dpr: 2, glow: 1.35, wire: true },
  high: { particles: 900, dpr: 1.5, glow: 1, wire: true },
  balanced: { particles: 520, dpr: 1.15, glow: 0.85, wire: true },
  battery: { particles: 180, dpr: 0.85, glow: 0.55, wire: false },
};

const EMOJIS = ['😎', '🌊', '🎮', '🍜', '🕺', '💃', '🧊', '🔥', '🌙', '✨', '🎧', '🐉', '🍿', '🛸', '🪩'];

export default function App() {
  const room = useRoom();
  const { state, stats: crew, effectiveMood, toasts, toast, patch, setSettings, checkIn, selectMember, addMember, removeMember } = room;

  const [oracleOpen, setOracleOpen] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [crewHidden, setCrewHidden] = useState(false);
  const [booted, setBooted] = useState(false);
  const [renderStats, setRenderStats] = useState({ fps: 0, tris: 0, draws: 0, api: '—' });
  const [particlesSeed, setParticlesSeed] = useState(0);

  const [modal, setModal] = useState<null | 'rename' | 'add' | { card: string }>(null);
  const [renameDraft, setRenameDraft] = useState(state.group);
  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState(EMOJIS[0]);

  const rendererRef = useRef<SceneRenderer | null>(null);
  const audioRef = useRef<AmbientAudio>(new AmbientAudio());
  const oracleRef = useRef(new Oracle().setSeed(Date.now()));

  const mood = getMood(effectiveMood);

  /* ---- crew colours drive both the panel and the 3D orbs ---- */
  const crewColors: CrewColor[] = useMemo(
    () =>
      state.members.map((m) => {
        const mm = state.checkins[m.id] ? getMood(state.checkins[m.id]) : null;
        return { id: m.id, rgb: hexToRgb(mm ? mm.accent : '#5d6f70') };
      }),
    [state.members, state.checkins],
  );

  /* ---- accent css vars follow the effective mood ---- */
  useEffect(() => {
    document.documentElement.style.setProperty('--accent', mood.accent);
    document.documentElement.style.setProperty('--accent-dim', `${mood.accent}2b`);
  }, [mood]);

  /* ---- theme colour = mood background ---- */
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mood.bg[0]);
  }, [mood]);

  /* ---- audio retune + blip on mood change ---- */
  useEffect(() => {
    audioRef.current.retune(mood.id);
    if (state.settings.sound) audioRef.current.blip();
  }, [mood.id, state.settings.sound]);

  const setMood = useCallback(
    (id: MoodId) => {
      checkIn(id);
      const m = getMood(id);
      toast(`checked in — ${m.emoji} ${m.name.toLowerCase()} · ${m.tag}`);
      oracleRef.current.setSeed(Date.now());
    },
    [checkIn, toast],
  );

  const toggleSound = useCallback(() => {
    const on = audioRef.current.toggle() || false;
    setSettings({ sound: on });
    if (on) audioRef.current.retune(state.mood);
    toast(on ? 'ambient bed live' : 'muted');
  }, [setSettings, state.mood, toast]);

  /* ---- boot toast sequence ---- */
  useEffect(() => {
    const t1 = setTimeout(() => setBooted(true), 700);
    const t2 = setTimeout(() => {
      toast(`karibu ${state.group} — ${state.members.length} in the room`);
    }, 900);
    const t3 = setTimeout(() => toast('tip: click an orb, or press 1–7 for a mood'), 4100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- keyboard shortcuts (same set as the original) ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.matches?.('input, textarea')) return;
      const k = e.key.toLowerCase();
      if (k >= '1' && k <= '7') setMood(MOODS[+k - 1].id);
      if (k === 'o') setOracleOpen((v) => !v);
      if (k === 'd') setDevOpen((v) => !v);
      if (k === 's') toggleSound();
      if (k === 'h') setSettings({ hud: !state.settings.hud });
      if (k === 'f') setSettings({ freeze: !state.settings.freeze });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setMood, toggleSound, setSettings, state.settings.hud, state.settings.freeze]);

  /* ---- mobile morning suggestion ---- */
  useEffect(() => {
    const h = new Date().getHours();
    const suggest: MoodId = h < 5 ? 'sleepy' : h < 11 ? 'chill' : h < 15 ? 'hype' : h < 19 ? 'chill' : h < 23 ? 'giggle' : 'deep';
    if (state.checkins[state.me]) return;
    const t = setTimeout(() => {
      const m = getMood(suggest);
      toast(`suggested for ${h}:00 — ${m.emoji} ${m.name.toLowerCase()}`);
    }, 2600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- whatsapp check-in text ---- */
  const copyCheckinText = useCallback(() => {
    const st = crewStats(state);
    const v = oracleRef.current.vibeLine(state);
    const m = getMood(st.dominant);
    const moods = state.members
      .map((x) => {
        const mm = state.checkins[x.id];
        return `${x.emoji} ${x.name}: ${mm ? getMood(mm).name : '—'}`;
      })
      .join('\n');
    const plan = oracleRef.current.plan(state)[0];
    return (
      `*${state.group}* — ${new Date().toLocaleDateString()}\n` +
      `vibe: ${m.emoji} ${m.name} (${m.tag})\n` +
      `${st.checked}/${st.of} checked in today\n\n${moods}\n\n` +
      `_${v.lines[0]}_\n` +
      `plan: ${plan.title} — ${plan.desc}\n` +
      `— from Baze 3D`
    );
  }, [state]);

  const handlePick = useCallback(
    (id: string | null) => {
      if (id === null) {
        if (state.selected) {
          selectMember(null);
          toast('group view restored');
        }
        return;
      }
      selectMember(id);
      const m = state.members.find((x) => x.id === id);
      if (!m) return;
      const mm = state.checkins[m.id];
      toast(`${m.name} — ${mm ? getMood(mm).name.toLowerCase() : 'no check-in'} · scene retinted`);
      oracleRef.current.setSeed(Date.now() + m.name.length);
    },
    [state.selected, state.members, state.checkins, selectMember, toast],
  );

  const applyPreset = (q: Quality) => {
    setSettings({ ...PRESET_VALUES[q], quality: q });
    toast(`${q} preset applied`);
  };

  const onStats = useCallback((s: { fps: number; tris: number; draws: number; api: string }) => {
    setRenderStats(s);
  }, []);

  return (
    <>
      <Scene
        settings={state.settings}
        mood={mood}
        crew={crewColors}
        particlesSeed={particlesSeed}
        onStats={onStats}
        onPick={handlePick}
        onReady={(r) => {
          rendererRef.current = r;
          // The original showed a hard "webgl not available" boot screen. We keep
          // the promise made in its own fallback copy: the room still works.
          if (r) r.setMoodColors(mood);
        }}
      />

      <div id="vignette" />
      <div id="grain" />

      <Topbar
        group={state.group}
        mood={mood}
        onRename={() => {
          setRenameDraft(state.group);
          setModal('rename');
        }}
        onToggle={(what) => {
          if (what === 'oracle') {
            setOracleOpen((v) => !v);
            oracleRef.current.setSeed(Date.now());
          }
          if (what === 'dev') setDevOpen((v) => !v);
          if (what === 'sound') toggleSound();
          if (what === 'crew') setCrewHidden((v) => !v);
        }}
        sound={state.settings.sound}
        oracleOpen={oracleOpen}
        devOpen={devOpen}
      />

      <CrewPanel
        members={state.members}
        me={state.me}
        selected={state.selected}
        hidden={crewHidden}
        moodOf={room.moodOf}
        onSelect={handlePick}
        onCard={(id) => setModal({ card: id })}
        onAdd={() => setModal('add')}
      />

      <OraclePanel
        state={state}
        hidden={!oracleOpen}
        onSpeak={() => audioRef.current.duck()}
        toast={toast}
        copyCheckinText={copyCheckinText}
        copyText={doCopy}
      />

      <MoodDock active={state.mood} onPick={setMood} />

      <DevDrawer
        open={devOpen}
        settings={state.settings}
        onChange={(p) => setSettings(p)}
        onPreset={applyPreset}
        onReseed={() => {
          setParticlesSeed((n) => n + 1);
          oracleRef.current.setSeed(Date.now());
          toast('scene reseeded');
        }}
        onReset={() => {
          setSettings({ ...DEFAULT_SETTINGS });
          selectMember(null);
          toast('settings reset');
        }}
        onParticles={(n) => setSettings({ particles: n })}
        stats={renderStats}
        moodName={state.mood}
        crewChecked={crew.checked}
        crewTotal={crew.of}
      />

      <Modal open={modal !== null} onClose={() => setModal(null)}>
        {modal === 'rename' && (
          <>
            <button className="mini x" onClick={() => setModal(null)}>×</button>
            <div className="top">
              <div className="big">✎</div>
              <div>
                <h2>Name the baze</h2>
                <div className="sub">shows in the 3d room header</div>
              </div>
            </div>
            <input
              value={renameDraft}
              maxLength={28}
              autoFocus
              style={inputStyle}
              onChange={(e) => setRenameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  patch({ group: renameDraft.trim() || 'The Baze' });
                  setModal(null);
                  toast('baze renamed');
                }
              }}
            />
            <div className="actions" style={{ marginTop: 14 }}>
              <button className="btn" onClick={() => setModal(null)}>cancel</button>
              <button
                className="btn on"
                onClick={() => {
                  patch({ group: renameDraft.trim() || 'The Baze' });
                  setModal(null);
                  toast('baze renamed');
                }}
              >
                save
              </button>
            </div>
          </>
        )}

        {modal === 'add' && (
          <>
            <button className="mini x" onClick={() => setModal(null)}>×</button>
            <div className="top">
              <div className="big">＋</div>
              <div>
                <h2>Add to the crew</h2>
                <div className="sub">one orb per member</div>
              </div>
            </div>
            <input
              placeholder="name"
              value={newName}
              maxLength={16}
              autoFocus
              style={{ ...inputStyle, marginBottom: 10 }}
              onChange={(e) => setNewName(e.target.value)}
            />
            <div id="emojiRow" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  className="mini"
                  data-emoji={e}
                  style={{
                    width: 32, height: 32, fontSize: 15,
                    ...(newEmoji === e ? { borderColor: 'var(--accent)' } : {}),
                  }}
                  onClick={() => setNewEmoji(e)}
                >
                  {e}
                </button>
              ))}
            </div>
            <div className="actions" style={{ marginTop: 14 }}>
              <button className="btn" onClick={() => setModal(null)}>cancel</button>
              <button
                className="btn on"
                onClick={() => {
                  const n = newName.trim();
                  if (!n) {
                    toast('give them a name');
                    return;
                  }
                  addMember(n, newEmoji);
                  setNewName('');
                  setModal(null);
                  toast(`${n} joined the baze`);
                }}
              >
                add
              </button>
            </div>
          </>
        )}

        {typeof modal === 'object' && modal?.card && (() => {
          const m = state.members.find((x) => x.id === modal.card);
          if (!m) return null;
          const mm = state.checkins[m.id] ? getMood(state.checkins[m.id]) : null;
          return (
            <>
              <button className="mini x" onClick={() => setModal(null)}>×</button>
              <div className="top">
                <div className="big">{m.emoji}</div>
                <div>
                  <h2>{m.name}</h2>
                  <div className="sub">{mm ? `${mm.name} · ${mm.tag}` : 'no check-in today'}</div>
                </div>
              </div>
              <p>{mm ? mm.text : 'has not told the room how they are feeling yet.'}</p>
              <div className="actions">
                <button className="btn" onClick={() => setModal(null)}>close</button>
                <button
                  className="btn on"
                  onClick={() => {
                    patch({ me: m.id });
                    setModal(null);
                    toast(`now checking in as ${m.name}`);
                  }}
                >
                  check in as {m.name}
                </button>
              </div>
              {state.members.length > 1 && (
                <button
                  className="gen"
                  style={{ marginTop: 8, background: 'transparent', borderColor: 'rgba(255,120,120,.5)', color: '#ff9b9b' }}
                  onClick={() => {
                    removeMember(m.id);
                    setModal(null);
                    toast(`${m.name} left the baze`);
                  }}
                >
                  remove from crew
                </button>
              )}
            </>
          );
        })()}
      </Modal>

      <div className="toast" id="toast">
        {toasts.map((t) => (
          <div key={t.id}>{t.text}</div>
        ))}
      </div>

      <div className={`hud${state.settings.hud ? ' show' : ''}`} id="hud">
        {`fps ${renderStats.fps}   draws ${renderStats.draws}   tris ${(renderStats.tris / 1000).toFixed(1)}k\n` +
          `mood ${state.mood}   energy ${mood.energy.toFixed(2)}\n` +
          `dpr ${state.settings.dpr.toFixed(2)}  particles ${state.settings.particles}`}
      </div>

      <div className={`boot${booted ? ' gone' : ''}`} id="boot">
        initialising 3d room
        <div className="bar">
          <i />
        </div>
      </div>
    </>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '11px 12px',
  borderRadius: 11,
  background: 'rgba(255,255,255,.05)',
  border: '1px solid var(--stroke)',
  color: '#fff',
  fontSize: 14,
  outline: 'none',
};

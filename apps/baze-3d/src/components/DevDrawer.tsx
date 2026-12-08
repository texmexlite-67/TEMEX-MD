import { Quality, Settings } from '../store/room';

interface Props {
  open: boolean;
  settings: Settings;
  onChange: (p: Partial<Settings>) => void;
  onPreset: (q: Quality) => void;
  onReseed: () => void;
  onReset: () => void;
  onParticles: (n: number) => void;
  stats: { fps: number; tris: number; draws: number; api: string };
  moodName: string;
  crewChecked: number;
  crewTotal: number;
}

const PRESETS: { id: Quality; label: string }[] = [
  { id: 'ultra', label: 'Ultra' },
  { id: 'high', label: 'High' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'battery', label: 'Battery' },
];

export default function DevDrawer({
  open, settings, onChange, onPreset, onReseed, onReset, onParticles, stats, moodName, crewChecked, crewTotal,
}: Props) {
  const rows: { label: string; key: keyof Settings; min: number; max: number; step: number; fmt: (v: number) => string }[] = [
    { label: 'Render scale (DPR)', key: 'dpr', min: 0.5, max: 2, step: 0.05, fmt: (v) => v.toFixed(2) },
    { label: 'Glow intensity', key: 'glow', min: 0, max: 2, step: 0.05, fmt: (v) => v.toFixed(2) },
    { label: 'Time warp', key: 'warp', min: 0, max: 3, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
  ];

  return (
    <div className={`drawer${open ? ' open' : ''}`} id="devDrawer">
      <h4>Developer Panel</h4>
      <p style={{ fontSize: 11, color: '#8ea6a4', margin: '6px 0 10px', lineHeight: 1.55 }}>
        Live tuning for the renderer, the vibe engine and the audio bed. Everything persists.
      </p>

      <div className="presets" id="presets">
        {PRESETS.map((p) => (
          <button key={p.id} data-q={p.id} className={settings.quality === p.id ? 'on' : ''} onClick={() => onPreset(p.id)}>
            {p.label}
          </button>
        ))}
      </div>

      <div className="row">
        <label>Particle count</label>
        <span className="val" id="vParticles">{settings.particles}</span>
      </div>
      <div className="row" style={{ border: 0, paddingTop: 0 }}>
        <input
          type="range" id="sParticles" min={0} max={2500} step={50} style={{ width: '100%' }}
          value={settings.particles}
          onChange={(e) => onParticles(parseInt(e.target.value, 10))}
        />
      </div>

      {rows.map((r) => (
        <div key={r.key}>
          <div className="row">
            <label>{r.label}</label>
            <span className="val" id={`v${r.key}`}>{r.fmt(settings[r.key] as number)}</span>
          </div>
          <div className="row" style={{ border: 0, paddingTop: 0 }}>
            <input
              type="range" id={`s${r.key}`} min={r.min} max={r.max} step={r.step} style={{ width: '100%' }}
              value={settings[r.key] as number}
              onChange={(e) => onChange({ [r.key]: parseFloat(e.target.value) } as Partial<Settings>)}
            />
          </div>
        </div>
      ))}

      {(['orbit', 'wire', 'freeze', 'hud'] as const).map((k) => (
        <div className="row" key={k}>
          <label>{k === 'orbit' ? 'Auto orbit' : k === 'wire' ? 'Wireframe core' : k === 'freeze' ? 'Freeze time' : 'Debug HUD'}</label>
          <button className={`sw${settings[k] ? ' on' : ''}`} id={`t${k}`} onClick={() => onChange({ [k]: !settings[k] } as Partial<Settings>)} />
        </div>
      ))}

      <div className="row" style={{ border: 0 }}>
        <button className="btn" id="reseed" style={{ flex: 1 }} onClick={onReseed}>
          ↻ Reseed scene
        </button>
        <button className="btn" id="resetAll" style={{ flex: 1 }} onClick={onReset}>
          Reset all
        </button>
      </div>

      <div className="statgrid">
        <div>FPS<b id="stFps">{stats.fps}</b></div>
        <div>API<b id="stApi">{stats.api}</b></div>
        <div>Triangles<b id="stTris">{(stats.tris / 1000).toFixed(1)}k</b></div>
        <div>Draws<b id="stDraws">{stats.draws}</b></div>
        <div>Mood<b id="stMood">{moodName}</b></div>
        <div>Crew<b id="stCrew">{crewChecked}/{crewTotal}</b></div>
      </div>
    </div>
  );
}

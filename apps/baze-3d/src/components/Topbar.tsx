import { useEffect, useState } from 'react';
import { Mood } from '../lib/moods';

interface Props {
  group: string;
  mood: Mood;
  onRename: () => void;
  onToggle: (what: 'oracle' | 'sound' | 'dev' | 'crew') => void;
  sound: boolean;
  oracleOpen: boolean;
  devOpen: boolean;
}

export default function Topbar({ group, mood, onRename, onToggle, sound, oracleOpen, devOpen }: Props) {
  const [clock, setClock] = useState('--:--');
  const [greet, setGreet] = useState('karibu');

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setClock(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      const h = d.getHours();
      setGreet(h < 5 ? 'still up?' : h < 12 ? 'good morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'late night');
    };
    tick();
    const i = setInterval(tick, 20_000);
    return () => clearInterval(i);
  }, []);

  return (
    <header className="topbar">
      <div className="brand">
        <span className="dot" />
        <span className="logo">
          BAZE<em>3D</em>
        </span>
      </div>

      <button className="group" id="groupBtn" title="Rename your baze" onClick={onRename}>
        <span id="groupName">{group}</span>
        <small>tap to rename</small>
      </button>

      <div className="clock" id="clock">
        <b>{clock}</b>
        <span id="greet">{greet}</span>
      </div>

      <div className="pill" id="crewPill">
        <span className="pulse" />
        <b id="crewMood">{mood.name}</b>
        <small>crew vibe</small>
      </div>

      <div className="spacer" />

      <button className="btn mobile-only" data-act="crew" onClick={() => onToggle('crew')}>
        ☰ Crew
      </button>
      <button className={`btn${oracleOpen ? ' on' : ''}`} data-act="oracle" id="oracleBtn" onClick={() => onToggle('oracle')}>
        ◈ Oracle
      </button>
      <button className={`btn${sound ? ' on' : ''}`} data-act="sound" id="soundBtn" onClick={() => onToggle('sound')}>
        {sound ? '♪ Sound on' : '♪ Sound'}
      </button>
      <button className={`btn${devOpen ? ' on' : ''}`} data-act="dev" id="devBtn" onClick={() => onToggle('dev')}>
        ⌥ Dev
      </button>
    </header>
  );
}

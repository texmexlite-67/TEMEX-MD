import { useEffect, useRef } from 'react';
import { SceneRenderer, CrewColor } from '../engine/renderer';
import { Settings } from '../store/room';
import { Mood } from '../lib/moods';
import { hexToRgb } from '../lib/utils';

interface Props {
  settings: Settings;
  mood: Mood;
  crew: CrewColor[];
  particlesSeed: number;
  onStats?: (s: { fps: number; tris: number; draws: number; api: string }) => void;
  onPick?: (id: string | null) => void;
  onReady?: (r: SceneRenderer | null) => void;
}

export default function Scene({ settings, mood, crew, particlesSeed, onStats, onPick, onReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<SceneRenderer | null>(null);

  // create once
  useEffect(() => {
    if (!canvasRef.current) return;
    const r = new SceneRenderer(canvasRef.current, settings, { onStats, onPick });
    rendererRef.current = r;
    if (r.gl) {
      r.setMoodColors(mood);
      r.setCrewColors(crew);
      r.start();
    }
    onReady?.(r.gl ? r : null);
    return () => {
      r.dispose();
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // settings / mood / crew are live-applied without rebuilding the GL context
  useEffect(() => {
    const r = rendererRef.current;
    if (!r?.gl) return;
    r.setSettings(settings);
    r.setMoodColors(mood);
    r.setCrewColors(crew);
  }, [settings, mood, crew]);

  // reseed = rebuild the particle field
  useEffect(() => {
    const r = rendererRef.current;
    if (!r?.gl) return;
    r.setParticles(0);
    r.setParticles(settings.particles | 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [particlesSeed]);

  return <canvas id="gl" ref={canvasRef} />;
}

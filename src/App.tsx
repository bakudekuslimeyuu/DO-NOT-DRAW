import React, { useEffect, useState } from 'react';
import { useGameStore } from './store/gameStore';
import { fetchServerHealth } from './utils/api';
import { TitleScreen } from './components/TitleScreen';
import { OpeningCinematic } from './components/OpeningCinematic';
import { MonsterDrawPhase } from './components/MonsterDrawPhase';
import { MonsterReveal } from './components/MonsterReveal';
import { GameSession } from './components/GameSession';
import { JumpscareOverlay } from './components/JumpscareOverlay';
import { EndingCutscene } from './components/EndingCutscene';

const ENDING_VIDEOS: Partial<Record<string, string>> = {
  ESCAPE: '/videos/ending_good.mp4', // entered the final exit code
  ASSIMILATION: '/videos/ending_bad.mp4', // caught with no hearts left
};

export const App: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const endingType = useGameStore((s) => s.endingType);
  const resetToTitle = useGameStore((s) => s.resetToTitle);
  const settings = useGameStore((s) => s.settings);
  const setServerHealth = useGameStore((s) => s.setServerHealth);
  const [cutsceneDone, setCutsceneDone] = useState(false);

  // Each new ending plays its video again.
  useEffect(() => {
    if (phase !== 'ENDING') setCutsceneDone(false);
  }, [phase]);

  const endingVideo = endingType ? ENDING_VIDEOS[endingType] : undefined;
  const showCutscene = phase === 'ENDING' && !!endingVideo && !cutsceneDone;
  const missionFailed = endingType === 'ASSIMILATION';

  useEffect(() => {
    void fetchServerHealth().then(setServerHealth);
  }, [setServerHealth]);

  return (
    <div className={settings.reducedMotion ? 'reduced-motion' : undefined}>
      {phase === 'TITLE' && <TitleScreen />}
      {(phase === 'OPENING' || phase === 'CALIBRATION') && <OpeningCinematic />}
      {phase === 'DRAW_MONSTER' && <MonsterDrawPhase />}
      {phase === 'MONSTER_REVEAL' && <MonsterReveal />}
      {phase === 'PLAYING' && <GameSession />}
      {showCutscene && <EndingCutscene src={endingVideo!} onFinished={() => setCutsceneDone(true)} />}
      {phase === 'ENDING' && !showCutscene && (
        <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#050507' }}>
          <section className="lab-panel" style={{ padding: 24, textAlign: 'center' }}>
            <h1 style={{ color: missionFailed ? '#f87171' : '#86efac' }}>
              {missionFailed ? 'Mission Failed' : 'Mission Successful'}
            </h1>
            <button className="lab-btn lab-btn-primary" onClick={resetToTitle}>Return to title</button>
          </section>
        </main>
      )}

      {/* Persistent Analog Horror Overlays */}
      <JumpscareOverlay />
      <div className="vignette-overlay" />
      <div className="film-grain" />
      <div className="crt-scanlines" />
    </div>
  );
};

export default App;

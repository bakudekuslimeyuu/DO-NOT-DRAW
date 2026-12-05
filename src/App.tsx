import React, { useEffect } from 'react';
import { useGameStore } from './store/gameStore';
import { fetchServerHealth } from './utils/api';
import { TitleScreen } from './components/TitleScreen';
import { OpeningCinematic } from './components/OpeningCinematic';
import { MonsterDrawPhase } from './components/MonsterDrawPhase';
import { MonsterReveal } from './components/MonsterReveal';
import { GameSession } from './components/GameSession';
import { EndGameReport } from './components/EndGameReport';
import { JumpscareOverlay } from './components/JumpscareOverlay';

export const App: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const endingType = useGameStore((s) => s.endingType);
  const resetToTitle = useGameStore((s) => s.resetToTitle);
  const settings = useGameStore((s) => s.settings);
  const setServerHealth = useGameStore((s) => s.setServerHealth);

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
      {phase === 'ENDING' && (endingType === 'ESCAPE' ? (
        <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#050507' }}>
          <section className="lab-panel" style={{ padding: 24, textAlign: 'center' }}>
            <h1>You escaped LAB-09</h1>
            <button className="lab-btn lab-btn-primary" onClick={resetToTitle}>Return to title</button>
          </section>
        </main>
      ) : <EndGameReport />)}

      {/* Persistent Analog Horror Overlays */}
      <JumpscareOverlay />
      <div className="vignette-overlay" />
      <div className="film-grain" />
      <div className="crt-scanlines" />
    </div>
  );
};

export default App;

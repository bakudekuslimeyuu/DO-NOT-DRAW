import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../audio/soundEngine';

const TERMINAL_BOOT = [
  'LAB-09 // RESEARCH TERMINAL v4.02',
  'EXPERIMENT STATUS: UNKNOWN',
  'CONTAINMENT STATUS: FAILED',
  'SUBJECT DETECTED',
];

const ECHO_LINES = [
  "Good. You're awake.",
  'Please remain calm. There has been a minor containment incident.',
  'Before I can release you, I need to understand how your imagination works.',
  'Take a piece of paper. Draw a creature. Anything you can imagine.',
  "Don't worry. It's only a drawing.",
];

export const OpeningCinematic: React.FC = () => {
  const setPhase = useGameStore((s) => s.setPhase);
  const addDialogue = useGameStore((s) => s.addDialogue);

  const [bootIndex, setBootIndex] = useState(0);
  const [lineIndex, setLineIndex] = useState(-1);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    soundEngine.startAmbient();
    const timers: ReturnType<typeof setTimeout>[] = [];

    TERMINAL_BOOT.forEach((_, idx) => {
      timers.push(
        setTimeout(() => {
          setBootIndex(idx + 1);
          soundEngine.playClick();
        }, 650 * (idx + 1))
      );
    });

    ECHO_LINES.forEach((line, idx) => {
      timers.push(
        setTimeout(() => {
          soundEngine.speakEcho(line, () => setLineIndex(idx), () => {
            if (idx === ECHO_LINES.length - 1) setFinished(true);
          });
        }, 3100 + idx * 2700)
      );
    });

    return () => timers.forEach(clearTimeout);
  }, []);

  const proceedToDraw = () => {
    soundEngine.playClick();
    addDialogue('ECHO', "Take a piece of paper. Draw a creature. Don't worry. It's only a drawing.");
    setPhase('DRAW_MONSTER');
  };

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        background: '#030305',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
      }}
    >
      <div
        className="lab-panel"
        style={{
          width: '100%',
          maxWidth: 720,
          padding: '36px 40px',
          borderColor: 'rgba(74, 222, 128, 0.3)',
          background: 'rgba(3, 8, 9, 0.94)',
        }}
      >
        <div style={{ marginBottom: 28, fontFamily: 'var(--font-mono)', fontSize: 13, lineHeight: 1.9 }}>
          {TERMINAL_BOOT.slice(0, bootIndex).map((line, i) => (
            <div
              key={line}
              style={{
                color: i === 2 ? '#ef4444' : i === 3 ? '#38bdf8' : '#4ade80',
                fontWeight: i >= 2 ? 700 : 400,
                letterSpacing: '0.16em',
              }}
            >
              &gt; {line}
            </div>
          ))}
        </div>

        <div style={{ minHeight: 170, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {lineIndex >= 0 &&
            ECHO_LINES.slice(0, lineIndex + 1).map((line, idx) => (
              <div
                key={idx}
                style={{
                  fontSize: idx === ECHO_LINES.length - 1 ? 18 : 15,
                  color: idx === lineIndex ? '#f4f4f5' : '#71717a',
                  lineHeight: 1.5,
                  transition: 'color 0.4s',
                }}
              >
                <span style={{ color: '#4ade80', marginRight: 10 }}>[ECHO]:</span>“{line}”
              </div>
            ))}
        </div>

        <div style={{ marginTop: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            className="lab-btn"
            style={{ fontSize: 11, padding: '8px 14px', opacity: 0.75 }}
            onClick={proceedToDraw}
          >
            SKIP TRANSMISSION
          </button>

          {finished && (
            <button className="lab-btn lab-btn-primary" onClick={proceedToDraw}>
              PROCEED TO IDENTITY VERIFICATION <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

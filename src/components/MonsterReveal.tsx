import React, { useEffect, useState } from 'react';
import { AlertOctagon, ArrowRight } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../audio/soundEngine';

const BREACH_ECHO_LINES = ['Oh no...', 'What have you done?'];

export const MonsterReveal: React.FC = () => {
  const monster = useGameStore((s) => s.monsterProfile);
  const spriteUrl = useGameStore((s) => s.monsterSpriteUrl);
  const setPhase = useGameStore((s) => s.setPhase);
  const addDialogue = useGameStore((s) => s.addDialogue);
  const settings = useGameStore((s) => s.settings);

  const [echoIdx, setEchoIdx] = useState(0);
  const [echoFinished, setEchoFinished] = useState(false);

  useEffect(() => {
    // Straight to the breach: alarm first, then ECHO's lines in order.
    soundEngine.playBreachAlarm();
    const lineTimers = BREACH_ECHO_LINES.map((line, idx) =>
      setTimeout(() => {
        soundEngine.speakEcho(line, () => setEchoIdx(idx + 1), () => {
          if (idx === BREACH_ECHO_LINES.length - 1) setEchoFinished(true);
        });
      }, 700 + idx * 1200)
    );

    return () => lineTimers.forEach(clearTimeout);
  }, []);

  if (!monster) return null;

  const enterEscapeRoom = () => {
    soundEngine.playDoorCreak();
    addDialogue(
      'ECHO',
      `${monster.name} absorbed your drawing. Listen for muffled silence—it soaks up sound as it approaches.`
    );
    setPhase('PLAYING');
  };

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        background: '#0a0203',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <div
        className="lab-panel-red"
        style={{
          width: '100%',
          maxWidth: 880,
          padding: 28,
          display: 'grid',
          gridTemplateColumns: '1fr 1.15fr',
          gap: 26,
          alignItems: 'center',
        }}
      >
        {/* Left: ECHO Android Portrait (keeps the mutated villain hidden until the 3D encounter!) */}
        <div
          style={{
            position: 'relative',
            aspectRatio: '1 / 1',
            background: 'radial-gradient(circle, rgba(153,27,27,0.35) 0%, rgba(5,5,7,0.96) 72%)',
            border: '1px solid rgba(239,68,68,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          <img
            src="/assets/echo_avatar.jpg"
            alt="ECHO — LAB-09 AI"
            className={!settings.reducedMotion ? 'animate-flicker' : undefined}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'contrast(1.25) saturate(1.1) sepia(0.35) hue-rotate(-45deg)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              right: 10,
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 10,
              color: '#fca5a5',
              background: 'rgba(0,0,0,0.78)',
              padding: '4px 8px',
            }}
          >
            <span>LIVE FEED: ECHO // LAB-09 AI</span>
            <span>{monster.isOfflineSample ? 'OFFLINE SAMPLE' : 'GEMINI LIVE'}</span>
          </div>
        </div>

        {/* Right: Containment Breach */}
        <div>
            <>
              <div
                className={!settings.reducedMotion ? 'animate-glitch' : undefined}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  color: '#ef4444',
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: '0.2em',
                  marginBottom: 8,
                }}
              >
                <AlertOctagon size={18} /> WARNING // UNAUTHORISED MATERIALISATION
              </div>
              <h2 className="font-display" style={{ fontSize: 52, color: '#ef4444', lineHeight: 0.95, marginBottom: 12 }}>
                CONTAINMENT BREACH
              </h2>
              <div style={{ fontSize: 12, color: '#fca5a5', marginBottom: 16 }}>
                DESIGNATION: <strong>{monster.name}</strong> — ACTIVE IN LAB-09
              </div>

              <div
                style={{
                  minHeight: 115,
                  padding: 14,
                  background: 'rgba(5, 5, 7, 0.85)',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  marginBottom: 20,
                }}
              >
                {BREACH_ECHO_LINES.slice(0, echoIdx).map((line, i) => (
                  <div key={i} style={{ fontSize: 14, color: i === echoIdx - 1 ? '#ffffff' : '#a1a1aa' }}>
                    <span style={{ color: '#ef4444', marginRight: 8 }}>[ECHO]:</span>“{line}”
                  </div>
                ))}
              </div>

              <button
                className="lab-btn lab-btn-danger"
                style={{ width: '100%', padding: '14px 20px', fontSize: 15, fontWeight: 700 }}
                onClick={enterEscapeRoom}
                disabled={!echoFinished}
              >
                ENTER CONTAINMENT CHAMBER <ArrowRight size={16} />
              </button>
            </>
        </div>
      </div>
    </div>
  );
};

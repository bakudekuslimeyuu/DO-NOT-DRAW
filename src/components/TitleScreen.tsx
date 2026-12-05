import React, { useEffect, useState } from 'react';
import { Play, Zap, Settings, HelpCircle, Volume2, AlertTriangle, Radio } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../audio/soundEngine';
import type { HorrorIntensity } from '../../shared/types';
import { SettingsModal } from './SettingsModal';
import { HowToPlayModal } from './HowToPlayModal';

export const TitleScreen: React.FC = () => {
  const startNewGame = useGameStore((s) => s.startNewGame);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const serverHealth = useGameStore((s) => s.serverHealth);

  const [showSettings, setShowSettings] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [silhouetteVisible, setSilhouetteVisible] = useState(false);
  const [corruptedFlash, setCorruptedFlash] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      if (Math.random() < 0.42) {
        setSilhouetteVisible(true);
        setCorruptedFlash(
          ['ENTITY IS ALREADY INSIDE', 'DO NOT LOOK AT THE PAPER', 'CONTAINMENT FAILED // LAB-09', 'IT REMEMBERS YOUR HAND'][
            Math.floor(Math.random() * 4)
          ]
        );
        setTimeout(() => {
          setSilhouetteVisible(false);
          setCorruptedFlash(null);
        }, 1600);
      }
    }, 4800);
    return () => clearInterval(interval);
  }, []);

  const handleEnableAudio = () => {
    soundEngine.startAmbient();
    soundEngine.playClick();
    setAudioEnabled(true);
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        background: '#050507',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '28px 40px',
      }}
    >
      {/* Photorealistic Dark Red-Lit Lab Corridor Backdrop */}
      <div
        style={{
          position: 'absolute',
          inset: -24,
          zIndex: 0,
          backgroundImage: 'url(/assets/rooms/title_corridor.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          filter: silhouetteVisible
            ? 'brightness(0.55) contrast(1.25) saturate(1.1)'
            : 'brightness(0.72) contrast(1.12)',
          transition: 'filter 0.4s ease',
        }}
      />
      {/* Cinematic Dark Gradient for Crisp Typography Readability */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          background:
            'linear-gradient(90deg, rgba(4,4,6,0.92) 0%, rgba(4,4,6,0.68) 48%, rgba(4,4,6,0.28) 100%)',
        }}
      />
      {/* Occasional Mysterious Silhouette & Glowing Eyes in the Doorway */}
      {silhouetteVisible && (
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid slice"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 2, pointerEvents: 'none' }}
        >
          <g opacity="0.72">
            <ellipse cx="830" cy="430" rx="44" ry="58" fill="#060608" />
            <path d="M770,740 L786,480 L874,480 L890,740 Z" fill="#050507" />
            <path d="M805,390 L755,330 M855,390 L905,330" stroke="#0d0d10" strokeWidth="8" />
            <circle cx="816" cy="422" r="4.5" fill="#ef4444" />
            <circle cx="844" cy="422" r="4.5" fill="#ef4444" />
            <circle cx="830" cy="404" r="3" fill="#ef4444" />
          </g>
        </svg>
      )}

      {/* Top Status Strip */}
      <div style={{ position: 'relative', zIndex: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12, color: '#a1a1aa' }}>
          <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: '#dc2626' }} />
          <span>FACILITY: LAB-09 // INFRASTRUCTURE #674</span>
          <span style={{ color: '#52525b' }}>|</span>
          <span style={{ color: serverHealth.geminiConfigured ? '#4ade80' : '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Radio size={13} />
            {serverHealth.geminiConfigured
              ? `GEMINI LIVE (${serverHealth.model})`
              : 'OFFLINE SAMPLE MODE (NO API KEY)'}
          </span>
        </div>

        <button
          className="lab-btn"
          onClick={handleEnableAudio}
          style={{
            padding: '7px 14px',
            borderColor: audioEnabled ? '#4ade80' : 'rgba(255,255,255,0.2)',
            color: audioEnabled ? '#86efac' : '#d4d4d8',
          }}
        >
          <Volume2 size={14} />
          {audioEnabled ? 'AMBIENT AUDIO ACTIVE' : 'ENABLE HORROR AUDIO'}
        </button>
      </div>

      {/* Center Hero Title */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          maxWidth: 740,
          margin: 'auto 0',
        }}
      >
        <div
          style={{
            fontSize: 12,
            letterSpacing: '0.32em',
            color: '#ef4444',
            marginBottom: 8,
            minHeight: 18,
          }}
        >
          {corruptedFlash || 'CONTAINMENT PROTOCOL // UNAUTHORISED MATERIALISATION'}
        </div>

        <h1
          className="font-display animate-flicker"
          style={{
            fontSize: 'clamp(64px, 9vw, 124px)',
            lineHeight: 0.92,
            color: '#f4f4f5',
            textShadow: '0 0 38px rgba(220, 38, 38, 0.55), 3px 0 0 rgba(56, 189, 248, 0.25)',
            marginBottom: 14,
          }}
        >
          DO NOT DRAW
        </h1>

        <p
          className="font-heading"
          style={{
            fontSize: 'clamp(16px, 2vw, 22px)',
            letterSpacing: '0.2em',
            color: '#d4d4d8',
            marginBottom: 28,
          }}
        >
          YOU CREATE THE NIGHTMARE. <span style={{ color: '#ef4444' }}>NOW ESCAPE IT.</span>
        </p>

        {/* Primary Action Buttons */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
          <button
            className="lab-btn lab-btn-danger"
            style={{ padding: '14px 28px', fontSize: 15, fontWeight: 700 }}
            onClick={() => {
              soundEngine.playClick();
              startNewGame(false);
            }}
          >
            <Play size={17} /> BEGIN EXPERIMENT
          </button>

          <button
            className="lab-btn lab-btn-primary"
            style={{ padding: '14px 24px', fontSize: 14 }}
            onClick={() => {
              soundEngine.playClick();
              startNewGame(true);
            }}
          >
            <Zap size={16} /> DEMO MODE (90s)
          </button>

          <button
            className="lab-btn"
            style={{ padding: '14px 20px' }}
            onClick={() => {
              soundEngine.playClick();
              setShowHowToPlay(true);
            }}
          >
            <HelpCircle size={15} /> HOW TO PLAY
          </button>

          <button
            className="lab-btn"
            style={{ padding: '14px 20px' }}
            onClick={() => {
              soundEngine.playClick();
              setShowSettings(true);
            }}
          >
            <Settings size={15} /> SETTINGS
          </button>
        </div>

        {/* Quick Intensity Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}>
          <span style={{ color: '#a1a1aa' }}>HORROR INTENSITY:</span>
          {(['LOW', 'NORMAL', 'NIGHTMARE'] as HorrorIntensity[]).map((level) => (
            <button
              key={level}
              onClick={() => {
                soundEngine.playClick();
                updateSettings({ horrorIntensity: level });
              }}
              style={{
                padding: '5px 12px',
                fontSize: 11,
                letterSpacing: '0.12em',
                cursor: 'pointer',
                background:
                  settings.horrorIntensity === level
                    ? 'rgba(220, 38, 38, 0.45)'
                    : 'rgba(15, 17, 22, 0.75)',
                border:
                  settings.horrorIntensity === level
                    ? '1px solid #ef4444'
                    : '1px solid rgba(255,255,255,0.14)',
                color: settings.horrorIntensity === level ? '#fff' : '#a1a1aa',
              }}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Content Warning */}
      <div
        className="lab-panel"
        style={{
          position: 'relative',
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          padding: '10px 16px',
          fontSize: 11,
          color: '#a1a1aa',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <AlertTriangle size={15} color="#f59e0b" />
          <span>
            <strong>CONTENT WARNING:</strong> Psychological horror imagery, sudden audio cues, controlled jumpscares, and optional flashing effects. Adjust intensity or disable effects in Settings at any time.
          </span>
        </div>
        <span style={{ color: '#52525b', whiteSpace: 'nowrap' }}>POWERED BY GOOGLE GEMINI</span>
      </div>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      {showHowToPlay && <HowToPlayModal onClose={() => setShowHowToPlay(false)} />}
    </div>
  );
};

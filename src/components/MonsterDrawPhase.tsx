import React from 'react';
import { useGameStore } from '../store/gameStore';
import { CameraScanner } from './CameraScanner';
import { apiAnalyzeMonster } from '../utils/api';
import { isolateDrawingFromPaper } from '../utils/imageProcessing';
import { soundEngine } from '../audio/soundEngine';

export const MonsterDrawPhase: React.FC = () => {
  const setMonsterData = useGameStore((s) => s.setMonsterData);
  const setPhase = useGameStore((s) => s.setPhase);
  const demoMode = useGameStore((s) => s.demoMode);
  const serverHealth = useGameStore((s) => s.serverHealth);
  const setOfflineFallbackEnabled = useGameStore((s) => s.setOfflineFallbackEnabled);

  const handleAnalyze = async (
    imageDataUrl: string,
    _intention: string,
    allowOfflineFallback: boolean
  ) => {
    const useFallback = allowOfflineFallback || serverHealth.offlineSampleMode;
    if (allowOfflineFallback) setOfflineFallbackEnabled(true);

    const profile = await apiAnalyzeMonster(imageDataUrl, useFallback);
    const spriteUrl = await isolateDrawingFromPaper(
      imageDataUrl,
      profile.visualEffects?.glowColor || '#dc2626'
    );

    setMonsterData(profile, imageDataUrl, spriteUrl);
    soundEngine.playScanComplete();
    setPhase('MONSTER_REVEAL');
  };

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        background: '#050507',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        gap: 14,
      }}
    >
      {demoMode && (
        <div
          style={{
            padding: '6px 16px',
            border: '1px solid #38bdf8',
            background: 'rgba(14, 42, 68, 0.5)',
            fontSize: 11,
            color: '#bae6fd',
            letterSpacing: '0.16em',
          }}
        >
          BUILDATHON DEMO MODE // STEP 1 OF 3 — DRAW A CREATURE & HOLD IT TO THE CAMERA
        </div>
      )}

      <CameraScanner
        title="IDENTITY VERIFICATION — DRAW A CREATURE"
        subtitle="ECHO: “Draw any creature on white paper and hold it clearly in front of the camera. Don't worry—it's only a drawing.”"
        loadingText="ANALYSING SUBJECT..."
        submitLabel="SUBMIT DRAWING TO ECHO"
        showSampleSketchButton={true}
        onSubmit={handleAnalyze}
      />
    </div>
  );
};

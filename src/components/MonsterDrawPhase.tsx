import React from 'react';
import { useGameStore } from '../store/gameStore';
import { SketchPad } from './SketchPad';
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
    allowOfflineFallback: boolean,
    isDefault = false
  ) => {
    const useFallback = allowOfflineFallback || serverHealth.offlineSampleMode;
    if (allowOfflineFallback) setOfflineFallbackEnabled(true);

    const profile = await apiAnalyzeMonster(imageDataUrl, useFallback, isDefault);
    const spriteUrl = await isolateDrawingFromPaper(
      imageDataUrl,
      profile.visualEffects?.glowColor || '#dc2626'
    );

    setMonsterData(profile, imageDataUrl, spriteUrl, isDefault);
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
          BUILDATHON DEMO MODE // STEP 1 OF 3 — SKETCH A CREATURE
        </div>
      )}

      <SketchPad
        title="IDENTITY VERIFICATION — DRAW A CREATURE"
        subtitle="ECHO: “Draw a creature here or select Use Default, then submit your sketch.”"
        loadingText="ANALYSING SUBJECT..."
        submitLabel="SUBMIT DRAWING TO ECHO"
        showSampleSketchButton={true}
        previewDefault
        onSubmit={handleAnalyze}
      />
    </div>
  );
};

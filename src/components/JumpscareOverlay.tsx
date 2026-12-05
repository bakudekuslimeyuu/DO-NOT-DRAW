import React from 'react';
import { useGameStore } from '../store/gameStore';

export const JumpscareOverlay: React.FC = () => {
  const activeJumpscare = useGameStore((s) => s.activeJumpscare);
  const spriteUrl = useGameStore((s) => s.monsterSpriteUrl);
  const monster = useGameStore((s) => s.monsterProfile);
  const settings = useGameStore((s) => s.settings);

  if (!activeJumpscare || !settings.jumpscaresEnabled) return null;

  const glow = monster?.visualEffects?.glowColor || '#dc2626';

  return (
    <div
      className={!settings.reducedMotion ? 'animate-shake' : undefined}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        pointerEvents: 'none',
        background: settings.flashingEffects
          ? 'radial-gradient(circle, rgba(185,28,28,0.55) 0%, rgba(2,2,4,0.98) 70%)'
          : 'rgba(5, 3, 4, 0.94)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {spriteUrl && (
        <img
          src={spriteUrl}
          alt="Entity breach"
          className={!settings.reducedMotion ? 'animate-glitch' : undefined}
          style={{
            width: 'min(82vw, 760px)',
            height: 'min(82vh, 760px)',
            objectFit: 'contain',
            transform: 'scale(1.25)',
            filter: `drop-shadow(0 0 42px ${glow}) contrast(1.55) brightness(0.95)`,
          }}
        />
      )}

      {activeJumpscare.caption && (
        <div
          className="font-display"
          style={{
            position: 'absolute',
            bottom: 48,
            fontSize: 42,
            color: '#ef4444',
            textShadow: '0 0 24px rgba(0,0,0,0.95)',
            letterSpacing: '0.2em',
            background: 'rgba(0,0,0,0.75)',
            padding: '6px 22px',
            border: '1px solid #ef4444',
          }}
        >
          {activeJumpscare.caption}
        </div>
      )}
    </div>
  );
};

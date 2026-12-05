import React, { useState } from 'react';
import { ROOMS, type RoomHotspot } from '../data/rooms';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../audio/soundEngine';

interface RoomViewportProps {
  onSelectHotspot: (hotspot: RoomHotspot) => void;
}

const ROOM_BACKDROPS: Record<string, string> = {
  containment_chamber: '/assets/rooms/containment_chamber.png',
  observation_corridor: '/assets/rooms/observation_corridor.png',
  imagination_core: '/assets/rooms/imagination_core.png',
};

export const RoomViewport: React.FC<RoomViewportProps> = ({ onSelectHotspot }) => {
  const currentRoom = useGameStore((s) => s.currentRoom);
  const lighting = useGameStore((s) => s.lighting);
  const completedPuzzles = useGameStore((s) => s.completedPuzzles);
  const monsterSpriteUrl = useGameStore((s) => s.monsterSpriteUrl);
  const monsterProfile = useGameStore((s) => s.monsterProfile);
  const monsterLocation = useGameStore((s) => s.monsterLocation);
  const wallDrawingVisible = useGameStore((s) => s.wallDrawingVisible);
  const cameraCorruptedUntil = useGameStore((s) => s.cameraCorruptedUntil);
  const settings = useGameStore((s) => s.settings);

  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });

  const room = ROOMS[currentRoom];
  const isCorrupted = Date.now() < cameraCorruptedUntil;
  const monsterPresent = monsterLocation === currentRoom;
  const glowColor = monsterProfile?.visualEffects?.glowColor || '#dc2626';

  const getAccentColor = (accent?: RoomHotspot['accent']) => {
    switch (accent) {
      case 'red':
        return '#ef4444';
      case 'amber':
        return '#f59e0b';
      case 'green':
        return '#4ade80';
      default:
        return '#38bdf8';
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setMousePos({ x, y });
  };

  // Subtle first-person camera parallax
  const parallaxX = settings.reducedMotion ? 0 : (50 - mousePos.x) * 0.16;
  const parallaxY = settings.reducedMotion ? 0 : (50 - mousePos.y) * 0.12;

  const getLightingFilter = () => {
    if (lighting === 'DARK') return 'brightness(0.22) contrast(1.3) saturate(0.6)';
    if (lighting === 'DIM') return 'brightness(0.65) contrast(1.18) saturate(0.85)';
    if (lighting === 'EMERGENCY_RED') return 'brightness(0.82) contrast(1.2) saturate(1.15)';
    return 'brightness(0.88) contrast(1.12)';
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      className={isCorrupted && !settings.reducedMotion ? 'animate-glitch' : undefined}
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        background: '#040406',
      }}
    >
      {/* Photorealistic 3D-Lit Horror Room Backdrop with Subtle First-Person Parallax */}
      <div
        style={{
          position: 'absolute',
          inset: '-2.5%',
          backgroundImage: `url(${ROOM_BACKDROPS[currentRoom]})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          filter: getLightingFilter(),
          transform: `translate3d(${parallaxX}px, ${parallaxY}px, 0) scale(1.03)`,
          transition: 'filter 0.6s ease, transform 0.15s ease-out',
        }}
      />

      {/* Emergency Red Atmospheric Pulse in Imagination Core */}
      {lighting === 'EMERGENCY_RED' && (
        <div
          className={!settings.reducedMotion ? 'animate-flicker' : undefined}
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background:
              'radial-gradient(ellipse at 50% 20%, rgba(220, 38, 38, 0.26) 0%, rgba(5, 5, 7, 0.35) 75%)',
          }}
        />
      )}

      {/* Player's Actual Monster Drawing Rendered Inside the Photorealistic Scene */}
      {monsterSpriteUrl && (monsterPresent || wallDrawingVisible || currentRoom === 'containment_chamber') && (
        <div
          style={{
            position: 'absolute',
            left: currentRoom === 'containment_chamber' && !monsterPresent ? '44%' : '42%',
            top: currentRoom === 'containment_chamber' && !monsterPresent ? '24%' : '26%',
            width: monsterPresent ? '260px' : '165px',
            height: monsterPresent ? '260px' : '165px',
            pointerEvents: 'none',
            zIndex: 8,
            opacity: monsterPresent ? 0.9 : wallDrawingVisible ? 0.42 : 0.3,
            mixBlendMode: monsterPresent ? 'normal' : 'lighten',
            transform: `translate3d(${parallaxX * 1.4}px, ${parallaxY * 1.4}px, 0)`,
            transition: 'opacity 0.8s ease, width 0.6s ease, height 0.6s ease',
          }}
        >
          <img
            src={monsterSpriteUrl}
            alt="Entity sighting"
            className={!settings.reducedMotion ? 'animate-breathe' : undefined}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              filter: `drop-shadow(0 0 22px ${glowColor}) brightness(0.8) contrast(1.45)`,
            }}
          />
        </div>
      )}

      {/* Dynamic Darkness / Interactive Cursor-Tracking Flashlight Shader */}
      {lighting === 'DARK' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 12,
            pointerEvents: 'none',
            background: `radial-gradient(circle 160px at ${mousePos.x}% ${mousePos.y}%, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.92) 70%)`,
          }}
        />
      )}

      {lighting === 'FLASHLIGHT' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 12,
            pointerEvents: 'none',
            background: `radial-gradient(circle 280px at ${mousePos.x}% ${mousePos.y}%, rgba(254, 249, 195, 0.22) 0%, rgba(56, 189, 248, 0.06) 45%, rgba(0,0,0,0.68) 95%)`,
          }}
        />
      )}

      {/* Subtle Diegetic Interactive Hotspots */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 20,
          transform: `translate3d(${parallaxX * 0.6}px, ${parallaxY * 0.6}px, 0)`,
          transition: 'transform 0.15s ease-out',
        }}
      >
        {room.hotspots.map((spot) => {
          const isSolved = spot.puzzleId ? completedPuzzles.includes(spot.puzzleId) : false;
          const accent = getAccentColor(spot.accent);
          return (
            <button
              key={spot.id}
              onClick={() => {
                soundEngine.playClick();
                onSelectHotspot(spot);
              }}
              style={{
                position: 'absolute',
                left: `${spot.x}%`,
                top: `${spot.y}%`,
                width: `${spot.width}%`,
                height: `${spot.height}%`,
                background: 'rgba(5, 7, 10, 0.12)',
                border: `1px solid ${isSolved ? 'rgba(74,222,128,0.45)' : 'rgba(255,255,255,0.12)'}`,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 8,
                color: '#f4f4f5',
                transition: 'background 0.2s, border-color 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(10, 16, 26, 0.48)';
                e.currentTarget.style.borderColor = isSolved ? '#4ade80' : accent;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(5, 7, 10, 0.12)';
                e.currentTarget.style.borderColor = isSolved
                  ? 'rgba(74,222,128,0.45)'
                  : 'rgba(255,255,255,0.12)';
              }}
            >
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: '50%',
                  background: isSolved ? '#4ade80' : accent,
                  marginBottom: 6,
                  boxShadow: `0 0 14px ${isSolved ? '#4ade80' : accent}`,
                }}
              />
              <span
                style={{
                  fontSize: 11,
                  letterSpacing: '0.08em',
                  background: 'rgba(3, 5, 8, 0.84)',
                  padding: '3px 9px',
                  border: `1px solid ${isSolved ? 'rgba(74,222,128,0.55)' : 'rgba(255,255,255,0.2)'}`,
                  textTransform: 'uppercase',
                  textAlign: 'center',
                  backdropFilter: 'blur(4px)',
                }}
              >
                {spot.label} {isSolved ? '✓' : ''}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

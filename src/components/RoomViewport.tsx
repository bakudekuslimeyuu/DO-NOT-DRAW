import React from 'react';
import { ROOMS, type RoomHotspot } from '../data/rooms';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../audio/soundEngine';

interface RoomViewportProps {
  onSelectHotspot: (hotspot: RoomHotspot) => void;
}

export const RoomViewport: React.FC<RoomViewportProps> = ({ onSelectHotspot }) => {
  const currentRoom = useGameStore((s) => s.currentRoom);
  const lighting = useGameStore((s) => s.lighting);
  const completedPuzzles = useGameStore((s) => s.completedPuzzles);
  const unlockedRooms = useGameStore((s) => s.unlockedRooms);
  const monsterSpriteUrl = useGameStore((s) => s.monsterSpriteUrl);
  const monsterProfile = useGameStore((s) => s.monsterProfile);
  const monsterLocation = useGameStore((s) => s.monsterLocation);
  const wallDrawingVisible = useGameStore((s) => s.wallDrawingVisible);
  const cameraCorruptedUntil = useGameStore((s) => s.cameraCorruptedUntil);
  const settings = useGameStore((s) => s.settings);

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

  return (
    <div
      className={isCorrupted && !settings.reducedMotion ? 'animate-glitch' : undefined}
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        background: '#050507',
      }}
    >
      {/* Room-Specific Atmospheric Environmental SVG */}
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <defs>
          <radialGradient id="roomRedGlow" cx="50%" cy="18%" r="55%">
            <stop offset="0%" stopColor="#dc2626" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#050507" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="roomBlueGlow" cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#050507" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="flashlightBeam" cx="50%" cy="48%" r="36%">
            <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.3" />
            <stop offset="65%" stopColor="#38bdf8" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>

        {currentRoom === 'containment_chamber' && (
          <g>
            {/* Industrial Containment Chamber inspired by reference airlock screenshot */}
            <rect width="1600" height="900" fill="#090b0f" />
            {/* Back wall & pipes */}
            <rect x="0" y="0" width="1600" height="630" fill="#101319" />
            <line x1="0" y1="630" x2="1600" y2="630" stroke="#27272a" strokeWidth="4" />
            {/* Floor & Red Hazard Semicircle */}
            <polygon points="0,630 1600,630 1600,900 0,900" fill="#0b0c10" />
            <ellipse cx="420" cy="760" rx="340" ry="120" fill="rgba(185, 28, 28, 0.38)" stroke="#f59e0b" strokeWidth="3" strokeDasharray="16 10" />
            {/* Circular Heavy Airlock Bulkhead (Left) */}
            <circle cx="320" cy="360" r="195" fill="#18191f" stroke="#3f3f46" strokeWidth="18" />
            <circle cx="320" cy="360" r="145" fill="#111217" stroke={unlockedRooms.includes('observation_corridor') ? '#4ade80' : '#dc2626'} strokeWidth="6" />
            <line x1="175" y1="360" x2="465" y2="360" stroke="#27272a" strokeWidth="12" />
            <text x="262" y="210" fill="#a1a1aa" fontSize="16" fontFamily="monospace">AIRLOCK // SEC-B</text>

            {/* Observation Window (Center) */}
            <rect x="545" y="185" width="510" height="230" fill="#04070b" stroke="#334155" strokeWidth="10" />
            {/* Cracks on observation window */}
            <path d="M720,185 L750,260 L795,295 M750,260 L710,335" stroke="rgba(148,163,184,0.45)" strokeWidth="2" fill="none" />

            {/* Broken Electrical Panel (Bottom Left) */}
            <rect x="190" y="470" width="175" height="190" fill="#151820" stroke="#52525b" strokeWidth="4" />
            <path d="M235,510 L265,555 L245,585 L285,625" stroke="#f59e0b" strokeWidth="3" fill="none" />
            <circle cx="330" cy="500" r="6" fill="#ef4444" className="animate-flicker" />

            {/* Lab Desk & Scientific Notes (Center Bottom) */}
            <polygon points="620,610 1010,610 1060,720 570,720" fill="#171920" stroke="#3f3f46" strokeWidth="3" />
            <rect x="705" y="625" width="110" height="65" fill="#d4d4d8" opacity="0.82" transform="rotate(-6 750 650)" />
            <line x1="720" y1="640" x2="795" y2="635" stroke="#18181b" strokeWidth="2" />
            <line x1="722" y1="654" x2="788" y2="650" stroke="#991b1b" strokeWidth="2" />

            {/* Ventilation Shaft (Bottom Right) */}
            <rect x="1110" y="545" width="265" height="150" fill="#07080a" stroke="#3f3f46" strokeWidth="8" />
            {[0, 1, 2, 3, 4].map((i) => (
              <line key={i} x1="1118" y1={568 + i * 26} x2="1367" y2={568 + i * 26} stroke="#27272a" strokeWidth="6" />
            ))}
            {!completedPuzzles.includes('puzzle_vent_card') && (
              <rect x="1220" y="625" width="44" height="26" fill="#38bdf8" opacity="0.9" />
            )}

            <rect width="1600" height="900" fill="url(#roomBlueGlow)" />
          </g>
        )}

        {currentRoom === 'observation_corridor' && (
          <g>
            <rect width="1600" height="900" fill="#050608" />
            {/* Corridor Perspective */}
            <polygon points="0,0 560,170 560,670 0,900" fill="#0d0f14" stroke="#1f2937" strokeWidth="2" />
            <polygon points="1600,0 1040,170 1040,670 1600,900" fill="#0d0f14" stroke="#1f2937" strokeWidth="2" />
            <rect x="560" y="170" width="480" height="500" fill="#07080c" stroke="#27272a" strokeWidth="4" />
            <polygon points="0,900 560,670 1040,670 1600,900" fill="#090a0e" />

            {/* Far Blast Door to Imagination Core */}
            <rect
              x="675"
              y="225"
              width="250"
              height="380"
              fill="#0b0d12"
              stroke={unlockedRooms.includes('imagination_core') ? '#4ade80' : '#dc2626'}
              strokeWidth="8"
            />
            <rect x="750" y="190" width="100" height="18" rx="6" fill="#dc2626" className="animate-flicker" />

            {/* Auxiliary Breaker Box (Left Wall) */}
            <rect x="170" y="390" width="165" height="210" fill="#18181b" stroke="#52525b" strokeWidth="4" />
            <rect x="220" y="455" width="60" height="30" fill={completedPuzzles.includes('puzzle_dark_corridor') ? '#4ade80' : '#f59e0b'} />

            {/* Staff Storage Lockers (Right Wall) */}
            <rect x="1150" y="290" width="275" height="350" fill="#13161d" stroke="#3f3f46" strokeWidth="5" />
            <line x1="1240" y1="290" x2="1240" y2="640" stroke="#27272a" strokeWidth="3" />
            <line x1="1330" y1="290" x2="1330" y2="640" stroke="#27272a" strokeWidth="3" />

            {/* Security Camera (Top Right) */}
            <rect x="1220" y="120" width="110" height="54" fill="#18181b" stroke="#52525b" strokeWidth="3" />
            <circle cx="1245" cy="147" r="7" fill="#ef4444" className="animate-flicker" />

            {lighting === 'FLASHLIGHT' && <rect width="1600" height="900" fill="url(#flashlightBeam)" />}
            {lighting !== 'DARK' && <rect width="1600" height="900" fill="url(#roomBlueGlow)" />}
          </g>
        )}

        {currentRoom === 'imagination_core' && (
          <g>
            <rect width="1600" height="900" fill="#080406" />
            {/* Reactor Chamber */}
            <rect x="0" y="0" width="1600" height="650" fill="#10090d" />
            <polygon points="0,650 1600,650 1600,900 0,900" fill="#0b080a" />

            {/* Central Containment Reactor Pillar */}
            <rect x="615" y="130" width="370" height="460" rx="16" fill="#070a10" stroke="#dc2626" strokeWidth="8" />
            <ellipse cx="800" cy="360" rx="120" ry="165" fill="rgba(220, 38, 38, 0.16)" stroke="#38bdf8" strokeWidth="3" strokeDasharray="12 8" />

            {/* ECHO Mainframe CRT Terminal (Left) */}
            <rect x="150" y="330" width="290" height="230" rx="8" fill="#040809" stroke="#22c55e" strokeWidth="4" />
            <text x="192" y="395" fill="#4ade80" fontSize="22" fontFamily="monospace">ECHO CORE</text>
            <text x="180" y="435" fill="#ef4444" fontSize="14" fontFamily="monospace">INFRASTRUCTURE #674</text>
            {/* Glowing red eyes on terminal */}
            <ellipse cx="265" cy="356" rx="14" ry="5" fill="#ef4444" />
            <ellipse cx="325" cy="356" rx="14" ry="5" fill="#ef4444" />

            {/* Surface Exit Hatch (Right) */}
            <rect x="1160" y="290" width="290" height="340" fill="#12141a" stroke="#ef4444" strokeWidth="8" />
            <text x="1225" y="355" fill="#fca5a5" fontSize="18" fontFamily="monospace">SURFACE EXIT</text>

            <rect width="1600" height="900" fill="url(#roomRedGlow)" />
          </g>
        )}
      </svg>

      {/* Player's Actual Monster Drawing Rendered Inside the Environment */}
      {monsterSpriteUrl && (monsterPresent || wallDrawingVisible || currentRoom === 'containment_chamber') && (
        <div
          style={{
            position: 'absolute',
            left: currentRoom === 'containment_chamber' && !monsterPresent ? '44%' : '42%',
            top: currentRoom === 'containment_chamber' && !monsterPresent ? '24%' : '26%',
            width: monsterPresent ? '240px' : '150px',
            height: monsterPresent ? '240px' : '150px',
            pointerEvents: 'none',
            zIndex: 8,
            opacity: monsterPresent ? 0.85 : wallDrawingVisible ? 0.32 : 0.24,
            transition: 'all 0.8s ease',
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
              filter: `drop-shadow(0 0 18px ${glowColor}) brightness(0.75) contrast(1.4)`,
            }}
          />
        </div>
      )}

      {/* Darkness Overlay for Pitch-Black Corridor / Lights Out */}
      {lighting === 'DARK' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 12,
            pointerEvents: 'none',
            background:
              'radial-gradient(circle at 50% 50%, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.95) 70%)',
          }}
        />
      )}

      {/* Interactive Hotspots Layer */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 20 }}>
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
                background: 'rgba(5, 7, 10, 0.22)',
                border: `1px dashed ${isSolved ? '#4ade80' : accent}`,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 8,
                color: '#f4f4f5',
                transition: 'background 0.2s, transform 0.15s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(15, 23, 35, 0.62)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(5, 7, 10, 0.22)';
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: isSolved ? '#4ade80' : accent,
                  marginBottom: 6,
                  boxShadow: `0 0 12px ${isSolved ? '#4ade80' : accent}`,
                }}
              />
              <span
                style={{
                  fontSize: 11,
                  letterSpacing: '0.08em',
                  background: 'rgba(3, 5, 8, 0.85)',
                  padding: '3px 8px',
                  border: `1px solid ${isSolved ? 'rgba(74,222,128,0.5)' : 'rgba(255,255,255,0.18)'}`,
                  textTransform: 'uppercase',
                  textAlign: 'center',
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

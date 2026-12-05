import React from 'react';
import {
  Camera,
  Pencil,
  Radio,
  Briefcase,
  Settings,
  LogOut,
  Shield,
  Sparkles,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { ROOMS } from '../data/rooms';
import { soundEngine } from '../audio/soundEngine';
import type { InventoryItem } from '../../shared/types';

interface HUDProps {
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  onOpenObjectScanner: () => void;
  onOpenSketchbook: () => void;
  onOpenEcho: () => void;
  onOpenSettings: () => void;
  onUseItem: (item: InventoryItem) => void;
  onUseCompanion: () => void;
}

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const HUD: React.FC<HUDProps> = ({
  drawerOpen,
  onToggleDrawer,
  onOpenObjectScanner,
  onOpenSketchbook,
  onOpenEcho,
  onOpenSettings,
  onUseItem,
  onUseCompanion,
}) => {
  const currentRoom = useGameStore((s) => s.currentRoom);
  const currentObjective = useGameStore((s) => s.currentObjective);
  const timeRemainingSeconds = useGameStore((s) => s.timeRemainingSeconds);
  const threatLevel = useGameStore((s) => s.threatLevel);
  const stability = useGameStore((s) => s.stability);
  const stamina = useGameStore((s) => s.stamina);
  const isCrouching = useGameStore((s) => s.isCrouching);
  const inkEnergy = useGameStore((s) => s.inkEnergy);
  const shieldActive = useGameStore((s) => s.shieldActive);
  const inventory = useGameStore((s) => s.inventory);
  const activeCompanion = useGameStore((s) => s.activeCompanion);
  const latestSubtitle = useGameStore((s) => s.latestSubtitle);
  const activeBanner = useGameStore((s) => s.activeBanner);
  const settings = useGameStore((s) => s.settings);
  const demoMode = useGameStore((s) => s.demoMode);
  const completedPuzzles = useGameStore((s) => s.completedPuzzles);
  const resetToTitle = useGameStore((s) => s.resetToTitle);

  const room = ROOMS[currentRoom];
  const lowTime = timeRemainingSeconds < 60 && !settings.untimedMode;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 40, pointerEvents: 'none' }}>
      {/* TOP BAR — Ultra-Clean Minimal Diegetic Overlay */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 20,
          right: 20,
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'start',
          gap: 16,
        }}
      >
        {/* TOP LEFT: Clean Objective Strip */}
        <div
          style={{
            maxWidth: 370,
            paddingLeft: 12,
            borderLeft: '2px solid #dc2626',
            background: 'linear-gradient(90deg, rgba(4,6,10,0.78) 0%, rgba(4,6,10,0) 100%)',
            paddingTop: 4,
            paddingBottom: 6,
            paddingRight: 16,
          }}
        >
          <div style={{ fontSize: 10, color: '#38bdf8', letterSpacing: '0.22em' }}>
            {room.sectorCode} // {room.name}
          </div>
          <div style={{ fontSize: 12, color: '#f4f4f5', marginTop: 4, lineHeight: 1.4, textShadow: '0 1px 4px #000' }}>
            {currentObjective}
          </div>
          {demoMode && (
            <div style={{ fontSize: 10, color: '#fde047', marginTop: 4 }}>
              DEMO: {completedPuzzles.includes('puzzle_vent_card') ? 'STEP 3/3 — ENTER AIRLOCK' : 'STEP 2/3 — PRESS [1] TO SCAN AN OBJECT'}
            </div>
          )}
        </div>

        {/* TOP CENTER: Minimal Timer Pill */}
        <div
          style={{
            padding: '5px 18px',
            background: lowTime ? 'rgba(127, 29, 29, 0.72)' : 'rgba(5, 7, 11, 0.65)',
            border: `1px solid ${lowTime ? '#ef4444' : 'rgba(255,255,255,0.14)'}`,
            backdropFilter: 'blur(8px)',
            textAlign: 'center',
          }}
        >
          <div
            className="font-display"
            style={{
              fontSize: 28,
              lineHeight: 1,
              letterSpacing: '0.16em',
              color: lowTime ? '#fecaca' : '#f4f4f5',
            }}
          >
            {settings.untimedMode ? 'UNTIMED' : formatTime(timeRemainingSeconds)}
          </div>
        </div>

        {/* TOP RIGHT: Sleek Slim Telemetry Bars + Utility Icons */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-start', gap: 10, pointerEvents: 'auto' }}>
          <div
            style={{
              padding: '8px 14px',
              minWidth: 205,
              background: 'rgba(5, 7, 11, 0.68)',
              border: '1px solid rgba(255,255,255,0.12)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            {[
              { label: 'THREAT', value: threatLevel, color: threatLevel > 70 ? '#ef4444' : '#f59e0b' },
              { label: shieldActive ? 'STABILITY (WARD)' : 'STABILITY', value: stability, color: stability < 35 ? '#ef4444' : '#38bdf8' },
              { label: isCrouching ? 'STAMINA (CROUCH)' : 'STAMINA', value: stamina, color: '#4ade80' },
              { label: 'INK ENERGY', value: inkEnergy, color: '#eab308' },
            ].map((bar) => (
              <div key={bar.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#d4d4d8', marginBottom: 2 }}>
                  <span>{bar.label}</span>
                  <span style={{ color: bar.color, fontWeight: 700 }}>{bar.value}</span>
                </div>
                <div style={{ height: 3, background: 'rgba(255,255,255,0.1)' }}>
                  <div style={{ width: `${bar.value}%`, height: '100%', background: bar.color, transition: 'width 0.3s' }} />
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="lab-btn"
              style={{ padding: '8px 9px', background: 'rgba(5,7,11,0.72)' }}
              title="Settings"
              onClick={() => {
                soundEngine.playClick();
                onOpenSettings();
              }}
            >
              <Settings size={15} />
            </button>
            <button
              className="lab-btn"
              style={{ padding: '8px 9px', background: 'rgba(5,7,11,0.72)', borderColor: 'rgba(239,68,68,0.4)' }}
              title="Exit to Title"
              onClick={() => {
                soundEngine.playClick();
                resetToTitle();
              }}
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* EVENT BANNER */}
      {activeBanner && (
        <div
          className={activeBanner.severity === 'danger' ? 'lab-panel-red' : 'lab-panel'}
          style={{
            position: 'absolute',
            top: 76,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '9px 18px',
            maxWidth: 500,
            textAlign: 'center',
            pointerEvents: 'auto',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              fontSize: 11,
              color: activeBanner.severity === 'danger' ? '#ef4444' : '#38bdf8',
              fontWeight: 700,
              letterSpacing: '0.18em',
            }}
          >
            <AlertTriangle size={13} /> {activeBanner.title}
          </div>
          <div style={{ fontSize: 12, color: '#e4e4e7', marginTop: 3 }}>{activeBanner.message}</div>
        </div>
      )}

      {/* ECHO SUBTITLES */}
      {settings.subtitlesEnabled && latestSubtitle && (
        <div
          style={{
            position: 'absolute',
            bottom: 108,
            left: '50%',
            transform: 'translateX(-50%)',
            maxWidth: 620,
            padding: '7px 18px',
            background: 'rgba(2, 6, 8, 0.85)',
            borderLeft: '2px solid #4ade80',
            fontSize: 13,
            color: '#dcfce7',
            textAlign: 'center',
            backdropFilter: 'blur(6px)',
          }}
        >
          <span style={{ color: '#4ade80', marginRight: 8 }}>ECHO:</span>“{latestSubtitle}”
        </div>
      )}

      {/* SLEEK INVENTORY POPOVER DRAWER */}
      {drawerOpen && (
        <div
          className="lab-panel"
          style={{
            position: 'fixed',
            bottom: 78,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 'min(92vw, 460px)',
            maxHeight: 280,
            overflowY: 'auto',
            padding: 16,
            pointerEvents: 'auto',
            zIndex: 55,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 11, color: '#7dd3fc', letterSpacing: '0.18em' }}>
              INVENTORY ({inventory.length})
            </span>
            <button className="lab-btn" style={{ padding: '3px 7px' }} onClick={onToggleDrawer}>
              <X size={13} />
            </button>
          </div>

          {inventory.length === 0 ? (
            <div style={{ fontSize: 12, color: '#71717a', padding: '10px 0' }}>
              Empty. Press <strong>[1]</strong> to scan a real-world object or <strong>[2]</strong> to draw a tool.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {inventory.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: 10,
                    background: 'rgba(12,14,20,0.92)',
                    border: item.isCursed
                      ? '1px solid rgba(239,68,68,0.5)'
                      : '1px solid rgba(255,255,255,0.12)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 12, color: '#f4f4f5' }}>{item.name}</strong>
                    <button
                      className="lab-btn lab-btn-primary"
                      style={{ padding: '4px 12px', fontSize: 10 }}
                      onClick={() => onUseItem(item)}
                    >
                      USE
                    </button>
                  </div>
                  <div style={{ fontSize: 10, color: '#86efac', marginTop: 4 }}>+ {item.benefit}</div>
                  <div style={{ fontSize: 10, color: '#fca5a5', marginTop: 2 }}>! {item.risk}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* BOTTOM CENTER SLEEK ACTION DOCK */}
      <div
        style={{
          position: 'absolute',
          bottom: 16,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 8px',
          background: 'rgba(5, 7, 11, 0.78)',
          border: '1px solid rgba(255,255,255,0.14)',
          backdropFilter: 'blur(10px)',
          pointerEvents: 'auto',
        }}
      >
        <button className="lab-btn lab-btn-primary" style={{ padding: '8px 14px', fontSize: 12 }} onClick={onOpenObjectScanner}>
          <Camera size={14} /> <span style={{ opacity: 0.65 }}>[1]</span> SCAN OBJECT
        </button>

        <button
          className="lab-btn"
          style={{ padding: '8px 14px', fontSize: 12, borderColor: 'rgba(234,179,8,0.6)', color: '#fef08a' }}
          onClick={onOpenSketchbook}
        >
          <Pencil size={14} /> <span style={{ opacity: 0.65 }}>[2]</span> SKETCHBOOK
        </button>

        <button
          className="lab-btn"
          style={{ padding: '8px 14px', fontSize: 12, borderColor: 'rgba(74,222,128,0.5)', color: '#bbf7d0' }}
          onClick={onOpenEcho}
        >
          <Radio size={14} /> <span style={{ opacity: 0.65 }}>[3]</span> ECHO
        </button>

        <button
          className="lab-btn"
          style={{ padding: '8px 14px', fontSize: 12 }}
          onClick={() => {
            soundEngine.playClick();
            onToggleDrawer();
          }}
        >
          <Briefcase size={14} /> <span style={{ opacity: 0.65 }}>[I]</span> ITEMS ({inventory.length})
        </button>

        {activeCompanion && (
          <button
            className="lab-btn"
            style={{ padding: '8px 12px', fontSize: 11, borderColor: '#38bdf8', color: '#bae6fd' }}
            onClick={onUseCompanion}
          >
            <Sparkles size={13} /> {activeCompanion.name} ({activeCompanion.usesRemaining})
          </button>
        )}

        {shieldActive && (
          <span style={{ padding: '0 8px', color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
            <Shield size={13} /> WARD
          </span>
        )}
      </div>
    </div>
  );
};

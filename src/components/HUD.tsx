import React, { useState } from 'react';
import {
  Camera,
  Pencil,
  Radio,
  Briefcase,
  Settings,
  LogOut,
  Shield,
  Sparkles,
  ChevronUp,
  ChevronDown,
  AlertTriangle,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { ROOMS } from '../data/rooms';
import { soundEngine } from '../audio/soundEngine';
import type { InventoryItem } from '../../shared/types';

interface HUDProps {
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

  const [drawerOpen, setDrawerOpen] = useState(false);

  const room = ROOMS[currentRoom];

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 40, pointerEvents: 'none' }}>
      {/* TOP BAR */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 18,
          right: 18,
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'start',
          gap: 14,
        }}
      >
        {/* TOP LEFT: Location & Objective */}
        <div className="lab-panel" style={{ padding: '10px 14px', maxWidth: 380, pointerEvents: 'auto' }}>
          <div style={{ fontSize: 10, color: '#38bdf8', letterSpacing: '0.2em' }}>{room.sectorCode}</div>
          <div className="font-heading" style={{ fontSize: 16, color: '#f4f4f5', marginTop: 2 }}>
            {room.name}
          </div>
          <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 4, lineHeight: 1.4 }}>
            OBJ: {currentObjective}
          </div>
          {demoMode && (
            <div style={{ fontSize: 10, color: '#fde047', marginTop: 5 }}>
              DEMO STEP {completedPuzzles.includes('puzzle_vent_card') ? '3/3: ESCAPE OR CONTAIN' : '2/3: SCAN AN OBJECT TO GET THE VENT CARD'}
            </div>
          )}
        </div>

        {/* TOP CENTER: Escape Countdown */}
        <div
          className={timeRemainingSeconds < 60 && !settings.untimedMode ? 'lab-panel-red' : 'lab-panel'}
          style={{ padding: '8px 20px', textAlign: 'center', pointerEvents: 'auto' }}
        >
          <div style={{ fontSize: 9, color: '#a1a1aa', letterSpacing: '0.2em' }}>
            {settings.untimedMode ? 'ACCESSIBILITY' : 'CONTAINMENT LOCKDOWN'}
          </div>
          <div
            className="font-display"
            style={{
              fontSize: 32,
              lineHeight: 1.05,
              color: timeRemainingSeconds < 60 && !settings.untimedMode ? '#ef4444' : '#f4f4f5',
            }}
          >
            {settings.untimedMode ? 'UNTIMED' : formatTime(timeRemainingSeconds)}
          </div>
        </div>

        {/* TOP RIGHT: Threat, Stability, Pause/Exit */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, pointerEvents: 'auto' }}>
          <div className="lab-panel" style={{ padding: '10px 14px', minWidth: 210 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
              <span style={{ color: '#fca5a5' }}>THREAT</span>
              <span style={{ color: threatLevel > 70 ? '#ef4444' : '#f4f4f5', fontWeight: 700 }}>{threatLevel}%</span>
            </div>
            <div style={{ height: 5, background: '#18181b', marginBottom: 8 }}>
              <div
                style={{
                  width: `${threatLevel}%`,
                  height: '100%',
                  background: threatLevel > 70 ? '#ef4444' : '#f59e0b',
                  transition: 'width 0.35s',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
              <span style={{ color: '#7dd3fc' }}>STABILITY {shieldActive ? '(WARD)' : ''}</span>
              <span style={{ color: stability < 35 ? '#ef4444' : '#f4f4f5', fontWeight: 700 }}>{stability}%</span>
            </div>
            <div style={{ height: 5, background: '#18181b' }}>
              <div
                style={{
                  width: `${stability}%`,
                  height: '100%',
                  background: stability < 35 ? '#ef4444' : '#38bdf8',
                  transition: 'width 0.35s',
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button
              className="lab-btn"
              style={{ padding: '8px 10px' }}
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
              style={{ padding: '8px 10px', borderColor: 'rgba(239,68,68,0.4)' }}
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

      {/* EVENT BANNER (Center Upper) */}
      {activeBanner && (
        <div
          className={activeBanner.severity === 'danger' ? 'lab-panel-red' : 'lab-panel'}
          style={{
            position: 'absolute',
            top: 94,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '10px 20px',
            maxWidth: 520,
            textAlign: 'center',
            pointerEvents: 'auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 11, color: activeBanner.severity === 'danger' ? '#ef4444' : '#38bdf8', fontWeight: 700, letterSpacing: '0.18em' }}>
            <AlertTriangle size={13} /> {activeBanner.title}
          </div>
          <div style={{ fontSize: 12, color: '#e4e4e7', marginTop: 3 }}>{activeBanner.message}</div>
        </div>
      )}

      {/* ECHO SUBTITLE TRANSMISSION */}
      {settings.subtitlesEnabled && latestSubtitle && (
        <div
          style={{
            position: 'absolute',
            bottom: 92,
            left: '50%',
            transform: 'translateX(-50%)',
            maxWidth: 640,
            padding: '8px 18px',
            background: 'rgba(2, 6, 8, 0.88)',
            border: '1px solid rgba(74, 222, 128, 0.4)',
            fontSize: 13,
            color: '#dcfce7',
            textAlign: 'center',
          }}
        >
          <span style={{ color: '#4ade80', marginRight: 8 }}>[ECHO]:</span>“{latestSubtitle}”
        </div>
      )}

      {/* BOTTOM BAR */}
      <div
        style={{
          position: 'absolute',
          bottom: 16,
          left: 18,
          right: 18,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 14,
        }}
      >
        {/* BOTTOM LEFT: Ink Energy & Collapsible Inventory Drawer */}
        <div style={{ pointerEvents: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {drawerOpen && (
            <div
              className="lab-panel"
              style={{ width: 320, maxHeight: 260, overflowY: 'auto', padding: 12 }}
            >
              <div style={{ fontSize: 11, color: '#7dd3fc', marginBottom: 8, letterSpacing: '0.16em' }}>
                ACQUIRED ITEMS ({inventory.length})
              </div>
              {inventory.length === 0 ? (
                <div style={{ fontSize: 11, color: '#71717a' }}>
                  No items yet. Scan a real-world object or draw a tool using Ink Energy.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {inventory.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        padding: 9,
                        background: 'rgba(15,17,22,0.9)',
                        border: item.isCursed
                          ? '1px solid rgba(239,68,68,0.5)'
                          : '1px solid rgba(255,255,255,0.12)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 12, color: '#f4f4f5' }}>{item.name}</strong>
                        <button
                          className="lab-btn lab-btn-primary"
                          style={{ padding: '4px 10px', fontSize: 10 }}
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

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="lab-panel" style={{ padding: '9px 14px', minWidth: 155 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                <span style={{ color: '#fde047' }}>INK ENERGY</span>
                <span style={{ fontWeight: 700 }}>{inkEnergy}/100</span>
              </div>
              <div style={{ height: 5, background: '#18181b' }}>
                <div style={{ width: `${inkEnergy}%`, height: '100%', background: '#eab308', transition: 'width 0.3s' }} />
              </div>
            </div>

            <button
              className="lab-btn"
              onClick={() => {
                soundEngine.playClick();
                setDrawerOpen((v) => !v);
              }}
            >
              <Briefcase size={15} />
              INVENTORY ({inventory.length})
              {drawerOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            </button>
          </div>
        </div>

        {/* BOTTOM CENTER: Active Companion Pill */}
        <div style={{ pointerEvents: 'auto' }}>
          {activeCompanion && (
            <button
              className="lab-btn"
              style={{
                borderColor: '#38bdf8',
                background: 'rgba(10, 26, 44, 0.9)',
                padding: '8px 14px',
              }}
              onClick={onUseCompanion}
            >
              <Sparkles size={15} color="#38bdf8" />
              <span>
                {activeCompanion.name} ({activeCompanion.usesRemaining}x {activeCompanion.supportAbility.replace('_', ' ')})
              </span>
            </button>
          )}
          {shieldActive && (
            <span
              style={{
                marginLeft: 8,
                padding: '6px 10px',
                background: 'rgba(14, 42, 68, 0.85)',
                border: '1px solid #38bdf8',
                fontSize: 11,
                color: '#bae6fd',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Shield size={13} /> WARD ACTIVE
            </span>
          )}
        </div>

        {/* BOTTOM RIGHT: Signature Controls */}
        <div style={{ display: 'flex', gap: 10, pointerEvents: 'auto' }}>
          <button className="lab-btn lab-btn-primary" onClick={onOpenObjectScanner}>
            <Camera size={15} /> SCAN OBJECT
          </button>
          <button
            className="lab-btn"
            style={{ borderColor: '#eab308', color: '#fef08a' }}
            onClick={onOpenSketchbook}
          >
            <Pencil size={15} /> SKETCHBOOK
          </button>
          <button
            className="lab-btn"
            style={{ borderColor: '#4ade80', color: '#bbf7d0' }}
            onClick={onOpenEcho}
          >
            <Radio size={15} /> TALK TO ECHO
          </button>
        </div>
      </div>
    </div>
  );
};

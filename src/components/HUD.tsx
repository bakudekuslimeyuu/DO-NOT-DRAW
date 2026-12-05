import React, { useEffect, useState } from 'react';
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
  Heart,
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
  const noiseLevel = useGameStore((s) => s.noiseLevel);
  const flashlightOn = useGameStore((s) => s.flashlightOn);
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

  const [tabHeld, setTabHeld] = useState(false);
  const [briefReveal, setBriefReveal] = useState(true);

  // Hold TAB to reveal full HUD; also briefly reveal for 4.5s whenever objective/room/ink changes
  useEffect(() => {
    setBriefReveal(true);
    const t = setTimeout(() => setBriefReveal(false), 4500);
    return () => clearTimeout(t);
  }, [currentRoom, currentObjective, inkEnergy]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setTabHeld(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setTabHeld(false);
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const room = ROOMS[currentRoom];
  const showFullHud = tabHeld || briefReveal || drawerOpen;
  const lowHealth = stability <= 34;
  const activeHearts = stability > 66 ? 3 : stability > 33 ? 2 : stability > 0 ? 1 : 0;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 40, pointerEvents: 'none' }}>
      {/* TOP BAR — Visible briefly on change or while holding TAB */}
      <div
        style={{
          position: 'absolute',
          top: 18,
          left: 22,
          right: 22,
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'start',
          gap: 16,
          opacity: showFullHud ? 1 : 0,
          transition: 'opacity 0.35s ease',
        }}
      >
        {/* TOP LEFT: Location & Objective */}
        <div style={{ maxWidth: 370, paddingLeft: 12, borderLeft: '1px solid rgba(255,255,255,0.45)' }}>
          <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.24em' }}>
            {room.sectorCode} // {room.name}
          </div>
          <div style={{ fontSize: 12, color: '#f4f4f5', marginTop: 4, lineHeight: 1.45, textShadow: '0 1px 6px #000' }}>
            {currentObjective}
          </div>
          {demoMode && (
            <div style={{ fontSize: 10, color: '#ef4444', marginTop: 4, letterSpacing: '0.12em' }}>
              DEMO: {completedPuzzles.includes('puzzle_vent_card') ? 'ENTER AIRLOCK TO ESCAPE' : 'PRESS [1] TO SCAN AN OBJECT'}
            </div>
          )}
        </div>

        {/* TOP CENTER: Minimal Timer */}
        <div style={{ textAlign: 'center' }}>
          <div
            className="font-display"
            style={{
              fontSize: 26,
              lineHeight: 1,
              letterSpacing: '0.2em',
              color: timeRemainingSeconds < 60 && !settings.untimedMode ? '#dc2626' : '#e4e4e7',
              textShadow: '0 1px 8px #000',
            }}
          >
            {settings.untimedMode ? 'UNTIMED' : formatTime(timeRemainingSeconds)}
          </div>
        </div>

        {/* TOP RIGHT: Threat, Ink Energy, Utility Icons */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-start', gap: 12, pointerEvents: showFullHud ? 'auto' : 'none' }}>
          <div style={{ minWidth: 170, display: 'flex', flexDirection: 'column', gap: 6, textAlign: 'right' }}>
            <div style={{ fontSize: 10, color: threatLevel > 65 ? '#dc2626' : '#d4d4d8', letterSpacing: '0.16em' }}>
              THREAT {threatLevel}%
            </div>
            <div style={{ height: 2, background: 'rgba(255,255,255,0.14)' }}>
              <div style={{ width: `${threatLevel}%`, height: '100%', background: threatLevel > 65 ? '#dc2626' : '#e4e4e7', transition: 'width 0.3s' }} />
            </div>
            <div style={{ fontSize: 10, color: '#d4d4d8', letterSpacing: '0.16em', marginTop: 2 }}>
              INK {inkEnergy}/100
            </div>
            <div style={{ height: 2, background: 'rgba(255,255,255,0.14)' }}>
              <div style={{ width: `${inkEnergy}%`, height: '100%', background: '#d4d4d8', transition: 'width 0.3s' }} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="lab-btn"
              style={{ padding: '7px 8px', background: 'rgba(5,5,7,0.75)' }}
              title="Settings"
              onClick={() => {
                soundEngine.playClick();
                onOpenSettings();
              }}
            >
              <Settings size={14} />
            </button>
            <button
              className="lab-btn"
              style={{ padding: '7px 8px', background: 'rgba(5,5,7,0.75)', borderColor: 'rgba(220,38,38,0.45)' }}
              title="Exit to Title"
              onClick={() => {
                soundEngine.playClick();
                resetToTitle();
              }}
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* EVENT BANNER */}
      {activeBanner && (
        <div
          style={{
            position: 'absolute',
            top: 72,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '7px 18px',
            maxWidth: 480,
            textAlign: 'center',
            background: 'rgba(4, 4, 6, 0.82)',
            border: `1px solid ${activeBanner.severity === 'danger' ? '#dc2626' : 'rgba(255,255,255,0.28)'}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              fontSize: 10,
              color: activeBanner.severity === 'danger' ? '#dc2626' : '#f4f4f5',
              fontWeight: 700,
              letterSpacing: '0.2em',
            }}
          >
            <AlertTriangle size={12} /> {activeBanner.title}
          </div>
          <div style={{ fontSize: 12, color: '#d4d4d8', marginTop: 2 }}>{activeBanner.message}</div>
        </div>
      )}

      {/* PLAIN WHITE ECHO SUBTITLES (NO BOX) */}
      {settings.subtitlesEnabled && latestSubtitle && (
        <div
          style={{
            position: 'absolute',
            bottom: 94,
            left: '50%',
            transform: 'translateX(-50%)',
            maxWidth: 640,
            fontSize: 14,
            fontFamily: 'Georgia, serif',
            fontStyle: 'italic',
            color: '#f4f4f5',
            textAlign: 'center',
            textShadow: '0 2px 10px rgba(0,0,0,0.98), 0 0 4px rgba(0,0,0,0.95)',
            letterSpacing: '0.04em',
          }}
        >
          “{latestSubtitle}”
        </div>
      )}

      {/* INVENTORY POPOVER DRAWER */}
      {drawerOpen && (
        <div
          className="lab-panel"
          style={{
            position: 'fixed',
            bottom: 112,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 'min(92vw, 440px)',
            maxHeight: 260,
            overflowY: 'auto',
            padding: 16,
            pointerEvents: 'auto',
            zIndex: 55,
            borderColor: 'rgba(255,255,255,0.3)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 11, color: '#e4e4e7', letterSpacing: '0.2em' }}>
              INVENTORY ({inventory.length})
            </span>
            <button className="lab-btn" style={{ padding: '3px 7px' }} onClick={onToggleDrawer}>
              <X size={13} />
            </button>
          </div>

          {inventory.length === 0 ? (
            <div style={{ fontSize: 12, color: '#71717a', padding: '10px 0' }}>
              Empty. Press <strong>[1]</strong> to scan an object or <strong>[2]</strong> to draw a tool.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {inventory.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: 10,
                    background: 'rgba(8,8,10,0.95)',
                    border: item.isCursed
                      ? '1px solid #dc2626'
                      : '1px solid rgba(255,255,255,0.18)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 12, color: '#f4f4f5' }}>{item.name}</strong>
                    <button
                      className="lab-btn"
                      style={{ padding: '4px 12px', fontSize: 10 }}
                      onClick={() => onUseItem(item)}
                    >
                      USE
                    </button>
                  </div>
                  <div style={{ fontSize: 10, color: '#d4d4d8', marginTop: 4 }}>+ {item.benefit}</div>
                  <div style={{ fontSize: 10, color: '#dc2626', marginTop: 2 }}>! {item.risk}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MINIMAL BOTTOM-CENTER: Stamina (only when sprinting), Noise Ring, 3 Health Icons */}
      <div
        style={{
          position: 'absolute',
          bottom: 18,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
        }}
      >
        {/* Stamina bar ONLY while sprinting/recovering (< 99) */}
        {stamina < 99 && (
          <div style={{ width: 120, height: 2, background: 'rgba(255,255,255,0.18)' }}>
            <div style={{ width: `${stamina}%`, height: '100%', background: '#f4f4f5', transition: 'width 0.1s' }} />
          </div>
        )}

        {/* Action buttons appear only while holding TAB or drawer open */}
        {showFullHud && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 8px',
              background: 'rgba(5, 5, 7, 0.82)',
              border: '1px solid rgba(255,255,255,0.2)',
              pointerEvents: 'auto',
            }}
          >
            <button className="lab-btn" style={{ padding: '6px 11px', fontSize: 11 }} onClick={onOpenObjectScanner}>
              <Camera size={13} /> [1] SCAN
            </button>
            <button className="lab-btn" style={{ padding: '6px 11px', fontSize: 11 }} onClick={onOpenSketchbook}>
              <Pencil size={13} /> [2] DRAW
            </button>
            <button className="lab-btn" style={{ padding: '6px 11px', fontSize: 11 }} onClick={onOpenEcho}>
              <Radio size={13} /> [3] ECHO
            </button>
            <button
              className="lab-btn"
              style={{ padding: '6px 11px', fontSize: 11 }}
              onClick={() => {
                soundEngine.playClick();
                onToggleDrawer();
              }}
            >
              <Briefcase size={13} /> [I] ITEMS ({inventory.length})
            </button>
            {activeCompanion && (
              <button className="lab-btn" style={{ padding: '6px 10px', fontSize: 11 }} onClick={onUseCompanion}>
                <Sparkles size={12} /> {activeCompanion.name} ({activeCompanion.usesRemaining})
              </button>
            )}
          </div>
        )}

        {/* 3 Small Health Icons + Noise Ring + Crouch/Flashlight whisper */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {settings.showNoiseRing && (
            <div
              title="Noise emitted"
              style={{
                width: 18,
                height: 18,
                borderRadius: '50%',
                border: `1px solid ${noiseLevel > 0.65 ? '#dc2626' : 'rgba(255,255,255,0.45)'}`,
                transform: `scale(${0.75 + noiseLevel * 0.75})`,
                opacity: noiseLevel > 0.1 ? 0.35 + noiseLevel * 0.65 : 0.15,
                transition: 'transform 0.12s, opacity 0.15s',
              }}
            />
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {[0, 1, 2].map((i) => {
              const filled = i < activeHearts;
              const color = !filled ? 'rgba(255,255,255,0.16)' : lowHealth ? '#dc2626' : '#e4e4e7';
              return <Heart key={i} size={13} color={color} fill={filled ? color : 'none'} />;
            })}
            {shieldActive && <Shield size={13} color="#e4e4e7" />}
          </div>

          <span style={{ fontSize: 10, color: 'rgba(212,212,216,0.45)', letterSpacing: '0.14em' }}>
            {isCrouching ? 'CROUCH' : flashlightOn ? '[F] LIGHT ON' : '[F] LIGHT OFF'} • [TAB] HUD
          </span>
        </div>
      </div>
    </div>
  );
};

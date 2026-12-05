import React from 'react';
import { X, Volume2, ShieldAlert, Eye } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import type { HorrorIntensity } from '../../shared/types';
import { soundEngine } from '../audio/soundEngine';

interface SettingsModalProps {
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose }) => {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);

  const intensities: { id: HorrorIntensity; desc: string }[] = [
    { id: 'LOW', desc: 'Atmospheric suspense only. No sudden jumpscares.' },
    { id: 'NORMAL', desc: 'Balanced psychological horror & occasional jumpscares.' },
    { id: 'NIGHTMARE', desc: 'Relentless pacing, faster threat buildup & deeper dread.' },
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'rgba(2, 3, 5, 0.86)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="lab-panel-red"
        style={{
          width: '100%',
          maxWidth: 560,
          maxHeight: '88vh',
          overflowY: 'auto',
          padding: 24,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 11, color: '#dc2626', letterSpacing: '0.2em' }}>LAB-09 // CONFIGURATION</div>
            <h2 className="font-display" style={{ fontSize: 32, color: '#f4f4f5' }}>
              EXPERIMENT SETTINGS
            </h2>
          </div>
          <button
            className="lab-btn"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            style={{ padding: '6px 10px' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Horror Intensity */}
        <div style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: 12, color: '#fca5a5' }}>
            <ShieldAlert size={14} /> HORROR INTENSITY
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {intensities.map((lvl) => {
              const active = settings.horrorIntensity === lvl.id;
              return (
                <button
                  key={lvl.id}
                  onClick={() => {
                    soundEngine.playClick();
                    updateSettings({ horrorIntensity: lvl.id });
                  }}
                  style={{
                    padding: '10px 8px',
                    textAlign: 'left',
                    background: active ? 'rgba(185, 28, 28, 0.45)' : 'rgba(15, 17, 22, 0.85)',
                    border: active ? '1px solid #ef4444' : '1px solid rgba(255,255,255,0.12)',
                    color: active ? '#fff' : '#a1a1aa',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{lvl.id}</div>
                  <div style={{ fontSize: 10, marginTop: 4, lineHeight: 1.35, color: '#a1a1aa' }}>
                    {lvl.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Audio Sliders */}
        <div style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: 12, color: '#7dd3fc' }}>
            <Volume2 size={14} /> AUDIO CHANNELS
          </div>
          {[
            { label: 'Master Volume', key: 'masterVolume' as const },
            { label: 'ECHO Voice Volume', key: 'voiceVolume' as const },
            { label: 'Ambience & SFX Volume', key: 'sfxVolume' as const },
          ].map((item) => (
            <div key={item.key} style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span>{item.label}</span>
                <span style={{ color: '#7dd3fc' }}>{Math.round(settings[item.key] * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings[item.key]}
                onChange={(e) => updateSettings({ [item.key]: parseFloat(e.target.value) })}
                style={{ width: '100%', accentColor: '#dc2626' }}
              />
            </div>
          ))}
        </div>

        {/* Graphics Preset & Controls */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, color: '#fde047', marginBottom: 8 }}>3D GRAPHICS PRESET & CONTROLS</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
            {(['LOW', 'MEDIUM', 'HIGH'] as const).map((preset) => {
              const active = settings.graphicsQuality === preset;
              return (
                <button
                  key={preset}
                  onClick={() => {
                    soundEngine.playClick();
                    updateSettings({ graphicsQuality: preset });
                  }}
                  style={{
                    padding: '8px',
                    background: active ? 'rgba(14, 42, 68, 0.72)' : 'rgba(15, 17, 22, 0.85)',
                    border: active ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.12)',
                    color: active ? '#fff' : '#a1a1aa',
                    cursor: 'pointer',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {preset}
                </button>
              );
            })}
          </div>
          <div style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
              <span>Brightness / Gamma Calibration</span>
              <span style={{ color: '#e4e4e7' }}>{Math.round(settings.brightness * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.8}
              step={0.05}
              value={settings.brightness}
              onChange={(e) => updateSettings({ brightness: parseFloat(e.target.value) })}
              style={{ width: '100%', accentColor: '#e4e4e7' }}
            />
          </div>
          <div style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
              <span>Mouse Look Sensitivity</span>
              <span style={{ color: '#7dd3fc' }}>{settings.mouseSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.0}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => updateSettings({ mouseSensitivity: parseFloat(e.target.value) })}
              style={{ width: '100%', accentColor: '#38bdf8' }}
            />
          </div>
        </div>

        {/* Safety & Accessibility Toggles */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: 12, color: '#86efac' }}>
            <Eye size={14} /> SAFETY & ACCESSIBILITY
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { label: 'Jumpscares Enabled', key: 'jumpscaresEnabled' as const },
              { label: 'Flashing Effects', key: 'flashingEffects' as const },
              { label: 'Reduced Motion', key: 'reducedMotion' as const },
              { label: 'ECHO Subtitles', key: 'subtitlesEnabled' as const },
              { label: 'Untimed Mode (No Timer)', key: 'untimedMode' as const },
              { label: 'Invert Mouse Y-Axis', key: 'invertY' as const },
              { label: 'Click-to-Move Rail Mode', key: 'railMode' as const },
              { label: 'Show Sound Noise Ring', key: 'showNoiseRing' as const },
            ].map((toggle) => (
              <label
                key={toggle.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 10px',
                  background: 'rgba(15, 17, 22, 0.85)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                <span>{toggle.label}</span>
                <input
                  type="checkbox"
                  checked={settings[toggle.key]}
                  onChange={(e) => updateSettings({ [toggle.key]: e.target.checked })}
                  style={{ accentColor: '#dc2626', width: 16, height: 16 }}
                />
              </label>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 22, display: 'flex', justifyContent: 'flex-end' }}>
          <button
            className="lab-btn lab-btn-primary"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
          >
            CONFIRM & CLOSE
          </button>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { X, Pencil, Camera, Radio, Shield } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'rgba(2, 3, 5, 0.88)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div className="lab-panel" style={{ width: '100%', maxWidth: 640, maxHeight: '88vh', overflowY: 'auto', padding: 26 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <div>
            <div style={{ fontSize: 11, color: '#38bdf8', letterSpacing: '0.2em' }}>LAB-09 // SURVIVAL BRIEFING</div>
            <h2 className="font-display" style={{ fontSize: 34, color: '#f4f4f5' }}>
              HOW TO SURVIVE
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 13, lineHeight: 1.55, color: '#d4d4d8' }}>
          <div style={{ padding: 14, border: '1px solid rgba(220,38,38,0.35)', background: 'rgba(127,29,29,0.16)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#fca5a5', fontWeight: 700, marginBottom: 4 }}>
              <Pencil size={15} /> 1. DRAW THE NIGHTMARE
            </div>
            Hold a physical hand-drawn creature up to your webcam (or upload an image). Google Gemini analyzes your drawing’s eyes, limbs, wings, and teeth to forge a personalized monster with matching abilities—and brings your actual sketch into LAB-09.
          </div>

          <div style={{ padding: 14, border: '1px solid rgba(56,189,248,0.3)', background: 'rgba(14,42,68,0.2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#7dd3fc', fontWeight: 700, marginBottom: 4 }}>
              <Camera size={15} /> 2. SCAN REAL-WORLD OBJECTS
            </div>
            Stuck on a puzzle? Click <strong>SCAN OBJECT</strong> and hold up any ordinary household item—a ruler, flashlight, mirror, coin, or plushie. Gemini evaluates its physical properties and introduces it into the escape room with both a <strong>Benefit</strong> and a <strong>Risk</strong>.
          </div>

          <div style={{ padding: 14, border: '1px solid rgba(250,204,21,0.3)', background: 'rgba(66,42,10,0.2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#fde047', fontWeight: 700, marginBottom: 4 }}>
              <Shield size={15} /> 3. THE FORBIDDEN SKETCHBOOK & INK ENERGY
            </div>
            You begin with <strong>100 Ink Energy</strong>. Draw tools, shields, lights, or even a loyal <strong>Companion Creature</strong> on paper and materialize them. Manage your Ink carefully—overpowered shortcuts are rejected or rebalanced by LAB-09.
          </div>

          <div style={{ padding: 14, border: '1px solid rgba(74,222,128,0.3)', background: 'rgba(10,46,24,0.2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#86efac', fontWeight: 700, marginBottom: 4 }}>
              <Radio size={15} /> 4. TALK TO ECHO & UNLOCK 4 ENDINGS
            </div>
            Speak or type to ECHO through the lab terminal. Explore all three sectors—Containment Chamber, Observation Corridor, and Imagination Core—to achieve <strong>Containment</strong>, <strong>Escape</strong>, or uncover <strong>The Truth</strong>.
          </div>
        </div>

        <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
          <button
            className="lab-btn lab-btn-danger"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
          >
            UNDERSTOOD
          </button>
        </div>
      </div>
    </div>
  );
};

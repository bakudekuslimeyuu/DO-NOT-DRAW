import React, { useEffect, useRef, useState } from 'react';
import { Camera, Mic, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../audio/soundEngine';

export const CalibrationScreen: React.FC = () => {
  const setPhase = useGameStore((s) => s.setPhase);
  const setPermissions = useGameStore((s) => s.setPermissions);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [camState, setCamState] = useState<'idle' | 'granted' | 'denied'>('idle');
  const [micState, setMicState] = useState<'idle' | 'granted' | 'denied'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopStream();
  }, []);

  const requestDevices = async () => {
    soundEngine.playClick();
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCamState('granted');
      setMicState('granted');
      setPermissions('granted', 'granted');
      soundEngine.playScanComplete();
    } catch {
      // Try video only
      try {
        const vStream = await navigator.mediaDevices.getUserMedia({ video: true });
        streamRef.current = vStream;
        if (videoRef.current) {
          videoRef.current.srcObject = vStream;
        }
        setCamState('granted');
        setMicState('denied');
        setPermissions('granted', 'denied');
        setErrorMsg('Microphone unavailable. Text input for ECHO is automatically enabled.');
      } catch {
        setCamState('denied');
        setMicState('denied');
        setPermissions('denied', 'denied');
        setErrorMsg(
          'Webcam/Mic access denied or unavailable. You can still play fully using Image Upload and Text Input.'
        );
      }
    }
  };

  const handleContinue = () => {
    soundEngine.playClick();
    stopStream();
    setPhase('OPENING');
  };

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        background: '#050507',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <div className="lab-panel" style={{ width: '100%', maxWidth: 780, padding: 28 }}>
        <div style={{ fontSize: 11, color: '#38bdf8', letterSpacing: '0.24em', marginBottom: 6 }}>
          LAB-09 // BIOMETRIC & OPTICAL CALIBRATION
        </div>
        <h2 className="font-display" style={{ fontSize: 40, color: '#f4f4f5', marginBottom: 10 }}>
          SENSORY LINK SETUP
        </h2>
        <p style={{ fontSize: 13, color: '#a1a1aa', lineHeight: 1.55, marginBottom: 22 }}>
          DO NOT DRAW bridges your desk and LAB-09. Keep a sheet of <strong>paper, a pen</strong>, and a few ordinary household objects nearby. Camera frames are only captured when you explicitly scan and are never permanently stored.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 20, marginBottom: 22 }}>
          {/* Camera Preview Box */}
          <div
            style={{
              position: 'relative',
              background: '#020305',
              border: '1px solid rgba(56,189,248,0.35)',
              aspectRatio: '16 / 10',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: camState === 'granted' ? 'block' : 'none',
                filter: 'contrast(1.1) saturate(0.7)',
              }}
            />
            {camState !== 'granted' && (
              <div style={{ textAlign: 'center', padding: 18, color: '#71717a', fontSize: 12 }}>
                <Camera size={32} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
                <div>OPTICAL FEED STANDBY</div>
                <div style={{ fontSize: 11, marginTop: 4 }}>Click “Enable Camera & Mic” to preview</div>
              </div>
            )}
            {camState === 'granted' && (
              <div
                style={{
                  position: 'absolute',
                  top: 8,
                  left: 10,
                  fontSize: 10,
                  color: '#4ade80',
                  background: 'rgba(0,0,0,0.7)',
                  padding: '2px 8px',
                  border: '1px solid rgba(74,222,128,0.4)',
                }}
              >
                ● CAM ACTIVE
              </div>
            )}
          </div>

          {/* Status & Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  padding: 12,
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: 'rgba(12,14,18,0.85)',
                  fontSize: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Camera size={14} color="#38bdf8" />
                  <strong>WEBCAM:</strong>
                  <span style={{ color: camState === 'granted' ? '#4ade80' : camState === 'denied' ? '#f59e0b' : '#a1a1aa' }}>
                    {camState === 'granted' ? 'READY' : camState === 'denied' ? 'UPLOAD FALLBACK' : 'NOT CHECKED'}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: '#71717a' }}>Used only during drawing & object scans.</div>
              </div>

              <div
                style={{
                  padding: 12,
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: 'rgba(12,14,18,0.85)',
                  fontSize: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Mic size={14} color="#38bdf8" />
                  <strong>MICROPHONE:</strong>
                  <span style={{ color: micState === 'granted' ? '#4ade80' : micState === 'denied' ? '#f59e0b' : '#a1a1aa' }}>
                    {micState === 'granted' ? 'READY' : micState === 'denied' ? 'TEXT FALLBACK' : 'NOT CHECKED'}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: '#71717a' }}>Used when speaking to ECHO (optional).</div>
              </div>
            </div>

            <button className="lab-btn lab-btn-primary" onClick={requestDevices}>
              <ShieldCheck size={15} /> ENABLE CAMERA & MIC
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 14px',
              background: 'rgba(120, 53, 15, 0.25)',
              border: '1px solid rgba(245, 158, 11, 0.45)',
              color: '#fde68a',
              fontSize: 12,
              marginBottom: 18,
            }}
          >
            <AlertCircle size={15} /> {errorMsg}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            className="lab-btn"
            onClick={() => {
              soundEngine.playClick();
              setPermissions('denied', 'denied');
              handleContinue();
            }}
          >
            CONTINUE WITHOUT CAMERA (UPLOAD / TEXT MODE)
          </button>

          <button className="lab-btn lab-btn-danger" onClick={handleContinue}>
            ENTER LAB-09 <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};

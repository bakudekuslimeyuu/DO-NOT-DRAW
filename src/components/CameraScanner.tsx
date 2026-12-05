import React, { useEffect, useRef, useState } from 'react';
import { Camera, Upload, RotateCcw, Check, X, Sparkles, AlertTriangle } from 'lucide-react';
import { captureVideoFrame, generateSampleSketchDataUrl } from '../utils/imageProcessing';
import { soundEngine } from '../audio/soundEngine';

interface CameraScannerProps {
  title: string;
  subtitle: string;
  loadingText: string;
  submitLabel: string;
  showIntentionInput?: boolean;
  intentionPlaceholder?: string;
  showSampleSketchButton?: boolean;
  onCancel?: () => void;
  onSubmit: (imageDataUrl: string, intention: string, allowOfflineFallback: boolean) => Promise<void>;
}

export const CameraScanner: React.FC<CameraScannerProps> = ({
  title,
  subtitle,
  loadingText,
  submitLabel,
  showIntentionInput = false,
  intentionPlaceholder = 'Describe what you intend to do with this...',
  showSampleSketchButton = false,
  onCancel,
  onSubmit,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [camActive, setCamActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [intention, setIntention] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCamActive(false);
  };

  const startCamera = async () => {
    setCamError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 960 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCamActive(true);
    } catch {
      setCamError('Camera unavailable or permission denied. Upload an image instead.');
      setCamActive(false);
    }
  };

  useEffect(() => {
    void startCamera();
    return () => stopCamera();
  }, []);

  const handleCapture = () => {
    if (!videoRef.current) return;
    soundEngine.playClick();
    const frame = captureVideoFrame(videoRef.current);
    if (frame) {
      setCapturedImage(frame);
      stopCamera();
    }
  };

  const handleRetake = () => {
    soundEngine.playClick();
    setCapturedImage(null);
    setSubmitError(null);
    void startCamera();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        soundEngine.playScanComplete();
        setCapturedImage(reader.result);
        setSubmitError(null);
        stopCamera();
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUseSample = () => {
    soundEngine.playClick();
    const sample = generateSampleSketchDataUrl();
    setCapturedImage(sample);
    setSubmitError(null);
    stopCamera();
  };

  const runSubmit = async (allowOfflineFallback: boolean) => {
    if (!capturedImage) return;
    setIsSubmitting(true);
    setSubmitError(null);
    soundEngine.playClick();
    try {
      await onSubmit(capturedImage, intention.trim(), allowOfflineFallback);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Scan failed. Please retry.';
      setSubmitError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="lab-panel"
      style={{
        width: '100%',
        maxWidth: 740,
        maxHeight: '92vh',
        overflowY: 'auto',
        padding: 20,
        borderColor: 'rgba(56, 189, 248, 0.4)',
        position: 'relative',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: 11, color: '#38bdf8', letterSpacing: '0.2em' }}>LAB-09 // OPTICAL SCANNER</div>
          <h3 className="font-display" style={{ fontSize: 34, color: '#f4f4f5' }}>
            {title}
          </h3>
          <p style={{ fontSize: 12, color: '#a1a1aa', marginTop: 2 }}>{subtitle}</p>
        </div>
        {onCancel && (
          <button
            className="lab-btn"
            style={{ padding: '6px 10px' }}
            onClick={() => {
              stopCamera();
              onCancel();
            }}
            disabled={isSubmitting}
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Viewport */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '16 / 9',
          maxHeight: '44vh',
          background: '#020305',
          border: '1px solid rgba(255,255,255,0.16)',
          overflow: 'hidden',
          marginBottom: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {!capturedImage ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: camActive ? 'block' : 'none',
              }}
            />
            {/* Framing reticle */}
            <div
              style={{
                position: 'absolute',
                inset: '12%',
                border: '1px dashed rgba(56, 189, 248, 0.5)',
                pointerEvents: 'none',
              }}
            />
            {camActive && (
              <div
                style={{
                  position: 'absolute',
                  top: 10,
                  left: 12,
                  fontSize: 11,
                  color: '#4ade80',
                  background: 'rgba(0,0,0,0.72)',
                  padding: '3px 8px',
                  border: '1px solid rgba(74,222,128,0.4)',
                }}
              >
                ● CAM ACTIVE — FRAME CLEARLY IN CENTER
              </div>
            )}
            {!camActive && (
              <div style={{ textAlign: 'center', padding: 20, color: '#a1a1aa', fontSize: 12 }}>
                <Camera size={32} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
                <div>{camError || 'Initializing optical sensor...'}</div>
              </div>
            )}
          </>
        ) : (
          <img
            src={capturedImage}
            alt="Captured scan"
            style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#070709' }}
          />
        )}

        {isSubmitting && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(3, 5, 8, 0.88)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
              zIndex: 10,
            }}
          >
            <div
              className="animate-glitch font-display"
              style={{ fontSize: 32, color: '#ef4444', letterSpacing: '0.2em' }}
            >
              {loadingText}
            </div>
            <div style={{ fontSize: 11, color: '#7dd3fc' }}>
              TRANSMITTING MULTIMODAL TELEMETRY TO GEMINI CORE...
            </div>
          </div>
        )}
      </div>

      {/* Optional Intention Input */}
      {showIntentionInput && (
        <div style={{ marginBottom: 14 }}>
          <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', marginBottom: 6 }}>
            INTENDED USE (OPTIONAL — HELPS GEMINI EVALUATE CREATIVE SOLUTIONS):
          </label>
          <input
            type="text"
            className="lab-input"
            value={intention}
            onChange={(e) => setIntention(e.target.value)}
            placeholder={intentionPlaceholder}
            disabled={isSubmitting}
          />
        </div>
      )}

      {/* Error + Offline Sample Recovery */}
      {submitError && (
        <div
          style={{
            padding: '10px 14px',
            marginBottom: 14,
            background: 'rgba(127, 29, 29, 0.3)',
            border: '1px solid #ef4444',
            color: '#fecaca',
            fontSize: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={15} /> {submitError}
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              className="lab-btn"
              style={{ padding: '6px 12px', fontSize: 11 }}
              onClick={() => void runSubmit(false)}
              disabled={isSubmitting}
            >
              RETRY LIVE GEMINI
            </button>
            <button
              className="lab-btn lab-btn-primary"
              style={{ padding: '6px 12px', fontSize: 11 }}
              onClick={() => void runSubmit(true)}
              disabled={isSubmitting}
            >
              USE OFFLINE SAMPLE MODE
            </button>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileUpload}
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {!capturedImage ? (
            <button
              className="lab-btn lab-btn-primary"
              onClick={handleCapture}
              disabled={!camActive || isSubmitting}
            >
              <Camera size={15} /> CAPTURE FRAME
            </button>
          ) : (
            <button className="lab-btn" onClick={handleRetake} disabled={isSubmitting}>
              <RotateCcw size={15} /> RETAKE
            </button>
          )}

          <button
            className="lab-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSubmitting}
          >
            <Upload size={15} /> UPLOAD IMAGE
          </button>

          {showSampleSketchButton && (
            <button
              className="lab-btn"
              style={{ borderColor: 'rgba(250,204,21,0.4)', color: '#fde047' }}
              onClick={handleUseSample}
              disabled={isSubmitting}
            >
              <Sparkles size={14} /> SAMPLE SKETCH
            </button>
          )}
        </div>

        <button
          className="lab-btn lab-btn-danger"
          disabled={!capturedImage || isSubmitting}
          onClick={() => void runSubmit(false)}
        >
          <Check size={15} /> {submitLabel}
        </button>
      </div>
    </div>
  );
};

import React, { useRef, useState } from 'react';
import { generateSampleSketchDataUrl } from '../utils/imageProcessing';

interface SketchPadProps {
  title: string;
  subtitle: string;
  loadingText: string;
  submitLabel: string;
  showIntentionInput?: boolean;
  intentionPlaceholder?: string;
  showSampleSketchButton?: boolean;
  previewDefault?: boolean;
  onCancel?: () => void;
  onSubmit: (image: string, intention: string, allowOfflineFallback: boolean, isDefault?: boolean) => Promise<void>;
}

export const SketchPad: React.FC<SketchPadProps> = ({
  title, subtitle, loadingText, submitLabel, showIntentionInput,
  intentionPlaceholder, showSampleSketchButton, previewDefault, onCancel, onSubmit,
}) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<number | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const [defaultSketch, setDefaultSketch] = useState<string | null>(null);
  const [intention, setIntention] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const draw = (event: React.PointerEvent<HTMLCanvasElement>, start: boolean) => {
    if (busy || (start ? pointer.current !== null : pointer.current !== event.pointerId)) return;
    const surface = event.currentTarget;
    const context = surface.getContext('2d');
    if (!context) return;
    const bounds = surface.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * surface.width / bounds.width;
    const y = (event.clientY - bounds.top) * surface.height / bounds.height;
    if (start) {
      setDefaultSketch(null);
      pointer.current = event.pointerId;
      surface.setPointerCapture(event.pointerId);
      context.beginPath();
      context.moveTo(x, y);
      setHasInk(true);
    }
    context.strokeStyle = '#141418';
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.lineTo(x + (start ? 0.1 : 0), y);
    context.stroke();
    context.beginPath();
    context.moveTo(x, y);
  };

  const submit = async (sample: boolean) => {
    if (busy || !canvas.current || (!sample && !hasInk)) return;
    setBusy(true);
    setError('');
    try {
      const surface = canvas.current;
      const context = surface.getContext('2d');
      if (!sample && context) {
        context.save();
        context.globalCompositeOperation = 'destination-over';
        context.fillStyle = '#fff';
        context.fillRect(0, 0, surface.width, surface.height);
        context.restore();
      }
      await onSubmit(defaultSketch ?? (sample ? generateSampleSketchDataUrl() : surface.toDataURL()),
        intention, true, defaultSketch !== null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not submit the sketch. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const loadDefault = async () => {
    const surface = canvas.current;
    const context = surface?.getContext('2d');
    if (!surface || !context) return;
    setBusy(true);
    setError('');
    try {
      const source = generateSampleSketchDataUrl();
      const image = new Image();
      image.src = source;
      await image.decode();
      context.fillStyle = '#f3efe6';
      context.fillRect(0, 0, surface.width, surface.height);
      context.drawImage(image, (surface.width - surface.height) / 2, 0, surface.height, surface.height);
      setDefaultSketch(source);
      setHasInk(true);
    } catch {
      setError('Could not load the default sketch. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="lab-panel" style={{ width: 'min(100%, 560px)', padding: 20, maxHeight: '85vh', overflowY: 'auto' }}>
      <h2 style={{ marginTop: 0 }}>{title}</h2>
      <p>{subtitle}</p>
      <canvas
        ref={canvas}
        width={520}
        height={280}
        aria-label="Sketch area"
        style={{ width: '100%', background: '#fff', touchAction: 'none', cursor: 'crosshair', display: 'block' }}
        onPointerDown={(event) => draw(event, true)}
        onPointerMove={(event) => draw(event, false)}
        onLostPointerCapture={() => { pointer.current = null; }}
      />
      {showIntentionInput && (
        <input className="lab-input" aria-label="Intended use" placeholder={intentionPlaceholder}
          value={intention} onChange={(event) => setIntention(event.target.value)} style={{ width: '100%', marginTop: 12 }} />
      )}
      {error && <p role="alert">{error}</p>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        <button className="lab-btn lab-btn-primary" disabled={busy || !hasInk} onClick={() => void submit(false)}>
          {busy ? loadingText : submitLabel}
        </button>
        <button className="lab-btn" disabled={busy || !hasInk} onClick={() => {
          const surface = canvas.current;
          surface?.getContext('2d')?.clearRect(0, 0, surface.width, surface.height);
          setHasInk(false);
          setDefaultSketch(null);
        }}>Clear</button>
        {showSampleSketchButton && (
          <button className="lab-btn" disabled={busy} onClick={() => void (previewDefault ? loadDefault() : submit(true))}>
            {previewDefault ? 'Use Default' : 'Use sample sketch'}
          </button>
        )}
        {onCancel && <button className="lab-btn" disabled={busy} onClick={onCancel}>Back</button>}
      </div>
    </section>
  );
};

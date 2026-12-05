import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';

interface EndingCutsceneProps {
  src: string;
  onFinished: () => void;
}

/**
 * Full-screen ending video (good = escape, bad = caught). Plays once, then hands
 * off to the ending screen. Click / Space / Enter / Esc skips it.
 */
export const EndingCutscene: React.FC<EndingCutsceneProps> = ({ src, onFinished }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const finishedRef = useRef(false);
  const [needsTap, setNeedsTap] = useState(false);

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinished();
  };

  useEffect(() => {
    soundEngine.setCutsceneMute(true);
    document.exitPointerLock?.();

    const video = videoRef.current;
    if (video) {
      video.play().catch(() => {
        // Browser blocked autoplay with sound: start muted and offer a tap for audio.
        video.muted = true;
        setNeedsTap(true);
        video.play().catch(() => finish());
      });
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      soundEngine.setCutsceneMute(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  const handleClick = () => {
    const video = videoRef.current;
    if (needsTap && video) {
      video.muted = false;
      setNeedsTap(false);
      return;
    }
    finish();
  };

  return (
    <div
      onClick={handleClick}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: '#000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
      }}
    >
      <video
        ref={videoRef}
        src={src}
        playsInline
        preload="auto"
        onEnded={finish}
        onError={finish}
        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 18,
          right: 24,
          fontSize: 11,
          letterSpacing: '0.2em',
          color: 'rgba(255,255,255,0.45)',
        }}
      >
        {needsTap ? 'CLICK FOR SOUND' : 'CLICK OR SPACE TO SKIP'}
      </div>
    </div>
  );
};

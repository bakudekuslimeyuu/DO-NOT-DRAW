import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { useGameStore } from '../store/gameStore';
import { apiEchoChat } from '../utils/api';

interface SpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface Recording {
  mic: SpeechRecognition;
  transcript: string;
  released: boolean;
  ended: boolean;
}

export function useEchoPushToTalk(blocked: boolean) {
  const [status, setStatus] = useState<'idle' | 'listening' | 'thinking'>('idle');
  const blockedRef = useRef(blocked);
  const cancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    blockedRef.current = blocked;
    if (blocked) cancelRef.current?.();
  }, [blocked]);

  useEffect(() => {
    const browser = window as Window & {
      SpeechRecognition?: new () => SpeechRecognition;
      webkitSpeechRecognition?: new () => SpeechRecognition;
    };
    const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    let recording: Recording | null = null;
    let pending = false;
    let active = true;

    const cancelRecording = () => {
      const previous = recording;
      recording = null;
      if (previous && !previous.ended) previous.mic.abort();
      if (active && !pending) setStatus('idle');
    };
    cancelRef.current = cancelRecording;

    const submit = async (session: Recording) => {
      if (recording !== session) return;
      recording = null;
      const text = session.transcript.trim();
      if (!text) {
        setStatus('idle');
        useGameStore.getState().showBanner('ECHO', 'No speech heard. Hold T while you speak.', 'info');
        return;
      }

      pending = true;
      setStatus('thinking');
      const game = useGameStore.getState();
      game.addDialogue('PLAYER', text);
      const canReply = () => active && useGameStore.getState().phase === 'PLAYING';
      try {
        const reply = await apiEchoChat(text, {
          currentRoom: game.currentRoom,
          currentObjective: game.currentObjective,
          monsterName: game.monsterProfile?.name ?? 'the entity',
          monsterFeatures: game.monsterProfile?.visibleFeatures ?? [],
          monsterWeaknesses: game.monsterProfile?.weaknesses ?? [],
          completedPuzzles: game.completedPuzzles,
          scannedObjects: game.scannedObjectsLog,
          threatLevel: game.threatLevel,
        }, game.offlineFallbackEnabled || game.serverHealth.offlineSampleMode);
        if (canReply()) game.addDialogue('ECHO', reply.reply, reply.tone, true);
      } catch {
        if (canReply()) game.addDialogue('ECHO', 'Signal lost. Try calling me again.', 'unsettling', true);
      } finally {
        pending = false;
        if (active) setStatus('idle');
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'KeyT' || event.repeat || blockedRef.current || recording || pending) return;
      if (event.target instanceof HTMLElement &&
          (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;
      event.preventDefault();
      if (!Recognition) {
        useGameStore.getState().showBanner('ECHO', 'Voice input is unavailable in this browser.', 'warning');
        return;
      }

      try {
        const mic = new Recognition();
        const session = { mic, transcript: '', released: false, ended: false };
        recording = session;
        mic.lang = 'en-US';
        mic.continuous = true;
        mic.interimResults = true;
        mic.onresult = ({ results }) => {
          if (recording !== session) return;
          session.transcript = Array.from(results, result => result[0]?.transcript ?? '').join(' ');
        };
        mic.onend = () => {
          if (recording !== session) return;
          session.ended = true;
          if (session.released) void submit(session);
        };
        mic.onerror = ({ error }) => {
          if (recording !== session || error === 'no-speech') return;
          cancelRecording();
          useGameStore.getState().showBanner('ECHO', error === 'not-allowed'
            ? 'Allow microphone access in your browser to talk to Echo.'
            : 'Microphone unavailable. Try holding T again.', 'warning');
        };
        soundEngine.stopEcho();
        useGameStore.getState().clearSubtitle();
        mic.start();
        setStatus('listening');
      } catch {
        cancelRecording();
        useGameStore.getState().showBanner('ECHO', 'Could not start the microphone.', 'warning');
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'KeyT' || !recording || recording.released) return;
      const session = recording;
      session.released = true;
      setStatus('thinking');
      if (session.ended) {
        void submit(session);
      } else {
        try {
          session.mic.stop();
        } catch {
          cancelRecording();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', cancelRecording);
    return () => {
      active = false;
      cancelRecording();
      cancelRef.current = null;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', cancelRecording);
    };
  }, []);

  return status;
}

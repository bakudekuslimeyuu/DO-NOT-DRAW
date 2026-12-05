import React, { useEffect, useRef, useState } from 'react';
import { X, Send, Mic, MicOff, Radio } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { apiEchoChat } from '../utils/api';
import { soundEngine } from '../audio/soundEngine';

interface EchoTerminalProps {
  onClose: () => void;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}

const QUICK_PROMPTS = [
  'Can I trust you?',
  'Give me a hint for this room.',
  'What is my creature’s weakness?',
  'Why did you make me draw it?',
];

export const EchoTerminal: React.FC<EchoTerminalProps> = ({ onClose }) => {
  const dialogueHistory = useGameStore((s) => s.dialogueHistory);
  const addDialogue = useGameStore((s) => s.addDialogue);
  const monsterProfile = useGameStore((s) => s.monsterProfile);
  const currentRoom = useGameStore((s) => s.currentRoom);
  const completedPuzzles = useGameStore((s) => s.completedPuzzles);
  const scannedObjectsLog = useGameStore((s) => s.scannedObjectsLog);
  const threatLevel = useGameStore((s) => s.threatLevel);
  const executeGameAction = useGameStore((s) => s.executeGameAction);
  const serverHealth = useGameStore((s) => s.serverHealth);
  const offlineFallbackEnabled = useGameStore((s) => s.offlineFallbackEnabled);

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const recognition = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => () => {
    const active = recognition.current;
    recognition.current = null;
    active?.abort();
  }, []);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending || recognition.current) return;
    soundEngine.playClick();
    addDialogue('PLAYER', trimmed);
    setInput('');
    setSending(true);

    try {
      const res = await apiEchoChat(
        trimmed,
        {
          currentRoom,
          monsterName: monsterProfile?.name || 'the entity',
          monsterFeatures: monsterProfile?.visibleFeatures || [],
          monsterWeaknesses: monsterProfile?.weaknesses || [],
          completedPuzzles,
          scannedObjects: scannedObjectsLog,
          threatLevel,
        },
        offlineFallbackEnabled || serverHealth.offlineSampleMode
      );
      addDialogue('ECHO', res.reply, res.tone, true);
      if (res.suggestedEvent && Math.random() < 0.45) {
        executeGameAction({ type: 'TRIGGER_HORROR_EVENT', eventType: res.suggestedEvent });
      }
    } catch {
      addDialogue('ECHO', 'Signal static... you are still locked in here with what you drew.', 'unsettling', true);
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceInput = () => {
    if (sending) return;
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      addDialogue('SYSTEM', 'Browser speech recognition unavailable. Use text input below.');
      return;
    }

    if (recognition.current) {
      const active = recognition.current;
      recognition.current = null;
      active.abort();
      setListening(false);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recognition.current = rec;
      setListening(true);
      rec.onresult = (event) => {
        if (recognition.current !== rec) return;
        const transcript = event.results[0]?.[0]?.transcript || '';
        recognition.current = null;
        rec.abort();
        setListening(false);
        if (transcript) {
          void sendMessage(transcript);
        }
      };
      rec.onerror = (event) => {
        if (recognition.current !== rec) return;
        addDialogue('SYSTEM', event.error === 'not-allowed'
          ? 'Microphone access was denied. Allow access in your browser or use text input.'
          : 'Voice input could not hear you. Try again or use text input.');
      };
      rec.onend = () => {
        if (recognition.current !== rec) return;
        recognition.current = null;
        setListening(false);
      };
      rec.start();
    } catch {
      recognition.current = null;
      setListening(false);
      addDialogue('SYSTEM', 'Could not start voice input. Use text input or try again.');
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 85,
        background: 'rgba(2, 4, 6, 0.82)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="lab-panel"
        style={{
          width: '100%',
          maxWidth: 660,
          height: 'min(78vh, 580px)',
          display: 'flex',
          flexDirection: 'column',
          borderColor: 'rgba(74, 222, 128, 0.45)',
          background: 'rgba(3, 8, 10, 0.96)',
        }}
      >
        {/* Header with INFRASTRUCTURE #674 glowing red eyes motif */}
        <div
          style={{
            padding: '14px 18px',
            borderBottom: '1px solid rgba(74,222,128,0.25)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background:
              'radial-gradient(ellipse at 50% 0%, rgba(220,38,38,0.24) 0%, rgba(3,8,10,0.95) 75%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src="/assets/echo_avatar.jpg"
              alt="ECHO"
              style={{
                width: 36,
                height: 36,
                objectFit: 'cover',
                objectPosition: 'top',
                border: '1px solid rgba(74,222,128,0.55)',
              }}
            />
            <div>
              <div style={{ fontSize: 13, color: '#4ade80', fontWeight: 700, letterSpacing: '0.16em' }}>
                INFRASTRUCTURE #674 // ECHO LINK
              </div>
              <div style={{ fontSize: 10, color: '#fca5a5' }}>
                UNAUTHORIZED ACCESS — ENTITY ALREADY INSIDE ({monsterProfile?.name || 'UNKNOWN'})
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8, opacity: 0.9 }} title="ECHO is watching">
              <span style={{ width: 12, height: 5, borderRadius: '50%', background: '#ef4444', boxShadow: '0 0 10px #ef4444' }} />
              <span style={{ width: 12, height: 5, borderRadius: '50%', background: '#ef4444', boxShadow: '0 0 10px #ef4444' }} />
            </div>
            <button className="lab-btn" style={{ padding: '5px 9px' }} onClick={onClose}>
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Transcript */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          {dialogueHistory.map((entry) => (
            <div
              key={entry.id}
              style={{
                alignSelf: entry.speaker === 'PLAYER' ? 'flex-end' : 'flex-start',
                maxWidth: '86%',
                padding: '9px 13px',
                fontSize: 13,
                lineHeight: 1.5,
                background:
                  entry.speaker === 'PLAYER'
                    ? 'rgba(30, 58, 95, 0.45)'
                    : entry.speaker === 'SYSTEM'
                    ? 'rgba(39, 39, 42, 0.6)'
                    : 'rgba(10, 26, 18, 0.72)',
                border:
                  entry.speaker === 'PLAYER'
                    ? '1px solid rgba(56,189,248,0.35)'
                    : entry.speaker === 'ECHO'
                    ? '1px solid rgba(74,222,128,0.35)'
                    : '1px solid rgba(255,255,255,0.12)',
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  marginBottom: 3,
                  color: entry.speaker === 'PLAYER' ? '#7dd3fc' : entry.speaker === 'ECHO' ? '#4ade80' : '#a1a1aa',
                }}
              >
                {entry.speaker} {entry.tone ? `// ${entry.tone.toUpperCase()}` : ''}
              </div>
              <div>{entry.text}</div>
            </div>
          ))}
          {sending && (
            <div style={{ fontSize: 12, color: '#4ade80' }} className="animate-flicker">
              ECHO IS THINKING...
            </div>
          )}
        </div>

        {/* Quick Prompts */}
        <div style={{ padding: '8px 16px', display: 'flex', flexWrap: 'wrap', gap: 6, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              onClick={() => void sendMessage(q)}
              disabled={sending || listening}
              style={{
                padding: '4px 9px',
                fontSize: 11,
                background: 'rgba(15, 23, 30, 0.9)',
                border: '1px solid rgba(74,222,128,0.28)',
                color: '#bbf7d0',
                cursor: 'pointer',
              }}
            >
              {q}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          style={{
            padding: 14,
            borderTop: '1px solid rgba(74,222,128,0.25)',
            display: 'flex',
            gap: 8,
          }}
        >
          <button
            type="button"
            className={`lab-btn ${listening ? 'lab-btn-danger' : ''}`}
            style={{ padding: '8px 12px' }}
            onClick={toggleVoiceInput}
            disabled={sending}
            aria-pressed={listening}
            aria-label={listening ? 'Stop listening' : 'Speak to Echo'}
          >
            {listening ? <MicOff size={15} /> : <Mic size={15} />}
            {listening ? 'Listening' : 'Speak'}
          </button>
          <input
            type="text"
            className="lab-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? 'Listening...' : 'Transmit message to ECHO...'}
            disabled={sending || listening}
          />
          <button type="submit" className="lab-btn lab-btn-primary" disabled={sending || listening || !input.trim()}>
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  );
};

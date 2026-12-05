import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { MISSIONS, type RoomHotspot } from '../data/rooms';
import { useGameStore } from '../store/gameStore';

interface PuzzleInteractionModalProps {
  hotspot: RoomHotspot;
  onClose: () => void;
}

export const PuzzleInteractionModal: React.FC<PuzzleInteractionModalProps> = ({ hotspot, onClose }) => {
  const clues = useGameStore((state) => state.discoveredClues);
  const completed = useGameStore((state) => state.completedPuzzles);
  const unlocked = useGameStore((state) => state.unlockedRooms);
  const act = useGameStore((state) => state.executeGameAction);
  const [feedback, setFeedback] = useState('');
  const [code, setCode] = useState('');
  const hasKey = clues.includes(MISSIONS.key);
  const hasFuel = clues.includes(MISSIONS.fuel);
  const hasCode = clues.includes(MISSIONS.code);
  const powered = completed.includes(MISSIONS.generator);
  const destination = hotspot.targetRoom;

  const collect = (target: string, message: string) => {
    act({ type: 'REVEAL_CLUE', target });
    setFeedback(message);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 80, display: 'grid', placeItems: 'center', padding: 20, background: 'rgba(2,3,6,0.88)' }}>
      <section className="lab-panel" role="dialog" aria-modal="true" aria-label={hotspot.label}
        style={{ width: 'min(100%, 520px)', padding: 22, maxHeight: '85vh', overflowY: 'auto' }}>
        <button className="lab-btn" style={{ float: 'right' }} aria-label="Close" onClick={onClose}><X size={16} /></button>
        <h2>{hotspot.label}</h2>
        <p>{hotspot.description}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {hotspot.id === 'vent_grille' && (
            <button className="lab-btn lab-btn-primary" disabled={hasKey}
              onClick={() => collect(MISSIONS.key, 'Key collected. Take it to the Containment Airlock.')}>
              {hasKey ? 'Key collected' : 'Pick up key'}
            </button>
          )}
          {hotspot.id === 'storage_lockers' && (
            <button className="lab-btn lab-btn-primary" disabled={hasFuel}
              onClick={() => collect(MISSIONS.fuel, 'Fuel collected. Bring it to the Backup Generator.')}>
              {hasFuel ? 'Fuel collected' : 'Pick up fuel can'}
            </button>
          )}
          {hotspot.id === 'breaker_box' && (
            <button className="lab-btn lab-btn-primary" disabled={powered || !hasFuel} onClick={() => {
              const result = act({ type: 'COMPLETE_PUZZLE', target: MISSIONS.generator });
              if (result.ok) onClose();
              else setFeedback(result.message);
            }}>
              {powered ? 'Generator running' : hasFuel ? 'Pour fuel and start generator' : 'Find fuel in the Supply Locker'}
            </button>
          )}
          {destination && (
            <button className="lab-btn lab-btn-primary"
              disabled={!unlocked.includes(destination) && !(destination === 'observation_corridor' && hasKey)}
              onClick={() => {
                if (destination === 'observation_corridor' && !unlocked.includes(destination)) {
                  act({ type: 'COMPLETE_PUZZLE', target: MISSIONS.airlock });
                }
                const result = act({ type: 'CHANGE_ROOM', room: destination });
                if (result.ok) onClose();
                else setFeedback(result.message);
              }}>
              {unlocked.includes(destination) ? 'Open door' : destination === 'observation_corridor' && hasKey
                ? 'Use key and open airlock' : <><Lock size={14} /> Locked</>}
            </button>
          )}
          {hotspot.id === 'echo_core_terminal' && !hasCode && ['458', MISSIONS.exitCode, '478'].map((answer) => (
            <button key={answer} className="lab-btn" onClick={() => {
              if (answer === MISSIONS.exitCode) collect(MISSIONS.code, 'Correct. Enter 468 at the exit keypad.');
              else setFeedback('Try again. Each digit goes up by one in every step.');
            }}>{answer}</button>
          ))}
          {hotspot.id === 'echo_core_terminal' && hasCode && <p>Exit code: <strong>{MISSIONS.exitCode}</strong></p>}
        </div>
        {hotspot.id === 'final_exit_airlock' && (
          <>
            {!hasCode && <p>Solve the pattern at the Logic Terminal first to get the code.</p>}
            <form style={{ display: 'flex', gap: 8 }} onSubmit={(event) => {
              event.preventDefault();
              if (!hasCode) {
                setFeedback('Solve the pattern at the Logic Terminal first.');
                return;
              }
              if (code.trim() !== MISSIONS.exitCode) {
                setFeedback('Incorrect code. Use the number from the Logic Terminal.');
                return;
              }
              const result = act({ type: 'COMPLETE_PUZZLE', target: MISSIONS.exit, value: Number(code) });
              if (!result.ok) {
                setFeedback(result.message);
                return;
              }
              act({ type: 'END_GAME', ending: 'ESCAPE' });
              onClose();
            }}>
              <input className="lab-input" aria-label="Exit code" inputMode="numeric" maxLength={3} autoFocus
                placeholder="3-digit code" value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} />
              <button className="lab-btn lab-btn-primary" type="submit">Unlock exit</button>
            </form>
          </>
        )}
        {feedback && <p role="status">{feedback}</p>}
      </section>
    </div>
  );
};

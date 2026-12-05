import React, { useState } from 'react';
import { X, Camera, Pencil, Wrench, Sparkles, CheckCircle2, Lock } from 'lucide-react';
import type { RoomHotspot } from '../data/rooms';
import { useGameStore } from '../store/gameStore';
import { apiEvaluatePuzzle } from '../utils/api';
import { soundEngine } from '../audio/soundEngine';

interface PuzzleInteractionModalProps {
  hotspot: RoomHotspot;
  onClose: () => void;
  onOpenObjectScanner: () => void;
  onOpenSketchbook: () => void;
}

export const PuzzleInteractionModal: React.FC<PuzzleInteractionModalProps> = ({
  hotspot,
  onClose,
  onOpenObjectScanner,
  onOpenSketchbook,
}) => {
  const currentRoom = useGameStore((s) => s.currentRoom);
  const completedPuzzles = useGameStore((s) => s.completedPuzzles);
  const discoveredClues = useGameStore((s) => s.discoveredClues);
  const unlockedRooms = useGameStore((s) => s.unlockedRooms);
  const inventory = useGameStore((s) => s.inventory);
  const monsterProfile = useGameStore((s) => s.monsterProfile);
  const executeGameAction = useGameStore((s) => s.executeGameAction);
  const addDialogue = useGameStore((s) => s.addDialogue);
  const showBanner = useGameStore((s) => s.showBanner);
  const serverHealth = useGameStore((s) => s.serverHealth);
  const offlineFallbackEnabled = useGameStore((s) => s.offlineFallbackEnabled);

  const [creativeProposal, setCreativeProposal] = useState('');
  const [frequencyCode, setFrequencyCode] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isSolved = hotspot.puzzleId ? completedPuzzles.includes(hotspot.puzzleId) : false;

  const handleRoomTransition = () => {
    if (!hotspot.targetRoom) return;
    if (!unlockedRooms.includes(hotspot.targetRoom)) {
      soundEngine.playGlitch();
      setFeedback('Bulkhead sealed. Complete the sector objective or retrieve the required access credential first.');
      return;
    }
    executeGameAction({ type: 'CHANGE_ROOM', room: hotspot.targetRoom });
    onClose();
  };

  const handleInspectClue = () => {
    if (!hotspot.clueId) return;
    executeGameAction({ type: 'REVEAL_CLUE', target: hotspot.clueId });

    if (hotspot.clueId === 'clue_panel_code') {
      if (!inventory.some((i) => i.id === 'builtin_copper_wire')) {
        executeGameAction({
          type: 'ADD_ITEM',
          item: {
            id: 'builtin_copper_wire',
            name: 'Bent Copper Conduit Wire',
            source: 'builtin',
            description: 'A rigid 40cm insulated copper wire salvaged from the sparking electrical panel.',
            benefit: 'Long enough to hook the Access Card through the ventilation grille.',
            risk: 'Scraping metal in the vent increases Threat by +12.',
            supportedAction: 'COMPLETE_PUZZLE',
            usesRemaining: 1,
          },
        });
      }
      setFeedback('Salvaged a rigid Bent Copper Wire from the broken panel! You can use it on the ventilation shaft—or scan a real-world object instead.');
    } else if (hotspot.clueId === 'clue_core_credential') {
      executeGameAction({ type: 'UNLOCK_DOOR', room: 'imagination_core' });
      executeGameAction({ type: 'RESTORE_INK', value: 25 });
      setFeedback('Recovered the Core Security Credential and a canister of Liquid Ink (+25 Ink Energy)! The Imagination Core bulkhead is now unlocked.');
    } else if (hotspot.clueId === 'clue_echo_truth_1') {
      setFeedback('Recorded Dr. Vance’s Note: “Frequency 09-4-7 severs ECHO’s Imagination Core.”');
    } else if (hotspot.clueId === 'clue_echo_truth_2') {
      setFeedback('Logged Corrupted CCTV Override: ECHO intentionally locked you in LAB-09 to feed the Imagination Core.');
    }
  };

  const handleBuiltinCorridorBreaker = () => {
    executeGameAction({ type: 'CHANGE_LIGHTING', lighting: 'DIM' });
    executeGameAction({ type: 'COMPLETE_PUZZLE', target: 'puzzle_dark_corridor' });
    executeGameAction({ type: 'INCREASE_THREAT', value: 14 });
    addDialogue('ECHO', 'Emergency relays engaged. Loud, wasn’t it? It heard that.');
    setFeedback('Auxiliary breaker restored dim corridor lighting! (+14 Threat from relay hum)');
  };

  const handleUseInventoryItem = (itemId: string) => {
    const item = inventory.find((i) => i.id === itemId);
    if (!item) return;

    if (hotspot.puzzleId) {
      executeGameAction({ type: 'COMPLETE_PUZZLE', target: hotspot.puzzleId });
      executeGameAction({ type: 'INCREASE_THREAT', value: 10 });
      executeGameAction({ type: 'REMOVE_ITEM', target: item.id });
      showBanner('PUZZLE SOLVED', `Used ${item.name} to bypass ${hotspot.label}!`, 'info');
      addDialogue('ECHO', `Using ${item.name}? Resourceful. Let's see how long that lasts.`);
      if (hotspot.puzzleId === 'puzzle_final_containment') {
        executeGameAction({ type: 'END_GAME', ending: 'CONTAINMENT' });
      }
      onClose();
    }
  };

  const handleCreativeSubmit = async () => {
    if (!hotspot.puzzleId || !creativeProposal.trim()) return;
    setEvaluating(true);
    setFeedback(null);
    try {
      const res = await apiEvaluatePuzzle(
        hotspot.puzzleId,
        creativeProposal.trim(),
        undefined,
        {
          currentRoom,
          monsterName: monsterProfile?.name,
          monsterWeaknesses: monsterProfile?.weaknesses,
          inventoryNames: inventory.map((i) => i.name),
          discoveredClues,
        },
        offlineFallbackEnabled || serverHealth.offlineSampleMode
      );
      setFeedback(res.narrativeResponse);
      if (res.accepted) {
        executeGameAction({ type: 'COMPLETE_PUZZLE', target: hotspot.puzzleId });
        if (res.consequences.threatDelta > 0) {
          executeGameAction({ type: 'INCREASE_THREAT', value: res.consequences.threatDelta });
        }
        if (hotspot.puzzleId === 'puzzle_final_containment') {
          executeGameAction({ type: 'END_GAME', ending: 'CONTAINMENT' });
          onClose();
        }
      } else {
        executeGameAction({ type: 'INCREASE_THREAT', value: 6 });
      }
    } catch {
      setFeedback('ECHO jammed the evaluation signal. Try again or use a scanned object / lab tool.');
    } finally {
      setEvaluating(false);
    }
  };

  const handleKillswitch = () => {
    const normalized = frequencyCode.replace(/[^0-9]/g, '');
    if (normalized === '0947') {
      soundEngine.playBreachAlarm();
      executeGameAction({ type: 'END_GAME', ending: 'THE_TRUTH' });
      onClose();
    } else {
      soundEngine.playGlitch();
      executeGameAction({ type: 'INCREASE_THREAT', value: 10 });
      setFeedback('INVALID FREQUENCY. Check Dr. Vance’s Lab Notes in the Containment Chamber (format: 09-4-7).');
    }
  };

  const handleEmergencySurfaceEscape = () => {
    soundEngine.playDoorCreak();
    executeGameAction({ type: 'END_GAME', ending: 'ESCAPE' });
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 82,
        background: 'rgba(2, 3, 6, 0.82)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div className="lab-panel" style={{ width: '100%', maxWidth: 620, padding: 24, maxHeight: '88vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 11, color: '#38bdf8', letterSpacing: '0.2em' }}>INTERACTION // LAB-09</div>
            <h3 className="font-display" style={{ fontSize: 34, color: '#f4f4f5' }}>
              {hotspot.label}
            </h3>
          </div>
          <button className="lab-btn" style={{ padding: '6px 10px' }} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <p style={{ fontSize: 13, color: '#d4d4d8', lineHeight: 1.6, marginBottom: 18 }}>
          {hotspot.description}
        </p>

        {isSolved && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 14px',
              background: 'rgba(20, 83, 45, 0.35)',
              border: '1px solid #4ade80',
              color: '#bbf7d0',
              fontSize: 12,
              marginBottom: 16,
            }}
          >
            <CheckCircle2 size={16} /> OBJECTIVE CLEARED
          </div>
        )}

        {/* Room Transition */}
        {hotspot.targetRoom && (
          <div style={{ marginBottom: 16 }}>
            <button
              className={`lab-btn ${unlockedRooms.includes(hotspot.targetRoom) ? 'lab-btn-primary' : ''}`}
              style={{ width: '100%', padding: '12px 18px' }}
              onClick={handleRoomTransition}
            >
              {!unlockedRooms.includes(hotspot.targetRoom) && <Lock size={15} />}
              {unlockedRooms.includes(hotspot.targetRoom) ? 'PROCEED THROUGH BULKHEAD' : 'BULKHEAD LOCKED'}
            </button>
          </div>
        )}

        {/* Clue / Built-in Search */}
        {hotspot.clueId && hotspot.id !== 'echo_core_terminal' && (
          <div style={{ marginBottom: 16 }}>
            <button className="lab-btn lab-btn-primary" style={{ width: '100%' }} onClick={handleInspectClue}>
              <Wrench size={15} /> INSPECT & SALVAGE
            </button>
          </div>
        )}

        {/* Built-in Breaker Option for Dark Corridor */}
        {hotspot.id === 'breaker_box' && !isSolved && (
          <div style={{ marginBottom: 16 }}>
            <button className="lab-btn lab-btn-danger" style={{ width: '100%' }} onClick={handleBuiltinCorridorBreaker}>
              FLIP EMERGENCY BREAKER (RESTORES LIGHTS // +14 THREAT)
            </button>
          </div>
        )}

        {/* ECHO Core Killswitch (Ending D: The Truth) */}
        {hotspot.id === 'echo_core_terminal' && (
          <div
            style={{
              padding: 14,
              background: 'rgba(10, 26, 18, 0.5)',
              border: '1px solid rgba(74, 222, 128, 0.4)',
              marginBottom: 16,
            }}
          >
            <div style={{ fontSize: 12, color: '#86efac', marginBottom: 8 }}>
              ENTER CORE SHUTDOWN FREQUENCY (ENDING D: THE TRUTH):
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                className="lab-input"
                placeholder="e.g. 09-4-7"
                value={frequencyCode}
                onChange={(e) => setFrequencyCode(e.target.value)}
              />
              <button className="lab-btn lab-btn-danger" onClick={handleKillswitch}>
                SEVER CORE
              </button>
            </div>
          </div>
        )}

        {/* Emergency Surface Exit (Ending B: Escape) */}
        {hotspot.id === 'final_exit_airlock' && (
          <div style={{ marginBottom: 16 }}>
            <button
              className="lab-btn lab-btn-danger"
              style={{ width: '100%', padding: '13px 18px' }}
              onClick={handleEmergencySurfaceEscape}
            >
              FORCE SURFACE HATCH & ESCAPE NOW (ENDING B: ESCAPE)
            </button>
          </div>
        )}

        {/* Puzzle Multi-Path Solutions */}
        {hotspot.puzzleId && !isSolved && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Option 1: Scan Real-World Object or Sketchbook */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                className="lab-btn lab-btn-primary"
                onClick={() => {
                  onClose();
                  onOpenObjectScanner();
                }}
              >
                <Camera size={15} /> SCAN REAL OBJECT
              </button>
              <button
                className="lab-btn"
                style={{ borderColor: '#f59e0b', color: '#fde68a' }}
                onClick={() => {
                  onClose();
                  onOpenSketchbook();
                }}
              >
                <Pencil size={15} /> DRAW TOOL (INK)
              </button>
            </div>

            {/* Option 2: Use Existing Inventory Item */}
            {inventory.length > 0 && (
              <div style={{ padding: 12, background: 'rgba(15,17,22,0.85)', border: '1px solid rgba(255,255,255,0.12)' }}>
                <div style={{ fontSize: 11, color: '#a1a1aa', marginBottom: 8 }}>USE ITEM FROM INVENTORY:</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {inventory.map((item) => (
                    <button
                      key={item.id}
                      className="lab-btn"
                      style={{ padding: '7px 12px', fontSize: 11 }}
                      onClick={() => handleUseInventoryItem(item.id)}
                    >
                      USE: {item.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Option 3: Built-in Final Containment Button (guaranteed solvable) */}
            {hotspot.puzzleId === 'puzzle_final_containment' && (
              <button
                className="lab-btn lab-btn-primary"
                style={{ padding: '12px 16px' }}
                onClick={() => {
                  executeGameAction({ type: 'COMPLETE_PUZZLE', target: 'puzzle_final_containment' });
                  executeGameAction({ type: 'END_GAME', ending: 'CONTAINMENT' });
                  onClose();
                }}
              >
                ENGAGE CORE DEHYDRATION CHAMBER — SHRIVEL & SEAL THE SOAKER (ENDING A: CONTAINMENT)
              </button>
            )}

            {/* Option 4: Propose Creative Solution to Gemini */}
            <div style={{ padding: 12, background: 'rgba(10,14,22,0.85)', border: '1px solid rgba(56,189,248,0.28)' }}>
              <div style={{ fontSize: 11, color: '#7dd3fc', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={13} /> PROPOSE CREATIVE SOLUTION (GEMINI EVALUATED):
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="lab-input"
                  value={creativeProposal}
                  onChange={(e) => setCreativeProposal(e.target.value)}
                  placeholder="Explain your improvised plan..."
                  disabled={evaluating}
                />
                <button
                  className="lab-btn lab-btn-primary"
                  onClick={() => void handleCreativeSubmit()}
                  disabled={evaluating || !creativeProposal.trim()}
                >
                  {evaluating ? '...' : 'TRY'}
                </button>
              </div>
            </div>
          </div>
        )}

        {feedback && (
          <div
            style={{
              marginTop: 16,
              padding: '10px 14px',
              background: 'rgba(15, 23, 35, 0.9)',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              fontSize: 12,
              lineHeight: 1.5,
              color: '#e0f2fe',
            }}
          >
            {feedback}
          </div>
        )}
      </div>
    </div>
  );
};

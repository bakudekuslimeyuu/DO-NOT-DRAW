import React, { useEffect, useState } from 'react';
import { Check, X, AlertTriangle, Sparkles } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import type { RoomHotspot } from '../data/rooms';
import type {
  InventoryItem,
  ObjectInterpretation,
  SketchbookInterpretation,
} from '../../shared/types';
import {
  apiScanObject,
  apiMaterializeSketch,
  apiGenerateCompanion,
  apiHorrorDirector,
} from '../utils/api';
import { isolateDrawingFromPaper } from '../utils/imageProcessing';
import { Room3DViewport } from './Room3DViewport';
import { HUD } from './HUD';
import { CameraScanner } from './CameraScanner';
import { EchoTerminal } from './EchoTerminal';
import { PuzzleInteractionModal } from './PuzzleInteractionModal';
import { SettingsModal } from './SettingsModal';
import { soundEngine } from '../audio/soundEngine';

export const GameSession: React.FC = () => {
  const tickSecond = useGameStore((s) => s.tickSecond);
  const setTimerPaused = useGameStore((s) => s.setTimerPaused);
  const currentRoom = useGameStore((s) => s.currentRoom);
  const inkEnergy = useGameStore((s) => s.inkEnergy);
  const threatLevel = useGameStore((s) => s.threatLevel);
  const monsterProfile = useGameStore((s) => s.monsterProfile);
  const completedPuzzles = useGameStore((s) => s.completedPuzzles);
  const horrorEventHistory = useGameStore((s) => s.horrorEventHistory);
  const settings = useGameStore((s) => s.settings);
  const demoMode = useGameStore((s) => s.demoMode);
  const serverHealth = useGameStore((s) => s.serverHealth);
  const offlineFallbackEnabled = useGameStore((s) => s.offlineFallbackEnabled);
  const setOfflineFallbackEnabled = useGameStore((s) => s.setOfflineFallbackEnabled);

  const executeGameAction = useGameStore((s) => s.executeGameAction);
  const addDialogue = useGameStore((s) => s.addDialogue);
  const showBanner = useGameStore((s) => s.showBanner);
  const setActiveCompanion = useGameStore((s) => s.setActiveCompanion);
  const useCompanionAbility = useGameStore((s) => s.useCompanionAbility);
  const logScannedObject = useGameStore((s) => s.logScannedObject);
  const logMaterializedDrawing = useGameStore((s) => s.logMaterializedDrawing);

  const [selectedHotspot, setSelectedHotspot] = useState<RoomHotspot | null>(null);
  const [scannerMode, setScannerMode] = useState<'NONE' | 'OBJECT' | 'SKETCH_TOOL' | 'SKETCH_COMPANION'>('NONE');
  const [showEcho, setShowEcho] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showPause, setShowPause] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Risk/Reward confirmation modal state before committing a scanned object or sketchbook item
  const [pendingObject, setPendingObject] = useState<{
    data: ObjectInterpretation;
    image: string;
  } | null>(null);
  const [pendingSketch, setPendingSketch] = useState<{
    data: SketchbookInterpretation;
    image: string;
  } | null>(null);

  // Pause timer while scanning, paused, or viewing settings
  useEffect(() => {
    const paused =
      scannerMode !== 'NONE' ||
      showSettings ||
      showPause ||
      Boolean(pendingObject) ||
      Boolean(pendingSketch);
    setTimerPaused(paused);
  }, [scannerMode, showSettings, showPause, pendingObject, pendingSketch, setTimerPaused]);

  // Quick hotkeys [1] Scan Object, [2] Sketchbook, [3] ECHO, [I] Inventory
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (scannerMode !== 'NONE' || showEcho || showSettings || selectedHotspot || pendingObject || pendingSketch) {
        if (e.code === 'Escape') {
          setSelectedHotspot(null);
          setShowEcho(false);
          setShowSettings(false);
          setDrawerOpen(false);
        }
        return;
      }
      if (e.key === '1') {
        if (document.pointerLockElement) document.exitPointerLock();
        soundEngine.playClick();
        setScannerMode('OBJECT');
      } else if (e.key === '2') {
        if (document.pointerLockElement) document.exitPointerLock();
        soundEngine.playClick();
        setScannerMode('SKETCH_TOOL');
      } else if (e.key === '3') {
        if (document.pointerLockElement) document.exitPointerLock();
        soundEngine.playClick();
        setShowEcho(true);
      } else if (e.key.toLowerCase() === 'i') {
        if (document.pointerLockElement) document.exitPointerLock();
        soundEngine.playClick();
        setDrawerOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scannerMode, showEcho, showSettings, selectedHotspot, pendingObject, pendingSketch]);

  // 1-second game clock
  useEffect(() => {
    const id = setInterval(() => tickSecond(), 1000);
    return () => clearInterval(id);
  }, [tickSecond]);

  // Adaptive Horror Director Loop (paced cooldowns, never spamming jumpscares)
  useEffect(() => {
    const intervalMs =
      settings.horrorIntensity === 'NIGHTMARE'
        ? 22000
        : settings.horrorIntensity === 'NORMAL'
        ? 30000
        : 40000;

    const id = setInterval(async () => {
      const state = useGameStore.getState();
      if (state.phase !== 'PLAYING' || state.timerPaused) return;
      try {
        const proposal = await apiHorrorDirector(
          {
            currentRoom: state.currentRoom,
            threatLevel: state.threatLevel,
            completedPuzzles: state.completedPuzzles,
            monsterAbilities: state.monsterProfile?.abilities || [],
            recentEvents: state.horrorEventHistory.slice(-4),
            horrorIntensity: state.settings.horrorIntensity,
          },
          state.offlineFallbackEnabled || state.serverHealth.offlineSampleMode
        );
        state.executeGameAction({
          type: 'TRIGGER_HORROR_EVENT',
          eventType: proposal.eventType,
        });
        if (proposal.dialogue) {
          state.addDialogue('ECHO', proposal.dialogue, 'unsettling');
        }
      } catch {
        // Silent fail so gameplay never interrupts
      }
    }, intervalMs);

    return () => clearInterval(id);
  }, [settings.horrorIntensity]);

  // Handle Physical Object Scan submission
  const handleObjectSubmit = async (
    imageDataUrl: string,
    intention: string,
    allowOfflineFallback: boolean
  ) => {
    if (allowOfflineFallback) setOfflineFallbackEnabled(true);
    const result = await apiScanObject(
      imageDataUrl,
      intention,
      {
        currentRoom,
        completedPuzzles,
        monsterName: monsterProfile?.name,
        monsterWeaknesses: monsterProfile?.weaknesses,
        threatLevel,
      },
      allowOfflineFallback || offlineFallbackEnabled || serverHealth.offlineSampleMode
    );
    setScannerMode('NONE');
    setPendingObject({ data: result, image: imageDataUrl });
    soundEngine.playScanComplete();
  };

  const confirmScannedObject = () => {
    if (!pendingObject) return;
    const { data, image } = pendingObject;
    logScannedObject(data.objectName);

    const item: InventoryItem = {
      id: `obj-${Date.now()}`,
      name: data.objectName,
      source: 'scanned_object',
      description: data.proposedEffect,
      benefit: data.benefit,
      risk: data.risk,
      supportedAction: data.supportedAction,
      usesRemaining: 1,
      isCursed: data.isCursed,
      imageDataUrl: image,
      observedProperties: data.observedProperties,
      durationSeconds: data.duration,
    };

    executeGameAction({ type: 'ADD_ITEM', item });
    addDialogue('ECHO', `You brought a ${data.objectName} across the glass? How optimistic.`, 'sarcastic');

    // In Demo Mode, immediately apply object to the vent card puzzle if applicable and reveal monster!
    if (demoMode && !completedPuzzles.includes('puzzle_vent_card')) {
      executeGameAction({ type: 'COMPLETE_PUZZLE', target: 'puzzle_vent_card' });
      showBanner('DEMO OBJECT APPLIED', `${data.objectName} retrieved the Access Card!`, 'info');
      setTimeout(() => {
        useGameStore.getState().triggerJumpscare('CLOSEUP', `${monsterProfile?.name || 'YOUR CREATION'} FOUND YOU!`);
      }, 1500);
    }

    setPendingObject(null);
  };

  // Handle Forbidden Sketchbook Tool submission
  const handleSketchToolSubmit = async (
    imageDataUrl: string,
    intention: string,
    allowOfflineFallback: boolean
  ) => {
    if (allowOfflineFallback) setOfflineFallbackEnabled(true);
    const result = await apiMaterializeSketch(
      imageDataUrl,
      intention,
      inkEnergy,
      { currentRoom, completedPuzzles, threatLevel },
      allowOfflineFallback || offlineFallbackEnabled || serverHealth.offlineSampleMode
    );
    setScannerMode('NONE');
    setPendingSketch({ data: result, image: imageDataUrl });
    soundEngine.playScanComplete();
  };

  const confirmSketchTool = () => {
    if (!pendingSketch) return;
    const { data, image } = pendingSketch;
    if (!data.accepted) {
      showBanner('MATERIALISATION REJECTED', data.reasoning, 'warning');
      setPendingSketch(null);
      return;
    }
    const spend = executeGameAction({ type: 'SPEND_INK', value: data.inkCost });
    if (!spend.ok) {
      showBanner('INSUFFICIENT INK', spend.message, 'danger');
      setPendingSketch(null);
      return;
    }

    logMaterializedDrawing(data.itemName);
    const item: InventoryItem = {
      id: `sketch-${Date.now()}`,
      name: data.itemName,
      source: 'sketchbook',
      description: data.explanation,
      benefit: data.benefit,
      risk: data.risk,
      supportedAction: data.supportedAction,
      usesRemaining: 1,
      imageDataUrl: image,
      durationSeconds: data.duration,
    };
    executeGameAction({ type: 'ADD_ITEM', item });
    addDialogue('ECHO', `You really think a drawn ${data.itemName} can save you?`, 'sarcastic');
    setPendingSketch(null);
  };

  // Handle Companion Creature Drawing submission
  const handleCompanionSubmit = async (
    imageDataUrl: string,
    intention: string,
    allowOfflineFallback: boolean
  ) => {
    if (allowOfflineFallback) setOfflineFallbackEnabled(true);
    const result = await apiGenerateCompanion(
      imageDataUrl,
      intention,
      allowOfflineFallback || offlineFallbackEnabled || serverHealth.offlineSampleMode
    );
    const spend = executeGameAction({ type: 'SPEND_INK', value: result.inkCost });
    if (!spend.ok) {
      setScannerMode('NONE');
      showBanner('INSUFFICIENT INK', spend.message, 'danger');
      return;
    }

    const spriteUrl = await isolateDrawingFromPaper(imageDataUrl, '#38bdf8');
    setActiveCompanion({
      id: `comp-${Date.now()}`,
      name: result.name,
      description: result.description,
      visibleFeatures: result.visibleFeatures,
      supportAbility: result.supportAbility,
      usesRemaining: result.maxUses,
      maxUses: result.maxUses,
      greeting: result.greeting,
      spriteDataUrl: spriteUrl,
    });
    setScannerMode('NONE');
    soundEngine.playScanComplete();
    showBanner(`COMPANION SUMMONED: ${result.name}`, result.greeting, 'info');
  };

  // Using an Inventory Item directly from HUD Drawer
  const handleUseInventoryItem = (item: InventoryItem) => {
    soundEngine.playClick();
    switch (item.supportedAction) {
      case 'CHANGE_LIGHTING':
        executeGameAction({ type: 'CHANGE_LIGHTING', lighting: 'FLASHLIGHT' });
        executeGameAction({ type: 'INCREASE_THREAT', value: 10 });
        showBanner(item.name, 'Illumination active! (+10 Threat from light beam)', 'info');
        break;
      case 'DISTRACT_MONSTER':
        executeGameAction({ type: 'DISTRACT_MONSTER', value: item.durationSeconds || 20 });
        showBanner(item.name, 'Creature distracted and pulled away from your sector!', 'info');
        break;
      case 'ACTIVATE_SHIELD':
        executeGameAction({ type: 'ACTIVATE_SHIELD', value: item.durationSeconds || 25 });
        showBanner(item.name, 'Protective Ink Ward activated!', 'info');
        break;
      case 'RESTORE_STABILITY':
        executeGameAction({ type: 'RESTORE_STABILITY', value: 22 });
        showBanner(item.name, 'Calming focus restored +22 Stability.', 'info');
        break;
      case 'REVEAL_CLUE':
        executeGameAction({ type: 'REVEAL_CLUE', target: 'clue_echo_truth_1' });
        showBanner(item.name, 'Hidden etching revealed: ECHO Core Shutdown Frequency is 09-4-7.', 'info');
        break;
      case 'COMPLETE_PUZZLE': {
        const targetPuzzle =
          currentRoom === 'containment_chamber'
            ? 'puzzle_vent_card'
            : currentRoom === 'observation_corridor'
            ? 'puzzle_dark_corridor'
            : 'puzzle_final_containment';
        executeGameAction({ type: 'COMPLETE_PUZZLE', target: targetPuzzle });
        executeGameAction({ type: 'INCREASE_THREAT', value: 10 });
        showBanner(item.name, `Solved sector obstacle using ${item.name}!`, 'info');
        if (targetPuzzle === 'puzzle_final_containment') {
          executeGameAction({ type: 'END_GAME', ending: 'CONTAINMENT' });
        }
        break;
      }
      default:
        executeGameAction({ type: 'REDUCE_THREAT', value: 12 });
        showBanner(item.name, item.benefit, 'info');
        break;
    }

    if (item.isCursed) {
      executeGameAction({ type: 'TRIGGER_HORROR_EVENT', eventType: 'DISTORTED_WHISPERS' });
    }
    executeGameAction({ type: 'REMOVE_ITEM', target: item.id });
  };

  const uiBlocking = Boolean(
    selectedHotspot ||
      scannerMode !== 'NONE' ||
      showEcho ||
      showSettings ||
      showPause ||
      drawerOpen ||
      pendingObject ||
      pendingSketch
  );

  return (
    <>
      <Room3DViewport
        onSelectHotspot={setSelectedHotspot}
        onRequestPause={() => setShowPause(true)}
        uiBlocking={uiBlocking}
      />

      <HUD
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen((v) => !v)}
        onOpenObjectScanner={() => {
          soundEngine.playClick();
          setDrawerOpen(false);
          setScannerMode('OBJECT');
        }}
        onOpenSketchbook={() => {
          soundEngine.playClick();
          setDrawerOpen(false);
          setScannerMode('SKETCH_TOOL');
        }}
        onOpenEcho={() => {
          soundEngine.playClick();
          setDrawerOpen(false);
          setShowEcho(true);
        }}
        onOpenSettings={() => {
          setDrawerOpen(false);
          setShowSettings(true);
        }}
        onUseItem={handleUseInventoryItem}
        onUseCompanion={() => {
          soundEngine.playScanComplete();
          const msg = useCompanionAbility();
          showBanner('COMPANION ACTION', msg, 'info');
        }}
      />

      {/* Hotspot & Puzzle Modal */}
      {selectedHotspot && (
        <PuzzleInteractionModal
          hotspot={selectedHotspot}
          onClose={() => setSelectedHotspot(null)}
          onOpenObjectScanner={() => setScannerMode('OBJECT')}
          onOpenSketchbook={() => setScannerMode('SKETCH_TOOL')}
        />
      )}

      {/* Physical Object Scanner or Forbidden Sketchbook Modal */}
      {scannerMode !== 'NONE' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 88,
            background: 'rgba(2, 3, 6, 0.88)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            gap: 12,
          }}
        >
          {(scannerMode === 'SKETCH_TOOL' || scannerMode === 'SKETCH_COMPANION') && (
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className={`lab-btn ${scannerMode === 'SKETCH_TOOL' ? 'lab-btn-primary' : ''}`}
                onClick={() => setScannerMode('SKETCH_TOOL')}
              >
                DRAW TOOL / ITEM (15-60 INK)
              </button>
              <button
                className={`lab-btn ${scannerMode === 'SKETCH_COMPANION' ? 'lab-btn-primary' : ''}`}
                onClick={() => setScannerMode('SKETCH_COMPANION')}
              >
                <Sparkles size={14} /> DRAW COMPANION CREATURE (40-50 INK)
              </button>
            </div>
          )}

          {scannerMode === 'OBJECT' && (
            <CameraScanner
              title="SCAN REAL-WORLD OBJECT"
              subtitle="Hold up any household item (ruler, flashlight, mirror, plushie, coin, pen). Gemini evaluates its properties with a Benefit and a Risk."
              loadingText="RECONSTRUCTING OBJECT..."
              submitLabel="SCAN INTO LAB-09"
              showIntentionInput={true}
              intentionPlaceholder="e.g. Reach the access card through the vent / illuminate the dark corridor..."
              onCancel={() => setScannerMode('NONE')}
              onSubmit={handleObjectSubmit}
            />
          )}

          {scannerMode === 'SKETCH_TOOL' && (
            <CameraScanner
              title={`THE FORBIDDEN SKETCHBOOK (${inkEnergy} INK)`}
              subtitle="Draw a tool, light source, hook, or shield on paper. Gemini assigns an Ink Energy cost and balances overpowered shortcuts."
              loadingText="MATERIALISING INK..."
              submitLabel="MATERIALISE DRAWING"
              showIntentionInput={true}
              intentionPlaceholder="e.g. A long hooked pole / a protective ink shield / a lantern..."
              showSampleSketchButton={true}
              onCancel={() => setScannerMode('NONE')}
              onSubmit={handleSketchToolSubmit}
            />
          )}

          {scannerMode === 'SKETCH_COMPANION' && (
            <CameraScanner
              title={`SUMMON INK COMPANION (${inkEnergy} INK)`}
              subtitle="Draw a helpful creature (wings to scout, big ears to sense threats, small paws to retrieve items). Costs 40-50 Ink Energy."
              loadingText="BINDING COMPANION..."
              submitLabel="SUMMON COMPANION"
              showIntentionInput={true}
              intentionPlaceholder="e.g. A winged scout to spot the monster / a small helper to grab keys..."
              showSampleSketchButton={true}
              onCancel={() => setScannerMode('NONE')}
              onSubmit={handleCompanionSubmit}
            />
          )}
        </div>
      )}

      {/* Risk & Reward Confirmation for Scanned Object */}
      {pendingObject && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 92,
            background: 'rgba(2, 3, 6, 0.86)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div className="lab-panel" style={{ width: '100%', maxWidth: 520, padding: 24 }}>
            <div style={{ fontSize: 11, color: '#38bdf8', letterSpacing: '0.2em' }}>
              OBJECT ACQUIRED // {pendingObject.data.isOfflineSample ? 'OFFLINE SAMPLE' : 'GEMINI LIVE'}
            </div>
            <h3 className="font-display" style={{ fontSize: 36, color: '#f4f4f5', margin: '4px 0 8px' }}>
              {pendingObject.data.objectName}
            </h3>
            <div style={{ fontSize: 11, color: '#a1a1aa', marginBottom: 14 }}>
              PROPERTIES: {pendingObject.data.observedProperties.join(' • ')}
            </div>

            <div style={{ padding: 12, background: 'rgba(20, 83, 45, 0.25)', border: '1px solid #4ade80', marginBottom: 10, fontSize: 12 }}>
              <strong style={{ color: '#86efac' }}>BENEFIT:</strong> {pendingObject.data.benefit}
            </div>
            <div style={{ padding: 12, background: 'rgba(127, 29, 29, 0.28)', border: '1px solid #ef4444', marginBottom: 16, fontSize: 12 }}>
              <strong style={{ color: '#fca5a5' }}>RISK:</strong> {pendingObject.data.risk}
            </div>

            {pendingObject.data.isCursed && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#f87171', fontSize: 12, marginBottom: 14 }}>
                <AlertTriangle size={15} /> WARNING: CURSED RESONANCE DETECTED
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="lab-btn" onClick={() => setPendingObject(null)}>
                <X size={14} /> DISCARD
              </button>
              <button className="lab-btn lab-btn-primary" onClick={confirmScannedObject}>
                <Check size={14} /> ACCEPT INTO INVENTORY
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Risk & Reward Confirmation for Forbidden Sketchbook Tool */}
      {pendingSketch && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 92,
            background: 'rgba(2, 3, 6, 0.86)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div className="lab-panel" style={{ width: '100%', maxWidth: 520, padding: 24 }}>
            <div style={{ fontSize: 11, color: '#fde047', letterSpacing: '0.2em' }}>
              FORBIDDEN SKETCHBOOK // COST: {pendingSketch.data.inkCost} INK ENERGY
            </div>
            <h3 className="font-display" style={{ fontSize: 36, color: '#f4f4f5', margin: '4px 0 8px' }}>
              {pendingSketch.data.itemName}
            </h3>
            <p style={{ fontSize: 12, color: '#a1a1aa', marginBottom: 14 }}>{pendingSketch.data.reasoning}</p>

            <div style={{ padding: 12, background: 'rgba(20, 83, 45, 0.25)', border: '1px solid #4ade80', marginBottom: 10, fontSize: 12 }}>
              <strong style={{ color: '#86efac' }}>BENEFIT:</strong> {pendingSketch.data.benefit}
            </div>
            <div style={{ padding: 12, background: 'rgba(127, 29, 29, 0.28)', border: '1px solid #ef4444', marginBottom: 16, fontSize: 12 }}>
              <strong style={{ color: '#fca5a5' }}>RISK:</strong> {pendingSketch.data.risk}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="lab-btn" onClick={() => setPendingSketch(null)}>
                <X size={14} /> CANCEL
              </button>
              <button
                className="lab-btn lab-btn-danger"
                disabled={inkEnergy < pendingSketch.data.inkCost}
                onClick={confirmSketchTool}
              >
                <Check size={14} /> SPEND {pendingSketch.data.inkCost} INK & MATERIALISE
              </button>
            </div>
          </div>
        </div>
      )}

      {showEcho && <EchoTerminal onClose={() => setShowEcho(false)} />}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}

      {/* ESC Pause Menu */}
      {showPause && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 95,
            background: 'rgba(2, 3, 6, 0.84)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div className="lab-panel-red" style={{ width: '100%', maxWidth: 400, padding: 28, textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: '#ef4444', letterSpacing: '0.24em' }}>LAB-09 // PAUSED</div>
            <h2 className="font-display" style={{ fontSize: 44, color: '#f4f4f5', margin: '6px 0 20px' }}>
              EXPERIMENT PAUSED
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                className="lab-btn lab-btn-primary"
                onClick={() => {
                  soundEngine.playClick();
                  setShowPause(false);
                }}
              >
                RESUME EXPERIMENT
              </button>
              <button
                className="lab-btn"
                onClick={() => {
                  soundEngine.playClick();
                  setShowPause(false);
                  setShowSettings(true);
                }}
              >
                SETTINGS & GRAPHICS PRESET
              </button>
              <button
                className="lab-btn lab-btn-danger"
                onClick={() => {
                  soundEngine.playClick();
                  useGameStore.getState().resetToTitle();
                }}
              >
                EXIT TO TITLE
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

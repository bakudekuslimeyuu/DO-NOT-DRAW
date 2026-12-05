import { create } from 'zustand';
import type {
  GamePhase,
  RoomId,
  LightingState,
  MonsterProfile,
  InventoryItem,
  CompanionEntity,
  EchoDialogueEntry,
  HorrorEventType,
  EndingType,
  SettingsState,
  ActiveEffect,
  GameAction,
} from '../../shared/types';
import { MISSIONS, ROOMS } from '../data/rooms';
import { soundEngine } from '../audio/soundEngine';
import type { ServerHealth } from '../utils/api';

export interface JumpscareTrigger {
  id: number;
  style: 'CLOSEUP' | 'GLITCH_FLASH' | 'SHADOW_LUNGE';
  caption?: string;
}

export interface HorrorBanner {
  id: number;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'danger';
}

interface GameStoreState {
  phase: GamePhase;
  demoMode: boolean;
  offlineFallbackEnabled: boolean;
  serverHealth: ServerHealth;

  // Permissions
  cameraStatus: 'unknown' | 'granted' | 'denied';
  micStatus: 'unknown' | 'granted' | 'denied';

  // Core Gameplay State
  currentRoom: RoomId;
  lighting: LightingState;
  inventory: InventoryItem[];
  inkEnergy: number;
  stability: number;
  lives: number;
  stamina: number;
  isCrouching: boolean;
  noiseLevel: number; // 0..1
  flashlightOn: boolean;
  threatLevel: number;
  shieldActive: boolean;

  // Monster & Companion
  monsterProfile: MonsterProfile | null;
  monsterRawImage: string | null;
  monsterSpriteUrl: string | null;
  defaultMonster: boolean;
  monsterLocation: RoomId;
  monsterDistractedUntil: number;
  activeCompanion: CompanionEntity | null;

  // Progression
  completedPuzzles: string[];
  discoveredClues: string[];
  unlockedRooms: RoomId[];
  activeEffects: ActiveEffect[];
  scannedObjectsLog: string[];
  materializedDrawingsLog: string[];
  encounterCount: number;
  wallDrawingVisible: boolean;
  cameraCorruptedUntil: number;

  // Timer
  timeRemainingSeconds: number;
  totalDurationSeconds: number;
  timerPaused: boolean;
  inspectionCatchInProgress: boolean;

  // Narrative & Events
  dialogueHistory: EchoDialogueEntry[];
  latestSubtitle: string | null;
  horrorEventHistory: HorrorEventType[];
  lastHorrorEventAt: number;
  currentObjective: string;
  endingType: EndingType | null;

  // Visual overlays & 3D Scare Sequence Queue
  activeJumpscare: JumpscareTrigger | null;
  pendingScare: {
    id: number;
    sequence: 'MAIN_LUNGE' | 'WINDOW_SLAM' | 'BEHIND_YOU';
    scripted?: boolean;
  } | null;
  activeBanner: HorrorBanner | null;

  // Settings
  settings: SettingsState;

  // Actions
  setPhase: (phase: GamePhase) => void;
  setDemoMode: (demo: boolean) => void;
  setOfflineFallbackEnabled: (enabled: boolean) => void;
  setServerHealth: (health: ServerHealth) => void;
  setPermissions: (cam: 'unknown' | 'granted' | 'denied', mic: 'unknown' | 'granted' | 'denied') => void;
  setMonsterData: (profile: MonsterProfile, rawImage: string, spriteUrl: string, defaultMonster?: boolean) => void;
  setActiveCompanion: (companion: CompanionEntity) => void;
  useCompanionAbility: () => string;
  addDialogue: (speaker: 'ECHO' | 'PLAYER' | 'SYSTEM', text: string, tone?: string, spokenReply?: boolean) => void;
  clearSubtitle: () => void;
  showBanner: (title: string, message: string, severity?: 'info' | 'warning' | 'danger') => void;
  triggerJumpscare: (style?: JumpscareTrigger['style'], caption?: string) => void;
  clearJumpscare: () => void;
  setTimerPaused: (paused: boolean) => void;
  setStamina: (stamina: number, isCrouching: boolean, noiseLevel?: number) => void;
  setFlashlightOn: (on: boolean) => void;
  queue3DScare: (sequence: 'MAIN_LUNGE' | 'WINDOW_SLAM' | 'BEHIND_YOU', scripted?: boolean) => void;
  consumePendingScare: () => void;
  syncRoomFromPosition: (room: RoomId) => void;
  tickSecond: () => void;
  loseInspectionLife: () => void;
  updateSettings: (partial: Partial<SettingsState>) => void;
  executeGameAction: (action: GameAction) => { ok: boolean; message: string };
  logScannedObject: (name: string) => void;
  logMaterializedDrawing: (name: string) => void;
  startNewGame: (demoMode: boolean) => void;
  resetToTitle: () => void;
}

const DEFAULT_SETTINGS: SettingsState = {
  masterVolume: 0.7,
  voiceVolume: 0.85,
  sfxVolume: 0.75,
  horrorIntensity: 'NORMAL',
  graphicsQuality: 'MEDIUM',
  brightness: 1.15,
  showNoiseRing: true,
  mouseSensitivity: 1.0,
  invertY: false,
  railMode: false,
  jumpscaresEnabled: true,
  flashingEffects: true,
  reducedMotion: false,
  subtitlesEnabled: true,
  untimedMode: false,
};

const MISSION_DURATION_SECONDS = 120;

function createInitialPlayState(demoMode: boolean) {
  return {
    currentRoom: 'containment_chamber' as RoomId,
    lighting: 'NORMAL' as LightingState,
    inventory: [] as InventoryItem[],
    inkEnergy: 100,
    stability: 100,
    lives: 3,
    stamina: 100,
    isCrouching: false,
    noiseLevel: 0,
    flashlightOn: true,
    threatLevel: demoMode ? 25 : 10,
    shieldActive: false,
    monsterProfile: null as MonsterProfile | null,
    monsterRawImage: null as string | null,
    monsterSpriteUrl: null as string | null,
    defaultMonster: false,
    monsterLocation: 'observation_corridor' as RoomId,
    monsterDistractedUntil: 0,
    activeCompanion: null as CompanionEntity | null,
    completedPuzzles: [] as string[],
    discoveredClues: [] as string[],
    unlockedRooms: ['containment_chamber'] as RoomId[],
    activeEffects: [] as ActiveEffect[],
    scannedObjectsLog: [] as string[],
    materializedDrawingsLog: [] as string[],
    encounterCount: 0,
    wallDrawingVisible: false,
    cameraCorruptedUntil: 0,
    timeRemainingSeconds: MISSION_DURATION_SECONDS,
    totalDurationSeconds: MISSION_DURATION_SECONDS,
    timerPaused: false,
    inspectionCatchInProgress: false,
    dialogueHistory: [] as EchoDialogueEntry[],
    latestSubtitle: null as string | null,
    horrorEventHistory: [] as HorrorEventType[],
    lastHorrorEventAt: 0,
    currentObjective: ROOMS.containment_chamber.defaultObjective,
    endingType: null as EndingType | null,
    activeJumpscare: null as JumpscareTrigger | null,
    pendingScare: null as {
      id: number;
      sequence: 'MAIN_LUNGE' | 'WINDOW_SLAM' | 'BEHIND_YOU';
      scripted?: boolean;
    } | null,
    activeBanner: null as HorrorBanner | null,
  };
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  phase: 'TITLE',
  demoMode: false,
  offlineFallbackEnabled: false,
  serverHealth: {
    ok: true,
    geminiConfigured: false,
    model: 'gemini-3.5-flash-lite',
    offlineSampleMode: true,
  },
  cameraStatus: 'unknown',
  micStatus: 'unknown',
  settings: DEFAULT_SETTINGS,
  ...createInitialPlayState(false),

  setPhase: (phase) => {
    if (phase === 'PLAYING') {
      soundEngine.stopEcho();
      set({ phase, latestSubtitle: null });
      return;
    }
    set({ phase });
  },
  setDemoMode: (demoMode) => set({ demoMode }),
  setOfflineFallbackEnabled: (offlineFallbackEnabled) => set({ offlineFallbackEnabled }),
  setServerHealth: (serverHealth) => set({ serverHealth }),
  setPermissions: (cameraStatus, micStatus) => set({ cameraStatus, micStatus }),

  setMonsterData: (monsterProfile, monsterRawImage, monsterSpriteUrl, defaultMonster = false) =>
    set({
      monsterProfile,
      monsterRawImage,
      monsterSpriteUrl,
      defaultMonster,
      monsterLocation: 'observation_corridor',
    }),

  setActiveCompanion: (companion) =>
    set((state) => ({
      activeCompanion: companion,
      materializedDrawingsLog: [...state.materializedDrawingsLog, `Companion: ${companion.name}`],
    })),

  useCompanionAbility: () => {
    const state = get();
    const comp = state.activeCompanion;
    if (!comp || comp.usesRemaining <= 0) {
      return 'Your companion has no ink remaining.';
    }

    let resultMsg = '';
    const remaining = comp.usesRemaining - 1;

    switch (comp.supportAbility) {
      case 'SCOUT_ROOM':
        resultMsg = `${comp.name} scouts ahead: Your monster is currently in ${ROOMS[state.monsterLocation].name}. Threat drops by 12.`;
        state.executeGameAction({ type: 'REDUCE_THREAT', value: 12 });
        break;
      case 'THREAT_SENSE':
        resultMsg = `${comp.name} senses vibrations and warns you before an ambush. Threat reduced by 18.`;
        state.executeGameAction({ type: 'REDUCE_THREAT', value: 18 });
        break;
      case 'RETRIEVE_ITEM':
        state.executeGameAction({ type: 'RESTORE_INK', value: 15 });
        resultMsg = `${comp.name} scavenges spilled ink from the vents (+15 Ink Energy).`;
        break;
      case 'TEMP_SHIELD':
        state.executeGameAction({ type: 'ACTIVATE_SHIELD', value: 30 });
        resultMsg = `${comp.name} wraps around you as a living paper barrier! Next monster attack will be blocked.`;
        break;
      case 'CLUE_VISION':
        resultMsg = state.currentObjective;
        break;
    }

    set({
      activeCompanion: remaining > 0 ? { ...comp, usesRemaining: remaining } : null,
    });
    return resultMsg;
  },

  addDialogue: (speaker, text, tone, spokenReply = false) => {
    const entry: EchoDialogueEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      speaker,
      text,
      timestamp: Date.now(),
      tone,
    };
    set((state) => ({
      dialogueHistory: [...state.dialogueHistory.slice(-30), entry],
    }));
    if (speaker === 'ECHO' && (get().phase !== 'PLAYING' || spokenReply)) {
      soundEngine.speakEcho(text, (latestSubtitle) => set({ latestSubtitle }));
    }
  },

  clearSubtitle: () => set({ latestSubtitle: null }),

  showBanner: (title, message, severity = 'info') => {
    const id = Date.now();
    set({ activeBanner: { id, title, message, severity } });
    setTimeout(() => {
      if (get().activeBanner?.id === id) {
        set({ activeBanner: null });
      }
    }, 5200);
  },

  triggerJumpscare: (_style = 'CLOSEUP', caption) => {
    const { settings } = get();
    if (!settings.jumpscaresEnabled) {
      get().showBanner(
        'ENTITY DETECTED',
        caption || 'A silhouette lingers at the edge of your flashlight.',
        'danger'
      );
      return;
    }
    set((state) => ({
      pendingScare: { id: Date.now(), sequence: 'MAIN_LUNGE', scripted: true },
      encounterCount: state.encounterCount + 1,
    }));
  },

  clearJumpscare: () => set({ activeJumpscare: null }),

  setTimerPaused: (timerPaused) => set({ timerPaused }),

  setStamina: (stamina, isCrouching, noiseLevel = 0) =>
    set({ stamina, isCrouching, noiseLevel }),

  setFlashlightOn: (flashlightOn) => set({ flashlightOn }),

  queue3DScare: (sequence, scripted = false) =>
    set({ pendingScare: { id: Date.now(), sequence, scripted } }),

  consumePendingScare: () => set({ pendingScare: null }),

  syncRoomFromPosition: (room) => {
    const state = get();
    if (state.currentRoom === room) return;
    const nextLighting: LightingState =
      room === 'observation_corridor' && !state.completedPuzzles.includes('puzzle_dark_corridor')
        ? 'DARK'
        : room === 'imagination_core'
        ? 'EMERGENCY_RED'
        : state.lighting === 'FLASHLIGHT'
        ? 'FLASHLIGHT'
        : 'NORMAL';
    set({
      currentRoom: room,
      lighting: nextLighting,
      currentObjective: ROOMS[room].defaultObjective,
    });
  },

  loseInspectionLife: () => {
    const state = get();
    if (state.phase !== 'PLAYING') return;
    const lives = Math.max(0, state.lives - 1);
    set({ lives, stability: Math.ceil(lives * 100 / 3) });
    if (lives === 0) {
      state.executeGameAction({ type: 'END_GAME', ending: 'ASSIMILATION' });
      return;
    }
    state.showBanner('THE SOAKER FOUND YOU', `${lives} ${lives === 1 ? 'life' : 'lives'} left. Keep moving.`, 'danger');
  },

  tickSecond: () => {
    const state = get();
    if (state.phase !== 'PLAYING' || state.timerPaused || state.inspectionCatchInProgress) return;

    const now = Date.now();
    const activeEffects = state.activeEffects.filter((e) => e.expiresAt > now);
    const shieldStillActive = activeEffects.some((e) => e.id === 'shield');

    // Clean up expired lighting flashlight if needed
    let nextTime = state.timeRemainingSeconds;
    if (!state.settings.untimedMode) {
      nextTime = Math.max(0, state.timeRemainingSeconds - 1);
    }

    // Gradual threat drift based on intensity
    const driftChance =
      state.settings.horrorIntensity === 'NIGHTMARE'
        ? 0.35
        : state.settings.horrorIntensity === 'NORMAL'
        ? 0.2
        : 0.1;
    let nextThreat = state.threatLevel;
    if (now > state.monsterDistractedUntil && Math.random() < driftChance) {
      nextThreat = Math.min(100, nextThreat + 1);
    }

    soundEngine.setThreatTension(nextThreat);

    if (nextTime <= 0 && !state.settings.untimedMode) {
      set({
        timeRemainingSeconds: 0,
        stability: 0,
        lives: 0,
        endingType: 'ASSIMILATION',
        phase: 'ENDING',
      });
      return;
    }

    set({
      timeRemainingSeconds: nextTime,
      threatLevel: nextThreat,
      activeEffects,
      shieldActive: shieldStillActive,
    });
  },

  updateSettings: (partial) => {
    set((state) => {
      const next = { ...state.settings, ...partial };
      soundEngine.updateSettings(next);
      return { settings: next };
    });
  },

  logScannedObject: (name) =>
    set((state) => ({
      scannedObjectsLog: [...state.scannedObjectsLog, name],
    })),

  logMaterializedDrawing: (name) =>
    set((state) => ({
      materializedDrawingsLog: [...state.materializedDrawingsLog, name],
    })),

  executeGameAction: (action) => {
    const state = get();
    const now = Date.now();

    switch (action.type) {
      case 'ADD_ITEM': {
        if (!action.item) return { ok: false, message: 'No item provided.' };
        set({ inventory: [...state.inventory, action.item] });
        soundEngine.playScanComplete();
        return { ok: true, message: `Added ${action.item.name} to inventory.` };
      }

      case 'REMOVE_ITEM': {
        if (!action.target) return { ok: false, message: 'Missing item id.' };
        set({ inventory: state.inventory.filter((i) => i.id !== action.target) });
        return { ok: true, message: 'Item consumed.' };
      }

      case 'SPEND_INK': {
        const cost = Math.max(0, action.value ?? 15);
        if (state.inkEnergy < cost) {
          return { ok: false, message: `Insufficient Ink Energy (${state.inkEnergy}/${cost}).` };
        }
        set({ inkEnergy: state.inkEnergy - cost });
        return { ok: true, message: `Spent ${cost} Ink Energy.` };
      }

      case 'RESTORE_INK': {
        const gain = Math.max(0, action.value ?? 15);
        set({ inkEnergy: Math.min(100, state.inkEnergy + gain) });
        return { ok: true, message: `Recovered +${gain} Ink Energy.` };
      }

      case 'REDUCE_THREAT': {
        const delta = Math.max(0, action.value ?? 15);
        const nextThreat = Math.max(0, state.threatLevel - delta);
        set({ threatLevel: nextThreat });
        soundEngine.setThreatTension(nextThreat);
        return { ok: true, message: `Threat reduced to ${nextThreat}%.` };
      }

      case 'INCREASE_THREAT': {
        const delta = Math.max(0, action.value ?? 12);
        const nextThreat = Math.min(100, state.threatLevel + delta);
        set({ threatLevel: nextThreat });
        soundEngine.setThreatTension(nextThreat);
        return { ok: true, message: `Threat spiked to ${nextThreat}%.` };
      }

      case 'RESTORE_STABILITY': {
        const gain = Math.max(0, action.value ?? 15);
        set({ stability: Math.min(100, state.stability + gain) });
        return { ok: true, message: `Stability restored (+${gain}).` };
      }

      case 'REDUCE_STABILITY': {
        const dmg = Math.max(0, action.value ?? 20);
        if (state.shieldActive) {
          set({
            shieldActive: false,
            activeEffects: state.activeEffects.filter((e) => e.id !== 'shield'),
          });
          state.showBanner('INK WARD ABSORBED HIT', 'Your drawn shield shattered, saving your stability!', 'info');
          return { ok: true, message: 'Attack blocked by active Ink Shield.' };
        }
        const nextStab = Math.max(0, state.stability - dmg);
        set({ stability: nextStab });
        if (nextStab <= 0) {
          set({ endingType: 'ASSIMILATION', phase: 'ENDING' });
          return { ok: true, message: 'Stability depleted. Assimilation triggered.' };
        }
        return { ok: true, message: `Stability dropped to ${nextStab}%.` };
      }

      case 'ACTIVATE_SHIELD': {
        const secs = action.value ?? 25;
        set({
          shieldActive: true,
          activeEffects: [
            ...state.activeEffects.filter((e) => e.id !== 'shield'),
            {
              id: 'shield',
              name: 'Ink Ward',
              description: 'Absorbs next monster attack',
              expiresAt: now + secs * 1000,
            },
          ],
        });
        return { ok: true, message: `Protective ward active for ${secs}s.` };
      }

      case 'DISTRACT_MONSTER': {
        const secs = action.value ?? 20;
        const otherRooms: RoomId[] = ['containment_chamber', 'observation_corridor', 'imagination_core'].filter(
          (r) => r !== state.currentRoom
        ) as RoomId[];
        const nextMonsterRoom = otherRooms[Math.floor(Math.random() * otherRooms.length)];
        set({
          monsterDistractedUntil: now + secs * 1000,
          monsterLocation: nextMonsterRoom,
          threatLevel: Math.max(0, state.threatLevel - 20),
          activeEffects: [
            ...state.activeEffects.filter((e) => e.id !== 'distract'),
            {
              id: 'distract',
              name: 'Entity Distracted',
              description: 'Creature lured away from your sector',
              expiresAt: now + secs * 1000,
            },
          ],
        });
        soundEngine.playKnock();
        return { ok: true, message: `Entity distracted for ${secs}s and lured away!` };
      }

      case 'CHANGE_LIGHTING': {
        const nextLighting = action.lighting ?? 'FLASHLIGHT';
        set({ lighting: nextLighting });
        return { ok: true, message: `Lighting shifted to ${nextLighting}.` };
      }

      case 'REVEAL_CLUE': {
        const clueId = action.target || 'clue_generic';
        if (!state.discoveredClues.includes(clueId)) {
          const objective = clueId === MISSIONS.key ? 'Take the key to the Containment Airlock.'
            : clueId === MISSIONS.fuel ? 'Pour the fuel into the Backup Generator.'
            : clueId === MISSIONS.code ? `Enter ${MISSIONS.exitCode} at the Exit Keypad.`
            : state.currentObjective;
          set({ discoveredClues: [...state.discoveredClues, clueId], currentObjective: objective });
        }
        soundEngine.playScanComplete();
        return { ok: true, message: `Clue recorded: ${clueId}.` };
      }

      case 'UNLOCK_DOOR': {
        const room = (action.room || action.target) as RoomId | undefined;
        if (room && !state.unlockedRooms.includes(room)) {
          set({
            unlockedRooms: [...state.unlockedRooms, room],
            ...(room === 'imagination_core' && state.currentRoom === 'observation_corridor'
              ? { currentObjective: 'Credential recovered. Enter the Imagination Core Bulkhead.' }
              : {}),
          });
        }
        soundEngine.playDoorCreak();
        return { ok: true, message: `Bulkhead unlocked.` };
      }

      case 'COMPLETE_PUZZLE': {
        const pid = action.target || '';
        if (!pid) return { ok: false, message: 'Missing puzzle id.' };
        if (pid === MISSIONS.airlock && !state.discoveredClues.includes(MISSIONS.key)) {
          return { ok: false, message: 'Find the key in the Ventilation Shaft.' };
        }
        if (pid === MISSIONS.generator && !state.discoveredClues.includes(MISSIONS.fuel)) {
          return { ok: false, message: 'Find fuel in the Supply Locker.' };
        }
        if (pid === MISSIONS.exit && (!state.discoveredClues.includes(MISSIONS.code) || action.value !== Number(MISSIONS.exitCode))) {
          return { ok: false, message: 'Enter the correct code from the Logic Terminal.' };
        }
        const alreadyDone = state.completedPuzzles.includes(pid);
        const nextCompleted = alreadyDone
          ? state.completedPuzzles
          : [...state.completedPuzzles, pid];

        let nextUnlocked = [...state.unlockedRooms];
        let nextObjective = state.currentObjective;
        let inkBonus = alreadyDone ? 0 : 15;

        if (pid === 'puzzle_vent_card') {
          if (!nextUnlocked.includes('observation_corridor')) {
            nextUnlocked.push('observation_corridor');
          }
          nextObjective = 'Airlock unlocked. Enter the Observation Corridor.';
        } else if (pid === 'puzzle_dark_corridor') {
          if (!nextUnlocked.includes('imagination_core')) nextUnlocked.push('imagination_core');
          nextObjective = 'Power restored. Enter the Imagination Core Bulkhead.';
        } else if (pid === 'puzzle_final_containment') {
          nextObjective = 'Exit unlocked. Run to the surface hatch on the east wall.';
        }

        set({
          completedPuzzles: nextCompleted,
          unlockedRooms: nextUnlocked,
          currentObjective: nextObjective,
          lighting: pid === MISSIONS.generator ? 'DIM' : state.lighting,
          inkEnergy: Math.min(100, state.inkEnergy + inkBonus),
        });
        soundEngine.playScanComplete();
        return { ok: true, message: `Objective updated (+${inkBonus} Ink Energy recovered).` };
      }

      case 'CHANGE_ROOM': {
        const dest = action.room;
        if (!dest) return { ok: false, message: 'Missing destination room.' };
        if (!state.unlockedRooms.includes(dest)) {
          return { ok: false, message: 'That bulkhead is still sealed.' };
        }
        soundEngine.playDoorCreak();
        const nextLighting: LightingState =
          dest === 'observation_corridor' && !state.completedPuzzles.includes('puzzle_dark_corridor')
            ? 'DARK'
            : dest === 'imagination_core'
            ? 'EMERGENCY_RED'
            : 'NORMAL';

        set({
          currentRoom: dest,
          lighting: nextLighting,
          currentObjective: dest === 'containment_chamber' && state.discoveredClues.includes(MISSIONS.key)
            ? 'Use the Containment Airlock to enter the corridor.'
            : dest === 'observation_corridor' && state.completedPuzzles.includes(MISSIONS.generator)
              ? 'Power restored. Enter the Imagination Core Bulkhead.'
              : dest === 'observation_corridor' && state.discoveredClues.includes(MISSIONS.fuel)
                ? 'Pour the fuel into the Backup Generator.'
                : dest === 'imagination_core' && state.discoveredClues.includes(MISSIONS.code)
                  ? `Enter ${MISSIONS.exitCode} at the Exit Keypad.`
                  : ROOMS[dest].defaultObjective,
        });
        return { ok: true, message: `Entered ${ROOMS[dest].name}.` };
      }

      case 'MOVE_MONSTER': {
        const targetRoom = action.room || state.currentRoom;
        set({ monsterLocation: targetRoom });
        return { ok: true, message: `Entity moved to ${targetRoom}.` };
      }

      case 'TRIGGER_HORROR_EVENT': {
        const evt = action.eventType || 'BACKGROUND_SIGHTING';
        set({
          horrorEventHistory: [...state.horrorEventHistory.slice(-15), evt],
          lastHorrorEventAt: now,
        });

        switch (evt) {
          case 'LIGHTS_OUT':
            set({ lighting: 'DARK' });
            soundEngine.playGlitch();
            state.showBanner('POWER FLUCTUATION', 'Emergency lighting failed momentarily.', 'warning');
            setTimeout(() => {
              if (get().lighting === 'DARK' && get().currentRoom !== 'observation_corridor') {
                set({ lighting: 'NORMAL' });
              }
            }, 6000);
            break;
          case 'CAMERA_CORRUPTION':
            set({ cameraCorruptedUntil: now + 6000 });
            soundEngine.playGlitch();
            state.showBanner('FEED CORRUPTED', 'Signal interference detected on LAB-09 optics.', 'warning');
            break;
          case 'UNEXPLAINED_KNOCKING':
            soundEngine.playKnock();
            state.showBanner('AUDIO ANOMALY', 'Three slow knocks echo from inside the steel bulkhead.', 'warning');
            break;
          case 'DOOR_CREAK_OPEN':
            soundEngine.playDoorCreak();
            state.showBanner('BULKHEAD SHIFT', 'A latch clicks open somewhere behind you.', 'warning');
            break;
          case 'WALL_DRAWING':
            set({ wallDrawingVisible: true });
            soundEngine.playGlitch();
            state.showBanner('INK BLEED', 'Your own drawing is bleeding through the laboratory wall.', 'danger');
            break;
          case 'SUDDEN_REVEAL':
          case 'MONSTER_APPROACH':
            set({ monsterLocation: state.currentRoom });
            get().triggerJumpscare('CLOSEUP', `${state.monsterProfile?.name || 'THE ENTITY'} IS IN THE ROOM!`);
            break;
          case 'FALSE_WARNING':
            soundEngine.playBreachAlarm();
            state.showBanner('SYSTEM OVERRIDE', 'CRITICAL: OXYGEN PURGE IN 5... [SIGNAL CANCELLED BY ECHO]', 'danger');
            break;
          default:
            soundEngine.playGlitch();
            state.showBanner('ANOMALY DETECTED', 'Something shifted at the edge of your vision.', 'warning');
            break;
        }
        return { ok: true, message: `Horror event ${evt} executed.` };
      }

      case 'END_GAME': {
        const ending = action.ending || 'ESCAPE';
        set({
          endingType: ending,
          stability: ending === 'ASSIMILATION' ? 0 : state.stability,
          lives: ending === 'ASSIMILATION' ? 0 : state.lives,
          phase: 'ENDING',
        });
        return { ok: true, message: `Ending triggered: ${ending}.` };
      }

      default:
        return { ok: false, message: 'Unsupported action.' };
    }
  },

  startNewGame: (demoMode) => {
    soundEngine.startAmbient();
    set({
      ...createInitialPlayState(demoMode),
      demoMode,
      phase: demoMode ? 'DRAW_MONSTER' : 'OPENING',
    });
  },

  resetToTitle: () => {
    set({
      ...createInitialPlayState(false),
      demoMode: false,
      phase: 'TITLE',
    });
  },
}));

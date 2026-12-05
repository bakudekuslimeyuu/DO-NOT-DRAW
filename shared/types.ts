export type GamePhase =
  | 'TITLE'
  | 'CALIBRATION'
  | 'OPENING'
  | 'DRAW_MONSTER'
  | 'MONSTER_REVEAL'
  | 'PLAYING'
  | 'ENDING';

export type RoomId = 'containment_chamber' | 'observation_corridor' | 'imagination_core';

export type HorrorIntensity = 'LOW' | 'NORMAL' | 'NIGHTMARE';

export type EndingType = 'CONTAINMENT' | 'ESCAPE' | 'ASSIMILATION' | 'THE_TRUTH';

export type SupportedActionType =
  | 'ADD_ITEM'
  | 'REMOVE_ITEM'
  | 'REVEAL_CLUE'
  | 'UNLOCK_DOOR'
  | 'DISTRACT_MONSTER'
  | 'REDUCE_THREAT'
  | 'INCREASE_THREAT'
  | 'RESTORE_STABILITY'
  | 'REDUCE_STABILITY'
  | 'SPEND_INK'
  | 'RESTORE_INK'
  | 'ACTIVATE_SHIELD'
  | 'SUMMON_COMPANION'
  | 'TRIGGER_HORROR_EVENT'
  | 'CHANGE_LIGHTING'
  | 'MOVE_MONSTER'
  | 'COMPLETE_PUZZLE'
  | 'CHANGE_ROOM'
  | 'END_GAME';

export type MonsterAbilityId =
  | 'OMNIDIRECTIONAL_VISION'
  | 'ECHO_LOCATION'
  | 'SHADOW_STALK'
  | 'VENT_REACH'
  | 'RAPID_PURSUIT'
  | 'SONIC_SHRIEK'
  | 'ARMORED_CARAPACE'
  | 'SIGNAL_CORRUPTION'
  | 'WINGED_TRAVERSAL';

export type CompanionAbilityId =
  | 'SCOUT_ROOM'
  | 'THREAT_SENSE'
  | 'RETRIEVE_ITEM'
  | 'TEMP_SHIELD'
  | 'CLUE_VISION';

export type HorrorEventType =
  | 'BACKGROUND_SIGHTING'
  | 'SUDDEN_REVEAL'
  | 'LIGHTS_OUT'
  | 'CAMERA_CORRUPTION'
  | 'UNEXPLAINED_KNOCKING'
  | 'DISTORTED_WHISPERS'
  | 'ENVIRONMENTAL_SHIFT'
  | 'DOOR_CREAK_OPEN'
  | 'FALSE_WARNING'
  | 'INVENTORY_GLITCH'
  | 'WALL_DRAWING'
  | 'ECHO_INTERRUPT'
  | 'MONSTER_APPROACH';

export type LightingState = 'NORMAL' | 'DIM' | 'DARK' | 'EMERGENCY_RED' | 'FLASHLIGHT';

export interface MonsterVisualParams {
  glowColor: string;
  eyeCount: number;
  glitchIntensity: number; // 0.1 - 1.0
  breathingSpeed: number; // 0.5 - 2.5
  scaleBias: number; // 0.8 - 1.3
  auraStyle: 'smoke' | 'static' | 'blood' | 'void';
}

export interface NormalizedPoint {
  x: number; // 0..1
  y: number; // 0..1
  r?: number; // 0..0.25
}

export interface NormalizedBox {
  x: number; // 0..1 center X
  y: number; // 0..1 center Y
  w: number; // 0..1 width
  h: number; // 0..1 height
}

export interface MonsterAnatomy {
  eyes: Array<{ x: number; y: number; r: number }>;
  mouth: NormalizedBox | null;
  headBox: NormalizedBox;
  bodyBox: NormalizedBox;
}

export type SoakerMutationId =
  | 'EXTRA_EYES'
  | 'NO_EYES'
  | 'EXTRA_ARMS'
  | 'WINGS'
  | 'MANY_LEGS'
  | 'BIG_MOUTH'
  | 'HORNS'
  | 'TAIL'
  | 'SHELL'
  | 'PATTERN';

export interface SoakerMutationSpec {
  id: SoakerMutationId;
  count: number;
  label: string;
  effectSummary: string;
}

export interface MonsterProfile {
  name: string; // "THE SOAKER — <EPITHET>"
  epithet?: string;
  classification: string;
  originStory: string;
  description: string;
  visibleFeatures: string[];
  detection: number; // 0 - 100 (base 50 + mutations)
  aggression: number; // 0 - 100 (base 65 + mutations)
  mobility: number; // 0 - 100 (base 45 + mutations)
  intelligence: number; // 0 - 100 (base 40 + mutations)
  abilities: MonsterAbilityId[];
  mutations?: SoakerMutationSpec[];
  weaknesses: string[];
  movementType: 'stalking' | 'scuttling' | 'gliding' | 'teleporting' | 'lumbering';
  associatedHorrorEvents: HorrorEventType[];
  visualEffects: MonsterVisualParams;
  anatomy?: MonsterAnatomy;
  isOfflineSample?: boolean;
}

export interface InventoryItem {
  id: string;
  name: string;
  source: 'builtin' | 'scanned_object' | 'sketchbook';
  description: string;
  benefit: string;
  risk: string;
  supportedAction: SupportedActionType;
  usesRemaining: number;
  isCursed?: boolean;
  imageDataUrl?: string;
  observedProperties?: string[];
  durationSeconds?: number;
}

export interface CompanionEntity {
  id: string;
  name: string;
  description: string;
  visibleFeatures: string[];
  supportAbility: CompanionAbilityId;
  usesRemaining: number;
  maxUses: number;
  greeting: string;
  spriteDataUrl: string;
}

export interface GameAction {
  type: SupportedActionType;
  target?: string;
  value?: number;
  label?: string;
  item?: InventoryItem;
  eventType?: HorrorEventType;
  room?: RoomId;
  lighting?: LightingState;
  ending?: EndingType;
}

export interface ObjectInterpretation {
  objectName: string;
  observedProperties: string[];
  confidence: number;
  proposedEffect: string;
  supportedAction: SupportedActionType;
  benefit: string;
  risk: string;
  duration: number;
  resourceCost: number;
  explanation: string;
  isCursed: boolean;
  isOfflineSample?: boolean;
}

export interface SketchbookInterpretation {
  itemName: string;
  category: 'utility' | 'puzzle_tool' | 'protection' | 'companion' | 'environmental';
  accepted: boolean;
  inkCost: number;
  reasoning: string;
  supportedAction: SupportedActionType;
  benefit: string;
  risk: string;
  duration: number;
  explanation: string;
  isOfflineSample?: boolean;
}

export interface CompanionGeneration {
  name: string;
  description: string;
  visibleFeatures: string[];
  supportAbility: CompanionAbilityId;
  inkCost: number;
  maxUses: number;
  greeting: string;
  isOfflineSample?: boolean;
}

export interface PuzzleEvaluation {
  accepted: boolean;
  reasoning: string;
  supportedAction: SupportedActionType;
  target: string;
  resourceCost: number;
  consequences: {
    threatDelta: number;
    stabilityDelta: number;
    inkDelta: number;
  };
  narrativeResponse: string;
  isOfflineSample?: boolean;
}

export interface EchoDialogueEntry {
  id: string;
  speaker: 'ECHO' | 'PLAYER' | 'SYSTEM';
  text: string;
  timestamp: number;
  tone?: string;
}

export interface EchoResponse {
  reply: string;
  tone: 'calm' | 'sarcastic' | 'unsettling' | 'cryptic' | 'menacing';
  suggestedEvent?: HorrorEventType | null;
  hint?: string | null;
  isOfflineSample?: boolean;
}

export interface HorrorEventProposal {
  eventType: HorrorEventType;
  intensity: number; // 1 - 10
  targetRoom: RoomId;
  reason: string;
  cooldown: number; // seconds
  dialogue?: string | null;
  isOfflineSample?: boolean;
}

export interface EndGameNarrative {
  title: string;
  summary: string;
  mostCreativeSolution: string;
  echoFinalWords: string;
  survivalRating: string;
  isOfflineSample?: boolean;
}

export type GraphicsPreset = 'LOW' | 'MEDIUM' | 'HIGH';

export interface SettingsState {
  masterVolume: number; // 0 - 1
  voiceVolume: number; // 0 - 1
  sfxVolume: number; // 0 - 1
  horrorIntensity: HorrorIntensity;
  graphicsQuality: GraphicsPreset;
  brightness: number; // 0.6 - 1.8 gamma/brightness
  showNoiseRing: boolean;
  mouseSensitivity: number; // 0.3 - 2.0
  invertY: boolean;
  railMode: boolean; // Click-to-move viewpoints for accessibility
  jumpscaresEnabled: boolean;
  flashingEffects: boolean;
  reducedMotion: boolean;
  subtitlesEnabled: boolean;
  untimedMode: boolean;
}

export interface ActiveEffect {
  id: string;
  name: string;
  description: string;
  expiresAt: number; // timestamp ms
}

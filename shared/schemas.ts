import { z } from 'zod';

export const SUPPORTED_ACTIONS = [
  'ADD_ITEM',
  'REMOVE_ITEM',
  'REVEAL_CLUE',
  'UNLOCK_DOOR',
  'DISTRACT_MONSTER',
  'REDUCE_THREAT',
  'INCREASE_THREAT',
  'RESTORE_STABILITY',
  'REDUCE_STABILITY',
  'SPEND_INK',
  'RESTORE_INK',
  'ACTIVATE_SHIELD',
  'SUMMON_COMPANION',
  'TRIGGER_HORROR_EVENT',
  'CHANGE_LIGHTING',
  'MOVE_MONSTER',
  'COMPLETE_PUZZLE',
  'CHANGE_ROOM',
  'END_GAME',
] as const;

export const MONSTER_ABILITIES = [
  'OMNIDIRECTIONAL_VISION',
  'ECHO_LOCATION',
  'SHADOW_STALK',
  'VENT_REACH',
  'RAPID_PURSUIT',
  'SONIC_SHRIEK',
  'ARMORED_CARAPACE',
  'SIGNAL_CORRUPTION',
  'WINGED_TRAVERSAL',
] as const;

export const COMPANION_ABILITIES = [
  'SCOUT_ROOM',
  'THREAT_SENSE',
  'RETRIEVE_ITEM',
  'TEMP_SHIELD',
  'CLUE_VISION',
] as const;

export const HORROR_EVENTS = [
  'BACKGROUND_SIGHTING',
  'SUDDEN_REVEAL',
  'LIGHTS_OUT',
  'CAMERA_CORRUPTION',
  'UNEXPLAINED_KNOCKING',
  'DISTORTED_WHISPERS',
  'ENVIRONMENTAL_SHIFT',
  'DOOR_CREAK_OPEN',
  'FALSE_WARNING',
  'INVENTORY_GLITCH',
  'WALL_DRAWING',
  'ECHO_INTERRUPT',
  'MONSTER_APPROACH',
] as const;

export const SOAKER_MUTATIONS = [
  'EXTRA_EYES',
  'NO_EYES',
  'EXTRA_ARMS',
  'WINGS',
  'MANY_LEGS',
  'BIG_MOUTH',
  'HORNS',
  'TAIL',
  'SHELL',
  'PATTERN',
] as const;

export const SoakerMutationSpecSchema = z.object({
  id: z.enum(SOAKER_MUTATIONS),
  count: z.number().transform((n) => clamp(n, 1, 8)),
  label: z.string().max(48),
  effectSummary: z.string().max(120),
});
export const ROOM_IDS = [
  'containment_chamber',
  'observation_corridor',
  'imagination_core',
] as const;

const clamp = (val: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(val)));

const clamp01 = (val: number) => Math.max(0.05, Math.min(0.95, val));

const NormalizedBoxSchema = z.object({
  x: z.number().transform(clamp01),
  y: z.number().transform(clamp01),
  w: z.number().transform((n) => Math.max(0.05, Math.min(0.9, n))),
  h: z.number().transform((n) => Math.max(0.05, Math.min(0.9, n))),
});

export const MAX_MONSTER_EYE_MARKERS = 8;

export const MonsterAnatomySchema = z.object({
  eyes: z
    .array(
      z.object({
        x: z.number().transform(clamp01),
        y: z.number().transform(clamp01),
        r: z.number().transform((n) => Math.max(0.015, Math.min(0.12, n))),
      })
    )
    .transform((eyes) => eyes.slice(0, MAX_MONSTER_EYE_MARKERS))
    .default([]),
  mouth: NormalizedBoxSchema.nullable().default(null),
  headBox: NormalizedBoxSchema.default({ x: 0.5, y: 0.36, w: 0.35, h: 0.32 }),
  bodyBox: NormalizedBoxSchema.default({ x: 0.5, y: 0.62, w: 0.45, h: 0.45 }),
});

export const MonsterProfileSchema = z.object({
  name: z.string().min(2).max(48),
  classification: z.string().min(2).max(48),
  originStory: z.string().min(10).max(320),
  description: z.string().min(10).max(280),
  visibleFeatures: z.array(z.string().max(60)).min(1).max(8),
  detection: z.number().transform((n) => clamp(n, 20, 95)),
  aggression: z.number().transform((n) => clamp(n, 20, 95)),
  mobility: z.number().transform((n) => clamp(n, 20, 95)),
  intelligence: z.number().transform((n) => clamp(n, 20, 95)),
  abilities: z.array(z.enum(MONSTER_ABILITIES)).min(1).max(3),
  weaknesses: z.array(z.string().max(80)).min(1).max(3),
  movementType: z.enum(['stalking', 'scuttling', 'gliding', 'teleporting', 'lumbering']),
  associatedHorrorEvents: z.array(z.enum(HORROR_EVENTS)).min(1).max(4),
  visualEffects: z.object({
    glowColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).catch('#dc2626'),
    eyeCount: z.number().transform((n) => clamp(n, 0, 8)),
    glitchIntensity: z.number().transform((n) => Math.max(0.1, Math.min(1, n))),
    breathingSpeed: z.number().transform((n) => Math.max(0.5, Math.min(2.5, n))),
    scaleBias: z.number().transform((n) => Math.max(0.85, Math.min(1.25, n))),
    auraStyle: z.enum(['smoke', 'static', 'blood', 'void']).catch('smoke'),
  }),
  anatomy: MonsterAnatomySchema.optional(),
});

export const ObjectInterpretationSchema = z.object({
  objectName: z.string().min(2).max(48),
  observedProperties: z.array(z.string().max(60)).min(1).max(6),
  confidence: z.number().transform((n) => Math.max(0.1, Math.min(1, n))),
  proposedEffect: z.string().min(5).max(200),
  supportedAction: z.enum(SUPPORTED_ACTIONS),
  benefit: z.string().min(4).max(160),
  risk: z.string().min(4).max(160),
  duration: z.number().transform((n) => clamp(n, 5, 60)),
  resourceCost: z.number().transform((n) => clamp(n, 0, 30)),
  explanation: z.string().min(5).max(240),
  isCursed: z.boolean().default(false),
});

export const SketchbookInterpretationSchema = z.object({
  itemName: z.string().min(2).max(48),
  category: z.enum(['utility', 'puzzle_tool', 'protection', 'companion', 'environmental']),
  accepted: z.boolean(),
  inkCost: z.number().transform((n) => clamp(n, 10, 80)),
  reasoning: z.string().min(5).max(220),
  supportedAction: z.enum(SUPPORTED_ACTIONS),
  benefit: z.string().min(4).max(160),
  risk: z.string().min(4).max(160),
  duration: z.number().transform((n) => clamp(n, 5, 45)),
  explanation: z.string().min(5).max(220),
});

export const CompanionGenerationSchema = z.object({
  name: z.string().min(2).max(40),
  description: z.string().min(5).max(200),
  visibleFeatures: z.array(z.string().max(50)).min(1).max(5),
  supportAbility: z.enum(COMPANION_ABILITIES),
  inkCost: z.number().transform((n) => clamp(n, 35, 55)),
  maxUses: z.number().transform((n) => clamp(n, 1, 3)),
  greeting: z.string().min(3).max(140),
});

export const PuzzleEvaluationSchema = z.object({
  accepted: z.boolean(),
  reasoning: z.string().min(5).max(240),
  supportedAction: z.enum(SUPPORTED_ACTIONS),
  target: z.string().min(1).max(60),
  resourceCost: z.number().transform((n) => clamp(n, 0, 40)),
  consequences: z.object({
    threatDelta: z.number().transform((n) => clamp(n, -25, 30)),
    stabilityDelta: z.number().transform((n) => clamp(n, -25, 20)),
    inkDelta: z.number().transform((n) => clamp(n, -40, 25)),
  }),
  narrativeResponse: z.string().min(5).max(260),
});

export const EchoResponseSchema = z.object({
  reply: z.string().min(2).max(320),
  tone: z.enum(['calm', 'sarcastic', 'unsettling', 'cryptic', 'menacing']),
  suggestedEvent: z.enum(HORROR_EVENTS).nullable().optional(),
  hint: z.string().max(180).nullable().optional(),
});

export const HorrorEventProposalSchema = z.object({
  eventType: z.enum(HORROR_EVENTS),
  intensity: z.number().transform((n) => clamp(n, 1, 10)),
  targetRoom: z.enum(ROOM_IDS),
  reason: z.string().min(4).max(180),
  cooldown: z.number().transform((n) => clamp(n, 12, 45)),
  dialogue: z.string().max(160).nullable().optional(),
});

export const EndGameNarrativeSchema = z.object({
  title: z.string().min(3).max(80),
  summary: z.string().min(15).max(400),
  mostCreativeSolution: z.string().min(5).max(200),
  echoFinalWords: z.string().min(5).max(240),
  survivalRating: z.string().min(1).max(32),
});

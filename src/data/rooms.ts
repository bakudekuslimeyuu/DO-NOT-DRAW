import type { RoomId } from '../../shared/types';

export const MISSIONS = {
  key: 'mission_airlock_key',
  fuel: 'mission_generator_fuel',
  code: 'mission_exit_code',
  airlock: 'puzzle_vent_card',
  generator: 'puzzle_dark_corridor',
  exit: 'puzzle_final_containment',
  exitCode: '468',
} as const;

export interface RoomHotspot {
  id: string;
  label: string;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  width: number;
  height: number;
  description: string;
  puzzleId?: string;
  clueId?: string;
  targetRoom?: RoomId;
  accent?: 'red' | 'blue' | 'amber' | 'green';
}

export interface RoomDefinition {
  id: RoomId;
  name: string;
  sectorCode: string;
  subtitle: string;
  defaultObjective: string;
  hotspots: RoomHotspot[];
}

export const ROOMS: Record<RoomId, RoomDefinition> = {
  containment_chamber: {
    id: 'containment_chamber',
    name: 'THE CONTAINMENT CHAMBER',
    sectorCode: 'LAB-09 // SEC-A',
    subtitle: 'Reinforced glass cracked from the inside. Emergency lights flicker.',
    defaultObjective: 'Find the key in the Ventilation Shaft, then unlock the Containment Airlock.',
    hotspots: [
      {
        id: 'vent_grille',
        label: 'Ventilation Shaft',
        x: 68,
        y: 62,
        width: 18,
        height: 16,
        description:
          'A brass airlock key rests inside the open grille.',
        puzzleId: 'puzzle_vent_card',
        accent: 'blue',
      },
      {
        id: 'electrical_panel',
        label: 'Broken Electrical Panel',
        x: 13,
        y: 52,
        width: 15,
        height: 22,
        description:
          'The panel is dead. The airlock uses a brass key.',
        clueId: 'clue_panel_code',
        accent: 'amber',
      },
      {
        id: 'scientific_notes',
        label: 'Staff Note: "DON’T DRAW NEAR IT"',
        x: 42,
        y: 66,
        width: 16,
        height: 14,
        description:
          'A staff note reads: "Spare airlock key in the vent. If the power goes out, check the supply locker for fuel."',
        clueId: 'clue_echo_truth_1',
        accent: 'green',
      },
      {
        id: 'observation_window',
        label: 'Cracked Observation Window',
        x: 34,
        y: 22,
        width: 32,
        height: 24,
        description:
          'Reinforced glass overlooking Sector B. Smudged graphite marks trace the outside of the glass.',
        accent: 'red',
      },
      {
        id: 'chamber_exit_door',
        label: 'Containment Airlock → Corridor',
        x: 10,
        y: 20,
        width: 20,
        height: 30,
        description: 'Heavy circular bulkhead door leading to the Observation Corridor. Open it with the brass key from the vent.',
        targetRoom: 'observation_corridor',
        accent: 'red',
      },
    ],
  },

  observation_corridor: {
    id: 'observation_corridor',
    name: 'THE OBSERVATION CORRIDOR',
    sectorCode: 'LAB-09 // SEC-B',
    subtitle: 'Long steel hallway drowned in pitch shadow. Something scrapes behind the lockers.',
    defaultObjective: 'Find fuel in the Supply Locker, then start the Backup Generator.',
    hotspots: [
      {
        id: 'corridor_darkness',
        label: 'Pitch-Black Passage',
        x: 37,
        y: 25,
        width: 26,
        height: 44,
        description:
          'The lights are out. Look for the Supply Locker and Backup Generator.',
        puzzleId: 'puzzle_dark_corridor',
        accent: 'red',
      },
      {
        id: 'breaker_box',
        label: 'Backup Generator',
        x: 11,
        y: 44,
        width: 15,
        height: 22,
        description:
          'The generator has an empty tank. A fuel can is in the Supply Locker.',
        puzzleId: 'puzzle_dark_corridor',
        accent: 'amber',
      },
      {
        id: 'storage_lockers',
        label: 'Supply Locker',
        x: 72,
        y: 34,
        width: 18,
        height: 36,
        description:
          'A full fuel can sits on the bottom shelf.',
        clueId: 'clue_core_credential',
        accent: 'blue',
      },
      {
        id: 'security_camera',
        label: 'Corrupted CCTV Feed',
        x: 76,
        y: 14,
        width: 14,
        height: 14,
        description:
          'A red recording LED blinks erratically. The log reads: "ECHO OVERRIDE: LOCK SUBJECT INSIDE WITH ENTITY."',
        clueId: 'clue_echo_truth_2',
        accent: 'red',
      },
      {
        id: 'corridor_back',
        label: '← Return to Containment Chamber',
        x: 4,
        y: 74,
        width: 18,
        height: 14,
        description: 'Retreat back to the Containment Chamber.',
        targetRoom: 'containment_chamber',
        accent: 'blue',
      },
      {
        id: 'corridor_to_core',
        label: 'Imagination Core Bulkhead →',
        x: 40,
        y: 12,
        width: 20,
        height: 12,
        description: 'Blast door leading into the Imagination Core. The Backup Generator powers the lock.',
        targetRoom: 'imagination_core',
        accent: 'green',
      },
    ],
  },

  imagination_core: {
    id: 'imagination_core',
    name: 'THE IMAGINATION CORE',
    sectorCode: 'LAB-09 // SEC-OMEGA',
    subtitle: 'A pulsing neural containment reactor surrounded by glass ink conduits.',
    defaultObjective: 'Solve the number pattern at the Logic Terminal, then enter the code at the exit.',
    hotspots: [
      {
        id: 'containment_clamps',
        label: 'Core Dehydration Chamber',
        x: 34,
        y: 26,
        width: 32,
        height: 36,
        description:
          'The old reactor hums behind thick glass.',
        puzzleId: 'puzzle_final_containment',
        accent: 'blue',
      },
      {
        id: 'echo_core_terminal',
        label: 'Logic Terminal',
        x: 10,
        y: 38,
        width: 20,
        height: 28,
        description:
          'Which number comes next? 135, 246, 357, ___',
        clueId: 'clue_echo_core',
        accent: 'green',
      },
      {
        id: 'final_exit_airlock',
        label: 'Exit Keypad',
        x: 72,
        y: 34,
        width: 20,
        height: 36,
        description:
          'Enter the three-digit code from the Logic Terminal to open the hatch and escape.',
        accent: 'red',
      },
      {
        id: 'core_back',
        label: '← Return to Observation Corridor',
        x: 4,
        y: 74,
        width: 18,
        height: 14,
        description: 'Step back into the Observation Corridor.',
        targetRoom: 'observation_corridor',
        accent: 'blue',
      },
    ],
  },
};

import type { RoomId } from '../../shared/types';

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
    defaultObjective: 'Retrieve the trapped Access Card and unlock the Containment Airlock.',
    hotspots: [
      {
        id: 'vent_grille',
        label: 'Ventilation Shaft (Access Card)',
        x: 68,
        y: 62,
        width: 18,
        height: 16,
        description:
          'A heavy steel ventilation grille. Glinting just out of finger-reach inside is a Level-2 Access Card.',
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
          'Exposed copper conduits spark weakly. A stiff insulated wire protrudes—and an ink-stained override note is taped inside.',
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
          'Water-stained staff warning: "DON’T DRAW NEAR IT. Test #01 was just a kitchen sponge doodled on scrap paper. ECHO materialised it—The Soaker absorbs water, sound, and every sketch we feed it. HEAT / DEHYDRATION or SALT shrivels it. Frequency 09-4-7 severs ECHO."',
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
        description: 'Heavy circular bulkhead door leading to the Observation Corridor. Requires Level-2 Access Card.',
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
    defaultObjective: 'Illuminate the dark corridor and recover the Core Security Credential.',
    hotspots: [
      {
        id: 'corridor_darkness',
        label: 'Pitch-Black Passage',
        x: 37,
        y: 25,
        width: 26,
        height: 44,
        description:
          'The overhead tubes are dead. Stepping into the blackness without light or restoring the breaker risks walking straight into your creation.',
        puzzleId: 'puzzle_dark_corridor',
        accent: 'red',
      },
      {
        id: 'breaker_box',
        label: 'Corridor Auxiliary Breaker',
        x: 11,
        y: 44,
        width: 15,
        height: 22,
        description:
          'An emergency lighting breaker panel. Flipping it restores dim cold-blue illumination, though the relay hum draws attention.',
        puzzleId: 'puzzle_dark_corridor',
        accent: 'amber',
      },
      {
        id: 'storage_lockers',
        label: 'Staff Storage Lockers',
        x: 72,
        y: 34,
        width: 18,
        height: 36,
        description:
          'Dented metal lockers. Inside locker #09 lies a Core Security Credential and a canister of Liquid Ink (+25 Ink Energy).',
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
        description: 'Blast door leading into the Imagination Core. Requires Corridor cleared & Core Credential.',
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
    defaultObjective: 'Contain the creature, trigger Emergency Escape, or sever ECHO’s Core.',
    hotspots: [
      {
        id: 'containment_clamps',
        label: 'Core Dehydration Chamber',
        x: 34,
        y: 26,
        width: 32,
        height: 36,
        description:
          'The central thermal dehydration array. Engage maximum heat purge (or use a scanned heat/salt source) to shrivel and seal THE SOAKER permanently (Ending A: Containment).',
        puzzleId: 'puzzle_final_containment',
        accent: 'blue',
      },
      {
        id: 'echo_core_terminal',
        label: 'ECHO Mainframe & Killswitch',
        x: 10,
        y: 38,
        width: 20,
        height: 28,
        description:
          'ECHO’s primary neural console. If you uncovered Dr. Vance’s frequency clues (09-4-7), you can sever the Imagination Core permanently (Ending D: The Truth).',
        clueId: 'clue_echo_core',
        accent: 'green',
      },
      {
        id: 'final_exit_airlock',
        label: 'Emergency Surface Exit',
        x: 72,
        y: 34,
        width: 20,
        height: 36,
        description:
          'The final surface hatch. You can force an immediate escape once the corridor credential is loaded—though your creature will remain loose in LAB-09 (Ending B: Escape).',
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

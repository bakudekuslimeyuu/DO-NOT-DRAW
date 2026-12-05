import type {
  MonsterProfile,
  MonsterAbilityId,
  SoakerMutationId,
  SoakerMutationSpec,
} from './types.js';

const clampStat = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/**
 * Deterministic MutationMapper for THE SOAKER.
 * Maps Gemini-validated visual features & anatomy into whitelisted Soaker mutations
 * and bounded stat modifiers on top of The Soaker's base stats:
 *   base detection: 50, aggression: 65, mobility: 45, intelligence: 40
 */
export function applySoakerMutations(profile: MonsterProfile): MonsterProfile {
  const featuresText = [
    ...profile.visibleFeatures,
    profile.description,
    profile.name,
  ]
    .join(' ')
    .toLowerCase();

  const eyeCount = profile.anatomy?.eyes?.length ?? profile.visualEffects.eyeCount ?? 2;
  const mutations: SoakerMutationSpec[] = [];
  const abilities = new Set<MonsterAbilityId>(profile.abilities);

  let detection = 50;
  let aggression = 65;
  let mobility = 45;
  let intelligence = 40;

  const pushMut = (id: SoakerMutationId, count: number, label: string, effectSummary: string) => {
    if (!mutations.some((m) => m.id === id)) {
      mutations.push({ id, count, label, effectSummary });
    }
  };

  // 1. EYES (EXTRA_EYES vs NO_EYES)
  if (eyeCount === 0 || /no eye|eyeless|blind|blank face/.test(featuresText)) {
    pushMut('NO_EYES', 1, 'SUNKEN EYELESS PORES', 'Base eyes seal shut; pores widen into acoustic ears (+hearing hunt).');
    abilities.add('ECHO_LOCATION');
    detection -= 12;
    intelligence += 12;
  } else if (eyeCount >= 3 || /many eye|multi.?eye|three eye|four eye|hundred eye/.test(featuresText)) {
    const extra = Math.min(8, Math.max(3, eyeCount));
    pushMut('EXTRA_EYES', extra, `${extra} ABSORBED EYES`, 'Bulging crimson eyes push out through the sponge pores (+detection).');
    abilities.add('OMNIDIRECTIONAL_VISION');
    detection += 22;
    intelligence += 8;
  }

  // 2. WINGS
  if (/wing|feather|bat|bird|fly|moth|angel/.test(featuresText)) {
    pushMut('WINGS', 2, 'TORN WET FOAM WINGS', 'Soggy ragged foam wings enable rapid traversal between sectors.');
    abilities.add('WINGED_TRAVERSAL');
    mobility += 24;
  }

  // 3. EXTRA ARMS / TENTACLES
  if (/extra arm|many arm|four arm|tentacle|long arm|claw|reach/.test(featuresText)) {
    pushMut('EXTRA_ARMS', 4, 'ABSORBED ROPE ARMS', 'Additional dragging foam arms reach through vents and narrow gaps.');
    abilities.add('VENT_REACH');
    aggression += 12;
  }

  // 4. MANY LEGS / SPIDER
  if (/spider|many leg|six leg|eight leg|centipede|crawl|insect/.test(featuresText)) {
    pushMut('MANY_LEGS', 6, 'TWIG SPIDER LEGS', 'Rapid wet skittering mobility; can stalk corridor walls.');
    abilities.add('RAPID_PURSUIT');
    mobility += 20;
  }

  // 5. BIG MOUTH / TEETH
  if (/mouth|teeth|fang|grin|jaw|bite|sharp/.test(featuresText)) {
    pushMut('BIG_MOUTH', 2, 'WIDENED NEEDLE MAW', 'Horizontal tear splits wider with extra needle-teeth rings (+damage).');
    abilities.add('SONIC_SHRIEK');
    aggression += 16;
  }

  // 6. HORNS / ANTLERS / SPIKES
  if (/horn|antler|spike|branch|thorn|crown/.test(featuresText)) {
    pushMut('HORNS', 2, 'CRUSTED FOAM HORNS', 'Hardened dry-crust spikes sprout from the scouring-pad scalp.');
    aggression += 8;
  }

  // 7. TAIL
  if (/tail|serpent|whip|lizard|rat/.test(featuresText)) {
    pushMut('TAIL', 1, 'DRAGGING FOAM TAIL', 'Leaves a heavier wet trail across LAB-09 floors.');
    mobility += 6;
  }

  // 8. SHELL / ARMOUR
  if (/shell|armor|armour|shield|carapace|turtle|knight/.test(featuresText)) {
    pushMut('SHELL', 1, 'DRIED CRUST SHELL', 'Hardened crusted outer foam resists water tools.');
    abilities.add('ARMORED_CARAPACE');
    mobility -= 6;
    aggression += 6;
  }

  // Always soak the player's ink strokes onto the sponge body!
  pushMut('PATTERN', 1, 'SOAKED INK STAIN', 'Your drawing’s ink has bled permanently into its wet foam body.');

  // Format name as "THE SOAKER — <EPITHET>"
  const rawClean = profile.name
    .replace(/^the\s+soaker\s*[-—:]?\s*/i, '')
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .toUpperCase();
  const epithet = rawClean.length >= 2 ? rawClean.slice(0, 28) : 'THE ABSORBER';

  return {
    ...profile,
    name: `THE SOAKER — ${epithet}`,
    epithet,
    classification: 'CLASS-OMEGA ABSORPTIVE FOAM ENTITY',
    detection: clampStat(detection),
    aggression: clampStat(aggression),
    mobility: clampStat(mobility),
    intelligence: clampStat(intelligence),
    abilities: Array.from(abilities).slice(0, 3),
    mutations,
    weaknesses: [
      'HEAT / DEHYDRATION: Steam vents, fire, or the Imagination Core Dehydration Chamber shrivels and contains it.',
      'SALT: Scanned salt draws out its water, slowing its pursuit.',
    ],
  };
}

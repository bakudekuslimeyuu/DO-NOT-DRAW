import * as THREE from 'three';
import type { MonsterProfile, RoomId } from '../../shared/types';

export type MonsterAIState =
  | 'dormant'
  | 'wandering'
  | 'investigating_noise'
  | 'stalking'
  | 'chasing'
  | 'distracted'
  | 'contained';

interface Waypoint {
  id: string;
  room: RoomId;
  pos: THREE.Vector3;
  neighbors: string[];
}

const WAYPOINTS: Waypoint[] = [
  { id: 'obs_alcove', room: 'containment_chamber', pos: new THREE.Vector3(7.4, 0, -0.5), neighbors: ['corr_south'] },
  { id: 'chamber_center', room: 'containment_chamber', pos: new THREE.Vector3(0, 0, -2.0), neighbors: ['corr_south'] },
  { id: 'corr_south', room: 'observation_corridor', pos: new THREE.Vector3(0, 0, -9.5), neighbors: ['corr_mid', 'chamber_center'] },
  { id: 'corr_mid', room: 'observation_corridor', pos: new THREE.Vector3(0, 0, -16.5), neighbors: ['corr_south', 'corr_north'] },
  { id: 'corr_north', room: 'observation_corridor', pos: new THREE.Vector3(0, 0, -23.0), neighbors: ['corr_mid', 'core_entry'] },
  { id: 'core_entry', room: 'imagination_core', pos: new THREE.Vector3(0, 0, -29.0), neighbors: ['corr_north', 'core_west', 'core_east'] },
  { id: 'core_west', room: 'imagination_core', pos: new THREE.Vector3(-4.0, 0, -34.0), neighbors: ['core_entry', 'core_east'] },
  { id: 'core_east', room: 'imagination_core', pos: new THREE.Vector3(4.0, 0, -34.0), neighbors: ['core_entry', 'core_west'] },
];

/**
 * Generates a wet, mouldy, porous kitchen-sponge PBR texture (with dark rotten holes & wet red flesh cavities)
 */
function createSpongeFoamTexture(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  // Mouldy off-white / pale beige foam base (reads as crisp pale grey in monochrome)
  ctx.fillStyle = '#a8a496';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#c0c0c0';
  bCtx.fillRect(0, 0, size, size);

  // Damp mould patches
  for (let i = 0; i < 45; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 18 + Math.random() * 48;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, 'rgba(38, 42, 36, 0.45)');
    grad.addColorStop(1, 'rgba(38, 42, 36, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine porous foam grain
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1.5 + Math.random() * 4.5;
    ctx.fillStyle = 'rgba(22, 22, 24, 0.52)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = '#383838';
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Deep rotten cavities (some leaking dark grey water, a few exposing wet dark red flesh)
  for (let i = 0; i < 24; i++) {
    const x = 30 + Math.random() * (size - 60);
    const y = 30 + Math.random() * (size - 60);
    const rx = 10 + Math.random() * 18;
    const ry = 8 + Math.random() * 15;
    const hasFlesh = i % 5 === 0;

    ctx.fillStyle = '#141315';
    ctx.beginPath();
    ctx.ellipse(x, y, rx + 3, ry + 3, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hasFlesh ? '#6e1010' : '#08080a';
    ctx.beginPath();
    ctx.ellipse(x, y, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = '#050505';
    bCtx.beginPath();
    bCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  return { map, bumpMap };
}

export interface Monster3DController {
  group: THREE.Group;
  aiState: MonsterAIState;
  currentRoom: RoomId;
  setJawOpen: (amount: number) => void;
  setScriptedPose: (active: boolean, pos?: THREE.Vector3, lookTarget?: THREE.Vector3, jawOpen?: number) => void;
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerNoiseRadius: number,
    isDistracted: boolean,
    airlockUnlocked: boolean,
    coreUnlocked: boolean
  ) => { distanceToPlayer: number; hasLineOfSight: boolean; caughtPlayer: boolean };
  dispose: () => void;
}

export function createMonster3D(
  spriteUrl: string,
  profile: MonsterProfile | null,
  particleCount: number,
  defaultMonster = false
): Monster3DController {
  const group = new THREE.Group();
  const rigRoot = new THREE.Group();
  group.add(rigRoot);

  const disposables: Array<{ dispose: () => void }> = [];
  const mutations = defaultMonster ? [] : profile?.mutations ?? [];
  const hasMut = (id: string) => mutations.some((m) => m.id === id);
  const mutCount = (id: string) => mutations.find((m) => m.id === id)?.count ?? 0;

  // Wet porous sponge PBR material
  const spongeTex = createSpongeFoamTexture();
  disposables.push(spongeTex.map, spongeTex.bumpMap);

  const foamMat = new THREE.MeshStandardMaterial({
    color: defaultMonster ? 0xe7ce35 : 0xffffff,
    map: spongeTex.map,
    bumpMap: spongeTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.34, // wet high-gloss layer
    metalness: 0.08,
  });
  const scourPadMat = new THREE.MeshStandardMaterial({
    color: 0x262e26,
    roughness: 0.92,
    metalness: 0.05,
  });
  const crustShellMat = new THREE.MeshStandardMaterial({
    color: 0x4b4a45,
    roughness: 0.95,
    metalness: 0.12,
  });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.35 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.4 });
  const redEyeMat = new THREE.MeshBasicMaterial({ color: 0xff1414 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.2 });
  const tongueMat = new THREE.MeshStandardMaterial({ color: defaultMonster ? 0x929845 : 0x6f7570, roughness: 0.22 });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.3 });

  [foamMat, scourPadMat, crustShellMat, boneMat, bootMat, redEyeMat, scleraMat, tongueMat, toothMat].forEach((m) =>
    disposables.push(m)
  );

  // =========================================================================
  // 1. TWO-LAYER KITCHEN SPONGE BODY (~1.65 m tall total, hunched forward)
  // =========================================================================
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.56, 0);
  bodyPivot.rotation.x = 0.08; // soaked, sagging, bent forward
  rigRoot.add(bodyPivot);

  // Upper Sponge Half (splits upward when mouth opens!)
  const upperTorso = new THREE.Group();
  upperTorso.position.set(0, 0.52, 0);
  const upperBlock = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.62, 0.44), foamMat);
  upperBlock.position.y = 0.31;
  upperBlock.castShadow = true;
  upperTorso.add(upperBlock);

  // Dark green/black scouring-pad scalp layer on top
  const scourScalp = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 0.48), scourPadMat);
  scourScalp.position.y = 0.66;
  upperTorso.add(scourScalp);
  scourScalp.visible = !defaultMonster;
  bodyPivot.add(upperTorso);

  // Lower Sponge Jaw Half (splits downward when horizontal tear opens!)
  const lowerJaw = new THREE.Group();
  lowerJaw.position.set(0, 0.52, 0);
  const lowerBlock = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.44, 0.42), foamMat);
  lowerBlock.position.y = -0.22;
  lowerBlock.castShadow = true;
  lowerJaw.add(lowerBlock);
  bodyPivot.add(lowerJaw);

  // PLAYER'S ORIGINAL DRAWING PROJECTED AS WATER-BLURRED INK STAIN ON THE FRONT OF THE SPONGE
  if (spriteUrl && !defaultMonster) {
    const loader = new THREE.TextureLoader();
    const inkTex = loader.load(spriteUrl);
    inkTex.colorSpace = THREE.SRGBColorSpace;
    disposables.push(inkTex);

    const stainMat = new THREE.MeshBasicMaterial({
      map: inkTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    disposables.push(stainMat);
    const stainDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), stainMat);
    stainDecal.position.set(0, 0.18, 0.235);
    upperTorso.add(stainDecal);
  }

  // =========================================================================
  // 2. BASE BULGING EYES (OR SUNKEN EYELESS PORES IF NO_EYES MUTATION)
  // =========================================================================
  const addBulgingEye = (x: number, y: number, z: number, radius: number) => {
    const eyeGroup = new THREE.Group();
    const globe = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 14), scleraMat);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.52, 12, 12), redEyeMat);
    pupil.position.z = radius * 0.68;
    if (defaultMonster) {
      globe.scale.set(1.12, 1.48, 0.8);
      pupil.visible = false;
    }
    eyeGroup.add(globe, pupil);
    eyeGroup.position.set(x, y, z);
    upperTorso.add(eyeGroup);
  };

  if (hasMut('NO_EYES')) {
    // Sunken closed eye sockets + widened dark acoustic ear-pores on the sides
    [-0.22, 0.22].forEach((ex) => {
      const socket = new THREE.Mesh(
        new THREE.CircleGeometry(0.11, 14),
        new THREE.MeshBasicMaterial({ color: 0x060608 })
      );
      socket.position.set(ex, 0.36, 0.225);
      upperTorso.add(socket);
    });
    [-0.5, 0.5].forEach((sx) => {
      const earPore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.08, 0.12, 12),
        new THREE.MeshBasicMaterial({ color: 0x050506 })
      );
      earPore.rotation.z = Math.PI / 2;
      earPore.position.set(sx, 0.35, 0);
      upperTorso.add(earPore);
    });
  } else {
    // Base two mismatched bulging eyeballs
    addBulgingEye(-0.22, 0.38, 0.22, 0.135);
    addBulgingEye(0.22, 0.35, 0.22, 0.115);
  }

  // EXTRA_EYES mutation: push 1..8 extra red eyes out of the sponge pores
  if (hasMut('EXTRA_EYES')) {
    const count = Math.min(8, Math.max(3, mutCount('EXTRA_EYES')));
    const mapped = profile?.anatomy?.eyes ?? [];
    for (let i = 0; i < count; i++) {
      const e = mapped[i];
      const ex = e ? (e.x - 0.5) * 0.8 : (Math.random() - 0.5) * 0.78;
      const ey = e ? (0.75 - e.y) * 0.65 + 0.15 : 0.12 + Math.random() * 0.45;
      addBulgingEye(ex, Math.max(0.08, Math.min(0.56, ey)), 0.23, 0.065 + Math.random() * 0.03);
    }
  }

  // Crimson point light from the Soaker's eyes
  const eyeLight = new THREE.PointLight(0xdc2626, 6.0, 7.0, 1.6);
  eyeLight.position.set(0, 0.4, 0.55);
  upperTorso.add(eyeLight);

  // =========================================================================
  // 3. HORIZONTAL TEAR MOUTH, NEEDLE TEETH RINGS & GREY DRIPPING TONGUE
  // =========================================================================
  const mouthCavity = new THREE.Group();
  mouthCavity.position.set(0, 0.5, 0.02);
  mouthCavity.scale.set(0.01, 0.01, 0.01);

  const throatMat = new THREE.MeshStandardMaterial({
    color: defaultMonster ? 0x4e1119 : 0x050506,
    roughness: 0.15,
    side: THREE.BackSide,
  });
  disposables.push(throatMat);

  const throatTunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.35, 1.8, 18, 1, true), throatMat);
  throatTunnel.rotation.x = Math.PI / 2;
  throatTunnel.position.z = -0.85;
  mouthCavity.add(throatTunnel);

  const toothGeo = new THREE.ConeGeometry(0.036, 0.26, 5);
  disposables.push(toothGeo);
  const ringCount = hasMut('BIG_MOUTH') ? 3 : 2;
  for (let r = 0; r < ringCount; r++) {
    const rad = 0.56 - r * 0.12;
    const zPos = -0.08 - r * 0.42;
    const teethInRing = 14 - r * 2;
    for (let i = 0; i < teethInRing; i++) {
      const ang = (i / teethInRing) * Math.PI * 2;
      const t = new THREE.Mesh(toothGeo, toothMat);
      t.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.72, zPos);
      t.rotation.z = ang + Math.PI / 2;
      mouthCavity.add(t);
    }
  }

  // Dripping grey foam tongue lolling out of the tear
  const tongueCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.08, -0.2),
    new THREE.Vector3(0.04, -0.16, 0.22),
    new THREE.Vector3(-0.02, -0.36, 0.36),
  ]);
  const tongueMesh = new THREE.Mesh(new THREE.TubeGeometry(tongueCurve, 10, 0.065, 8, false), tongueMat);
  mouthCavity.add(tongueMesh);
  bodyPivot.add(mouthCavity);

  // =========================================================================
  // 4. ABSURDLY LONG SWOOPING ROPE ARMS (LOOP DOWN & RISE UP INTO RAISED CLAWED HANDS!)
  // =========================================================================
  const armPivots: THREE.Group[] = [];
  const createRopeArm = (side: -1 | 1, yOffset = 0.14, zOffset = 0) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.48, yOffset, zOffset);

    // Iconic U-shaped noodle arms that drop low past the waist and sweep UP high above the shoulders
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.28, -0.38, 0.08),
      new THREE.Vector3(side * 0.58, -0.44, 0.14),
      new THREE.Vector3(side * 0.78, 0.12, 0.16),
      new THREE.Vector3(side * 0.88, 0.86, 0.18),
    ]);
    const armTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, defaultMonster ? 0.064 : 0.048, 8, false), foamMat);
    armGroup.add(armTube);

    // Large splayed 5-finger hooked horror hand with pierced hole in the palm
    const hand = new THREE.Group();
    hand.position.set(side * 0.88, 0.86, 0.18);
    if (defaultMonster) hand.scale.setScalar(1.35);
    const palmRing = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 8, 16), foamMat);
    hand.add(palmRing);
    for (let f = -2; f <= 2; f++) {
      const finger = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.28, 6), foamMat);
      finger.position.set(f * 0.068, 0.2, 0.02);
      finger.rotation.z = -f * 0.26;
      finger.rotation.x = 0.22;
      hand.add(finger);
    }
    armGroup.add(hand);
    bodyPivot.add(armGroup);
    armPivots.push(armGroup);
  };

  createRopeArm(-1, 0.22, 0);
  createRopeArm(1, 0.22, 0);

  // EXTRA_ARMS mutation: add 2 more rope-like foam arms!
  if (hasMut('EXTRA_ARMS')) {
    createRopeArm(-1, 0.56, -0.08);
    createRopeArm(1, 0.56, -0.08);
  }

  // =========================================================================
  // 5. TWIG-THIN LEGS (ONE WITH BOOT, ONE TORN SHOWING EXPOSED WHITE BONE!)
  // =========================================================================
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.22, 0.56, 0);
  const leftShin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.44, 8), foamMat);
  leftShin.position.y = -0.22;
  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.24), bootMat);
  leftBoot.position.set(0, -0.48, 0.04);
  leftLeg.add(leftShin, leftBoot);
  rigRoot.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.22, 0.56, 0);
  const rightThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.24, 8), foamMat);
  rightThigh.position.y = -0.12;
  const exposedBone = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.28, 8), boneMat);
  exposedBone.position.y = -0.36;
  const boneJoint = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), boneMat);
  boneJoint.position.y = -0.5;
  rightLeg.add(rightThigh, exposedBone, boneJoint);
  rigRoot.add(rightLeg);

  // =========================================================================
  // 6. OPTIONAL WHITELISTED 3D MUTATIONS (WINGS, MANY_LEGS, HORNS, TAIL, SHELL)
  // =========================================================================
  const wingPivots: THREE.Mesh[] = [];
  if (hasMut('WINGS')) {
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.78), foamMat);
      wing.material.side = THREE.DoubleSide;
      wing.position.set(side * 0.92, 0.42, -0.24);
      wing.rotation.y = side * 0.35;
      upperTorso.add(wing);
      wingPivots.push(wing);
    });
  }

  if (hasMut('MANY_LEGS')) {
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const zOff = (i < 2 ? -0.15 : 0.15);
      const spLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.015, 0.75, 6), foamMat);
      spLeg.position.set(side * (0.48 + (i % 2) * 0.1), 0.32, zOff);
      spLeg.rotation.z = side * 0.58;
      rigRoot.add(spLeg);
    }
  }

  if (hasMut('HORNS')) {
    [-0.32, 0.32].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.52, 6), crustShellMat);
      horn.position.set(hx, 0.94, 0);
      horn.rotation.z = hx < 0 ? 0.32 : -0.32;
      upperTorso.add(horn);
    });
  }

  if (hasMut('TAIL')) {
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.1, -0.22),
      new THREE.Vector3(0, -0.15, -0.75),
      new THREE.Vector3(0.18, -0.45, -1.35),
    ]);
    const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 10, 0.055, 7, false), foamMat);
    bodyPivot.add(tailMesh);
  }

  if (hasMut('SHELL')) {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), crustShellMat);
    shell.rotation.x = -Math.PI / 2;
    shell.position.set(0, 0.25, -0.22);
    upperTorso.add(shell);
  }

  // Contact shadow + dripping water particles
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.85, 22),
    new THREE.MeshBasicMaterial({ color: 0x020203, transparent: true, opacity: 0.74, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.018;
  group.add(shadowDisc);

  const pCount = Math.max(24, particleCount);
  const dripPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    dripPos[i * 3] = (Math.random() - 0.5) * 1.4;
    dripPos[i * 3 + 1] = Math.random() * 1.8;
    dripPos[i * 3 + 2] = (Math.random() - 0.5) * 0.7;
  }
  const dripGeo = new THREE.BufferGeometry();
  dripGeo.setAttribute('position', new THREE.BufferAttribute(dripPos, 3));
  const dripMat = new THREE.PointsMaterial({
    color: 0x9ca3af,
    size: 0.055,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const drips = new THREE.Points(dripGeo, dripMat);
  group.add(drips);
  disposables.push(dripGeo, dripMat);

  // Wet trail puddles pool (added to parent scene lazily when walking)
  const puddleGeo = new THREE.CircleGeometry(0.55, 16);
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.08, // glossy wet floor reflection!
    metalness: 0.4,
    transparent: true,
    opacity: 0.72,
  });
  disposables.push(puddleGeo, puddleMat);
  const puddles: THREE.Mesh[] = [];
  let puddleTimer = 0;

  // Start behind observation glass
  group.position.set(7.35, 0, -0.5);

  let aiState: MonsterAIState = 'dormant';
  let currentWpId = 'obs_alcove';
  let targetPos = group.position.clone();
  let stateTimer = 0;
  let scriptedActive = false;
  let savedPos = group.position.clone();

  const mobilityStat = profile?.mobility ?? 45;
  const detectionStat = profile?.detection ?? 50;
  const baseSpeed = (1.05 + (mobilityStat / 100) * 1.45) * (hasMut('WINGS') ? 1.25 : 1.0);
  const sightRange = hasMut('NO_EYES') ? 2.5 : (6.5 + (detectionStat / 100) * 6.5);
  const hearingBoost = hasMut('NO_EYES') ? 1.75 : 1.15;

  // Start slightly agape so the needle teeth & tongue are immediately recognizable even in idle!
  const applyJawOpen = (rawAmt: number) => {
    const a = Math.max(0.18, Math.min(1, rawAmt));
    upperTorso.position.y = 0.52 + a * 0.34;
    upperTorso.rotation.x = -a * 0.25;
    lowerJaw.position.y = 0.52 - a * 0.36;
    lowerJaw.rotation.x = a * 0.35;

    const wScale = hasMut('BIG_MOUTH') ? 1.55 : 1.28;
    mouthCavity.scale.set(0.45 + a * wScale, 0.3 + a * 1.15, 0.65 + a * 0.65);
  };
  applyJawOpen(0.22);

  const getRoomForZ = (z: number): RoomId => {
    if (z > -6) return 'containment_chamber';
    if (z > -26) return 'observation_corridor';
    return 'imagination_core';
  };

  const pickNextWaypoint = (airlockUnlocked: boolean, coreUnlocked: boolean) => {
    const wp = WAYPOINTS.find((w) => w.id === currentWpId) || WAYPOINTS[2];
    const valid = wp.neighbors.filter((nid) => {
      if (nid === 'chamber_center' && !airlockUnlocked) return false;
      if (nid === 'core_entry' && !coreUnlocked) return false;
      return true;
    });
    if (valid.length === 0) return;
    const nextId = valid[Math.floor(Math.random() * valid.length)];
    const nextWp = WAYPOINTS.find((w) => w.id === nextId);
    if (nextWp) {
      currentWpId = nextId;
      targetPos.copy(nextWp.pos);
    }
  };

  return {
    group,
    get aiState() {
      return aiState;
    },
    get currentRoom() {
      return getRoomForZ(group.position.z);
    },
    setJawOpen: applyJawOpen,
    setScriptedPose(active, pos, lookTarget, jawOpen = 0) {
      if (active && !scriptedActive) {
        savedPos.copy(group.position);
      } else if (!active && scriptedActive) {
        group.position.copy(savedPos);
        applyJawOpen(0);
      }
      scriptedActive = active;
      if (active) {
        if (pos) group.position.copy(pos);
        if (lookTarget) group.lookAt(lookTarget.x, group.position.y, lookTarget.z);
        applyJawOpen(jawOpen);
        eyeLight.intensity = 14 + jawOpen * 16;
      } else {
        eyeLight.intensity = 6.0;
      }
    },
    update(dt, elapsed, playerPos, playerNoiseRadius, isDistracted, airlockUnlocked, coreUnlocked) {
      // Animate falling water drips from the soaked foam
      const posAttr = dripGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pCount; i++) {
        let y = posAttr.getY(i) - dt * (1.2 + (i % 5) * 0.18);
        if (y < 0.04) y = 1.65;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;

      // Animate wet wing flapping & dragging arms
      wingPivots.forEach((w, idx) => {
        w.rotation.y = (idx === 0 ? -1 : 1) * (0.35 + Math.sin(elapsed * 5.2) * 0.25);
      });
      armPivots.forEach((a, idx) => {
        a.rotation.x = Math.sin(elapsed * 2.2 + idx * 1.4) * 0.16;
      });

      if (scriptedActive) {
        return { distanceToPlayer: group.position.distanceTo(playerPos), hasLineOfSight: true, caughtPlayer: false };
      }

      // Compress / swell wet sponge breathing
      const swell = 1.0 + Math.sin(elapsed * 2.0) * 0.045;
      rigRoot.scale.set(1 / Math.sqrt(swell), swell, 1 / Math.sqrt(swell));
      group.lookAt(playerPos.x, 0, playerPos.z);

      if (aiState === 'dormant') {
        if (airlockUnlocked) {
          aiState = 'wandering';
          currentWpId = 'corr_mid';
          group.position.set(0, 0, -16.5);
          targetPos.set(0, 0, -16.5);
        }
        return {
          distanceToPlayer: group.position.distanceTo(playerPos),
          hasLineOfSight: false,
          caughtPlayer: false,
        };
      }

      const dist = Math.hypot(group.position.x - playerPos.x, group.position.z - playerPos.z);
      const effectiveNoise = playerNoiseRadius * hearingBoost;
      const inSameArea = getRoomForZ(group.position.z) === getRoomForZ(playerPos.z);
      const hasLOS = inSameArea && dist < sightRange;

      if (isDistracted) {
        aiState = 'distracted';
        targetPos.set(0, 0, -22.5);
      } else if (hasLOS && dist < 8.5) {
        aiState = 'chasing';
        targetPos.set(playerPos.x, 0, playerPos.z);
      } else if (dist < effectiveNoise) {
        aiState = 'investigating_noise';
        targetPos.set(playerPos.x, 0, playerPos.z);
      } else {
        stateTimer -= dt;
        if (aiState !== 'wandering' || group.position.distanceTo(targetPos) < 0.7 || stateTimer <= 0) {
          aiState = 'wandering';
          stateTimer = 6.5;
          pickNextWaypoint(airlockUnlocked, coreUnlocked);
        }
      }

      const moveSpeed =
        aiState === 'chasing'
          ? baseSpeed * 1.15
          : aiState === 'investigating_noise'
          ? baseSpeed * 0.92
          : baseSpeed * 0.62;

      const dir = targetPos.clone().sub(group.position);
      dir.y = 0;
      if (dir.length() > 0.25) {
        dir.normalize();
        group.position.addScaledVector(dir, moveSpeed * dt);

        // Leave glossy wet puddles trail behind The Soaker
        puddleTimer -= dt;
        if (puddleTimer <= 0 && group.parent) {
          puddleTimer = hasMut('TAIL') ? 1.4 : 2.6;
          const p = new THREE.Mesh(puddleGeo, puddleMat);
          p.rotation.x = -Math.PI / 2;
          p.position.set(group.position.x, 0.016, group.position.z);
          p.scale.setScalar(0.75 + Math.random() * 0.65);
          group.parent.add(p);
          puddles.push(p);
          if (puddles.length > 14) {
            const old = puddles.shift();
            if (old && old.parent) old.parent.remove(old);
          }
        }
      }

      const caughtPlayer = aiState === 'chasing' && dist < 1.4;
      return { distanceToPlayer: dist, hasLineOfSight: hasLOS, caughtPlayer };
    },
    dispose() {
      puddles.forEach((p) => p.parent?.remove(p));
      disposables.forEach((d) => d.dispose());
    },
  };
}

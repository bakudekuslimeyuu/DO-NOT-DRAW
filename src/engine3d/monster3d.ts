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

const INK_CREATURE_VERTEX = `
  uniform float uTime;
  uniform float uCrawling;
  uniform float uJawTear;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 p = position;
    // Crawling ink edges
    p.x += sin(uTime * 11.0 + position.y * 9.0) * 0.012 * uCrawling;
    p.y += cos(uTime * 9.5 + position.x * 8.0) * 0.008 * uCrawling;
    // Outward mouth corner tear when jaw splits open
    p.x *= (1.0 + uJawTear * 0.42);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const INK_CREATURE_FRAGMENT = `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uGlitch;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    float slice = step(0.955, fract(sin(floor(uv.y * 28.0) * 91.7 + floor(uTime * 12.0) * 13.1) * 43758.5453));
    uv.x += slice * sin(uTime * 45.0) * 0.035 * uGlitch;

    vec4 tex = texture2D(uMap, uv);
    if (tex.a < 0.15) discard;

    // Preserve solid near-black ink & crisp light-grey rim halo so it reads in both dark & lit areas
    gl_FragColor = vec4(tex.rgb, tex.a * uOpacity);
  }
`;

function createClippedPlane(width: number, height: number, vMin: number, vMax: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 8, 4);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const v = uv.getY(i);
    uv.setY(i, vMin + v * (vMax - vMin));
  }
  uv.needsUpdate = true;
  return geo;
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
  particleCount: number
): Monster3DController {
  const group = new THREE.Group();
  const rigRoot = new THREE.Group();
  group.add(rigRoot);

  const creatureHeight = (profile?.visualEffects.scaleBias ?? 1.0) * 2.35;
  const creatureWidth = creatureHeight;

  // Determine normalized mouth split line (0 = bottom, 1 = top in UV space)
  // Gemini y is 0=top..1=bottom, so UV v = 1 - y
  const anatomy = profile?.anatomy;
  let mouthYImg = 0.58;
  if (anatomy?.mouth) {
    mouthYImg = anatomy.mouth.y;
  } else if (anatomy?.headBox) {
    // Lower third of head if no mouth exists
    mouthYImg = Math.min(0.85, anatomy.headBox.y + anatomy.headBox.h * 0.28);
  }
  const splitV = Math.max(0.22, Math.min(0.76, 1.0 - mouthYImg));
  const splitWorldY = splitV * creatureHeight;

  const loader = new THREE.TextureLoader();
  const texture = loader.load(spriteUrl);
  texture.colorSpace = THREE.SRGBColorSpace;

  const upperMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uCrawling: { value: 1.0 },
      uJawTear: { value: 0.0 },
      uGlitch: { value: profile?.visualEffects.glitchIntensity ?? 0.45 },
      uOpacity: { value: 0.98 },
    },
    vertexShader: INK_CREATURE_VERTEX,
    fragmentShader: INK_CREATURE_FRAGMENT,
    transparent: true,
    side: THREE.DoubleSide,
  });

  const lowerMat = upperMat.clone();
  lowerMat.uniforms = {
    uMap: { value: texture },
    uTime: { value: 0 },
    uCrawling: { value: 1.0 },
    uJawTear: { value: 0.0 },
    uGlitch: { value: profile?.visualEffects.glitchIntensity ?? 0.45 },
    uOpacity: { value: 0.98 },
  };

  // UPPER HALF (Head + Upper Body above mouth line)
  const upperH = creatureHeight * (1 - splitV);
  const upperGroup = new THREE.Group();
  upperGroup.position.set(0, splitWorldY, 0);
  const upperMesh = new THREE.Mesh(createClippedPlane(creatureWidth, upperH, splitV, 1.0), upperMat);
  upperMesh.position.y = upperH / 2;
  upperGroup.add(upperMesh);
  rigRoot.add(upperGroup);

  // LOWER HALF (Jaw + Lower Body below mouth line)
  const lowerH = creatureHeight * splitV;
  const lowerGroup = new THREE.Group();
  lowerGroup.position.set(0, splitWorldY, 0);
  const lowerMesh = new THREE.Mesh(createClippedPlane(creatureWidth, lowerH, 0.0, splitV), lowerMat);
  lowerMesh.position.y = -lowerH / 2;
  lowerGroup.add(lowerMesh);
  rigRoot.add(lowerGroup);

  // EMISSIVE RED EYES AT GEMINI ANATOMY COORDINATES (the ONLY red in view!)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff1111 });
  const eyesData =
    anatomy?.eyes && anatomy.eyes.length > 0
      ? anatomy.eyes
      : [
          { x: 0.44, y: 0.44, r: 0.025 },
          { x: 0.56, y: 0.44, r: 0.025 },
        ];
  const eyeMeshes: THREE.Mesh[] = [];
  eyesData.forEach((eye) => {
    const ex = (eye.x - 0.5) * creatureWidth;
    const ey = (1.0 - eye.y) * creatureHeight - splitWorldY;
    const er = Math.max(0.032, eye.r * creatureWidth * 0.75);
    const eMesh = new THREE.Mesh(new THREE.SphereGeometry(er, 12, 12), eyeMat);
    eMesh.position.set(ex, ey, 0.03);
    upperGroup.add(eMesh);
    eyeMeshes.push(eMesh);
  });

  // Red eye point light (subtle crimson glow around eyes)
  const eyeLight = new THREE.PointLight(0xdc2626, 5.5, 6.5, 1.6);
  eyeLight.position.set(0, upperH * 0.45, 0.45);
  upperGroup.add(eyeLight);

  // PROCEDURAL 3D THROAT CAVITY + 3 CONCENTRIC RINGS OF SHARP TEETH
  const mouthCavity = new THREE.Group();
  mouthCavity.position.set(0, splitWorldY, -0.06);
  mouthCavity.scale.set(0.001, 0.001, 0.001);

  const throatMat = new THREE.MeshStandardMaterial({
    color: 0x050506,
    roughness: 0.18, // wet inner sheen
    metalness: 0.35,
    side: THREE.BackSide,
  });
  const throatTunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.45, 2.2, 20, 1, true), throatMat);
  throatTunnel.rotation.x = Math.PI / 2;
  throatTunnel.position.z = -1.05;
  mouthCavity.add(throatTunnel);

  const throatBackCap = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 16),
    new THREE.MeshBasicMaterial({ color: 0x010101 })
  );
  throatBackCap.position.z = -2.14;
  mouthCavity.add(throatBackCap);

  // 3 Rings of sharp white/ink conical teeth pointing inward
  const toothGeo = new THREE.ConeGeometry(0.075, 0.36, 6);
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.35, metalness: 0.1 });
  const ringConfigs = [
    { radius: 0.88, z: -0.18, count: 16, scale: 1.0 },
    { radius: 0.72, z: -0.68, count: 14, scale: 0.92 },
    { radius: 0.56, z: -1.2, count: 12, scale: 0.85 },
  ];
  ringConfigs.forEach((rc) => {
    for (let i = 0; i < rc.count; i++) {
      const angle = (i / rc.count) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeo, toothMat);
      tooth.position.set(Math.cos(angle) * rc.radius, Math.sin(angle) * rc.radius, rc.z);
      // Point tooth inward toward center of throat
      tooth.rotation.z = angle + Math.PI / 2;
      tooth.rotation.x = 0.25;
      tooth.scale.setScalar(rc.scale);
      mouthCavity.add(tooth);
    }
  });
  rigRoot.add(mouthCavity);

  // FLOOR CONTACT SHADOW DISC
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 24),
    new THREE.MeshBasicMaterial({ color: 0x020203, transparent: true, opacity: 0.72, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  group.add(shadowDisc);

  // DARK INK-SMOKE EDGE PARTICLES
  const pCount = Math.max(18, particleCount);
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 1.9;
    pPos[i * 3 + 1] = 0.25 + Math.random() * (creatureHeight - 0.2);
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0x0a0a0c,
    size: 0.26,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  const smokeCloud = new THREE.Points(pGeo, pMat);
  group.add(smokeCloud);

  // Start grounded in the Observation Alcove behind the glass
  group.position.set(7.35, 0, -0.5);

  let aiState: MonsterAIState = 'dormant';
  let currentWpId = 'obs_alcove';
  let targetPos = group.position.clone();
  let stateTimer = 0;
  let scriptedActive = false;
  let savedPos = group.position.clone();

  const mobilityStat = profile?.mobility ?? 65;
  const detectionStat = profile?.detection ?? 70;
  const abilities = profile?.abilities ?? [];
  const hasWinged = abilities.includes('WINGED_TRAVERSAL') || abilities.includes('RAPID_PURSUIT');
  const hasEchoLoc = abilities.includes('ECHO_LOCATION');
  const hasOmniVision = abilities.includes('OMNIDIRECTIONAL_VISION');

  const baseSpeed = (1.1 + (mobilityStat / 100) * 1.35) * (hasWinged ? 1.25 : 1.0);
  const sightRange = (7.0 + (detectionStat / 100) * 6.0) * (hasOmniVision ? 1.25 : 1.0);
  const hearingBoost = hasEchoLoc ? 1.6 : 1.15; // Sound-based hunting is primary threat

  const applyJawOpen = (rawAmt: number) => {
    const a = Math.max(0, Math.min(1, rawAmt));
    upperGroup.position.y = splitWorldY + a * 0.52;
    upperGroup.rotation.x = -a * 0.24;
    upperGroup.rotation.z = a * 0.08;
    lowerGroup.position.y = splitWorldY - a * 0.58;
    lowerGroup.rotation.x = a * 0.32;

    upperMat.uniforms.uJawTear.value = a;
    lowerMat.uniforms.uJawTear.value = a;

    if (a < 0.02) {
      mouthCavity.scale.set(0.001, 0.001, 0.001);
    } else {
      // At 1.0 the gaping mouth exceeds the original head width!
      const sx = 0.35 + a * 1.18;
      const sy = 0.22 + a * 1.12;
      mouthCavity.scale.set(sx, sy, 0.65 + a * 0.65);
    }
  };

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
        eyeLight.intensity = 12 + jawOpen * 14;
      } else {
        eyeLight.intensity = 5.5;
      }
    },
    update(dt, elapsed, playerPos, playerNoiseRadius, isDistracted, airlockUnlocked, coreUnlocked) {
      upperMat.uniforms.uTime.value = elapsed;
      lowerMat.uniforms.uTime.value = elapsed;
      smokeCloud.rotation.y += dt * 0.42;

      if (scriptedActive) {
        return { distanceToPlayer: group.position.distanceTo(playerPos), hasLineOfSight: true, caughtPlayer: false };
      }

      // Idle breathing & slight eerie head tilt
      const breathe = 1.0 + Math.sin(elapsed * 2.1) * 0.03;
      rigRoot.scale.set(1, breathe, 1);
      upperGroup.rotation.z = Math.sin(elapsed * 0.85) * 0.055;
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

      const dist = group.position.distanceTo(playerPos);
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
      }

      const caughtPlayer = aiState === 'chasing' && dist < 1.4;
      return { distanceToPlayer: dist, hasLineOfSight: hasLOS, caughtPlayer };
    },
    dispose() {
      texture.dispose();
      upperMat.dispose();
      lowerMat.dispose();
      upperMesh.geometry.dispose();
      lowerMesh.geometry.dispose();
      eyeMat.dispose();
      throatMat.dispose();
      toothGeo.dispose();
      toothMat.dispose();
      pGeo.dispose();
      pMat.dispose();
    },
  };
}

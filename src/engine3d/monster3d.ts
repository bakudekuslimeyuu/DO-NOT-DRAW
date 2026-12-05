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
  { id: 'obs_alcove', room: 'containment_chamber', pos: new THREE.Vector3(7.6, 1.7, -0.5), neighbors: ['corr_south'] },
  { id: 'chamber_center', room: 'containment_chamber', pos: new THREE.Vector3(0, 1.65, -2.0), neighbors: ['corr_south'] },
  { id: 'corr_south', room: 'observation_corridor', pos: new THREE.Vector3(0, 1.65, -9.5), neighbors: ['corr_mid', 'chamber_center'] },
  { id: 'corr_mid', room: 'observation_corridor', pos: new THREE.Vector3(0, 1.65, -16.5), neighbors: ['corr_south', 'corr_north'] },
  { id: 'corr_north', room: 'observation_corridor', pos: new THREE.Vector3(0, 1.65, -23.0), neighbors: ['corr_mid', 'core_entry'] },
  { id: 'core_entry', room: 'imagination_core', pos: new THREE.Vector3(0, 1.75, -29.0), neighbors: ['corr_north', 'core_west', 'core_east'] },
  { id: 'core_west', room: 'imagination_core', pos: new THREE.Vector3(-4.0, 1.75, -34.0), neighbors: ['core_entry', 'core_east'] },
  { id: 'core_east', room: 'imagination_core', pos: new THREE.Vector3(4.0, 1.75, -34.0), neighbors: ['core_entry', 'core_west'] },
];

const MONSTER_VERTEX = `
  uniform float uTime;
  uniform float uBreathingSpeed;
  uniform float uGlitch;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 p = position;
    // Breathing scale pulse
    float breathe = 1.0 + 0.045 * sin(uTime * uBreathingSpeed * 2.4);
    p.xy *= breathe;
    // Subtle organic edge jitter
    p.x += sin(uTime * 18.0 + position.y * 8.0) * 0.014 * uGlitch;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const MONSTER_FRAGMENT = `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uGlitch;
  uniform vec3 uGlowColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    // Occasional horizontal glitch slice
    float slice = step(0.94, fract(sin(floor(uv.y * 24.0) * 91.7 + floor(uTime * 10.0) * 13.1) * 43758.5453));
    uv.x += slice * (sin(uTime * 40.0) * 0.045 * uGlitch);

    vec4 tex = texture2D(uMap, uv);
    if (tex.a < 0.08) discard;

    // Darken ink lines while giving eerie rim glow
    vec3 darkened = tex.rgb * 0.55;
    float pulse = 0.55 + 0.45 * sin(uTime * 4.2);
    // Highlight near upper-center (eye region) with subtle glow
    float eyeZone = smoothstep(0.32, 0.0, distance(uv, vec2(0.5, 0.62)));
    vec3 finalCol = darkened + uGlowColor * (0.28 + eyeZone * 0.42 * pulse);

    // Subtle flicker transparency
    float flick = 0.9 + 0.1 * sin(uTime * 23.0);
    gl_FragColor = vec4(finalCol, tex.a * uOpacity * flick);
  }
`;

export interface Monster3DController {
  group: THREE.Group;
  aiState: MonsterAIState;
  currentRoom: RoomId;
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerNoiseRadius: number,
    isDistracted: boolean,
    airlockUnlocked: boolean,
    coreUnlocked: boolean,
    colliders: THREE.Box3[]
  ) => { distanceToPlayer: number; hasLineOfSight: boolean; caughtPlayer: boolean };
  setJumpscareMode: (active: boolean, cameraPos?: THREE.Vector3, cameraDir?: THREE.Vector3) => void;
  dispose: () => void;
}

export function createMonster3D(
  spriteUrl: string,
  profile: MonsterProfile | null,
  particleCount: number
): Monster3DController {
  const group = new THREE.Group();
  const glowHex = profile?.visualEffects.glowColor || '#dc2626';
  const glowColor = new THREE.Color(glowHex);

  const loader = new THREE.TextureLoader();
  const texture = loader.load(spriteUrl);
  texture.colorSpace = THREE.SRGBColorSpace;

  const shaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uBreathingSpeed: { value: profile?.visualEffects.breathingSpeed ?? 1.2 },
      uGlitch: { value: profile?.visualEffects.glitchIntensity ?? 0.55 },
      uGlowColor: { value: glowColor },
      uOpacity: { value: 0.94 },
    },
    vertexShader: MONSTER_VERTEX,
    fragmentShader: MONSTER_FRAGMENT,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const scale = (profile?.visualEffects.scaleBias ?? 1.0) * 2.15;
  const spriteMesh = new THREE.Mesh(new THREE.PlaneGeometry(scale, scale), shaderMat);
  group.add(spriteMesh);

  // Volumetric dark smoke particles around the entity so it feels physically 3D
  const pCount = Math.max(18, particleCount);
  const pPositions = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPositions[i * 3] = (Math.random() - 0.5) * 1.8;
    pPositions[i * 3 + 1] = (Math.random() - 0.5) * 2.0;
    pPositions[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0x111216,
    size: 0.24,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const smokeCloud = new THREE.Points(pGeo, pMat);
  group.add(smokeCloud);

  // Glowing point light in entity's color
  const auraLight = new THREE.PointLight(glowColor, 2.4, 7.5);
  auraLight.position.set(0, 0.3, 0.5);
  group.add(auraLight);

  // Start behind the Containment Chamber Observation Window so the player sees it first!
  group.position.set(7.4, 1.75, -0.5);

  // AI state driven by Gemini stats & abilities
  let aiState: MonsterAIState = 'dormant';
  let currentWpId = 'obs_alcove';
  let targetPos = group.position.clone();
  let stateTimer = 0;
  let jumpscareActive = false;
  let savedPos = group.position.clone();

  const mobilityStat = profile?.mobility ?? 65;
  const detectionStat = profile?.detection ?? 70;
  const abilities = profile?.abilities ?? [];

  const hasWinged = abilities.includes('WINGED_TRAVERSAL') || abilities.includes('RAPID_PURSUIT');
  const hasEchoLoc = abilities.includes('ECHO_LOCATION');
  const hasOmniVision = abilities.includes('OMNIDIRECTIONAL_VISION');

  const baseSpeed = (1.1 + (mobilityStat / 100) * 1.4) * (hasWinged ? 1.25 : 1.0);
  const sightRange = (7.5 + (detectionStat / 100) * 6.5) * (hasOmniVision ? 1.25 : 1.0);
  const hearingBoost = hasEchoLoc ? 1.55 : 1.0;

  const getRoomForZ = (z: number): RoomId => {
    if (z > -6) return 'containment_chamber';
    if (z > -26) return 'observation_corridor';
    return 'imagination_core';
  };

  const pickNextWaypoint = (airlockUnlocked: boolean, coreUnlocked: boolean) => {
    const wp = WAYPOINTS.find((w) => w.id === currentWpId) || WAYPOINTS[2];
    const validNeighbors = wp.neighbors.filter((nid) => {
      if (nid === 'chamber_center' && !airlockUnlocked) return false;
      if (nid === 'core_entry' && !coreUnlocked) return false;
      return true;
    });
    if (validNeighbors.length === 0) return;
    const nextId = validNeighbors[Math.floor(Math.random() * validNeighbors.length)];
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
    setJumpscareMode(active, cameraPos, cameraDir) {
      jumpscareActive = active;
      if (active && cameraPos && cameraDir) {
        savedPos.copy(group.position);
        const front = cameraPos.clone().addScaledVector(cameraDir, 1.25);
        front.y = cameraPos.y - 0.1;
        group.position.copy(front);
        group.lookAt(cameraPos);
        shaderMat.uniforms.uGlitch.value = 1.6;
        auraLight.intensity = 6.0;
      } else {
        group.position.copy(savedPos);
        shaderMat.uniforms.uGlitch.value = profile?.visualEffects.glitchIntensity ?? 0.55;
        auraLight.intensity = 2.4;
      }
    },
    update(dt, elapsed, playerPos, playerNoiseRadius, isDistracted, airlockUnlocked, coreUnlocked) {
      shaderMat.uniforms.uTime.value = elapsed;
      smokeCloud.rotation.y += dt * 0.45;

      // Always face player (billboard)
      group.lookAt(playerPos.x, group.position.y, playerPos.z);

      if (jumpscareActive) {
        return { distanceToPlayer: 1.2, hasLineOfSight: true, caughtPlayer: false };
      }

      // Dormant behind observation window until airlock is unlocked
      if (aiState === 'dormant') {
        group.position.y = 1.75 + Math.sin(elapsed * 2.1) * 0.08;
        if (airlockUnlocked) {
          aiState = 'wandering';
          currentWpId = 'corr_mid';
          group.position.set(0, 1.65, -16.5);
          targetPos.set(0, 1.65, -16.5);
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
        targetPos.set(0, 1.65, -22.5);
      } else if (hasLOS && dist < 8.5) {
        aiState = 'chasing';
        targetPos.copy(playerPos);
        targetPos.y = 1.65;
      } else if (dist < effectiveNoise) {
        aiState = 'investigating_noise';
        targetPos.copy(playerPos);
        targetPos.y = 1.65;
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
          ? baseSpeed * 0.9
          : baseSpeed * 0.62;

      const dir = targetPos.clone().sub(group.position);
      dir.y = 0;
      if (dir.length() > 0.25) {
        dir.normalize();
        group.position.addScaledVector(dir, moveSpeed * dt);
      }
      group.position.y = 1.65 + Math.sin(elapsed * 2.6) * 0.07;

      const caughtPlayer = aiState === 'chasing' && dist < 1.35;
      return { distanceToPlayer: dist, hasLineOfSight: hasLOS, caughtPlayer };
    },
    dispose() {
      texture.dispose();
      shaderMat.dispose();
      spriteMesh.geometry.dispose();
      pGeo.dispose();
      pMat.dispose();
    },
  };
}

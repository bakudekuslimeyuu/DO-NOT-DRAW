import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { MISSIONS, type RoomHotspot } from '../data/rooms';
import type { RoomId } from '../../shared/types';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../audio/soundEngine';
import { createDarkLabEnvironment } from '../engine3d/textures';
import { buildLab09Level, HIDING_SPOTS, RAIL_VIEWPOINTS, type RailViewpoint } from '../engine3d/levelBuilder';
import { createMonster3D } from '../engine3d/monster3d';
import { JumpscareDirector } from '../engine3d/jumpscareDirector';

interface Room3DViewportProps {
  onSelectHotspot: (hotspot: RoomHotspot) => void;
  onRequestPause: () => void;
  uiBlocking: boolean;
}

/**
 * Monochrome Selective-Red Horror Post-Processing Shader:
 * - Converts everything to high-contrast black & white luminance with crushed blacks & readable bright highlights
 * - Preserves ONLY deep danger red (monster eyes, red emergency lamps, hostile warnings)
 * - Adjustable Brightness/Gamma + Film Grain + Vignette + Chromatic/VHS glitch on scares
 */
const MONOCHROME_HORROR_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGamma: { value: 1.15 },
    uChromatic: { value: 0.001 },
    uGrain: { value: 0.045 },
    uCorrupt: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGamma;
    uniform float uChromatic;
    uniform float uGrain;
    uniform float uCorrupt;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      if (uCorrupt > 0.01) {
        float tear = step(0.88, sin(uv.y * 55.0 + uTime * 38.0));
        uv.x += tear * 0.028 * uCorrupt * sin(uTime * 64.0);
      }

      float ca = uChromatic + uCorrupt * 0.008;
      float r = texture2D(tDiffuse, vec2(uv.x + ca, uv.y)).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, vec2(uv.x - ca, uv.y)).b;
      vec3 src = vec3(r, g, b);

      // Monochrome luminance + crisp high-contrast curve + user brightness/gamma
      float lum = dot(src, vec3(0.299, 0.587, 0.114));
      lum = pow(max(0.0, lum), 1.0 / max(0.4, uGamma));
      // Crushed blacks, bright readable mid-highlights
      lum = smoothstep(0.015, 0.92, lum);
      vec3 mono = vec3(lum);

      // Selective Danger Red isolation (ONLY deep crimson red survives!)
      float redness = src.r - max(src.g, src.b);
      float redMask = smoothstep(0.14, 0.42, redness);
      vec3 dangerRed = vec3(min(1.0, src.r * 1.35), lum * 0.12, lum * 0.12);
      vec3 col = mix(mono, dangerRed, redMask);

      // Film grain
      float n = (rand(uv + fract(uTime)) - 0.5) * (uGrain + uCorrupt * 0.14);
      col += n;

      // Vignette
      float d = distance(uv, vec2(0.5));
      col *= smoothstep(0.96, 0.24, d);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

function resolveCapsuleCollisions(pos: THREE.Vector3, radius: number, colliders: THREE.Box3[]) {
  for (let i = 0; i < colliders.length; i++) {
    const box = colliders[i];
    if (pos.y < box.min.y - 1.7 || pos.y - 1.6 > box.max.y) continue;
    const closestX = Math.max(box.min.x, Math.min(pos.x, box.max.x));
    const closestZ = Math.max(box.min.z, Math.min(pos.z, box.max.z));
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq) || 0.0001;
      const push = radius - dist;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
    }
  }
}

export const Room3DViewport: React.FC<Room3DViewportProps> = ({
  onSelectHotspot,
  onRequestPause,
  uiBlocking,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const settings = useGameStore((s) => s.settings);
  const unlockedRooms = useGameStore((s) => s.unlockedRooms);
  const monsterSpriteUrl = useGameStore((s) => s.monsterSpriteUrl);
  const monsterProfile = useGameStore((s) => s.monsterProfile);
  const defaultMonster = useGameStore((s) => s.defaultMonster);
  const demoMode = useGameStore((s) => s.demoMode);

  const [hoveredHotspot, setHoveredHotspot] = useState<RoomHotspot | null>(null);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [dangerPrompt, setDangerPrompt] = useState('');
  const [inspectionSeconds, setInspectionSeconds] = useState<number | null>(null);
  const [inspectionHolding, setInspectionHolding] = useState(false);
  const [hiddenIn, setHiddenIn] = useState<string | null>(null);
  const [titleCardPhase, setTitleCardPhase] = useState<'SHOW' | 'FADE' | 'DONE'>('SHOW');
  const [scareOverlay, setScareOverlay] = useState({
    fadeBlack: 0,
    staticBurst: 0,
    windowCrackAlpha: 0,
  });

  const hoveredRef = useRef<RoomHotspot | null>(null);
  const uiBlockingRef = useRef(uiBlocking);
  const onSelectRef = useRef(onSelectHotspot);
  const onPauseRef = useRef(onRequestPause);
  const railTargetRef = useRef<RailViewpoint | null>(null);

  useEffect(() => {
    uiBlockingRef.current = uiBlocking;
    if (uiBlocking && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }, [uiBlocking]);

  useEffect(() => {
    onSelectRef.current = onSelectHotspot;
    onPauseRef.current = onRequestPause;
  }, [onSelectHotspot, onRequestPause]);

  // Part 1.7: Opening Title Card ("LAB-09" -> fades smoothly into gameplay)
  useEffect(() => {
    const t1 = setTimeout(() => setTitleCardPhase('FADE'), demoMode ? 1600 : 2800);
    const t2 = setTimeout(() => {
      setTitleCardPhase('DONE');
      // Demo Mode: scripted WINDOW_SLAM right after entering the chamber!
      if (demoMode) {
        setTimeout(() => {
          useGameStore.getState().queue3DScare('WINDOW_SLAM', true);
        }, 1200);
      }
    }, demoMode ? 2400 : 3800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [demoMode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const quality = settings.graphicsQuality;
    const pixelRatioCap = quality === 'HIGH' ? 2 : quality === 'MEDIUM' ? 1.5 : 1;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030304);
    scene.fog = new THREE.FogExp2(0x040405, 0.052);

    const camera = new THREE.PerspectiveCamera(
      70,
      container.clientWidth / container.clientHeight,
      0.1,
      58
    );
    camera.rotation.order = 'YXZ';
    camera.position.set(0, 1.65, 3.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: quality !== 'LOW',
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, pixelRatioCap));
    renderer.shadowMap.enabled = quality !== 'LOW';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const envTex = createDarkLabEnvironment(renderer);
    scene.environment = envTex;

    // Low ambient so flashlight + practical light islands carve crisp monochrome shapes
    const ambient = new THREE.AmbientLight(0xd4d4d8, 0.14);
    scene.add(ambient);

    // PART 1.2: High-Output Warm-White Flashlight (SpotLight ~30°, soft penumbra, 18m range, shadows, F toggles)
    const flashlight = new THREE.SpotLight(0xfff6e5, 62, 18, Math.PI / 5.8, 0.52, 1.35);
    flashlight.position.set(0.18, -0.14, 0.05);
    flashlight.target.position.set(0, -0.05, -5);
    flashlight.castShadow = quality !== 'LOW';
    if (flashlight.castShadow) {
      flashlight.shadow.mapSize.width = quality === 'HIGH' ? 1024 : 512;
      flashlight.shadow.mapSize.height = quality === 'HIGH' ? 1024 : 512;
      flashlight.shadow.bias = -0.0005;
    }
    camera.add(flashlight);
    camera.add(flashlight.target);
    scene.add(camera);

    // Build Connected 3-Area LAB-09 Level
    const level = buildLab09Level(scene, quality);
    if (monsterSpriteUrl) {
      level.setWallDrawingTexture(monsterSpriteUrl);
    }

    // Thin white wireframe outline helper for hovered interactable (PART 1.5)
    let outlineHelper: THREE.BoxHelper | null = null;
    let outlinedRoot: THREE.Object3D | null = null;
    const setHoveredOutline = (obj: THREE.Object3D | null) => {
      if (obj === outlinedRoot) return;
      if (outlineHelper) {
        scene.remove(outlineHelper);
        outlineHelper.dispose();
        outlineHelper = null;
      }
      outlinedRoot = obj;
      if (obj) {
        outlineHelper = new THREE.BoxHelper(obj, 0xffffff);
        scene.add(outlineHelper);
      }
    };

    // Build Solid 3D Monster with Splittable Mouth Rig & Teeth Cavity
    const monsterParticleCount = quality === 'HIGH' ? 56 : quality === 'MEDIUM' ? 32 : 16;
    const monster3d = monsterSpriteUrl
      ? createMonster3D(monsterSpriteUrl, monsterProfile, monsterParticleCount, defaultMonster)
      : null;
    if (monster3d) {
      scene.add(monster3d.group);
    }

    // Deterministic JumpscareDirector (PART 3)
    const scareDirector = new JumpscareDirector();

    // Post-Processing Stack (Selective Bloom + Monochrome Selective-Red Shader)
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    if (quality !== 'LOW') {
      const bloomRes = new THREE.Vector2(
        Math.floor(container.clientWidth * (quality === 'HIGH' ? 1 : 0.6)),
        Math.floor(container.clientHeight * (quality === 'HIGH' ? 1 : 0.6))
      );
      const bloomPass = new UnrealBloomPass(bloomRes, 0.35, 0.45, 0.82);
      composer.addPass(bloomPass);
    }

    const monoPass = new ShaderPass(MONOCHROME_HORROR_SHADER);
    composer.addPass(monoPass);

    // Movement & Input State
    const keys: Record<string, boolean> = {};
    const velocity = new THREE.Vector3();
    let yaw = 0;
    let pitch = 0;
    let swayX = 0;
    let swayY = 0;
    let isDragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let stamina = 100;
    let isCrouching = false;
    let stepDistance = 0;
    let lastHudSync = 0;
    let lastMonsterCue = 0;
    let lastOverlayPush = 0;
    let inspectionClock = 0;
    let nextWarning = 15;
    let inspectionAt: number | null = null;
    let lastInspectionSecond = 0;
    let inspectionRoom: RoomId | null = null;
    let hideEntry: THREE.Vector3 | null = null;
    let catchPlaying = false;

    const finishCatch = () => {
      if (!catchPlaying) return;
      catchPlaying = false;
      useGameStore.setState({ inspectionCatchInProgress: false });
      useGameStore.getState().loseInspectionLife();
    };

    const nearestShelter = () => {
      const room = useGameStore.getState().currentRoom;
      return HIDING_SPOTS.filter(spot => spot.room === room)
        .map(spot => ({ spot, distance: Math.hypot(camera.position.x - spot.x, camera.position.z - spot.z - 0.65) }))
        .sort((a, b) => a.distance - b.distance)[0];
    };

    const toggleShelter = () => {
      if (hideEntry) {
        camera.position.copy(hideEntry);
        hideEntry = null;
        setHiddenIn(null);
      } else {
        const shelter = nearestShelter();
        if (!shelter || shelter.distance > 1.35) return false;
        const { spot } = shelter;
        hideEntry = camera.position.clone();
        camera.position.set(spot.x, 0.8, spot.z);
        setHiddenIn(spot.label);
        railTargetRef.current = null;
      }
      velocity.set(0, 0, 0);
      soundEngine.playDoorCreak();
      return true;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (!uiBlockingRef.current) {
          if (document.pointerLockElement) document.exitPointerLock();
          onPauseRef.current();
        }
        return;
      }
      if (uiBlockingRef.current) return;
      if (e.code === 'KeyE' && !e.repeat && !scareDirector.isActive() && toggleShelter()) return;
      if (hideEntry) return;
      keys[e.code] = true;
      if (e.code === 'KeyC' && !e.repeat) {
        isCrouching = !isCrouching;
      }
      if (e.code === 'KeyF') {
        const cur = useGameStore.getState().flashlightOn;
        useGameStore.getState().setFlashlightOn(!cur);
        soundEngine.playClick();
      }
      if (e.code === 'KeyE' && hoveredRef.current && !scareDirector.isActive()) {
        soundEngine.playClick();
        if (document.pointerLockElement) document.exitPointerLock();
        onSelectRef.current(hoveredRef.current);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (uiBlockingRef.current || scareDirector.isActive()) return;
      const curSettings = useGameStore.getState().settings;
      const sens = curSettings.mouseSensitivity;
      const yMult = curSettings.invertY ? -1 : 1;

      if (document.pointerLockElement === renderer.domElement) {
        yaw -= e.movementX * 0.0022 * sens;
        pitch = Math.max(-1.15, Math.min(1.15, pitch - e.movementY * 0.0022 * sens * yMult));
        swayX = Math.max(-0.25, Math.min(0.25, swayX - e.movementX * 0.0012));
        swayY = Math.max(-0.2, Math.min(0.2, swayY + e.movementY * 0.0012));
      } else if (isDragging) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        yaw -= dx * 0.004 * sens;
        pitch = Math.max(-1.15, Math.min(1.15, pitch - dy * 0.004 * sens * yMult));
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (uiBlockingRef.current || hideEntry || scareDirector.isActive() || e.target !== renderer.domElement) return;
      isDragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;

      if (hoveredRef.current) {
        soundEngine.playClick();
        if (document.pointerLockElement) document.exitPointerLock();
        onSelectRef.current(hoveredRef.current);
        return;
      }

      if (e.button === 0 && !document.pointerLockElement && renderer.domElement.requestPointerLock) {
        try {
          renderer.domElement.requestPointerLock();
        } catch {
          // Drag fallback
        }
      }
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === renderer.domElement);
    };

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
      composer.setSize(container.clientWidth, container.clientHeight);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('resize', onResize);

    // 60 FPS Main Loop
    const raycaster = new THREE.Raycaster();
    const centerNDC = new THREE.Vector2(0, 0);
    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const state = useGameStore.getState();

      // Check if a 3D Scare Sequence was queued by Horror Director / Demo Mode / AI
      if (state.pendingScare && !scareDirector.isActive() && !uiBlockingRef.current &&
          !hideEntry && inspectionAt === null && nextWarning - inspectionClock > 8) {
        const req = state.pendingScare;
        state.consumePendingScare();
        scareDirector.start(req.sequence, {
          intensity: state.settings.horrorIntensity,
          jumpscaresEnabled: state.settings.jumpscaresEnabled,
          flashingEffects: state.settings.flashingEffects,
          reducedMotion: state.settings.reducedMotion,
          scripted: req.scripted,
          onComplete: () => {
            monster3d?.setScriptedPose(false);
            setScareOverlay({ fadeBlack: 0, staticBurst: 0, windowCrackAlpha: 0 });
            if (req.sequence === 'MAIN_LUNGE' || req.sequence === 'BEHIND_YOU') {
              useGameStore.getState().addDialogue('ECHO', 'It remembers who drew it.');
<<<<<<< HEAD
=======
              // Damage only after the generator is restored; one catch = one heart (HUD hearts: >66 / >33 / >0),
              // so the 3rd catch ends the run.
              if (applyDamage && state.completedPuzzles.includes(MISSIONS.generator)) {
                useGameStore.getState().executeGameAction({ type: 'REDUCE_STABILITY', value: 34 });
              }
>>>>>>> 0338549957e02dc2e31bb6c8219946f579faf94b
            }
          },
        });
      }

      // Evaluate JumpscareDirector frame (ESC pause freezes timeline cleanly!)
      const scare = scareDirector.update(dt, uiBlockingRef.current);

      const airlockUnlocked = state.unlockedRooms.includes('observation_corridor');
      const coreUnlocked = state.unlockedRooms.includes('imagination_core');
      const corridorLit = state.completedPuzzles.includes('puzzle_dark_corridor');

      const activeColliders = [...level.staticColliders];
      if (!airlockUnlocked) activeColliders.push(level.airlockCollider);
      if (!coreUnlocked) activeColliders.push(level.coreDoorCollider);

      // Flashlight sway & toggle
      swayX *= Math.pow(0.08, dt);
      swayY *= Math.pow(0.08, dt);
      flashlight.target.position.set(swayX, -0.05 + swayY, -5);
      const baseFlashIntensity = state.flashlightOn ? 62 : 0;
      flashlight.intensity = baseFlashIntensity * scare.flashlightMult;

      // Movement & Sound-Based Noise Radius
      let noiseRadius = 1.5;
      let noiseNorm = 0;
      if (!uiBlockingRef.current && !hideEntry && !scare.lockCamera) {
        if (railTargetRef.current) {
          const vp = railTargetRef.current;
          const dest = new THREE.Vector3(vp.pos[0], vp.pos[1], vp.pos[2]);
          camera.position.lerp(dest, Math.min(1, dt * 4.5));
          yaw += (vp.yaw - yaw) * Math.min(1, dt * 4.5);
          pitch += (vp.pitch - pitch) * Math.min(1, dt * 4.5);
          if (camera.position.distanceTo(dest) < 0.08) railTargetRef.current = null;
        } else {
          const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
          const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
          const wishDir = new THREE.Vector3();

          if (keys['KeyW'] || keys['ArrowUp']) wishDir.add(forward);
          if (keys['KeyS'] || keys['ArrowDown']) wishDir.sub(forward);
          if (keys['KeyD'] || keys['ArrowRight']) wishDir.add(right);
          if (keys['KeyA'] || keys['ArrowLeft']) wishDir.sub(right);

          const isMoving = wishDir.lengthSq() > 0;
          const wantsSprint = (keys['ShiftLeft'] || keys['ShiftRight']) && !isCrouching && isMoving && stamina > 5;

          if (wantsSprint) {
            stamina = Math.max(0, stamina - 28 * dt);
            noiseRadius = 13.0;
            noiseNorm = 1.0;
          } else {
            stamina = Math.min(100, stamina + 16 * dt);
            noiseRadius = isMoving ? (isCrouching ? 2.0 : 6.0) : 1.2;
            noiseNorm = isMoving ? (isCrouching ? 0.14 : 0.45) : 0;
          }

          const maxSpeed = wantsSprint ? 5.4 : isCrouching ? 1.7 : 3.2;
          if (isMoving) {
            wishDir.normalize().multiplyScalar(maxSpeed);
            velocity.lerp(wishDir, Math.min(1, dt * 10));
          } else {
            velocity.lerp(new THREE.Vector3(0, 0, 0), Math.min(1, dt * 12));
          }

          const prevX = camera.position.x;
          const prevZ = camera.position.z;
          camera.position.x += velocity.x * dt;
          camera.position.z += velocity.z * dt;
          resolveCapsuleCollisions(camera.position, 0.42, activeColliders);

          const movedDist = Math.hypot(camera.position.x - prevX, camera.position.z - prevZ);
          stepDistance += movedDist;
          const stepStride = wantsSprint ? 1.55 : isCrouching ? 1.15 : 1.35;
          if (stepDistance >= stepStride) {
            stepDistance = 0;
            soundEngine.playFootstep(wantsSprint, isCrouching);
          }

          const targetEyeY = isCrouching ? 1.05 : 1.65;
          const bob =
            !state.settings.reducedMotion && movedDist > 0.002
              ? Math.sin(elapsed * (wantsSprint ? 13 : 8.5)) * (wantsSprint ? 0.065 : 0.036)
              : 0;
          camera.position.y += (targetEyeY + bob - camera.position.y) * Math.min(1, dt * 10);
        }

        if (elapsed - lastHudSync > 0.12) {
          lastHudSync = elapsed;
          state.setStamina(Math.round(stamina), isCrouching, noiseNorm);
        }
      }

      // Apply camera orientation + jumpscare shake/roll
      const shakeX = scare.cameraShake * (Math.random() - 0.5) * 0.14;
      const shakeY = scare.cameraShake * (Math.random() - 0.5) * 0.14;
      camera.rotation.y = yaw + shakeX;
      camera.rotation.x = pitch + shakeY;
      camera.rotation.z = scare.cameraRoll;

      soundEngine.updateListener(
        camera.position.x,
        camera.position.y,
        camera.position.z,
        -Math.sin(yaw),
        -Math.cos(yaw)
      );

      // Sync room from physical Z
      const physicalRoom: RoomId =
        camera.position.z > -6
          ? 'containment_chamber'
          : camera.position.z > -26
          ? 'observation_corridor'
          : 'imagination_core';
      if (physicalRoom !== state.currentRoom) {
        state.syncRoomFromPosition(physicalRoom);
      }

      if (!uiBlockingRef.current && !catchPlaying && state.phase === 'PLAYING') {
        inspectionClock += dt;
        if (inspectionClock >= nextWarning) {
          inspectionAt = nextWarning + 3;
          inspectionRoom = physicalRoom;
          nextWarning += 15;
          soundEngine.playKnock();
        }
        const caught = inspectionAt !== null && inspectionClock >= inspectionAt && !hideEntry;
        const inspectionCleared = inspectionAt !== null && inspectionClock >= inspectionAt + 5;
        if (caught || inspectionCleared) {
          inspectionAt = null;
          setInspectionSeconds(null);
          setInspectionHolding(false);
          lastInspectionSecond = 0;
          inspectionRoom = null;
          monster3d?.setScriptedPose(false);
          if (caught) {
            catchPlaying = true;
            useGameStore.setState({ inspectionCatchInProgress: true });
            const started = scareDirector.start('BEHIND_YOU', {
              intensity: state.settings.horrorIntensity,
              jumpscaresEnabled: state.settings.jumpscaresEnabled && Boolean(monster3d),
              flashingEffects: state.settings.flashingEffects,
              reducedMotion: state.settings.reducedMotion,
              scripted: true,
              onComplete: () => {
                monster3d?.setScriptedPose(false);
                setScareOverlay({ fadeBlack: 0, staticBurst: 0, windowCrackAlpha: 0 });
                finishCatch();
              },
            });
            if (!started) finishCatch();
            setDangerPrompt('');
            return;
          } else {
            if (monster3d) monster3d.group.visible = false;
            soundEngine.playScanComplete();
            state.showBanner('SAFE TO LEAVE', 'The Soaker has passed. Press E to leave your hiding spot.', 'info');
          }
        }
        const shelter = nearestShelter();
        const withinReach = shelter && shelter.distance <= 1.35;
        if (inspectionAt !== null) {
          const holding = inspectionClock >= inspectionAt;
          setInspectionHolding(holding);
          let instruction = 'Find a cyan-marked closet or box';
          if (hideEntry) instruction = 'Hidden · stay inside';
          else if (withinReach) instruction = `Press E to hide in the ${shelter.spot.label}`;
          else if (shelter) {
            const bearing = Math.atan2(camera.position.x - shelter.spot.x, camera.position.z - shelter.spot.z - 0.65) - yaw;
            const direction = Math.atan2(Math.sin(bearing), Math.cos(bearing));
            instruction = `${shelter.spot.label} · ${Math.ceil(shelter.distance)}m ${Math.abs(direction) < 0.6 ? 'ahead' : direction > 0 ? 'left' : 'right'}`;
          }
          const seconds = Math.ceil(inspectionAt + (holding ? 5 : 0) - inspectionClock);
          if (seconds !== lastInspectionSecond) {
            if (lastInspectionSecond !== 0) soundEngine.playClick();
            lastInspectionSecond = seconds;
            setInspectionSeconds(seconds);
          }
          setDangerPrompt(instruction);
        } else {
          setDangerPrompt(!hideEntry && withinReach ? `E · Hide in ${shelter.spot.label}` : '');
        }
        if (!hideEntry && !scare.active && state.completedPuzzles.includes(MISSIONS.exit) &&
            Math.hypot(camera.position.x - 6, camera.position.z + 33) < 1.15) {
          state.executeGameAction({ type: 'END_GAME', ending: 'ESCAPE' });
          return;
        }
      }

      // Update Level
      level.update(dt, elapsed, {
        airlockUnlocked,
        coreUnlocked,
        corridorLit,
        ventSolved: state.discoveredClues.includes(MISSIONS.key),
        lightsOut: scare.fadeBlack > 0.5 || (state.lighting === 'DARK' && physicalRoom !== 'observation_corridor'),
        wallDrawingVisible: state.wallDrawingVisible,
        echoStatusLine: state.latestSubtitle || 'Entity is already inside.',
        isAlert: state.threatLevel >= 65 || scare.active || inspectionAt !== null,
        reducedMotion: state.settings.reducedMotion,
        flashingEffects: state.settings.flashingEffects,
      });

      // Update Solid 3D Monster + Splittable Mouth Rig
      if (monster3d) {
        if (inspectionAt !== null && inspectionRoom) {
          monster3d.group.visible = true;
          const lane = inspectionRoom === 'containment_chamber' ? [-4.8, 3.8]
            : inspectionRoom === 'observation_corridor' ? [-24, -8] : [-32, -27];
          const targetZ = THREE.MathUtils.clamp(camera.position.z, lane[0], lane[1]);
          const entryZ = targetZ - lane[0] > lane[1] - targetZ ? lane[0] : lane[1];
          const approach = Math.min(1, 1 - Math.max(0, inspectionAt - inspectionClock) / 3);
          const retreat = THREE.MathUtils.clamp((inspectionClock - inspectionAt - 3) / 2, 0, 1);
          const progress = approach * (1 - retreat);
          const searchPos = new THREE.Vector3(0, 0, THREE.MathUtils.lerp(entryZ, targetZ, progress));
          monster3d.setScriptedPose(true, searchPos, camera.position, 0.15);
          soundEngine.setMonsterThreat(searchPos.distanceTo(camera.position), {
            chasing: false, paused: uiBlockingRef.current, ducked: false,
          });
        } else if (scare.active && scare.sequence) {
          monster3d.group.visible = true;
          // Cut the danger music so the jumpscare gets its silence + stingers.
          soundEngine.setMonsterThreat(0, { chasing: false, paused: false, ducked: true });
          if (scare.sequence === 'WINDOW_SLAM') {
            // Slam against the observation window glass!
            const winPos = new THREE.Vector3(6.15 + Math.max(0, scare.monsterDistance - 2.1), 0, -0.5);
            monster3d.setScriptedPose(true, winPos, camera.position, scare.jawOpen);
          } else {
            // MAIN_LUNGE / BEHIND_YOU: stand right in front of player and split mouth open!
            const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
            const mPos = camera.position.clone().addScaledVector(fwd, scare.monsterDistance);
            mPos.y = Math.max(0, camera.position.y - 1.55);
            monster3d.setScriptedPose(true, mPos, camera.position, scare.jawOpen);
          }
        } else if (!uiBlockingRef.current) {
          const aiRes = monster3d.update(
            dt,
            elapsed,
            camera.position,
            hideEntry ? 0 : noiseRadius,
            Boolean(hideEntry) || Date.now() < state.monsterDistractedUntil,
            corridorLit,
            coreUnlocked
          );
          monster3d.group.visible = monster3d.currentRoom !== physicalRoom && !hideEntry;

          soundEngine.setSoundAbsorption(aiRes.distanceToPlayer);
          soundEngine.setMonsterThreat(aiRes.distanceToPlayer, {
            chasing: monster3d.aiState === 'chasing',
            paused: uiBlockingRef.current,
            ducked: false,
          });

          if (monster3d.group.visible && aiRes.distanceToPlayer < 12 && elapsed - lastMonsterCue > 4.2) {
            lastMonsterCue = elapsed;
            soundEngine.playSpatialMonsterCue(
              monster3d.group.position.x,
              monster3d.group.position.y + 1.2,
              monster3d.group.position.z
            );
          }

        }
      }

      // Push scare overlay state at ~30Hz only while the sequence is still running.
      // On its final frame update() returns an active frame but has already finished
      // (and cleared the overlay in onComplete), so check the director, not the frame,
      // or the last black/static frame would get stuck on screen forever.
      if (scare.active && scareDirector.isActive() && elapsed - lastOverlayPush > 0.033) {
        lastOverlayPush = elapsed;
        setScareOverlay({
          fadeBlack: scare.fadeBlack,
          staticBurst: scare.staticBurst,
          windowCrackAlpha: scare.windowCrackAlpha,
        });
      }

      // Raycast interactable (~3.2m range) + thin white outline highlight
      if (!uiBlockingRef.current && !hideEntry && !scare.active) {
        raycaster.setFromCamera(centerNDC, camera);
        const hits = raycaster.intersectObjects(level.interactables, true);
        let found: RoomHotspot | null = null;
        let hitRoot: THREE.Object3D | null = null;
        if (hits.length > 0 && hits[0].distance < 3.4) {
          found = (hits[0].object.userData.hotspot as RoomHotspot) || null;
          hitRoot = level.interactables.find((root) => {
            let inside = false;
            root.traverse((c) => {
              if (c === hits[0].object) inside = true;
            });
            return inside;
          }) || hits[0].object;
        }
        setHoveredOutline(hitRoot);
        if (found?.id !== hoveredRef.current?.id) {
          hoveredRef.current = found;
          setHoveredHotspot(found);
        }
      } else {
        setHoveredOutline(null);
      }

      // Update Monochrome Selective-Red Post-Processing Shader
      const corruptNow =
        Date.now() < state.cameraCorruptedUntil ? 0.85 : scare.chromaticSpike;
      monoPass.uniforms.uTime.value = elapsed;
      monoPass.uniforms.uGamma.value = state.settings.brightness;
      monoPass.uniforms.uCorrupt.value = corruptNow;
      monoPass.uniforms.uChromatic.value = state.threatLevel > 70 ? 0.0025 : 0.0009;

      composer.render();
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      finishCatch();
      soundEngine.stopDangerMusic();
      setHoveredOutline(null);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('resize', onResize);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock();
      }
      level.dispose();
      monster3d?.dispose();
      envTex.dispose();
      composer.dispose();
      renderer.dispose();
    };
  }, [settings.graphicsQuality, monsterSpriteUrl, monsterProfile, defaultMonster]);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%', cursor: pointerLocked ? 'none' : 'grab' }}
      />

      {/* PART 1.7: Opening Title Card ("LAB-09" -> fades smoothly into gameplay) */}
      {titleCardPhase !== 'DONE' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: '#000000',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: titleCardPhase === 'FADE' ? 0 : 1,
            transition: 'opacity 1.0s ease',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              border: '1px solid rgba(255,255,255,0.65)',
              padding: '38px 54px',
              textAlign: 'center',
              maxWidth: 520,
            }}
          >
            <h1
              style={{
                fontFamily: 'Georgia, "Times New Roman", serif',
                fontSize: 44,
                fontWeight: 400,
                letterSpacing: '0.28em',
                color: '#f4f4f5',
                marginBottom: 18,
              }}
            >
              LAB-09
            </h1>
            <p style={{ fontSize: 13, color: '#d4d4d8', letterSpacing: '0.08em', lineHeight: 1.6 }}>
              Find the access card. Restore power. Reach the core.
            </p>
            <p style={{ fontSize: 12, color: '#a1a1aa', fontStyle: 'italic', marginTop: 10 }}>
              ...and do not let it hear you.
            </p>
          </div>
        </div>
      )}

      {hiddenIn && !uiBlocking && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 44, display: 'grid', placeItems: 'center',
          color: '#a5f3fc', background: 'rgba(3, 5, 7, 0.95)', pointerEvents: 'none' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 24, fontWeight: 700 }}>
              {inspectionSeconds !== null ? 'Stay hidden' : 'Safe to leave'}
            </div>
            <div style={{ marginTop: 8 }}>
              {inspectionSeconds !== null ? `Hidden in ${hiddenIn}` : 'Press E to leave your hiding spot'}
            </div>
          </div>
        </div>
      )}
      {inspectionSeconds !== null && !uiBlocking && (
        <div className="lab-panel" style={{
          position: 'fixed', top: '18%', left: '50%', transform: 'translateX(-50%)', zIndex: 46,
          width: 'min(420px, calc(100vw - 32px))', textAlign: 'center', padding: '14px 20px',
          background: '#20090e', border: '2px solid #f87171', color: '#fff', pointerEvents: 'none',
        }}>
          <div role="alert" style={{ color: '#fca5a5', fontWeight: 700 }}>
            {inspectionHolding ? 'INSPECTION IN PROGRESS' : 'THE SOAKER IS COMING'}
          </div>
          <div role="timer" aria-live="polite" aria-atomic="true" style={{ fontSize: 52, lineHeight: 1.1, fontWeight: 800 }}>
            {inspectionSeconds}s
          </div>
          <div>{dangerPrompt}</div>
        </div>
      )}
      {dangerPrompt && inspectionSeconds === null && !uiBlocking && (
        <div role="status" className="lab-panel" style={{
          position: 'fixed', top: '24%', left: '50%', transform: 'translateX(-50%)',
          zIndex: 46, padding: '12px 18px', textAlign: 'center', color: '#fecaca', pointerEvents: 'none',
        }}>
          {dangerPrompt}
        </div>
      )}
      {/* 3D Jumpscare Blackout & Static Burst Overlay */}
      {scareOverlay.fadeBlack > 0.01 && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 62,
            pointerEvents: 'none',
            background: '#000000',
            opacity: scareOverlay.fadeBlack,
          }}
        />
      )}
      {scareOverlay.staticBurst > 0.05 && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 63,
            pointerEvents: 'none',
            opacity: scareOverlay.staticBurst,
            backgroundImage:
              'repeating-radial-gradient(circle at 17% 32%, rgba(255,255,255,0.85) 0, rgba(0,0,0,0.9) 2px, transparent 3px)',
            backgroundSize: '6px 6px',
          }}
        />
      )}
      {scareOverlay.windowCrackAlpha > 0.05 && (
        <svg
          viewBox="0 0 1000 600"
          style={{
            position: 'fixed',
            inset: 0,
            width: '100%',
            height: '100%',
            zIndex: 61,
            pointerEvents: 'none',
            opacity: scareOverlay.windowCrackAlpha * 0.75,
          }}
        >
          <path
            d="M500,300 L380,140 M500,300 L640,180 M500,300 L720,390 M500,300 L330,450 M500,300 L490,90 M440,220 L310,250"
            stroke="#f4f4f5"
            strokeWidth="2.5"
            fill="none"
          />
        </svg>
      )}

      {/* Minimal Center Ring Reticle (fills white when interactable is in range) */}
      {!uiBlocking && titleCardPhase === 'DONE' && (
        <div
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            zIndex: 35,
            pointerEvents: 'none',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div
            style={{
              width: hoveredHotspot ? 12 : 8,
              height: hoveredHotspot ? 12 : 8,
              borderRadius: '50%',
              border: '1.5px solid rgba(255,255,255,0.85)',
              background: hoveredHotspot ? '#ffffff' : 'transparent',
              transition: 'all 0.12s ease',
            }}
          />

          {hoveredHotspot && (
            <div
              style={{
                fontSize: 11,
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: '#ffffff',
                textShadow: '0 1px 6px #000',
              }}
            >
              [E] {hoveredHotspot.label}
            </div>
          )}
        </div>
      )}

      {/* Accessibility Click-to-Move Rail Mode Bar */}
      {settings.railMode && !hiddenIn && !uiBlocking && titleCardPhase === 'DONE' && (
        <div
          style={{
            position: 'fixed',
            left: 20,
            top: '50%',
            transform: 'translateY(-50%)',
            zIndex: 45,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            background: 'rgba(4, 4, 6, 0.85)',
            border: '1px solid rgba(255,255,255,0.28)',
            padding: 10,
          }}
        >
          <div style={{ fontSize: 10, color: '#e4e4e7', letterSpacing: '0.18em', marginBottom: 4 }}>
            VIEWPOINTS
          </div>
          {RAIL_VIEWPOINTS.filter((vp) => unlockedRooms.includes(vp.room)).map((vp) => (
            <button
              key={vp.id}
              className="lab-btn"
              style={{ padding: '6px 10px', fontSize: 10, justifyContent: 'flex-start' }}
              onClick={() => {
                soundEngine.playClick();
                railTargetRef.current = vp;
              }}
            >
              → {vp.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

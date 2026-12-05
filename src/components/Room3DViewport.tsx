import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { RoomHotspot } from '../data/rooms';
import type { RoomId } from '../../shared/types';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../audio/soundEngine';
import { createDarkLabEnvironment } from '../engine3d/textures';
import { buildLab09Level, RAIL_VIEWPOINTS, type RailViewpoint } from '../engine3d/levelBuilder';
import { createMonster3D } from '../engine3d/monster3d';

interface Room3DViewportProps {
  onSelectHotspot: (hotspot: RoomHotspot) => void;
  onRequestPause: () => void;
  uiBlocking: boolean;
}

const CINEMA_POST_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uChromatic: { value: 0.0014 },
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
    uniform float uChromatic;
    uniform float uGrain;
    uniform float uCorrupt;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      // VHS/CRT horizontal tear during corruption events
      if (uCorrupt > 0.01) {
        float tear = step(0.9, sin(uv.y * 50.0 + uTime * 35.0));
        uv.x += tear * 0.025 * uCorrupt * sin(uTime * 60.0);
      }

      // Subtle Chromatic Aberration
      float ca = uChromatic + uCorrupt * 0.006;
      float r = texture2D(tDiffuse, vec2(uv.x + ca, uv.y)).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, vec2(uv.x - ca, uv.y)).b;
      vec3 col = vec3(r, g, b);

      // Subtle Film Grain
      float n = (rand(uv + fract(uTime)) - 0.5) * (uGrain + uCorrupt * 0.12);
      col += n;

      // Cinematic Vignette
      float d = distance(uv, vec2(0.5));
      col *= smoothstep(0.95, 0.28, d);

      gl_FragColor = vec4(col, 1.0);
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

  const [hoveredHotspot, setHoveredHotspot] = useState<RoomHotspot | null>(null);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [loadingPower, setLoadingPower] = useState(true);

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

  useEffect(() => {
    const t = setTimeout(() => setLoadingPower(false), 850);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const quality = settings.graphicsQuality;
    const pixelRatioCap = quality === 'HIGH' ? 2 : quality === 'MEDIUM' ? 1.5 : 1;

    // Scene & Exponential Horror Fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040507);
    scene.fog = new THREE.FogExp2(0x040508, 0.068);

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
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Subtle procedural dark lab environment for PBR metal reflections
    const envTex = createDarkLabEnvironment(renderer);
    scene.environment = envTex;

    // Very low ambient light so key lights + flashlight dominate
    const ambient = new THREE.AmbientLight(0x64829c, 0.16);
    scene.add(ambient);

    // Handheld 3D SpotLight Flashlight attached to camera
    const flashlight = new THREE.SpotLight(0xdbeafe, 2.2, 16, Math.PI / 5.4, 0.58, 1.4);
    flashlight.position.set(0.12, -0.08, 0);
    flashlight.target.position.set(0, -0.05, -4);
    camera.add(flashlight);
    camera.add(flashlight.target);
    scene.add(camera);

    // Build Connected 3-Area LAB-09 Level
    const level = buildLab09Level(scene, quality);
    if (monsterSpriteUrl) {
      level.setWallDrawingTexture(monsterSpriteUrl);
    }

    // Build 3D Player-Drawn Monster with Custom Shader, Smoke Cloud & Waypoint AI
    const monsterParticleCount = quality === 'HIGH' ? 56 : quality === 'MEDIUM' ? 32 : 16;
    const monster3d = monsterSpriteUrl
      ? createMonster3D(monsterSpriteUrl, monsterProfile, monsterParticleCount)
      : null;
    if (monster3d) {
      scene.add(monster3d.group);
    }

    // Post-Processing Stack (Bloom + Cinema Chromatic/Grain/Vignette/VHS pass)
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    if (quality !== 'LOW') {
      const bloomRes = new THREE.Vector2(
        Math.floor(container.clientWidth * (quality === 'HIGH' ? 1 : 0.6)),
        Math.floor(container.clientHeight * (quality === 'HIGH' ? 1 : 0.6))
      );
      const bloomPass = new UnrealBloomPass(bloomRes, 0.42, 0.55, 0.78);
      composer.addPass(bloomPass);
    }

    const cinemaPass = new ShaderPass(CINEMA_POST_SHADER);
    composer.addPass(cinemaPass);

    // Movement & Input State
    const keys: Record<string, boolean> = {};
    const velocity = new THREE.Vector3();
    let yaw = 0;
    let pitch = 0;
    let isDragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let stamina = 100;
    let isCrouching = false;
    let stepDistance = 0;
    let lastStaminaSync = 0;
    let lastMonsterCue = 0;
    let lastCatchTime = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (!uiBlockingRef.current) {
          if (document.pointerLockElement) document.exitPointerLock();
          onPauseRef.current();
        }
        return;
      }
      if (uiBlockingRef.current) return;
      keys[e.code] = true;
      if (e.code === 'KeyC') {
        isCrouching = !isCrouching;
      }
      if (e.code === 'KeyE' && hoveredRef.current) {
        soundEngine.playClick();
        if (document.pointerLockElement) document.exitPointerLock();
        onSelectRef.current(hoveredRef.current);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (uiBlockingRef.current) return;
      const curSettings = useGameStore.getState().settings;
      const sens = curSettings.mouseSensitivity;
      const yMult = curSettings.invertY ? -1 : 1;

      if (document.pointerLockElement === renderer.domElement) {
        yaw -= e.movementX * 0.0022 * sens;
        pitch = Math.max(-1.15, Math.min(1.15, pitch - e.movementY * 0.0022 * sens * yMult));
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
      if (uiBlockingRef.current || e.target !== renderer.domElement) return;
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
          // Graceful drag-to-look fallback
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

      const airlockUnlocked = state.unlockedRooms.includes('observation_corridor');
      const coreUnlocked = state.unlockedRooms.includes('imagination_core');
      const corridorLit = state.completedPuzzles.includes('puzzle_dark_corridor') || state.lighting === 'FLASHLIGHT';

      // Active colliders (locked doors block movement; unlocked doors open & let you walk through!)
      const activeColliders = [...level.staticColliders];
      if (!airlockUnlocked) activeColliders.push(level.airlockCollider);
      if (!coreUnlocked) activeColliders.push(level.coreDoorCollider);

      // Flashlight dynamic intensity
      flashlight.intensity =
        state.lighting === 'FLASHLIGHT' ? 5.2 : state.lighting === 'DARK' ? 1.25 : 2.1;
      flashlight.color.setHex(state.lighting === 'FLASHLIGHT' ? 0xfff5d6 : 0xdbeafe);

      // Player Movement (Rail Mode OR Full WASD + Sprint + Crouch + Capsule Collision)
      let noiseRadius = 2.0;
      if (!uiBlockingRef.current) {
        if (railTargetRef.current) {
          const vp = railTargetRef.current;
          const dest = new THREE.Vector3(vp.pos[0], vp.pos[1], vp.pos[2]);
          camera.position.lerp(dest, Math.min(1, dt * 4.5));
          yaw += (vp.yaw - yaw) * Math.min(1, dt * 4.5);
          pitch += (vp.pitch - pitch) * Math.min(1, dt * 4.5);
          if (camera.position.distanceTo(dest) < 0.08) {
            railTargetRef.current = null;
          }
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
            noiseRadius = 11.5;
          } else {
            stamina = Math.min(100, stamina + 16 * dt);
            noiseRadius = isMoving ? (isCrouching ? 2.5 : 5.5) : 1.5;
          }

          const maxSpeed = wantsSprint ? 5.4 : isCrouching ? 1.75 : 3.25;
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
          const stepStride = wantsSprint ? 1.55 : isCrouching ? 1.1 : 1.35;
          if (stepDistance >= stepStride) {
            stepDistance = 0;
            soundEngine.playFootstep(wantsSprint, isCrouching);
          }

          const targetEyeY = isCrouching ? 1.05 : 1.65;
          const bob =
            !state.settings.reducedMotion && movedDist > 0.002
              ? Math.sin(elapsed * (wantsSprint ? 13 : 8.5)) * (wantsSprint ? 0.065 : 0.038)
              : 0;
          camera.position.y += (targetEyeY + bob - camera.position.y) * Math.min(1, dt * 10);
        }

        if (elapsed - lastStaminaSync > 0.15) {
          lastStaminaSync = elapsed;
          state.setStamina(Math.round(stamina), isCrouching);
        }
      }

      // Apply camera orientation & spatial audio listener
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;
      soundEngine.updateListener(
        camera.position.x,
        camera.position.y,
        camera.position.z,
        -Math.sin(yaw),
        -Math.cos(yaw)
      );

      // Sync current logical room from physical Z coordinate
      const physicalRoom: RoomId =
        camera.position.z > -6
          ? 'containment_chamber'
          : camera.position.z > -26
          ? 'observation_corridor'
          : 'imagination_core';
      if (physicalRoom !== state.currentRoom) {
        state.syncRoomFromPosition(physicalRoom);
      }

      // Update Level (Animated Doors, Live CRT Screens, Flickering Lights, Dust)
      level.update(dt, elapsed, {
        airlockUnlocked,
        coreUnlocked,
        corridorLit,
        ventSolved: state.completedPuzzles.includes('puzzle_vent_card'),
        lightsOut: state.lighting === 'DARK' && physicalRoom !== 'observation_corridor',
        wallDrawingVisible: state.wallDrawingVisible,
        echoStatusLine: state.latestSubtitle || 'Entity is already inside.',
        isAlert: state.threatLevel >= 65,
        reducedMotion: state.settings.reducedMotion,
        flashingEffects: state.settings.flashingEffects,
      });

      // Update 3D Monster AI + Spatial Audio Cue + 3D Jumpscare Sync
      if (monster3d) {
        const isJumpscare = Boolean(state.activeJumpscare);
        if (isJumpscare) {
          const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
          monster3d.setJumpscareMode(true, camera.position, camDir);
        } else {
          monster3d.setJumpscareMode(false);
          const aiRes = monster3d.update(
            dt,
            elapsed,
            camera.position,
            noiseRadius,
            Date.now() < state.monsterDistractedUntil,
            airlockUnlocked,
            coreUnlocked,
            activeColliders
          );

          if (aiRes.distanceToPlayer < 12 && elapsed - lastMonsterCue > 4.5) {
            lastMonsterCue = elapsed;
            soundEngine.playSpatialMonsterCue(
              monster3d.group.position.x,
              monster3d.group.position.y,
              monster3d.group.position.z
            );
          }

          if (aiRes.caughtPlayer && elapsed - lastCatchTime > 6.0) {
            lastCatchTime = elapsed;
            state.triggerJumpscare('CLOSEUP', `${state.monsterProfile?.name || 'THE ENTITY'} CAUGHT YOU!`);
            state.executeGameAction({ type: 'REDUCE_STABILITY', value: 24 });
          }
        }
      }

      // Raycast interactable object (~4.2m comfortable reach)
      if (!uiBlockingRef.current) {
        raycaster.setFromCamera(centerNDC, camera);
        const hits = raycaster.intersectObjects(level.interactables, true);
        let found: RoomHotspot | null = null;
        if (hits.length > 0 && hits[0].distance < 4.5) {
          found = (hits[0].object.userData.hotspot as RoomHotspot) || null;
        }
        if (found?.id !== hoveredRef.current?.id) {
          hoveredRef.current = found;
          setHoveredHotspot(found);
        }
      }

      // Update Cinema Post-Processing Shader
      const corruptNow =
        Date.now() < state.cameraCorruptedUntil || Boolean(state.activeJumpscare) ? 1.0 : 0.0;
      cinemaPass.uniforms.uTime.value = elapsed;
      cinemaPass.uniforms.uCorrupt.value = corruptNow;
      cinemaPass.uniforms.uChromatic.value = state.threatLevel > 70 ? 0.0032 : 0.0014;

      composer.render();
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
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
  }, [settings.graphicsQuality, monsterSpriteUrl, monsterProfile]);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%', cursor: pointerLocked ? 'none' : 'grab' }}
      />

      {/* In-Universe Loading Screen */}
      {loadingPower && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 75,
            background: '#040507',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          <div className="font-display animate-flicker" style={{ fontSize: 40, color: '#38bdf8', letterSpacing: '0.24em' }}>
            RESTORING FACILITY POWER...
          </div>
          <div style={{ fontSize: 11, color: '#71717a', letterSpacing: '0.2em' }}>
            INITIALISING LAB-09 3D CONTAINMENT SECTORS ({settings.graphicsQuality} PRESET)
          </div>
        </div>
      )}

      {/* Center Reticle & Diegetic Interaction Label */}
      {!uiBlocking && !loadingPower && (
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
              width: hoveredHotspot ? 14 : 6,
              height: hoveredHotspot ? 14 : 6,
              borderRadius: '50%',
              border: hoveredHotspot ? '2px solid #38bdf8' : 'none',
              background: hoveredHotspot ? 'rgba(56,189,248,0.28)' : 'rgba(255,255,255,0.75)',
              boxShadow: hoveredHotspot ? '0 0 14px #38bdf8' : '0 0 6px rgba(0,0,0,0.9)',
              transition: 'all 0.14s ease',
            }}
          />

          {hoveredHotspot && (
            <div
              style={{
                padding: '6px 14px',
                background: 'rgba(4, 7, 11, 0.88)',
                border: '1px solid rgba(56, 189, 248, 0.55)',
                color: '#f4f4f5',
                fontSize: 12,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
                backdropFilter: 'blur(6px)',
              }}
            >
              <span style={{ color: '#38bdf8', fontWeight: 700, marginRight: 8 }}>[E / CLICK]</span>
              {hoveredHotspot.label}
            </div>
          )}
        </div>
      )}

      {/* Accessibility Click-to-Move Rail Mode Bar */}
      {settings.railMode && !uiBlocking && !loadingPower && (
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
            background: 'rgba(4, 6, 10, 0.82)',
            border: '1px solid rgba(56, 189, 248, 0.35)',
            padding: 10,
          }}
        >
          <div style={{ fontSize: 10, color: '#38bdf8', letterSpacing: '0.18em', marginBottom: 4 }}>
            RAIL VIEWPOINTS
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

      {/* Controls Hint */}
      {!uiBlocking && !pointerLocked && !loadingPower && (
        <div
          style={{
            position: 'fixed',
            bottom: 76,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 34,
            pointerEvents: 'none',
            fontSize: 11,
            letterSpacing: '0.13em',
            color: 'rgba(212, 212, 216, 0.78)',
            background: 'rgba(3, 5, 8, 0.68)',
            padding: '5px 14px',
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          CLICK TO LOOK • WASD MOVE • SHIFT SPRINT • C CROUCH • E INTERACT • ESC PAUSE
        </div>
      )}
    </div>
  );
};

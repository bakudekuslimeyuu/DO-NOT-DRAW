import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ROOMS, type RoomHotspot } from '../data/rooms';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../audio/soundEngine';

interface Room3DViewportProps {
  onSelectHotspot: (hotspot: RoomHotspot) => void;
  uiBlocking: boolean;
}

// Procedural industrial textures so rooms look rich & gritty with zero external fetch latency
function createTileTexture(baseColor: string, lineColor: string, hazard = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  // Grime noise
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.22})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }

  // Industrial tile seams
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, x);
    ctx.lineTo(512, x);
    ctx.stroke();
  }

  if (hazard) {
    ctx.fillStyle = 'rgba(185, 28, 28, 0.72)';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 22;
    for (let i = -512; i < 1024; i += 88) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 512, 512);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createCrtTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#030809';
  ctx.fillRect(0, 0, 512, 384);

  // Glowing red eyes peering at top
  ctx.fillStyle = '#ef4444';
  ctx.shadowColor = '#ef4444';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.ellipse(215, 62, 18, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(297, 62, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('INFRASTRUCTURE', 256, 140);
  ctx.font = 'bold 54px monospace';
  ctx.fillText('#674', 256, 200);

  ctx.fillStyle = '#ef4444';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('UNAUTHORIZED ACCESS', 256, 250);
  ctx.fillStyle = '#86efac';
  ctx.font = '16px monospace';
  ctx.fillText('Entity is already inside.', 256, 295);

  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export const Room3DViewport: React.FC<Room3DViewportProps> = ({
  onSelectHotspot,
  uiBlocking,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const currentRoom = useGameStore((s) => s.currentRoom);
  const lighting = useGameStore((s) => s.lighting);
  const completedPuzzles = useGameStore((s) => s.completedPuzzles);
  const unlockedRooms = useGameStore((s) => s.unlockedRooms);
  const monsterSpriteUrl = useGameStore((s) => s.monsterSpriteUrl);
  const monsterProfile = useGameStore((s) => s.monsterProfile);
  const monsterLocation = useGameStore((s) => s.monsterLocation);
  const settings = useGameStore((s) => s.settings);

  const [hoveredHotspot, setHoveredHotspot] = useState<RoomHotspot | null>(null);
  const [pointerLocked, setPointerLocked] = useState(false);

  const hoveredRef = useRef<RoomHotspot | null>(null);
  const uiBlockingRef = useRef(uiBlocking);
  const onSelectRef = useRef(onSelectHotspot);

  useEffect(() => {
    uiBlockingRef.current = uiBlocking;
    if (uiBlocking && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }, [uiBlocking]);

  useEffect(() => {
    onSelectRef.current = onSelectHotspot;
  }, [onSelectHotspot]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Scene, Camera, Renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040507);
    scene.fog = new THREE.FogExp2(0x050609, currentRoom === 'observation_corridor' ? 0.085 : 0.055);

    const camera = new THREE.PerspectiveCamera(
      70,
      container.clientWidth / container.clientHeight,
      0.1,
      60
    );
    camera.rotation.order = 'YXZ';

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Reusable Materials & Textures
    const floorTex = createTileTexture('#13161c', '#232833');
    floorTex.repeat.set(4, 4);
    const wallTex = createTileTexture('#161921', '#0e1015');
    wallTex.repeat.set(3, 2);
    const hazardTex = createTileTexture('#1a1012', '#261417', true);

    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.2 });
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85, metalness: 0.25 });
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x0c0e13, roughness: 0.9, metalness: 0.1 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.45, metalness: 0.75 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.55, metalness: 0.65 });

    // Ambient + Handheld Flashlight attached to camera
    const ambientIntensity =
      lighting === 'DARK' ? 0.08 : lighting === 'DIM' ? 0.24 : lighting === 'EMERGENCY_RED' ? 0.28 : 0.42;
    const ambient = new THREE.AmbientLight(0x88aacc, ambientIntensity);
    scene.add(ambient);

    const flashlight = new THREE.SpotLight(
      lighting === 'FLASHLIGHT' ? 0xfff4d6 : 0xbbe4ff,
      lighting === 'FLASHLIGHT' ? 4.8 : lighting === 'DARK' ? 1.15 : 1.85,
      lighting === 'FLASHLIGHT' ? 22 : 13,
      Math.PI / 5.2,
      0.55,
      1.3
    );
    flashlight.position.set(0, 0, 0);
    flashlight.target.position.set(0, 0, -4);
    camera.add(flashlight);
    camera.add(flashlight.target);
    scene.add(camera);

    // Interactive raycast meshes list
    const interactables: THREE.Object3D[] = [];
    const roomDef = ROOMS[currentRoom];
    const registerInteractive = (obj: THREE.Object3D, hotspotId: string) => {
      const spot = roomDef.hotspots.find((h) => h.id === hotspotId);
      if (!spot) return;
      obj.traverse((child) => {
        child.userData.hotspot = spot;
      });
      interactables.push(obj);
    };

    // Room bounds for walking collision
    let bounds = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
    let yaw = 0;
    let pitch = 0;

    // Animated lights/meshes references
    const animatedRings: THREE.Mesh[] = [];
    const flickerLights: THREE.PointLight[] = [];

    const addBoxRoom = (w: number, h: number, d: number) => {
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceilingMat);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.y = h;
      scene.add(ceil);

      const backWall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
      backWall.position.set(0, h / 2, -d / 2);
      scene.add(backWall);

      const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
      frontWall.rotation.y = Math.PI;
      frontWall.position.set(0, h / 2, d / 2);
      scene.add(frontWall);

      const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wallMat);
      leftWall.rotation.y = Math.PI / 2;
      leftWall.position.set(-w / 2, h / 2, 0);
      scene.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wallMat);
      rightWall.rotation.y = -Math.PI / 2;
      rightWall.position.set(w / 2, h / 2, 0);
      scene.add(rightWall);
    };

    // =========================================================================
    // BUILD 3D GEOMETRY PER ROOM
    // =========================================================================
    if (currentRoom === 'containment_chamber') {
      addBoxRoom(12, 4.2, 12);
      bounds = { minX: -4.8, maxX: 4.8, minZ: -4.6, maxZ: 4.8 };
      camera.position.set(0, 1.65, 3.6);
      yaw = 0;

      // Overhead cold cyan fluorescent light
      const mainLight = new THREE.PointLight(0x7dd3fc, lighting === 'DARK' ? 0.15 : 2.2, 15);
      mainLight.position.set(0, 3.85, 0);
      scene.add(mainLight);
      flickerLights.push(mainLight);

      // 1. Circular Airlock Bulkhead (West wall) + Red Hazard Floor
      const airlockGroup = new THREE.Group();
      const ringGeo = new THREE.TorusGeometry(1.55, 0.22, 16, 40);
      const airlockRing = new THREE.Mesh(ringGeo, steelMat);
      const doorDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.24, 32), darkMetalMat);
      doorDisc.rotation.x = Math.PI / 2;
      const unlocked = unlockedRooms.includes('observation_corridor');
      const statusRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.25, 0.06, 12, 32),
        new THREE.MeshBasicMaterial({ color: unlocked ? 0x4ade80 : 0xef4444 })
      );
      statusRing.position.z = 0.14;
      airlockGroup.add(airlockRing, doorDisc, statusRing);
      airlockGroup.rotation.y = Math.PI / 2;
      airlockGroup.position.set(-5.88, 1.85, -1.2);
      scene.add(airlockGroup);
      registerInteractive(airlockGroup, 'chamber_exit_door');

      const hazardZone = new THREE.Mesh(
        new THREE.CircleGeometry(2.3, 32),
        new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.7 })
      );
      hazardZone.rotation.x = -Math.PI / 2;
      hazardZone.position.set(-4.3, 0.02, -1.2);
      scene.add(hazardZone);

      const airlockLight = new THREE.PointLight(unlocked ? 0x4ade80 : 0xdc2626, 2.2, 7);
      airlockLight.position.set(-5.0, 3.3, -1.2);
      scene.add(airlockLight);

      // 2. Cracked Observation Window (North wall)
      const windowGroup = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.1, 0.2), steelMat);
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(4.8, 1.75),
        new THREE.MeshPhysicalMaterial({
          color: 0x0a1929,
          transparent: true,
          opacity: 0.45,
          roughness: 0.15,
          metalness: 0.2,
        })
      );
      glass.position.z = 0.12;
      windowGroup.add(frame, glass);
      windowGroup.position.set(0, 2.1, -5.92);
      scene.add(windowGroup);
      registerInteractive(windowGroup, 'observation_window');

      // 3. Lab Desk & Dr. Vance's Notes (Center North)
      const deskGroup = new THREE.Group();
      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.2), darkMetalMat);
      deskTop.position.y = 0.9;
      const legGeo = new THREE.BoxGeometry(0.12, 0.9, 0.12);
      [
        [-1.15, 0.45, -0.45],
        [1.15, 0.45, -0.45],
        [-1.15, 0.45, 0.45],
        [1.15, 0.45, 0.45],
      ].forEach(([lx, ly, lz]) => {
        const leg = new THREE.Mesh(legGeo, steelMat);
        leg.position.set(lx, ly, lz);
        deskGroup.add(leg);
      });
      const paper = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.02, 0.48),
        new THREE.MeshStandardMaterial({ color: 0xe4e4e7, emissive: 0x1e293b })
      );
      paper.position.set(0.15, 0.98, 0.1);
      paper.rotation.y = 0.22;
      deskGroup.add(deskTop, paper);
      deskGroup.position.set(0.4, 0, -2.5);
      scene.add(deskGroup);
      registerInteractive(deskGroup, 'scientific_notes');

      // 4. Broken Electrical Panel (South-West Wall)
      const panelGroup = new THREE.Group();
      const panelBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.3, 0.95), steelMat);
      const wire = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.03, 8, 20, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f })
      );
      wire.position.set(0.18, -0.15, 0);
      panelGroup.add(panelBox, wire);
      panelGroup.position.set(-5.86, 1.45, 2.8);
      scene.add(panelGroup);
      registerInteractive(panelGroup, 'electrical_panel');

      const sparkLight = new THREE.PointLight(0xf59e0b, 1.4, 4.5);
      sparkLight.position.set(-5.3, 1.5, 2.8);
      scene.add(sparkLight);
      flickerLights.push(sparkLight);

      // 5. Ventilation Shaft + Glinting Access Card (East Wall)
      const ventGroup = new THREE.Group();
      const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.25, 1.8), darkMetalMat);
      ventGroup.add(ventFrame);
      for (let i = -2; i <= 2; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 1.65), steelMat);
        slat.position.y = i * 0.22;
        ventGroup.add(slat);
      }
      if (!completedPuzzles.includes('puzzle_vent_card')) {
        const card = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.2, 0.34),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        card.position.set(-0.08, -0.25, 0.1);
        ventGroup.add(card);
        const cardGlow = new THREE.PointLight(0x38bdf8, 1.5, 4);
        cardGlow.position.set(-0.4, -0.2, 0.1);
        ventGroup.add(cardGlow);
      }
      ventGroup.position.set(5.86, 1.15, -0.6);
      scene.add(ventGroup);
      registerInteractive(ventGroup, 'vent_grille');
    } else if (currentRoom === 'observation_corridor') {
      addBoxRoom(6.4, 4.0, 22);
      bounds = { minX: -2.2, maxX: 2.2, minZ: -9.6, maxZ: 9.6 };
      camera.position.set(0, 1.65, 8.6);
      yaw = 0;

      const corridorLit = lighting !== 'DARK';
      [-6, 0, 6].forEach((zPos) => {
        const bulb = new THREE.PointLight(0x38bdf8, corridorLit ? 1.8 : 0.12, 10);
        bulb.position.set(0, 3.7, zPos);
        scene.add(bulb);
        flickerLights.push(bulb);
      });

      // Breaker Box (West wall)
      const breaker = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.15, 0.85), steelMat);
      const lever = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.35, 0.18),
        new THREE.MeshBasicMaterial({
          color: completedPuzzles.includes('puzzle_dark_corridor') ? 0x4ade80 : 0xf59e0b,
        })
      );
      lever.position.set(0.16, 0.1, 0);
      breaker.add(box, lever);
      breaker.position.set(-3.06, 1.5, 4.2);
      scene.add(breaker);
      registerInteractive(breaker, 'breaker_box');

      // Pitch-black shadow trigger zone in center corridor
      const shadowZone = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 2.6, 2.2),
        new THREE.MeshBasicMaterial({ color: 0x09090b, transparent: true, opacity: corridorLit ? 0.08 : 0.35 })
      );
      shadowZone.position.set(0, 1.4, -0.5);
      scene.add(shadowZone);
      registerInteractive(shadowZone, 'corridor_darkness');

      // Staff Storage Lockers (East wall)
      const lockers = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.35, 0.9), steelMat);
        l.position.set(0, 1.18, (i - 1) * 0.96);
        lockers.add(l);
      }
      lockers.position.set(2.8, 0, -2.5);
      scene.add(lockers);
      registerInteractive(lockers, 'storage_lockers');

      // CCTV Camera (East wall high)
      const camGroup = new THREE.Group();
      const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.32), darkMetalMat);
      const redLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.06),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      redLed.position.set(-0.28, 0.04, 0.08);
      camGroup.add(camBody, redLed);
      camGroup.position.set(2.85, 3.15, -5.8);
      scene.add(camGroup);
      registerInteractive(camGroup, 'security_camera');

      // Blast Door to Imagination Core (North end)
      const coreDoor = new THREE.Group();
      const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.1, 0.3), darkMetalMat);
      const doorFrame = new THREE.Mesh(
        new THREE.BoxGeometry(3.1, 3.3, 0.2),
        new THREE.MeshBasicMaterial({
          color: unlockedRooms.includes('imagination_core') ? 0x4ade80 : 0xef4444,
        })
      );
      doorFrame.position.z = -0.06;
      coreDoor.add(doorFrame, doorMesh);
      coreDoor.position.set(0, 1.6, -10.82);
      scene.add(coreDoor);
      registerInteractive(coreDoor, 'corridor_to_core');

      // Return Door (South end)
      const backDoor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.8, 0.25), steelMat);
      backDoor.position.set(0, 1.45, 10.85);
      scene.add(backDoor);
      registerInteractive(backDoor, 'corridor_back');
    } else {
      // IMAGINATION CORE
      addBoxRoom(14, 5.2, 14);
      bounds = { minX: -5.8, maxX: 5.8, minZ: -5.8, maxZ: 5.8 };
      camera.position.set(0, 1.7, 5.0);
      yaw = 0;

      const coreRed = new THREE.PointLight(0xdc2626, 3.2, 18);
      coreRed.position.set(0, 4.4, -1.2);
      scene.add(coreRed);
      flickerLights.push(coreRed);

      // Central Containment Reactor Column
      const reactor = new THREE.Group();
      const glassTube = new THREE.Mesh(
        new THREE.CylinderGeometry(1.35, 1.35, 4.6, 24),
        new THREE.MeshPhysicalMaterial({
          color: 0x38bdf8,
          emissive: 0x7f1d1d,
          transparent: true,
          opacity: 0.35,
          roughness: 0.1,
        })
      );
      glassTube.position.y = 2.3;
      const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(1.75, 0.08, 12, 40),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      ring1.position.y = 1.6;
      ring1.rotation.x = Math.PI / 2;
      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(1.9, 0.07, 12, 40),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      ring2.position.y = 2.8;
      ring2.rotation.x = Math.PI / 2.4;
      animatedRings.push(ring1, ring2);
      reactor.add(glassTube, ring1, ring2);
      reactor.position.set(0, 0, -1.5);
      scene.add(reactor);
      registerInteractive(reactor, 'containment_clamps');

      // ECHO Mainframe CRT Console (West)
      const echoDesk = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 1.1), darkMetalMat);
      base.position.y = 0.55;
      const monitor = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.1, 0.8), steelMat);
      monitor.position.set(0, 1.65, -0.1);
      const crtScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.25, 0.88),
        new THREE.MeshBasicMaterial({ map: createCrtTexture() })
      );
      crtScreen.position.set(0, 1.65, 0.32);
      echoDesk.add(base, monitor, crtScreen);
      echoDesk.position.set(-4.3, 0, -2.0);
      echoDesk.rotation.y = Math.PI / 4;
      scene.add(echoDesk);
      registerInteractive(echoDesk, 'echo_core_terminal');

      const crtGlow = new THREE.PointLight(0x4ade80, 2.0, 6);
      crtGlow.position.set(-3.8, 1.9, -1.5);
      scene.add(crtGlow);

      // Emergency Surface Exit Hatch (East)
      const exitHatch = new THREE.Group();
      const hatchDoor = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.2, 2.5), darkMetalMat);
      const hatchFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 3.5, 2.8),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      exitHatch.add(hatchFrame, hatchDoor);
      exitHatch.position.set(6.82, 1.75, -1.5);
      scene.add(exitHatch);
      registerInteractive(exitHatch, 'final_exit_airlock');

      // Return Door (South)
      const backDoor = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.8, 0.25), steelMat);
      backDoor.position.set(0, 1.45, 6.85);
      scene.add(backDoor);
      registerInteractive(backDoor, 'core_back');
    }

    // =========================================================================
    // PLAYER'S ACTUAL DRAWN MONSTER AS A 3D STALKING ENTITY
    // =========================================================================
    let monsterMesh: THREE.Mesh | null = null;
    let monsterBaseY = 1.65;
    if (monsterSpriteUrl) {
      const loader = new THREE.TextureLoader();
      const tex = loader.load(monsterSpriteUrl);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        side: THREE.DoubleSide,
        opacity: monsterLocation === currentRoom ? 0.94 : 0.48,
      });
      monsterMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), mat);

      if (monsterLocation === currentRoom) {
        monsterMesh.position.set(currentRoom === 'observation_corridor' ? 0 : 2.2, 1.55, -3.5);
      } else if (currentRoom === 'containment_chamber') {
        // Watching right behind the observation window!
        monsterMesh.position.set(0, 2.05, -5.65);
        monsterBaseY = 2.05;
      } else {
        monsterMesh.visible = false;
      }

      const glowHex = parseInt((monsterProfile?.visualEffects.glowColor || '#dc2626').replace('#', ''), 16);
      const mLight = new THREE.PointLight(glowHex, 2.0, 6);
      mLight.position.set(0, 0.2, 0.6);
      monsterMesh.add(mLight);
      scene.add(monsterMesh);
    }

    // =========================================================================
    // CONTROLS: WASD / ARROWS + POINTER LOCK OR DRAG-TO-LOOK + RAYCAST INTERACT
    // =========================================================================
    const keys: Record<string, boolean> = {};
    let isDragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if (uiBlockingRef.current) return;
      keys[e.code] = true;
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
      if (document.pointerLockElement === renderer.domElement) {
        yaw -= e.movementX * 0.0022;
        pitch = Math.max(-1.05, Math.min(1.05, pitch - e.movementY * 0.0022));
      } else if (isDragging) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        yaw -= dx * 0.004;
        pitch = Math.max(-1.05, Math.min(1.05, pitch - dy * 0.004));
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
          // Fallback to drag-to-look seamlessly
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
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('resize', onResize);

    // =========================================================================
    // 60FPS ANIMATION LOOP
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const centerNDC = new THREE.Vector2(0, 0);
    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      // Apply camera orientation
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;

      // WASD / Arrow movement
      if (!uiBlockingRef.current) {
        const speed = 3.6 * dt;
        const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
        const move = new THREE.Vector3();

        if (keys['KeyW'] || keys['ArrowUp']) move.add(forward);
        if (keys['KeyS'] || keys['ArrowDown']) move.sub(forward);
        if (keys['KeyD'] || keys['ArrowRight']) move.add(right);
        if (keys['KeyA'] || keys['ArrowLeft']) move.sub(right);

        if (move.lengthSq() > 0) {
          move.normalize().multiplyScalar(speed);
          camera.position.x = Math.max(bounds.minX, Math.min(bounds.maxX, camera.position.x + move.x));
          camera.position.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, camera.position.z + move.z));
          if (!settings.reducedMotion) {
            camera.position.y = 1.65 + Math.sin(elapsed * 9.5) * 0.045;
          }
        } else {
          camera.position.y += (1.65 - camera.position.y) * 0.1;
        }
      }

      // Animate reactor rings & eerie fluorescent flicker
      animatedRings.forEach((ring, i) => {
        ring.rotation.z += dt * (i === 0 ? 0.9 : -1.3);
        ring.rotation.y += dt * 0.4;
      });
      if (!settings.reducedMotion && settings.flashingEffects) {
        flickerLights.forEach((lt, idx) => {
          if (Math.sin(elapsed * 17 + idx * 3.1) > 0.96) {
            lt.intensity *= 0.65;
          }
        });
      }

      // Animate player's 3D drawn monster
      if (monsterMesh && monsterMesh.visible) {
        monsterMesh.lookAt(camera.position.x, monsterMesh.position.y, camera.position.z);
        if (!settings.reducedMotion) {
          monsterMesh.position.y = monsterBaseY + Math.sin(elapsed * 2.4) * 0.08;
        }
      }

      // Center-screen raycasting for diegetic interaction prompt
      if (!uiBlockingRef.current) {
        raycaster.setFromCamera(centerNDC, camera);
        const hits = raycaster.intersectObjects(interactables, true);
        let found: RoomHotspot | null = null;
        if (hits.length > 0 && hits[0].distance < 9.5) {
          found = (hits[0].object.userData.hotspot as RoomHotspot) || null;
        }
        if (found?.id !== hoveredRef.current?.id) {
          hoveredRef.current = found;
          setHoveredHotspot(found);
        }
      }

      renderer.render(scene, camera);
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
      renderer.dispose();
    };
  }, [currentRoom, lighting, completedPuzzles, unlockedRooms, monsterSpriteUrl, monsterLocation, settings.reducedMotion, settings.flashingEffects]);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%', cursor: pointerLocked ? 'none' : 'grab' }} />

      {/* Minimal Center Reticle */}
      {!uiBlocking && (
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

      {/* Subtle First-Person Controls Hint (Bottom Center above Dock) */}
      {!uiBlocking && !pointerLocked && (
        <div
          style={{
            position: 'fixed',
            bottom: 76,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 34,
            pointerEvents: 'none',
            fontSize: 11,
            letterSpacing: '0.14em',
            color: 'rgba(212, 212, 216, 0.72)',
            background: 'rgba(3, 5, 8, 0.65)',
            padding: '5px 14px',
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          CLICK SCENE TO LOOK AROUND (ESC TO RELEASE) • WASD TO WALK • LOOK & PRESS E TO INTERACT
        </div>
      )}
    </div>
  );
};

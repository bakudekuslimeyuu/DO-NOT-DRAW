import * as THREE from 'three';
import { ROOMS, type RoomHotspot } from '../data/rooms';
import type { RoomId } from '../../shared/types';
import {
  createSteelWallPBR,
  createLabFloorPBR,
  createHazardFloorTexture,
  createSignDecalTexture,
} from './textures';
import { createLiveCrtScreen, type LiveCrtController } from './crtScreen';

export interface RailViewpoint {
  id: string;
  label: string;
  room: RoomId;
  pos: [number, number, number];
  yaw: number;
  pitch: number;
}

export const HIDING_SPOTS = [
  { id: 'hide_chamber_crate', label: 'Chamber crate', room: 'containment_chamber', x: -2, z: 2.3, height: 1.25 },
  { id: 'hide_airlock_closet', label: 'Airlock closet', room: 'containment_chamber', x: 2.4, z: -3.2, height: 2.2 },
  { id: 'hide_corridor_closet', label: 'Service closet', room: 'observation_corridor', x: 2, z: -10.4, height: 2.2 },
  { id: 'hide_corridor_box', label: 'Supply box', room: 'observation_corridor', x: 2, z: -19.8, height: 1.25 },
  { id: 'hide_core_closet', label: 'Core closet', room: 'imagination_core', x: -2.4, z: -29.6, height: 2.2 },
  { id: 'hide_core_crate', label: 'Exit crate', room: 'imagination_core', x: 4.6, z: -33.8, height: 1.25 },
] as const;

export const RAIL_VIEWPOINTS: RailViewpoint[] = [
  { id: 'vp_chamber_spawn', label: 'Chamber Center', room: 'containment_chamber', pos: [0, 1.65, 3.6], yaw: 0, pitch: 0 },
  { id: 'vp_chamber_vent', label: 'Vent Grille', room: 'containment_chamber', pos: [3.2, 1.5, 2.2], yaw: -Math.PI / 2, pitch: -0.15 },
  { id: 'vp_chamber_airlock', label: 'Airlock Door', room: 'containment_chamber', pos: [0, 1.65, -2.5], yaw: 0, pitch: 0 },
  { id: 'vp_corridor_breaker', label: 'Backup Generator', room: 'observation_corridor', pos: [-0.4, 1.65, -11.5], yaw: Math.PI / 2, pitch: 0 },
  { id: 'vp_corridor_lockers', label: 'Storage Lockers', room: 'observation_corridor', pos: [0, 1.65, -15.5], yaw: -Math.PI / 2, pitch: 0 },
  { id: 'vp_core_center', label: 'Imagination Core', room: 'imagination_core', pos: [0, 1.7, -28.5], yaw: 0, pitch: 0 },
  { id: 'vp_exit', label: 'Escape Hatch', room: 'imagination_core', pos: [5.8, 1.65, -33], yaw: -Math.PI / 2, pitch: 0 },
  ...HIDING_SPOTS.map((spot): RailViewpoint => ({
    id: spot.id, label: spot.label, room: spot.room, pos: [spot.x, 1.65, spot.z + 1.45], yaw: 0, pitch: 0,
  })),
];

export interface BuiltLevel {
  interactables: THREE.Object3D[];
  staticColliders: THREE.Box3[];
  airlockCollider: THREE.Box3;
  coreDoorCollider: THREE.Box3;
  crtControllers: LiveCrtController[];
  update: (
    dt: number,
    elapsed: number,
    opts: {
      airlockUnlocked: boolean;
      coreUnlocked: boolean;
      corridorLit: boolean;
      ventSolved: boolean;
      lightsOut: boolean;
      wallDrawingVisible: boolean;
      echoStatusLine: string;
      isAlert: boolean;
      reducedMotion: boolean;
      flashingEffects: boolean;
    }
  ) => void;
  setWallDrawingTexture: (spriteUrl: string) => void;
  dispose: () => void;
}

export function buildLab09Level(
  scene: THREE.Scene,
  graphicsQuality: 'LOW' | 'MEDIUM' | 'HIGH'
): BuiltLevel {
  const interactables: THREE.Object3D[] = [];
  const staticColliders: THREE.Box3[] = [];
  const crtControllers: LiveCrtController[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const registerHotspot = (obj: THREE.Object3D, room: RoomId, hotspotId: string, focusPos?: THREE.Vector3) => {
    const spot = ROOMS[room].hotspots.find((h) => h.id === hotspotId);
    if (!spot) return;
    obj.traverse((child) => {
      child.userData.hotspot = spot;
      if (focusPos) child.userData.focusPos = focusPos;
    });
    interactables.push(obj);
  };

  const addCollider = (minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number) => {
    staticColliders.push(new THREE.Box3(new THREE.Vector3(minX, minY, minZ), new THREE.Vector3(maxX, maxY, maxZ)));
  };

  // Shared PBR Materials
  const wallPBR = createSteelWallPBR(4, 2);
  const floorPBR = createLabFloorPBR(6, 6);
  const corrFloorPBR = createLabFloorPBR(2, 10);
  const hazardTex = createHazardFloorTexture();

  [
    wallPBR.map, wallPBR.normalMap, wallPBR.roughnessMap,
    floorPBR.map, floorPBR.normalMap, floorPBR.roughnessMap,
    corrFloorPBR.map, corrFloorPBR.normalMap, corrFloorPBR.roughnessMap,
    hazardTex,
  ].forEach((t) => disposables.push(t));

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallPBR.map,
    normalMap: wallPBR.normalMap,
    roughnessMap: wallPBR.roughnessMap,
    roughness: 0.78,
    metalness: 0.45,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorPBR.map,
    normalMap: floorPBR.normalMap,
    roughnessMap: floorPBR.roughnessMap,
    roughness: 0.72,
    metalness: 0.28,
  });
  const corrFloorMat = new THREE.MeshStandardMaterial({
    map: corrFloorPBR.map,
    normalMap: corrFloorPBR.normalMap,
    roughnessMap: corrFloorPBR.roughnessMap,
    roughness: 0.75,
    metalness: 0.25,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.9, metalness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x626770, roughness: 0.45, metalness: 0.72 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x3b3f47, roughness: 0.55, metalness: 0.65 });
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x454952, roughness: 0.58, metalness: 0.75 });
  const propCrateMat = new THREE.MeshStandardMaterial({ color: 0x52565e, roughness: 0.82, metalness: 0.18 });
  const cyanTubeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f5,
    emissive: 0xe4e4e7,
    emissiveIntensity: 2.0,
  });
  const redLampMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xdc2626,
    emissiveIntensity: 3.2,
  });

  [wallMat, floorMat, corrFloorMat, ceilingMat, steelMat, darkMetalMat, trussMat, propCrateMat, cyanTubeMat, redLampMat].forEach((m) =>
    disposables.push(m)
  );

  const castShadow = graphicsQuality !== 'LOW';

  const addWall = (w: number, h: number, d: number, x: number, y: number, z: number, collide = true) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (collide) {
      addCollider(x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2);
    }
    return mesh;
  };

  const addTruss = (width: number, y: number, z: number) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(width, 0.26, 0.26), trussMat);
    beam.position.set(0, y, z);
    scene.add(beam);
  };

  const addVolumetricCone = (x: number, y: number, z: number, color: number, radius = 1.6, height = 3.2) => {
    if (graphicsQuality === 'LOW') return null;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.055,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    cone.position.set(x, y - height / 2, z);
    scene.add(cone);
    return cone;
  };

  // =========================================================================
  // AREA 1: THE CONTAINMENT CHAMBER (z: +6 to -6, x: -6 to +6, h: 4.4)
  // =========================================================================
  const chFloor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), floorMat);
  chFloor.rotation.x = -Math.PI / 2;
  chFloor.receiveShadow = true;
  scene.add(chFloor);

  const chCeil = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), ceilingMat);
  chCeil.rotation.x = Math.PI / 2;
  chCeil.position.y = 4.4;
  scene.add(chCeil);

  // Outer walls of Containment Chamber
  addWall(12, 4.4, 0.4, 0, 2.2, 6.0); // South wall
  addWall(0.4, 4.4, 12, -6.0, 2.2, 0); // West wall
  // East wall split around Observation Window (z: -3 to +2)
  addWall(0.4, 4.4, 4.0, 6.0, 2.2, 4.0);
  addWall(0.4, 4.4, 3.0, 6.0, 2.2, -4.5);
  addWall(0.4, 1.3, 5.0, 6.0, 0.65, -0.5);
  addWall(0.4, 1.1, 5.0, 6.0, 3.85, -0.5);
  // Dark Observation Alcove behind East window (where Monster starts!)
  addWall(0.4, 4.4, 5.4, 9.2, 2.2, -0.5, false);
  addWall(3.4, 4.4, 0.4, 7.6, 2.2, -3.1, false);
  addWall(3.4, 4.4, 0.4, 7.6, 2.2, 2.1, false);
  const alcoveFloor = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.4), floorMat);
  alcoveFloor.rotation.x = -Math.PI / 2;
  alcoveFloor.position.set(7.6, 0, -0.5);
  scene.add(alcoveFloor);

  // Dramatic overhead spotlight inside the Observation Alcove so the 3D Soaker is clearly visible through the glass
  const alcoveLight = new THREE.PointLight(0xe4e4e7, 24, 9, 1.4);
  alcoveLight.position.set(7.2, 3.6, -0.5);
  scene.add(alcoveLight);

  // North wall split around Circular Airlock Door (x: -1.8 to +1.8)
  addWall(4.2, 4.4, 0.4, -3.9, 2.2, -6.0);
  addWall(4.2, 4.4, 0.4, 3.9, 2.2, -6.0);
  addWall(3.6, 1.0, 0.4, 0, 3.9, -6.0);

  // Overhead steel trusses
  [-3.5, 0, 3.5].forEach((z) => addTruss(11.6, 4.15, z));

  // Chamber Lighting (Real practical hanging fluorescent island + Red caged emergency lamp)
  const chTube = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.18), cyanTubeMat);
  chTube.position.set(0, 4.28, 0.5);
  scene.add(chTube);
  const chMainLight = new THREE.PointLight(0xf1f5f9, 26, 16, 1.5);
  chMainLight.position.set(0, 3.85, 0.5);
  chMainLight.castShadow = castShadow;
  scene.add(chMainLight);
  addVolumetricCone(0, 4.2, 0.5, 0xe4e4e7, 2.2, 3.6);

  const airlockRedLamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.25), redLampMat);
  airlockRedLamp.position.set(0, 3.62, -5.7);
  scene.add(airlockRedLamp);
  const airlockRedLight = new THREE.PointLight(0xdc2626, 18, 10, 1.6);
  airlockRedLight.position.set(0, 3.35, -5.1);
  scene.add(airlockRedLight);

  // Grounded Industrial Props in Chamber (Gurney cot, stacked crates, steel drums, chair)
  const gurney = new THREE.Group();
  const gMat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 0.85), propCrateMat);
  gMat.position.y = 0.82;
  gurney.add(gMat);
  [[-0.88, -0.35], [0.88, -0.35], [-0.88, 0.35], [0.88, 0.35]].forEach(([gx, gz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.82, 8), steelMat);
    leg.position.set(gx, 0.41, gz);
    gurney.add(leg);
  });
  gurney.position.set(-3.9, 0, 4.4);
  gurney.rotation.y = 0.22;
  scene.add(gurney);
  addCollider(-5.0, 0, 3.8, -2.8, 1.0, 5.0);

  const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), propCrateMat);
  crate1.position.set(4.5, 0.475, -4.4);
  const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72), propCrateMat);
  crate2.position.set(4.4, 1.31, -4.3);
  crate2.rotation.y = 0.35;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 16), darkMetalMat);
  barrel.position.set(3.3, 0.525, -4.8);
  scene.add(crate1, crate2, barrel);
  addCollider(2.9, 0, -5.3, 5.1, 1.7, -3.8);

  // Red "KEEP CLEAR" Hazard Floor Circle in front of Airlock
  const hazardCircle = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 4.4),
    new THREE.MeshStandardMaterial({ map: hazardTex, transparent: true, roughness: 0.78 })
  );
  hazardCircle.rotation.x = -Math.PI / 2;
  hazardCircle.position.set(0, 0.015, -3.7);
  scene.add(hazardCircle);

  // Animated Circular Airlock Door (North wall at z = -6.0)
  const airlockGroup = new THREE.Group();
  const airlockRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.24, 16, 36), steelMat);
  const airlockDoorLeaf = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.28, 32), darkMetalMat);
  airlockDoorLeaf.rotation.x = Math.PI / 2;
  const airlockStatusMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const airlockStatusRing = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.06, 12, 32), airlockStatusMat);
  airlockStatusRing.position.z = 0.16;
  const airlockBar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.34), steelMat);
  airlockDoorLeaf.add(airlockBar);
  airlockGroup.add(airlockRing, airlockDoorLeaf, airlockStatusRing);
  airlockGroup.position.set(0, 1.75, -5.92);
  scene.add(airlockGroup);
  registerHotspot(airlockGroup, 'containment_chamber', 'chamber_exit_door');

  // Airlock Sign Decal
  const airlockSignTex = createSignDecalTexture('AIRLOCK', 'PRESSURISATION HAZARD', '#dc2626');
  disposables.push(airlockSignTex);
  const airlockSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.7),
    new THREE.MeshStandardMaterial({ map: airlockSignTex, roughness: 0.65 })
  );
  airlockSign.position.set(2.55, 2.35, -5.78);
  scene.add(airlockSign);

  const airlockCollider = new THREE.Box3(new THREE.Vector3(-1.85, 0, -6.3), new THREE.Vector3(1.85, 3.6, -5.6));

  // Damaged In-World Live CRT Terminal (West-North corner)
  const chamberCrt = createLiveCrtScreen('INFRASTRUCTURE');
  crtControllers.push(chamberCrt);
  const termGroup = new THREE.Group();
  const termDesk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.9), darkMetalMat);
  termDesk.position.y = 0.475;
  const termMonitor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.65), steelMat);
  termMonitor.position.set(0, 1.38, -0.05);
  const termScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.68), chamberCrt.material);
  termScreen.position.set(0, 1.38, 0.285);
  termGroup.add(termDesk, termMonitor, termScreen);
  termGroup.position.set(-4.3, 0, -4.1);
  termGroup.rotation.y = Math.PI / 5;
  scene.add(termGroup);
  addCollider(-5.1, 0, -4.9, -3.5, 2.0, -3.3);
  registerHotspot(termGroup, 'containment_chamber', 'scientific_notes', new THREE.Vector3(-3.4, 1.45, -2.9));

  // Lab Desk with Dr. Vance's Notes
  const deskGroup = new THREE.Group();
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 1.05), darkMetalMat);
  deskTop.position.y = 0.88;
  const notesSheet = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.02, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xe4e4e7, emissive: 0x1e293b })
  );
  notesSheet.position.set(0.1, 0.95, 0);
  notesSheet.rotation.y = 0.24;
  deskGroup.add(deskTop, notesSheet);
  deskGroup.position.set(1.8, 0, 1.5);
  scene.add(deskGroup);
  addCollider(0.65, 0, 0.9, 2.95, 1.1, 2.1);
  registerHotspot(deskGroup, 'containment_chamber', 'scientific_notes');

  // Broken Electrical Panel (West wall)
  const panelGroup = new THREE.Group();
  const panelBody = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.3, 0.9), steelMat);
  const copperWire = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.03, 8, 18, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f })
  );
  copperWire.position.set(0.16, -0.1, 0);
  panelGroup.add(panelBody, copperWire);
  panelGroup.position.set(-5.78, 1.5, 2.2);
  scene.add(panelGroup);
  const sparkLight = new THREE.PointLight(0xf59e0b, 1.6, 5);
  sparkLight.position.set(-5.2, 1.5, 2.2);
  scene.add(sparkLight);
  registerHotspot(panelGroup, 'containment_chamber', 'electrical_panel');

  // Ventilation Grille + Glinting Access Card (East wall south of window)
  const ventGroup = new THREE.Group();
  const ventBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 1.65), darkMetalMat);
  ventGroup.add(ventBack);
  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 1.5), steelMat);
    slat.position.y = i * 0.2;
    ventGroup.add(slat);
  }
  const key = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.6 });
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.023, 8, 16), brass);
  bow.rotation.y = Math.PI / 2;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.23), brass);
  shaft.position.z = 0.17;
  const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.04), brass);
  tooth.position.set(0, -0.035, 0.26);
  key.add(bow, shaft, tooth);
  key.position.set(-0.18, -0.25, 0.05);
  const keyGlow = new THREE.PointLight(0xfbbf24, 3.5, 3.2, 1.6);
  keyGlow.position.set(-0.45, -0.2, 0.15);
  ventGroup.add(key, keyGlow);
  ventGroup.position.set(5.76, 1.15, 3.2);
  scene.add(ventGroup);
  registerHotspot(ventGroup, 'containment_chamber', 'vent_grille');

  // Observation Window Glass (East wall looking into Monster Alcove)
  const obsWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.9, 2.0),
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1f33,
      transparent: true,
      opacity: 0.35,
      roughness: 0.12,
      metalness: 0.1,
    })
  );
  obsWindow.rotation.y = -Math.PI / 2;
  obsWindow.position.set(5.9, 2.3, -0.5);
  scene.add(obsWindow);
  registerHotspot(obsWindow, 'containment_chamber', 'observation_window');

  // Wall Drawing Horror Event Decal (hidden until WALL_DRAWING event triggers)
  const wallDecalMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const wallDecalMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), wallDecalMat);
  wallDecalMesh.rotation.y = Math.PI / 2;
  wallDecalMesh.position.set(-5.76, 2.1, -0.8);
  scene.add(wallDecalMesh);

  // =========================================================================
  // AREA 2: THE OBSERVATION CORRIDOR (z: -6 to -26, x: -2.8 to +2.8, h: 3.8)
  // =========================================================================
  const corrFloor = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 20), corrFloorMat);
  corrFloor.rotation.x = -Math.PI / 2;
  corrFloor.position.set(0, 0, -16);
  corrFloor.receiveShadow = true;
  scene.add(corrFloor);

  const corrCeil = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 20), ceilingMat);
  corrCeil.rotation.x = Math.PI / 2;
  corrCeil.position.set(0, 3.8, -16);
  scene.add(corrCeil);

  addWall(0.4, 3.8, 20, -2.8, 1.9, -16); // West corridor wall
  addWall(0.4, 3.8, 20, 2.8, 1.9, -16);  // East corridor wall

  // Corridor trusses & flickering practical island lights (darkness between them)
  const corrLights: THREE.PointLight[] = [];
  [-10, -16, -22].forEach((z) => {
    addTruss(5.4, 3.6, z);
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.14), cyanTubeMat);
    tube.position.set(0, 3.68, z);
    scene.add(tube);
    const lt = new THREE.PointLight(0xe4e4e7, 0.8, 11, 1.5);
    lt.position.set(0, 3.4, z);
    scene.add(lt);
    corrLights.push(lt);
    addVolumetricCone(0, 3.65, z, 0xe4e4e7, 1.4, 3.2);
  });

  // Grounded corridor crates & barrel props
  const corrCrate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), propCrateMat);
  corrCrate.position.set(-2.0, 0.4, -18.5);
  const corrBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 14), darkMetalMat);
  corrBarrel.position.set(-1.9, 0.475, -19.6);
  scene.add(corrCrate, corrBarrel);
  addCollider(-2.5, 0, -20.1, -1.5, 1.0, -18.0);

  // Auxiliary Breaker Box (West wall)
  const breakerGroup = new THREE.Group();
  const breakerBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.1, 0.8), steelMat);
  const breakerLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const breakerLed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.16), breakerLedMat);
  breakerLed.position.set(0.14, 0.08, 0);
  breakerGroup.add(breakerBox, breakerLed);
  breakerGroup.position.set(-2.56, 1.5, -11.5);
  scene.add(breakerGroup);
  registerHotspot(breakerGroup, 'observation_corridor', 'breaker_box');

  // Storage Lockers (East wall)
  const lockersGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const locker = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.3, 0.88), steelMat);
    locker.position.set(0, 1.15, (i - 1) * 0.94);
    lockersGroup.add(locker);
  }
  lockersGroup.position.set(2.25, 0, -15.5);
  scene.add(lockersGroup);
  addCollider(1.85, 0, -17.0, 2.7, 2.4, -14.0);
  registerHotspot(lockersGroup, 'observation_corridor', 'storage_lockers');

  // Rotating Security CCTV Camera (East wall high)
  const cctvPivot = new THREE.Group();
  const cctvBody = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.28), darkMetalMat);
  const cctvLed = new THREE.Mesh(new THREE.SphereGeometry(0.05), redLampMat);
  cctvLed.position.set(-0.24, 0.04, 0.08);
  cctvPivot.add(cctvBody, cctvLed);
  cctvPivot.position.set(2.45, 3.1, -19.5);
  scene.add(cctvPivot);
  registerHotspot(cctvPivot, 'observation_corridor', 'security_camera');

  // Animated Double-Leaf Core Blast Door at z = -26
  const coreDoorLeft = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.2, 0.34), darkMetalMat);
  coreDoorLeft.position.set(-0.76, 1.6, -26.0);
  const coreDoorRight = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.2, 0.34), darkMetalMat);
  coreDoorRight.position.set(0.76, 1.6, -26.0);
  const coreDoorGroup = new THREE.Group();
  coreDoorGroup.add(coreDoorLeft, coreDoorRight);
  scene.add(coreDoorGroup);
  registerHotspot(coreDoorGroup, 'observation_corridor', 'corridor_to_core');

  const coreDoorCollider = new THREE.Box3(new THREE.Vector3(-2.6, 0, -26.3), new THREE.Vector3(2.6, 3.6, -25.6));

  // =========================================================================
  // AREA 3: THE IMAGINATION CORE (z: -26 to -40, x: -7 to +7, h: 6.0)
  // =========================================================================
  const coreFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
  coreFloor.rotation.x = -Math.PI / 2;
  coreFloor.position.set(0, 0, -33);
  coreFloor.receiveShadow = true;
  scene.add(coreFloor);

  const coreCeil = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), ceilingMat);
  coreCeil.rotation.x = Math.PI / 2;
  coreCeil.position.set(0, 6.0, -33);
  scene.add(coreCeil);

  // Core walls (South wall split around z = -26 corridor opening)
  addWall(4.6, 6.0, 0.4, -4.7, 3.0, -26.0);
  addWall(4.6, 6.0, 0.4, 4.7, 3.0, -26.0);
  addWall(4.8, 2.6, 0.4, 0, 4.7, -26.0);
  addWall(14, 6.0, 0.4, 0, 3.0, -40.0); // North wall
  addWall(0.4, 6.0, 14, -7.0, 3.0, -33.0); // West wall
  addWall(0.4, 6.0, 14, 7.0, 3.0, -33.0);  // East wall

  [-29.5, -33.0, -36.5].forEach((z) => addTruss(13.6, 5.65, z));

  const coreRedLight = new THREE.PointLight(0xdc2626, 3.6, 20);
  coreRedLight.position.set(0, 5.1, -33.0);
  scene.add(coreRedLight);
  addVolumetricCone(0, 5.5, -33.0, 0xdc2626, 2.8, 5.0);

  // Central Containment Pillar & Rotating Energy Rings
  const reactorGroup = new THREE.Group();
  const reactorGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.4, 5.6, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x7f1d1d,
      transparent: true,
      opacity: 0.36,
      roughness: 0.1,
    })
  );
  reactorGlass.position.y = 2.8;
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.08, 12, 36), redLampMat);
  ringA.position.y = 2.0;
  ringA.rotation.x = Math.PI / 2;
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.07, 12, 36), cyanTubeMat);
  ringB.position.y = 3.4;
  ringB.rotation.x = Math.PI / 2.3;
  reactorGroup.add(reactorGlass, ringA, ringB);
  reactorGroup.position.set(0, 0, -33.0);
  scene.add(reactorGroup);
  addCollider(-1.6, 0, -34.6, 1.6, 5.6, -31.4);
  registerHotspot(reactorGroup, 'imagination_core', 'containment_clamps');

  // ECHO Mainframe Live CRT Console (West side of Core)
  const echoCoreCrt = createLiveCrtScreen('ECHO CORE');
  crtControllers.push(echoCoreCrt);
  const echoConsole = new THREE.Group();
  const ecBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.05, 1.0), darkMetalMat);
  ecBase.position.y = 0.525;
  const ecMonitor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.05, 0.75), steelMat);
  ecMonitor.position.set(0, 1.58, -0.05);
  const ecScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.85), echoCoreCrt.material);
  ecScreen.position.set(0, 1.58, 0.335);
  echoConsole.add(ecBase, ecMonitor, ecScreen);
  echoConsole.position.set(-4.6, 0, -33.2);
  echoConsole.rotation.y = Math.PI / 2.4;
  scene.add(echoConsole);
  addCollider(-5.5, 0, -34.2, -3.7, 2.2, -32.2);
  registerHotspot(echoConsole, 'imagination_core', 'echo_core_terminal', new THREE.Vector3(-3.1, 1.6, -32.8));

  const ecGlow = new THREE.PointLight(0x4ade80, 2.2, 6.5);
  ecGlow.position.set(-3.8, 1.9, -33.2);
  scene.add(ecGlow);

  // Final Emergency Surface Exit Hatch (East wall of Core)
  const exitGroup = new THREE.Group();
  const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 2.5), darkMetalMat);
  const exitFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.5, 2.8), redLampMat);
  exitGroup.add(exitFrame, exitDoor);
  exitGroup.position.set(6.78, 1.75, -33.0);
  scene.add(exitGroup);
  const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.32), steelMat);
  keypad.position.set(-0.33, -0.22, 1.02);
  const keypadLight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.2), redLampMat);
  keypadLight.position.set(-0.41, -0.11, 1.02);
  exitGroup.add(keypad, keypadLight);
  registerHotspot(exitGroup, 'imagination_core', 'final_exit_airlock', new THREE.Vector3(6.4, 1.55, -33));

  const shelterMarker = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
  disposables.push(shelterMarker);
  for (const spot of HIDING_SPOTS) {
    const shelter = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.95, spot.height, 0.9), steelMat);
    shell.position.y = spot.height / 2;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.8, spot.height - 0.14, 0.05), darkMetalMat);
    door.position.set(0, spot.height / 2, 0.46);
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.11, 0.055), shelterMarker);
    marker.position.set(0, spot.height - 0.18, 0.5);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.055), steelMat);
    handle.position.set(0.26, spot.height / 2, 0.51);
    shelter.position.set(spot.x, 0, spot.z);
    shelter.add(shell, door, marker, handle);
    scene.add(shelter);
    addCollider(spot.x - 0.48, 0, spot.z - 0.45, spot.x + 0.48, spot.height, spot.z + 0.45);
  }

  const exitSignTex = createSignDecalTexture('SURFACE EXIT', 'EMERGENCY EVACUATION', '#ef4444');
  disposables.push(exitSignTex);
  const exitSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.8),
    new THREE.MeshStandardMaterial({ map: exitSignTex, roughness: 0.65 })
  );
  exitSign.rotation.y = -Math.PI / 2;
  exitSign.position.set(6.75, 4.1, -33.0);
  scene.add(exitSign);

  // =========================================================================
  // ATMOSPHERIC DRIFTING DUST PARTICLES
  // =========================================================================
  const dustCount = graphicsQuality === 'HIGH' ? 320 : graphicsQuality === 'MEDIUM' ? 180 : 60;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 12;
    dustPos[i * 3 + 1] = 0.4 + Math.random() * 4.2;
    dustPos[i * 3 + 2] = 5 - Math.random() * 44;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0x94a3b8,
    size: 0.045,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);
  disposables.push(dustGeo, dustMat);

  // Door animation state
  let airlockOpenAmt = 0;
  let coreOpenAmt = 0;

  return {
    interactables,
    staticColliders,
    airlockCollider,
    coreDoorCollider,
    crtControllers,
    setWallDrawingTexture(spriteUrl: string) {
      const loader = new THREE.TextureLoader();
      const tex = loader.load(spriteUrl);
      tex.colorSpace = THREE.SRGBColorSpace;
      wallDecalMat.map = tex;
      wallDecalMat.needsUpdate = true;
    },
    update(dt, elapsed, opts) {
      // Animate Circular Airlock Door (rotates & slides aside when unlocked!)
      const targetAirlock = opts.airlockUnlocked ? 1 : 0;
      airlockOpenAmt += (targetAirlock - airlockOpenAmt) * Math.min(1, dt * 2.2);
      airlockDoorLeaf.position.x = airlockOpenAmt * 2.4;
      airlockDoorLeaf.rotation.z = airlockOpenAmt * Math.PI * 0.75;
      airlockStatusMat.color.setHex(opts.airlockUnlocked ? 0x4ade80 : 0xef4444);

      // Animate Core Double-Leaf Blast Door
      const targetCore = opts.coreUnlocked ? 1 : 0;
      coreOpenAmt += (targetCore - coreOpenAmt) * Math.min(1, dt * 2.2);
      coreDoorLeft.position.x = -0.76 - coreOpenAmt * 1.45;
      coreDoorRight.position.x = 0.76 + coreOpenAmt * 1.45;

      key.visible = !opts.ventSolved;
      keyGlow.visible = !opts.ventSolved;

      // Wall drawing horror decal
      wallDecalMat.opacity = opts.wallDrawingVisible ? 0.55 : 0;

      // Corridor & Chamber Lighting (physically scaled intensities for crisp monochrome light pools)
      const chamberIntensity = opts.lightsOut ? 0.5 : 26;
      chMainLight.intensity = chamberIntensity;
      breakerLedMat.color.setHex(opts.corridorLit ? 0xe4e4e7 : 0xdc2626);

      corrLights.forEach((lt, idx) => {
        const base = opts.lightsOut ? 0.2 : opts.corridorLit ? 20 : 1.4;
        const flick =
          !opts.reducedMotion && opts.flashingEffects && Math.sin(elapsed * 14 + idx * 2.3) > 0.94
            ? 0.25
            : 1.0;
        lt.intensity = base * flick;
      });

      // Pulsing red emergency lights & electrical sparks
      airlockRedLight.intensity = opts.lightsOut ? 0.2 : 16 + 6 * Math.sin(elapsed * 2.8);
      coreRedLight.intensity = opts.lightsOut ? 0.2 : 34 + 10 * Math.sin(elapsed * 2.1);
      sparkLight.intensity =
        !opts.reducedMotion && Math.sin(elapsed * 27) > 0.82 ? 18 : 1.5;

      // Rotating CCTV camera & reactor rings
      if (!opts.reducedMotion) {
        cctvPivot.rotation.y = Math.sin(elapsed * 0.7) * 0.65;
        ringA.rotation.z += dt * 0.85;
        ringB.rotation.z -= dt * 1.15;
        ringB.rotation.y += dt * 0.35;
        dustPoints.position.y = Math.sin(elapsed * 0.4) * 0.15;
      }

      // Update live in-world CRT screens
      crtControllers.forEach((crt) => crt.update(elapsed, opts.echoStatusLine, opts.isAlert));
    },
    dispose() {
      crtControllers.forEach((c) => c.dispose());
      disposables.forEach((d) => d.dispose());
    },
  };
}

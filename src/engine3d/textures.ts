import * as THREE from 'three';

export interface PBRMaterialSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/**
 * Generates a simple tangent-space normal map from a grayscale height canvas.
 */
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength = 2.2,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w, h);
  const dst = outCtx.createImageData(w, h);
  const d = dst.data;

  const sample = (x: number, y: number) => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const u = sample(x, y - 1);
      const dn = sample(x, y + 1);

      const dx = (l - r) * strength;
      const dy = (u - dn) * strength;
      const dz = 1.0;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      d[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }

  outCtx.putImageData(dst, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Riveted dark painted industrial steel wall panels (BaseColor + Normal + Roughness)
 */
export function createSteelWallPBR(repeatX = 3, repeatY = 2): PBRMaterialSet {
  const size = 512;
  const [colC, col] = makeCanvas(size, size);
  const [hgtC, hgt] = makeCanvas(size, size);
  const [rghC, rgh] = makeCanvas(size, size);

  col.fillStyle = '#6c7076';
  col.fillRect(0, 0, size, size);
  hgt.fillStyle = '#808080';
  hgt.fillRect(0, 0, size, size);
  rgh.fillStyle = '#a0a0a0';
  rgh.fillRect(0, 0, size, size);

  // Scratches, grime streaks & weathered metal variation
  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const a = Math.random() * 0.24;
    col.fillStyle = Math.random() > 0.72 ? `rgba(220, 224, 230, ${a * 0.45})` : `rgba(12, 12, 14, ${a})`;
    col.fillRect(x, y, 2 + Math.random() * 7, 3 + Math.random() * 16);
    rgh.fillStyle = `rgba(255,255,255,${a * 0.7})`;
    rgh.fillRect(x, y, 4, 8);
  }

  // Panel seams
  const seams = [0, 256];
  col.strokeStyle = '#181a1e';
  col.lineWidth = 6;
  hgt.strokeStyle = '#141414';
  hgt.lineWidth = 7;
  seams.forEach((p) => {
    col.beginPath();
    col.moveTo(p, 0);
    col.lineTo(p, size);
    col.moveTo(0, p);
    col.lineTo(size, p);
    col.stroke();

    hgt.beginPath();
    hgt.moveTo(p, 0);
    hgt.lineTo(p, size);
    hgt.moveTo(0, p);
    hgt.lineTo(size, p);
    hgt.stroke();
  });

  // Rivets along panel borders
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      const ox = px * 256;
      const oy = py * 256;
      for (let i = 20; i < 240; i += 44) {
        const pts = [
          [ox + i, oy + 14],
          [ox + i, oy + 242],
          [ox + 14, oy + i],
          [ox + 242, oy + i],
        ];
        pts.forEach(([rx, ry]) => {
          col.fillStyle = '#2e3440';
          col.beginPath();
          col.arc(rx, ry, 4, 0, Math.PI * 2);
          col.fill();

          hgt.fillStyle = '#e5e5e5';
          hgt.beginPath();
          hgt.arc(rx, ry, 4, 0, Math.PI * 2);
          hgt.fill();

          rgh.fillStyle = '#555555';
          rgh.beginPath();
          rgh.arc(rx, ry, 4, 0, Math.PI * 2);
          rgh.fill();
        });
      }
    }
  }

  const map = new THREE.CanvasTexture(colC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(rghC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);

  const normalMap = heightCanvasToNormalTexture(hgtC, 2.4, repeatX, repeatY);

  return { map, normalMap, roughnessMap };
}

/**
 * Grimy industrial rubber/concrete lab floor tiles (BaseColor + Normal + Roughness)
 */
export function createLabFloorPBR(repeatX = 6, repeatY = 6): PBRMaterialSet {
  const size = 512;
  const [colC, col] = makeCanvas(size, size);
  const [hgtC, hgt] = makeCanvas(size, size);
  const [rghC, rgh] = makeCanvas(size, size);

  col.fillStyle = '#585c62';
  col.fillRect(0, 0, size, size);
  hgt.fillStyle = '#858585';
  hgt.fillRect(0, 0, size, size);
  rgh.fillStyle = '#929292';
  rgh.fillRect(0, 0, size, size);

  // Damp/oil sheen variation + scratches + diamond plate flecks
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = Math.random();
    col.fillStyle = v > 0.8 ? `rgba(210,214,220,${v * 0.18})` : `rgba(8,8,10,${v * 0.3})`;
    col.fillRect(x, y, 4, 4);
    rgh.fillStyle = v > 0.7 ? 'rgba(40,40,40,0.4)' : 'rgba(215,215,215,0.26)';
    rgh.fillRect(x, y, 10, 10);
  }

  // Tile grooves
  col.strokeStyle = '#181a1e';
  col.lineWidth = 5;
  hgt.strokeStyle = '#181818';
  hgt.lineWidth = 6;
  for (let p = 0; p <= size; p += 128) {
    col.beginPath();
    col.moveTo(p, 0);
    col.lineTo(p, size);
    col.moveTo(0, p);
    col.lineTo(size, p);
    col.stroke();

    hgt.beginPath();
    hgt.moveTo(p, 0);
    hgt.lineTo(p, size);
    hgt.moveTo(0, p);
    hgt.lineTo(size, p);
    hgt.stroke();
  }

  const map = new THREE.CanvasTexture(colC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(rghC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);

  const normalMap = heightCanvasToNormalTexture(hgtC, 2.0, repeatX, repeatY);
  return { map, normalMap, roughnessMap };
}

/**
 * Red painted circular hazard floor zone with yellow KEEP CLEAR border
 */
export function createHazardFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);

  ctx.clearRect(0, 0, size, size);
  // Worn red circle
  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.fill();

  // Yellow outer caution ring
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 14;
  ctx.setLineDash([28, 16]);
  ctx.beginPath();
  ctx.arc(256, 256, 224, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // White diagonal hazard hatch strip
  ctx.save();
  ctx.beginPath();
  ctx.arc(256, 256, 210, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(244, 244, 245, 0.72)';
  ctx.lineWidth = 14;
  for (let i = -120; i < 640; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 360);
    ctx.lineTo(i + 80, 480);
    ctx.stroke();
  }

  // Scuffs & grime over paint
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(10, 12, 16, ${Math.random() * 0.48})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 5, 5);
  }
  ctx.restore();

  // Stenciled KEEP CLEAR text
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('KEEP CLEAR // AIRLOCK', 256, 270);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Stenciled industrial signage decal (AIRLOCK, PRESSURISATION HAZARD, LAB-09)
 */
export function createSignDecalTexture(
  header: string,
  subtext: string,
  accentColor = '#dc2626'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#181a20';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = accentColor;
  ctx.fillRect(14, 14, 484, 72);

  ctx.fillStyle = '#09090b';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(header, 256, 64);

  ctx.fillStyle = '#e4e4e7';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(subtext, 256, 155);

  ctx.fillStyle = '#71717a';
  ctx.font = '18px monospace';
  ctx.fillText('FACILITY LAB-09 // PROTOCOL 674', 256, 212);

  // Grime overlay
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.35})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 4, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a dark, subtle procedural PMREM environment map for realistic PBR metal reflections
 */
export function createDarkLabEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x040609);

  // Subtle cyan & red light cards so brushed steel reflects realistic highlights
  const cyanCard = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 2),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  cyanCard.position.set(0, 5, 0);
  cyanCard.rotation.x = Math.PI / 2;
  envScene.add(cyanCard);

  const redCard = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 2),
    new THREE.MeshBasicMaterial({ color: 0x991b1b, side: THREE.DoubleSide })
  );
  redCard.position.set(-5, 2, -4);
  redCard.lookAt(0, 0, 0);
  envScene.add(redCard);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

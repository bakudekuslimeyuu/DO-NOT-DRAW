/**
 * Image processing utilities to isolate a hand-drawn creature from white/light paper
 * while preserving the player's exact original artwork as a recognizable horror sprite.
 */

export function captureVideoFrame(video: HTMLVideoElement, maxDim = 768): string {
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const scale = Math.min(1, maxDim / Math.max(vw, vh));
  const w = Math.round(vw * scale);
  const h = Math.round(vh * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(video, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.86);
}

export async function isolateDrawingFromPaper(
  imageDataUrl: string,
  tintHex = '#dc2626'
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 512;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(imageDataUrl);
        return;
      }

      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      // Compute average luminance to adapt to lighting conditions
      let totalLum = 0;
      const pixelCount = w * h;
      for (let i = 0; i < data.length; i += 4) {
        totalLum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      }
      const avgLum = totalLum / pixelCount;
      // Paper background is typically near or above avgLum * 0.88
      const threshold = Math.min(225, Math.max(115, avgLum * 0.86));

      const tintR = parseInt(tintHex.slice(1, 3), 16) || 220;
      const tintG = parseInt(tintHex.slice(3, 5), 16) || 38;
      const tintB = parseInt(tintHex.slice(5, 7), 16) || 38;

      let opaquePixels = 0;
      const mask = new Uint8Array(pixelCount);

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const pIdx = i >> 2;

        if (lum > threshold) {
          data[i + 3] = 0;
          mask[pIdx] = 0;
        } else {
          // Solid near-black ink strokes so the creature reads boldly in monochrome
          opaquePixels++;
          mask[pIdx] = 1;
          const darkness = Math.max(0, 1 - lum / threshold);
          const shade = Math.round(14 + (1 - darkness) * 32);
          data[i] = shade;
          data[i + 1] = shade;
          data[i + 2] = shade;
          data[i + 3] = 255;
        }
      }

      // If image was very dark (e.g. non-paper photo), fallback to original
      if (opaquePixels < pixelCount * 0.01 || opaquePixels > pixelCount * 0.92) {
        resolve(imageDataUrl);
        return;
      }

      // Add a crisp 2px light-grey rim halo around every ink stroke so it reads against both dark & lit areas
      const rimRadius = 2;
      for (let y = rimRadius; y < h - rimRadius; y++) {
        for (let x = rimRadius; x < w - rimRadius; x++) {
          const pIdx = y * w + x;
          if (mask[pIdx] === 1) continue;
          let nearInk = false;
          for (let dy = -rimRadius; dy <= rimRadius && !nearInk; dy++) {
            for (let dx = -rimRadius; dx <= rimRadius; dx++) {
              if (mask[(y + dy) * w + (x + dx)] === 1) {
                nearInk = true;
                break;
              }
            }
          }
          if (nearInk) {
            const idx = pIdx * 4;
            data[idx] = 205;
            data[idx + 1] = 208;
            data[idx + 2] = 214;
            data[idx + 3] = 225;
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(imageDataUrl);
    img.src = imageDataUrl;
  });
}

/**
 * Generates a creepy lo-fi hand-sketched SpongeBob / Soaker doodle on lined notebook paper
 * so players/judges can test immediately even without a webcam or paper handy.
 */
export function generateSampleSketchDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Off-white notebook paper background
  ctx.fillStyle = '#f3efe6';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle notebook lines
  ctx.strokeStyle = 'rgba(140, 170, 210, 0.24)';
  ctx.lineWidth = 1;
  for (let y = 36; y < 512; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#18181b';
  ctx.fillStyle = '#18181b';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawLine = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  // Wobbly hand-drawn rectangular sponge body (double-stroked for lo-fi pen feel)
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(168, 128);
  ctx.quadraticCurveTo(256, 118, 344, 130);
  ctx.quadraticCurveTo(356, 240, 338, 348);
  ctx.quadraticCurveTo(256, 360, 172, 346);
  ctx.quadraticCurveTo(156, 238, 168, 128);
  ctx.stroke();

  // Scouring-pad scalp line across top
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(168, 152);
  ctx.quadraticCurveTo(256, 146, 345, 154);
  ctx.stroke();
  for (let x = 176; x < 340; x += 12) {
    drawLine(x, 128, x - 4, 152);
  }

  // Sketched sponge pores & rotten cavities
  const pores = [
    [192, 172, 10],
    [322, 174, 11],
    [186, 256, 9],
    [326, 260, 10],
    [256, 164, 7],
    [196, 322, 8],
    [318, 326, 9],
  ];
  ctx.lineWidth = 2.5;
  pores.forEach(([px, py, pr]) => {
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px + 1, py + 1, pr * 0.45, 0, Math.PI * 2);
    ctx.fill();
  });

  // Two huge mismatched bulging eyes + veins
  const drawEye = (cx: number, cy: number, rx: number, ry: number) => {
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, rx * 0.28, 0, Math.PI * 2);
    ctx.fill();
    // tiny stress veins
    ctx.lineWidth = 1.2;
    drawLine(cx - rx + 4, cy - 4, cx - rx * 0.45, cy - 2);
    drawLine(cx + rx - 4, cy + 5, cx + rx * 0.45, cy + 2);
  };
  drawEye(222, 206, 28, 34);
  drawEye(292, 204, 25, 31);

  // Small crooked sponge nose
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 236, 9, Math.PI * 0.9, Math.PI * 2.1);
  ctx.stroke();

  // Wide gaping jagged horror mouth + needle teeth + lolling tongue
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(192, 320);
  ctx.quadraticCurveTo(256, 244, 320, 320);
  ctx.quadraticCurveTo(256, 336, 192, 320);
  ctx.stroke();

  // Needle teeth along upper & lower jaw
  ctx.lineWidth = 2.4;
  for (let x = 204; x <= 308; x += 14) {
    drawLine(x, 280, x + 3, 298);
    drawLine(x + 2, 324, x + 5, 308);
  }

  // Lolling tongue
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(244, 318);
  ctx.quadraticCurveTo(256, 286, 272, 294);
  ctx.quadraticCurveTo(278, 322, 260, 336);
  ctx.stroke();

  // Absurdly long U-swooping noodle arms rising into splayed 5-finger clawed hands
  const drawSwoopArm = (side: -1 | 1) => {
    const startX = side === -1 ? 166 : 344;
    const lowX = side === -1 ? 105 : 407;
    const handX = side === -1 ? 76 : 436;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(startX, 290);
    ctx.bezierCurveTo(lowX, 395, handX - side * 12, 370, handX, 178);
    ctx.stroke();

    // Pierced palm + 5 crooked claws
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(handX, 160, 22, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(handX, 162, 7, 0, Math.PI * 2);
    ctx.fill();

    const fingers = [-28, -14, 0, 14, 28];
    fingers.forEach((fx, idx) => {
      const tipY = 104 + Math.abs(idx - 2) * 10;
      drawLine(handX + fx * 0.6, 140, handX + fx * 1.4, tipY);
    });
  };
  drawSwoopArm(-1);
  drawSwoopArm(1);

  // Twig legs: left black boot, right torn exposing white bone!
  ctx.lineWidth = 4.5;
  drawLine(222, 350, 222, 424);
  // Left black boot
  ctx.fillRect(206, 422, 28, 32);

  // Right twig leg + exposed bone end
  drawLine(292, 350, 292, 405);
  ctx.lineWidth = 3;
  drawLine(292, 405, 292, 444);
  ctx.beginPath();
  ctx.arc(286, 448, 7, 0, Math.PI * 2);
  ctx.arc(298, 448, 7, 0, Math.PI * 2);
  ctx.stroke();

  // Lo-fi pen cross-hatching shadow under the sponge
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 16; i++) {
    drawLine(176 + i * 10, 354, 184 + i * 10, 366);
  }

  return canvas.toDataURL('image/jpeg', 0.9);
}

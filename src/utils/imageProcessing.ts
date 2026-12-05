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
 * Generates a creepy hand-sketched test creature on lined notebook paper
 * so players/judges can test immediately even without a webcam or paper handy.
 */
export function generateSampleSketchDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Off-white paper background
  ctx.fillStyle = '#f3efe6';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle notebook lines
  ctx.strokeStyle = 'rgba(140, 170, 210, 0.22)';
  ctx.lineWidth = 1;
  for (let y = 40; y < 512; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Hand-drawn jagged horror creature (antlered/horned multi-eyed entity inspired by sketchbook horror)
  ctx.strokeStyle = '#18181b';
  ctx.fillStyle = '#18181b';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Head & torso outline
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(190, 210);
  ctx.quadraticCurveTo(256, 130, 322, 210);
  ctx.quadraticCurveTo(345, 295, 295, 345);
  ctx.lineTo(256, 375);
  ctx.lineTo(217, 345);
  ctx.quadraticCurveTo(167, 295, 190, 210);
  ctx.stroke();

  // Branching antlers/horns
  ctx.lineWidth = 4;
  const drawBranch = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  drawBranch(210, 175, 135, 95);
  drawBranch(168, 132, 120, 135);
  drawBranch(152, 114, 155, 65);
  drawBranch(302, 175, 380, 92);
  drawBranch(345, 132, 395, 138);
  drawBranch(358, 115, 360, 62);

  // Four asymmetrical eerie eyes
  const eyes = [
    [224, 232, 14],
    [288, 228, 15],
    [256, 200, 10],
    [256, 252, 8],
  ];
  eyes.forEach(([cx, cy, r]) => {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  });

  // Wide jagged grin
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(205, 295);
  ctx.quadraticCurveTo(256, 338, 307, 292);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  for (let x = 216; x <= 296; x += 13) {
    drawBranch(x, 296, x + 5, 322);
  }

  // Long clawed limbs reaching outward
  ctx.lineWidth = 4.5;
  drawBranch(192, 315, 110, 380);
  drawBranch(110, 380, 82, 412);
  drawBranch(110, 380, 98, 426);
  drawBranch(110, 380, 124, 422);

  drawBranch(320, 315, 405, 382);
  drawBranch(405, 382, 434, 414);
  drawBranch(405, 382, 416, 428);
  drawBranch(405, 382, 392, 422);

  // Scratchy cross-hatching
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    drawBranch(195 + i * 8, 345, 205 + i * 8, 365);
  }

  return canvas.toDataURL('image/jpeg', 0.9);
}

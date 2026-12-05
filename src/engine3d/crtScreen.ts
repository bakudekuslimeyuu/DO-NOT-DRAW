import * as THREE from 'three';

export interface LiveCrtController {
  material: THREE.ShaderMaterial;
  update: (time: number, statusLine: string, isAlert: boolean) => void;
  dispose: () => void;
}

const CRT_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CRT_FRAGMENT = `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uAlert;
  varying vec2 vUv;

  vec2 curveUV(vec2 uv) {
    vec2 c = uv * 2.0 - 1.0;
    vec2 offset = abs(c.yx) / vec2(6.5, 5.5);
    c = c + c * offset * offset;
    return c * 0.5 + 0.5;
  }

  void main() {
    vec2 uv = curveUV(vUv);
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(0.01, 0.015, 0.02, 1.0);
      return;
    }

    // Subtle horizontal glitch on alert
    float glitch = uAlert * step(0.92, sin(uTime * 19.0 + uv.y * 40.0)) * 0.018;
    vec4 tex = texture2D(uMap, vec2(uv.x + glitch, uv.y));

    // CRT scanlines
    float scan = 0.86 + 0.14 * sin(uv.y * 240.0 + uTime * 3.0);
    // Subtle voltage flicker
    float flicker = 0.94 + 0.06 * sin(uTime * 28.0);
    // Edge phosphor vignette
    float vig = smoothstep(0.0, 0.14, uv.x) * smoothstep(1.0, 0.86, uv.x) *
                smoothstep(0.0, 0.14, uv.y) * smoothstep(1.0, 0.86, uv.y);

    vec3 col = tex.rgb * scan * flicker * (0.72 + 0.28 * vig) * 1.25;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createLiveCrtScreen(headerTitle: string): LiveCrtController {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uAlert: { value: 0 },
    },
    vertexShader: CRT_VERTEX,
    fragmentShader: CRT_FRAGMENT,
  });

  let lastDrawTime = -1;
  let typedChars = 0;
  let lastLine = '';

  const redraw = (time: number, statusLine: string, isAlert: boolean) => {
    if (statusLine !== lastLine) {
      lastLine = statusLine;
      typedChars = 0;
    }
    typedChars = Math.min(statusLine.length, typedChars + 2);

    ctx.fillStyle = '#030809';
    ctx.fillRect(0, 0, 512, 384);

    // Eerie red eyes peering at top
    ctx.save();
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 18;
    const eyeAlpha = isAlert ? 0.95 : 0.45 + 0.25 * Math.sin(time * 2.2);
    ctx.globalAlpha = eyeAlpha;
    ctx.beginPath();
    ctx.ellipse(216, 54, 17, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(296, 54, 17, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = isAlert ? '#ef4444' : '#4ade80';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(headerTitle, 256, 128);

    ctx.font = 'bold 46px monospace';
    ctx.fillText('#674', 256, 184);

    // Warning strip
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(isAlert ? 'UNAUTHORISED ACCESS' : 'CONTAINMENT STATUS: BREACH', 256, 228);

    // Typing ECHO message
    const visibleText = statusLine.slice(0, typedChars);
    const cursor = Math.floor(time * 3) % 2 === 0 ? '_' : ' ';
    ctx.fillStyle = '#bbf7d0';
    ctx.font = '16px monospace';
    ctx.fillText((visibleText + cursor).slice(0, 42), 256, 286);

    ctx.fillStyle = '#71717a';
    ctx.font = '14px monospace';
    ctx.fillText('[PRESS E TO ACCESS TERMINAL]', 256, 344);

    texture.needsUpdate = true;
  };

  redraw(0, 'Entity is already inside.', false);

  return {
    material,
    update: (time, statusLine, isAlert) => {
      material.uniforms.uTime.value = time;
      material.uniforms.uAlert.value = isAlert ? 1.0 : 0.0;
      if (time - lastDrawTime > 0.14) {
        lastDrawTime = time;
        redraw(time, statusLine, isAlert);
      }
    },
    dispose: () => {
      texture.dispose();
      material.dispose();
    },
  };
}

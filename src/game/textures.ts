import * as THREE from 'three';

export interface ProceduralTextureSet {
  snowAlbedo: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  cobbleAlbedo: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  timberAlbedo: THREE.CanvasTexture;
  stoneAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  snowflakeSprite: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Crisp crystalline snow albedo + bump
  const [snowColCanvas, snowColCtx] = makeCanvas(256, 256);
  snowColCtx.fillStyle = '#eff6ff';
  snowColCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 3.5;
    snowColCtx.fillStyle = Math.random() > 0.4 ? 'rgba(255,255,255,0.65)' : 'rgba(205,226,250,0.45)';
    snowColCtx.beginPath();
    snowColCtx.arc(x, y, r, 0, Math.PI * 2);
    snowColCtx.fill();
  }
  const snowAlbedo = new THREE.CanvasTexture(snowColCanvas);
  snowAlbedo.colorSpace = THREE.SRGBColorSpace;
  snowAlbedo.wrapS = THREE.RepeatWrapping;
  snowAlbedo.wrapT = THREE.RepeatWrapping;
  snowAlbedo.repeat.set(18, 18);
  snowAlbedo.anisotropy = maxAnisotropy;

  const [snowBumpCanvas, snowBumpCtx] = makeCanvas(256, 256);
  snowBumpCtx.fillStyle = '#808080';
  snowBumpCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = Math.floor(105 + Math.random() * 55);
    snowBumpCtx.fillStyle = `rgb(${v},${v},${v})`;
    snowBumpCtx.beginPath();
    snowBumpCtx.arc(x, y, 2 + Math.random() * 4, 0, Math.PI * 2);
    snowBumpCtx.fill();
  }
  const snowBump = new THREE.CanvasTexture(snowBumpCanvas);
  snowBump.wrapS = THREE.RepeatWrapping;
  snowBump.wrapT = THREE.RepeatWrapping;
  snowBump.repeat.set(18, 18);
  snowBump.anisotropy = maxAnisotropy;

  // 2. Cozy village cobblestone / asphalt road surface
  const [cobbleCanvas, cobbleCtx] = makeCanvas(512, 512);
  cobbleCtx.fillStyle = '#334155';
  cobbleCtx.fillRect(0, 0, 512, 512);

  const [cobbleBumpCanvas, cobbleBumpCtx] = makeCanvas(512, 512);
  cobbleBumpCtx.fillStyle = '#606060';
  cobbleBumpCtx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 12;
  const cellW = 512 / cols;
  const cellH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offsetX = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offsetX + 2;
      const y = r * cellH + 2;
      const w = cellW - 4;
      const h = cellH - 4;
      const shade = 52 + Math.floor(Math.random() * 26);
      const blueTint = 10 + Math.floor(Math.random() * 12);
      cobbleCtx.fillStyle = `rgb(${shade},${shade + 6},${shade + blueTint})`;
      cobbleCtx.beginPath();
      cobbleCtx.roundRect(x, y, w, h, 5);
      cobbleCtx.fill();

      const bVal = 135 + Math.floor(Math.random() * 65);
      cobbleBumpCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      cobbleBumpCtx.beginPath();
      cobbleBumpCtx.roundRect(x, y, w, h, 5);
      cobbleBumpCtx.fill();
    }
  }

  const cobbleAlbedo = new THREE.CanvasTexture(cobbleCanvas);
  cobbleAlbedo.colorSpace = THREE.SRGBColorSpace;
  cobbleAlbedo.wrapS = THREE.RepeatWrapping;
  cobbleAlbedo.wrapT = THREE.RepeatWrapping;
  cobbleAlbedo.repeat.set(14, 14);
  cobbleAlbedo.anisotropy = maxAnisotropy;

  const cobbleBump = new THREE.CanvasTexture(cobbleBumpCanvas);
  cobbleBump.wrapS = THREE.RepeatWrapping;
  cobbleBump.wrapT = THREE.RepeatWrapping;
  cobbleBump.repeat.set(14, 14);
  cobbleBump.anisotropy = maxAnisotropy;

  // 3. Warm alpine timber planks
  const [timberCanvas, timberCtx] = makeCanvas(256, 256);
  timberCtx.fillStyle = '#7c4a2d';
  timberCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    timberCtx.fillStyle = i % 2 === 0 ? '#8a5233' : '#734227';
    timberCtx.fillRect(0, y, 256, 30);
    timberCtx.fillStyle = '#4e2b18';
    timberCtx.fillRect(0, y + 30, 256, 2);
    for (let g = 0; g < 18; g++) {
      timberCtx.fillStyle = 'rgba(55, 28, 12, 0.25)';
      timberCtx.fillRect(Math.random() * 220, y + Math.random() * 26, 30 + Math.random() * 50, 1.5);
    }
  }
  const timberAlbedo = new THREE.CanvasTexture(timberCanvas);
  timberAlbedo.colorSpace = THREE.SRGBColorSpace;
  timberAlbedo.wrapS = THREE.RepeatWrapping;
  timberAlbedo.wrapT = THREE.RepeatWrapping;
  timberAlbedo.anisotropy = maxAnisotropy;

  // 4. Rustic alpine stone
  const [stoneCanvas, stoneCtx] = makeCanvas(256, 256);
  stoneCtx.fillStyle = '#64748b';
  stoneCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 20;
    for (let c = -1; c < 7; c++) {
      const x = c * 42 + off + 2;
      const y = r * 32 + 2;
      const v = 110 + Math.floor(Math.random() * 45);
      stoneCtx.fillStyle = `rgb(${v},${v + 4},${v + 12})`;
      stoneCtx.beginPath();
      stoneCtx.roundRect(x, y, 38, 28, 5);
      stoneCtx.fill();
    }
  }
  const stoneAlbedo = new THREE.CanvasTexture(stoneCanvas);
  stoneAlbedo.colorSpace = THREE.SRGBColorSpace;
  stoneAlbedo.wrapS = THREE.RepeatWrapping;
  stoneAlbedo.wrapT = THREE.RepeatWrapping;
  stoneAlbedo.anisotropy = maxAnisotropy;

  // 5. Soft radial contact shadow
  const [shadowCanvas, shadowCtx] = makeCanvas(128, 128);
  const grad = shadowCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.25)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  shadowCtx.fillStyle = grad;
  shadowCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  // 6. Soft snowflake sprite
  const [flakeCanvas, flakeCtx] = makeCanvas(64, 64);
  const fGrad = flakeCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  fGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  fGrad.addColorStop(0.45, 'rgba(235, 246, 255, 0.85)');
  fGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  flakeCtx.fillStyle = fGrad;
  flakeCtx.fillRect(0, 0, 64, 64);
  const snowflakeSprite = new THREE.CanvasTexture(flakeCanvas);
  snowflakeSprite.colorSpace = THREE.SRGBColorSpace;

  return {
    snowAlbedo,
    snowBump,
    cobbleAlbedo,
    cobbleBump,
    timberAlbedo,
    stoneAlbedo,
    contactShadow,
    snowflakeSprite,
  };
}

export function disposeProceduralTextures(set: ProceduralTextureSet): void {
  Object.values(set).forEach((tex) => tex.dispose());
}

import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createStudioShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 1024);
  ctx.clearRect(0, 0, 512, 1024);

  // Soft wide ambient underbody shadow
  const mainGrad = ctx.createRadialGradient(256, 512, 40, 256, 512, 240);
  mainGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  mainGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.44)');
  mainGrad.addColorStop(0.85, 'rgba(0, 0, 0, 0.12)');
  mainGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

  ctx.save();
  ctx.translate(256, 512);
  ctx.scale(0.86, 1.85);
  ctx.translate(-256, -512);
  ctx.fillStyle = mainGrad;
  ctx.fillRect(0, 0, 512, 1024);
  ctx.restore();

  // Four darker wheel contact patches
  const wheelSpots = [
    [136, 258],
    [376, 258],
    [136, 756],
    [376, 756],
  ];
  for (const [wx, wy] of wheelSpots) {
    const wg = ctx.createRadialGradient(wx, wy, 6, wx, wy, 56);
    wg.addColorStop(0, 'rgba(0,0,0,0.88)');
    wg.addColorStop(0.5, 'rgba(0,0,0,0.45)');
    wg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(wx, wy, 48, 72, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCarbonKevlarTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(256, 256);
  const [bumpCanvas, bCtx] = makeCanvas(256, 256);

  ctx.fillStyle = '#1b1d15';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  const step = 16;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const diag = ((x + y) / step) % 2 === 0;
      // Carbon + golden-olive Kevlar twill weave
      ctx.fillStyle = diag ? '#252620' : '#4a4326';
      ctx.fillRect(x, y, step - 1, step / 2 - 1);
      ctx.fillStyle = diag ? '#3d3720' : '#171916';
      ctx.fillRect(x, y + step / 2, step - 1, step / 2 - 1);

      bCtx.fillStyle = diag ? '#c8c8c8' : '#555555';
      bCtx.fillRect(x + 1, y + 1, step - 2, step / 2 - 2);
      bCtx.fillStyle = diag ? '#606060' : '#b8b8b8';
      bCtx.fillRect(x + 1, y + step / 2 + 1, step - 2, step / 2 - 2);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 8);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(8, 8);

  return { map, bumpMap };
}

export function createBrakeDiscTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#9aa0a6';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concentric lathe grooves
  for (let r = 90; r < 245; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(20,20,24,0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cross-drilled Brembo holes
  ctx.fillStyle = '#181a1e';
  const spokes = 18;
  for (let i = 0; i < spokes; i++) {
    const baseA = (i / spokes) * Math.PI * 2;
    for (let j = 0; j < 4; j++) {
      const r = 128 + j * 28;
      const a = baseA + j * 0.085;
      const x = 256 + Math.cos(a) * r;
      const y = 256 + Math.sin(a) * r;
      ctx.beginPath();
      ctx.arc(x, y, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTireSidewallTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(512, 512);
  const [bump, bCtx] = makeCanvas(512, 512);

  ctx.fillStyle = '#141517';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  // Radial sidewall ribs & subtle Pirelli P-Zero ring
  ctx.strokeStyle = '#1d1f23';
  ctx.lineWidth = 3;
  bCtx.strokeStyle = '#a8a8a8';
  bCtx.lineWidth = 3;
  for (const r of [165, 225]) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
    bCtx.beginPath();
    bCtx.arc(256, 256, r, 0, Math.PI * 2);
    bCtx.stroke();
  }

  // Molded sidewall arc text
  const drawArcText = (
    c: CanvasRenderingContext2D,
    str: string,
    radius: number,
    startAngle: number,
    color: string
  ) => {
    c.save();
    c.translate(256, 256);
    c.fillStyle = color;
    c.font = 'bold 18px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i < str.length; i++) {
      const a = startAngle + i * 0.075;
      c.save();
      c.rotate(a);
      c.fillText(str[i], 0, -radius);
      c.restore();
    }
    c.restore();
  };

  drawArcText(ctx, 'PIRELLI  P ZERO', 196, -0.5, '#2b2d32');
  drawArcText(bCtx, 'PIRELLI  P ZERO', 196, -0.5, '#d6d6d6');
  drawArcText(ctx, '335/35 ZR17', 196, Math.PI - 0.38, '#2b2d32');
  drawArcText(bCtx, '335/35 ZR17', 196, Math.PI - 0.38, '#d6d6d6');

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bump);
  return { map, bumpMap };
}

export function createMeshGrilleTexture(): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(256, 256);
  const [alpha, aCtx] = makeCanvas(256, 256);

  ctx.fillStyle = '#121316';
  ctx.fillRect(0, 0, 256, 256);
  aCtx.fillStyle = '#ffffff';
  aCtx.fillRect(0, 0, 256, 256);

  // Perforated honeycomb holes
  const step = 12;
  for (let y = 0; y < 256; y += step) {
    const offset = (Math.floor(y / step) % 2) * (step / 2);
    for (let x = 0; x < 256; x += step) {
      aCtx.fillStyle = '#383838';
      aCtx.beginPath();
      aCtx.arc(x + offset, y, 4.1, 0, Math.PI * 2);
      aCtx.fill();

      ctx.fillStyle = '#070709';
      ctx.beginPath();
      ctx.arc(x + offset, y, 4.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 4);
  map.colorSpace = THREE.SRGBColorSpace;

  const alphaMap = new THREE.CanvasTexture(alpha);
  alphaMap.wrapS = alphaMap.wrapT = THREE.RepeatWrapping;
  alphaMap.repeat.set(16, 4);

  return { map, alphaMap };
}

export function createFerrariShieldTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 320);
  ctx.clearRect(0, 0, 256, 320);

  // Shield outline
  ctx.beginPath();
  ctx.moveTo(18, 18);
  ctx.lineTo(238, 18);
  ctx.lineTo(238, 186);
  ctx.quadraticCurveTo(238, 256, 128, 304);
  ctx.quadraticCurveTo(18, 256, 18, 186);
  ctx.closePath();
  ctx.fillStyle = '#f8d210';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#111111';
  ctx.stroke();

  // Tricolore header bar
  ctx.fillStyle = '#009246';
  ctx.fillRect(24, 24, 69, 28);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(93, 24, 70, 28);
  ctx.fillStyle = '#ce2b37';
  ctx.fillRect(163, 24, 69, 28);

  // Stylized Prancing Horse silhouette
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.moveTo(106, 232);
  ctx.lineTo(118, 174);
  ctx.lineTo(86, 198);
  ctx.lineTo(74, 184);
  ctx.lineTo(110, 146);
  ctx.quadraticCurveTo(106, 108, 134, 88);
  ctx.quadraticCurveTo(154, 76, 166, 94);
  ctx.lineTo(156, 114);
  ctx.lineTo(186, 128);
  ctx.lineTo(174, 142);
  ctx.lineTo(150, 138);
  ctx.lineTo(164, 194);
  ctx.lineTo(148, 200);
  ctx.lineTo(138, 170);
  ctx.lineTo(132, 234);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createF40WingEmbossTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.clearRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.font = 'italic 900 132px Futura, Jost, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F40', 256, 132);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEnginePlenumTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#b4191e';
  ctx.fillRect(0, 0, 512, 256);

  // Wrinkle texture speckles
  for (let i = 0; i < 4500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Brushed metallic cooling ribs & FERRARI badge
  ctx.fillStyle = '#dadde2';
  for (let y = 26; y <= 230; y += 34) {
    if (y > 88 && y < 168) continue;
    ctx.fillRect(24, y, 464, 7);
  }

  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 52px Futura, Jost, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FERRARI', 256, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

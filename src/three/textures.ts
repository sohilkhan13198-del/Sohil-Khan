import * as THREE from 'three';
import type { TimeOfDay, TrackId } from '../types/game';

export function createRoadTexture(
  track: TrackId,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base asphalt color per biome
  const baseColor =
    track === 'city' ? '#242730' : track === 'mountain' ? '#2b2f38' : '#332f2d';
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt aggregate noise
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 28 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgba(${v},${v},${v + 2},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear tracks along 3 lanes
  const lanes = [120, 256, 392];
  for (const lx of lanes) {
    const grad = ctx.createLinearGradient(lx - 35, 0, lx + 35, 0);
    grad.addColorStop(0, 'rgba(10,12,16,0)');
    grad.addColorStop(0.3, 'rgba(10,12,16,0.22)');
    grad.addColorStop(0.7, 'rgba(10,12,16,0.22)');
    grad.addColorStop(1, 'rgba(10,12,16,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(lx - 35, 0, 70, 512);
  }

  // Alternating red/white racing curbs on far left & right edges
  const curbWidth = 22;
  const segments = 4;
  const segH = 512 / segments;
  for (let i = 0; i < segments; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#e2e8f0';
    ctx.fillRect(0, i * segH, curbWidth, segH);
    ctx.fillRect(512 - curbWidth, i * segH, curbWidth, segH);
  }

  // Solid white outer edge lines
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(curbWidth + 8, 0, 7, 512);
  ctx.fillRect(512 - curbWidth - 15, 0, 7, 512);

  // Dashed lane dividers
  ctx.fillStyle = track === 'city' ? '#f8fafc' : '#f59e0b';
  for (let y = 16; y < 512; y += 128) {
    ctx.fillRect(174, y, 7, 68);
    ctx.fillRect(331, y, 7, 68);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGroundTexture(
  track: TrackId,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (track === 'city') {
    ctx.fillStyle = '#1e242d';
  } else if (track === 'mountain') {
    ctx.fillStyle = '#2d4732';
  } else {
    ctx.fillStyle = '#b47849';
  }
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    if (track === 'city') {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(51,65,85,0.25)' : 'rgba(15,23,42,0.25)';
    } else if (track === 'mountain') {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(74,124,89,0.28)' : 'rgba(28,48,34,0.28)';
    } else {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(217,155,102,0.3)' : 'rgba(146,84,42,0.25)';
    }
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 90);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBuildingFacadeTexture(
  timeOfDay: TimeOfDay,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = timeOfDay === 'night' ? '#0f172a' : '#475569';
  ctx.fillRect(0, 0, 256, 512);

  const cols = 6;
  const rows = 14;
  const padX = 10;
  const padY = 8;
  const cellW = (256 - padX * 2) / cols;
  const cellH = (512 - padY * 2) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = padX + c * cellW + 4;
      const wy = padY + r * cellH + 4;
      const ww = cellW - 8;
      const wh = cellH - 8;

      if (timeOfDay === 'night') {
        const lit = Math.random();
        if (lit > 0.52) {
          ctx.fillStyle = lit > 0.85 ? '#fde68a' : lit > 0.7 ? '#bae6fd' : '#fbbf24';
        } else {
          ctx.fillStyle = '#1e293b';
        }
      } else {
        ctx.fillStyle = Math.random() > 0.25 ? '#93c5fd' : '#64748b';
      }
      ctx.fillRect(wx, wy, ww, wh);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 128, 12, 64, 128, 64);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.38)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCockpitDashTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, 512, 192);

  // Subtle carbon weave lines
  ctx.strokeStyle = 'rgba(148,163,184,0.08)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 512; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 192);
    ctx.stroke();
  }

  // Left Tachometer Dial
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(150, 96, 66, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(150, 96, 66, Math.PI * 0.75, Math.PI * 1.85);
  ctx.stroke();

  // Right Speedometer Dial
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(362, 96, 66, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();

  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(362, 96, 66, Math.PI * 0.75, Math.PI * 1.6);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RPM', 150, 128);
  ctx.fillText('KM/H', 362, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

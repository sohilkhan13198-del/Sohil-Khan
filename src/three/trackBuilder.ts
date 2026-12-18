import * as THREE from 'three';
import type { TimeOfDay, TrackId } from '../types/game';
import {
  createBuildingFacadeTexture,
  createGroundTexture,
  createRoadTexture,
} from './textures';

export interface TrackSample {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  distance: number;
}

export interface TrackData {
  id: TrackId;
  samples: TrackSample[];
  totalLength: number;
  roadHalfWidth: number;
  checkpointIndices: number[];
}

export interface BuiltTrack {
  data: TrackData;
  group: THREE.Group;
  checkpointMeshes: THREE.Group[];
  activeBeacon: THREE.Group;
  lampGlowMeshes: THREE.InstancedMesh | null;
  dispose: () => void;
}

function getControlPoints(track: TrackId): THREE.Vector3[] {
  if (track === 'city') {
    // Sweeping wide urban grand loop (~2.1 km)
    return [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -180),
      new THREE.Vector3(75, 0, -340),
      new THREE.Vector3(240, 0, -400),
      new THREE.Vector3(410, 0, -330),
      new THREE.Vector3(450, 0, -150),
      new THREE.Vector3(380, 0, 40),
      new THREE.Vector3(440, 0, 220),
      new THREE.Vector3(320, 0, 360),
      new THREE.Vector3(140, 0, 320),
      new THREE.Vector3(20, 0, 190),
    ];
  }

  if (track === 'mountain') {
    // Dramatic alpine ridge pass with smooth elevation climbs & hairpins (~2.4 km)
    return [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-10, 4, -190),
      new THREE.Vector3(90, 18, -360),
      new THREE.Vector3(260, 28, -420),
      new THREE.Vector3(430, 22, -310),
      new THREE.Vector3(360, 12, -130),
      new THREE.Vector3(480, 16, 50),
      new THREE.Vector3(420, 26, 250),
      new THREE.Vector3(230, 18, 370),
      new THREE.Vector3(70, 6, 240),
    ];
  }

  // Desert highway loop with fast straights & canyon bends (~2.6 km)
  return [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -240),
    new THREE.Vector3(55, 2, -450),
    new THREE.Vector3(240, 6, -530),
    new THREE.Vector3(470, 4, -440),
    new THREE.Vector3(540, 0, -210),
    new THREE.Vector3(470, 0, 40),
    new THREE.Vector3(520, 3, 270),
    new THREE.Vector3(340, 5, 420),
    new THREE.Vector3(130, 2, 360),
    new THREE.Vector3(15, 0, 200),
  ];
}

export function findClosestSampleIndex(
  samples: TrackSample[],
  x: number,
  z: number,
  hintIndex?: number
): number {
  const n = samples.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex !== undefined) {
    const window = 32;
    for (let offset = -window; offset <= window; offset++) {
      const idx = (hintIndex + offset + n) % n;
      const p = samples[idx].position;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
    if (bestDistSq < 1800) {
      return bestIdx;
    }
  }

  for (let i = 0; i < n; i++) {
    const p = samples[i].position;
    const dx = x - p.x;
    const dz = z - p.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function minDistanceToTrack(
  samples: TrackSample[],
  x: number,
  z: number
): number {
  let best = Infinity;
  for (let i = 0; i < samples.length; i += 2) {
    const p = samples[i].position;
    const d2 = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
    if (d2 < best) best = d2;
  }
  return Math.sqrt(best);
}

export function buildTrack(
  track: TrackId,
  timeOfDay: TimeOfDay,
  maxAnisotropy: number
): BuiltTrack {
  const group = new THREE.Group();
  const controlPts = getControlPoints(track);
  const curve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.5);

  const sampleCount = 560;
  const samples: TrackSample[] = [];
  let cumulativeDist = 0;
  let prevPos: THREE.Vector3 | null = null;
  const upVec = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < sampleCount; i++) {
    const u = i / sampleCount;
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, upVec).normalize();

    if (prevPos) {
      cumulativeDist += pos.distanceTo(prevPos);
    }
    prevPos = pos.clone();
    samples.push({
      position: pos,
      tangent,
      right,
      distance: cumulativeDist,
    });
  }
  const totalLength = cumulativeDist + samples[0].position.distanceTo(samples[sampleCount - 1].position);
  const roadHalfWidth = 9.0;

  // 1. Continuous Road Surface Ribbon
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= sampleCount; i++) {
    const s = samples[i % sampleCount];
    const leftPt = s.position.clone().addScaledVector(s.right, -roadHalfWidth);
    const rightPt = s.position.clone().addScaledVector(s.right, roadHalfWidth);

    positions.push(leftPt.x, leftPt.y + 0.04, leftPt.z);
    positions.push(rightPt.x, rightPt.y + 0.04, rightPt.z);

    normals.push(0, 1, 0, 0, 1, 0);
    const vCoord = (i / sampleCount) * 84;
    uvs.push(0, vCoord, 1, vCoord);

    if (i < sampleCount) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadGeo.setIndex(indices);
  roadGeo.computeVertexNormals();

  const roadTex = createRoadTexture(track, maxAnisotropy);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.72,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Roadbed embankment skirt (so elevated mountain track rests solidly on terrain)
  const skirtPositions: number[] = [];
  const skirtIndices: number[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const s = samples[i % sampleCount];
    for (const side of [-1, 1]) {
      const edge = s.position.clone().addScaledVector(s.right, side * (roadHalfWidth + 0.3));
      skirtPositions.push(edge.x, edge.y + 0.02, edge.z);
      skirtPositions.push(edge.x + s.right.x * side * 3.5, -6, edge.z + s.right.z * side * 3.5);
    }
    if (i < sampleCount) {
      const base = i * 4;
      const next = (i + 1) * 4;
      // Left skirt
      skirtIndices.push(base, base + 1, next, base + 1, next + 1, next);
      // Right skirt
      skirtIndices.push(base + 2, next + 2, base + 3, base + 3, next + 2, next + 3);
    }
  }
  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
  skirtGeo.setIndex(skirtIndices);
  skirtGeo.computeVertexNormals();
  const skirtMat = new THREE.MeshStandardMaterial({
    color: track === 'desert' ? 0x8a5a36 : track === 'mountain' ? 0x475569 : 0x334155,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  // 2. Vast Horizon Ground Plane
  const groundGeo = new THREE.PlaneGeometry(3600, 3600);
  groundGeo.rotateX(-Math.PI / 2);
  const groundTex = createGroundTexture(track, maxAnisotropy);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.92,
    metalness: 0.02,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.set(240, -0.45, -40);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // 3. Guardrail Posts along both road edges (InstancedMesh)
  const railPostGeo = new THREE.BoxGeometry(0.24, 0.85, 0.24);
  const railPostMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.7,
    roughness: 0.35,
  });
  const postStep = 4;
  const postCount = Math.floor(sampleCount / postStep) * 2;
  const postsInstanced = new THREE.InstancedMesh(railPostGeo, railPostMat, postCount);
  postsInstanced.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let pIdx = 0;
  for (let i = 0; i < sampleCount; i += postStep) {
    const s = samples[i];
    for (const side of [-1, 1]) {
      dummy.position.copy(s.position).addScaledVector(s.right, side * (roadHalfWidth + 1.15));
      dummy.position.y += 0.42;
      dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postsInstanced.setMatrixAt(pIdx++, dummy.matrix);
    }
  }
  postsInstanced.instanceMatrix.needsUpdate = true;
  postsInstanced.computeBoundingSphere();
  group.add(postsInstanced);

  // 4. Streetlamps (especially vivid at night!)
  let lampGlowMeshes: THREE.InstancedMesh | null = null;
  const lampInterval = track === 'city' ? 14 : 28;
  const lampPositions: { pos: THREE.Vector3; rotY: number }[] = [];
  for (let i = 6; i < sampleCount; i += lampInterval) {
    const s = samples[i];
    const side = (i / lampInterval) % 2 === 0 ? 1 : -1;
    const p = s.position.clone().addScaledVector(s.right, side * (roadHalfWidth + 1.9));
    lampPositions.push({
      pos: p,
      rotY: Math.atan2(s.right.x * -side, s.right.z * -side),
    });
  }

  if (lampPositions.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 7.2, 8);
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.7,
      roughness: 0.35,
    });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);

    const bulbGeo = new THREE.BoxGeometry(1.4, 0.24, 0.42);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: timeOfDay === 'night' ? 0xfef3c7 : 0xcbd5e1,
      emissive: timeOfDay === 'night' ? 0xfbbf24 : 0x000000,
      emissiveIntensity: timeOfDay === 'night' ? 2.4 : 0,
    });
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampPositions.length);

    lampPositions.forEach((lp, idx) => {
      dummy.position.set(lp.pos.x, lp.pos.y + 3.6, lp.pos.z);
      dummy.rotation.set(0, lp.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(
        lp.pos.x + Math.sin(lp.rotY) * 0.7,
        lp.pos.y + 7.1,
        lp.pos.z + Math.cos(lp.rotY) * 0.7
      );
      dummy.updateMatrix();
      bulbs.setMatrixAt(idx, dummy.matrix);
    });
    poles.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    bulbs.instanceMatrix.needsUpdate = true;
    bulbs.computeBoundingSphere();
    group.add(poles);
    group.add(bulbs);
    lampGlowMeshes = bulbs;
  }

  // 5. Biome Scenery (City Towers / Mountain Pines & Cliffs / Desert Mesas & Cacti)
  if (track === 'city') {
    const facadeTex = createBuildingFacadeTexture(timeOfDay, maxAnisotropy);
    const bldgMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      roughness: 0.45,
      metalness: 0.3,
      emissive: timeOfDay === 'night' ? 0xffffff : 0x000000,
      emissiveMap: timeOfDay === 'night' ? facadeTex : null,
      emissiveIntensity: timeOfDay === 'night' ? 0.55 : 0,
    });
    const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
    const placements: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }[] = [];

    for (let attempt = 0; attempt < 420 && placements.length < 135; attempt++) {
      const bx = -220 + Math.random() * 920;
      const bz = -620 + Math.random() * 1180;
      const dist = minDistanceToTrack(samples, bx, bz);
      if (dist > 25 && dist < 210) {
        const sx = 14 + Math.random() * 20;
        const sz = 14 + Math.random() * 20;
        const sy = 24 + Math.random() * 78;
        placements.push({
          x: bx,
          y: sy / 2 - 0.5,
          z: bz,
          sx,
          sy,
          sz,
          ry: (Math.floor(Math.random() * 4) * Math.PI) / 2,
        });
      }
    }

    const buildings = new THREE.InstancedMesh(bldgGeo, bldgMat, placements.length);
    buildings.castShadow = !false;
    buildings.receiveShadow = true;
    placements.forEach((b, idx) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.ry, 0);
      dummy.scale.set(b.sx, b.sy, b.sz);
      dummy.updateMatrix();
      buildings.setMatrixAt(idx, dummy.matrix);
    });
    buildings.instanceMatrix.needsUpdate = true;
    buildings.computeBoundingSphere();
    group.add(buildings);
  } else if (track === 'mountain') {
    // Towering alpine peaks & rocky outcrops
    const peakGeo = new THREE.ConeGeometry(1, 1, 6);
    const peakMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.92,
      flatShading: true,
    });
    const peakList: { x: number; y: number; z: number; sx: number; sy: number; sz: number; c: THREE.Color }[] = [];
    for (let i = 0; i < 60; i++) {
      const mx = -280 + Math.random() * 1080;
      const mz = -680 + Math.random() * 1300;
      const dist = minDistanceToTrack(samples, mx, mz);
      if (dist > 48) {
        const sy = 45 + Math.random() * 110;
        const sx = 35 + Math.random() * 55;
        peakList.push({
          x: mx,
          y: sy * 0.44 - 2,
          z: mz,
          sx,
          sy,
          sz: sx * (0.8 + Math.random() * 0.4),
          c: new THREE.Color().setHSL(0.58, 0.12, 0.28 + Math.random() * 0.18),
        });
      }
    }
    const peaks = new THREE.InstancedMesh(peakGeo, peakMat, peakList.length);
    peakList.forEach((p, idx) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      dummy.scale.set(p.sx, p.sy, p.sz);
      dummy.updateMatrix();
      peaks.setMatrixAt(idx, dummy.matrix);
      peaks.setColorAt(idx, p.c);
    });
    peaks.instanceMatrix.needsUpdate = true;
    if (peaks.instanceColor) peaks.instanceColor.needsUpdate = true;
    peaks.computeBoundingSphere();
    group.add(peaks);

    // Pine trees (trunks + tiered foliage)
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.95 });
    const crownGeo = new THREE.ConeGeometry(2.6, 8.5, 7);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0x2d5a3c,
      roughness: 0.85,
      flatShading: true,
    });

    const treeCoords: { x: number; y: number; z: number; s: number; shade: number }[] = [];
    for (let attempt = 0; attempt < 700 && treeCoords.length < 240; attempt++) {
      const tx = -200 + Math.random() * 920;
      const tz = -620 + Math.random() * 1160;
      const dist = minDistanceToTrack(samples, tx, tz);
      if (dist > 17 && dist < 170) {
        treeCoords.push({
          x: tx,
          y: -0.4,
          z: tz,
          s: 0.85 + Math.random() * 0.45,
          shade: 0.85 + Math.random() * 0.3,
        });
      }
    }
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
    treeCoords.forEach((t, idx) => {
      dummy.position.set(t.x, t.y + 1.6 * t.s, t.z);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.x, t.y + 6.4 * t.s, t.z);
      dummy.updateMatrix();
      crowns.setMatrixAt(idx, dummy.matrix);
      crowns.setColorAt(idx, new THREE.Color(0.18 * t.shade, 0.38 * t.shade, 0.24 * t.shade));
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    group.add(trunks);
    group.add(crowns);

    // Mountain Tunnel Arch over a straight elevated section (samples 145..180)
    const tunnelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.88,
      side: THREE.DoubleSide,
    });
    const archGeo = new THREE.CylinderGeometry(12.2, 12.2, 10, 14, 1, true, 0, Math.PI);
    archGeo.rotateZ(Math.PI / 2);
    archGeo.rotateY(Math.PI / 2);
    for (let i = 148; i <= 176; i += 4) {
      const s = samples[i];
      const arch = new THREE.Mesh(archGeo, tunnelMat);
      arch.position.copy(s.position);
      arch.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      group.add(arch);
    }
  } else {
    // Desert Sandstone Mesas & Saguaro Cacti
    const mesaGeo = new THREE.CylinderGeometry(1, 1.35, 1, 7);
    const mesaMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.92,
      flatShading: true,
    });
    const mesaList: { x: number; y: number; z: number; sx: number; sy: number; sz: number; c: THREE.Color }[] = [];
    for (let i = 0; i < 48; i++) {
      const mx = -280 + Math.random() * 1120;
      const mz = -720 + Math.random() * 1360;
      const dist = minDistanceToTrack(samples, mx, mz);
      if (dist > 45) {
        const sy = 22 + Math.random() * 56;
        const sx = 24 + Math.random() * 44;
        mesaList.push({
          x: mx,
          y: sy * 0.45 - 1,
          z: mz,
          sx,
          sy,
          sz: sx * (0.75 + Math.random() * 0.5),
          c: new THREE.Color().setHSL(0.06 + Math.random() * 0.03, 0.62, 0.38 + Math.random() * 0.14),
        });
      }
    }
    const mesas = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaList.length);
    mesaList.forEach((m, idx) => {
      dummy.position.set(m.x, m.y, m.z);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      dummy.scale.set(m.sx, m.sy, m.sz);
      dummy.updateMatrix();
      mesas.setMatrixAt(idx, dummy.matrix);
      mesas.setColorAt(idx, m.c);
    });
    mesas.instanceMatrix.needsUpdate = true;
    if (mesas.instanceColor) mesas.instanceColor.needsUpdate = true;
    mesas.computeBoundingSphere();
    group.add(mesas);

    // Desert Cacti & Boulders
    const cactusGeo = new THREE.CapsuleGeometry(0.45, 3.6, 4, 8);
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 });
    const cactiCoords: { x: number; z: number; s: number }[] = [];
    for (let attempt = 0; attempt < 600 && cactiCoords.length < 180; attempt++) {
      const cx = -200 + Math.random() * 980;
      const cz = -660 + Math.random() * 1240;
      const dist = minDistanceToTrack(samples, cx, cz);
      if (dist > 16 && dist < 190) {
        cactiCoords.push({ x: cx, z: cz, s: 0.8 + Math.random() * 0.5 });
      }
    }
    const cacti = new THREE.InstancedMesh(cactusGeo, cactusMat, cactiCoords.length);
    cactiCoords.forEach((c, idx) => {
      dummy.position.set(c.x, 1.8 * c.s - 0.4, c.z);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      dummy.scale.set(c.s, c.s, c.s);
      dummy.updateMatrix();
      cacti.setMatrixAt(idx, dummy.matrix);
      cacti.setColorAt(idx, new THREE.Color().setHSL(0.24, 0.55, 0.24 + Math.random() * 0.1));
    });
    cacti.instanceMatrix.needsUpdate = true;
    if (cacti.instanceColor) cacti.instanceColor.needsUpdate = true;
    cacti.computeBoundingSphere();
    group.add(cacti);
  }

  // 6. Start/Finish Gantry + 14 Checkpoint Arches around the loop
  const checkpointCount = 14;
  const checkpointIndices: number[] = [];
  const checkpointMeshes: THREE.Group[] = [];

  for (let c = 0; c < checkpointCount; c++) {
    const idx = Math.floor((c / checkpointCount) * sampleCount);
    checkpointIndices.push(idx);
    const s = samples[idx];

    const gate = new THREE.Group();
    gate.position.copy(s.position);
    gate.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);

    const isStart = c === 0;
    const pillarMat = new THREE.MeshStandardMaterial({
      color: isStart ? 0xf59e0b : 0x334155,
      metalness: 0.7,
      roughness: 0.3,
    });
    const beamMat = new THREE.MeshStandardMaterial({
      color: isStart ? 0xef4444 : 0x06b6d4,
      emissive: isStart ? 0xef4444 : 0x06b6d4,
      emissiveIntensity: 1.2,
    });

    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.5, 0.6), pillarMat);
      p.position.set(side * (roadHalfWidth + 0.8), 3.75, 0);
      gate.add(p);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(roadHalfWidth * 2 + 2.2, 0.7, 0.7), beamMat);
    cross.position.set(0, 7.4, 0);
    gate.add(cross);

    group.add(gate);
    checkpointMeshes.push(gate);
  }

  // Floating luminous beacon highlighting the NEXT active checkpoint
  const activeBeacon = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const beaconRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.24, 10, 28), ringMat);
  beaconRing.position.y = 4.0;
  activeBeacon.add(beaconRing);
  group.add(activeBeacon);

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.emissiveMap?.dispose();
          m.dispose();
        });
      }
    });
  };

  return {
    data: {
      id: track,
      samples,
      totalLength,
      roadHalfWidth,
      checkpointIndices,
    },
    group,
    checkpointMeshes,
    activeBeacon,
    lampGlowMeshes,
    dispose,
  };
}

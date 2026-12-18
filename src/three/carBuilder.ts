import * as THREE from 'three';
import type { CarSpec } from '../types/game';
import { createCockpitDashTexture, createContactShadowTexture } from './textures';

export interface PlayerCarRig {
  root: THREE.Group;
  chassis: THREE.Group;
  steeringWheel: THREE.Group;
  frontLeftSteer: THREE.Group;
  frontRightSteer: THREE.Group;
  wheelMeshes: THREE.Group[];
  headlights: THREE.SpotLight[];
  headlightGlows: THREE.Mesh[];
  brakeLightMat: THREE.MeshStandardMaterial;
  reverseLightMat: THREE.MeshStandardMaterial;
  cockpitHideGroup: THREE.Group;
  dispose: () => void;
}

function buildWheelMesh(
  radius: number,
  width: number,
  caliperColor: string
): THREE.Group {
  const wheelGroup = new THREE.Group();

  // Tire
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x141619,
    roughness: 0.88,
    metalness: 0.05,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Alloy rim barrel
  const rimGeo = new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.015, 20);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd4d8df,
    roughness: 0.2,
    metalness: 0.92,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheelGroup.add(rim);

  // Inner dark rotor backing
  const rotorGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width - 0.04, 16);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.8,
  });
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  wheelGroup.add(rotor);

  // 5 spoke bars on both sides
  const spokeGeo = new THREE.BoxGeometry(width + 0.025, radius * 1.15, 0.045);
  const spokeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.95,
  });
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, spokeMat);
    spoke.rotation.x = (i * Math.PI) / 5;
    wheelGroup.add(spoke);
  }

  // Center hub cap
  const hubGeo = new THREE.CylinderGeometry(0.08, 0.08, width + 0.035, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({
    color: caliperColor,
    roughness: 0.3,
    metalness: 0.7,
  });
  wheelGroup.add(new THREE.Mesh(hubGeo, hubMat));

  return wheelGroup;
}

export function buildPlayerCar(
  spec: CarSpec,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): PlayerCarRig {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.colorHex,
    metalness: 0.74,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    metalness: 0.35,
    roughness: 0.58,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex,
    metalness: 0.55,
    roughness: 0.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1524,
    metalness: 0.1,
    roughness: 0.06,
    transparent: true,
    opacity: isSoftwareGl ? 0.28 : 0.24,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe5e7eb,
    metalness: 0.95,
    roughness: 0.12,
  });

  // 1. Primary Sculpted Body Silhouette (Extruded side profile, forward = -Z)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.18, 0.24); // front splitter base
  bodyShape.lineTo(-2.22, 0.44); // front bumper nose
  bodyShape.lineTo(-1.95, 0.64); // hood front lip
  bodyShape.lineTo(-0.92, 0.78); // base of windshield
  bodyShape.lineTo(-0.22, 1.18); // roof front
  bodyShape.lineTo(0.75, 1.17);  // roof rear
  bodyShape.lineTo(1.55, 0.86);  // fastback deck
  bodyShape.lineTo(2.12, 0.82);  // rear lip
  bodyShape.lineTo(2.18, 0.42);  // rear fascia
  bodyShape.lineTo(2.02, 0.24);  // rear diffuser bottom
  bodyShape.lineTo(-2.18, 0.24);

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    steps: 2,
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 3,
  });
  bodyGeo.translate(0, 0, -0.86);
  bodyGeo.rotateY(-Math.PI / 2);

  // Lower body shell (hood, fenders, rear haunches, skirts)
  const lowerHullGeo = new THREE.BoxGeometry(1.88, 0.44, 4.32);
  const lowerHull = new THREE.Mesh(lowerHullGeo, paintMat);
  lowerHull.position.set(0, 0.52, -0.02);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  chassis.add(lowerHull);

  // Sculpted upper hood & rear deck (keeping cabin interior clear for cockpit view)
  const hoodMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.74, 0.16, 1.38),
    paintMat
  );
  hoodMesh.position.set(0, 0.74, -1.42);
  hoodMesh.rotation.x = 0.08;
  hoodMesh.castShadow = true;
  chassis.add(hoodMesh);

  // Center hood aero stripe / vent
  const hoodVent = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.05, 0.85),
    carbonMat
  );
  hoodVent.position.set(0, 0.81, -1.36);
  hoodVent.rotation.x = 0.08;
  chassis.add(hoodVent);

  // Rear decklid
  const rearDeck = new THREE.Mesh(
    new THREE.BoxGeometry(1.74, 0.18, 1.05),
    paintMat
  );
  rearDeck.position.set(0, 0.79, 1.56);
  rearDeck.rotation.x = -0.05;
  rearDeck.castShadow = true;
  chassis.add(rearDeck);

  // Roof & A/B/C pillars (open hollow cabin inside!)
  const cockpitHideGroup = new THREE.Group();
  chassis.add(cockpitHideGroup);

  const roofPanel = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.07, 1.24),
    paintMat
  );
  roofPanel.position.set(0, 1.21, 0.24);
  roofPanel.castShadow = true;
  cockpitHideGroup.add(roofPanel);

  // Left & Right A-pillars
  const pillarGeo = new THREE.BoxGeometry(0.08, 0.56, 0.09);
  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(pillarGeo, carbonMat);
    aPillar.position.set(side * 0.7, 0.99, -0.52);
    aPillar.rotation.x = 0.68;
    aPillar.rotation.z = side * -0.1;
    chassis.add(aPillar);

    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, 0.16), paintMat);
    cPillar.position.set(side * 0.72, 1.01, 0.98);
    cPillar.rotation.x = -0.64;
    cPillar.rotation.z = side * -0.1;
    chassis.add(cPillar);

    // Side mirrors
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.13), carbonMat);
    mirror.position.set(side * 0.98, 0.82, -0.58);
    chassis.add(mirror);
  }

  // Windshield & rear glass (semi-transparent so cockpit camera sees cleanly through!)
  const windshield = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.76),
    glassMat
  );
  windshield.position.set(0, 0.99, -0.54);
  windshield.rotation.x = -Math.PI / 2 + 0.66;
  chassis.add(windshield);

  const rearGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.74),
    glassMat
  );
  rearGlass.position.set(0, 1.02, 1.02);
  rearGlass.rotation.x = Math.PI / 2 - 0.56;
  rearGlass.rotation.y = Math.PI;
  chassis.add(rearGlass);

  // Front splitter & side skirts
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(1.94, 0.07, 0.42),
    carbonMat
  );
  splitter.position.set(0, 0.27, -2.14);
  chassis.add(splitter);

  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.1, 2.35),
      carbonMat
    );
    skirt.position.set(side * 0.92, 0.29, 0.0);
    chassis.add(skirt);
  }

  // Rear diffuser & twin chrome exhaust tips
  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(1.82, 0.16, 0.25),
    carbonMat
  );
  diffuser.position.set(0, 0.31, 2.12);
  chassis.add(diffuser);

  const exhaustGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.22, 12);
  exhaustGeo.rotateX(Math.PI / 2);
  for (const exX of [-0.52, -0.36, 0.36, 0.52]) {
    const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
    pipe.position.set(exX, 0.31, 2.2);
    chassis.add(pipe);
  }

  // Rear Spoiler Wing
  const wingBlade = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 0.06, 0.28),
    carbonMat
  );
  wingBlade.position.set(0, 1.06, 1.98);
  wingBlade.rotation.x = 0.08;
  wingBlade.castShadow = true;
  chassis.add(wingBlade);

  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.14), accentMat);
    strut.position.set(side * 0.54, 0.95, 1.96);
    chassis.add(strut);

    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.34), paintMat);
    endplate.position.set(side * 0.89, 1.05, 1.98);
    chassis.add(endplate);
  }

  // Headlight housings + SpotLights + subtle light beam cones
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });

  const headlights: THREE.SpotLight[] = [];
  const headlightGlows: THREE.Mesh[] = [];
  const beamGeo = new THREE.ConeGeometry(1.5, 11, 16, 1, true);
  beamGeo.translate(0, -5.5, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.12), headlightMat);
    hl.position.set(side * 0.64, 0.56, -2.18);
    chassis.add(hl);

    const spot = new THREE.SpotLight(0xf0f9ff, 0, 58, Math.PI / 5, 0.45, 1.3);
    spot.position.set(side * 0.62, 0.62, -2.15);
    spot.target.position.set(side * 0.5, 0.1, -24);
    chassis.add(spot);
    chassis.add(spot.target);
    headlights.push(spot);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(side * 0.62, 0.56, -2.2);
    beam.visible = false;
    chassis.add(beam);
    headlightGlows.push(beam);
  }

  // Brake & Reverse Taillights
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xffffff,
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.1, 0.08), brakeLightMat);
  tailBar.position.set(0, 0.66, 2.16);
  chassis.add(tailBar);

  for (const side of [-1, 1]) {
    const revLamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.08), reverseLightMat);
    revLamp.position.set(side * 0.58, 0.54, 2.16);
    chassis.add(revLamp);
  }

  // 2. Detailed Cockpit Interior (Dashboard, Gauge Cluster, Steering Wheel!)
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.78,
    metalness: 0.12,
  });
  const dashCowl = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.24, 0.42), dashMat);
  dashCowl.position.set(0, 0.76, -0.58);
  chassis.add(dashCowl);

  const dashTex = createCockpitDashTexture(maxAnisotropy);
  const gaugeScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.16),
    new THREE.MeshBasicMaterial({ map: dashTex })
  );
  gaugeScreen.position.set(-0.32, 0.84, -0.37);
  gaugeScreen.rotation.x = -0.18;
  chassis.add(gaugeScreen);

  // Steering Wheel Pivot (Left-hand drive at x = -0.32)
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.32, 0.84, -0.26);
  steeringWheel.rotation.x = -0.32;
  chassis.add(steeringWheel);

  const wheelRimGeo = new THREE.TorusGeometry(0.155, 0.02, 12, 28);
  const wheelRimMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.6,
    metalness: 0.25,
  });
  steeringWheel.add(new THREE.Mesh(wheelRimGeo, wheelRimMat));

  // Top center racing stripe on steering wheel rim
  const topMarker = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.044, 0.044),
    new THREE.MeshStandardMaterial({ color: spec.colorHex, roughness: 0.4 })
  );
  topMarker.position.set(0, 0.155, 0);
  steeringWheel.add(topMarker);

  // Steering wheel spokes & center hub
  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.028, 0.02), accentMat);
  steeringWheel.add(spokeH);
  const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.02), accentMat);
  spokeV.position.set(0, -0.07, 0);
  steeringWheel.add(spokeV);
  const centerHub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.035, 16),
    carbonMat
  );
  centerHub.rotation.x = Math.PI / 2;
  steeringWheel.add(centerHub);

  // 3. 4 Independent Wheels (Front steering pivots + Roll)
  const wheelRadius = 0.34;
  const wheelWidth = 0.28;
  const wheelZFront = -1.36;
  const wheelZRear = 1.38;
  const wheelX = 0.9;

  const frontLeftSteer = new THREE.Group();
  frontLeftSteer.position.set(-wheelX, wheelRadius, wheelZFront);
  root.add(frontLeftSteer);

  const frontRightSteer = new THREE.Group();
  frontRightSteer.position.set(wheelX, wheelRadius, wheelZFront);
  root.add(frontRightSteer);

  const flWheel = buildWheelMesh(wheelRadius, wheelWidth, spec.caliperHex);
  const frWheel = buildWheelMesh(wheelRadius, wheelWidth, spec.caliperHex);
  frontLeftSteer.add(flWheel);
  frontRightSteer.add(frWheel);

  const rlWheel = buildWheelMesh(wheelRadius, wheelWidth, spec.caliperHex);
  rlWheel.position.set(-wheelX, wheelRadius, wheelZRear);
  root.add(rlWheel);

  const rrWheel = buildWheelMesh(wheelRadius, wheelWidth, spec.caliperHex);
  rrWheel.position.set(wheelX, wheelRadius, wheelZRear);
  root.add(rrWheel);

  // 4. Radial Contact Shadow Grounding Plane (prevents floating look)
  const shadowTex = createContactShadowTexture();
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 5.1),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          m.dispose();
        });
      }
    });
  };

  return {
    root,
    chassis,
    steeringWheel,
    frontLeftSteer,
    frontRightSteer,
    wheelMeshes: [flWheel, frWheel, rlWheel, rrWheel],
    headlights,
    headlightGlows,
    brakeLightMat,
    reverseLightMat,
    cockpitHideGroup,
    dispose,
  };
}

export function buildTrafficCar(colorHex: number): {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
} {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.6,
    roughness: 0.3,
    clearcoat: 0.85,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.18,
    metalness: 0.3,
  });
  const bumperMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.2,
  });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.48, 4.15), bodyMat);
  lower.position.y = 0.52;
  lower.castShadow = true;
  lower.receiveShadow = true;
  root.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 1.95), cabinMat);
  cabin.position.set(0, 0.96, 0.1);
  cabin.castShadow = true;
  root.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.06, 1.6), bodyMat);
  roof.position.set(0, 1.2, 0.12);
  root.add(roof);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.18, 0.16), bumperMat);
  frontBumper.position.set(0, 0.36, -2.08);
  root.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.18, 0.16), bumperMat);
  rearBumper.position.set(0, 0.36, 2.08);
  root.add(rearBumper);

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef3c7,
    emissiveIntensity: 1.5,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 1.2,
  });

  for (const sx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.08), headlightMat);
    hl.position.set(sx, 0.54, -2.08);
    root.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), taillightMat);
    tl.position.set(sx, 0.56, 2.08);
    root.add(tl);
  }

  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.85,
  });

  const positions: [number, number, number][] = [
    [-0.86, 0.33, -1.28],
    [0.86, 0.33, -1.28],
    [-0.86, 0.33, 1.28],
    [0.86, 0.33, 1.28],
  ];
  for (const [wx, wy, wz] of positions) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, wy, wz);
    root.add(w);
    wheels.push(w);
  }

  return { root, wheels, headlightMat, taillightMat };
}

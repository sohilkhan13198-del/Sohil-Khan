import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from '../audio/SoundEngine';
import { CARS } from '../data/gameData';
import type {
  CameraMode,
  MissionResult,
  RaceConfig,
  TelemetryState,
  TimeOfDay,
  TrackId,
} from '../types/game';
import { buildPlayerCar, buildTrafficCar, type PlayerCarRig } from './carBuilder';
import {
  buildTrack,
  findClosestSampleIndex,
  type BuiltTrack,
} from './trackBuilder';

export interface ControlInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. +1 (right)
  horn: boolean;
}

interface TrafficActor {
  rig: ReturnType<typeof buildTrafficCar>;
  sampleFloat: number;
  laneOffset: number;
  targetLaneOffset: number;
  speedMs: number;
  wasAheadOfPlayer: boolean;
}

export interface EngineCallbacks {
  onTelemetry: (telemetry: TelemetryState) => void;
  onMissionComplete: (result: MissionResult) => void;
  onContextLost?: () => void;
}

// Pre-allocated math helpers (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camDesiredPos = new THREE.Vector3();
const _camDesiredLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class RacingEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private showroomGroup: THREE.Group | null = null;

  private playerCar: PlayerCarRig | null = null;
  private builtTrack: BuiltTrack | null = null;
  private traffic: TrafficActor[] = [];

  private sound: SoundEngine;
  private callbacks: EngineCallbacks;

  private mode: 'showcase' | 'race' = 'showcase';
  private paused = false;
  private cameraMode: CameraMode = 'chase';
  private activeConfig: RaceConfig | null = null;

  private input: ControlInput = {
    throttle: 0,
    brake: 0,
    steer: 0,
    horn: false,
  };

  // Physics state
  private carPos = new THREE.Vector3();
  private carHeading = 0; // radians, 0 = -Z
  private speedMs = 0;
  private steerAngle = 0;
  private gear = 1; // -1=R, 0=N, 1..6
  private rpm = 1000;
  private closestSampleIdx = 0;
  private wheelSpin = 0;
  private bodyRoll = 0;
  private bodyPitch = 0;
  private hornCooldown = 0;
  private prevHorn = false;

  // Race / mission state
  private countdownTimer = 3.2;
  private lastCountdownInt = 4;
  private elapsedSec = 0;
  private checkpointsCleared = 0;
  private nextCheckpointListIdx = 1;
  private overtakes = 0;
  private topSpeedReachedKmh = 0;
  private speedTrapHit = false;
  private missionEnded = false;
  private lap = 1;

  private showcaseAngle = 0.55;
  private camCurrentPos = new THREE.Vector3(0, 4, 8);
  private camCurrentLook = new THREE.Vector3(0, 1, 0);

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private lastHudEmit = 0;

  constructor(
    container: HTMLElement,
    sound: SoundEngine,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.sound = sound;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer = renderer;
    this.maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    const scene = new THREE.Scene();
    this.scene = scene;

    // Mandatory Studio Reflection Environment Map
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || 1280) / (container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.15, 950);

    // 3-Point / Outdoor Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4e0, 1.9);
    this.keyLight.position.set(45, 70, 35);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    const d = 32;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 180;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    scene.add(this.keyLight);
    scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x60a5fa, 0.65);
    this.rimLight.position.set(-30, 22, -40);
    scene.add(this.rimLight);

    window.addEventListener('resize', this.handleResize);
    this.startLoop();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public setInput(partial: Partial<ControlInput>): void {
    Object.assign(this.input, partial);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.sound.updateEngine(900, 0, 0, false);
      this.sound.setHorn(false);
    }
  }

  public shiftGear(delta: 1 | -1): void {
    if (this.mode !== 'race' || this.paused) return;
    const next = Math.max(-1, Math.min(6, this.gear + delta));
    if (next !== this.gear) {
      this.gear = next;
      this.sound.playShift();
    }
  }

  public setTransmission(mode: 'auto' | 'manual'): void {
    if (this.activeConfig) {
      this.activeConfig.transmission = mode;
    }
  }

  public setDayNight(timeOfDay: TimeOfDay): void {
    if (this.activeConfig) {
      this.activeConfig.timeOfDay = timeOfDay;
    }
    this.applyAtmosphere(this.activeConfig?.track || 'city', timeOfDay);
  }

  private applyAtmosphere(track: TrackId, timeOfDay: TimeOfDay): void {
    if (timeOfDay === 'day') {
      const sky =
        track === 'city'
          ? 0x7dd3fc
          : track === 'mountain'
          ? 0x93c5fd
          : 0xfdba74;
      const ground =
        track === 'city'
          ? 0x334155
          : track === 'mountain'
          ? 0x3f6212
          : 0x9a5b25;

      this.scene.background = new THREE.Color(sky);
      this.scene.fog = new THREE.FogExp2(sky, 0.0022);
      this.hemiLight.color.setHex(0xe0f2fe);
      this.hemiLight.groundColor.setHex(ground);
      this.hemiLight.intensity = 0.95;

      this.keyLight.color.setHex(0xfffbeb);
      this.keyLight.intensity = 2.05;
      this.rimLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.08;
    } else {
      const nightSky =
        track === 'city'
          ? 0x070b14
          : track === 'mountain'
          ? 0x060b16
          : 0x0c0a14;
      this.scene.background = new THREE.Color(nightSky);
      this.scene.fog = new THREE.FogExp2(nightSky, 0.0038);
      this.hemiLight.color.setHex(0x38bdf8);
      this.hemiLight.groundColor.setHex(0x0f172a);
      this.hemiLight.intensity = 0.48;

      this.keyLight.color.setHex(0x93c5fd);
      this.keyLight.intensity = 0.72;
      this.rimLight.intensity = 0.6;
      this.renderer.toneMappingExposure = 1.18;
    }

    if (this.playerCar) {
      const lightsOn = timeOfDay === 'night';
      this.playerCar.headlights.forEach((spot) => {
        spot.intensity = lightsOn ? 115 : 0;
      });
      this.playerCar.headlightGlows.forEach((glow) => {
        glow.visible = lightsOn;
      });
    }
  }

  private clearWorld(): void {
    if (this.playerCar) {
      this.scene.remove(this.playerCar.root);
      this.playerCar.dispose();
      this.playerCar = null;
    }
    if (this.builtTrack) {
      this.scene.remove(this.builtTrack.group);
      this.builtTrack.dispose();
      this.builtTrack = null;
    }
    if (this.showroomGroup) {
      this.scene.remove(this.showroomGroup);
      this.showroomGroup.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = o as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => mat.dispose());
        }
      });
      this.showroomGroup = null;
    }
    for (const t of this.traffic) {
      this.scene.remove(t.rig.root);
    }
    this.traffic = [];
  }

  public loadShowcase(carId: string): void {
    this.mode = 'showcase';
    this.paused = false;
    this.sound.updateEngine(900, 0, 0, false);
    this.sound.setHorn(false);
    this.clearWorld();

    const spec = CARS.find((c) => c.id === carId) || CARS[0];
    this.scene.background = new THREE.Color(0x090b10);
    this.scene.fog = new THREE.FogExp2(0x090b10, 0.024);
    this.hemiLight.color.setHex(0xbae6fd);
    this.hemiLight.groundColor.setHex(0x0f172a);
    this.hemiLight.intensity = 0.85;
    this.keyLight.color.setHex(0xfff7ed);
    this.keyLight.intensity = 2.2;
    this.keyLight.position.set(8, 12, 8);
    this.keyLight.target.position.set(0, 0.5, 0);

    // Showroom Floor & Turntable Ring
    const showroom = new THREE.Group();
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(28, 48),
      new THREE.MeshStandardMaterial({
        color: 0x0f131a,
        roughness: 0.35,
        metalness: 0.45,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    showroom.add(floor);

    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.6, 0.14, 48),
      new THREE.MeshStandardMaterial({
        color: 0x161b26,
        roughness: 0.28,
        metalness: 0.65,
      })
    );
    podium.position.y = 0.07;
    podium.receiveShadow = true;
    showroom.add(podium);

    const neonRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.48, 0.035, 10, 64),
      new THREE.MeshBasicMaterial({ color: spec.colorHex })
    );
    neonRing.rotation.x = Math.PI / 2;
    neonRing.position.y = 0.145;
    showroom.add(neonRing);

    this.scene.add(showroom);
    this.showroomGroup = showroom;

    const car = buildPlayerCar(spec, this.maxAnisotropy, this.isSoftwareGl);
    car.root.position.set(0, 0.14, 0);
    car.headlightGlows.forEach((g) => (g.visible = true));
    this.scene.add(car.root);
    this.playerCar = car;

    this.camera.fov = 46;
    this.camera.updateProjectionMatrix();
    this.camCurrentPos.set(4.5, 2.2, 5.2);
    this.camCurrentLook.set(0, 0.75, 0);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
  }

  public startRace(config: RaceConfig): void {
    this.activeConfig = { ...config };
    this.mode = 'race';
    this.paused = false;
    this.missionEnded = false;
    this.clearWorld();

    const spec = CARS.find((c) => c.id === config.carId) || CARS[0];
    this.builtTrack = buildTrack(config.track, config.timeOfDay, this.maxAnisotropy);
    this.scene.add(this.builtTrack.group);

    this.playerCar = buildPlayerCar(spec, this.maxAnisotropy, this.isSoftwareGl);
    this.scene.add(this.playerCar.root);

    this.applyAtmosphere(config.track, config.timeOfDay);

    // Spawn player at sample 0 slightly right of center
    const startSample = this.builtTrack.data.samples[0];
    this.carPos.copy(startSample.position).addScaledVector(startSample.right, 2.4);
    this.carHeading = Math.atan2(-startSample.tangent.x, -startSample.tangent.z);
    this.closestSampleIdx = 0;
    this.speedMs = 0;
    this.steerAngle = 0;
    this.gear = 1;
    this.rpm = 1100;
    this.wheelSpin = 0;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.elapsedSec = 0;
    this.checkpointsCleared = 0;
    this.nextCheckpointListIdx = 1;
    this.overtakes = 0;
    this.topSpeedReachedKmh = 0;
    this.speedTrapHit = false;
    this.lap = 1;
    this.countdownTimer = config.mode === 'mission' ? 3.2 : 0;
    this.lastCountdownInt = 4;

    this.playerCar.root.position.copy(this.carPos);
    this.playerCar.root.rotation.y = this.carHeading;

    // Position glowing beacon at checkpoint 1
    this.updateActiveBeacon();

    // Spawn 7 AI Traffic / Rival Cars spread around the circuit
    const trafficColors = [0x38bdf8, 0xa855f7, 0x22c55e, 0xf97316, 0xe2e8f0, 0xfacc15, 0xec4899];
    const samples = this.builtTrack.data.samples;
    for (let i = 0; i < 7; i++) {
      const sFloat = Math.floor(((i + 1) / 8) * samples.length);
      const lane = i % 2 === 0 ? -4.2 : 4.2;
      const rig = buildTrafficCar(trafficColors[i % trafficColors.length]);
      if (config.timeOfDay === 'day') {
        rig.headlightMat.emissiveIntensity = 0.2;
      }
      this.scene.add(rig.root);
      this.traffic.push({
        rig,
        sampleFloat: sFloat,
        laneOffset: lane,
        targetLaneOffset: lane,
        speedMs: 18 + (i % 4) * 5.2,
        wasAheadOfPlayer: true,
      });
    }

    // Snap camera immediately on race start
    const sinH = Math.sin(this.carHeading);
    const cosH = Math.cos(this.carHeading);
    this.camCurrentPos.set(
      this.carPos.x + sinH * 6.5,
      this.carPos.y + 2.6,
      this.carPos.z + cosH * 6.5
    );
    this.camCurrentLook.set(
      this.carPos.x - sinH * 8,
      this.carPos.y + 1.0,
      this.carPos.z - cosH * 8
    );
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private updateActiveBeacon(): void {
    if (!this.builtTrack) return;
    const cpSampleIdx =
      this.builtTrack.data.checkpointIndices[this.nextCheckpointListIdx];
    const s = this.builtTrack.data.samples[cpSampleIdx];
    this.builtTrack.activeBeacon.position.copy(s.position);
    this.builtTrack.activeBeacon.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
  }

  private startLoop(): void {
    this.clock.start();
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.update(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number): void {
    if (this.mode === 'showcase') {
      if (this.playerCar) {
        this.showcaseAngle += dt * 0.42;
        this.playerCar.root.rotation.y = this.showcaseAngle;
        this.playerCar.wheelMeshes.forEach((w) => {
          w.rotation.x -= dt * 0.6;
        });
      }
      return;
    }

    if (this.paused || !this.playerCar || !this.builtTrack || !this.activeConfig) {
      return;
    }

    const spec = CARS.find((c) => c.id === this.activeConfig!.carId) || CARS[0];
    const samples = this.builtTrack.data.samples;
    const totalSamples = samples.length;

    // Countdown handling
    if (this.countdownTimer > 0) {
      this.countdownTimer = Math.max(0, this.countdownTimer - dt);
      const ceilVal = Math.ceil(this.countdownTimer);
      if (ceilVal < this.lastCountdownInt && ceilVal >= 1 && ceilVal <= 3) {
        this.lastCountdownInt = ceilVal;
        this.sound.playCountdown(false);
      }
      if (this.countdownTimer === 0 && this.lastCountdownInt !== 0) {
        this.lastCountdownInt = 0;
        this.sound.playCountdown(true);
      }
    }

    const canDrive = this.countdownTimer <= 0 && !this.missionEnded;
    if (canDrive) {
      this.elapsedSec += dt;
    }

    // Horn sound + headlight flash + traffic nudge
    const hornNow = this.input.horn;
    if (hornNow !== this.prevHorn) {
      this.sound.setHorn(hornNow);
      this.prevHorn = hornNow;
    }
    if (hornNow) {
      this.hornCooldown = 0.25;
      if (this.playerCar) {
        this.playerCar.headlights.forEach((s) => (s.intensity = 175));
      }
    } else {
      this.hornCooldown = Math.max(0, this.hornCooldown - dt);
      if (this.playerCar) {
        const base = this.activeConfig.timeOfDay === 'night' ? 115 : 0;
        this.playerCar.headlights.forEach((s) => (s.intensity = base));
      }
    }

    // Driving Physics
    const throttle = canDrive ? this.input.throttle : 0;
    const brake = canDrive ? this.input.brake : 0;
    const rawSteer = canDrive ? this.input.steer : 0;

    const speedKmh = Math.abs(this.speedMs * 3.6);
    if (speedKmh > this.topSpeedReachedKmh) {
      this.topSpeedReachedKmh = speedKmh;
    }

    // Transmission logic (Auto vs Manual)
    const isAuto = this.activeConfig.transmission === 'auto';
    if (isAuto && canDrive) {
      if (this.speedMs < 0.8 && brake > 0.2 && throttle < 0.1) {
        this.gear = -1;
      } else if (this.gear <= 0 && throttle > 0.1) {
        this.gear = 1;
      } else if (this.gear >= 1) {
        const currentGearMax = spec.gearMaxSpeeds[this.gear - 1];
        const prevGearMax = this.gear > 1 ? spec.gearMaxSpeeds[this.gear - 2] : 0;
        if (speedKmh > currentGearMax * 0.94 && this.gear < 6) {
          this.gear += 1;
          this.sound.playShift();
        } else if (speedKmh < prevGearMax * 0.72 && this.gear > 1) {
          this.gear -= 1;
          this.sound.playShift();
        }
      }
    }

    const gearTorqueTable = [2.25, 1.55, 1.2, 0.95, 0.78, 0.64];
    let accelMs2 = 0;

    if (this.gear === -1) {
      // Reverse gear
      if (throttle > 0.05) {
        accelMs2 = -13.5 * spec.accelForce * throttle;
      } else if (brake > 0.05) {
        accelMs2 = 24 * spec.braking * brake;
      }
      if (this.speedMs < -55 / 3.6) {
        accelMs2 = Math.max(0, accelMs2);
      }
    } else if (this.gear === 0) {
      // Neutral: revs only, coasts gently
      if (brake > 0.05) {
        accelMs2 = -Math.sign(this.speedMs) * 26 * spec.braking * brake;
      }
    } else {
      const gearMaxMs = spec.gearMaxSpeeds[this.gear - 1] / 3.6;
      const torque = gearTorqueTable[this.gear - 1];
      if (throttle > 0.05) {
        if (this.speedMs < gearMaxMs) {
          accelMs2 = 16.5 * spec.accelForce * torque * throttle;
        } else {
          // Soft rev-limiter
          accelMs2 = -3.0;
        }
      }
      if (brake > 0.05) {
        if (this.speedMs > 0.6) {
          accelMs2 -= 30 * spec.braking * brake;
        } else if (isAuto && throttle < 0.05) {
          accelMs2 -= 11 * brake;
        }
      }
    }

    // Track & shoulder detection
    this.closestSampleIdx = findClosestSampleIndex(
      samples,
      this.carPos.x,
      this.carPos.z,
      this.closestSampleIdx
    );
    const nearest = samples[this.closestSampleIdx];
    _v1.subVectors(this.carPos, nearest.position);
    const lateral = _v1.dot(nearest.right);
    const halfW = this.builtTrack.data.roadHalfWidth;
    const offRoad = Math.abs(lateral) > halfW - 0.5;

    // Aerodynamic + rolling drag
    const dragCoeff = offRoad ? 0.048 : 0.0115;
    const rollingDrag = this.speedMs * 0.14 + Math.sign(this.speedMs) * this.speedMs * this.speedMs * dragCoeff;
    this.speedMs += (accelMs2 - rollingDrag) * dt;

    if (Math.abs(this.speedMs) < 0.08 && throttle < 0.05 && brake < 0.05) {
      this.speedMs = 0;
    }

    // RPM calculation
    if (this.gear === 0) {
      const targetRpm = 1000 + throttle * 6400;
      this.rpm = THREE.MathUtils.damp(this.rpm, targetRpm, 9, dt);
    } else if (this.gear === -1) {
      const targetRpm = 1100 + (Math.abs(this.speedMs * 3.6) / 55) * 5800 + throttle * 600;
      this.rpm = THREE.MathUtils.damp(this.rpm, targetRpm, 10, dt);
    } else {
      const gearMax = spec.gearMaxSpeeds[this.gear - 1];
      const gearMin = this.gear > 1 ? spec.gearMaxSpeeds[this.gear - 2] * 0.55 : 0;
      const ratio = THREE.MathUtils.clamp((speedKmh - gearMin) / Math.max(15, gearMax - gearMin), 0, 1);
      const targetRpm = 1150 + ratio * 6400 + throttle * 350;
      this.rpm = THREE.MathUtils.damp(this.rpm, targetRpm, 11, dt);
    }

    // Steering response
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, rawSteer, 11, dt);
    const speedFactor = THREE.MathUtils.clamp(Math.abs(this.speedMs) / 14, 0, 1);
    const highSpeedTighten = 1 - THREE.MathUtils.clamp((speedKmh - 90) / 260, 0, 0.52);
    const reverseSign = this.speedMs < -0.5 ? -1 : 1;
    const turnRate = -this.steerAngle * 1.95 * spec.handling * speedFactor * highSpeedTighten * reverseSign;
    this.carHeading += turnRate * dt;

    // Move car along heading (-Z forward)
    const sinH = Math.sin(this.carHeading);
    const cosH = Math.cos(this.carHeading);
    this.carPos.x += -sinH * this.speedMs * dt;
    this.carPos.z += -cosH * this.speedMs * dt;

    // Keep car inside guardrails with clean wall deflection
    _v1.subVectors(this.carPos, nearest.position);
    const newLateral = _v1.dot(nearest.right);
    const guardrailLimit = halfW + 0.65;
    if (Math.abs(newLateral) > guardrailLimit) {
      const sign = Math.sign(newLateral);
      const excess = Math.abs(newLateral) - guardrailLimit;
      this.carPos.addScaledVector(nearest.right, -sign * excess);
      this.speedMs *= 0.86;
      // Align heading slightly back toward track tangent
      const trackYaw = Math.atan2(-nearest.tangent.x, -nearest.tangent.z);
      let diff = trackYaw - this.carHeading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.carHeading += diff * 0.25;
      if (speedKmh > 35) {
        this.sound.playCollision(0.35);
      }
    }

    // Smooth elevation tracking on hills/ramps
    this.carPos.y = THREE.MathUtils.damp(this.carPos.y, nearest.position.y, 16, dt);

    // Update Player Car Visuals (position, yaw, suspension pitch/roll, wheel steer & roll)
    this.playerCar.root.position.copy(this.carPos);
    this.playerCar.root.rotation.y = this.carHeading;

    const targetRoll = this.steerAngle * speedFactor * 0.055;
    const targetPitch = THREE.MathUtils.clamp(-accelMs2 * 0.0022, -0.045, 0.045);
    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, targetRoll, 9, dt);
    this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, targetPitch, 9, dt);
    this.playerCar.chassis.rotation.z = this.bodyRoll;
    this.playerCar.chassis.rotation.x = this.bodyPitch;

    this.playerCar.frontLeftSteer.rotation.y = -this.steerAngle * 0.42;
    this.playerCar.frontRightSteer.rotation.y = -this.steerAngle * 0.42;
    this.playerCar.steeringWheel.rotation.z = -this.steerAngle * 1.45;

    this.wheelSpin -= (this.speedMs * dt) / 0.34;
    this.playerCar.wheelMeshes.forEach((w) => {
      w.rotation.x = this.wheelSpin;
    });

    const isBrakingVisual = brake > 0.12 && this.speedMs > 0.5;
    this.playerCar.brakeLightMat.emissiveIntensity = isBrakingVisual ? 3.5 : 0.75;
    this.playerCar.reverseLightMat.emissiveIntensity = this.gear === -1 ? 2.8 : 0.0;

    // Follow KeyLight Shadow Camera with player
    this.keyLight.position.set(this.carPos.x + 38, this.carPos.y + 62, this.carPos.z + 28);
    this.keyLight.target.position.copy(this.carPos);

    // Update AI Traffic / Rival Cars + Collision + Overtake Tracking
    for (const actor of this.traffic) {
      actor.sampleFloat = (actor.sampleFloat + (actor.speedMs * dt) / (this.builtTrack.data.totalLength / totalSamples)) % totalSamples;
      const idx0 = Math.floor(actor.sampleFloat) % totalSamples;
      const idx1 = (idx0 + 1) % totalSamples;
      const frac = actor.sampleFloat - Math.floor(actor.sampleFloat);

      const s0 = samples[idx0];
      const s1 = samples[idx1];
      _v1.lerpVectors(s0.position, s1.position, frac);
      _v2.lerpVectors(s0.right, s1.right, frac).normalize();
      _v3.lerpVectors(s0.tangent, s1.tangent, frac).normalize();

      // If player honks nearby behind them, they yield gently toward the outer lane!
      const distToPlayer = _v1.distanceTo(this.carPos);
      if (hornNow && distToPlayer < 26) {
        actor.targetLaneOffset = actor.laneOffset >= 0 ? 5.8 : -5.8;
      }
      actor.laneOffset = THREE.MathUtils.damp(actor.laneOffset, actor.targetLaneOffset, 3.5, dt);

      _v1.addScaledVector(_v2, actor.laneOffset);
      actor.rig.root.position.copy(_v1);
      actor.rig.root.rotation.y = Math.atan2(-_v3.x, -_v3.z);

      actor.rig.wheels.forEach((w) => {
        w.rotation.x -= (actor.speedMs * dt) / 0.33;
      });

      // Bounding collision check with player
      const dx = this.carPos.x - _v1.x;
      const dz = this.carPos.z - _v1.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < 7.8 && Math.abs(this.carPos.y - _v1.y) < 2.0) {
        const dist = Math.max(0.1, Math.sqrt(distSq));
        const push = (2.8 - dist) * 0.65;
        this.carPos.x += (dx / dist) * push;
        this.carPos.z += (dz / dist) * push;
        this.speedMs *= 0.72;
        this.sound.playCollision(0.8);
      }

      // Overtake detection around circular sample indices
      let deltaSamples = idx0 - this.closestSampleIdx;
      if (deltaSamples > totalSamples / 2) deltaSamples -= totalSamples;
      if (deltaSamples < -totalSamples / 2) deltaSamples += totalSamples;

      const isAhead = deltaSamples > 0;
      if (actor.wasAheadOfPlayer && !isAhead && Math.abs(deltaSamples) < 24 && this.speedMs > 5) {
        this.overtakes += 1;
      }
      actor.wasAheadOfPlayer = isAhead;
    }

    // Wrong way indicator
    const carForwardX = -sinH;
    const carForwardZ = -cosH;
    const dotForward = carForwardX * nearest.tangent.x + carForwardZ * nearest.tangent.z;
    const wrongWay = this.speedMs > 4 && dotForward < -0.35;

    // Checkpoint & Mission Progress
    const cpList = this.builtTrack.data.checkpointIndices;
    const targetSampleIdx = cpList[this.nextCheckpointListIdx];
    const targetPos = samples[targetSampleIdx].position;
    const distToCp = Math.hypot(this.carPos.x - targetPos.x, this.carPos.z - targetPos.z);

    // Animate beacon ring
    this.builtTrack.activeBeacon.rotation.z += dt * 1.4;

    if (distToCp < 15.5) {
      this.checkpointsCleared += 1;
      this.nextCheckpointListIdx = (this.nextCheckpointListIdx + 1) % cpList.length;
      if (this.nextCheckpointListIdx === 1 && this.checkpointsCleared >= cpList.length) {
        this.lap = Math.floor(this.checkpointsCleared / cpList.length) + 1;
      }
      this.updateActiveBeacon();
      this.sound.playCheckpoint();
    }

    // Speed trap mission check
    const mission = this.activeConfig.mission;
    if (mission?.targetSpeedKmh && speedKmh >= mission.targetSpeedKmh) {
      this.speedTrapHit = true;
    }

    // Evaluate Mission Completion / Time Out
    if (this.activeConfig.mode === 'mission' && mission && !this.missionEnded) {
      const timeRemaining = Math.max(0, mission.timeLimitSec - this.elapsedSec);
      const cpDone = this.checkpointsCleared >= mission.targetCheckpoints;
      const overtakeDone = !mission.targetOvertakes || this.overtakes >= mission.targetOvertakes;
      const speedDone = !mission.targetSpeedKmh || this.speedTrapHit;

      if (cpDone && overtakeDone && speedDone) {
        this.missionEnded = true;
        const ratio = timeRemaining / mission.timeLimitSec;
        const stars = ratio >= 0.35 ? 3 : ratio >= 0.16 ? 2 : 1;
        this.sound.updateEngine(900, 0, 0, false);
        this.sound.setHorn(false);
        this.callbacks.onMissionComplete({
          missionId: mission.id,
          missionTitle: mission.title,
          completed: true,
          elapsedSec: this.elapsedSec,
          topSpeedKmh: Math.round(this.topSpeedReachedKmh),
          stars,
          summary: `Completed in ${this.elapsedSec.toFixed(1)}s · Top speed ${Math.round(this.topSpeedReachedKmh)} km/h`,
        });
      } else if (timeRemaining <= 0) {
        this.missionEnded = true;
        this.sound.updateEngine(900, 0, 0, false);
        this.sound.setHorn(false);
        this.callbacks.onMissionComplete({
          missionId: mission.id,
          missionTitle: mission.title,
          completed: false,
          elapsedSec: mission.timeLimitSec,
          topSpeedKmh: Math.round(this.topSpeedReachedKmh),
          stars: 0,
          summary: `Time expired at ${this.checkpointsCleared}/${mission.targetCheckpoints} checkpoints.`,
        });
      }
    }

    // Update Camera (Behind Car vs Inside Cockpit)
    if (this.cameraMode === 'chase') {
      const speedRatio = THREE.MathUtils.clamp(speedKmh / 260, 0, 1);
      const desiredFov = 62 + speedRatio * 14;
      if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 6, dt);
        this.camera.updateProjectionMatrix();
      }

      const distBack = 6.3 + speedRatio * 0.9;
      _camDesiredPos.set(
        this.carPos.x + sinH * distBack,
        this.carPos.y + 2.45 + this.bodyPitch * 1.5,
        this.carPos.z + cosH * distBack
      );
      _camDesiredLook.set(
        this.carPos.x - sinH * 9.5,
        this.carPos.y + 1.05,
        this.carPos.z - cosH * 9.5
      );

      this.camCurrentPos.x = THREE.MathUtils.damp(this.camCurrentPos.x, _camDesiredPos.x, 12, dt);
      this.camCurrentPos.y = THREE.MathUtils.damp(this.camCurrentPos.y, _camDesiredPos.y, 10, dt);
      this.camCurrentPos.z = THREE.MathUtils.damp(this.camCurrentPos.z, _camDesiredPos.z, 12, dt);

      this.camCurrentLook.x = THREE.MathUtils.damp(this.camCurrentLook.x, _camDesiredLook.x, 15, dt);
      this.camCurrentLook.y = THREE.MathUtils.damp(this.camCurrentLook.y, _camDesiredLook.y, 14, dt);
      this.camCurrentLook.z = THREE.MathUtils.damp(this.camCurrentLook.z, _camDesiredLook.z, 15, dt);

      this.camera.position.copy(this.camCurrentPos);
      this.camera.lookAt(this.camCurrentLook);
    } else {
      // Inside Car (Cockpit View) — driver seat (-0.32, 1.06, 0.14) in car space
      const desiredFov = 74;
      if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 10, dt);
        this.camera.updateProjectionMatrix();
      }

      const localX = -0.32;
      const localY = 1.07 + this.bodyPitch * 0.3;
      const localZ = 0.12;
      const worldX = this.carPos.x + localX * cosH + localZ * sinH;
      const worldZ = this.carPos.z - localX * sinH + localZ * cosH;

      this.camera.position.set(worldX, this.carPos.y + localY, worldZ);

      const lookLocalZ = -22;
      const lookX = this.carPos.x + localX * cosH + lookLocalZ * sinH;
      const lookZ = this.carPos.z - localX * sinH + lookLocalZ * cosH;
      this.camera.lookAt(lookX, this.carPos.y + 0.94, lookZ);
      this.camCurrentPos.copy(this.camera.position);
    }

    // Audio slip + engine RPM update
    const lateralSlip = Math.abs(this.steerAngle) * THREE.MathUtils.clamp((speedKmh - 75) / 140, 0, 1);
    const brakeSlip = isBrakingVisual && speedKmh > 65 ? 0.75 : 0;
    this.sound.updateEngine(this.rpm, throttle, Math.max(lateralSlip, brakeSlip), !this.missionEnded);

    // Emit HUD telemetry at ~20Hz so React UI stays silky smooth
    const now = performance.now();
    if (now - this.lastHudEmit > 45) {
      this.lastHudEmit = now;
      this.callbacks.onTelemetry({
        speedKmh: Math.round(speedKmh),
        rpm: Math.round(this.rpm),
        gear: this.gear,
        checkpointsCleared: this.checkpointsCleared,
        checkpointsTotal: mission ? mission.targetCheckpoints : cpList.length,
        overtakes: this.overtakes,
        elapsedSec: this.elapsedSec,
        timeRemainingSec: mission ? Math.max(0, mission.timeLimitSec - this.elapsedSec) : 0,
        topSpeedReachedKmh: Math.round(this.topSpeedReachedKmh),
        speedTrapHit: this.speedTrapHit,
        isBraking: isBrakingVisual,
        isReversing: this.gear === -1 && this.speedMs < -0.5,
        hornActive: hornNow,
        wrongWay,
        countdown: Math.ceil(this.countdownTimer),
        lap: this.lap,
      });
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.clearWorld();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

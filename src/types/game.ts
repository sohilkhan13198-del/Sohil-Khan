export type TrackId = 'city' | 'mountain' | 'desert';
export type TimeOfDay = 'day' | 'night';
export type CameraMode = 'chase' | 'cockpit';
export type TransmissionMode = 'auto' | 'manual';
export type SteeringStyle = 'wheel' | 'buttons';
export type GameScreen = 'menu' | 'racing';

export interface CarSpec {
  id: string;
  name: string;
  category: string;
  colorHex: string;
  accentHex: string;
  caliperHex: string;
  topSpeedKmh: number;
  accelForce: number;
  handling: number;
  braking: number;
  gearMaxSpeeds: number[]; // Speeds in km/h for gears 1..6
  description: string;
}

export type MissionObjectiveType = 'checkpoints' | 'overtake' | 'speed_trap' | 'circuit';

export interface MissionSpec {
  id: string;
  title: string;
  track: TrackId;
  timeOfDay: TimeOfDay;
  objectiveType: MissionObjectiveType;
  targetCheckpoints: number;
  targetOvertakes?: number;
  targetSpeedKmh?: number;
  timeLimitSec: number;
  description: string;
}

export interface RaceConfig {
  mode: 'mission' | 'freedrive';
  mission: MissionSpec | null;
  track: TrackId;
  timeOfDay: TimeOfDay;
  carId: string;
  transmission: TransmissionMode;
}

export interface TelemetryState {
  speedKmh: number;
  rpm: number;
  gear: number; // -1 = R, 0 = N, 1..6
  checkpointsCleared: number;
  checkpointsTotal: number;
  overtakes: number;
  elapsedSec: number;
  timeRemainingSec: number;
  topSpeedReachedKmh: number;
  speedTrapHit: boolean;
  isBraking: boolean;
  isReversing: boolean;
  hornActive: boolean;
  wrongWay: boolean;
  countdown: number; // 3, 2, 1, 0 (GO)
  lap: number;
}

export interface MissionResult {
  missionId: string;
  missionTitle: string;
  completed: boolean;
  elapsedSec: number;
  topSpeedKmh: number;
  stars: number;
  summary: string;
}

export interface SavedProgress {
  bestTimes: Record<string, number>;
  starsByMission: Record<string, number>;
  selectedCarId: string;
  transmission: TransmissionMode;
  steeringStyle: SteeringStyle;
}

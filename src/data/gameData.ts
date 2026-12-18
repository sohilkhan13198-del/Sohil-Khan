import type { CarSpec, MissionSpec, TrackId } from '../types/game';

export const CARS: CarSpec[] = [
  {
    id: 'apex-gtr',
    name: 'Apex GT-R',
    category: 'Street Coupe',
    colorHex: '#dc2626',
    accentHex: '#18181b',
    caliperHex: '#f59e0b',
    topSpeedKmh: 268,
    accelForce: 1.0,
    handling: 0.94,
    braking: 1.0,
    gearMaxSpeeds: [48, 86, 132, 178, 224, 268],
    description: 'Balanced twin-turbo street coupe with crisp steering response.',
  },
  {
    id: 'valkyrie-rs',
    name: 'Valkyrie RS',
    category: 'Track Spec',
    colorHex: '#2563eb',
    accentHex: '#0f172a',
    caliperHex: '#38bdf8',
    topSpeedKmh: 258,
    accelForce: 0.96,
    handling: 1.12,
    braking: 1.12,
    gearMaxSpeeds: [46, 84, 128, 172, 218, 258],
    description: 'High-downforce chassis tuned for tight mountain hairpins.',
  },
  {
    id: 'solstice-v8',
    name: 'Solstice V8',
    category: 'Muscle GT',
    colorHex: '#f59e0b',
    accentHex: '#111827',
    caliperHex: '#ef4444',
    topSpeedKmh: 286,
    accelForce: 1.08,
    handling: 0.85,
    braking: 0.92,
    gearMaxSpeeds: [54, 96, 146, 196, 244, 286],
    description: 'Long-gear V8 power built for desert highway top speed runs.',
  },
  {
    id: 'spectre-evx',
    name: 'Spectre EV-X',
    category: 'Hyper GT',
    colorHex: '#e2e8f0',
    accentHex: '#06b6d4',
    caliperHex: '#06b6d4',
    topSpeedKmh: 278,
    accelForce: 1.18,
    handling: 1.02,
    braking: 1.06,
    gearMaxSpeeds: [52, 94, 142, 190, 236, 278],
    description: 'Instant low-end launch with dual-motor all-wheel traction.',
  },
];

export interface TrackMeta {
  id: TrackId;
  name: string;
  subtitle: string;
  lengthLabel: string;
  surfaceLabel: string;
}

export const TRACKS: TrackMeta[] = [
  {
    id: 'city',
    name: 'Metro Boulevard',
    subtitle: 'Urban avenues, illuminated towers, wide sweepers',
    lengthLabel: '2.1 km Loop',
    surfaceLabel: 'Urban Asphalt',
  },
  {
    id: 'mountain',
    name: 'Alpine Ridge Pass',
    subtitle: 'Elevation climbs, tunnel arch, pine-lined curves',
    lengthLabel: '2.4 km Loop',
    surfaceLabel: 'Mountain Tarmac',
  },
  {
    id: 'desert',
    name: 'Redrock Canyon',
    subtitle: 'Sandstone mesas, high-speed straights, sweeping bends',
    lengthLabel: '2.6 km Loop',
    surfaceLabel: 'Desert Highway',
  },
];

export const MISSIONS: MissionSpec[] = [
  {
    id: 'city-day-blitz',
    title: 'Downtown Checkpoint Blitz',
    track: 'city',
    timeOfDay: 'day',
    objectiveType: 'checkpoints',
    targetCheckpoints: 10,
    timeLimitSec: 75,
    description: 'Thread through midday city avenues and clear 10 checkpoints before time runs out.',
  },
  {
    id: 'city-night-neon',
    title: 'Midnight Avenue Sprint',
    track: 'city',
    timeOfDay: 'night',
    objectiveType: 'checkpoints',
    targetCheckpoints: 12,
    timeLimitSec: 82,
    description: 'Switch on your headlights and tear through 12 downtown checkpoints at night.',
  },
  {
    id: 'mountain-day-circuit',
    title: 'Alpine Summit Circuit',
    track: 'mountain',
    timeOfDay: 'day',
    objectiveType: 'circuit',
    targetCheckpoints: 14,
    timeLimitSec: 95,
    description: 'Master elevation climbs, tunnel exits, and tight guardrails across 14 checkpoints.',
  },
  {
    id: 'mountain-night-duel',
    title: 'Ridge Moonlight Overtake',
    track: 'mountain',
    timeOfDay: 'night',
    objectiveType: 'overtake',
    targetCheckpoints: 10,
    targetOvertakes: 4,
    timeLimitSec: 92,
    description: 'Pass 4 rival cars on the dark mountain pass while clearing 10 checkpoints.',
  },
  {
    id: 'desert-day-trap',
    title: 'Canyon Speed Trap',
    track: 'desert',
    timeOfDay: 'day',
    objectiveType: 'speed_trap',
    targetCheckpoints: 10,
    targetSpeedKmh: 220,
    timeLimitSec: 78,
    description: 'Reach 220 km/h on the desert straight and clear 10 canyon checkpoints.',
  },
  {
    id: 'desert-night-finale',
    title: 'Horizon Night Finale',
    track: 'desert',
    timeOfDay: 'night',
    objectiveType: 'overtake',
    targetCheckpoints: 14,
    targetOvertakes: 5,
    timeLimitSec: 105,
    description: 'Overtake 5 rivals under desert starlight and clear 14 checkpoints.',
  },
];

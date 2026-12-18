import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundEngine } from './audio/SoundEngine';
import { BeginnerGuideModal } from './components/BeginnerGuideModal';
import { GarageMenu } from './components/GarageMenu';
import { MissionResultModal } from './components/MissionResultModal';
import { RaceHUD } from './components/RaceHUD';
import { CARS } from './data/gameData';
import { RacingEngine } from './three/RacingEngine';
import type {
  CameraMode,
  GameScreen,
  MissionResult,
  RaceConfig,
  SavedProgress,
  TelemetryState,
  TimeOfDay,
  TransmissionMode,
} from './types/game';

const STORAGE_KEY = 'street_racer_progress_v1';

const DEFAULT_PROGRESS: SavedProgress = {
  bestTimes: {},
  starsByMission: {},
  selectedCarId: CARS[0].id,
  transmission: 'auto',
  steeringStyle: 'wheel',
};

const INITIAL_TELEMETRY: TelemetryState = {
  speedKmh: 0,
  rpm: 1000,
  gear: 1,
  checkpointsCleared: 0,
  checkpointsTotal: 10,
  overtakes: 0,
  elapsedSec: 0,
  timeRemainingSec: 0,
  topSpeedReachedKmh: 0,
  speedTrapHit: false,
  isBraking: false,
  isReversing: false,
  hornActive: false,
  wrongWay: false,
  countdown: 0,
  lap: 1,
};

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<RacingEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [progress, setProgress] = useState<SavedProgress>(loadProgress);
  const [screen, setScreen] = useState<GameScreen>('menu');
  const [raceConfig, setRaceConfig] = useState<RaceConfig | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryState>(INITIAL_TELEMETRY);
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [missionResult, setMissionResult] = useState<MissionResult | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Keyboard state refs so simultaneous key presses combine smoothly
  const keysRef = useRef<Record<string, boolean>>({});
  const screenRef = useRef<GameScreen>('menu');
  screenRef.current = screen;

  // Persist progress
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage quota issues
    }
  }, [progress]);

  // Mount WebGL RacingEngine once inside isolated ref container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const sound = new SoundEngine();
    soundRef.current = sound;

    const engine = new RacingEngine(mount, sound, {
      onTelemetry: (t) => setTelemetry(t),
      onMissionComplete: (res) => {
        setMissionResult(res);
        if (res.completed) {
          setProgress((prev) => {
            const prevBest = prev.bestTimes[res.missionId];
            const prevStars = prev.starsByMission[res.missionId] || 0;
            return {
              ...prev,
              bestTimes: {
                ...prev.bestTimes,
                [res.missionId]:
                  prevBest !== undefined ? Math.min(prevBest, res.elapsedSec) : res.elapsedSec,
              },
              starsByMission: {
                ...prev.starsByMission,
                [res.missionId]: Math.max(prevStars, res.stars),
              },
            };
          });
        }
      },
      onContextLost: () => setContextLost(true),
    });

    engine.loadShowcase(progress.selectedCarId);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      sound.dispose();
      engineRef.current = null;
      soundRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard driving controls (W/S/A/D, Arrows, Q/E gears, C camera, H horn, Esc pause)
  useEffect(() => {
    const syncKeyboardInputs = () => {
      const engine = engineRef.current;
      if (!engine || screenRef.current !== 'racing') return;
      const k = keysRef.current;
      const throttle = k['KeyW'] || k['ArrowUp'] ? 1 : 0;
      const brake = k['KeyS'] || k['ArrowDown'] ? 1 : 0;
      const left = k['KeyA'] || k['ArrowLeft'] ? -1 : 0;
      const right = k['KeyD'] || k['ArrowRight'] ? 1 : 0;
      const horn = !!k['KeyH'];
      engine.setInput({
        throttle,
        brake,
        steer: left + right,
        horn,
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (screenRef.current !== 'racing') return;
      soundRef.current?.init();

      if (!e.repeat) {
        if (e.code === 'KeyE') {
          engineRef.current?.shiftGear(1);
        } else if (e.code === 'KeyQ') {
          engineRef.current?.shiftGear(-1);
        } else if (e.code === 'KeyC') {
          setCameraMode((prev) => {
            const next = prev === 'chase' ? 'cockpit' : 'chase';
            engineRef.current?.setCameraMode(next);
            return next;
          });
        } else if (e.code === 'Escape') {
          setPaused((prev) => {
            const next = !prev;
            engineRef.current?.setPaused(next);
            return next;
          });
        }
      }

      keysRef.current[e.code] = true;
      syncKeyboardInputs();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
      syncKeyboardInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleSelectCar = useCallback((carId: string) => {
    setProgress((prev) => ({ ...prev, selectedCarId: carId }));
    if (screenRef.current === 'menu') {
      engineRef.current?.loadShowcase(carId);
    }
  }, []);

  const handleChangeTransmission = useCallback((mode: TransmissionMode) => {
    setProgress((prev) => ({ ...prev, transmission: mode }));
    engineRef.current?.setTransmission(mode);
  }, []);

  const handleStartRace = useCallback((config: RaceConfig) => {
    soundRef.current?.init();
    setRaceConfig(config);
    setMissionResult(null);
    setPaused(false);
    setScreen('racing');
    engineRef.current?.setCameraMode(cameraMode);
    engineRef.current?.startRace(config);
  }, [cameraMode]);

  const handleToggleCamera = useCallback(() => {
    setCameraMode((prev) => {
      const next = prev === 'chase' ? 'cockpit' : 'chase';
      engineRef.current?.setCameraMode(next);
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    soundRef.current?.init();
    setMuted((prev) => {
      const next = !prev;
      soundRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      engineRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const handleToggleTransmission = useCallback(() => {
    setProgress((prev) => {
      const next: TransmissionMode = prev.transmission === 'auto' ? 'manual' : 'auto';
      setRaceConfig((rc) => (rc ? { ...rc, transmission: next } : rc));
      engineRef.current?.setTransmission(next);
      return { ...prev, transmission: next };
    });
  }, []);

  const handleToggleSteeringStyle = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      steeringStyle: prev.steeringStyle === 'wheel' ? 'buttons' : 'wheel',
    }));
  }, []);

  const handleToggleDayNight = useCallback((next: TimeOfDay) => {
    setRaceConfig((rc) => (rc ? { ...rc, timeOfDay: next } : rc));
    engineRef.current?.setDayNight(next);
  }, []);

  const handleExitToMenu = useCallback(() => {
    setPaused(false);
    setMissionResult(null);
    setScreen('menu');
    engineRef.current?.loadShowcase(progress.selectedCarId);
  }, [progress.selectedCarId]);

  const handleRetry = useCallback(() => {
    if (!raceConfig) return;
    handleStartRace(raceConfig);
  }, [raceConfig, handleStartRace]);

  const activeCar = CARS.find((c) => c.id === progress.selectedCarId) || CARS[0];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090b10]">
      {/* Dedicated WebGL Mount Container (never unmounted by UI state) */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950 p-6 text-center">
          <div className="max-w-sm space-y-3">
            <h2 className="font-display text-xl font-bold text-white">
              3D Graphics Context Paused
            </h2>
            <p className="text-sm text-slate-300">
              Your device temporarily suspended WebGL rendering. Reload the page to restore the 3D scene.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {screen === 'menu' && (
        <GarageMenu
          progress={progress}
          onSelectCar={handleSelectCar}
          onChangeTransmission={handleChangeTransmission}
          onStartRace={handleStartRace}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {screen === 'racing' && raceConfig && (
        <RaceHUD
          config={raceConfig}
          carAccentColor={activeCar.colorHex}
          telemetry={telemetry}
          cameraMode={cameraMode}
          steeringStyle={progress.steeringStyle}
          muted={muted}
          onToggleCamera={handleToggleCamera}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onToggleTransmission={handleToggleTransmission}
          onToggleSteeringStyle={handleToggleSteeringStyle}
          onToggleDayNight={handleToggleDayNight}
          onSteerChange={(steer) => engineRef.current?.setInput({ steer })}
          onThrottleChange={(throttle) => {
            soundRef.current?.init();
            engineRef.current?.setInput({ throttle });
          }}
          onBrakeChange={(brake) => {
            soundRef.current?.init();
            engineRef.current?.setInput({ brake });
          }}
          onHornChange={(horn) => {
            soundRef.current?.init();
            engineRef.current?.setInput({ horn });
          }}
          onShiftGear={(delta) => {
            soundRef.current?.init();
            engineRef.current?.shiftGear(delta);
          }}
        />
      )}

      <MissionResultModal
        result={missionResult}
        paused={paused}
        onResume={handleTogglePause}
        onRetry={handleRetry}
        onExitToMenu={handleExitToMenu}
      />

      <BeginnerGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
      />
    </div>
  );
}

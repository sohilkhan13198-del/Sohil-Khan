import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronUp,
  Moon,
  Pause,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  CameraMode,
  RaceConfig,
  SteeringStyle,
  TelemetryState,
  TimeOfDay,
  TransmissionMode,
} from '../types/game';
import { TouchSteeringWheel } from './TouchSteeringWheel';

interface RaceHUDProps {
  config: RaceConfig;
  carAccentColor: string;
  telemetry: TelemetryState;
  cameraMode: CameraMode;
  steeringStyle: SteeringStyle;
  muted: boolean;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onToggleTransmission: () => void;
  onToggleSteeringStyle: () => void;
  onToggleDayNight: (next: TimeOfDay) => void;
  onSteerChange: (steer: number) => void;
  onThrottleChange: (val: number) => void;
  onBrakeChange: (val: number) => void;
  onHornChange: (on: boolean) => void;
  onShiftGear: (delta: 1 | -1) => void;
}

export const RaceHUD: React.FC<RaceHUDProps> = ({
  config,
  carAccentColor,
  telemetry,
  cameraMode,
  steeringStyle,
  muted,
  onToggleCamera,
  onToggleMute,
  onTogglePause,
  onToggleTransmission,
  onToggleSteeringStyle,
  onToggleDayNight,
  onSteerChange,
  onThrottleChange,
  onBrakeChange,
  onHornChange,
  onShiftGear,
}) => {
  const gearLabel =
    telemetry.gear === -1 ? 'R' : telemetry.gear === 0 ? 'N' : String(telemetry.gear);
  const rpmPct = Math.min(100, Math.max(8, (telemetry.rpm / 7800) * 100));
  const mission = config.mission;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* TOP BAR: Mission Status & Quick Toggles (Left) + Speedometer & Gear (Right) */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Compact Controls & Objective */}
        <div className="pointer-events-auto flex flex-col gap-2 max-w-[58vw] sm:max-w-md">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/88 p-1.5 shadow-lg">
            <button
              type="button"
              onClick={onTogglePause}
              aria-label="Pause race"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-slate-900 text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer px-2.5 gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Pause className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            <button
              type="button"
              onClick={onToggleCamera}
              className="min-h-[40px] flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="w-4 h-4 text-cyan-400" />
              <span>{cameraMode === 'chase' ? 'Behind Car' : 'Inside Car'}</span>
            </button>

            {config.mode === 'freedrive' && (
              <button
                type="button"
                onClick={() =>
                  onToggleDayNight(config.timeOfDay === 'day' ? 'night' : 'day')
                }
                className="min-h-[40px] flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {config.timeOfDay === 'day' ? (
                  <>
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span>Day</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-sky-400" />
                    <span>Night</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-slate-900 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-red-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
            </button>
          </div>

          {/* Mission / Free Drive Objective Summary */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/88 px-3.5 py-2 shadow-lg">
            {mission ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-4 text-xs">
                  <span className="font-display font-bold text-amber-400 truncate">
                    {mission.title}
                  </span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      telemetry.timeRemainingSec < 15
                        ? 'text-red-400'
                        : 'text-slate-100'
                    }`}
                  >
                    {telemetry.timeRemainingSec.toFixed(1)}s
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 font-mono-tabular">
                  <span>
                    Checkpoints {telemetry.checkpointsCleared}/{mission.targetCheckpoints}
                  </span>
                  {mission.targetOvertakes ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        Overtakes {telemetry.overtakes}/{mission.targetOvertakes}
                      </span>
                    </>
                  ) : null}
                  {mission.targetSpeedKmh ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          telemetry.speedTrapHit ? 'text-emerald-400 font-semibold' : ''
                        }
                      >
                        Trap {mission.targetSpeedKmh} km/h{' '}
                        {telemetry.speedTrapHit ? '(Done)' : ''}
                      </span>
                    </>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200 font-mono-tabular">
                <span className="font-display font-bold text-cyan-400">Free Drive</span>
                <span aria-hidden="true">·</span>
                <span>Lap {telemetry.lap}</span>
                <span aria-hidden="true">·</span>
                <span>Checkpoints {telemetry.checkpointsCleared}</span>
                <span aria-hidden="true">·</span>
                <span>{telemetry.elapsedSec.toFixed(1)}s</span>
              </div>
            )}
          </div>
        </div>

        {/* Top-Right Digital Speedometer, Tachometer & Gear Cluster */}
        <div className="pointer-events-auto rounded-xl border border-slate-800 bg-slate-950/90 px-4 py-2.5 shadow-lg min-w-[162px] sm:min-w-[205px]">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="font-display font-bold text-3xl sm:text-4xl leading-none text-white font-mono-tabular">
                {telemetry.speedKmh}
              </div>
              <div className="text-[11px] font-medium text-slate-400 mt-1">
                KM/H
              </div>
            </div>

            <div className="flex flex-col items-end">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleTransmission}
                  className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  {config.transmission === 'auto' ? 'Auto' : 'Manual'}
                </button>
                <span
                  className={`font-display text-2xl sm:text-3xl font-bold leading-none font-mono-tabular ${
                    telemetry.gear === -1
                      ? 'text-red-400'
                      : telemetry.gear === 0
                      ? 'text-slate-400'
                      : 'text-amber-400'
                  }`}
                >
                  {gearLabel}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono-tabular mt-1">
                {telemetry.rpm} RPM
              </div>
            </div>
          </div>

          {/* RPM Bar */}
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-75 ${
                rpmPct > 84
                  ? 'bg-red-500'
                  : rpmPct > 62
                  ? 'bg-amber-400'
                  : 'bg-cyan-400'
              }`}
              style={{ width: `${rpmPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* CENTER: Countdown or Wrong-Way Indicator (never obscures road otherwise) */}
      <div className="flex flex-col items-center justify-center">
        {telemetry.countdown > 0 && (
          <div className="rounded-2xl border border-amber-500/40 bg-slate-950/90 px-8 py-4 text-center shadow-2xl">
            <div className="font-display text-5xl sm:text-6xl font-bold text-amber-400 font-mono-tabular">
              {telemetry.countdown}
            </div>
            <div className="text-xs text-slate-300 mt-1">Get Ready</div>
          </div>
        )}
        {telemetry.wrongWay && telemetry.countdown <= 0 && (
          <div className="rounded-xl border border-red-500/50 bg-red-950/90 px-5 py-2 text-sm font-display font-bold text-red-200 shadow-xl">
            Wrong Way · Turn Around
          </div>
        )}
      </div>

      {/* BOTTOM CONTROLS: Ergonomic Android Thumb Zones */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Steering Wheel / Arrow Pads + Horn */}
        <div className="pointer-events-auto flex items-end gap-3">
          <div className="flex flex-col items-start gap-2">
            <button
              type="button"
              onClick={onToggleSteeringStyle}
              className="rounded-lg border border-slate-700 bg-slate-950/88 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              Steer: {steeringStyle === 'wheel' ? 'Wheel' : 'Buttons'}
            </button>

            {steeringStyle === 'wheel' ? (
              <TouchSteeringWheel
                onSteerChange={onSteerChange}
                accentColor={carAccentColor}
              />
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Steer Left"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onSteerChange(-1);
                  }}
                  onPointerUp={() => onSteerChange(0)}
                  onPointerCancel={() => onSteerChange(0)}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-slate-700 bg-slate-950/88 active:bg-slate-800 flex items-center justify-center text-white touch-none cursor-pointer"
                >
                  <ArrowLeft className="w-8 h-8" />
                </button>
                <button
                  type="button"
                  aria-label="Steer Right"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onSteerChange(1);
                  }}
                  onPointerUp={() => onSteerChange(0)}
                  onPointerCancel={() => onSteerChange(0)}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-slate-700 bg-slate-950/88 active:bg-slate-800 flex items-center justify-center text-white touch-none cursor-pointer"
                >
                  <ArrowRight className="w-8 h-8" />
                </button>
              </div>
            )}
          </div>

          {/* Dedicated Horn Button */}
          <button
            type="button"
            aria-label="Car Horn"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              onHornChange(true);
            }}
            onPointerUp={() => onHornChange(false)}
            onPointerCancel={() => onHornChange(false)}
            className={`min-h-[52px] min-w-[56px] sm:min-w-[64px] rounded-xl border px-3 py-2 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold touch-none cursor-pointer transition-colors ${
              telemetry.hornActive
                ? 'border-amber-400 bg-amber-500 text-slate-950'
                : 'border-slate-700 bg-slate-950/88 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Volume2 className="w-5 h-5" />
            <span>Horn</span>
          </button>
        </div>

        {/* Bottom-Right: Gear Shift Paddles + Brake & Accelerator Pedals */}
        <div className="pointer-events-auto flex items-end gap-2.5 sm:gap-3">
          {/* Gear Shifting Paddles */}
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => onShiftGear(1)}
              aria-label="Shift Gear Up"
              className="min-h-[46px] min-w-[52px] rounded-xl border border-slate-700 bg-slate-950/88 active:bg-amber-500 active:text-slate-950 px-2.5 flex flex-col items-center justify-center text-slate-100 cursor-pointer"
            >
              <ChevronUp className="w-5 h-5" />
              <span className="text-[10px] font-semibold">Gear +</span>
            </button>
            <button
              type="button"
              onClick={() => onShiftGear(-1)}
              aria-label="Shift Gear Down"
              className="min-h-[46px] min-w-[52px] rounded-xl border border-slate-700 bg-slate-950/88 active:bg-amber-500 active:text-slate-950 px-2.5 flex flex-col items-center justify-center text-slate-100 cursor-pointer"
            >
              <span className="text-[10px] font-semibold">Gear -</span>
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>

          {/* Brake / Reverse Pedal */}
          <button
            type="button"
            aria-label="Brake Pedal"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              onBrakeChange(1);
            }}
            onPointerUp={() => onBrakeChange(0)}
            onPointerCancel={() => onBrakeChange(0)}
            className={`w-16 h-20 sm:w-20 sm:h-24 rounded-xl border flex flex-col items-center justify-end pb-3 text-xs font-bold touch-none cursor-pointer transition-colors ${
              telemetry.isBraking
                ? 'border-red-400 bg-red-600 text-white'
                : 'border-red-500/40 bg-slate-950/88 text-red-300 hover:bg-red-950/70'
            }`}
          >
            <div className="w-8 h-1 rounded bg-current mb-2 opacity-60" />
            <span>Brake</span>
          </button>

          {/* Accelerator (Gas) Pedal */}
          <button
            type="button"
            aria-label="Accelerator Pedal"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              onThrottleChange(1);
            }}
            onPointerUp={() => onThrottleChange(0)}
            onPointerCancel={() => onThrottleChange(0)}
            className="w-18 h-24 sm:w-22 sm:h-28 rounded-xl border border-emerald-500/50 bg-slate-950/88 active:bg-emerald-500 active:text-slate-950 flex flex-col items-center justify-end pb-3 text-xs font-bold text-emerald-300 touch-none cursor-pointer transition-colors"
          >
            <div className="w-8 h-1 rounded bg-current mb-2 opacity-60" />
            <div className="w-8 h-1 rounded bg-current mb-2 opacity-60" />
            <span>Gas</span>
          </button>
        </div>
      </div>
    </div>
  );
};

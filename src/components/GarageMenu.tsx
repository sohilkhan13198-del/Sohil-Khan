import React, { useState } from 'react';
import {
  BookOpen,
  Car,
  Flag,
  Moon,
  Play,
  Star,
  Sun,
} from 'lucide-react';
import { CARS, MISSIONS, TRACKS } from '../data/gameData';
import type {
  MissionSpec,
  RaceConfig,
  SavedProgress,
  TimeOfDay,
  TrackId,
  TransmissionMode,
} from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';

interface GarageMenuProps {
  progress: SavedProgress;
  onSelectCar: (carId: string) => void;
  onChangeTransmission: (mode: TransmissionMode) => void;
  onStartRace: (config: RaceConfig) => void;
  onOpenGuide: () => void;
}

export const GarageMenu: React.FC<GarageMenuProps> = ({
  progress,
  onSelectCar,
  onChangeTransmission,
  onStartRace,
  onOpenGuide,
}) => {
  const [tab, setTab] = useState<'missions' | 'freedrive' | 'garage'>('missions');
  const [selectedMissionId, setSelectedMissionId] = useState<string>(MISSIONS[0].id);
  const [freeTrack, setFreeTrack] = useState<TrackId>('city');
  const [freeTime, setFreeTime] = useState<TimeOfDay>('day');

  const selectedCar = CARS.find((c) => c.id === progress.selectedCarId) || CARS[0];
  const selectedMission: MissionSpec =
    MISSIONS.find((m) => m.id === selectedMissionId) || MISSIONS[0];

  const handleLaunch = () => {
    if (tab === 'missions') {
      onStartRace({
        mode: 'mission',
        mission: selectedMission,
        track: selectedMission.track,
        timeOfDay: selectedMission.timeOfDay,
        carId: selectedCar.id,
        transmission: progress.transmission,
      });
    } else {
      onStartRace({
        mode: 'freedrive',
        mission: null,
        track: freeTrack,
        timeOfDay: freeTime,
        carId: selectedCar.id,
        transmission: progress.transmission,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Top Bar Contract: Brand Wordmark — Concise Tabs — Primary Guide/Install Actions */}
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 bg-slate-950/90 border-b border-slate-800/90">
        <span className="font-display text-xl sm:text-2xl font-bold tracking-wider text-white whitespace-nowrap shrink-0">
          STREET RACER
        </span>

        <nav className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setTab('missions')}
            className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'missions'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Missions
          </button>
          <button
            type="button"
            onClick={() => setTab('freedrive')}
            className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'freedrive'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Free Drive
          </button>
          <button
            type="button"
            onClick={() => setTab('garage')}
            className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'garage'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Garage
          </button>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenGuide}
            className="min-h-[44px] flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-cyan-400" />
            <span>No-Code Guide</span>
          </button>
          <PWAInstallButton />
        </div>
      </header>

      {/* Main Split: Left Selection Panel, Right Open 3D Car Turntable Showcase */}
      <div className="flex-1 flex flex-col lg:flex-row items-stretch justify-between p-4 sm:p-6 gap-4 overflow-hidden">
        {/* Left Selection Panel */}
        <div className="pointer-events-auto w-full lg:w-[440px] max-h-full flex flex-col rounded-xl border border-slate-800 bg-slate-950/90 shadow-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-lg font-bold text-white">
                {tab === 'missions'
                  ? 'Racing Missions'
                  : tab === 'freedrive'
                  ? 'Track & Atmosphere'
                  : 'Select Your Car'}
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                {selectedCar.name} · {progress.transmission === 'auto' ? 'Automatic' : 'Manual 6-Speed'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onChangeTransmission(
                  progress.transmission === 'auto' ? 'manual' : 'auto'
                )
              }
              className="min-h-[38px] rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Gearbox: {progress.transmission === 'auto' ? 'Auto' : 'Manual'}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto custom-scroll p-4 space-y-2.5">
            {tab === 'missions' &&
              MISSIONS.map((m) => {
                const active = m.id === selectedMissionId;
                const stars = progress.starsByMission[m.id] || 0;
                const best = progress.bestTimes[m.id];
                const trackMeta = TRACKS.find((t) => t.id === m.track);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMissionId(m.id)}
                    className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-white">
                        {m.title}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= stars
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                      <span>{trackMeta?.name}</span>
                      <span aria-hidden="true">·</span>
                      <span>{m.timeOfDay === 'day' ? 'Daylight' : 'Night'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{m.timeLimitSec}s limit</span>
                      {best ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-400 font-mono-tabular">
                            Best {best.toFixed(1)}s
                          </span>
                        </>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                      {m.description}
                    </p>
                  </button>
                );
              })}

            {tab === 'freedrive' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-300">
                    Choose Environment
                  </div>
                  {TRACKS.map((t) => {
                    const active = t.id === freeTrack;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setFreeTrack(t.id)}
                        className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-500 bg-amber-500/10'
                            : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display text-sm font-bold text-white">
                            {t.name}
                          </span>
                          <span className="text-xs text-slate-400 font-mono-tabular">
                            {t.lengthLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-300">{t.subtitle}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-300">
                    Time of Day
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setFreeTime('day')}
                      className={`min-h-[46px] flex items-center justify-center gap-2 rounded-lg border text-sm font-semibold cursor-pointer ${
                        freeTime === 'day'
                          ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                          : 'border-slate-800 bg-slate-900 text-slate-300'
                      }`}
                    >
                      <Sun className="w-4 h-4" />
                      Day Racing
                    </button>
                    <button
                      type="button"
                      onClick={() => setFreeTime('night')}
                      className={`min-h-[46px] flex items-center justify-center gap-2 rounded-lg border text-sm font-semibold cursor-pointer ${
                        freeTime === 'night'
                          ? 'border-cyan-500 bg-cyan-500/15 text-cyan-300'
                          : 'border-slate-800 bg-slate-900 text-slate-300'
                      }`}
                    >
                      <Moon className="w-4 h-4" />
                      Night Racing
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'garage' &&
              CARS.map((c) => {
                const active = c.id === selectedCar.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCar(c.id)}
                    className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/20 shrink-0"
                          style={{ backgroundColor: c.colorHex }}
                        />
                        <span className="font-display text-sm font-bold text-white">
                          {c.name}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400">{c.category}</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-300">{c.description}</p>
                    <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px] font-mono-tabular text-slate-300">
                      <div>
                        Top <span className="text-white font-semibold">{c.topSpeedKmh} km/h</span>
                      </div>
                      <div>
                        Accel <span className="text-white font-semibold">{Math.round(c.accelForce * 88)}</span>
                      </div>
                      <div>
                        Grip <span className="text-white font-semibold">{Math.round(c.handling * 85)}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
          </div>

          <div className="p-4 border-t border-slate-800 bg-slate-950">
            <button
              type="button"
              onClick={handleLaunch}
              className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3 font-display text-base font-bold text-slate-950 hover:bg-amber-400 active:scale-[0.99] transition-all cursor-pointer"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>
                {tab === 'missions'
                  ? 'Start Mission'
                  : tab === 'freedrive'
                  ? 'Launch Free Drive'
                  : 'Race With This Car'}
              </span>
            </button>
          </div>
        </div>

        {/* Right Bottom Compact Selected Car & Track Summary (leaves 3D turntable unobstructed!) */}
        <div className="pointer-events-none hidden lg:flex flex-col justify-end items-end">
          <div className="pointer-events-auto rounded-xl border border-slate-800 bg-slate-950/88 px-5 py-3.5 shadow-xl max-w-sm">
            <div className="flex items-center justify-between gap-6">
              <div className="flex items-center gap-2.5">
                <Car className="w-5 h-5 text-amber-400" />
                <div>
                  <div className="font-display text-base font-bold text-white">
                    {selectedCar.name}
                  </div>
                  <div className="text-xs text-slate-400">
                    {selectedCar.category} · {selectedCar.topSpeedKmh} km/h
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <Flag className="w-4 h-4 text-cyan-400" />
                <span>{tab === 'freedrive' ? TRACKS.find((t) => t.id === freeTrack)?.name : TRACKS.find((t) => t.id === selectedMission.track)?.name}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

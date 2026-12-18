import React from 'react';
import { RotateCcw, Star, Trophy, Home } from 'lucide-react';
import type { MissionResult } from '../types/game';

interface MissionResultModalProps {
  result: MissionResult | null;
  paused: boolean;
  onResume: () => void;
  onRetry: () => void;
  onExitToMenu: () => void;
}

export const MissionResultModal: React.FC<MissionResultModalProps> = ({
  result,
  paused,
  onResume,
  onRetry,
  onExitToMenu,
}) => {
  if (!result && !paused) return null;

  if (paused && !result) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
        <div className="w-full max-w-sm rounded-xl border border-slate-800 bg-slate-950 p-6 text-slate-100 shadow-2xl space-y-4">
          <h2 className="font-display text-xl font-bold text-white text-center">
            Race Paused
          </h2>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full min-h-[46px] rounded-lg bg-amber-500 font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              Resume Driving
            </button>
            <button
              type="button"
              onClick={onRetry}
              className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Restart Track
            </button>
            <button
              type="button"
              onClick={onExitToMenu}
              className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-lg border border-slate-800 bg-slate-950 font-medium text-slate-300 hover:bg-slate-900 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Back to Garage
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!result) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-950 p-6 text-slate-100 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center mb-3 ${
              result.completed
                ? 'bg-amber-500/15 text-amber-400'
                : 'bg-red-500/15 text-red-400'
            }`}
          >
            <Trophy className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            {result.completed ? 'Mission Complete' : 'Time Expired'}
          </h2>
          <p className="text-sm text-slate-400 mt-1">{result.missionTitle}</p>

          {result.completed && (
            <div className="flex items-center gap-2 mt-4">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-7 h-7 ${
                    s <= result.stars
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
          )}

          <p className="mt-4 text-sm text-slate-200 font-mono-tabular">
            {result.summary}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[46px] flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Retry
          </button>
          <button
            type="button"
            onClick={onExitToMenu}
            className="min-h-[46px] flex items-center justify-center gap-2 rounded-lg bg-amber-500 font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Garage
          </button>
        </div>
      </div>
    </div>
  );
};

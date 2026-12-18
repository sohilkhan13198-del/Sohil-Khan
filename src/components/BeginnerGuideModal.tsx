import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Layers, Smartphone, Wrench, X } from 'lucide-react';

interface BeginnerGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const NO_CODE_STEPS = [
  {
    step: '01. Choose a Free No-Code 3D Engine',
    tool: 'GDevelop (Web/Desktop) or Godot 4 + Visual Plugins',
    details:
      'Download GDevelop (100% free, visual Event Sheets—no traditional coding) or Buildbox / Godot 4. For complete beginners wanting zero syntax, GDevelop supports 3D scenes, touch joysticks, and one-click Android APK export.',
  },
  {
    step: '02. Get Free 3D Cars, Roads & Environments',
    tool: 'Kenney.nl Car Kit · Quaternius · Poly Pizza (CC0 Free)',
    details:
      'Download free `.glb` 3D sports cars, city buildings, mountain pines, desert rocks, and asphalt road tiles from Kenney.nl or Poly Pizza. Drag and drop them directly into your 3D scene editor.',
  },
  {
    step: '03. Add Car Physics & Touch Controls Visually',
    tool: 'Visual Behaviors (3D Car Physics + Touch Buttons)',
    details:
      'Attach a Car/Vehicle behavior to your car object. Add on-screen sprites for Steering Wheel (or Left/Right), Gas Pedal, Brake, Gear Shift, and Horn, then link each button press using visual "When touched -> Accelerate / Steer" blocks.',
  },
  {
    step: '04. Set Up Inside & Behind Cameras + Day/Night Lighting',
    tool: 'Camera Attachment Points & Directional Sun/Moon Rig',
    details:
      'Place two camera anchor points: one 6m behind the car (Chase) and one on the driver seat looking over the hood (Cockpit). Toggle sky color, fog, and car SpotLights to switch between Day and Night racing.',
  },
  {
    step: '05. Build Checkpoints, Gears & Sound Effects',
    tool: 'Trigger Boxes & Free Audio (Freesound / JSFXR)',
    details:
      'Place invisible Checkpoint trigger gates along your City, Mountain, and Desert tracks. Use a Gear variable (1–6) that caps max speed per gear, and trigger free engine/horn audio clips on button press.',
  },
  {
    step: '06. Export Free to Android (APK or Installable App)',
    tool: 'GDevelop Cloud Build or PWA Home-Screen Install',
    details:
      'Export directly to an Android APK package in GDevelop (free tier builds APKs) to sideload onto any Android phone, or install STREET RACER right here on Android Chrome via Add to Home Screen!',
  },
];

export const BeginnerGuideModal: React.FC<BeginnerGuideModalProps> = ({
  open,
  onClose,
}) => {
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  if (!open) return null;

  const toggleStep = (idx: number) => {
    setChecked((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl border border-slate-800 bg-slate-950 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Beginner Guide: Build a 3D Android Racing Game Without Coding
              </h2>
              <p className="text-xs text-slate-400">
                Free tools workflow + how to install STREET RACER on your Android phone
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto custom-scroll p-6 space-y-5">
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3">
            <Smartphone className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-sm text-slate-200 leading-relaxed">
              <strong className="text-amber-300">Play STREET RACER on Android right now:</strong>{' '}
              Open this page in Android Chrome and tap <strong>Play on Android</strong> (or Chrome Menu → <em>Install app</em>). It installs onto your Android home screen and works in full-screen landscape with touch steering, pedals, gears, and horn!
            </div>
          </div>

          <div className="space-y-3">
            {NO_CODE_STEPS.map((item, idx) => {
              const done = !!checked[idx];
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => toggleStep(idx)}
                  className={`w-full text-left rounded-lg border p-4 transition-colors cursor-pointer ${
                    done
                      ? 'border-emerald-500/40 bg-emerald-950/20'
                      : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-white">
                        {item.step}
                      </h3>
                      <p className="mt-0.5 text-xs text-amber-400">
                        {item.tool}
                      </p>
                    </div>
                    <CheckCircle2
                      className={`w-5 h-5 shrink-0 ${
                        done ? 'text-emerald-400' : 'text-slate-600'
                      }`}
                    />
                  </div>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    {item.details}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Wrench className="w-4 h-4 text-cyan-400" />
                Desktop Keyboard Controls
              </div>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                W / ↑: Gas · S / ↓: Brake & Reverse · A / D or ← / →: Steer · Q / E: Gear Down / Up · C: Camera (Inside / Behind) · H: Horn
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Layers className="w-4 h-4 text-amber-400" />
                Android Touch Controls
              </div>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                Drag the Steering Wheel (or switch to Left/Right arrows) on the bottom-left · Hold Gas & Brake pedals on bottom-right · Tap +/- gear paddles & Horn anytime.
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-800 px-6 py-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg bg-amber-500 px-6 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            Back to Garage
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useRef, useState } from 'react';

interface TouchSteeringWheelProps {
  onSteerChange: (steer: number) => void;
  accentColor: string;
}

export const TouchSteeringWheel: React.FC<TouchSteeringWheelProps> = ({
  onSteerChange,
  accentColor,
}) => {
  const wheelRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const startAngleRef = useRef(0);
  const [angleDeg, setAngleDeg] = useState(0);

  const getPointerAngle = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerId.current = e.pointerId;
    startAngleRef.current = getPointerAngle(e.clientX, e.clientY) - angleDeg;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    const raw = getPointerAngle(e.clientX, e.clientY) - startAngleRef.current;
    // Normalize delta to [-180, 180]
    let delta = raw;
    while (delta > 180) delta -= 360;
    while (delta < -180) delta += 360;
    const clamped = Math.max(-110, Math.min(110, delta));
    setAngleDeg(clamped);
    onSteerChange(clamped / 110);
  };

  const resetWheel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    setAngleDeg(0);
    onSteerChange(0);
  };

  return (
    <div
      ref={wheelRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={resetWheel}
      onPointerCancel={resetWheel}
      role="slider"
      aria-label="Steering Wheel"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={Math.round((angleDeg / 110) * 100)}
      className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-full cursor-grab active:cursor-grabbing touch-none select-none flex items-center justify-center bg-slate-950/70 border border-slate-700/70"
    >
      <div
        style={{ transform: `rotate(${angleDeg}deg)` }}
        className="w-full h-full flex items-center justify-center transition-transform duration-75 ease-out pointer-events-none"
      >
        <svg viewBox="0 0 120 120" className="w-28 h-28 sm:w-32 sm:h-32">
          {/* Outer steering rim */}
          <circle
            cx="60"
            cy="60"
            r="48"
            fill="none"
            stroke="#1e293b"
            strokeWidth="12"
          />
          <circle
            cx="60"
            cy="60"
            r="48"
            fill="none"
            stroke="#475569"
            strokeWidth="2"
          />
          {/* Top center racing marker */}
          <rect
            x="56"
            y="6"
            width="8"
            height="12"
            rx="2"
            fill={accentColor}
          />
          {/* Three spokes */}
          <path
            d="M16 56 L48 56 L48 64 L16 64 Z M72 56 L104 56 L104 64 L72 64 Z M55 72 L65 72 L65 104 L55 104 Z"
            fill="#334155"
          />
          {/* Center horn pad */}
          <circle
            cx="60"
            cy="60"
            r="16"
            fill="#0f172a"
            stroke="#64748b"
            strokeWidth="2"
          />
          <circle cx="60" cy="60" r="5" fill={accentColor} />
        </svg>
      </div>
    </div>
  );
};

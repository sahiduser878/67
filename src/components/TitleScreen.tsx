import React from 'react';
import { Play, Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  bestWave: number;
  coins: number;
  muted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  bestWave,
  coins,
  muted,
  onStart,
  onToggleMute,
}) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10">
      {/* Top Bar: Audio Toggle & Returning Player Stats */}
      <div className="flex items-start justify-between">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/20 bg-[#0f172a]/85 px-4 py-2 text-xs font-semibold text-sky-100 shadow-lg">
          <span className="text-amber-300">Pinehollow Alpine Co.</span>
          {bestWave > 1 || coins > 0 ? (
            <>
              <span className="text-white/30">•</span>
              <span className="tabular-nums">Wave {bestWave}</span>
              <span className="text-white/30">•</span>
              <span className="tabular-nums text-amber-300">{coins.toLocaleString()} Snow Bucks</span>
            </>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-white/20 bg-[#0f172a]/85 text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
        >
          {muted ? <VolumeX className="h-5 w-5 text-slate-300" /> : <Volume2 className="h-5 w-5 text-amber-300" />}
        </button>
      </div>

      {/* Center-Left Hero Lockup leaving generous calm space for the live 3D village */}
      <div className="my-auto flex flex-col items-start gap-5 max-w-lg">
        {/* Bespoke Inline SVG Title Lockup */}
        <div className="rounded-3xl border border-white/20 bg-[#0f172a]/82 px-7 py-6 shadow-2xl">
          <svg
            viewBox="0 0 420 120"
            className="h-auto w-full max-w-[380px]"
            role="img"
            aria-label="Flurry Drift"
          >
            {/* Mountain Peak Silhouette */}
            <path
              d="M16 42 L44 10 L66 34 L88 14 L118 42 Z"
              fill="#38bdf8"
              opacity="0.28"
            />
            <path
              d="M36 19 L44 10 L52 19 L46 21 L44 17 L41 21 Z"
              fill="#f8fafc"
            />
            {/* Stylized Snowplow Blade Accent */}
            <path
              d="M14 48 L398 48 L388 56 L22 56 Z"
              fill="#f59e0b"
            />
            <text
              x="16"
              y="40"
              fill="#ffffff"
              fontFamily="Fredoka, Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              fontSize="40"
              letterSpacing="1.5"
            >
              FLURRY DRIFT
            </text>
            <text
              x="18"
              y="84"
              fill="#bae6fd"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="600"
              fontSize="15"
              letterSpacing="3.2"
            >
              COZY ALPINE SNOW PLOWING
            </text>
            {/* Three Snowflakes */}
            <circle cx="352" cy="24" r="3" fill="#fef08a" />
            <circle cx="372" cy="16" r="2.2" fill="#e0f2fe" />
            <circle cx="386" cy="30" r="2.6" fill="#ffffff" />
          </svg>

          <p className="mt-1 text-sm leading-relaxed text-slate-200">
            Carve crisp cobblestones through Pinehollow, power-slide around icy bends for
            drift multipliers, clear cabin driveways, and upgrade your rig.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStart}
              className="pointer-events-auto inline-flex items-center gap-2.5 rounded-2xl bg-amber-500 px-7 py-3.5 font-display text-lg font-bold text-slate-950 shadow-lg transition-transform hover:scale-[1.03] hover:bg-amber-400 active:scale-[0.98]"
            >
              <Play className="h-5 w-5 fill-slate-950" />
              Start Plowing
            </button>
            <span className="text-xs font-semibold tracking-wide text-amber-200/90">
              Press Enter or Space
            </span>
          </div>
        </div>
      </div>

      {/* Flat single-line control hint */}
      <div className="flex justify-center">
        <div className="rounded-xl border border-white/15 bg-[#0f172a]/82 px-5 py-2 text-xs font-semibold tracking-wide text-slate-200 shadow-md">
          WASD / Arrows Drive &nbsp;·&nbsp; Space Drift &amp; Boost &nbsp;·&nbsp; E Plow Garage &nbsp;·&nbsp; M Mute &nbsp;·&nbsp; Esc Pause
        </div>
      </div>
    </div>
  );
};

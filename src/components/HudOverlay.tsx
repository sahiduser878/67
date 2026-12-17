import React, { useState } from 'react';
import { Coins, Flame, Home, Pause, Snowflake, Volume2, VolumeX, Wrench, ChevronDown, ChevronUp } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  onOpenShop: () => void;
  onPause: () => void;
  onToggleMute: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  muted,
  onOpenShop,
  onPause,
  onToggleMute,
}) => {
  const [showHintBar, setShowHintBar] = useState(true);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 md:p-5">
      {/* Top Perimeter Bar */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Wave Progress + Snow Bucks + Cabins */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-[#0f172a]/88 px-4 py-2.5 text-white shadow-lg">
            <div className="flex items-center gap-2">
              <Snowflake className="h-4 w-4 text-sky-300" />
              <span className="font-display text-sm font-bold tracking-wide text-sky-100">
                WAVE {hud.wave}
              </span>
            </div>

            <div className="h-4 w-px bg-white/15" />

            <div className="flex flex-col gap-1 min-w-[130px]">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-slate-300">Town Cleared</span>
                <span className="tabular-nums text-sky-300">{hud.clearedPercent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-sky-400 transition-all duration-150"
                  style={{ width: `${Math.min(100, hud.clearedPercent)}%` }}
                />
              </div>
            </div>

            <div className="h-4 w-px bg-white/15" />

            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
              <Home className="h-3.5 w-3.5 text-amber-400" />
              <span className="tabular-nums">
                {hud.cabinsCleared}/{hud.cabinsTotal}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start rounded-2xl border border-amber-400/30 bg-[#0f172a]/88 px-4 py-2 text-white shadow-lg">
            <Coins className="h-4 w-4 text-amber-400" />
            <span className="tabular-nums font-display text-lg font-bold text-amber-300">
              {hud.coins.toLocaleString()}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Snow Bucks
            </span>
          </div>
        </div>

        {/* Top-Center: Dynamic Drift Combo + Driveway Cleared Banner */}
        <div className="flex flex-col items-center gap-2">
          {hud.isDrifting || hud.boostActive ? (
            <div className="flex items-center gap-3 rounded-2xl border border-amber-400/50 bg-[#0f172a]/92 px-5 py-2 text-white shadow-xl">
              <Flame className="h-5 w-5 text-amber-400" />
              <div className="flex flex-col">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-lg font-bold text-amber-300">
                    {hud.boostActive ? 'TURBO BOOST!' : `DRIFT x${hud.driftMultiplier}`}
                  </span>
                  {hud.driftBankCoins > 0 ? (
                    <span className="tabular-nums text-xs font-extrabold text-emerald-300">
                      +{hud.driftBankCoins}
                    </span>
                  ) : null}
                </div>
                <div className="mt-0.5 h-1.5 w-28 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-75"
                    style={{ width: `${Math.round(hud.driftCharge * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {hud.recentBanner ? (
            <div className="rounded-2xl border border-emerald-400/40 bg-[#0f172a]/92 px-5 py-2.5 text-center shadow-xl">
              <div className="font-display text-base font-bold text-emerald-300">
                {hud.recentBanner.text}
              </div>
              {hud.recentBanner.subtext ? (
                <div className="text-xs font-semibold text-slate-200">{hud.recentBanner.subtext}</div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Top-Right: Compact Action Buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenShop}
            className="relative flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-[#0f172a]/90 px-4 py-2.5 font-display text-sm font-bold text-amber-200 shadow-lg transition-transform hover:scale-105 active:scale-95"
          >
            <Wrench className="h-4 w-4 text-amber-400" />
            <span>Garage</span>
            <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
              E
            </span>
            {hud.canAffordAnyUpgrade ? (
              <span className="ml-0.5 rounded-md bg-emerald-500 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                UPGRADE
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/20 bg-[#0f172a]/90 text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-sky-300" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/20 bg-[#0f172a]/90 text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
          >
            <Pause className="h-4 w-4 text-slate-100" />
          </button>
        </div>
      </div>

      {/* Bottom Perimeter: Speedometer + Collapsible Minimal Controls Dock */}
      <div className="flex items-end justify-between gap-4">
        <div className="rounded-2xl border border-white/15 bg-[#0f172a]/85 px-3.5 py-2 text-white shadow-lg">
          <div className="flex items-baseline gap-1.5">
            <span className="tabular-nums font-display text-xl font-bold text-sky-200">
              {hud.speedKmh}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              km/h
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => setShowHintBar((v) => !v)}
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#0f172a]/80 px-2.5 py-0.5 text-[10px] font-bold text-slate-300 hover:text-white"
          >
            {showHintBar ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
            {showHintBar ? 'Hide Hints' : 'Controls'}
          </button>

          {showHintBar ? (
            <div className="rounded-xl border border-white/15 bg-[#0f172a]/85 px-4 py-1.5 text-xs font-semibold text-slate-200 shadow-lg">
              WASD / Arrows Drive &nbsp;·&nbsp; Hold Space + Steer to Drift &amp; Release for Boost &nbsp;·&nbsp; Clear Glowing Cabin Driveways
            </div>
          ) : null}
        </div>

        <div className="w-16" />
      </div>
    </div>
  );
};

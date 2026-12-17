import React from 'react';
import { ArrowRight, Flame, Snowflake, Wrench } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface WaveModalProps {
  hud: HudSnapshot;
  onNextWave: () => void;
  onKeepPlowing: () => void;
  onOpenShop: () => void;
}

export const WaveModal: React.FC<WaveModalProps> = ({
  hud,
  onNextWave,
  onKeepPlowing,
  onOpenShop,
}) => {
  const waveBonus = 250 + (hud.wave - 1) * 100;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4">
      <div className="w-full max-w-md rounded-3xl border border-amber-400/35 bg-[#131d31] p-7 text-center text-white shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
          <Snowflake className="h-8 w-8" />
        </div>

        <h2 className="mt-4 font-display text-3xl font-bold text-white">
          Wave {hud.wave} Cleared!
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          Pinehollow&apos;s streets are glistening and safe for evening travelers.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-slate-900/80 p-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Wave Bonus
            </div>
            <div className="mt-1 tabular-nums font-display text-xl font-bold text-amber-300">
              +{waveBonus}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Best Drift Combo
            </div>
            <div className="mt-1 flex items-center justify-center gap-1 font-display text-xl font-bold text-sky-300">
              <Flame className="h-4 w-4 text-amber-400" />
              <span className="tabular-nums">x{hud.bestCombo}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onNextWave}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 py-3.5 font-display text-base font-bold text-slate-950 transition-transform hover:scale-[1.02] hover:bg-amber-400"
          >
            <span>Start Storm Wave {hud.wave + 1}</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-400/35 bg-slate-800 px-5 py-3 font-display text-sm font-bold text-amber-200 transition-colors hover:bg-slate-700"
          >
            <Wrench className="h-4 w-4 text-amber-400" />
            <span>Visit Plow Garage</span>
          </button>

          <button
            type="button"
            onClick={onKeepPlowing}
            className="rounded-xl py-2 text-xs font-semibold text-slate-300 hover:text-white"
          >
            Keep Plowing Remaining {hud.snowRemaining} Drifts
          </button>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { Check, Coins, Paintbrush, Wrench, X } from 'lucide-react';
import {
  PAINT_STYLES,
  PaintStyleId,
  SaveData,
  UPGRADE_DEFS,
  UpgradeLevels,
  getUpgradeCost,
} from '../game/types';

interface ShopModalProps {
  save: SaveData;
  onBuyUpgrade: (key: keyof UpgradeLevels) => void;
  onSelectPaint: (id: PaintStyleId) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  save,
  onBuyUpgrade,
  onSelectPaint,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4">
      <div className="w-full max-w-2xl rounded-3xl border border-white/20 bg-[#131d31] p-6 text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                Pinehollow Plow Garage
              </h2>
              <p className="text-xs font-medium text-slate-300">
                Upgrade your blade, engine, chains, and coat of paint
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-slate-900/90 px-3.5 py-2">
              <Coins className="h-4 w-4 text-amber-400" />
              <span className="tabular-nums font-display text-base font-bold text-amber-300">
                {save.coins.toLocaleString()}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close garage"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-slate-800 text-slate-200 transition-colors hover:bg-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Upgrades Grid */}
        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {UPGRADE_DEFS.map((def) => {
            const level = save.upgrades[def.key];
            const isMax = level >= def.maxLevel;
            const cost = getUpgradeCost(def, level);
            const canAfford = !isMax && save.coins >= cost;

            return (
              <div
                key={def.key}
                className="flex flex-col justify-between rounded-2xl border border-white/12 bg-slate-900/80 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-white">{def.name}</h3>
                    <span className="rounded-lg bg-sky-500/20 px-2 py-0.5 text-xs font-bold text-sky-300 tabular-nums">
                      Lv {level}/{def.maxLevel}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{def.description}</p>

                  {/* Level pips */}
                  <div className="mt-3 flex gap-1.5">
                    {Array.from({ length: def.maxLevel }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-2 flex-1 rounded-full ${
                          i < level ? 'bg-amber-400' : 'bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isMax || !canAfford}
                  onClick={() => onBuyUpgrade(def.key)}
                  className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-transform ${
                    isMax
                      ? 'cursor-default bg-emerald-500/20 text-emerald-300'
                      : canAfford
                        ? 'bg-amber-500 text-slate-950 hover:scale-[1.02] hover:bg-amber-400 active:scale-[0.98]'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                  }`}
                >
                  {isMax ? (
                    <>
                      <Check className="h-4 w-4" /> Maxed Out
                    </>
                  ) : (
                    <>
                      <Coins className="h-4 w-4" />
                      <span className="tabular-nums">Upgrade · {cost}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Paint Swatches */}
        <div className="mt-5 rounded-2xl border border-white/12 bg-slate-900/80 p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <Paintbrush className="h-4 w-4 text-sky-300" />
            <span>Truck Paint &amp; Blade Finish</span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {PAINT_STYLES.map((style) => {
              const unlocked = save.unlockedPaints.includes(style.id);
              const selected = save.selectedPaint === style.id;
              const canAfford = save.coins >= style.cost;

              return (
                <button
                  key={style.id}
                  type="button"
                  disabled={!unlocked && !canAfford}
                  onClick={() => onSelectPaint(style.id)}
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-transform ${
                    selected
                      ? 'border-amber-400 bg-amber-500/15'
                      : unlocked || canAfford
                        ? 'border-white/12 bg-slate-800/80 hover:scale-[1.02]'
                        : 'cursor-not-allowed border-white/5 bg-slate-800/40 opacity-55'
                  }`}
                >
                  <span
                    className="h-6 w-6 shrink-0 rounded-lg border border-white/25"
                    style={{ backgroundColor: style.bodyColor }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-white">{style.name}</div>
                    <div className="text-[11px] font-semibold text-amber-300 tabular-nums">
                      {selected ? 'Equipped' : unlocked ? 'Owned' : `${style.cost} Bucks`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-sky-500 px-6 py-2.5 font-display text-sm font-bold text-slate-950 transition-transform hover:scale-[1.02] hover:bg-sky-400"
          >
            Back to Roads (E)
          </button>
        </div>
      </div>
    </div>
  );
};

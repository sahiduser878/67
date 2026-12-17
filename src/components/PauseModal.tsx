import React, { useState } from 'react';
import { Play, RotateCcw, Wrench } from 'lucide-react';

interface PauseModalProps {
  onResume: () => void;
  onOpenShop: () => void;
  onReset: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onOpenShop,
  onReset,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4">
      <div className="w-full max-w-sm rounded-3xl border border-white/20 bg-[#131d31] p-7 text-center text-white shadow-2xl">
        <h2 className="font-display text-2xl font-bold text-white">Game Paused</h2>
        <p className="mt-1.5 text-xs font-medium text-slate-300">
          Take a cocoa break or tune your snowplow in the garage.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 py-3 font-display text-base font-bold text-slate-950 transition-transform hover:scale-[1.02] hover:bg-amber-400"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            <span>Resume Plowing</span>
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-slate-800 px-5 py-3 font-display text-sm font-bold text-amber-200 transition-colors hover:bg-slate-700"
          >
            <Wrench className="h-4 w-4 text-amber-400" />
            <span>Plow Garage (E)</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold text-slate-400 hover:text-rose-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Career Progress</span>
            </button>
          ) : (
            <div className="mt-1 rounded-2xl border border-rose-500/40 bg-rose-950/40 p-3">
              <p className="text-xs font-semibold text-rose-200">
                Reset all upgrades, coins, and waves?
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 rounded-xl bg-slate-800 py-1.5 text-xs font-bold text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onReset();
                  }}
                  className="flex-1 rounded-xl bg-rose-600 py-1.5 text-xs font-bold text-white"
                >
                  Confirm Reset
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

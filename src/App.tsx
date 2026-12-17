import { useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { PauseModal } from './components/PauseModal';
import { ShopModal } from './components/ShopModal';
import { TitleScreen } from './components/TitleScreen';
import { WaveModal } from './components/WaveModal';
import { GameEngine } from './game/GameEngine';
import { DEFAULT_SAVE, HudSnapshot, PaintStyleId, SaveData, UpgradeLevels, loadSaveData } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  coins: 0,
  wave: 1,
  clearedPercent: 0,
  snowRemaining: 0,
  snowTotal: 0,
  speedKmh: 0,
  isDrifting: false,
  driftMultiplier: 1,
  driftBankCoins: 0,
  driftCharge: 0,
  boostActive: false,
  cabinsCleared: 0,
  cabinsTotal: 6,
  recentBanner: null,
  bestCombo: 1,
  canAffordAnyUpgrade: false,
};

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [saveSnapshot, setSaveSnapshot] = useState<SaveData>(() => loadSaveData());

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new GameEngine(host, (nextHud) => {
      setHud(nextHud);
      setSaveSnapshot(engine.getSaveSnapshot());
    });
    engineRef.current = engine;
    setSaveSnapshot(engine.getSaveSnapshot());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleBuyUpgrade = (key: keyof UpgradeLevels) => {
    engineRef.current?.buyUpgrade(key);
    if (engineRef.current) setSaveSnapshot(engineRef.current.getSaveSnapshot());
  };

  const handleSelectPaint = (id: PaintStyleId) => {
    engineRef.current?.selectOrBuyPaint(id);
    if (engineRef.current) setSaveSnapshot(engineRef.current.getSaveSnapshot());
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#cfe3f5]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasHostRef} className="h-full w-full" />

      {hud.phase === 'title' ? (
        <TitleScreen
          bestWave={saveSnapshot.wave ?? DEFAULT_SAVE.wave}
          coins={saveSnapshot.coins}
          muted={saveSnapshot.muted}
          onStart={() => engineRef.current?.startGame()}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      ) : null}

      {hud.phase !== 'title' ? (
        <HudOverlay
          hud={hud}
          muted={saveSnapshot.muted}
          onOpenShop={() => engineRef.current?.setPhase('shop')}
          onPause={() => engineRef.current?.setPhase('paused')}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      ) : null}

      {hud.phase === 'shop' ? (
        <ShopModal
          save={saveSnapshot}
          onBuyUpgrade={handleBuyUpgrade}
          onSelectPaint={handleSelectPaint}
          onClose={() => engineRef.current?.setPhase('playing')}
        />
      ) : null}

      {hud.phase === 'waveComplete' ? (
        <WaveModal
          hud={hud}
          onNextWave={() => engineRef.current?.startNextWave()}
          onKeepPlowing={() => engineRef.current?.setPhase('playing')}
          onOpenShop={() => engineRef.current?.setPhase('shop')}
        />
      ) : null}

      {hud.phase === 'paused' ? (
        <PauseModal
          onResume={() => engineRef.current?.setPhase('playing')}
          onOpenShop={() => engineRef.current?.setPhase('shop')}
          onReset={() => engineRef.current?.resetProgress()}
        />
      ) : null}
    </div>
  );
}

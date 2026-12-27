import { useState } from 'react';
import { Sliders, Disc3, Waves, Mic2, Sparkles, Save, RotateCcw } from 'lucide-react';
import { EQ_10_LABELS, EQ_20_LABELS, VIP_EQ_PRESETS } from '../../constants/vip';
import { useVip } from '../../context/VipContext';
import { audioEngine } from '../../services/audioEngine';
import { VipLockGate } from './VipLockGate';
import type { PaidVipTier } from '../../types/vip';
import type { SpatialMode } from '../../types';

interface VipAudioStudioTabProps {
  spatialMode: SpatialMode;
  onSpatialChange: (m: SpatialMode) => void;
  slowedReverb: boolean;
  onSlowedReverbChange: (v: boolean) => void;
  karaokeMode: boolean;
  onKaraokeChange: (v: boolean) => void;
  crossfadeSec: number;
  onCrossfadeChange: (sec: number) => void;
  gapless: boolean;
  onGaplessChange: (v: boolean) => void;
  onUpgradeClick: (tier: PaidVipTier) => void;
}

export function VipAudioStudioTab({
  spatialMode,
  onSpatialChange,
  slowedReverb,
  onSlowedReverbChange,
  karaokeMode,
  onKaraokeChange,
  crossfadeSec,
  onCrossfadeChange,
  gapless,
  onGaplessChange,
  onUpgradeClick,
}: VipAudioStudioTabProps) {
  const { hasTier, profile, savePreferences } = useVip();
  const canEq10 = hasTier('silver');
  const canEq20 = hasTier('gold');
  const canCrossfade = hasTier('gold');
  const canFlac = hasTier('gold');

  const [bandsCount, setBandsCount] = useState<10 | 20>(
    canEq20 ? (profile?.eqBandsCount === 10 ? 10 : 20) : 10,
  );
  const [gains20, setGains20] = useState<number[]>(
    Array.isArray(profile?.eqGains20) && profile!.eqGains20!.length === 20
      ? profile!.eqGains20!
      : Array(20).fill(0),
  );
  const [activePreset, setActivePreset] = useState(profile?.eqPresetName || 'Studio Flat');
  const [bassDb, setBassDb] = useState(2);
  const [flacToggle, setFlacToggle] = useState(canFlac);
  const [savedNotice, setSavedNotice] = useState('');

  const applyGains = (next: number[], presetName = 'Custom') => {
    setGains20(next);
    setActivePreset(presetName);
    audioEngine.setProEQGains20(next);
  };

  const handleSlider = (idx: number, val: number) => {
    const next = [...gains20];
    if (bandsCount === 10) {
      next[idx * 2] = val;
      next[idx * 2 + 1] = val;
    } else {
      next[idx] = val;
    }
    applyGains(next, 'Custom');
  };

  const handleSaveCloud = async () => {
    await savePreferences({
      eqBandsCount: bandsCount,
      eqGains20: gains20,
      eqPresetName: activePreset,
      crossfadeSec,
      gapless,
      karaokeEnabled: karaokeMode,
    });
    setSavedNotice('Audio studio profile synced to cloud!');
    window.setTimeout(() => setSavedNotice(''), 2500);
  };

  const visibleCount = bandsCount === 20 && canEq20 ? 20 : 10;
  const labels = visibleCount === 20 ? EQ_20_LABELS : EQ_10_LABELS;

  return (
    <div className="space-y-6">
      {/* Hi-Res / FLAC Badge Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-[#f5d77a]/25 bg-black/45 p-4 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#f5d77a]">
              Lossless Engine
            </p>
            <p className="text-sm font-extrabold text-[#fefce8] mt-0.5">
              {canFlac && flacToggle ? 'FLAC / 24-bit Hi-Res' : 'HD 320 kbps'}
            </p>
            <p className="text-[10px] text-[#9f91b0]">
              Up to 24-bit/192kHz when source supports
            </p>
          </div>
          {canFlac ? (
            <button
              type="button"
              onClick={() => setFlacToggle((v) => !v)}
              className={`rounded-full px-3 py-1 text-[10px] font-bold cursor-pointer ${
                flacToggle
                  ? 'bg-[#d4af37] text-[#090704]'
                  : 'bg-white/10 text-[#e5dcc5]'
              }`}
            >
              {flacToggle ? 'ON' : 'OFF'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onUpgradeClick('gold')}
              className="rounded-full bg-[#d4af37]/20 border border-[#f5d77a]/40 px-2.5 py-1 text-[10px] font-bold text-[#f5d77a] cursor-pointer"
            >
              GOLD
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/45 p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#c4b5fd]">
              Karaoke &amp; Synced Lyrics
            </p>
            <p className="text-sm font-extrabold text-[#fefce8] mt-0.5">
              {karaokeMode ? 'Karaoke Active' : 'Standard Lyrics'}
            </p>
            <p className="text-[10px] text-[#9f91b0]">Spotlight stage lyrics view</p>
          </div>
          <button
            type="button"
            onClick={() => (canEq10 ? onKaraokeChange(!karaokeMode) : onUpgradeClick('silver'))}
            className={`rounded-full px-3 py-1 text-[10px] font-bold cursor-pointer ${
              karaokeMode && canEq10 ? 'bg-purple-500 text-white' : 'bg-white/10 text-[#e5dcc5]'
            }`}
          >
            {canEq10 ? (karaokeMode ? 'ON' : 'OFF') : 'LOCK'}
          </button>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/45 p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
              Ad-Free Stream
            </p>
            <p className="text-sm font-extrabold text-[#fefce8] mt-0.5">
              {canEq10 ? 'Zero Ads · Unlimited Saves' : 'Standard'}
            </p>
            <p className="text-[10px] text-[#9f91b0]">Pure uninterrupted sessions</p>
          </div>
          <Disc3 className={`h-5 w-5 ${canEq10 ? 'text-emerald-300' : 'text-white/30'}`} />
        </div>
      </div>

      {/* Equalizer Panel */}
      {!canEq10 ? (
        <VipLockGate
          requiredTier="silver"
          featureName="10 / 20-Band Studio Graphic Equalizer"
          description="Unlock precision frequency sculpting with 10-band (Silver) and 20-band (Gold) audiophile presets, cloud sync, and transparent anti-clip limiter."
          onUpgradeClick={onUpgradeClick}
        />
      ) : (
        <div className="rounded-3xl border border-[#f5d77a]/25 bg-[#0e0914]/90 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sliders className="h-4 w-4 text-[#f5d77a]" />
              <div>
                <h3 className="text-sm font-extrabold text-[#fefce8]">
                  {visibleCount}-Band Pro Equalizer
                </h3>
                <p className="text-[11px] text-[#a89a7a]">Active: {activePreset}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setBandsCount(10)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                  visibleCount === 10
                    ? 'bg-[#f5d77a] text-[#090704]'
                    : 'bg-white/10 text-[#e5dcc5]'
                }`}
              >
                10-Band
              </button>
              <button
                type="button"
                onClick={() => (canEq20 ? setBandsCount(20) : onUpgradeClick('gold'))}
                className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                  visibleCount === 20
                    ? 'bg-[#f5d77a] text-[#090704]'
                    : 'bg-white/10 text-[#e5dcc5]'
                }`}
              >
                20-Band {!canEq20 && '🔒'}
              </button>
              <button
                type="button"
                onClick={() => applyGains(Array(20).fill(0), 'Studio Flat')}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#e5dcc5] cursor-pointer hover:bg-white/20"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
              <button
                type="button"
                onClick={handleSaveCloud}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold text-[#090704] cursor-pointer"
                style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
              >
                <Save className="h-3 w-3" /> Save
              </button>
            </div>
          </div>

          {savedNotice && <p className="text-[11px] text-emerald-300">{savedNotice}</p>}

          {/* Presets */}
          <div className="flex flex-wrap gap-2">
            {VIP_EQ_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyGains(p.gains20, p.name)}
                className={`rounded-full border px-3.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                  activePreset === p.name
                    ? 'border-[#f5d77a] bg-[#d4af37]/20 text-[#f5d77a]'
                    : 'border-white/10 bg-black/35 text-[#cbbd9b] hover:bg-white/5'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          {/* Sliders */}
          <div className="overflow-x-auto pb-2 no-scrollbar">
            <div className={`grid gap-2 ${visibleCount === 20 ? 'grid-cols-10 sm:grid-cols-20 min-w-[680px]' : 'grid-cols-5 sm:grid-cols-10 min-w-[360px]'}`}>
              {labels.map((lbl, idx) => {
                const value = visibleCount === 10 ? gains20[idx * 2] || 0 : gains20[idx] || 0;
                return (
                  <div key={lbl} className="flex flex-col items-center gap-1.5 rounded-xl bg-black/30 py-2.5 px-1">
                    <span className="text-[9px] font-mono text-[#f5d77a]">
                      {value > 0 ? `+${value.toFixed(1)}` : value.toFixed(1)}
                    </span>
                    <input
                      type="range"
                      min={-10}
                      max={10}
                      step={0.5}
                      value={value}
                      onChange={(e) => handleSlider(idx, Number(e.target.value))}
                      className="vs-slider h-20 w-4 [writing-mode:vertical-lr] [direction:rtl]"
                      aria-label={`${lbl} Hz band`}
                    />
                    <span className="text-[9px] font-semibold text-[#a89a7a]">{lbl}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sub-bass boost */}
          <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-black/35 p-4">
            <Waves className="h-4 w-4 text-[#f5d77a] shrink-0" />
            <div className="flex-1">
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-[#fefce8]">Hardware-Safe Bass Boost</span>
                <span className="text-[#f5d77a]">+{bassDb} dB</span>
              </div>
              <input
                type="range"
                min={0}
                max={8}
                step={0.5}
                value={bassDb}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setBassDb(v);
                  audioEngine.setBassBoostDb(v);
                }}
                className="vs-slider w-full"
              />
            </div>
          </div>
        </div>
      )}

      {/* Spatial 3D/4D/8D + Slowed Reverb */}
      <div className="rounded-3xl border border-white/10 bg-[#100a16]/85 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#c4b5fd]" />
          <h4 className="text-sm font-bold text-[#fefce8]">3D / 4D / 8D Surround Audio</h4>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { id: 'off' as SpatialMode, label: 'Pure HD' },
            { id: '4d' as SpatialMode, label: '4D Hall' },
            { id: '8d' as SpatialMode, label: '8D 360° Orbit' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSpatialChange(m.id)}
              className={`rounded-2xl border py-3 px-3 text-xs font-bold cursor-pointer transition-all ${
                spatialMode === m.id
                  ? 'border-[#f5d77a] bg-[#d4af37]/20 text-[#f5d77a]'
                  : 'border-white/10 bg-black/35 text-[#cabfd6] hover:bg-white/5'
              }`}
            >
              {m.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onSlowedReverbChange(!slowedReverb)}
            className={`rounded-2xl border py-3 px-3 text-xs font-bold cursor-pointer transition-all ${
              slowedReverb
                ? 'border-purple-400 bg-purple-500/20 text-purple-200'
                : 'border-white/10 bg-black/35 text-[#cabfd6] hover:bg-white/5'
            }`}
          >
            Slowed + Reverb
          </button>
        </div>
      </div>

      {/* Crossfade & Gapless */}
      {canCrossfade ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-3xl border border-white/10 bg-[#100a16]/85 p-5 space-y-2">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-[#fefce8]">Smooth Crossfade</span>
              <span className="text-[#f5d77a]">{crossfadeSec}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={crossfadeSec}
              onChange={(e) => onCrossfadeChange(Number(e.target.value))}
              className="vs-slider w-full"
            />
            <p className="text-[11px] text-[#9f91b0]">Blend track endings smoothly into the next song.</p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#100a16]/85 p-5 flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <Mic2 className="h-4 w-4 text-[#f5d77a]" />
                <span className="text-xs font-bold text-[#fefce8]">Gapless Playback</span>
              </div>
              <p className="text-[11px] text-[#9f91b0] mt-1">Pre-buffers next track for instant seamless start.</p>
            </div>
            <button
              type="button"
              onClick={() => onGaplessChange(!gapless)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${
                gapless ? 'bg-[#d4af37] text-[#090704]' : 'bg-white/10 text-[#e5dcc5]'
              }`}
            >
              {gapless ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      ) : (
        <VipLockGate
          compact
          requiredTier="gold"
          featureName="Crossfade & Gapless Studio Playback"
          description="Seamless DJ-style transitions between songs."
          onUpgradeClick={onUpgradeClick}
        />
      )}
    </div>
  );
}

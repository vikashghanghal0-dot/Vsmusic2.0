import { useEffect, useMemo, useRef, useState } from 'react';
import { Save, RotateCcw, Waves } from 'lucide-react';
import { EQ_10_LABELS, EQ_20_LABELS, VIP_EQ_PRESETS } from '../../constants/vip';
import { useVip } from '../../context/VipContext';
import { audioEngine } from '../../services/audioEngine';
import { VipLockGate } from './VipLockGate';
import type { PaidVipTier } from '../../types/vip';
import type { AudioQuality, SpatialMode } from '../../types';

interface VipAudioStudioTabProps {
  isPlaying: boolean;
  audioQuality: AudioQuality;
  onAudioQualityChange: (q: AudioQuality) => void;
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

function buildEqCurvePath(values: number[], width: number, height: number): { line: string; area: string; pts: Array<{ x: number; y: number }> } {
  const padX = 16;
  const padY = 14;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;
  const midY = padY + usableH / 2;

  const pts = values.map((v, i) => ({
    x: padX + (values.length === 1 ? usableW / 2 : (i / (values.length - 1)) * usableW),
    y: midY - (Math.max(-10, Math.min(10, v)) / 10) * (usableH / 2),
  }));

  if (pts.length === 0) return { line: '', area: '', pts: [] };
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  const area = `${d} L ${pts[pts.length - 1].x.toFixed(1)} ${height} L ${pts[0].x.toFixed(1)} ${height} Z`;
  return { line: d, area, pts };
}

export function VipAudioStudioTab({
  isPlaying,
  audioQuality,
  onAudioQualityChange,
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
  const { hasTier, profile, savePreferences, isApkMode } = useVip();
  const canEq10 = hasTier('silver');
  const canEq20 = hasTier('gold');
  const canCrossfade = hasTier('gold');
  const canHiRes = hasTier('gold');

  const [bandsCount, setBandsCount] = useState<10 | 20>(
    canEq20 ? (profile?.eqBandsCount === 10 ? 10 : 20) : 10,
  );
  const [gains20, setGains20] = useState<number[]>(
    Array.isArray(profile?.eqGains20) && profile!.eqGains20!.length === 20
      ? profile!.eqGains20!
      : Array(20).fill(0),
  );
  const [activePreset, setActivePreset] = useState(profile?.eqPresetName || 'Studio Flat');
  const [bassDb, setBassDb] = useState<number>(() => audioEngine.getBassBoostDb());
  const [savedNotice, setSavedNotice] = useState('');
  const [spectrum, setSpectrum] = useState<number[]>(() => Array(24).fill(0.08));
  const rafRef = useRef<number | null>(null);

  // Drive subtle live audio visualizer bars behind the EQ curve when playing
  useEffect(() => {
    if (!isPlaying) {
      setSpectrum(Array(24).fill(0.06));
      return;
    }
    const buf = new Uint8Array(64);
    let lastTick = 0;
    const loop = (ts: number) => {
      if (ts - lastTick > 70) {
        lastTick = ts;
        const ok = audioEngine.getFrequencyData(buf);
        const bars: number[] = [];
        for (let i = 0; i < 24; i++) {
          if (ok) {
            const v = buf[Math.min(buf.length - 1, Math.floor(i * 1.6))] / 255;
            bars.push(Math.max(0.08, v));
          } else {
            // Subtle breathing bar when CORS stream blocks analyser read
            const wave = 0.14 + 0.14 * Math.sin(ts * 0.004 + i * 0.45);
            bars.push(wave);
          }
        }
        setSpectrum(bars);
      }
      rafRef.current = window.requestAnimationFrame(loop);
    };
    rafRef.current = window.requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying]);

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

  const handleSave = async () => {
    await savePreferences({
      eqBandsCount: bandsCount,
      eqGains20: gains20,
      eqPresetName: activePreset,
      crossfadeSec,
      gapless,
      karaokeEnabled: karaokeMode,
    });
    setSavedNotice(isApkMode ? 'Audio profile saved on this phone.' : 'Audio profile saved to your account.');
    window.setTimeout(() => setSavedNotice(''), 2500);
  };

  const visibleCount = bandsCount === 20 && canEq20 ? 20 : 10;
  const labels = visibleCount === 20 ? EQ_20_LABELS : EQ_10_LABELS;
  const visibleValues = useMemo(
    () =>
      visibleCount === 10
        ? Array.from({ length: 10 }, (_, i) => gains20[i * 2] || 0)
        : gains20.slice(0, 20),
    [gains20, visibleCount],
  );

  const curve = useMemo(() => buildEqCurvePath(visibleValues, 640, 128), [visibleValues]);
  const isHiResActive = audioQuality === '320';

  return (
    <div className="space-y-6">
      {/* Real Stream Quality + Karaoke + Playback Switches */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#121016] p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-[#8f8980]">Stream Quality</p>
            <p className="mt-1 text-base font-bold text-[#f5f3ee] tabular-nums">
              {isHiResActive ? '320 kbps HD' : '160 kbps Saver'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#7f7970]">
              {canHiRes ? 'Switches live audio stream' : 'Gold unlocks 320 kbps switch'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isHiResActive}
            onClick={() => {
              if (!canHiRes) return onUpgradeClick('gold');
              onAudioQualityChange(isHiResActive ? '160' : '320');
            }}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
              canHiRes && isHiResActive ? 'bg-[#e5c158]' : 'bg-white/[0.14]'
            }`}
            aria-label="Toggle 320 kbps HD stream"
          >
            <span
              className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-[#0b0a09] transition-transform ${
                canHiRes && isHiResActive ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#121016] p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-[#8f8980]">Karaoke Spotlight</p>
            <p className="mt-1 text-base font-bold text-[#f5f3ee]">
              {karaokeMode && canEq10 ? 'Active' : 'Standard'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#7f7970]">Stage lyrics in full player</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={karaokeMode && canEq10}
            onClick={() => (canEq10 ? onKaraokeChange(!karaokeMode) : onUpgradeClick('silver'))}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
              canEq10 && karaokeMode ? 'bg-[#e5c158]' : 'bg-white/[0.14]'
            }`}
            aria-label="Toggle Karaoke mode"
          >
            <span
              className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-[#0b0a09] transition-transform ${
                canEq10 && karaokeMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#121016] p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-[#8f8980]">Gapless Preload</p>
            <p className="mt-1 text-base font-bold text-[#f5f3ee]">
              {gapless && canCrossfade ? 'Enabled' : 'Off'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#7f7970]">Pre-buffers next track early</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={gapless && canCrossfade}
            onClick={() => (canCrossfade ? onGaplessChange(!gapless) : onUpgradeClick('gold'))}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
              canCrossfade && gapless ? 'bg-[#e5c158]' : 'bg-white/[0.14]'
            }`}
            aria-label="Toggle Gapless playback"
          >
            <span
              className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-[#0b0a09] transition-transform ${
                canCrossfade && gapless ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Graphic Equalizer with Live Frequency Curve */}
      {!canEq10 ? (
        <VipLockGate
          requiredTier="silver"
          featureName="10 & 20-Band Graphic Equalizer"
          description="Sculpt vocals, sub-bass and treble with a live response curve, studio presets, and hardware-safe limiter."
          onUpgradeClick={onUpgradeClick}
        />
      ) : (
        <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#f5f3ee]">
                {visibleCount}-Band Studio Equalizer
              </h2>
              <p className="text-xs text-[#8f8980] mt-0.5">
                Preset: <span className="text-[#e5c158]">{activePreset}</span>
                {savedNotice ? ` · ${savedNotice}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-black/40 p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setBandsCount(10)}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-medium cursor-pointer transition-colors ${
                    visibleCount === 10 ? 'bg-[#e5c158] text-[#0b0a09]' : 'text-[#9b968e] hover:text-white'
                  }`}
                >
                  10-Band
                </button>
                <button
                  type="button"
                  onClick={() => (canEq20 ? setBandsCount(20) : onUpgradeClick('gold'))}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-medium cursor-pointer transition-colors ${
                    visibleCount === 20 ? 'bg-[#e5c158] text-[#0b0a09]' : 'text-[#9b968e] hover:text-white'
                  }`}
                >
                  {canEq20 ? '20-Band' : '20-Band · Gold'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => applyGains(Array(20).fill(0), 'Studio Flat')}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] px-3.5 text-xs font-medium text-[#d4cfc7] hover:bg-white/[0.06] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#e5c158] px-4 text-xs font-semibold text-[#0b0a09] hover:bg-[#f0d06e] cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save
              </button>
            </div>
          </div>

          {/* Live Response Curve + Spectrum Backdrop */}
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#0a090d] px-2 pt-3 pb-1">
            <svg
              viewBox="0 0 640 128"
              className="w-full h-28 sm:h-36"
              preserveAspectRatio="none"
              aria-label="Live EQ frequency curve"
            >
              <defs>
                <linearGradient id="eqCurveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e5c158" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#e5c158" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Center 0 dB line */}
              <line x1="0" y1="64" x2="640" y2="64" stroke="rgba(255,255,255,0.08)" strokeDasharray="4 4" />
              <line x1="0" y1="28" x2="640" y2="28" stroke="rgba(255,255,255,0.04)" />
              <line x1="0" y1="100" x2="640" y2="100" stroke="rgba(255,255,255,0.04)" />

              {/* Real spectrum bars */}
              {spectrum.map((lvl, idx) => {
                const bw = 640 / spectrum.length;
                const h = Math.max(4, lvl * 92);
                return (
                  <rect
                    key={idx}
                    x={idx * bw + 4}
                    y={128 - h}
                    width={Math.max(4, bw - 8)}
                    height={h}
                    rx={3}
                    fill="rgba(229,193,88,0.12)"
                  />
                );
              })}

              {/* Smooth EQ curve */}
              <path d={curve.area} fill="url(#eqCurveFill)" />
              <path d={curve.line} fill="none" stroke="#e5c158" strokeWidth="2.5" strokeLinecap="round" />
              {curve.pts.map((p, idx) => (
                <circle key={idx} cx={p.x} cy={p.y} r="3.2" fill="#09090c" stroke="#e5c158" strokeWidth="1.8" />
              ))}
            </svg>
            <div className="flex justify-between px-3 pb-1 text-[10px] text-[#6f6a63] tabular-nums">
              <span>+10 dB</span>
              <span>0 dB</span>
              <span>-10 dB</span>
            </div>
          </div>

          {/* Preset Selector */}
          <div className="flex flex-wrap gap-2">
            {VIP_EQ_PRESETS.map((p) => {
              const active = activePreset === p.name;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyGains(p.gains20, p.name)}
                  className={`min-h-[38px] rounded-xl px-3.5 text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#e5c158] text-[#0b0a09]'
                      : 'border border-white/[0.08] bg-white/[0.02] text-[#c9c3ba] hover:bg-white/[0.06]'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>

          {/* Touch-Friendly Mixer Sliders */}
          <div className="overflow-x-auto no-scrollbar pb-1">
            <div
              className={`grid gap-2 ${
                visibleCount === 20 ? 'grid-cols-10 min-w-[520px] xl:grid-cols-20' : 'grid-cols-5 sm:grid-cols-10 min-w-[320px]'
              }`}
            >
              {labels.map((lbl, idx) => {
                const value = visibleValues[idx] || 0;
                return (
                  <div
                    key={lbl}
                    className="flex flex-col items-center gap-2 rounded-xl bg-black/30 py-3 px-1"
                  >
                    <span className="text-[10px] font-mono text-[#e5c158] tabular-nums">
                      {value > 0 ? `+${value.toFixed(1)}` : value.toFixed(1)}
                    </span>
                    <input
                      type="range"
                      min={-10}
                      max={10}
                      step={0.5}
                      value={value}
                      onChange={(e) => handleSlider(idx, Number(e.target.value))}
                      className="vs-slider h-24 w-6 [writing-mode:vertical-lr] [direction:rtl] cursor-pointer"
                      aria-label={`${lbl} Hz band`}
                    />
                    <span className="text-[10px] text-[#8f8980] tabular-nums">{lbl}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Persistent Bass Boost */}
          <div className="pt-4 border-t border-white/[0.08] flex items-center gap-4">
            <Waves className="h-4.5 w-4.5 text-[#e5c158] shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#f5f3ee]">Sub-Bass Boost (persists across 4D / 8D)</span>
                <span className="font-mono font-semibold text-[#e5c158] tabular-nums">+{bassDb.toFixed(1)} dB</span>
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
                className="vs-slider w-full cursor-pointer"
              />
            </div>
          </div>
        </section>
      )}

      {/* Spatial Audio + Crossfade */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#f5f3ee]">Spatial Sound</h3>
            <p className="text-xs text-[#8f8980] mt-0.5">Smooth audio-thread panning with zero stutter.</p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'off' as SpatialMode, label: 'Pure HD' },
              { id: '4d' as SpatialMode, label: '4D Hall' },
              { id: '8d' as SpatialMode, label: '8D Orbit' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSpatialChange(m.id)}
                className={`min-h-[46px] rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  spatialMode === m.id
                    ? 'bg-[#e5c158] text-[#0b0a09]'
                    : 'border border-white/[0.08] bg-white/[0.02] text-[#d4cfc7] hover:bg-white/[0.06]'
                }`}
              >
                {m.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onSlowedReverbChange(!slowedReverb)}
              className={`min-h-[46px] rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                slowedReverb
                  ? 'bg-[#e5c158] text-[#0b0a09]'
                  : 'border border-white/[0.08] bg-white/[0.02] text-[#d4cfc7] hover:bg-white/[0.06]'
              }`}
            >
              Slowed + Reverb
            </button>
          </div>
        </section>

        {canCrossfade ? (
          <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#f5f3ee]">Smooth Crossfade</h3>
                <span className="text-lg font-bold text-[#e5c158] tabular-nums">{crossfadeSec}s</span>
              </div>
              <p className="text-xs text-[#8f8980] mt-0.5">
                Blends track endings smoothly into the next song in queue.
              </p>
            </div>
            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={12}
                step={1}
                value={crossfadeSec}
                onChange={(e) => onCrossfadeChange(Number(e.target.value))}
                className="vs-slider w-full cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-[#6f6a63] tabular-nums">
                <span>Off</span>
                <span>6s</span>
                <span>12s</span>
              </div>
            </div>
          </section>
        ) : (
          <VipLockGate
            compact
            requiredTier="gold"
            featureName="Smooth Crossfade"
            description="DJ-style fade between tracks."
            onUpgradeClick={onUpgradeClick}
          />
        )}
      </div>
    </div>
  );
}

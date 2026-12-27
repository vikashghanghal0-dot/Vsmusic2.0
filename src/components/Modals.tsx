import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  CloudRain,
  Download,
  ExternalLink,
  FolderPlus,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import {
  ASSETS,
  CREATOR_INFO,
  EQ_LABELS,
  EQ_PRESETS,
  THEMES,
} from '../constants';
import { formatTime } from '../services/musicApi';
import type {
  AmbientMode,
  ApiSource,
  AudioQuality,
  ListeningStats,
  PlaylistMap,
  SpatialMode,
  ThemeConfig,
  Track,
} from '../types';
import { Artwork } from './Artwork';

/* ---------- Shared Modal Shell ---------- */
const ModalShell: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ title, onClose, children, maxWidth = 'max-w-lg' }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} max-h-[88vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl`}
        style={{
          backgroundColor: 'var(--vs-surface-solid)',
          border: '1px solid var(--vs-border-strong)',
          color: 'var(--vs-text)',
        }}
      >
        <div
          className="flex items-center justify-between px-5 py-4 shrink-0"
          style={{ borderBottom: '1px solid var(--vs-border)' }}
        >
          <h3 className="text-base font-bold tracking-tight">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10"
            style={{ color: 'var(--vs-muted)' }}
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto vs-scroll">{children}</div>
      </div>
    </div>
  );
};

/* ---------- 5-Band EQ & Ambient Sound Modal ---------- */
export const EqualizerModal: React.FC<{
  isOpen: boolean;
  eqGains: [number, number, number, number, number];
  ambientMode: AmbientMode;
  quality: AudioQuality;
  spatialMode: SpatialMode;
  onSetGain: (index: number, value: number) => void;
  onApplyPreset: (gains: [number, number, number, number, number]) => void;
  onSetAmbient: (mode: AmbientMode) => void;
  onSetQuality: (q: AudioQuality) => void;
  onSetSpatialMode: (mode: SpatialMode) => void;
  onClose: () => void;
}> = ({
  isOpen,
  eqGains,
  ambientMode,
  quality,
  spatialMode,
  onSetGain,
  onApplyPreset,
  onSetAmbient,
  onSetQuality,
  onSetSpatialMode,
  onClose,
}) => {
  if (!isOpen) return null;
  return (
    <ModalShell title="Equalizer & Sound Studio" onClose={onClose}>
      <div className="space-y-6">
        {/* Presets */}
        <div>
          <p className="text-xs font-medium mb-2.5" style={{ color: 'var(--vs-muted)' }}>
            Presets
          </p>
          <div className="flex flex-wrap gap-2">
            {EQ_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onApplyPreset(p.gains)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold vs-surface vs-surface-hover"
                style={{ color: 'var(--vs-text-secondary)' }}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* 5-Band Sliders */}
        <div className="grid grid-cols-5 gap-3 py-3 px-2 rounded-xl vs-surface">
          {EQ_LABELS.map((label, idx) => (
            <div key={label} className="flex flex-col items-center gap-2">
              <span className="text-[11px] font-mono-tabular" style={{ color: 'var(--vs-accent)' }}>
                {eqGains[idx] > 0 ? `+${eqGains[idx]}` : eqGains[idx]} dB
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={eqGains[idx]}
                onChange={(e) => onSetGain(idx, Number(e.target.value))}
                className="vs-slider w-24 -rotate-90 my-8"
                aria-label={`${label} gain`}
              />
              <span className="text-[10px] font-mono-tabular" style={{ color: 'var(--vs-muted)' }}>
                {label}
              </span>
            </div>
          ))}
        </div>

        {/* Ambient Mixer */}
        <div>
          <p className="text-xs font-medium mb-2.5" style={{ color: 'var(--vs-muted)' }}>
            Ambient Soundscape
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'off', label: 'Off', icon: X },
                { id: 'rain', label: 'Rain', icon: CloudRain },
                { id: 'wind', label: 'Soft Wind', icon: Wind },
                { id: 'lofi', label: 'Warm Lo-Fi', icon: Music },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = ambientMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSetAmbient(opt.id)}
                  className="py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors vs-surface"
                  style={{
                    backgroundColor: active ? 'var(--vs-accent)' : undefined,
                    color: active ? 'var(--vs-accent-ink)' : 'var(--vs-text-secondary)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quality & 8D */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 pt-4"
          style={{ borderTop: '1px solid var(--vs-border)' }}
        >
          <div className="flex items-center gap-1.5">
            <span className="text-xs mr-1" style={{ color: 'var(--vs-muted)' }}>
              Quality
            </span>
            {(['96', '160', '320'] as AudioQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onSetQuality(q)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold"
                style={{
                  backgroundColor: quality === q ? 'var(--vs-accent)' : 'var(--vs-surface)',
                  color: quality === q ? 'var(--vs-accent-ink)' : 'var(--vs-text-secondary)',
                }}
              >
                {q}k
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs mr-1" style={{ color: 'var(--vs-muted)' }}>
              Spatial
            </span>
            {([
              { id: 'off', label: 'Off' },
              { id: '4d', label: '4D' },
              { id: '8d', label: '8D' },
            ] as { id: SpatialMode; label: string }[]).map((opt) => {
              const active = spatialMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSetSpatialMode(opt.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold"
                  style={{
                    backgroundColor: active ? 'var(--vs-accent)' : 'var(--vs-surface)',
                    color: active ? 'var(--vs-accent-ink)' : 'var(--vs-text-secondary)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------- Theme & Wallpaper Modal ---------- */
export const ThemeModal: React.FC<{
  isOpen: boolean;
  activeThemeId: string;
  onSelectTheme: (theme: ThemeConfig) => void;
  onClose: () => void;
}> = ({ isOpen, activeThemeId, onSelectTheme, onClose }) => {
  if (!isOpen) return null;
  return (
    <ModalShell title="Appearance & Themes" onClose={onClose}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {THEMES.map((t) => {
          const active = t.id === activeThemeId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTheme(t)}
              className="flex items-center justify-between p-4 rounded-xl text-left transition-transform active:scale-[0.99]"
              style={{
                backgroundColor: t.bg,
                color: t.text,
                border: active ? `2px solid ${t.accent}` : `1px solid ${t.borderStrong}`,
              }}
            >
              <div>
                <div className="text-sm font-bold">{t.name}</div>
                <div className="text-xs opacity-70 mt-0.5">
                  {t.isLight ? 'Light canvas' : 'Dark studio'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="w-6 h-6 rounded-full"
                  style={{ backgroundColor: t.accent }}
                />
                {active && <Check className="w-4 h-4" style={{ color: t.accent }} />}
              </div>
            </button>
          );
        })}
      </div>
    </ModalShell>
  );
};

/* ---------- API Sources Manager Modal ---------- */
export const ApiManagerModal: React.FC<{
  isOpen: boolean;
  sources: ApiSource[];
  onAddSource: (name: string, urlTemplate: string, kind: 'music' | 'video') => void;
  onToggleSource: (id: string) => void;
  onSetPrimary: (id: string, kind: 'music' | 'video') => void;
  onRemoveSource: (id: string) => void;
  onResetDefaults: () => void;
  onClose: () => void;
}> = ({
  isOpen,
  sources,
  onAddSource,
  onToggleSource,
  onSetPrimary,
  onRemoveSource,
  onResetDefaults,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [kind, setKind] = useState<'music' | 'video'>('music');

  if (!isOpen) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;
    onAddSource(name.trim(), url.trim(), kind);
    setName('');
    setUrl('');
  };

  return (
    <ModalShell title="Streaming API Sources" onClose={onClose} maxWidth="max-w-xl">
      <div className="space-y-5">
        <p className="text-xs leading-relaxed" style={{ color: 'var(--vs-muted)' }}>
          Vs Music queries the primary enabled source first and automatically falls back if a server is busy. Use <code className="font-mono-tabular">{'{q}'}</code> where the search query should go.
        </p>

        <div className="space-y-2">
          {sources.map((src) => (
            <div
              key={src.id}
              className="flex items-center justify-between gap-3 p-3 rounded-xl vs-surface"
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate">
                  {src.name}
                  <span className="text-xs font-normal ml-2" style={{ color: 'var(--vs-muted)' }}>
                    {src.kind === 'music' ? 'Music' : 'Video'}
                    {src.isPrimary ? ' · Primary' : ''}
                  </span>
                </div>
                <div className="text-[11px] font-mono-tabular truncate mt-0.5" style={{ color: 'var(--vs-muted)' }}>
                  {src.urlTemplate}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {!src.isPrimary && (
                  <button
                    type="button"
                    onClick={() => onSetPrimary(src.id, src.kind)}
                    className="px-2.5 py-1 rounded-md text-[11px] font-semibold vs-surface-hover"
                    style={{ color: 'var(--vs-text-secondary)' }}
                  >
                    Make Primary
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleSource(src.id)}
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold"
                  style={{
                    backgroundColor: src.enabled ? 'var(--vs-accent-soft)' : 'var(--vs-surface-hover)',
                    color: src.enabled ? 'var(--vs-accent)' : 'var(--vs-muted)',
                  }}
                >
                  {src.enabled ? 'On' : 'Off'}
                </button>
                {!src.builtin && (
                  <button
                    type="button"
                    onClick={() => onRemoveSource(src.id)}
                    className="p-1.5 rounded-md hover:bg-white/10"
                    style={{ color: 'var(--vs-muted)' }}
                    aria-label="Remove source"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={submit} className="space-y-2.5 pt-3" style={{ borderTop: '1px solid var(--vs-border)' }}>
          <p className="text-xs font-semibold">Add custom endpoint</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Source name"
              className="px-3 py-2 rounded-lg text-sm vs-surface focus:outline-none sm:col-span-2"
              style={{ color: 'var(--vs-text)' }}
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as 'music' | 'video')}
              className="px-3 py-2 rounded-lg text-sm vs-surface focus:outline-none"
              style={{ color: 'var(--vs-text)' }}
            >
              <option value="music">Music API</option>
              <option value="video">Video API</option>
            </select>
          </div>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/api/search?query={q}"
            className="w-full px-3 py-2 rounded-lg text-sm font-mono-tabular vs-surface focus:outline-none"
            style={{ color: 'var(--vs-text)' }}
          />
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={onResetDefaults}
              className="px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 vs-surface vs-surface-hover"
              style={{ color: 'var(--vs-text-secondary)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset defaults
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Source
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
};

/* ---------- Add to Playlist Modal ---------- */
export const AddToPlaylistModal: React.FC<{
  track: Track | null;
  playlists: PlaylistMap;
  onAdd: (playlistName: string, track: Track) => void;
  onCreateAndAdd: (playlistName: string, track: Track) => void;
  onClose: () => void;
}> = ({ track, playlists, onAdd, onCreateAndAdd, onClose }) => {
  const [name, setName] = useState('');
  if (!track) return null;
  const names = Object.keys(playlists);

  return (
    <ModalShell title="Add to Playlist" onClose={onClose} maxWidth="max-w-sm">
      <div className="space-y-4">
        <div className="flex items-center gap-3 p-2.5 rounded-xl vs-surface">
          <Artwork src={track.artwork} alt={track.title} className="w-10 h-10 rounded-lg" />
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{track.title}</div>
            <div className="text-xs truncate" style={{ color: 'var(--vs-muted)' }}>
              {track.artist}
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onCreateAndAdd(name.trim(), track);
            setName('');
            onClose();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Create new playlist..."
            className="flex-1 px-3 py-2 rounded-lg text-sm vs-surface focus:outline-none"
            style={{ color: 'var(--vs-text)' }}
          />
          <button
            type="submit"
            className="px-3 py-2 rounded-lg text-xs font-semibold"
            style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
          >
            Create
          </button>
        </form>

        {names.length > 0 && (
          <div className="space-y-1.5">
            {names.map((pl) => (
              <button
                key={pl}
                type="button"
                onClick={() => {
                  onAdd(pl, track);
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl vs-surface vs-surface-hover text-left"
              >
                <span className="text-sm font-medium truncate flex items-center gap-2">
                  <FolderPlus className="w-4 h-4" style={{ color: 'var(--vs-accent)' }} />
                  {pl}
                </span>
                <span className="text-xs tabular-nums" style={{ color: 'var(--vs-muted)' }}>
                  {playlists[pl]?.length || 0}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </ModalShell>
  );
};

/* ---------- Creator Profile Modal (Vikash Ghanghal) ---------- */
export const CreatorModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;
  return (
    <ModalShell title="Admin Profile" onClose={onClose} maxWidth="max-w-sm">
      <div className="flex flex-col items-center text-center space-y-4 py-2">
        <img
          src={ASSETS.creatorAvatar}
          alt={CREATOR_INFO.name}
          className="w-24 h-24 rounded-full object-cover object-top shadow-lg"
          style={{ border: '2px solid var(--vs-accent)' }}
        />
        <div>
          <h4 className="text-xl font-bold">{CREATOR_INFO.name}</h4>
          <p className="text-xs mt-1" style={{ color: 'var(--vs-muted)' }}>
            {CREATOR_INFO.role} · {CREATOR_INFO.brand}
          </p>
        </div>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--vs-text-secondary)' }}>
          Crafted for seamless listening across Hindi, Punjabi, Haryanvi, Bhojpuri, English, and Bhajan catalogs with synced lyrics and studio sound controls.
        </p>
        <div className="grid grid-cols-2 gap-3 w-full pt-2">
          <a
            href={CREATOR_INFO.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
            style={{ backgroundColor: '#25D366', color: '#04190c' }}
          >
            WhatsApp
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={CREATOR_INFO.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 vs-surface vs-surface-hover"
            style={{ color: 'var(--vs-text)' }}
          >
            Instagram
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
        <div
          className="w-full pt-3 mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px]"
          style={{ borderTop: '1px solid var(--vs-border)', color: 'var(--vs-muted)' }}
        >
          <a
            href="/privacy-policy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            Privacy Policy
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="/terms.html"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            Terms
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="/delete-account.html"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            Delete Account
          </a>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------- Listening Stats Modal ---------- */
export const StatsModal: React.FC<{
  isOpen: boolean;
  stats: ListeningStats;
  likedCount: number;
  offlineCount: number;
  onClose: () => void;
}> = ({ isOpen, stats, likedCount, offlineCount, onClose }) => {
  if (!isOpen) return null;
  const topArtists = Object.entries(stats.artistPlays)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const topTracks = Object.values(stats.trackPlays)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return (
    <ModalShell title="Listening Recap" onClose={onClose}>
      <div className="space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total Plays', value: stats.totalPlays },
            { label: 'Minutes', value: Math.round(stats.totalMinutes) },
            { label: 'Liked', value: likedCount },
            { label: 'Offline', value: offlineCount },
          ].map((item) => (
            <div key={item.label} className="p-3.5 rounded-xl vs-surface text-center">
              <div className="text-2xl font-bold font-mono-tabular" style={{ color: 'var(--vs-accent)' }}>
                {item.value}
              </div>
              <div className="text-xs mt-1" style={{ color: 'var(--vs-muted)' }}>
                {item.label}
              </div>
            </div>
          ))}
        </div>

        <div>
          <h4 className="text-xs font-semibold mb-2.5 flex items-center gap-1.5" style={{ color: 'var(--vs-muted)' }}>
            <BarChart3 className="w-3.5 h-3.5" />
            Top Artists
          </h4>
          {topArtists.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--vs-muted)' }}>
              Play a few tracks to see your top artists here.
            </p>
          ) : (
            <div className="space-y-2">
              {topArtists.map(([artist, count]) => (
                <div key={artist} className="flex items-center justify-between text-sm">
                  <span className="truncate">{artist}</span>
                  <span className="font-mono-tabular text-xs" style={{ color: 'var(--vs-muted)' }}>
                    {count} plays
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {topTracks.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold mb-2.5" style={{ color: 'var(--vs-muted)' }}>
              Most Played Tracks
            </h4>
            <div className="space-y-2">
              {topTracks.map((t, i) => (
                <div key={`${t.title}-${i}`} className="flex items-center justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{t.title}</div>
                    <div className="text-xs truncate" style={{ color: 'var(--vs-muted)' }}>
                      {t.artist}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs shrink-0" style={{ color: 'var(--vs-muted)' }}>
                    {t.count}×
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

/* ---------- Share Poster Card Modal ---------- */
export const SharePosterModal: React.FC<{
  isOpen: boolean;
  track: Track | null;
  theme: ThemeConfig;
  onClose: () => void;
  onNotify: (msg: string) => void;
}> = ({ isOpen, track, theme, onClose, onNotify }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, theme.bgElevated);
    grad.addColorStop(1, theme.bg);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle accent halo
    const rad = ctx.createRadialGradient(w / 2, 160, 20, w / 2, 160, 240);
    rad.addColorStop(0, theme.glow1);
    rad.addColorStop(1, 'transparent');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = theme.accent;
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VS MUSIC · NOW PLAYING', w / 2, 64);

    ctx.fillStyle = theme.text;
    ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((track?.title || 'Vs Music').slice(0, 24), w / 2, 150);

    ctx.fillStyle = theme.muted;
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((track?.artist || CREATOR_INFO.name).slice(0, 32), w / 2, 190);

    // Minimalist geometric equalizer card emblem
    const bars = 21;
    const barW = 8;
    const gap = 7;
    const startX = (w - (bars * barW + (bars - 1) * gap)) / 2;
    for (let i = 0; i < bars; i++) {
      const dist = Math.abs(i - Math.floor(bars / 2));
      const bh = 28 + Math.max(0, 10 - dist) * 10 + ((i * 19) % 24);
      ctx.fillStyle = theme.accent;
      ctx.globalAlpha = 0.45 + (1 - dist / bars) * 0.55;
      ctx.beginPath();
      ctx.roundRect(startX + i * (barW + gap), 320 - bh / 2, barW, bh, 4);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = theme.textSecondary;
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Curated by ${CREATOR_INFO.name}`, w / 2, 435);
    ctx.fillStyle = theme.muted;
    ctx.font = '400 13px "JetBrains Mono", monospace';
    ctx.fillText(window.location.host, w / 2, 464);
  }, [isOpen, track, theme]);

  if (!isOpen) return null;

  const downloadPoster = () => {
    if (!canvasRef.current) return;
    const a = document.createElement('a');
    a.href = canvasRef.current.toDataURL('image/png');
    a.download = `vs-music-${(track?.title || 'poster').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
    onNotify('Now Playing poster downloaded.');
  };

  return (
    <ModalShell title="Share Now Playing Card" onClose={onClose} maxWidth="max-w-md">
      <div className="space-y-4 flex flex-col items-center">
        <canvas
          ref={canvasRef}
          width={540}
          height={510}
          className="w-full rounded-xl shadow-lg"
          style={{ border: '1px solid var(--vs-border)' }}
        />
        <button
          type="button"
          onClick={downloadPoster}
          className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
          style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
        >
          <Download className="w-4 h-4" />
          Download PNG Poster
        </button>
      </div>
    </ModalShell>
  );
};

/* ---------- High-Contrast Car Mode Overlay ---------- */
export const CarModeModal: React.FC<{
  isOpen: boolean;
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
}> = ({ isOpen, track, isPlaying, currentTime, duration, onTogglePlay, onNext, onPrev, onClose }) => {
  if (!isOpen || !track) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between p-6 sm:p-10 bg-black text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Car mode player"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-white/70">Car Mode · Vs Music</span>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/20"
        >
          Exit
        </button>
      </div>

      <div className="flex flex-col items-center text-center gap-4 my-auto">
        <Artwork src={track.artwork} alt={track.title} className="w-44 h-44 sm:w-56 sm:h-56 rounded-2xl shadow-2xl" />
        <div className="max-w-xl">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight line-clamp-2">{track.title}</h2>
          <p className="text-lg text-white/70 mt-1 truncate">{track.artist}</p>
        </div>
        <div className="font-mono-tabular text-sm text-white/60">
          {formatTime(currentTime)} / {formatTime(duration)}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 max-w-2xl mx-auto w-full pb-2">
        <button
          type="button"
          onClick={onPrev}
          className="h-24 rounded-2xl bg-white/10 hover:bg-white/15 flex items-center justify-center active:scale-95 transition-transform"
          aria-label="Previous track"
        >
          <SkipBack className="w-10 h-10 fill-current" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          className="h-24 rounded-2xl flex items-center justify-center active:scale-95 transition-transform"
          style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause className="w-12 h-12 fill-current" /> : <Play className="w-12 h-12 fill-current ml-1" />}
        </button>
        <button
          type="button"
          onClick={onNext}
          className="h-24 rounded-2xl bg-white/10 hover:bg-white/15 flex items-center justify-center active:scale-95 transition-transform"
          aria-label="Next track"
        >
          <SkipForward className="w-10 h-10 fill-current" />
        </button>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FolderPlus,
  Heart,
  Minus,
  Moon,
  Pause,
  Pin,
  Play,
  Plus,
  QrCode,
  Radio,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import { formatTime } from '../services/musicApi';
import type { LyricLine, RepeatMode, SpatialMode, ThemeConfig, Track } from '../types';
import { Artwork } from './Artwork';
import { VisualizerBars } from './VisualizerBars';

interface FullPlayerModalProps {
  isOpen: boolean;
  track: Track | null;
  theme: ThemeConfig;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  isLiked: boolean;
  isOfflineSaved: boolean;
  isPinned: boolean;
  playbackRate: number;
  spatialMode: SpatialMode;
  slowedMode: boolean;
  sleepMinutesLeft: number | null;
  abLoop: { a: number | null; b: number | null };
  lyrics: { synced: LyricLine[]; plain: string; source: string };
  lyricsLoading: boolean;
  lyricsOffset: number;
  songNote: string;
  onSaveSongNote: (note: string) => void;
  onChangeLyricsOffset: (delta: number) => void;
  onClose: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (time: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onSaveOffline: () => void;
  onAddToPlaylist: () => void;
  onTogglePin: () => void;
  onShare: () => void;
  onOpenQR: () => void;
  onOpenEQ: () => void;
  onCycleSpeed: () => void;
  onSetSpatialMode: (mode: SpatialMode) => void;
  onToggleSlowed: () => void;
  onCycleSleepTimer: () => void;
  onCycleABLoop: () => void;
  onStartArtistRadio: () => void;
  playerBgCss?: string;
  customAlbumArt?: string;
  karaokeMode?: boolean;
}

export const FullPlayerModal: React.FC<FullPlayerModalProps> = ({
  isOpen,
  track,
  theme,
  isPlaying,
  isLoading,
  currentTime,
  duration,
  shuffle,
  repeat,
  isLiked,
  isOfflineSaved,
  isPinned,
  playbackRate,
  spatialMode,
  slowedMode,
  sleepMinutesLeft,
  abLoop,
  lyrics,
  lyricsLoading,
  lyricsOffset,
  songNote,
  onSaveSongNote,
  onChangeLyricsOffset,
  onClose,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onSaveOffline,
  onAddToPlaylist,
  onTogglePin,
  onShare,
  onOpenQR,
  onOpenEQ,
  onCycleSpeed,
  onSetSpatialMode,
  onToggleSlowed,
  onCycleSleepTimer,
  onCycleABLoop,
  onStartArtistRadio,
  playerBgCss,
  customAlbumArt,
  karaokeMode = false,
}) => {
  const [viewMode, setViewMode] = useState<'artwork' | 'vinyl' | 'lyrics'>('artwork');
  const [noteDraft, setNoteDraft] = useState(songNote);
  const [dragTime, setDragTime] = useState<number | null>(null);
  const activeLyricRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setNoteDraft(songNote);
    setDragTime(null);
  }, [songNote, track?.id]);

  const adjustedTime = currentTime + lyricsOffset;
  let activeIdx = -1;
  if (lyrics.synced.length > 0) {
    for (let i = 0; i < lyrics.synced.length; i++) {
      if (lyrics.synced[i].time <= adjustedTime) activeIdx = i;
      else break;
    }
  }

  useEffect(() => {
    if (viewMode === 'lyrics' && activeLyricRef.current) {
      activeLyricRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIdx, viewMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !track) return null;

  const displayTime = dragTime !== null ? dragTime : currentTime;
  const maxDur = duration > 0 ? duration : 100;
  const progressPct = duration > 0 ? Math.min(100, (displayTime / duration) * 100) : 0;

  const fxBadge =
    spatialMode === '8d'
      ? '8D 360°'
      : spatialMode === '4d'
      ? '4D Hall'
      : slowedMode
      ? 'Slowed + Reverb'
      : 'HD 320k';

  const abLabel =
    abLoop.a !== null && abLoop.b !== null
      ? `A-B ${formatTime(abLoop.a)}–${formatTime(abLoop.b)}`
      : abLoop.a !== null
      ? `Set B (${formatTime(abLoop.a)})`
      : 'A-B Loop';

  const resolvedBg =
    playerBgCss || `radial-gradient(circle at 50% 10%, ${theme.glow1}, ${theme.bg} 62%)`;
  const effectiveArtwork =
    customAlbumArt && /^https?:\/\//i.test(customAlbumArt.trim())
      ? customAlbumArt.trim()
      : track.artwork;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto vs-scroll vs-safe-top vs-safe-bottom"
      style={{
        background: resolvedBg,
        color: 'var(--vs-text)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Full music player"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 sm:px-8 py-4 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full vs-surface hover:opacity-80"
          style={{ color: 'var(--vs-text)' }}
          aria-label="Minimize player"
        >
          <ChevronDown className="w-5 h-5" />
        </button>

        <div
          className="flex items-center gap-1 p-1 rounded-lg"
          style={{ backgroundColor: 'var(--vs-surface)' }}
        >
          {(['artwork', 'vinyl', 'lyrics'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className="px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap shrink-0"
              style={{
                backgroundColor: viewMode === m ? 'var(--vs-accent)' : 'transparent',
                color: viewMode === m ? 'var(--vs-accent-ink)' : 'var(--vs-muted)',
              }}
            >
              {m}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenQR}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full vs-surface hover:opacity-80"
          style={{ color: 'var(--vs-text)' }}
          aria-label="Share poster"
          title="Share Poster"
        >
          <QrCode className="w-4 h-4" />
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 pb-10 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
        {/* Visual Column */}
        <div className="flex flex-col items-center justify-center">
          {viewMode === 'lyrics' ? (
            <div className="w-full h-[320px] sm:h-[380px] overflow-y-auto vs-scroll px-2 py-4 rounded-2xl vs-surface">
              {lyricsLoading ? (
                <p className="text-center py-20 text-sm" style={{ color: 'var(--vs-muted)' }}>
                  Searching synced lyrics...
                </p>
              ) : lyrics.synced.length > 0 ? (
                <div className="space-y-3.5 text-center">
                  <div className="flex items-center justify-center gap-2 pb-2 text-xs" style={{ color: 'var(--vs-muted)' }}>
                    <span>Sync {lyricsOffset >= 0 ? `+${lyricsOffset.toFixed(1)}s` : `${lyricsOffset.toFixed(1)}s`}</span>
                    <button
                      type="button"
                      onClick={() => onChangeLyricsOffset(-0.5)}
                      className="p-1 rounded vs-surface"
                      aria-label="Earlier"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeLyricsOffset(0.5)}
                      className="p-1 rounded vs-surface"
                      aria-label="Later"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  {lyrics.synced.map((line, i) => {
                    const active = i === activeIdx;
                    return (
                      <button
                        key={`${line.time}-${i}`}
                        ref={active ? activeLyricRef : null}
                        type="button"
                        onClick={() => onSeek(Math.max(0, line.time - lyricsOffset))}
                        className="block w-full text-center transition-all duration-150 focus:outline-none"
                        style={{
                          color: active ? (karaokeMode ? '#f5d77a' : 'var(--vs-accent)') : 'var(--vs-muted)',
                          fontSize: active ? (karaokeMode ? '23px' : '20px') : '15px',
                          fontWeight: active ? (karaokeMode ? 800 : 700) : 500,
                          opacity: active ? 1 : karaokeMode ? 0.45 : 0.72,
                        }}
                      >
                        {line.text}
                      </button>
                    );
                  })}
                </div>
              ) : lyrics.plain ? (
                <div
                  className="whitespace-pre-line text-center text-sm leading-7"
                  style={{ color: 'var(--vs-text-secondary)' }}
                >
                  {lyrics.plain}
                </div>
              ) : (
                <p className="text-center py-20 text-sm" style={{ color: 'var(--vs-muted)' }}>
                  No lyrics available for this track yet.
                </p>
              )}
            </div>
          ) : viewMode === 'vinyl' ? (
            <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center">
              <div
                className={`w-full h-full rounded-full flex items-center justify-center shadow-2xl ${isPlaying ? 'vs-vinyl-spin' : ''}`}
                style={{
                  background:
                    'repeating-radial-gradient(circle at center, #0e1116 0px, #0e1116 3px, #1c222b 4px, #0e1116 6px)',
                  border: '2px solid rgba(255,255,255,0.1)',
                }}
              >
                <Artwork
                  src={effectiveArtwork}
                  alt={track.title}
                  className="w-32 h-32 sm:w-40 sm:h-40 rounded-full border-4 border-black/70"
                />
                <div className="absolute w-4 h-4 rounded-full bg-black border border-white/25" />
              </div>
            </div>
          ) : (
            <Artwork
              src={effectiveArtwork}
              alt={track.title}
              className="w-64 h-64 sm:w-80 sm:h-80 rounded-2xl shadow-2xl"
            />
          )}

          <div className="w-full max-w-[320px] mt-5">
            <VisualizerBars
              isPlaying={isPlaying}
              accentColor={theme.accent}
              barCount={36}
              className="w-full h-11"
            />
          </div>
        </div>

        {/* Controls & Actions Column */}
        <div className="flex flex-col gap-5">
          <div>
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight"
              style={{ color: 'var(--vs-text)', textWrap: 'balance' }}
            >
              {track.title}
            </h2>
            <div className="flex items-center justify-between gap-2 mt-1">
              <p className="text-sm sm:text-base truncate" style={{ color: 'var(--vs-text-secondary)' }}>
                {track.artist}
                {track.album ? ` · ${track.album}` : ''}
                {track.year ? ` · ${track.year}` : ''}
              </p>
              <button
                type="button"
                onClick={onOpenEQ}
                className="shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: 'var(--vs-accent-soft)',
                  color: 'var(--vs-accent)',
                  border: '1px solid var(--vs-accent)',
                }}
              >
                {fxBadge}
              </button>
            </div>
          </div>

          {/* Smooth Drag-to-Seek Bar (commits on release so Android never stalls/stops!) */}
          <div className="space-y-1.5 relative">
            <div className="relative h-6 flex items-center">
              <div
                className="absolute left-0 right-0 h-1.5 rounded-full overflow-hidden pointer-events-none"
                style={{ backgroundColor: 'var(--vs-border-strong)' }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${progressPct}%`,
                    background: 'linear-gradient(90deg, var(--vs-accent), var(--vs-accent-2))',
                  }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={maxDur}
                step={0.5}
                value={Math.min(displayTime, maxDur)}
                onPointerDown={() => setDragTime(currentTime)}
                onChange={(e) => setDragTime(Number(e.target.value))}
                onPointerUp={(e) => {
                  const target = Number((e.target as HTMLInputElement).value);
                  setDragTime(null);
                  onSeek(target);
                }}
                onPointerCancel={(e) => {
                  const target = Number((e.target as HTMLInputElement).value);
                  setDragTime(null);
                  if (Number.isFinite(target)) onSeek(target);
                }}
                onKeyUp={(e) => {
                  const target = Number((e.target as HTMLInputElement).value);
                  setDragTime(null);
                  onSeek(target);
                }}
                className="vs-slider w-full relative z-10 opacity-90 touch-none"
                aria-label="Seek track"
              />
            </div>
            <div
              className="flex justify-between text-xs font-mono-tabular"
              style={{ color: 'var(--vs-muted)' }}
            >
              <span style={{ color: dragTime !== null ? 'var(--vs-accent)' : undefined }}>
                {formatTime(displayTime)}
              </span>
              {dragTime !== null && (
                <span className="text-[11px] font-semibold" style={{ color: 'var(--vs-accent-2)' }}>
                  Release to jump
                </span>
              )}
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Main Transport */}
          <div className="flex items-center justify-between max-w-sm mx-auto w-full py-1">
            <button
              type="button"
              onClick={onToggleShuffle}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full"
              style={{ color: shuffle ? 'var(--vs-accent)' : 'var(--vs-muted)' }}
              aria-label="Toggle shuffle"
            >
              <Shuffle className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onPrev}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full"
              style={{ color: 'var(--vs-text)' }}
              aria-label="Previous track"
            >
              <SkipBack className="w-6 h-6 fill-current" />
            </button>
            <button
              type="button"
              onClick={() => onSeek(Math.max(0, currentTime - 10))}
              className="min-w-[40px] min-h-[40px] flex flex-col items-center justify-center rounded-full vs-surface vs-surface-hover"
              style={{ color: 'var(--vs-text-secondary)' }}
              aria-label="Back 10 seconds"
              title="Back 10s"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="text-[9px] font-bold leading-none mt-0.5">10</span>
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className="w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95"
              style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isLoading ? (
                <span className="w-6 h-6 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-7 h-7 fill-current" />
              ) : (
                <Play className="w-7 h-7 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onSeek(Math.min(duration > 0.5 ? duration - 0.5 : duration, currentTime + 10))}
              className="min-w-[40px] min-h-[40px] flex flex-col items-center justify-center rounded-full vs-surface vs-surface-hover"
              style={{ color: 'var(--vs-text-secondary)' }}
              aria-label="Forward 10 seconds"
              title="Forward 10s"
            >
              <RotateCw className="w-4 h-4" />
              <span className="text-[9px] font-bold leading-none mt-0.5">10</span>
            </button>
            <button
              type="button"
              onClick={onNext}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full"
              style={{ color: 'var(--vs-text)' }}
              aria-label="Next track"
            >
              <SkipForward className="w-6 h-6 fill-current" />
            </button>
            <button
              type="button"
              onClick={onCycleRepeat}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full"
              style={{ color: repeat !== 'off' ? 'var(--vs-accent)' : 'var(--vs-muted)' }}
              aria-label="Cycle repeat"
            >
              {repeat === 'one' ? (
                <Repeat1 className="w-5 h-5" />
              ) : (
                <Repeat className="w-5 h-5" />
              )}
            </button>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {[
              { label: isLiked ? 'Liked' : 'Like', icon: Heart, active: isLiked, onClick: onToggleLike },
              { label: isOfflineSaved ? 'Saved' : 'Save', icon: Download, active: isOfflineSaved, onClick: onSaveOffline },
              { label: 'Playlist', icon: FolderPlus, active: false, onClick: onAddToPlaylist },
              { label: isPinned ? 'Pinned' : 'Pin', icon: Pin, active: isPinned, onClick: onTogglePin },
              { label: 'Radio', icon: Radio, active: false, onClick: onStartArtistRadio },
              { label: 'Share', icon: Share2, active: false, onClick: onShare },
            ].map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.label}
                  type="button"
                  onClick={act.onClick}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl text-[11px] font-medium transition-colors vs-surface vs-surface-hover"
                  style={{
                    color: act.active ? 'var(--vs-accent)' : 'var(--vs-text-secondary)',
                    borderColor: act.active ? 'var(--vs-accent)' : undefined,
                  }}
                >
                  <Icon className="w-4 h-4" fill={act.active && act.icon === Heart ? 'currentColor' : 'none'} />
                  <span className="whitespace-nowrap">{act.label}</span>
                </button>
              );
            })}
          </div>

          {/* Audio Studio Controls */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenEQ}
              className="px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 vs-surface vs-surface-hover whitespace-nowrap"
              style={{ color: 'var(--vs-text-secondary)' }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              5-Band EQ
            </button>
            <button
              type="button"
              onClick={() => onSetSpatialMode(spatialMode === '8d' ? 'off' : '8d')}
              className="px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 vs-surface vs-surface-hover whitespace-nowrap"
              style={{
                color: spatialMode === '8d' ? 'var(--vs-accent-ink)' : 'var(--vs-text-secondary)',
                backgroundColor: spatialMode === '8d' ? 'var(--vs-accent)' : undefined,
              }}
            >
              <Volume2 className="w-3.5 h-3.5" />
              8D Audio
            </button>
            <button
              type="button"
              onClick={() => onSetSpatialMode(spatialMode === '4d' ? 'off' : '4d')}
              className="px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 vs-surface vs-surface-hover whitespace-nowrap"
              style={{
                color: spatialMode === '4d' ? 'var(--vs-accent-ink)' : 'var(--vs-text-secondary)',
                backgroundColor: spatialMode === '4d' ? 'var(--vs-accent)' : undefined,
              }}
            >
              <Volume2 className="w-3.5 h-3.5" />
              4D Audio
            </button>
            <button
              type="button"
              onClick={onToggleSlowed}
              className="px-3 py-2 rounded-lg text-xs font-medium vs-surface vs-surface-hover whitespace-nowrap"
              style={{
                color: slowedMode ? 'var(--vs-accent-ink)' : 'var(--vs-text-secondary)',
                backgroundColor: slowedMode ? 'var(--vs-accent)' : undefined,
              }}
            >
              Slowed + Reverb
            </button>
            <button
              type="button"
              onClick={onCycleSpeed}
              className="px-3 py-2 rounded-lg text-xs font-medium font-mono-tabular vs-surface vs-surface-hover whitespace-nowrap"
              style={{ color: 'var(--vs-text-secondary)' }}
            >
              Speed {playbackRate}×
            </button>
            <button
              type="button"
              onClick={onCycleABLoop}
              className="px-3 py-2 rounded-lg text-xs font-medium font-mono-tabular vs-surface vs-surface-hover whitespace-nowrap"
              style={{
                color: abLoop.a !== null ? 'var(--vs-accent)' : 'var(--vs-text-secondary)',
              }}
            >
              {abLabel}
            </button>
            <button
              type="button"
              onClick={onCycleSleepTimer}
              className="px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 vs-surface vs-surface-hover whitespace-nowrap"
              style={{
                color: sleepMinutesLeft !== null ? 'var(--vs-accent)' : 'var(--vs-text-secondary)',
              }}
            >
              <Moon className="w-3.5 h-3.5" />
              {sleepMinutesLeft !== null ? `Sleep ${sleepMinutesLeft}m` : 'Sleep Timer'}
            </button>
          </div>

          {/* Personal Song Note */}
          <div className="space-y-1.5">
            <label htmlFor="vs-song-note" className="text-xs font-medium" style={{ color: 'var(--vs-muted)' }}>
              Personal note
            </label>
            <input
              id="vs-song-note"
              type="text"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={() => onSaveSongNote(noteDraft)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSaveSongNote(noteDraft);
              }}
              placeholder="Write a memory or mood for this track..."
              className="w-full px-3.5 py-2.5 rounded-xl text-sm vs-surface focus:outline-none"
              style={{ color: 'var(--vs-text)' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

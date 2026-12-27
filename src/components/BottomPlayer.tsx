import React, { useState } from 'react';
import {
  Car,
  Heart,
  ListMusic,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatTime } from '../services/musicApi';
import type { RepeatMode, Track } from '../types';
import { Artwork } from './Artwork';

interface BottomPlayerProps {
  track: Track | null;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  isLiked: boolean;
  rightPanelOpen: boolean;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onOpenFullPlayer: () => void;
  onToggleRightPanel: () => void;
  onOpenEQ: () => void;
  onOpenCarMode: () => void;
}

export const BottomPlayer: React.FC<BottomPlayerProps> = ({
  track,
  isPlaying,
  isLoading,
  currentTime,
  duration,
  volume,
  isMuted,
  shuffle,
  repeat,
  isLiked,
  rightPanelOpen,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onOpenFullPlayer,
  onToggleRightPanel,
  onOpenEQ,
  onOpenCarMode,
}) => {
  const [dragTime, setDragTime] = useState<number | null>(null);

  if (!track) return null;

  const displayTime = dragTime !== null ? dragTime : currentTime;
  const progress = duration > 0 ? Math.min(100, (displayTime / duration) * 100) : 0;

  return (
    <>
      {/* Mobile Compact Mini Player (sits cleanly above bottom tab bar) */}
      <div
        className="md:hidden fixed left-2.5 right-2.5 vs-mini-player-pos z-30 rounded-2xl overflow-hidden vs-chrome"
        style={{
          border: '1px solid var(--vs-border-strong)',
          boxShadow: 'inset 0 1px 0 var(--vs-glass-highlight), 0 12px 32px rgba(0, 0, 0, 0.45)',
        }}
      >
        <div
          className="h-[2px] w-full"
          style={{ backgroundColor: 'var(--vs-border)' }}
        >
          <div
            className="h-full transition-all duration-150"
            style={{ width: `${progress}%`, backgroundColor: 'var(--vs-accent)' }}
          />
        </div>
        <div className="flex items-center gap-2.5 px-2.5 py-2">
          <button
            type="button"
            onClick={onOpenFullPlayer}
            className="flex items-center gap-2.5 flex-1 min-w-0 text-left focus:outline-none"
            aria-label={`Open player for ${track.title}`}
          >
            <Artwork
              src={track.artwork}
              alt={track.title}
              isPlaying={isPlaying}
              className="w-10 h-10 rounded-lg"
            />
            <div className="min-w-0 flex-1">
              <div
                className="text-[13px] font-semibold truncate leading-tight"
                style={{ color: 'var(--vs-text)' }}
              >
                {track.title}
              </div>
              <div
                className="text-[11px] truncate mt-0.5"
                style={{ color: 'var(--vs-muted)' }}
              >
                {track.artist}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onToggleLike}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full transition-colors"
            style={{ color: isLiked ? 'var(--vs-accent)' : 'var(--vs-muted)' }}
            aria-label={isLiked ? 'Unlike song' : 'Like song'}
          >
            <Heart className="w-4 h-4" fill={isLiked ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full transition-transform active:scale-95"
            style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isLoading ? (
              <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full"
            style={{ color: 'var(--vs-text-secondary)' }}
            aria-label="Next track"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Desktop Studio Bottom Playback Bar */}
      <footer
        className="hidden md:flex fixed bottom-0 left-0 right-0 z-40 h-[80px] px-5 items-center justify-between gap-6 vs-chrome"
        style={{ borderTop: '1px solid var(--vs-border)' }}
        aria-label="Audio playback controls"
      >
        {/* Left: Track Info */}
        <div className="flex items-center gap-3.5 w-[28%] min-w-[220px]">
          <button
            type="button"
            onClick={onOpenFullPlayer}
            className="group relative shrink-0 focus:outline-none"
            aria-label="Expand full player"
          >
            <Artwork
              src={track.artwork}
              alt={track.title}
              isPlaying={isPlaying}
              className="w-12 h-12 rounded-lg"
            />
            <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity text-white">
              <Maximize2 className="w-4 h-4" />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={onOpenFullPlayer}
              className="block max-w-full text-left text-sm font-semibold truncate hover:underline focus:outline-none"
              style={{ color: 'var(--vs-text)' }}
            >
              {track.title}
            </button>
            <div
              className="text-xs truncate mt-0.5"
              style={{ color: 'var(--vs-muted)' }}
            >
              {track.artist}
              {track.source === 'local' ? ' · Local' : track.isOffline ? ' · Offline' : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleLike}
            className="p-2 rounded-full transition-colors shrink-0 hover:bg-white/5"
            style={{ color: isLiked ? 'var(--vs-accent)' : 'var(--vs-muted)' }}
            aria-label={isLiked ? 'Unlike song' : 'Like song'}
          >
            <Heart className="w-4 h-4" fill={isLiked ? 'currentColor' : 'none'} />
          </button>
        </div>

        {/* Center: Transport & Seekbar */}
        <div className="flex flex-col items-center gap-1.5 flex-1 max-w-[560px]">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onToggleShuffle}
              className="p-1.5 rounded-full transition-colors"
              style={{ color: shuffle ? 'var(--vs-accent)' : 'var(--vs-muted)' }}
              aria-label="Toggle shuffle"
              title="Shuffle"
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              className="p-1.5 rounded-full transition-colors hover:opacity-100 opacity-85"
              style={{ color: 'var(--vs-text)' }}
              aria-label="Previous track"
              title="Previous"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              className="w-10 h-10 rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
              style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isLoading ? (
                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              className="p-1.5 rounded-full transition-colors hover:opacity-100 opacity-85"
              style={{ color: 'var(--vs-text)' }}
              aria-label="Next track"
              title="Next"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              className="p-1.5 rounded-full transition-colors"
              style={{ color: repeat !== 'off' ? 'var(--vs-accent)' : 'var(--vs-muted)' }}
              aria-label={`Repeat mode: ${repeat}`}
              title={`Repeat: ${repeat}`}
            >
              {repeat === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2.5 w-full">
            <span
              className="text-[11px] font-mono-tabular w-9 text-right shrink-0"
              style={{ color: 'var(--vs-muted)' }}
            >
              {formatTime(displayTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 100}
              step={0.5}
              value={Math.min(displayTime, duration > 0 ? duration : 100)}
              onPointerDown={() => setDragTime(currentTime)}
              onChange={(e) => setDragTime(Number(e.target.value))}
              onPointerUp={(e) => {
                const target = Number((e.target as HTMLInputElement).value);
                setDragTime(null);
                onSeek(target);
              }}
              onPointerCancel={() => setDragTime(null)}
              onKeyUp={(e) => {
                const target = Number((e.target as HTMLInputElement).value);
                setDragTime(null);
                onSeek(target);
              }}
              className="vs-slider flex-1"
              aria-label="Seek audio position"
            />
            <span
              className="text-[11px] font-mono-tabular w-9 shrink-0"
              style={{ color: 'var(--vs-muted)' }}
            >
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* Right: Utilities & Volume */}
        <div className="flex items-center justify-end gap-2 w-[28%] min-w-[200px]">
          <button
            type="button"
            onClick={onOpenEQ}
            className="p-2 rounded-lg transition-colors hover:bg-white/5"
            style={{ color: 'var(--vs-muted)' }}
            title="Equalizer & Sound"
            aria-label="Open equalizer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenCarMode}
            className="p-2 rounded-lg transition-colors hover:bg-white/5"
            style={{ color: 'var(--vs-muted)' }}
            title="Car Mode"
            aria-label="Open car mode"
          >
            <Car className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleRightPanel}
            className="p-2 rounded-lg transition-colors"
            style={{
              color: rightPanelOpen ? 'var(--vs-accent)' : 'var(--vs-muted)',
              backgroundColor: rightPanelOpen ? 'var(--vs-accent-soft)' : 'transparent',
            }}
            title="Queue & Lyrics"
            aria-label="Toggle queue and lyrics panel"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 ml-1">
            <button
              type="button"
              onClick={onToggleMute}
              className="p-1.5 rounded-lg"
              style={{ color: 'var(--vs-muted)' }}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={isMuted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="vs-slider w-20"
              aria-label="Volume"
            />
          </div>
        </div>
      </footer>
    </>
  );
};

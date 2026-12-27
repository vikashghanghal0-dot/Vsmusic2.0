import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { formatTime } from '../services/musicApi';
import type { LyricLine, Track } from '../types';
import { Artwork } from './Artwork';

interface QueueLyricsDrawerProps {
  isOpen: boolean;
  initialTab?: 'queue' | 'lyrics';
  queue: Track[];
  currentIndex: number;
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  lyrics: { synced: LyricLine[]; plain: string; source: string };
  lyricsLoading: boolean;
  lyricsOffset: number;
  onChangeLyricsOffset: (delta: number) => void;
  onSeek: (time: number) => void;
  onPlayIndex: (index: number) => void;
  onMoveItem: (from: number, to: number) => void;
  onRemoveItem: (index: number) => void;
  onClose: () => void;
}

export const QueueLyricsDrawer: React.FC<QueueLyricsDrawerProps> = ({
  isOpen,
  initialTab = 'queue',
  queue,
  currentIndex,
  currentTrack,
  isPlaying,
  currentTime,
  lyrics,
  lyricsLoading,
  lyricsOffset,
  onChangeLyricsOffset,
  onSeek,
  onPlayIndex,
  onMoveItem,
  onRemoveItem,
  onClose,
}) => {
  const [tab, setTab] = useState<'queue' | 'lyrics'>(initialTab);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const adjustedTime = currentTime + lyricsOffset;
  let activeIdx = -1;
  if (lyrics.synced.length > 0) {
    for (let i = 0; i < lyrics.synced.length; i++) {
      if (lyrics.synced[i].time <= adjustedTime) activeIdx = i;
      else break;
    }
  }

  useEffect(() => {
    if (tab === 'lyrics' && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIdx, tab]);

  if (!isOpen) return null;

  return (
    <aside
      className="fixed top-0 right-0 bottom-0 md:bottom-[80px] w-full max-w-[340px] z-40 flex flex-col vs-chrome vs-safe-top vs-safe-bottom"
      style={{ borderLeft: '1px solid var(--vs-border)' }}
      aria-label="Queue and lyrics panel"
    >
      <div
        className="flex items-center justify-between px-4 py-3 shrink-0"
        style={{ borderBottom: '1px solid var(--vs-border)' }}
      >
        <div
          className="flex items-center gap-1 p-1 rounded-lg"
          style={{ backgroundColor: 'var(--vs-surface)' }}
        >
          <button
            type="button"
            onClick={() => setTab('queue')}
            className="px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
            style={{
              backgroundColor: tab === 'queue' ? 'var(--vs-accent)' : 'transparent',
              color: tab === 'queue' ? 'var(--vs-accent-ink)' : 'var(--vs-muted)',
            }}
          >
            Queue ({queue.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('lyrics')}
            className="px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
            style={{
              backgroundColor: tab === 'lyrics' ? 'var(--vs-accent)' : 'transparent',
              color: tab === 'lyrics' ? 'var(--vs-accent-ink)' : 'var(--vs-muted)',
            }}
          >
            Lyrics
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg transition-colors hover:bg-white/5"
          style={{ color: 'var(--vs-muted)' }}
          aria-label="Close panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {tab === 'queue' ? (
        <div className="flex-1 overflow-y-auto vs-scroll p-3 space-y-1">
          {queue.length === 0 ? (
            <div className="py-12 text-center text-sm" style={{ color: 'var(--vs-muted)' }}>
              Queue is empty. Play any track to build your queue.
            </div>
          ) : (
            queue.map((item, idx) => {
              const isCurrent = idx === currentIndex;
              return (
                <div
                  key={`${item.id}-${idx}`}
                  className="group flex items-center gap-2.5 p-2 rounded-lg transition-colors"
                  style={{
                    backgroundColor: isCurrent ? 'var(--vs-accent-soft)' : 'transparent',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onPlayIndex(idx)}
                    className="flex items-center gap-2.5 flex-1 min-w-0 text-left focus:outline-none"
                  >
                    <Artwork
                      src={item.artwork}
                      alt={item.title}
                      isPlaying={isCurrent && isPlaying}
                      showEqOverlay={isCurrent}
                      className="w-10 h-10 rounded-md"
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className="text-[13px] font-semibold truncate"
                        style={{ color: isCurrent ? 'var(--vs-accent)' : 'var(--vs-text)' }}
                      >
                        {item.title}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--vs-muted)' }}>
                        {item.artist}
                        {item.duration > 0 ? ` · ${formatTime(item.duration)}` : ''}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveItem(idx, idx - 1)}
                      className="p-1 rounded disabled:opacity-25 hover:bg-white/10"
                      style={{ color: 'var(--vs-muted)' }}
                      aria-label="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === queue.length - 1}
                      onClick={() => onMoveItem(idx, idx + 1)}
                      className="p-1 rounded disabled:opacity-25 hover:bg-white/10"
                      style={{ color: 'var(--vs-muted)' }}
                      aria-label="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(idx)}
                      className="p-1 rounded hover:bg-white/10"
                      style={{ color: 'var(--vs-muted)' }}
                      aria-label="Remove from queue"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto vs-scroll p-4 flex flex-col">
          {!currentTrack ? (
            <div className="py-12 text-center text-sm" style={{ color: 'var(--vs-muted)' }}>
              Play a track to load synced lyrics.
            </div>
          ) : lyricsLoading ? (
            <div className="py-12 text-center text-sm" style={{ color: 'var(--vs-muted)' }}>
              Finding lyrics for {currentTrack.title}...
            </div>
          ) : lyrics.synced.length > 0 ? (
            <>
              <div
                className="flex items-center justify-between mb-4 pb-3"
                style={{ borderBottom: '1px solid var(--vs-border)' }}
              >
                <span className="text-xs" style={{ color: 'var(--vs-muted)' }}>
                  {lyrics.source || 'Synced'} · Sync {lyricsOffset >= 0 ? `+${lyricsOffset.toFixed(1)}s` : `${lyricsOffset.toFixed(1)}s`}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onChangeLyricsOffset(-0.5)}
                    className="p-1 rounded vs-surface hover:opacity-80"
                    style={{ color: 'var(--vs-text-secondary)' }}
                    aria-label="Shift lyrics earlier"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLyricsOffset(0.5)}
                    className="p-1 rounded vs-surface hover:opacity-80"
                    style={{ color: 'var(--vs-text-secondary)' }}
                    aria-label="Shift lyrics later"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="space-y-3 pb-12">
                {lyrics.synced.map((line, i) => {
                  const active = i === activeIdx;
                  return (
                    <button
                      key={`${line.time}-${i}`}
                      ref={active ? activeLineRef : null}
                      type="button"
                      onClick={() => onSeek(Math.max(0, line.time - lyricsOffset))}
                      className="block w-full text-left transition-all duration-150 focus:outline-none"
                      style={{
                        color: active ? 'var(--vs-accent)' : 'var(--vs-muted)',
                        fontSize: active ? '16px' : '14px',
                        fontWeight: active ? 700 : 500,
                        opacity: active ? 1 : i < activeIdx ? 0.55 : 0.8,
                      }}
                    >
                      {line.text}
                    </button>
                  );
                })}
              </div>
            </>
          ) : lyrics.plain ? (
            <div
              className="whitespace-pre-line text-sm leading-7 pb-10"
              style={{ color: 'var(--vs-text-secondary)' }}
            >
              {lyrics.plain}
            </div>
          ) : (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium" style={{ color: 'var(--vs-text-secondary)' }}>
                No synced lyrics found for this song.
              </p>
              <p className="text-xs" style={{ color: 'var(--vs-muted)' }}>
                Try another track or enjoy the live visualizer.
              </p>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import { Film, HardDrive, Music2, Play, Trash2, Upload } from 'lucide-react';
import { formatBytes } from '../services/offlineDb';
import type { OfflineRecord } from '../types';
import { Artwork } from './Artwork';

interface OfflineViewProps {
  records: OfflineRecord[];
  currentTrackId?: string;
  isPlaying: boolean;
  onPlayAudio: (record: OfflineRecord) => void;
  onDelete: (id: string) => void;
  onAddLocalFiles: (files: FileList, type: 'audio' | 'video') => void;
}

export const OfflineView: React.FC<OfflineViewProps> = ({
  records,
  currentTrackId,
  isPlaying,
  onPlayAudio,
  onDelete,
  onAddLocalFiles,
}) => {
  const [filter, setFilter] = useState<'all' | 'audio' | 'video'>('all');
  const [playingVideoUrl, setPlayingVideoUrl] = useState<{ url: string; title: string } | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const totalBytes = useMemo(() => records.reduce((acc, r) => acc + (r.sizeBytes || 0), 0), [records]);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (filter === 'video') return r.mediaType === 'video';
      if (filter === 'audio') return r.mediaType !== 'video';
      return true;
    });
  }, [records, filter]);

  const handleOpenVideo = (rec: OfflineRecord) => {
    if (playingVideoUrl) URL.revokeObjectURL(playingVideoUrl.url);
    const url = URL.createObjectURL(rec.blob);
    setPlayingVideoUrl({ url, title: rec.title });
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ color: 'var(--vs-text)' }}>
            Offline Library
          </h2>
          <p className="text-sm mt-1 flex items-center gap-2" style={{ color: 'var(--vs-muted)' }}>
            <HardDrive className="w-4 h-4" />
            <span className="tabular-nums">
              {records.length} saved items · {formatBytes(totalBytes)} stored locally in browser
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) onAddLocalFiles(e.target.files, 'audio');
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
          >
            <Upload className="w-3.5 h-3.5" />
            Add MP3
          </button>

          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) onAddLocalFiles(e.target.files, 'video');
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 vs-surface vs-surface-hover whitespace-nowrap"
            style={{ color: 'var(--vs-text)' }}
          >
            <Film className="w-3.5 h-3.5" />
            Save Video
          </button>
        </div>
      </div>

      {/* Offline Video Preview Player */}
      {playingVideoUrl && (
        <div className="rounded-2xl overflow-hidden vs-surface">
          <video
            src={playingVideoUrl.url}
            controls
            autoPlay
            playsInline
            className="w-full max-h-[380px] bg-black object-contain"
          />
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="text-sm font-semibold truncate" style={{ color: 'var(--vs-text)' }}>
              {playingVideoUrl.title}
            </span>
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(playingVideoUrl.url);
                setPlayingVideoUrl(null);
              }}
              className="px-3 py-1 rounded-lg text-xs font-medium vs-surface vs-surface-hover"
              style={{ color: 'var(--vs-text-secondary)' }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        {(
          [
            { id: 'all', label: `All (${records.length})` },
            { id: 'audio', label: `Audio (${records.filter((r) => r.mediaType !== 'video').length})` },
            { id: 'video', label: `Videos (${records.filter((r) => r.mediaType === 'video').length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
            style={{
              backgroundColor: filter === tab.id ? 'var(--vs-accent)' : 'var(--vs-surface)',
              color: filter === tab.id ? 'var(--vs-accent-ink)' : 'var(--vs-text-secondary)',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Saved List */}
      {filtered.length === 0 ? (
        <div className="py-16 px-6 text-center rounded-2xl vs-surface space-y-2">
          <Music2 className="w-8 h-8 mx-auto opacity-50" style={{ color: 'var(--vs-muted)' }} />
          <p className="text-sm font-semibold" style={{ color: 'var(--vs-text-secondary)' }}>
            Your offline library is empty
          </p>
          <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--vs-muted)' }}>
            Save tracks from the Music feed or import MP3 and video files from your device to play anytime without internet.
          </p>
        </div>
      ) : (
        <div className="divide-y rounded-2xl overflow-hidden vs-surface" style={{ borderColor: 'var(--vs-border)' }}>
          {filtered.map((rec) => {
            const isVid = rec.mediaType === 'video';
            const isCurrent = !isVid && currentTrackId === rec.id;
            return (
              <div
                key={rec.id}
                className="flex items-center gap-3 px-4 py-3 transition-colors"
                style={{
                  backgroundColor: isCurrent ? 'var(--vs-accent-soft)' : 'transparent',
                  borderBottom: '1px solid var(--vs-border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => (isVid ? handleOpenVideo(rec) : onPlayAudio(rec))}
                  className="flex items-center gap-3 flex-1 min-w-0 text-left focus:outline-none"
                >
                  {isVid ? (
                    <div
                      className="w-12 h-12 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--vs-surface-hover)', color: 'var(--vs-accent)' }}
                    >
                      <Film className="w-5 h-5" />
                    </div>
                  ) : (
                    <Artwork
                      src={rec.artwork}
                      alt={rec.title}
                      isPlaying={isCurrent && isPlaying}
                      showEqOverlay={isCurrent}
                      className="w-12 h-12 rounded-lg"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-sm font-semibold truncate"
                      style={{ color: isCurrent ? 'var(--vs-accent)' : 'var(--vs-text)' }}
                    >
                      {rec.title}
                    </div>
                    <div className="text-xs truncate mt-0.5 tabular-nums" style={{ color: 'var(--vs-muted)' }}>
                      {rec.artist} · {isVid ? 'Video' : 'Audio'} · {formatBytes(rec.sizeBytes)}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (isVid ? handleOpenVideo(rec) : onPlayAudio(rec))}
                  className="p-2 rounded-lg hover:bg-white/10"
                  style={{ color: 'var(--vs-text-secondary)' }}
                  aria-label="Play offline item"
                >
                  <Play className="w-4 h-4 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(rec.id)}
                  className="p-2 rounded-lg hover:bg-white/10"
                  style={{ color: 'var(--vs-muted)' }}
                  aria-label="Delete offline item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

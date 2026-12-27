import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Play, Search, Upload, X } from 'lucide-react';
import { ASSETS } from '../constants';
import { extractYouTubeId, formatTime, searchMusicVideos } from '../services/musicApi';
import type { ApiSource, VideoItem } from '../types';

interface VideosViewProps {
  apiSources: ApiSource[];
  onSaveLocalVideo: (file: File) => void;
  onNotify: (msg: string) => void;
  onPauseAudio: () => void;
}

export const VideosView: React.FC<VideosViewProps> = ({
  apiSources,
  onSaveLocalVideo,
  onNotify,
  onPauseAudio,
}) => {
  const [query, setQuery] = useState('');
  const [ytInput, setYtInput] = useState('');
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const localUrlRef = useRef<string | null>(null);

  const runSearch = async (q: string) => {
    setLoading(true);
    const results = await searchMusicVideos(q || 'Arijit Singh official music video', apiSources);
    setVideos(results);
    setLoading(false);
  };

  useEffect(() => {
    runSearch('Bollywood latest music video');
    return () => {
      if (localUrlRef.current) URL.revokeObjectURL(localUrlRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleYouTubeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeId(ytInput);
    if (!id) {
      onNotify('Paste a valid YouTube video URL or 11-character video ID.');
      return;
    }
    onPauseAudio();
    setActiveVideo({
      id: `yt-${id}`,
      title: 'YouTube Video Player',
      channel: 'YouTube',
      duration: 0,
      thumbnail: ASSETS.videoBanner,
      source: 'youtube',
      embedUrl: `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`,
      externalUrl: `https://www.youtube.com/watch?v=${id}`,
    });
    setYtInput('');
  };

  const handlePlayLocal = (file: File) => {
    if (localUrlRef.current) URL.revokeObjectURL(localUrlRef.current);
    const blobUrl = URL.createObjectURL(file);
    localUrlRef.current = blobUrl;
    onPauseAudio();
    setActiveVideo({
      id: `local-${Date.now()}`,
      title: file.name.replace(/\.[^/.]+$/, ''),
      channel: 'Local Video',
      duration: 0,
      thumbnail: ASSETS.videoBanner,
      source: 'local',
      localBlobUrl: blobUrl,
    });
    onSaveLocalVideo(file);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Banner */}
      <div className="relative h-44 sm:h-52 rounded-2xl overflow-hidden">
        <img
          src={ASSETS.videoBanner}
          alt="Concert stage"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15 flex flex-col justify-end p-6">
          <p className="text-xs font-medium text-white/75">Music Videos &amp; Live Performances</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-1">
            Watch Video Songs
          </h2>
          <p className="text-xs sm:text-sm text-white/80 mt-1 max-w-xl">
            Search live performances, play any YouTube URL directly, or load videos from your device.
          </p>
        </div>
      </div>

      {/* Active Player */}
      {activeVideo && (
        <div className="rounded-2xl overflow-hidden vs-surface">
          <div className="aspect-video w-full bg-black">
            {activeVideo.source === 'local' && activeVideo.localBlobUrl ? (
              <video
                src={activeVideo.localBlobUrl}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain"
              />
            ) : (
              <iframe
                src={activeVideo.embedUrl}
                title={activeVideo.title}
                className="w-full h-full border-0"
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
              />
            )}
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate" style={{ color: 'var(--vs-text)' }}>
                {activeVideo.title}
              </div>
              <div className="text-xs" style={{ color: 'var(--vs-muted)' }}>
                {activeVideo.channel}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeVideo.externalUrl && (
                <a
                  href={activeVideo.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 vs-surface vs-surface-hover whitespace-nowrap"
                  style={{ color: 'var(--vs-text)' }}
                >
                  Open
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 vs-surface vs-surface-hover whitespace-nowrap"
                style={{ color: 'var(--vs-text-secondary)' }}
              >
                <X className="w-3.5 h-3.5" />
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search & YouTube URL Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--vs-muted)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search music videos or artists..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm vs-surface focus:outline-none"
              style={{ color: 'var(--vs-text)' }}
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
          >
            Search
          </button>
        </form>

        <form onSubmit={handleYouTubeSubmit} className="flex gap-2">
          <input
            type="text"
            value={ytInput}
            onChange={(e) => setYtInput(e.target.value)}
            placeholder="Paste YouTube URL or video ID..."
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl text-sm vs-surface focus:outline-none"
            style={{ color: 'var(--vs-text)' }}
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl text-sm font-semibold vs-surface vs-surface-hover whitespace-nowrap shrink-0"
            style={{ color: 'var(--vs-text)' }}
          >
            Play URL
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handlePlayLocal(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-1.5 vs-surface vs-surface-hover whitespace-nowrap shrink-0"
            style={{ color: 'var(--vs-text)' }}
            title="Play local video file"
          >
            <Upload className="w-4 h-4" />
            <span className="hidden sm:inline">Local</span>
          </button>
        </form>
      </div>

      {/* Quick Category Buttons */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {['Arijit Singh Live', 'Diljit Dosanjh', 'Karan Aujla', 'Haryanvi DJ Video', 'Coke Studio India', '90s Bollywood'].map(
          (term) => (
            <button
              key={term}
              type="button"
              onClick={() => {
                setQuery(term);
                runSearch(term);
              }}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium vs-surface vs-surface-hover whitespace-nowrap shrink-0"
              style={{ color: 'var(--vs-text-secondary)' }}
            >
              {term}
            </button>
          )
        )}
      </div>

      {/* Video Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-xl overflow-hidden vs-surface animate-pulse">
              <div className="aspect-video bg-white/5" />
              <div className="p-3 space-y-2">
                <div className="h-4 w-3/4 rounded bg-white/10" />
                <div className="h-3 w-1/2 rounded bg-white/5" />
              </div>
            </div>
          ))}
        </div>
      ) : videos.length === 0 ? (
        <div className="py-12 text-center rounded-2xl vs-surface">
          <p className="text-sm font-medium" style={{ color: 'var(--vs-text-secondary)' }}>
            No videos found. Try another search or paste a YouTube link above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {videos.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                onPauseAudio();
                setActiveVideo(v);
              }}
              className="group text-left rounded-xl overflow-hidden vs-surface vs-surface-hover transition-transform active:scale-[0.99] focus:outline-none"
            >
              <div className="relative aspect-video bg-black overflow-hidden">
                <img
                  src={v.thumbnail}
                  alt={v.title}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-black/25 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                  <span
                    className="w-11 h-11 rounded-full flex items-center justify-center shadow-lg transition-transform group-hover:scale-110"
                    style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </span>
                </div>
                {v.duration > 0 && (
                  <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-[11px] font-mono-tabular bg-black/75 text-white">
                    {formatTime(v.duration)}
                  </span>
                )}
              </div>
              <div className="p-3">
                <div
                  className="text-sm font-semibold line-clamp-2 leading-snug"
                  style={{ color: 'var(--vs-text)' }}
                >
                  {v.title}
                </div>
                <div className="text-xs mt-1 truncate" style={{ color: 'var(--vs-muted)' }}>
                  {v.channel}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import { Bookmark, Download, ExternalLink, Search, Star, Upload } from 'lucide-react';
import { MOVIES_CATALOG } from '../constants';
import { triggerBlobDownload } from '../services/offlineDb';
import type { MovieCategory, MovieMetaMap, MovieWatchStatus } from '../types';

interface MoviesViewProps {
  movieMeta: MovieMetaMap;
  onUpdateMeta: (movieId: string, patch: Partial<{ status: MovieWatchStatus; rating: number }>) => void;
  onImportMeta: (meta: MovieMetaMap) => void;
  onNotify: (msg: string) => void;
}

const STATUS_CYCLE: MovieWatchStatus[] = ['none', 'plan', 'watching', 'watched'];
const STATUS_LABEL: Record<MovieWatchStatus, string> = {
  none: 'Add Watchlist',
  plan: 'Planned',
  watching: 'Watching',
  watched: 'Watched',
};

export const MoviesView: React.FC<MoviesViewProps> = ({
  movieMeta,
  onUpdateMeta,
  onImportMeta,
  onNotify,
}) => {
  const [category, setCategory] = useState<MovieCategory | 'all'>('bollywood');
  const [watchlistOnly, setWatchlistOnly] = useState(false);
  const [search, setSearch] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MOVIES_CATALOG.filter((m) => {
      if (category !== 'all' && m.category !== category) return false;
      const meta = movieMeta[m.id] || { status: 'none', rating: 0 };
      if (watchlistOnly && meta.status === 'none') return false;
      if (q && !`${m.title} ${m.genre} ${m.director} ${m.year}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [category, watchlistOnly, search, movieMeta]);

  const savedCount = useMemo(
    () => Object.values(movieMeta).filter((m) => m.status !== 'none').length,
    [movieMeta]
  );

  const exportWatchlist = () => {
    const blob = new Blob([JSON.stringify({ movieMeta, exportedAt: new Date().toISOString() }, null, 2)], {
      type: 'application/json',
    });
    triggerBlobDownload(blob, 'vs-music-watchlist.json');
    onNotify('Watchlist exported.');
  };

  const handleImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const next = parsed.movieMeta || parsed;
        if (next && typeof next === 'object') {
          onImportMeta(next);
          onNotify('Watchlist imported.');
        }
      } catch {
        onNotify('Invalid watchlist JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ color: 'var(--vs-text)' }}>
            Movies &amp; Watchlist
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--vs-muted)' }}>
            Bollywood, South Hindi Dubbed, and timeless classics · {savedCount} saved in watchlist
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportWatchlist}
            className="px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 vs-surface vs-surface-hover whitespace-nowrap"
            style={{ color: 'var(--vs-text-secondary)' }}
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImport(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 vs-surface vs-surface-hover whitespace-nowrap"
            style={{ color: 'var(--vs-text-secondary)' }}
          >
            <Upload className="w-3.5 h-3.5" />
            Import
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { id: 'bollywood', label: 'Bollywood' },
              { id: 'south', label: 'South Hindi Dubbed' },
              { id: 'old', label: 'Old Classics' },
              { id: 'all', label: 'All Movies' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              style={{
                backgroundColor: category === tab.id ? 'var(--vs-accent)' : 'var(--vs-surface)',
                color: category === tab.id ? 'var(--vs-accent-ink)' : 'var(--vs-text-secondary)',
              }}
            >
              {tab.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setWatchlistOnly((v) => !v)}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            style={{
              backgroundColor: watchlistOnly ? 'var(--vs-accent-soft)' : 'var(--vs-surface)',
              color: watchlistOnly ? 'var(--vs-accent)' : 'var(--vs-text-secondary)',
              border: watchlistOnly ? '1px solid var(--vs-accent)' : '1px solid transparent',
            }}
          >
            <Bookmark className="w-3.5 h-3.5" fill={watchlistOnly ? 'currentColor' : 'none'} />
            Watchlist Only
          </button>
        </div>

        <div className="relative md:w-64 shrink-0">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--vs-muted)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter movies..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-sm vs-surface focus:outline-none"
            style={{ color: 'var(--vs-text)' }}
          />
        </div>
      </div>

      {/* Movie Grid */}
      {filtered.length === 0 ? (
        <div className="py-14 text-center rounded-2xl vs-surface">
          <p className="text-sm font-medium" style={{ color: 'var(--vs-text-secondary)' }}>
            No movies match the selected filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((movie) => {
            const meta = movieMeta[movie.id] || { status: 'none', rating: 0 };
            const nextStatus =
              STATUS_CYCLE[(STATUS_CYCLE.indexOf(meta.status) + 1) % STATUS_CYCLE.length];
            const nextRating = (meta.rating + 1) % 6;
            const ytQueryUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
              `${movie.title} ${movie.year} official trailer hindi`
            )}`;

            return (
              <article
                key={movie.id}
                className="flex flex-col justify-between p-5 rounded-2xl vs-surface transition-colors"
              >
                <div>
                  <div className="text-xs font-medium mb-1.5" style={{ color: 'var(--vs-muted)' }}>
                    {movie.genre} · {movie.year} · {movie.runtime}
                  </div>
                  <h3 className="text-lg font-bold tracking-tight" style={{ color: 'var(--vs-text)' }}>
                    {movie.title}
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--vs-text-secondary)' }}>
                    Directed by {movie.director} · {movie.language}
                  </p>
                  <p className="text-sm leading-relaxed mt-3" style={{ color: 'var(--vs-muted)' }}>
                    {movie.synopsis}
                  </p>
                </div>

                <div
                  className="flex items-center justify-between gap-2 pt-4 mt-4"
                  style={{ borderTop: '1px solid var(--vs-border)' }}
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateMeta(movie.id, { status: nextStatus })}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                      style={{
                        backgroundColor:
                          meta.status === 'none' ? 'var(--vs-surface-hover)' : 'var(--vs-accent-soft)',
                        color: meta.status === 'none' ? 'var(--vs-text-secondary)' : 'var(--vs-accent)',
                      }}
                    >
                      <Bookmark
                        className="w-3.5 h-3.5"
                        fill={meta.status !== 'none' ? 'currentColor' : 'none'}
                      />
                      {STATUS_LABEL[meta.status]}
                    </button>

                    <button
                      type="button"
                      onClick={() => onUpdateMeta(movie.id, { rating: nextRating })}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular flex items-center gap-1 vs-surface vs-surface-hover whitespace-nowrap"
                      style={{ color: meta.rating > 0 ? '#fbbf24' : 'var(--vs-muted)' }}
                      title="Click to rate"
                    >
                      <Star className="w-3.5 h-3.5" fill={meta.rating > 0 ? 'currentColor' : 'none'} />
                      {meta.rating > 0 ? `${meta.rating}/5` : 'Rate'}
                    </button>
                  </div>

                  <a
                    href={ytQueryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 vs-surface vs-surface-hover whitespace-nowrap"
                    style={{ color: 'var(--vs-text-secondary)' }}
                  >
                    Trailer
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

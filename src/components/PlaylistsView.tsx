import React, { useRef, useState } from 'react';
import { Download, Heart, Play, Plus, Trash2, Upload } from 'lucide-react';
import { formatTime } from '../services/musicApi';
import { triggerBlobDownload } from '../services/offlineDb';
import type { PlaylistMap, Track } from '../types';
import { Artwork } from './Artwork';

interface PlaylistsViewProps {
  likedTracks: Track[];
  playlists: PlaylistMap;
  currentTrackId?: string;
  isPlaying: boolean;
  onPlayQueue: (tracks: Track[], index: number) => void;
  onCreatePlaylist: (name: string) => void;
  onDeletePlaylist: (name: string) => void;
  onRemoveTrackFromPlaylist: (playlistName: string, trackId: string) => void;
  onImportPlaylists: (imported: PlaylistMap) => void;
  onToggleLike: (track: Track) => void;
  onNotify: (msg: string) => void;
}

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({
  likedTracks,
  playlists,
  currentTrackId,
  isPlaying,
  onPlayQueue,
  onCreatePlaylist,
  onDeletePlaylist,
  onRemoveTrackFromPlaylist,
  onImportPlaylists,
  onToggleLike,
  onNotify,
}) => {
  const [selected, setSelected] = useState<string>('__liked__');
  const [newName, setNewName] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);

  const playlistNames = Object.keys(playlists);
  const activeTracks =
    selected === '__liked__' ? likedTracks : playlists[selected] || [];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned) return;
    onCreatePlaylist(cleaned);
    setSelected(cleaned);
    setNewName('');
  };

  const exportPlaylists = () => {
    const blob = new Blob(
      [JSON.stringify({ playlists, likedTracks, exportedAt: new Date().toISOString() }, null, 2)],
      { type: 'application/json' }
    );
    triggerBlobDownload(blob, 'vs-music-playlists.json');
    onNotify('Playlists exported.');
  };

  const importFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const next = parsed.playlists || parsed;
        if (next && typeof next === 'object') {
          onImportPlaylists(next);
          onNotify('Playlists imported.');
        }
      } catch {
        onNotify('Invalid playlist JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ color: 'var(--vs-text)' }}>
            Playlists &amp; Liked Songs
          </h2>
          <p className="text-sm mt-1 tabular-nums" style={{ color: 'var(--vs-muted)' }}>
            {likedTracks.length} liked songs · {playlistNames.length} custom playlists
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportPlaylists}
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
              if (f) importFile(f);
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

      {/* Create Playlist Form */}
      <form onSubmit={handleCreate} className="flex gap-2 max-w-md">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New playlist name..."
          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl text-sm vs-surface focus:outline-none"
          style={{ color: 'var(--vs-text)' }}
        />
        <button
          type="submit"
          className="px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
        >
          <Plus className="w-4 h-4" />
          Create
        </button>
      </form>

      {/* Selector Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setSelected('__liked__')}
          className="px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          style={{
            backgroundColor: selected === '__liked__' ? 'var(--vs-accent)' : 'var(--vs-surface)',
            color: selected === '__liked__' ? 'var(--vs-accent-ink)' : 'var(--vs-text-secondary)',
          }}
        >
          <Heart className="w-3.5 h-3.5" fill={selected === '__liked__' ? 'currentColor' : 'none'} />
          Liked Songs ({likedTracks.length})
        </button>
        {playlistNames.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setSelected(name)}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
            style={{
              backgroundColor: selected === name ? 'var(--vs-accent)' : 'var(--vs-surface)',
              color: selected === name ? 'var(--vs-accent-ink)' : 'var(--vs-text-secondary)',
            }}
          >
            {name} ({playlists[name]?.length || 0})
          </button>
        ))}
      </div>

      {/* Selected Playlist Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-bold" style={{ color: 'var(--vs-text)' }}>
            {selected === '__liked__' ? 'Liked Songs' : selected}
          </h3>
          {activeTracks.length > 0 && (
            <button
              type="button"
              onClick={() => onPlayQueue(activeTracks, 0)}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Play All
            </button>
          )}
        </div>
        {selected !== '__liked__' && (
          <button
            type="button"
            onClick={() => {
              onDeletePlaylist(selected);
              setSelected('__liked__');
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 vs-surface vs-surface-hover"
            style={{ color: 'var(--vs-muted)' }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Playlist
          </button>
        )}
      </div>

      {/* Tracks List */}
      {activeTracks.length === 0 ? (
        <div className="py-14 text-center rounded-2xl vs-surface">
          <p className="text-sm font-medium" style={{ color: 'var(--vs-text-secondary)' }}>
            {selected === '__liked__'
              ? 'No liked songs yet. Tap the heart icon on any track to save it here.'
              : 'This playlist is empty. Add songs from the Music feed.'}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden vs-surface">
          {activeTracks.map((track, idx) => {
            const isCurrent = currentTrackId === track.id;
            return (
              <div
                key={`${track.id}-${idx}`}
                className="flex items-center gap-3 px-4 py-3 transition-colors"
                style={{
                  backgroundColor: isCurrent ? 'var(--vs-accent-soft)' : 'transparent',
                  borderBottom: idx < activeTracks.length - 1 ? '1px solid var(--vs-border)' : 'none',
                }}
              >
                <button
                  type="button"
                  onClick={() => onPlayQueue(activeTracks, idx)}
                  className="flex items-center gap-3 flex-1 min-w-0 text-left focus:outline-none"
                >
                  <Artwork
                    src={track.artwork}
                    alt={track.title}
                    isPlaying={isCurrent && isPlaying}
                    showEqOverlay={isCurrent}
                    className="w-11 h-11 rounded-lg"
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-sm font-semibold truncate"
                      style={{ color: isCurrent ? 'var(--vs-accent)' : 'var(--vs-text)' }}
                    >
                      {track.title}
                    </div>
                    <div className="text-xs truncate mt-0.5 tabular-nums" style={{ color: 'var(--vs-muted)' }}>
                      {track.artist}
                      {track.duration > 0 ? ` · ${formatTime(track.duration)}` : ''}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    selected === '__liked__'
                      ? onToggleLike(track)
                      : onRemoveTrackFromPlaylist(selected, track.id)
                  }
                  className="p-2 rounded-lg hover:bg-white/10"
                  style={{ color: 'var(--vs-muted)' }}
                  aria-label="Remove track"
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

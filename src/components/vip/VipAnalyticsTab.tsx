import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Lock, Plus, Trash2, Play, ChevronDown, ChevronUp, X } from 'lucide-react';
import { useVip } from '../../context/VipContext';
import { VipLockGate } from './VipLockGate';
import type { PaidVipTier } from '../../types/vip';
import type { ListeningStats, Track } from '../../types';

interface VipAnalyticsTabProps {
  stats: ListeningStats;
  currentTrack: Track | null;
  onPlayQuery: (query: string) => void;
  onUpgradeClick: (tier: PaidVipTier) => void;
}

export function VipAnalyticsTab({
  stats,
  currentTrack,
  onPlayQuery,
  onUpgradeClick,
}: VipAnalyticsTabProps) {
  const {
    hasTier,
    profile,
    vipPlaylists,
    createVipPlaylist,
    deleteVipPlaylist,
    addTrackToVipPlaylist,
    removeTrackFromVipPlaylist,
  } = useVip();
  const canReports = hasTier('gold');
  const canPrivate = hasTier('gold');

  const [newPlName, setNewPlName] = useState('');
  const [newPlPrivate, setNewPlPrivate] = useState(true);
  const [creating, setCreating] = useState(false);
  const [openPlId, setOpenPlId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const totalMins = Math.round((stats.totalMinutes || 0) + (profile?.totalListeningMinutes || 0));
  const totalPlays = (stats.totalPlays || 0) + (profile?.totalTracksPlayed || 0);

  const topArtists = useMemo(() => {
    const entries = Object.entries(stats.artistPlays)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, plays]) => ({
        name: name.length > 14 ? `${name.slice(0, 12)}…` : name,
        plays,
      }));
    return entries;
  }, [stats.artistPlays]);

  const topSongs = useMemo(() => {
    return Object.values(stats.trackPlays)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [stats.trackPlays]);

  const handleCreatePlaylist = async () => {
    if (!newPlName.trim()) return;
    setCreating(true);
    const created = await createVipPlaylist({
      name: newPlName.trim(),
      isPrivate: newPlPrivate,
      moodTag: 'Personal',
      tracks: currentTrack
        ? [
            {
              id: currentTrack.id,
              title: currentTrack.title,
              artist: currentTrack.artist,
              artwork: currentTrack.artwork,
              streamUrl: currentTrack.streamUrl,
              duration: currentTrack.duration,
            },
          ]
        : [],
    });
    setNewPlName('');
    setCreating(false);
    if (created) {
      setOpenPlId(created.id);
      setNotice(`Created "${created.name}".`);
      window.setTimeout(() => setNotice(''), 2200);
    }
  };

  const handleAddCurrent = async (playlistId: string) => {
    if (!currentTrack) return;
    const ok = await addTrackToVipPlaylist(playlistId, {
      id: currentTrack.id,
      title: currentTrack.title,
      artist: currentTrack.artist,
      artwork: currentTrack.artwork,
      streamUrl: currentTrack.streamUrl,
      duration: currentTrack.duration,
    });
    if (ok) {
      setNotice(`Added "${currentTrack.title}" to playlist.`);
      window.setTimeout(() => setNotice(''), 2200);
    }
  };

  return (
    <div className="space-y-6">
      {/* Real KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Listening time', value: `${totalMins}m` },
          { label: 'Songs played', value: String(totalPlays) },
          { label: 'Artists heard', value: String(Object.keys(stats.artistPlays).length) },
          { label: 'VIP playlists', value: String(vipPlaylists.length) },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-white/[0.08] bg-[#121016] p-5">
            <p className="text-xs text-[#8f8980]">{k.label}</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#f5f3ee] tabular-nums">
              {k.value}
            </p>
          </div>
        ))}
      </section>

      {/* Real Listening Telemetry */}
      {!canReports ? (
        <VipLockGate
          requiredTier="gold"
          featureName="Listening Stats & Top Tracks"
          description="See your most played songs, favorite artist chart, and real listening progress."
          onUpgradeClick={onUpgradeClick}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-4">
            <div className="flex items-baseline justify-between">
              <h3 className="text-base font-bold text-[#f5f3ee]">Top Played Songs</h3>
              <span className="text-xs text-[#8f8980]">{topSongs.length} tracked</span>
            </div>
            {topSongs.length === 0 ? (
              <p className="text-xs text-[#8f8980] py-10 text-center">
                Play a few songs and your real top tracks will appear here.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06] max-h-64 overflow-y-auto vs-scroll">
                {topSongs.map((s, idx) => (
                  <div key={`${s.title}-${idx}`} className="py-2.5 flex items-center gap-3">
                    <span className="w-5 text-xs font-mono text-[#7f7970] tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#f5f3ee] truncate">{s.title}</p>
                      <p className="text-xs text-[#8f8980] truncate">{s.artist}</p>
                    </div>
                    <span className="text-xs text-[#e5c158] tabular-nums shrink-0">
                      {s.count}×
                    </span>
                    <button
                      type="button"
                      onClick={() => onPlayQuery(`${s.title} ${s.artist}`)}
                      className="h-9 w-9 shrink-0 rounded-xl bg-white/[0.06] hover:bg-[#e5c158] hover:text-[#0b0a09] flex items-center justify-center text-[#f5f3ee] cursor-pointer transition-colors"
                      aria-label={`Play ${s.title}`}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-4">
            <div className="flex items-baseline justify-between">
              <h3 className="text-base font-bold text-[#f5f3ee]">Top Artists</h3>
              <span className="text-xs text-[#8f8980]">Play count</span>
            </div>
            {topArtists.length === 0 ? (
              <p className="text-xs text-[#8f8980] py-10 text-center">
                Artist stats update live as you listen to music.
              </p>
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topArtists} layout="vertical" margin={{ left: 4, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                    <XAxis type="number" tick={{ fill: '#8f8980', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={96}
                      tick={{ fill: '#d4cfc7', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: '#17141d',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: 12,
                        fontSize: 12,
                        color: '#f5f3ee',
                      }}
                    />
                    <Bar dataKey="plays" fill="#e5c158" radius={[0, 8, 8, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Editable Private Playlists */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#f5f3ee]">VIP Playlists</h3>
            <p className="text-xs text-[#8f8980]">
              Create, expand, add the currently playing song, or play any track.
            </p>
          </div>
          {notice && <span className="text-xs text-emerald-300">{notice}</span>}
        </div>

        {canPrivate ? (
          <>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={newPlName}
                onChange={(e) => setNewPlName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreatePlaylist()}
                placeholder="New playlist name…"
                className="flex-1 min-h-[46px] rounded-xl border border-white/[0.12] bg-black/40 px-4 text-sm text-white outline-none focus:border-[#e5c158]"
              />
              <button
                type="button"
                role="switch"
                aria-checked={newPlPrivate}
                onClick={() => setNewPlPrivate((v) => !v)}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-black/30 px-4 text-xs font-medium text-[#d4cfc7] cursor-pointer whitespace-nowrap"
              >
                <Lock className={`h-3.5 w-3.5 ${newPlPrivate ? 'text-[#e5c158]' : 'text-[#6f6a63]'}`} />
                {newPlPrivate ? 'Private' : 'Standard'}
              </button>
              <button
                type="button"
                disabled={creating || !newPlName.trim()}
                onClick={handleCreatePlaylist}
                className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#e5c158] px-5 text-sm font-semibold text-[#0b0a09] cursor-pointer disabled:opacity-45 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" /> Create
              </button>
            </div>

            {vipPlaylists.length === 0 ? (
              <p className="text-xs text-[#8f8980] py-6 text-center">
                No VIP playlists yet. Create one above or save one from Smart AI → Playlist Builder.
              </p>
            ) : (
              <div className="space-y-3">
                {vipPlaylists.map((pl) => {
                  const isOpen = openPlId === pl.id;
                  return (
                    <div
                      key={pl.id}
                      className="rounded-2xl border border-white/[0.08] bg-black/30 overflow-hidden"
                    >
                      <div className="p-4 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setOpenPlId(isOpen ? null : pl.id)}
                          className="min-w-0 flex-1 text-left flex items-center gap-3 cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[#f5f3ee] truncate flex items-center gap-2">
                              {pl.isPrivate && <Lock className="h-3 w-3 text-[#e5c158] shrink-0" />}
                              <span className="truncate">{pl.name}</span>
                            </p>
                            <p className="text-xs text-[#8f8980] mt-0.5 tabular-nums">
                              {pl.tracks.length} track{pl.tracks.length === 1 ? '' : 's'} · {pl.moodTag || 'VIP'}
                            </p>
                          </div>
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4 text-[#8f8980] shrink-0" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-[#8f8980] shrink-0" />
                          )}
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          {currentTrack && (
                            <button
                              type="button"
                              onClick={() => handleAddCurrent(pl.id)}
                              className="min-h-[38px] rounded-xl border border-white/[0.12] px-3 text-xs font-medium text-[#f5f3ee] hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
                            >
                              + Current
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteVipPlaylist(pl.id)}
                            className="h-9 w-9 rounded-xl border border-white/[0.08] flex items-center justify-center text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                            aria-label="Delete playlist"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="border-t border-white/[0.06] px-4 py-2 divide-y divide-white/[0.05]">
                          {pl.tracks.length === 0 ? (
                            <p className="py-3 text-xs text-[#8f8980]">
                              Empty playlist. Play a song and tap &ldquo;+ Current&rdquo; to add it.
                            </p>
                          ) : (
                            pl.tracks.map((tr) => (
                              <div key={tr.id} className="py-2.5 flex items-center gap-3">
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-medium text-[#f5f3ee] truncate">{tr.title}</p>
                                  <p className="text-[11px] text-[#8f8980] truncate">{tr.artist}</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onPlayQuery(`${tr.title} ${tr.artist}`)}
                                  className="h-8 w-8 rounded-lg bg-[#e5c158] flex items-center justify-center text-[#0b0a09] cursor-pointer"
                                  aria-label={`Play ${tr.title}`}
                                >
                                  <Play className="h-3.5 w-3.5 fill-current" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeTrackFromVipPlaylist(pl.id, tr.id)}
                                  className="h-8 w-8 rounded-lg text-[#8f8980] hover:text-rose-300 flex items-center justify-center cursor-pointer"
                                  aria-label={`Remove ${tr.title}`}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <VipLockGate
            compact
            requiredTier="gold"
            featureName="Unlimited Private Playlists"
            description="Create, edit and sync private playlists."
            onUpgradeClick={onUpgradeClick}
          />
        )}
      </section>
    </div>
  );
}

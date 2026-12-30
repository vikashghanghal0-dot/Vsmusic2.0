import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Clapperboard,
  CloudRain,
  Crown,
  Disc3,
  Download,
  Dumbbell,
  Flame,
  FolderPlus,
  HardDrive,
  Headphones,
  Heart,
  Library,
  ListMusic,
  Mic,
  Moon,
  Music,
  Palette,
  Pin,
  Play,
  Radio,
  RefreshCw,
  Search,
  Server,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Square,
  Video,
  Volume2,
  Wind,
  X,
} from 'lucide-react';
import { Artwork } from './components/Artwork';
import { BottomPlayer } from './components/BottomPlayer';
import { FullPlayerModal } from './components/FullPlayerModal';
import {
  AddToPlaylistModal,
  ApiManagerModal,
  CarModeModal,
  CreatorModal,
  EqualizerModal,
  SharePosterModal,
  StatsModal,
  ThemeModal,
} from './components/Modals';
import { MoviesView } from './components/MoviesView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OfflineView } from './components/OfflineView';
import { PlaylistsView } from './components/PlaylistsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QueueLyricsDrawer } from './components/QueueLyricsDrawer';
import { VideosView } from './components/VideosView';
import {
  ASSETS,
  BROWSE_HUBS,
  CREATOR_INFO,
  DEFAULT_API_SOURCES,
  LANGUAGE_SHELVES,
  QUICK_CHIPS,
  SUGGEST_SEEDS,
  THEMES,
} from './constants';
import { EXCLUSIVE_VIP_THEMES, VIP_APP_ICONS, VIP_PLAYER_BACKGROUNDS } from './constants/vip';
import { VipDashboard } from './components/vip/VipDashboard';
import { readFeaturedPromos, type FeaturedArtistPromo } from './components/vip/VipEarnHubTab';
import { useVip } from './context/VipContext';
import { audioEngine } from './services/audioEngine';
import {
  deduplicateTracks,
  fetchLyrics,
  formatTime,
  loadMixedFeed,
  searchTracks,
} from './services/musicApi';
import {
  deleteOfflineRecord,
  downloadTrackToOffline,
  formatBytes,
  getAllOfflineTracks,
  saveLocalFileToOffline,
} from './services/offlineDb';
import {
  registerMediaActionHandlers,
  updateMediaMetadata,
  updateMediaPlaybackState,
  updateMediaPositionState,
} from './services/nativeMediaSession';
import {
  hideBannerAd,
  initAdMob,
  isNativeAdMobAvailable,
  maybeShowInterstitialOnSkip,
  removeBannerAd,
  showBannerAd,
} from './services/admobService';
import type {
  AmbientMode,
  ApiSource,
  AudioQuality,
  LanguageId,
  ListeningStats,
  LyricLine,
  MovieMetaMap,
  MovieWatchStatus,
  OfflineRecord,
  PlaylistMap,
  RepeatMode,
  SpatialMode,
  TabId,
  ThemeConfig,
  Track,
} from './types';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const DEFAULT_STATS: ListeningStats = {
  totalPlays: 0,
  totalMinutes: 0,
  artistPlays: {},
  trackPlays: {},
};

export default function App() {
  // Navigation & Theme
  const [activeTab, setActiveTab] = useState<TabId>('music');
  const [themeId, setThemeId] = useState<string>(() =>
    readStorage('vs_theme_id_v2', THEMES[0].id)
  );
  const { verifiedTier, hasTier } = useVip();
  const [vipOpen, setVipOpen] = useState(false);
  const [featuredPromos, setFeaturedPromos] = useState<FeaturedArtistPromo[]>(() => readFeaturedPromos());
  useEffect(() => {
    const syncPromos = () => setFeaturedPromos(readFeaturedPromos());
    window.addEventListener('vs-promo-updated', syncPromos);
    return () => window.removeEventListener('vs-promo-updated', syncPromos);
  }, []);
  const [karaokeMode, setKaraokeMode] = useState<boolean>(() => readStorage('vs_vip_karaoke', false));
  const [crossfadeSec, setCrossfadeSec] = useState<number>(() => readStorage('vs_vip_crossfade', 0));
  const [gapless, setGapless] = useState<boolean>(() => readStorage('vs_vip_gapless', true));
  const [playerBgPreset, setPlayerBgPreset] = useState<string>(() => readStorage('vs_vip_player_bg', 'default'));
  const [customAppIcon, setCustomAppIcon] = useState<string>(() => readStorage('vs_vip_app_icon', 'classic'));
  const [customAlbumArt, setCustomAlbumArt] = useState<string>(() => readStorage('vs_vip_custom_art', ''));

  useEffect(() => {
    try { localStorage.setItem('vs_vip_karaoke', JSON.stringify(karaokeMode)); } catch { /* ignore */ }
  }, [karaokeMode]);
  useEffect(() => {
    try { localStorage.setItem('vs_vip_crossfade', JSON.stringify(crossfadeSec)); } catch { /* ignore */ }
  }, [crossfadeSec]);
  useEffect(() => {
    try { localStorage.setItem('vs_vip_gapless', JSON.stringify(gapless)); } catch { /* ignore */ }
  }, [gapless]);
  useEffect(() => {
    try { localStorage.setItem('vs_vip_player_bg', JSON.stringify(playerBgPreset)); } catch { /* ignore */ }
  }, [playerBgPreset]);
  useEffect(() => {
    try { localStorage.setItem('vs_vip_app_icon', JSON.stringify(customAppIcon)); } catch { /* ignore */ }
  }, [customAppIcon]);
  useEffect(() => {
    try { localStorage.setItem('vs_vip_custom_art', JSON.stringify(customAlbumArt)); } catch { /* ignore */ }
  }, [customAlbumArt]);

  const activeVipBadge = useMemo(() => {
    const match = VIP_APP_ICONS.find((i) => i.id === customAppIcon);
    if (!match || match.id === 'classic') return null;
    return hasTier(match.requiredTier) ? match : null;
  }, [customAppIcon, hasTier]);

  const theme: ThemeConfig = useMemo(() => {
    const vipMatch = EXCLUSIVE_VIP_THEMES.find((t) => t.id === themeId);
    if (vipMatch && hasTier(vipMatch.requiredTier)) return vipMatch;
    return THEMES.find((t) => t.id === themeId) || THEMES[0];
  }, [themeId, hasTier]);

  // Apply CSS custom properties whenever theme changes
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--vs-bg', theme.bg);
    root.style.setProperty('--vs-bg-elevated', theme.bgElevated);
    root.style.setProperty('--vs-surface', theme.surface);
    root.style.setProperty('--vs-surface-hover', theme.surfaceHover);
    root.style.setProperty('--vs-surface-solid', theme.surfaceSolid);
    root.style.setProperty('--vs-border', theme.border);
    root.style.setProperty('--vs-border-strong', theme.borderStrong);
    root.style.setProperty('--vs-text', theme.text);
    root.style.setProperty('--vs-text-secondary', theme.textSecondary);
    root.style.setProperty('--vs-muted', theme.muted);
    root.style.setProperty('--vs-accent', theme.accent);
    root.style.setProperty('--vs-accent-ink', theme.accentInk);
    root.style.setProperty('--vs-accent-2', theme.accent2);
    root.style.setProperty('--vs-accent-soft', theme.accentSoft);
    root.style.setProperty('--vs-glow-1', theme.glow1);
    root.style.setProperty('--vs-glow-2', theme.glow2);
    root.style.setProperty('--vs-glow-3', theme.glow3);
    root.style.setProperty('--vs-chrome', theme.chrome);
    root.classList.toggle('dark', !theme.isLight);
    try {
      localStorage.setItem('vs_theme_id_v2', JSON.stringify(theme.id));
    } catch {
      // ignore
    }
  }, [theme]);

  // Persisted Collections & Settings
  const [apiSources, setApiSources] = useState<ApiSource[]>(() =>
    readStorage('vs_api_sources', DEFAULT_API_SOURCES)
  );
  const [quality, setQuality] = useState<AudioQuality>(() =>
    readStorage('vs_audio_quality', '320')
  );
  const [likedTracks, setLikedTracks] = useState<Track[]>(() =>
    readStorage('vs_liked_tracks', [])
  );
  const [playlists, setPlaylists] = useState<PlaylistMap>(() =>
    readStorage('vs_playlists', {})
  );
  const [recentTracks, setRecentTracks] = useState<Track[]>(() =>
    readStorage('vs_recent_tracks', [])
  );
  const [pinnedTrack, setPinnedTrack] = useState<Track | null>(() =>
    readStorage('vs_pinned_track', null)
  );
  const [searchHistory, setSearchHistory] = useState<string[]>(() =>
    readStorage('vs_search_history', [])
  );
  const [movieMeta, setMovieMeta] = useState<MovieMetaMap>(() =>
    readStorage('vs_movie_meta', {})
  );
  const [songNotes, setSongNotes] = useState<Record<string, string>>(() =>
    readStorage('vs_song_notes', {})
  );
  const [stats, setStats] = useState<ListeningStats>(() =>
    readStorage('vs_stats', DEFAULT_STATS)
  );
  const [eqGains, setEqGains] = useState<[number, number, number, number, number]>(() =>
    readStorage('vs_eq_gains', [0, 0, 0, 0, 0])
  );

  // Sync persisted state
  useEffect(() => {
    try { localStorage.setItem('vs_api_sources', JSON.stringify(apiSources)); } catch { /* ignore */ }
  }, [apiSources]);
  useEffect(() => {
    try { localStorage.setItem('vs_audio_quality', JSON.stringify(quality)); } catch { /* ignore */ }
  }, [quality]);
  useEffect(() => {
    try { localStorage.setItem('vs_liked_tracks', JSON.stringify(likedTracks)); } catch { /* ignore */ }
  }, [likedTracks]);
  useEffect(() => {
    try { localStorage.setItem('vs_playlists', JSON.stringify(playlists)); } catch { /* ignore */ }
  }, [playlists]);
  useEffect(() => {
    try { localStorage.setItem('vs_recent_tracks', JSON.stringify(recentTracks)); } catch { /* ignore */ }
  }, [recentTracks]);
  useEffect(() => {
    try { localStorage.setItem('vs_pinned_track', JSON.stringify(pinnedTrack)); } catch { /* ignore */ }
  }, [pinnedTrack]);
  useEffect(() => {
    try { localStorage.setItem('vs_search_history', JSON.stringify(searchHistory)); } catch { /* ignore */ }
  }, [searchHistory]);
  useEffect(() => {
    try { localStorage.setItem('vs_movie_meta', JSON.stringify(movieMeta)); } catch { /* ignore */ }
  }, [movieMeta]);
  useEffect(() => {
    try { localStorage.setItem('vs_song_notes', JSON.stringify(songNotes)); } catch { /* ignore */ }
  }, [songNotes]);
  useEffect(() => {
    try { localStorage.setItem('vs_stats', JSON.stringify(stats)); } catch { /* ignore */ }
  }, [stats]);
  useEffect(() => {
    audioEngine.setEQGains(eqGains);
    try { localStorage.setItem('vs_eq_gains', JSON.stringify(eqGains)); } catch { /* ignore */ }
  }, [eqGains]);

  // Catalog & Search State
  const [tracks, setTracks] = useState<Track[]>([]);
  const [feedTitle, setFeedTitle] = useState('Trending Now');
  const [feedLoading, setFeedLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeQuery, setActiveQuery] = useState('Latest Bollywood Hits 2025');
  const [feedPage, setFeedPage] = useState(1);
  const [hasMoreTracks, setHasMoreTracks] = useState(true);
  const [activeLang, setActiveLang] = useState<LanguageId>('all');
  const [searchInput, setSearchInput] = useState('');
  const [showSuggest, setShowSuggest] = useState(false);

  // Offline IndexedDB Records
  const [offlineRecords, setOfflineRecords] = useState<OfflineRecord[]>([]);
  useEffect(() => {
    getAllOfflineTracks().then(setOfflineRecords);
  }, []);

  // Playback State
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const desiredPlayingRef = useRef(false);
  const isSeekingRef = useRef(false);
  const seekRetryCountRef = useRef(0);
  const stallRecoveryCountRef = useRef(0);
  const corsFallbackTriedRef = useRef(false);
  const lastProgressTimeRef = useRef(0);
  const lastProgressWallRef = useRef(0);
  const crossfadeTriggeredForTrackRef = useRef<string | null>(null);
  const pendingSeekTargetRef = useRef<number | null>(null);
  const lastUserSeekWallRef = useRef(0);
  const seekWatchdogTimersRef = useRef<number[]>([]);
  const seekStuckTimerRef = useRef<number | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const currentTrack = currentIndex >= 0 ? queue[currentIndex] || null : null;

  const [isPlaying, setIsPlaying] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [slowedMode, setSlowedMode] = useState(false);
  const [spatialMode, setSpatialMode] = useState<SpatialMode>('off');
  const [ambientMode, setAmbientMode] = useState<AmbientMode>('off');
  const [abLoop, setAbLoop] = useState<{ a: number | null; b: number | null }>({ a: null, b: null });
  const [sleepEndAt, setSleepEndAt] = useState<number | null>(null);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);

  // Lyrics State
  const [lyrics, setLyrics] = useState<{ synced: LyricLine[]; plain: string; source: string }>({
    synced: [],
    plain: '',
    source: '',
  });
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsOffset, setLyricsOffset] = useState(0);

  // UI Overlays & Modals
  const [fullPlayerOpen, setFullPlayerOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [rightPanelTab, setRightPanelTab] = useState<'queue' | 'lyrics'>('queue');
  const [eqModalOpen, setEqModalOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [creatorModalOpen, setCreatorModalOpen] = useState(false);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [posterModalOpen, setPosterModalOpen] = useState(false);
  const [carModeOpen, setCarModeOpen] = useState(false);
  const [playlistTarget, setPlaylistTarget] = useState<Track | null>(null);

  // Toast Notification
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Load initial mixed feed
  const refreshMixedFeed = useCallback(async () => {
    setFeedLoading(true);
    setActiveLang('all');
    setFeedTitle('Trending Now');
    setActiveQuery('Latest Bollywood Hits 2025');
    setFeedPage(1);
    setHasMoreTracks(true);
    const results = await loadMixedFeed(apiSources, quality);
    setTracks(results);
    setFeedLoading(false);
  }, [apiSources, quality]);

  useEffect(() => {
    refreshMixedFeed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Search tracks
  const runSearch = useCallback(
    async (rawQuery: string, label?: string) => {
      const q = rawQuery.trim();
      if (!q) {
        refreshMixedFeed();
        return;
      }
      setActiveTab('music');
      setShowSuggest(false);
      setFeedLoading(true);
      setActiveQuery(q);
      setFeedPage(1);
      setHasMoreTracks(true);
      setFeedTitle(label || `Results for “${q}”`);
      setSearchHistory((prev) => [q, ...prev.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8));
      const results = await searchTracks(q, apiSources, quality, 1);
      setTracks(results);
      setHasMoreTracks(results.length >= 12);
      setFeedLoading(false);
    },
    [apiSources, quality, refreshMixedFeed]
  );

  // Load next page (+40 more songs from JioSaavn)
  const handleLoadMore = useCallback(async () => {
    if (loadingMore || !activeQuery) return;
    const nextPage = feedPage + 1;
    setLoadingMore(true);
    const more = await searchTracks(activeQuery, apiSources, quality, nextPage);
    if (more.length === 0) {
      setHasMoreTracks(false);
      notify('No more tracks found for this search.');
    } else {
      setTracks((prev) => {
        const merged = deduplicateTracks([...prev, ...more]);
        if (merged.length === prev.length) {
          setHasMoreTracks(false);
        }
        return merged;
      });
      setFeedPage(nextPage);
    }
    setLoadingMore(false);
  }, [activeQuery, apiSources, feedPage, loadingMore, notify, quality]);

  const selectLanguageShelf = (langId: LanguageId) => {
    setActiveLang(langId);
    setActiveTab('music');
    if (langId === 'all') {
      refreshMixedFeed();
      return;
    }
    const shelf = LANGUAGE_SHELVES.find((s) => s.id === langId);
    if (shelf) {
      setSearchInput('');
      setFeedLoading(true);
      setActiveQuery(shelf.query);
      setFeedPage(1);
      setHasMoreTracks(true);
      setFeedTitle(`${shelf.label} Hits`);
      searchTracks(shelf.query, apiSources, quality, 1).then((res) => {
        setTracks(res);
        setHasMoreTracks(res.length >= 12);
        setFeedLoading(false);
      });
    }
  };

  // Start playing a specific track (creating/updating playback source)
  const playTrackNow = useCallback(
    async (track: Track, offlineBlob?: Blob) => {
      const audio = audioRef.current;
      if (!audio) return;

      setIsAudioLoading(true);
      setCurrentTime(0);
      setDuration(track.duration || 0);
      setAbLoop({ a: null, b: null });

      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
        activeBlobUrlRef.current = null;
      }

      let src = track.streamUrls?.[quality] || track.streamUrl;
      if (offlineBlob) {
        src = URL.createObjectURL(offlineBlob);
        activeBlobUrlRef.current = src;
        audio.removeAttribute('crossorigin');
      } else {
        // JioSaavn, iTunes & Audius all send Access-Control-Allow-Origin: *
        // Enabling anonymous CORS unlocks live 8D/4D spatial audio, 5-band EQ & live visualizer
        audio.crossOrigin = 'anonymous';
      }

      audio.src = src;
      audio.volume = isMuted ? 0 : volume;
      audio.playbackRate = slowedMode ? 0.85 : playbackRate;

      // Ensure Web Audio studio graph is attached and resumed inside user gesture
      audioEngine.attachElement(audio);
      audioEngine.setEQGains(eqGains);
      audioEngine.setSlowedReverb(slowedMode);
      audioEngine.setSpatialMode(spatialMode);

      seekWatchdogTimersRef.current.forEach((id) => window.clearTimeout(id));
      seekWatchdogTimersRef.current = [];
      if (seekStuckTimerRef.current !== null) {
        window.clearTimeout(seekStuckTimerRef.current);
        seekStuckTimerRef.current = null;
      }
      isSeekingRef.current = false;
      seekRetryCountRef.current = 0;
      stallRecoveryCountRef.current = 0;
      corsFallbackTriedRef.current = false;
      lastProgressTimeRef.current = 0;
      lastProgressWallRef.current = Date.now();
      crossfadeTriggeredForTrackRef.current = null;
      pendingSeekTargetRef.current = null;
      desiredPlayingRef.current = true;

      try {
        await audio.play();
        setIsPlaying(true);
      } catch (playErr) {
        const errName = playErr instanceof Error ? playErr.name : '';
        if (errName === 'AbortError') {
          // Superseded by a quick track change — keep desiredPlayingRef true
        } else if (errName === 'NotAllowedError') {
          setIsPlaying(false);
          desiredPlayingRef.current = false;
          notify('Tap play to start audio.');
        } else if (!offlineBlob && !corsFallbackTriedRef.current) {
          // Retry immediately without CORS in case the CDN dropped CORS headers
          corsFallbackTriedRef.current = true;
          audio.removeAttribute('crossorigin');
          audioEngine.markCorsRestricted(true);
          audio.src = src;
          audio.load();
          audio.play().then(() => setIsPlaying(true)).catch(() => {
            setIsPlaying(false);
            desiredPlayingRef.current = false;
            notify('Tap play to start audio.');
          });
        } else {
          setIsPlaying(false);
          desiredPlayingRef.current = false;
          notify('Tap play to start audio.');
        }
      } finally {
        setIsAudioLoading(false);
      }

      // Record recents & stats
      setRecentTracks((prev) => [track, ...prev.filter((t) => t.id !== track.id)].slice(0, 14));
      setStats((prev) => {
        const primaryArtist = track.artist.split(',')[0].trim() || 'Unknown';
        const existingTrack = prev.trackPlays[track.id] || {
          title: track.title,
          artist: primaryArtist,
          count: 0,
        };
        return {
          totalPlays: prev.totalPlays + 1,
          totalMinutes: prev.totalMinutes + (track.duration > 0 ? track.duration / 60 : 3.2),
          artistPlays: {
            ...prev.artistPlays,
            [primaryArtist]: (prev.artistPlays[primaryArtist] || 0) + 1,
          },
          trackPlays: {
            ...prev.trackPlays,
            [track.id]: { ...existingTrack, count: existingTrack.count + 1 },
          },
        };
      });

      // Native Android notification + lock-screen MediaSession metadata
      updateMediaMetadata(track);
      updateMediaPlaybackState('playing');

      // Fetch synced lyrics in background
      setLyricsLoading(true);
      setLyricsOffset(0);
      fetchLyrics(track).then((res) => {
        setLyrics(res);
        setLyricsLoading(false);
      });
    },
    [eqGains, isMuted, notify, playbackRate, quality, slowedMode, spatialMode, volume]
  );

  const playFromList = useCallback(
    (list: Track[], index: number) => {
      const target = list[index];
      if (!target) return;
      setQueue(list);
      setCurrentIndex(index);
      const offlineMatch = offlineRecords.find((r) => r.id === target.id && r.blob);
      playTrackNow(target, offlineMatch?.blob);
    },
    [offlineRecords, playTrackNow]
  );

  const playOfflineRecord = useCallback(
    (record: OfflineRecord) => {
      const audioRecs = offlineRecords.filter((r) => r.mediaType !== 'video');
      const idx = audioRecs.findIndex((r) => r.id === record.id);
      setQueue(audioRecs);
      setCurrentIndex(Math.max(0, idx));
      playTrackNow(record, record.blob);
    },
    [offlineRecords, playTrackNow]
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    audioEngine.ensureContext();
    if (audio.paused) {
      desiredPlayingRef.current = true;
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      desiredPlayingRef.current = false;
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack]);

  const handleNext = useCallback(() => {
    if (queue.length === 0) return;
    if (repeat === 'one' && audioRef.current) {
      desiredPlayingRef.current = true;
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }
    let nextIdx = currentIndex + 1;
    if (shuffle && queue.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * queue.length);
      } while (nextIdx === currentIndex);
    } else if (nextIdx >= queue.length) {
      if (repeat === 'all') nextIdx = 0;
      else {
        desiredPlayingRef.current = false;
        setIsPlaying(false);
        return;
      }
    }
    const target = queue[nextIdx];
    const isManualSkip = Boolean(audioRef.current && !audioRef.current.ended);
    setCurrentIndex(nextIdx);
    const offlineMatch = offlineRecords.find((r) => r.id === target.id && r.blob);
    playTrackNow(target, offlineMatch?.blob);
    if (isManualSkip && verifiedTier === 'free' && isNativeAdMobAvailable()) {
      void maybeShowInterstitialOnSkip({
        onBeforeShow: () => {
          desiredPlayingRef.current = false;
          audioRef.current?.pause();
        },
        onAfterDismiss: () => {
          desiredPlayingRef.current = true;
          audioRef.current?.play().catch(() => {});
        },
      });
    }
  }, [currentIndex, offlineRecords, playTrackNow, queue, repeat, shuffle, verifiedTier]);

  const handlePrev = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    if (queue.length === 0) return;
    const prevIdx = currentIndex - 1 < 0 ? queue.length - 1 : currentIndex - 1;
    const target = queue[prevIdx];
    setCurrentIndex(prevIdx);
    const offlineMatch = offlineRecords.find((r) => r.id === target.id && r.blob);
    playTrackNow(target, offlineMatch?.blob);
  }, [currentIndex, offlineRecords, playTrackNow, queue]);

  // Safe, auto-resuming seek handler (song NEVER stays paused after scrubbing forward/backward!)
  const currentTimeRef = useRef(0);
  const currentTrackRef = useRef<Track | null>(null);
  const queueLenRef = useRef(0);
  const abLoopRef = useRef(abLoop);
  const fullPlayerOpenRef = useRef(fullPlayerOpen);
  const rightPanelOpenRef = useRef(rightPanelOpen);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);
  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);
  useEffect(() => {
    queueLenRef.current = queue.length;
  }, [queue.length]);
  useEffect(() => {
    abLoopRef.current = abLoop;
  }, [abLoop]);
  useEffect(() => {
    fullPlayerOpenRef.current = fullPlayerOpen;
    rightPanelOpenRef.current = rightPanelOpen;
  }, [fullPlayerOpen, rightPanelOpen]);

  // Native Android AdMob initialization & VIP-aware Banner visibility
  useEffect(() => {
    if (!isNativeAdMobAvailable()) return;
    void initAdMob();
  }, []);

  useEffect(() => {
    if (!isNativeAdMobAvailable()) return;
    if (verifiedTier !== 'free') {
      void removeBannerAd();
      return;
    }
    const overlayOpen =
      fullPlayerOpen ||
      vipOpen ||
      carModeOpen ||
      themeModalOpen ||
      apiModalOpen ||
      creatorModalOpen ||
      statsModalOpen ||
      posterModalOpen ||
      Boolean(playlistTarget);
    if (overlayOpen) {
      void hideBannerAd();
      return;
    }
    void showBannerAd(currentTrack ? 128 : 66);
  }, [
    verifiedTier,
    currentTrack,
    fullPlayerOpen,
    vipOpen,
    carModeOpen,
    themeModalOpen,
    apiModalOpen,
    creatorModalOpen,
    statsModalOpen,
    posterModalOpen,
    playlistTarget,
  ]);

  const clearSeekTimers = useCallback(() => {
    seekWatchdogTimersRef.current.forEach((id) => window.clearTimeout(id));
    seekWatchdogTimersRef.current = [];
    if (seekStuckTimerRef.current !== null) {
      window.clearTimeout(seekStuckTimerRef.current);
      seekStuckTimerRef.current = null;
    }
  }, []);

  const resumeIfDesired = useCallback((audio: HTMLAudioElement) => {
    if (!desiredPlayingRef.current || audio.ended) return;
    audioEngine.ensureContext();
    if (audio.paused) {
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsAudioLoading(false);
        })
        .catch(() => {
          // Ignore transient AbortError when superseded by another rapid seek
        });
    } else {
      setIsPlaying(true);
    }
  }, []);

  const handleSeek = useCallback(
    (rawTime: number) => {
      const audio = audioRef.current;
      if (!audio || !currentTrack) return;
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
      const maxTime = dur > 0.6 ? dur - 0.5 : Math.max(0, dur);
      const safeTime = Math.max(0, Math.min(maxTime > 0 ? maxTime : rawTime, rawTime));

      // Keep user intent sticky: NEVER turn desiredPlayingRef false just because an earlier seek buffered!
      if (!audio.paused) {
        desiredPlayingRef.current = true;
      }
      const shouldResume = desiredPlayingRef.current;

      clearSeekTimers();
      isSeekingRef.current = true;
      pendingSeekTargetRef.current = safeTime;
      lastUserSeekWallRef.current = Date.now();
      audioEngine.ensureContext();
      setCurrentTime(safeTime);
      currentTimeRef.current = safeTime;
      setIsAudioLoading(true);
      if (shouldResume) setIsPlaying(true);

      const applySeek = () => {
        try {
          audio.currentTime = safeTime;
        } catch {
          isSeekingRef.current = false;
          setIsAudioLoading(false);
          if (shouldResume) resumeIfDesired(audio);
          return;
        }
        if (dur > 0) {
          const rate = slowedMode ? 0.85 : playbackRate;
          updateMediaPositionState(dur, safeTime, rate);
          lastMediaPosRef.current = { time: safeTime, wall: Date.now(), trackId: currentTrack.id };
        }
        if (shouldResume) {
          resumeIfDesired(audio);
        }
      };

      if (audio.readyState >= 1) {
        applySeek();
      } else {
        audio.addEventListener('loadedmetadata', applySeek, { once: true });
      }

      // Safety watchdogs: if Android WebView pauses silently during a range fetch, auto-resume!
      if (shouldResume) {
        const t1 = window.setTimeout(() => resumeIfDesired(audio), 380);
        const t2 = window.setTimeout(() => resumeIfDesired(audio), 1150);
        seekWatchdogTimersRef.current = [t1, t2];
      }
      seekStuckTimerRef.current = window.setTimeout(() => {
        isSeekingRef.current = false;
        setIsAudioLoading(false);
      }, 2400);
    },
    [clearSeekTimers, currentTrack, duration, playbackRate, resumeIfDesired, slowedMode]
  );

  // Wire audio element events ONCE (never tear down listeners on currentTime ticks!)
  const handleNextRef = useRef(handleNext);
  const notifyRef = useRef(notify);
  const crossfadeSecRef = useRef(crossfadeSec);
  const volumeRef = useRef(volume);
  const isMutedRef = useRef(isMuted);
  useEffect(() => {
    handleNextRef.current = handleNext;
  }, [handleNext]);
  useEffect(() => {
    notifyRef.current = notify;
  }, [notify]);
  useEffect(() => {
    crossfadeSecRef.current = crossfadeSec;
  }, [crossfadeSec]);
  useEffect(() => {
    volumeRef.current = volume;
    isMutedRef.current = isMuted;
  }, [volume, isMuted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const recoverStalledStream = (reason: string) => {
      if (!desiredPlayingRef.current || audio.ended) return;
      const track = currentTrackRef.current;
      if (!track) return;
      audioEngine.resumeIfSuspended();

      const attempt = stallRecoveryCountRef.current;
      if (attempt >= 3) {
        if (!track.isOffline && queueLenRef.current > 1) {
          stallRecoveryCountRef.current = 0;
          notifyRef.current('Network weak — switching to next track.');
          handleNextRef.current();
        }
        return;
      }
      stallRecoveryCountRef.current = attempt + 1;

      if (attempt === 0) {
        // First try: gentle resume kick (works for WebView transient stalls)
        audio.play().catch(() => {});
        return;
      }

      if (track.isOffline) {
        audio.play().catch(() => {});
        return;
      }

      // Reload current stream (downgrading bitrate on retry 2/3) at the EXACT same position
      const resumeAt = Math.max(0, pendingSeekTargetRef.current ?? currentTimeRef.current ?? audio.currentTime ?? 0);
      let retrySrc = audio.src;
      if (track.streamUrls) {
        const fb = attempt === 1 ? track.streamUrls['160'] || track.streamUrls['96'] : track.streamUrls['96'] || track.streamUrls['160'];
        if (fb && fb !== audio.src) {
          retrySrc = fb;
        }
      }
      if (!retrySrc) return;
      if (attempt === 2 && !corsFallbackTriedRef.current) {
        corsFallbackTriedRef.current = true;
        audio.removeAttribute('crossorigin');
        audioEngine.markCorsRestricted(true);
      }
      console.warn(`[VsMusic] Recovering stalled playback (${reason}, attempt ${attempt + 1})`);
      lastProgressWallRef.current = Date.now();
      setIsAudioLoading(true);
      audio.src = retrySrc;
      audio.load();
      const onMeta = () => {
        if (resumeAt > 0.5 && Number.isFinite(audio.duration) && resumeAt < audio.duration - 1) {
          try {
            audio.currentTime = resumeAt;
          } catch {
            // ignore
          }
        }
        if (desiredPlayingRef.current) {
          resumeIfDesired(audio);
        }
      };
      audio.addEventListener('loadedmetadata', onMeta, { once: true });
    };

    let lastTick = 0;
    const onTime = () => {
      if (isSeekingRef.current) return;
      const t = audio.currentTime;
      if (Math.abs(t - lastProgressTimeRef.current) > 0.15) {
        lastProgressTimeRef.current = t;
        lastProgressWallRef.current = Date.now();
        stallRecoveryCountRef.current = 0;
      }
      currentTimeRef.current = t;

      // Smooth VIP crossfade fade-out + early track advance when enabled
      const cf = crossfadeSecRef.current;
      const track = currentTrackRef.current;
      if (cf > 0 && track && Number.isFinite(audio.duration) && audio.duration > cf + 4) {
        const remaining = audio.duration - t;
        if (remaining <= cf && remaining > 0) {
          const targetVol = isMutedRef.current ? 0 : volumeRef.current;
          const factor = Math.max(0.08, Math.min(1, remaining / cf));
          audio.volume = targetVol * factor;
          if (remaining <= 0.45 && crossfadeTriggeredForTrackRef.current !== track.id) {
            crossfadeTriggeredForTrackRef.current = track.id;
            audio.volume = targetVol;
            handleNextRef.current();
            return;
          }
        }
      }

      const loop = abLoopRef.current;
      if (loop.a !== null && loop.b !== null && t >= loop.b) {
        audio.currentTime = loop.a;
        setCurrentTime(loop.a);
        return;
      }
      const now = performance.now();
      const minInterval = fullPlayerOpenRef.current || rightPanelOpenRef.current ? 100 : 280;
      if (now - lastTick >= minInterval) {
        lastTick = now;
        setCurrentTime(t);
      }
    };
    const onLoaded = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onWaiting = () => {
      if (!audio.paused || isSeekingRef.current) setIsAudioLoading(true);
    };
    const onStalled = () => {
      if (desiredPlayingRef.current && !audio.ended) {
        setIsAudioLoading(true);
        window.setTimeout(() => {
          if (desiredPlayingRef.current && !audio.ended && Date.now() - lastProgressWallRef.current > 3500) {
            recoverStalledStream('stalled');
          }
        }, 3800);
      }
    };
    const onCanPlay = () => {
      setIsAudioLoading(false);
      if (desiredPlayingRef.current && audio.paused && !audio.ended) {
        resumeIfDesired(audio);
      }
    };
    const onPlaying = () => {
      clearSeekTimers();
      isSeekingRef.current = false;
      seekRetryCountRef.current = 0;
      stallRecoveryCountRef.current = 0;
      lastProgressWallRef.current = Date.now();
      pendingSeekTargetRef.current = null;
      setIsAudioLoading(false);
      setIsPlaying(true);
      audioEngine.ensureContext();
    };
    const onSeeked = () => {
      isSeekingRef.current = false;
      setIsAudioLoading(false);
      currentTimeRef.current = audio.currentTime;
      lastProgressTimeRef.current = audio.currentTime;
      lastProgressWallRef.current = Date.now();
      setCurrentTime(audio.currentTime);
      if (desiredPlayingRef.current && !audio.ended) {
        resumeIfDesired(audio);
        // Double-check shortly after seeked in case mobile WebView finishes flushing late
        const tFollow = window.setTimeout(() => resumeIfDesired(audio), 180);
        seekWatchdogTimersRef.current.push(tFollow);
      }
    };
    const onEnded = () => {
      clearSeekTimers();
      audio.volume = isMutedRef.current ? 0 : volumeRef.current;
      handleNextRef.current();
    };
    const onPlay = () => {
      lastProgressWallRef.current = Date.now();
      setIsPlaying(true);
    };
    const onPause = () => {
      const recentlySought = Date.now() - lastUserSeekWallRef.current < 900;
      const bufferingPause = desiredPlayingRef.current && !audio.ended && audio.readyState < 3;
      if (isSeekingRef.current || (recentlySought && desiredPlayingRef.current && !audio.ended) || bufferingPause) {
        // Ignore internal browser range-seek / mid-buffer pauses & auto-resume
        setIsAudioLoading(true);
        window.setTimeout(() => resumeIfDesired(audio), bufferingPause ? 450 : 120);
        return;
      }
      setIsPlaying(false);
    };
    const onError = () => {
      setIsAudioLoading(false);
      const track = currentTrackRef.current;
      if (!track || !audio.error) return;
      if (!track.isOffline && seekRetryCountRef.current < 3 && audio.src) {
        const attempt = seekRetryCountRef.current;
        seekRetryCountRef.current += 1;
        const resumeAt = Math.max(0, pendingSeekTargetRef.current ?? currentTimeRef.current ?? audio.currentTime ?? 0);
        let retrySrc = audio.src;
        if (attempt === 0 && !corsFallbackTriedRef.current && audio.crossOrigin) {
          corsFallbackTriedRef.current = true;
          audio.removeAttribute('crossorigin');
          audioEngine.markCorsRestricted(true);
        } else if (track.streamUrls) {
          const fallback = attempt <= 1 ? track.streamUrls['160'] || track.streamUrls['96'] : track.streamUrls['96'] || track.streamUrls['160'];
          if (fallback && fallback !== audio.src) {
            retrySrc = fallback;
          }
        }
        audio.src = retrySrc;
        audio.load();
        const resumeAfterLoad = () => {
          if (resumeAt > 0.5 && Number.isFinite(audio.duration) && resumeAt < audio.duration - 1) {
            try {
              audio.currentTime = resumeAt;
            } catch {
              // ignore
            }
          }
          if (desiredPlayingRef.current) {
            resumeIfDesired(audio);
          }
        };
        audio.addEventListener('loadedmetadata', resumeAfterLoad, { once: true });
        return;
      }
      clearSeekTimers();
      isSeekingRef.current = false;
      if (!track.isOffline && queueLenRef.current > 1) {
        notifyRef.current('Stream unavailable — skipping to next track.');
        window.setTimeout(() => handleNextRef.current(), 600);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && desiredPlayingRef.current && !audio.ended) {
        audioEngine.resumeIfSuspended();
        if (audio.paused) {
          audio.play().catch(() => {});
        }
      }
    };
    const onOnline = () => {
      if (desiredPlayingRef.current && !audio.ended) {
        stallRecoveryCountRef.current = 0;
        if (audio.paused || Date.now() - lastProgressWallRef.current > 3000) {
          recoverStalledStream('online');
        }
      }
    };

    // Lightweight 2s playback watchdog: rescues songs that freeze mid-track on flaky mobile networks
    const watchdogId = window.setInterval(() => {
      if (!desiredPlayingRef.current || audio.ended || !currentTrackRef.current) return;
      audioEngine.resumeIfSuspended();
      const stuckMs = Date.now() - lastProgressWallRef.current;
      if (audio.paused && audio.readyState < 3 && stuckMs > 2500) {
        recoverStalledStream('watchdog-paused-buffer');
      } else if (!audio.paused && !isSeekingRef.current && stuckMs > 5500) {
        recoverStalledStream('watchdog-frozen-time');
      }
    }, 2000);

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('stalled', onStalled);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('canplaythrough', onCanPlay);
    audio.addEventListener('loadeddata', onCanPlay);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('seeked', onSeeked);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);

    return () => {
      window.clearInterval(watchdogId);
      clearSeekTimers();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('stalled', onStalled);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('canplaythrough', onCanPlay);
      audio.removeEventListener('loadeddata', onCanPlay);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('seeked', onSeeked);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }, [clearSeekTimers, resumeIfDesired]);

  // Sync notification bar playback state only when track or play/pause changes
  const lastMediaPosRef = useRef<{ time: number; wall: number; trackId: string | null }>({
    time: 0,
    wall: 0,
    trackId: null,
  });

  useEffect(() => {
    if (!currentTrack) {
      updateMediaPlaybackState('none');
      lastMediaPosRef.current = { time: 0, wall: 0, trackId: null };
      return;
    }
    updateMediaPlaybackState(isPlaying ? 'playing' : 'paused');
    if (duration > 0) {
      const rate = slowedMode ? 0.85 : playbackRate;
      updateMediaPositionState(duration, currentTime, rate);
      lastMediaPosRef.current = { time: currentTime, wall: Date.now(), trackId: currentTrack.id };
    }
    // Intentionally omit currentTime so state isn't pushed on every tick
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id, isPlaying, duration, playbackRate, slowedMode]);

  // Sync position state only when user seeks or playback drifts noticeably from expected progress
  useEffect(() => {
    if (!currentTrack || duration <= 0) return;
    const prev = lastMediaPosRef.current;
    const rate = slowedMode ? 0.85 : playbackRate;
    const elapsedSec = prev.wall > 0 && isPlaying ? ((Date.now() - prev.wall) / 1000) * rate : 0;
    const expected = prev.time + elapsedSec;
    if (prev.trackId !== currentTrack.id || Math.abs(currentTime - expected) > 2.0) {
      updateMediaPositionState(duration, currentTime, rate);
      lastMediaPosRef.current = { time: currentTime, wall: Date.now(), trackId: currentTrack.id };
    }
  }, [currentTrack, duration, currentTime, isPlaying, playbackRate, slowedMode]);

  // Sync volume & playback rate
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = slowedMode ? 0.85 : playbackRate;
    }
    audioEngine.setSlowedReverb(slowedMode);
  }, [playbackRate, slowedMode]);

  // VIP Gapless Pre-buffer: silently preloads the next track in queue so transitions are instant
  useEffect(() => {
    if (!gapless || queue.length < 2 || currentIndex < 0) return;
    const nextIdx = (currentIndex + 1) % queue.length;
    const nextTrack = queue[nextIdx];
    if (!nextTrack || nextTrack.isOffline) return;
    const nextUrl = nextTrack.streamUrls?.[quality] || nextTrack.streamUrl;
    if (!nextUrl || !preloadAudioRef.current) return;
    if (preloadAudioRef.current.src !== nextUrl) {
      preloadAudioRef.current.src = nextUrl;
      preloadAudioRef.current.load();
    }
  }, [gapless, queue, currentIndex, quality]);

  // Sleep timer tick
  useEffect(() => {
    if (!sleepEndAt) {
      setSleepMinutesLeft(null);
      return;
    }
    const tick = () => {
      const ms = sleepEndAt - Date.now();
      if (ms <= 0) {
        setSleepEndAt(null);
        setSleepMinutesLeft(null);
        desiredPlayingRef.current = false;
        audioRef.current?.pause();
        setIsPlaying(false);
        notify('Sleep timer paused playback.');
      } else {
        setSleepMinutesLeft(Math.ceil(ms / 60000));
      }
    };
    tick();
    const id = window.setInterval(tick, 10000);
    return () => window.clearInterval(id);
  }, [sleepEndAt, notify]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space' && currentTrack) {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight' && audioRef.current && currentTrack) {
        handleSeek(Math.min(duration || 9999, audioRef.current.currentTime + 5));
      } else if (e.code === 'ArrowLeft' && audioRef.current && currentTrack) {
        handleSeek(Math.max(0, audioRef.current.currentTime - 5));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentTrack, duration, handleSeek, togglePlay]);

  // Native Android notification + lock-screen + Bluetooth headset controls (registered once via ref)
  const mediaHandlersRef = useRef({
    onNext: handleNext,
    onPrev: handlePrev,
    onSeek: handleSeek,
    duration: duration,
    rate: slowedMode ? 0.85 : playbackRate,
  });

  useEffect(() => {
    mediaHandlersRef.current = {
      onNext: handleNext,
      onPrev: handlePrev,
      onSeek: handleSeek,
      duration,
      rate: slowedMode ? 0.85 : playbackRate,
    };
  }, [handleNext, handlePrev, handleSeek, duration, slowedMode, playbackRate]);

  useEffect(() => {
    registerMediaActionHandlers({
      onPlay: () => {
        const audio = audioRef.current;
        if (!audio) return;
        desiredPlayingRef.current = true;
        audioEngine.ensureContext();
        audio.play().then(() => setIsPlaying(true)).catch(() => {});
      },
      onPause: () => {
        desiredPlayingRef.current = false;
        audioRef.current?.pause();
        setIsPlaying(false);
      },
      onNext: () => mediaHandlersRef.current.onNext(),
      onPrev: () => mediaHandlersRef.current.onPrev(),
      onStop: () => {
        desiredPlayingRef.current = false;
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
          audio.currentTime = 0;
        }
        setIsPlaying(false);
        updateMediaPlaybackState('none');
      },
      onSeekTo: (time) => mediaHandlersRef.current.onSeek(time),
      onSeekBackward: (offset) => {
        const audio = audioRef.current;
        if (!audio) return;
        mediaHandlersRef.current.onSeek(Math.max(0, audio.currentTime - offset));
      },
      onSeekForward: (offset) => {
        const audio = audioRef.current;
        if (!audio) return;
        mediaHandlersRef.current.onSeek(
          Math.min(mediaHandlersRef.current.duration || 9999, audio.currentTime + offset)
        );
      },
    });
  }, []);

  // Actions
  const likedIds = useMemo(() => new Set(likedTracks.map((t) => t.id)), [likedTracks]);
  const offlineIds = useMemo(() => new Set(offlineRecords.map((r) => r.id)), [offlineRecords]);

  const toggleLike = (track: Track) => {
    setLikedTracks((prev) => {
      const exists = prev.some((t) => t.id === track.id);
      notify(exists ? 'Removed from Liked Songs.' : 'Saved to Liked Songs.');
      return exists ? prev.filter((t) => t.id !== track.id) : [track, ...prev];
    });
  };

  const handleSaveOffline = async (track: Track) => {
    if (offlineIds.has(track.id)) {
      notify('Already saved in Offline Library.');
      return;
    }
    notify(`Saving “${track.title}” offline...`);
    try {
      const rec = await downloadTrackToOffline(track);
      setOfflineRecords((prev) => [rec, ...prev.filter((r) => r.id !== rec.id)]);
      notify('Saved to Offline Library.');
    } catch {
      notify('Could not save this stream offline (CORS restricted).');
    }
  };

  const handleAddLocalFiles = async (files: FileList, type: 'audio' | 'video') => {
    const added: OfflineRecord[] = [];
    for (const file of Array.from(files)) {
      const rec = await saveLocalFileToOffline(
        file,
        type,
        type === 'video' ? ASSETS.videoBanner : ASSETS.defaultCover
      );
      added.push(rec);
    }
    setOfflineRecords((prev) => [...added, ...prev]);
    notify(`Added ${added.length} local ${type} file${added.length > 1 ? 's' : ''}.`);
  };

  const handleDeleteOffline = async (id: string) => {
    await deleteOfflineRecord(id);
    setOfflineRecords((prev) => prev.filter((r) => r.id !== id));
    notify('Removed from Offline Library.');
  };

  const handleStartVoiceSearch = () => {
    interface SpeechRecognitionLike {
      lang: string;
      interimResults: boolean;
      onresult: ((e: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
      onerror: (() => void) | null;
      start: () => void;
    }
    type SpeechRecognitionCtor = new () => SpeechRecognitionLike;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      notify('Voice search is not supported in this browser.');
      return;
    }
    try {
      const rec = new SR();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      notify('Listening...');
      rec.onresult = (e) => {
        const spoken = e.results?.[0]?.[0]?.transcript || '';
        if (spoken) {
          setSearchInput(spoken);
          runSearch(spoken);
        }
      };
      rec.onerror = () => notify('Could not hear speech.');
      rec.start();
    } catch {
      notify('Could not start voice search.');
    }
  };

  const handleSurpriseMe = () => {
    if (tracks.length === 0) return;
    const idx = Math.floor(Math.random() * tracks.length);
    playFromList(tracks, idx);
    notify(`Playing random pick: ${tracks[idx].title}`);
  };

  const handleShareTrack = () => {
    const txt = currentTrack
      ? `${currentTrack.title} — ${currentTrack.artist} · Listening on Vs Music`
      : `Listen on Vs Music — ${window.location.href}`;
    if (navigator.share) {
      navigator.share({ title: 'Vs Music', text: txt, url: window.location.href }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(txt).then(() => notify('Link copied to clipboard.'));
    }
  };

  const cycleSpeed = () => {
    const steps = [0.75, 1, 1.15, 1.25, 1.5, 2];
    setSlowedMode(false);
    setPlaybackRate((prev) => steps[(steps.indexOf(prev) + 1) % steps.length]);
  };

  const cycleSleepTimer = () => {
    if (!sleepEndAt) {
      setSleepEndAt(Date.now() + 15 * 60000);
      notify('Sleep timer set for 15 minutes.');
    } else if (sleepMinutesLeft && sleepMinutesLeft <= 15) {
      setSleepEndAt(Date.now() + 30 * 60000);
      notify('Sleep timer set for 30 minutes.');
    } else if (sleepMinutesLeft && sleepMinutesLeft <= 30) {
      setSleepEndAt(Date.now() + 60 * 60000);
      notify('Sleep timer set for 60 minutes.');
    } else {
      setSleepEndAt(null);
      notify('Sleep timer turned off.');
    }
  };

  const cycleABLoop = () => {
    if (abLoop.a === null) {
      setAbLoop({ a: currentTime, b: null });
      notify(`Loop point A set at ${formatTime(currentTime)}`);
    } else if (abLoop.b === null) {
      if (currentTime > abLoop.a + 1) {
        setAbLoop({ a: abLoop.a, b: currentTime });
        notify(`Looping ${formatTime(abLoop.a)} – ${formatTime(currentTime)}`);
      } else {
        setAbLoop({ a: null, b: null });
      }
    } else {
      setAbLoop({ a: null, b: null });
      notify('A-B loop cleared.');
    }
  };

  const searchSuggestions = useMemo(() => {
    const clean = searchInput.trim().toLowerCase();
    if (!clean) return [];
    return Array.from(
      new Set([...searchHistory, ...SUGGEST_SEEDS, ...tracks.slice(0, 15).map((t) => t.title)])
    )
      .filter((item) => item.toLowerCase().includes(clean))
      .slice(0, 6);
  }, [searchHistory, searchInput, tracks]);

  const navItems: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'music', label: 'Music', icon: Disc3 },
    { id: 'videos', label: 'Videos', icon: Video },
    { id: 'movies', label: 'Movies', icon: Clapperboard },
    { id: 'offline', label: 'Offline', icon: Library },
    { id: 'playlists', label: 'Playlists', icon: ListMusic },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row relative">
      {/* Ambient Theme Backdrop */}
      <div className="vs-ambient-canvas" aria-hidden="true" />
      <OfflineIndicator />

      {/* Hidden Master Audio Element (preload=auto for stutter-free Android playback & instant seeking) */}
      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        preload="auto"
        playsInline
        className="hidden"
      />
      {/* Silent next-track preloader for VIP Gapless playback */}
      <audio ref={preloadAudioRef} preload="auto" muted className="hidden" />

      {/* Desktop Left Sidebar Rail */}
      <aside
        className="hidden md:flex md:flex-col w-[236px] shrink-0 fixed top-0 left-0 bottom-[80px] z-30 vs-chrome vs-safe-top p-4"
        style={{
          borderRight: '1px solid var(--vs-border)',
          bottom: currentTrack ? '80px' : '0px',
        }}
      >
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('music');
            refreshMixedFeed();
          }}
          className="flex items-center gap-2.5 px-2 py-2 text-left focus:outline-none"
        >
          {activeVipBadge ? (
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 shadow-md"
              style={{ background: activeVipBadge.bg, color: activeVipBadge.fg }}
            >
              {activeVipBadge.badge}
            </div>
          ) : (
            <img
              src={ASSETS.appIcon}
              alt="Vs Music icon"
              className="w-10 h-10 rounded-xl object-cover shrink-0 shadow-md"
            />
          )}
          <div className="min-w-0 leading-tight">
            <span className="block text-lg font-bold tracking-tight whitespace-nowrap" style={{ color: 'var(--vs-text)' }}>
              Vs Music
            </span>
            <span className="block text-[10px] font-semibold tracking-wide" style={{ color: '#fbbf24' }}>
              Christmas Edition
            </span>
          </div>
        </button>

        {/* Primary Nav */}
        <nav className="mt-6 space-y-1" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--vs-accent-soft)' : 'transparent',
                  color: active ? 'var(--vs-accent)' : 'var(--vs-text-secondary)',
                }}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Languages Section */}
        <div className="mt-7 pt-5 flex-1 overflow-y-auto vs-scroll" style={{ borderTop: '1px solid var(--vs-border)' }}>
          <p className="px-3 text-xs font-semibold mb-2" style={{ color: 'var(--vs-muted)' }}>
            Languages
          </p>
          <div className="space-y-0.5">
            {LANGUAGE_SHELVES.map((shelf) => {
              const active = activeTab === 'music' && activeLang === shelf.id;
              return (
                <button
                  key={shelf.id}
                  type="button"
                  onClick={() => selectLanguageShelf(shelf.id)}
                  className="w-full text-left px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors truncate"
                  style={{
                    color: active ? 'var(--vs-accent)' : 'var(--vs-muted)',
                    backgroundColor: active ? 'var(--vs-accent-soft)' : 'transparent',
                  }}
                >
                  {shelf.label}
                </button>
              );
            })}
          </div>

          {/* Studio Utilities */}
          <p className="px-3 text-xs font-semibold mt-6 mb-2" style={{ color: 'var(--vs-muted)' }}>
            Studio
          </p>
          <div className="space-y-0.5">
            {[
              { label: 'Equalizer & Ambient', icon: SlidersHorizontal, onClick: () => setEqModalOpen(true) },
              { label: 'Themes', icon: Palette, onClick: () => setThemeModalOpen(true) },
              { label: 'Listening Recap', icon: BarChart3, onClick: () => setStatsModalOpen(true) },
              { label: 'API Sources', icon: Server, onClick: () => setApiModalOpen(true) },
            ].map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.label}
                  type="button"
                  onClick={tool.onClick}
                  className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors hover:bg-white/5 whitespace-nowrap"
                  style={{ color: 'var(--vs-muted)' }}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tool.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* VIP Dashboard Button */}
        <button
          type="button"
          onClick={() => setVipOpen(true)}
          className="mt-4 w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-extrabold cursor-pointer transition-transform active:scale-95 shadow-[0_0_20px_rgba(212,175,55,0.22)]"
          style={{
            background: 'linear-gradient(135deg, #b8860b 0%, #f5d77a 52%, #d4af37 100%)',
            color: '#090704',
          }}
        >
          <span className="flex items-center gap-2">
            <Crown className="w-4 h-4" />
            <span>VIP Studio</span>
          </span>
          <span className="rounded-full bg-black/20 px-2 py-0.5 text-[9px] uppercase tracking-wider">
            {verifiedTier === 'free' ? 'Pro' : verifiedTier}
          </span>
        </button>

        {/* Admin Card */}
        <button
          type="button"
          onClick={() => setCreatorModalOpen(true)}
          className="mt-3 pt-3 flex items-center gap-2.5 text-left focus:outline-none hover:opacity-90"
          style={{ borderTop: '1px solid var(--vs-border)' }}
        >
          <img
            src={ASSETS.creatorAvatar}
            alt={CREATOR_INFO.name}
            className="w-9 h-9 rounded-full object-cover object-top shrink-0"
            style={{ border: '1.5px solid var(--vs-accent)' }}
          />
          <div className="min-w-0">
            <div className="text-xs font-bold truncate" style={{ color: 'var(--vs-text)' }}>
              {CREATOR_INFO.name}
            </div>
            <div className="text-[11px] truncate" style={{ color: 'var(--vs-muted)' }}>
              Admin · About
            </div>
          </div>
        </button>
      </aside>

      {/* Main Content Stage */}
      <div
        className="flex-1 flex flex-col min-w-0 md:pl-[236px]"
        style={{
          paddingRight: rightPanelOpen ? undefined : undefined,
        }}
      >
        {/* Top Admin Header Strip */}
        <div
          className="vs-safe-top px-3.5 sm:px-6 lg:px-8 vs-chrome"
          style={{ borderBottom: '1px solid var(--vs-border)' }}
        >
        <div className="py-2.5 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setCreatorModalOpen(true)}
            className="flex items-center gap-2.5 text-left focus:outline-none group min-w-0"
          >
            <img
              src={ASSETS.creatorAvatar}
              alt={`Admin ${CREATOR_INFO.name}`}
              className="w-10 h-10 rounded-full object-cover object-top shrink-0 shadow-sm"
              style={{ border: '2px solid var(--vs-accent)' }}
            />
            <div className="min-w-0 leading-tight">
              <div className="text-[11px] font-medium" style={{ color: 'var(--vs-accent)' }}>
                Admin
              </div>
              <div
                className="text-[14px] sm:text-base font-bold tracking-tight whitespace-nowrap group-hover:underline"
                style={{ color: 'var(--vs-text)' }}
              >
                {CREATOR_INFO.name}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setVipOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap cursor-pointer shadow-[0_0_14px_rgba(212,175,55,0.3)]"
              style={{
                background: 'linear-gradient(135deg, #b8860b 0%, #f5d77a 55%, #d4af37 100%)',
                color: '#090704',
              }}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>{verifiedTier === 'free' ? 'VIP' : verifiedTier.toUpperCase()}</span>
            </button>
            <a
              href={CREATOR_INFO.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-opacity hover:opacity-90"
              style={{ backgroundColor: '#25D366', color: '#04190c' }}
            >
              <span className="sm:hidden">WA</span>
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
            <a
              href={CREATOR_INFO.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap vs-surface vs-surface-hover"
              style={{ color: 'var(--vs-text)' }}
            >
              <span className="sm:hidden">Insta</span>
              <span className="hidden sm:inline">Instagram</span>
            </a>
          </div>
        </div>
        </div>

        {/* Top Bar (Search & Quick Actions) */}
        <header
          className="sticky vs-sticky-safe-top z-20 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 vs-chrome"
          style={{ borderBottom: '1px solid var(--vs-border)' }}
        >
          {/* Mobile Brand Mark */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('music');
              refreshMixedFeed();
            }}
            className="md:hidden flex items-center gap-2 shrink-0"
          >
            {activeVipBadge ? (
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 shadow-sm"
                style={{ background: activeVipBadge.bg, color: activeVipBadge.fg }}
              >
                {activeVipBadge.badge}
              </div>
            ) : (
              <img
                src={ASSETS.appIcon}
                alt="Vs Music icon"
                className="w-9 h-9 rounded-xl object-cover shrink-0 shadow-sm"
              />
            )}
            <div className="text-left leading-tight">
              <span className="block font-bold text-base tracking-tight whitespace-nowrap" style={{ color: 'var(--vs-text)' }}>
                Vs Music
              </span>
              <span className="block text-[9.5px] font-semibold" style={{ color: '#fbbf24' }}>
                Christmas Edition
              </span>
            </div>
          </button>

          {/* Search Bar (Desktop always visible) */}
          <div className="hidden sm:block relative flex-1 max-w-xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runSearch(searchInput);
              }}
              className="relative flex items-center"
            >
              <Search
                className="w-4 h-4 absolute left-3.5 pointer-events-none"
                style={{ color: 'var(--vs-muted)' }}
              />
              <input
                type="text"
                value={searchInput}
                onFocus={() => setShowSuggest(true)}
                onBlur={() => window.setTimeout(() => setShowSuggest(false), 160)}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setShowSuggest(true);
                }}
                placeholder="Search songs, artists, albums, or moods..."
                className="w-full pl-10 pr-20 py-2 rounded-full text-sm vs-surface focus:outline-none"
                style={{ color: 'var(--vs-text)' }}
              />
              <div className="absolute right-1.5 flex items-center gap-1">
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      refreshMixedFeed();
                    }}
                    className="p-1.5 rounded-full hover:bg-white/10"
                    style={{ color: 'var(--vs-muted)' }}
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleStartVoiceSearch}
                  className="p-1.5 rounded-full hover:bg-white/10"
                  style={{ color: 'var(--vs-muted)' }}
                  aria-label="Voice search"
                  title="Voice search"
                >
                  <Mic className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>

            {showSuggest && searchSuggestions.length > 0 && (
              <div
                className="absolute left-0 right-0 mt-1.5 rounded-xl overflow-hidden shadow-2xl z-30"
                style={{
                  backgroundColor: 'var(--vs-surface-solid)',
                  border: '1px solid var(--vs-border-strong)',
                }}
              >
                {searchSuggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onMouseDown={() => {
                      setSearchInput(item);
                      runSearch(item);
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm flex items-center gap-2.5 hover:bg-white/5"
                    style={{ color: 'var(--vs-text-secondary)' }}
                  >
                    <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--vs-muted)' }} />
                    <span className="truncate">{item}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setEqModalOpen(true)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-white/5"
              style={{ color: ambientMode !== 'off' ? 'var(--vs-accent)' : 'var(--vs-text-secondary)' }}
              aria-label="Equalizer and sound"
              title="Equalizer & Ambient"
            >
              <SlidersHorizontal className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setThemeModalOpen(true)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-white/5"
              style={{ color: 'var(--vs-text-secondary)' }}
              aria-label="Change theme"
              title="Themes"
            >
              <Palette className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('playlists')}
              className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-white/5"
              style={{ color: activeTab === 'playlists' ? 'var(--vs-accent)' : 'var(--vs-text-secondary)' }}
              aria-label="Playlists"
            >
              <ListMusic className="w-[18px] h-[18px]" />
            </button>
          </div>
        </header>

        {/* Scrollable Stage Body */}
        <main
          className={`flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 ${
            currentTrack ? 'pb-40 md:pb-28' : 'pb-24 md:pb-12'
          }`}
        >
          {/* Mobile Search Bar */}
          {activeTab === 'music' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runSearch(searchInput);
              }}
              className="sm:hidden mb-4 flex gap-2"
            >
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--vs-muted)' }}
                />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search songs or artists..."
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm vs-surface focus:outline-none"
                  style={{ color: 'var(--vs-text)' }}
                />
                <button
                  type="button"
                  onClick={handleStartVoiceSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5"
                  style={{ color: 'var(--vs-muted)' }}
                  aria-label="Voice search"
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl text-sm font-semibold shrink-0"
                style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
              >
                Go
              </button>
            </form>
          )}

          {activeTab === 'music' && (
            <div className="space-y-7">
              {featuredPromos[0] && (
                <div
                  className="rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--vs-surface)',
                    border: '1px solid var(--vs-border)',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium" style={{ color: '#e5c158' }}>
                      Featured · {featuredPromos[0].artist}
                    </p>
                    <p className="text-sm font-semibold truncate" style={{ color: 'var(--vs-text)' }}>
                      {featuredPromos[0].trackTitle}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {verifiedTier === 'free' && (
                      <button
                        type="button"
                        onClick={() => setVipOpen(true)}
                        className="min-h-[38px] px-3 rounded-xl text-xs font-medium cursor-pointer"
                        style={{ color: '#e5c158', border: '1px solid rgba(229,193,88,0.35)' }}
                      >
                        24h Free VIP
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput(featuredPromos[0].query);
                        runSearch(featuredPromos[0].query, featuredPromos[0].query);
                      }}
                      className="min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                      style={{ backgroundColor: '#e5c158', color: '#0b0a09' }}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Listen
                    </button>
                  </div>
                </div>
              )}
              {/* Editorial Hero Spotlight */}
              <section className="relative rounded-2xl overflow-hidden min-h-[210px] sm:min-h-[250px] flex items-end">
                <img
                  src={ASSETS.heroBanner}
                  alt="Private listening studio"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/15" />
                <div className="relative z-10 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-5 w-full">
                  <div className="max-w-xl">
                    <p className="text-xs font-medium text-white/75">
                      Curated by {CREATOR_INFO.name} · {quality} kbps Stream
                    </p>
                    <h1
                      className="text-2xl sm:text-4xl font-bold text-white tracking-tight mt-1.5 leading-tight"
                      style={{ textWrap: 'balance' }}
                    >
                      Every sound, tuned for the moment.
                    </h1>
                    <p className="text-sm text-white/75 mt-2 hidden sm:block">
                      Hindi, Punjabi, Haryanvi, Bhojpuri, English, and Bhajan streaming with synced lyrics, 5-band equalizer, and offline storage.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={tracks.length === 0}
                      onClick={() => playFromList(tracks, 0)}
                      className="px-5 py-2.5 rounded-full text-sm font-semibold flex items-center gap-2 transition-transform hover:scale-105 active:scale-95 disabled:opacity-50 whitespace-nowrap"
                      style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Play Mix
                    </button>
                    <button
                      type="button"
                      disabled={tracks.length === 0}
                      onClick={handleSurpriseMe}
                      className="px-4 py-2.5 rounded-full text-sm font-semibold flex items-center gap-2 bg-white/12 text-white hover:bg-white/20 backdrop-blur-sm transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      <Shuffle className="w-4 h-4" />
                      Surprise Me
                    </button>
                  </div>
                </div>
              </section>

              {/* Pinned Track Quick Dock */}
              {pinnedTrack && (
                <div
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl vs-surface"
                  style={{ borderColor: 'var(--vs-accent)' }}
                >
                  <button
                    type="button"
                    onClick={() => playFromList([pinnedTrack, ...tracks.filter((t) => t.id !== pinnedTrack.id)], 0)}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left"
                  >
                    <Pin className="w-4 h-4 shrink-0" style={{ color: 'var(--vs-accent)' }} />
                    <Artwork src={pinnedTrack.artwork} alt={pinnedTrack.title} className="w-10 h-10 rounded-md" />
                    <div className="min-w-0">
                      <div className="text-xs" style={{ color: 'var(--vs-accent)' }}>
                        Pinned Track
                      </div>
                      <div className="text-sm font-semibold truncate" style={{ color: 'var(--vs-text)' }}>
                        {pinnedTrack.title} · <span className="font-normal" style={{ color: 'var(--vs-muted)' }}>{pinnedTrack.artist}</span>
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPinnedTrack(null)}
                    className="p-2 rounded-lg hover:bg-white/10"
                    style={{ color: 'var(--vs-muted)' }}
                    aria-label="Unpin track"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Language & Quick Artist Filter Row */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {LANGUAGE_SHELVES.map((shelf) => {
                    const active = activeLang === shelf.id;
                    return (
                      <button
                        key={shelf.id}
                        type="button"
                        onClick={() => selectLanguageShelf(shelf.id)}
                        className="px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0"
                        style={{
                          background: active
                            ? 'linear-gradient(135deg, var(--vs-accent), var(--vs-accent-2))'
                            : 'var(--vs-surface)',
                          color: active ? 'var(--vs-accent-ink)' : 'var(--vs-text-secondary)',
                          border: active
                            ? '1px solid rgba(255,255,255,0.28)'
                            : '1px solid var(--vs-border)',
                          boxShadow: active ? '0 4px 14px var(--vs-glow-1)' : undefined,
                        }}
                      >
                        {shelf.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {QUICK_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setSearchInput(chip);
                        runSearch(chip, chip);
                      }}
                      className="px-3.5 py-1.5 rounded-full text-xs font-medium vs-glass-btn whitespace-nowrap shrink-0"
                      style={{ color: 'var(--vs-text-secondary)' }}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Glass Quick Action & Utility Row */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                <PWAInstallButton compact onNotify={notify} />
                <button
                  type="button"
                  onClick={() => {
                    if (currentTrack) {
                      setPinnedTrack(currentTrack);
                      notify(`Pinned: ${currentTrack.title}`);
                    } else {
                      notify('Play a song first to pin it.');
                    }
                  }}
                  className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 vs-glass-btn whitespace-nowrap shrink-0"
                  style={{ color: 'var(--vs-text)' }}
                >
                  <Pin className="w-3.5 h-3.5" style={{ color: 'var(--vs-accent)' }} />
                  Pin Current
                </button>
                <button
                  type="button"
                  onClick={() => setApiModalOpen(true)}
                  className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 vs-glass-btn whitespace-nowrap shrink-0"
                  style={{ color: '#fbbf24' }}
                >
                  <Server className="w-3.5 h-3.5" />
                  APIs
                </button>
                <button
                  type="button"
                  onClick={() => setStatsModalOpen(true)}
                  className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 vs-glass-btn whitespace-nowrap shrink-0"
                  style={{ color: 'var(--vs-text)' }}
                >
                  <BarChart3 className="w-3.5 h-3.5" style={{ color: 'var(--vs-accent-2)' }} />
                  My Recap
                </button>
                <button
                  type="button"
                  onClick={() => setEqModalOpen(true)}
                  className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 vs-glass-btn whitespace-nowrap shrink-0"
                  style={{ color: 'var(--vs-text)' }}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Equalizer
                </button>
                <button
                  type="button"
                  onClick={cycleSleepTimer}
                  className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 vs-glass-btn whitespace-nowrap shrink-0"
                  style={{ color: sleepMinutesLeft !== null ? 'var(--vs-accent)' : 'var(--vs-text)' }}
                >
                  <Moon className="w-3.5 h-3.5" />
                  {sleepMinutesLeft !== null ? `Sleep: ${sleepMinutesLeft}m` : 'Sleep Timer'}
                </button>
              </div>

              {/* Quick Moods Glass Cards */}
              <section className="space-y-3">
                <h2 className="text-base font-bold tracking-tight" style={{ color: 'var(--vs-text)' }}>
                  Quick Moods
                </h2>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {[
                    { label: 'Romantic', query: 'Hindi Romantic Hits', icon: Heart, tint: '#ff4d8d' },
                    { label: 'Party', query: 'Bollywood Punjabi Party Songs', icon: Flame, tint: '#fb923c' },
                    { label: 'Workout', query: 'High Energy Gym Punjabi Hindi', icon: Dumbbell, tint: '#fbbf24' },
                    { label: 'Sad', query: 'Arijit Singh Sad Songs', icon: CloudRain, tint: '#38bdf8' },
                    { label: 'Chill', query: 'Lo-Fi Bollywood Chill', icon: Music, tint: '#a78bfa' },
                    { label: 'Bhakti', query: 'Hanuman Chalisa Hindi Bhajan', icon: Moon, tint: '#34d399' },
                  ].map((mood) => {
                    const Icon = mood.icon;
                    return (
                      <button
                        key={mood.label}
                        type="button"
                        onClick={() => {
                          setSearchInput(mood.query);
                          runSearch(mood.query, `${mood.label} Mix`);
                        }}
                        className="py-4 px-2 rounded-2xl vs-surface vs-surface-hover flex flex-col items-center justify-center gap-2 transition-transform active:scale-95"
                      >
                        <Icon className="w-5 h-5" style={{ color: mood.tint }} />
                        <span className="text-xs font-semibold whitespace-nowrap" style={{ color: 'var(--vs-text)' }}>
                          {mood.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Interactive Sound Deck (One-Tap Studio Audio Presets + Full HD Quality Lock) */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold tracking-tight flex items-center gap-2" style={{ color: 'var(--vs-text)' }}>
                    <Sparkles className="w-4 h-4" style={{ color: 'var(--vs-accent)' }} />
                    Sound Deck
                  </h2>
                  <div className="flex items-center gap-1 p-0.5 rounded-lg vs-surface">
                    {(['96', '160', '320'] as AudioQuality[]).map((q) => {
                      const active = quality === q;
                      return (
                        <button
                          key={q}
                          type="button"
                          onClick={() => {
                            setQuality(q);
                            notify(q === '320' ? 'Full HD 320 kbps enabled!' : `Audio quality set to ${q} kbps.`);
                            if (currentTrack && !currentTrack.isOffline && audioRef.current) {
                              const nextUrl = currentTrack.streamUrls?.[q];
                              if (nextUrl && audioRef.current.src !== nextUrl) {
                                const at = audioRef.current.currentTime;
                                audioRef.current.src = nextUrl;
                                audioRef.current.load();
                                audioRef.current.addEventListener(
                                  'loadedmetadata',
                                  () => {
                                    try {
                                      if (audioRef.current) {
                                        audioRef.current.currentTime = Math.min(at, Math.max(0, audioRef.current.duration - 0.5));
                                        if (desiredPlayingRef.current) {
                                          resumeIfDesired(audioRef.current);
                                        }
                                      }
                                    } catch {
                                      // ignore
                                    }
                                  },
                                  { once: true }
                                );
                              }
                            }
                          }}
                          className="px-2 py-1 rounded-md text-[10.5px] font-bold font-mono-tabular transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--vs-accent)' : 'transparent',
                            color: active ? 'var(--vs-accent-ink)' : 'var(--vs-muted)',
                          }}
                        >
                          {q === '320' ? 'HD 320' : `${q}k`}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {[
                    {
                      id: 'hd',
                      label: 'Pure HD',
                      sub: 'Clean Studio',
                      icon: Disc3,
                      tint: '#fbbf24',
                      active: spatialMode === 'off' && !slowedMode && eqGains.every((g) => g === 0),
                      apply: () => {
                        setSpatialMode('off');
                        setSlowedMode(false);
                        setEqGains([0, 0, 0, 0, 0]);
                        audioEngine.setSpatialMode('off');
                        audioEngine.setSlowedReverb(false);
                        audioEngine.setEQGains([0, 0, 0, 0, 0]);
                        notify('Pure HD Studio mode — zero distortion!');
                      },
                    },
                    {
                      id: 'bass',
                      label: 'Bass Boost',
                      sub: 'Deep Punch',
                      icon: Volume2,
                      tint: '#ff4d8d',
                      active: eqGains[0] >= 5 && spatialMode === 'off' && !slowedMode,
                      apply: () => {
                        setSpatialMode('off');
                        setSlowedMode(false);
                        setEqGains([6, 4, 0, 1, 2]);
                        audioEngine.setSpatialMode('off');
                        audioEngine.setSlowedReverb(false);
                        audioEngine.setEQGains([6, 4, 0, 1, 2]);
                        notify('Clean Bass Boost ON (anti-clip limiter active).');
                      },
                    },
                    {
                      id: '8d',
                      label: '8D Orbit',
                      sub: '360° Smooth',
                      icon: Headphones,
                      tint: '#38bdf8',
                      active: spatialMode === '8d',
                      apply: () => {
                        setSpatialMode('8d');
                        setSlowedMode(false);
                        if (audioRef.current) audioEngine.attachElement(audioRef.current);
                        audioEngine.setSlowedReverb(false);
                        audioEngine.setSpatialMode('8d');
                        notify('8D 360° Orbit ON — use headphones!');
                      },
                    },
                    {
                      id: '4d',
                      label: '4D Hall',
                      sub: 'Concert Depth',
                      icon: Radio,
                      tint: '#a78bfa',
                      active: spatialMode === '4d',
                      apply: () => {
                        setSpatialMode('4d');
                        setSlowedMode(false);
                        if (audioRef.current) audioEngine.attachElement(audioRef.current);
                        audioEngine.setSlowedReverb(false);
                        audioEngine.setSpatialMode('4d');
                        notify('4D Concert Hall ON — use headphones!');
                      },
                    },
                    {
                      id: 'slowed',
                      label: 'Slowed+Reverb',
                      sub: '0.85× Dreamy',
                      icon: Moon,
                      tint: '#34d399',
                      active: slowedMode,
                      apply: () => {
                        const next = !slowedMode;
                        setSlowedMode(next);
                        if (audioRef.current) audioEngine.attachElement(audioRef.current);
                        audioEngine.setSlowedReverb(next);
                        notify(next ? 'Slowed + Reverb ON!' : 'Normal speed restored.');
                      },
                    },
                    {
                      id: 'vocal',
                      label: 'Vocal Clear',
                      sub: 'Crisp Lyrics',
                      icon: Mic,
                      tint: '#fb923c',
                      active: eqGains[2] >= 3 && eqGains[3] >= 4 && spatialMode === 'off' && !slowedMode,
                      apply: () => {
                        setSpatialMode('off');
                        setSlowedMode(false);
                        setEqGains([-1, 1, 4, 5, 2]);
                        audioEngine.setSpatialMode('off');
                        audioEngine.setSlowedReverb(false);
                        audioEngine.setEQGains([-1, 1, 4, 5, 2]);
                        notify('Vocal Clarity ON.');
                      },
                    },
                  ].map((fx) => {
                    const Icon = fx.icon;
                    return (
                      <button
                        key={fx.id}
                        type="button"
                        onClick={fx.apply}
                        className="p-3 rounded-2xl vs-surface vs-surface-hover flex items-center gap-2.5 text-left transition-transform active:scale-95"
                        style={{
                          borderColor: fx.active ? fx.tint : undefined,
                          backgroundColor: fx.active ? 'rgba(255, 255, 255, 0.14)' : undefined,
                        }}
                      >
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${fx.tint}22`, color: fx.tint }}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="min-w-0 leading-tight">
                          <span className="block text-xs font-bold truncate" style={{ color: 'var(--vs-text)' }}>
                            {fx.label}
                          </span>
                          <span className="block text-[10.5px] truncate mt-0.5" style={{ color: 'var(--vs-muted)' }}>
                            {fx.sub}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Frosted Stats & Offline Storage Strip + Ambient Sound Controls */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="px-4 py-3 rounded-2xl vs-surface flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 tabular-nums">
                    <HardDrive className="w-3.5 h-3.5" style={{ color: 'var(--vs-muted)' }} />
                    <span style={{ color: 'var(--vs-muted)' }}>Offline:</span>
                    <span className="font-bold" style={{ color: 'var(--vs-accent)' }}>
                      {formatBytes(offlineRecords.reduce((acc, r) => acc + (r.sizeBytes || 0), 0))}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span style={{ color: 'var(--vs-muted)' }}>
                      Played: <strong style={{ color: 'var(--vs-text)' }}>{stats.totalPlays}</strong>
                    </span>
                    <span style={{ color: 'var(--vs-muted)' }}>
                      Time: <strong style={{ color: 'var(--vs-text)' }}>{Math.round(stats.totalMinutes)}m</strong>
                    </span>
                  </div>
                </div>

                <div className="px-4 py-2.5 rounded-2xl vs-surface flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
                  <span className="text-xs font-semibold whitespace-nowrap shrink-0 mr-1" style={{ color: 'var(--vs-muted)' }}>
                    Ambient Mix
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {(
                      [
                        { id: 'rain', label: 'Rain', icon: CloudRain },
                        { id: 'wind', label: 'Wind', icon: Wind },
                        { id: 'lofi', label: 'Lo-Fi', icon: Flame },
                        { id: 'off', label: 'Stop', icon: Square },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = ambientMode === opt.id && opt.id !== 'off';
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setAmbientMode(opt.id);
                            audioEngine.setAmbient(opt.id);
                            notify(opt.id === 'off' ? 'Ambient sound stopped.' : `Ambient ${opt.label} playing.`);
                          }}
                          className="px-2.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 transition-all whitespace-nowrap"
                          style={{
                            backgroundColor: active ? 'var(--vs-accent)' : 'rgba(255,255,255,0.06)',
                            color: active ? 'var(--vs-accent-ink)' : 'var(--vs-text-secondary)',
                            border: '1px solid var(--vs-border)',
                          }}
                        >
                          <Icon className="w-3 h-3" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Recently Played Shelf */}
              {recentTracks.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold tracking-tight" style={{ color: 'var(--vs-text)' }}>
                      Recently Played
                    </h2>
                    <button
                      type="button"
                      onClick={() => setRecentTracks([])}
                      className="text-xs font-medium hover:underline"
                      style={{ color: 'var(--vs-muted)' }}
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2">
                    {recentTracks.slice(0, 10).map((item, idx) => (
                      <button
                        key={`${item.id}-${idx}`}
                        type="button"
                        onClick={() => playFromList(recentTracks, idx)}
                        className="group w-[140px] shrink-0 text-left focus:outline-none"
                      >
                        <Artwork
                          src={item.artwork}
                          alt={item.title}
                          isPlaying={currentTrack?.id === item.id && isPlaying}
                          showEqOverlay={currentTrack?.id === item.id}
                          className="w-[140px] h-[140px] rounded-xl shadow-md"
                        />
                        <div className="text-[13px] font-semibold truncate mt-2 group-hover:underline" style={{ color: 'var(--vs-text)' }}>
                          {item.title}
                        </div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--vs-muted)' }}>
                          {item.artist}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Live Mini Synced Lyric Strip (shows when current song has synced lyrics) */}
              {currentTrack && lyrics.synced.length > 0 && (() => {
                const adj = currentTime + lyricsOffset;
                let idx = -1;
                for (let i = 0; i < lyrics.synced.length; i++) {
                  if (lyrics.synced[i].time <= adj) idx = i;
                  else break;
                }
                const liveLine = idx >= 0 ? lyrics.synced[idx]?.text : lyrics.synced[0]?.text;
                if (!liveLine) return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      setRightPanelTab('lyrics');
                      setRightPanelOpen(true);
                    }}
                    className="w-full px-4 py-3 rounded-2xl vs-surface vs-surface-hover flex items-center gap-3 text-left transition-transform active:scale-[0.99]"
                    style={{ borderColor: 'var(--vs-accent)' }}
                  >
                    <span
                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--vs-accent-soft)', color: 'var(--vs-accent)' }}
                    >
                      <Mic className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--vs-accent)' }}>
                        Live Lyrics · {currentTrack.title}
                      </div>
                      <div className="text-sm font-semibold truncate mt-0.5" style={{ color: 'var(--vs-text)' }}>
                        {liveLine}
                      </div>
                    </div>
                  </button>
                );
              })()}

              {/* Explore All Categories Shelf (Bollywood, Punjabi, Haryanvi, Bhojpuri, South, 90s Gold & more) */}
              <section className="space-y-3">
                <h2 className="text-base font-bold tracking-tight" style={{ color: 'var(--vs-text)' }}>
                  Explore All Music Hubs
                </h2>
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {BROWSE_HUBS.map((hub) => (
                    <button
                      key={hub.label}
                      type="button"
                      onClick={() => {
                        setSearchInput(hub.query);
                        runSearch(hub.query, hub.label);
                      }}
                      className="shrink-0 w-[148px] p-3.5 rounded-2xl vs-surface vs-surface-hover text-left transition-transform active:scale-95"
                      style={{
                        borderColor: feedTitle === hub.label ? hub.tint : undefined,
                        background: `linear-gradient(145deg, ${hub.tint}26 0%, rgba(255,255,255,0.05) 100%)`,
                      }}
                    >
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider"
                        style={{ color: hub.tint }}
                      >
                        {hub.tag}
                      </span>
                      <span
                        className="block text-[13px] font-bold leading-snug mt-1"
                        style={{ color: 'var(--vs-text)' }}
                      >
                        {hub.label}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Primary Tracks Feed */}
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight" style={{ color: 'var(--vs-text)' }}>
                      {feedTitle}
                    </h2>
                    <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--vs-muted)' }}>
                      {feedLoading ? 'Loading tracks...' : `${tracks.length} tracks ready to play`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {sleepMinutesLeft !== null && (
                      <span className="text-xs font-mono-tabular flex items-center gap-1" style={{ color: 'var(--vs-accent)' }}>
                        <Moon className="w-3.5 h-3.5" />
                        {sleepMinutesLeft}m
                      </span>
                    )}
                    {tracks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const name = `${feedTitle.replace(/[“”"]/g, '').slice(0, 22)} Mix`;
                          setPlaylists((prev) => ({
                            ...prev,
                            [name]: tracks.slice(0, 50),
                          }));
                          notify(`Saved “${name}” (${Math.min(50, tracks.length)} songs)!`);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 vs-surface vs-surface-hover whitespace-nowrap"
                        style={{ color: 'var(--vs-accent)' }}
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                        Save Mix
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => (searchInput ? runSearch(searchInput) : refreshMixedFeed())}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 vs-surface vs-surface-hover whitespace-nowrap"
                      style={{ color: 'var(--vs-text-secondary)' }}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${feedLoading ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                  </div>
                </div>

                {feedLoading ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl vs-surface animate-pulse">
                        <div className="w-12 h-12 rounded-lg bg-white/10 shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3.5 w-2/3 rounded bg-white/10" />
                          <div className="h-3 w-1/3 rounded bg-white/5" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : tracks.length === 0 ? (
                  <div className="py-16 text-center rounded-2xl vs-surface space-y-3">
                    <p className="text-sm font-semibold" style={{ color: 'var(--vs-text-secondary)' }}>
                      No tracks matched your query.
                    </p>
                    <button
                      type="button"
                      onClick={refreshMixedFeed}
                      className="px-4 py-2 rounded-lg text-xs font-semibold"
                      style={{ backgroundColor: 'var(--vs-accent)', color: 'var(--vs-accent-ink)' }}
                    >
                      Load Trending Mix
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {tracks.map((track, idx) => {
                      const isCurrent = currentTrack?.id === track.id;
                      const isLiked = likedIds.has(track.id);
                      const isSaved = offlineIds.has(track.id);
                      return (
                        <div
                          key={track.id}
                          className="vs-list-item vs-surface vs-surface-hover group flex items-center gap-3 p-2.5 rounded-xl"
                          style={{
                            background: isCurrent ? 'var(--vs-accent-soft)' : undefined,
                            borderColor: isCurrent ? 'var(--vs-accent)' : undefined,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => playFromList(tracks, idx)}
                            className="flex items-center gap-3 flex-1 min-w-0 text-left focus:outline-none"
                          >
                            <Artwork
                              src={track.artwork}
                              alt={track.title}
                              isPlaying={isCurrent && isPlaying}
                              showEqOverlay={isCurrent}
                              className="w-12 h-12 rounded-lg"
                            />
                            <div className="min-w-0 flex-1">
                              <div
                                className="text-sm font-semibold truncate leading-snug"
                                style={{ color: isCurrent ? 'var(--vs-accent)' : 'var(--vs-text)' }}
                              >
                                {track.title}
                              </div>
                              <div className="text-xs truncate mt-0.5 tabular-nums" style={{ color: 'var(--vs-muted)' }}>
                                {track.artist}
                                {track.year ? ` · ${track.year}` : ''}
                                {track.duration > 0 ? ` · ${formatTime(track.duration)}` : ''}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleLike(track)}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
                              style={{ color: isLiked ? 'var(--vs-accent)' : 'var(--vs-muted)' }}
                              aria-label={isLiked ? 'Unlike' : 'Like'}
                            >
                              <Heart className="w-4 h-4" fill={isLiked ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPlaylistTarget(track)}
                              className="hidden sm:flex min-w-[36px] min-h-[36px] items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
                              style={{ color: 'var(--vs-muted)' }}
                              aria-label="Add to playlist"
                              title="Add to playlist"
                            >
                              <FolderPlus className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveOffline(track)}
                              className="hidden sm:flex min-w-[36px] min-h-[36px] items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
                              style={{ color: isSaved ? 'var(--vs-accent)' : 'var(--vs-muted)' }}
                              aria-label="Save offline"
                              title={isSaved ? 'Saved offline' : 'Save offline'}
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Load More Songs Button (Pagination for unlimited catalog access!) */}
                {!feedLoading && tracks.length > 0 && hasMoreTracks && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={handleLoadMore}
                      disabled={loadingMore}
                      className="px-6 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 vs-glass-btn hover:opacity-90 disabled:opacity-60"
                      style={{ color: 'var(--vs-text)' }}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingMore ? 'animate-spin' : ''}`} />
                      {loadingMore ? 'Loading more songs...' : 'Load More Songs (+40)'}
                    </button>
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'videos' && (
            <VideosView
              apiSources={apiSources}
              onSaveLocalVideo={(file) => {
                saveLocalFileToOffline(file, 'video', ASSETS.videoBanner).then((rec) => {
                  setOfflineRecords((prev) => [rec, ...prev]);
                  notify('Video saved to Offline Library.');
                });
              }}
              onNotify={notify}
              onPauseAudio={() => {
                desiredPlayingRef.current = false;
                audioRef.current?.pause();
                setIsPlaying(false);
              }}
            />
          )}

          {activeTab === 'movies' && (
            <MoviesView
              movieMeta={movieMeta}
              onUpdateMeta={(id, patch) => {
                setMovieMeta((prev) => ({
                  ...prev,
                  [id]: {
                    status: patch.status ?? prev[id]?.status ?? 'none',
                    rating: patch.rating ?? prev[id]?.rating ?? 0,
                  },
                }));
              }}
              onImportMeta={(imported) => setMovieMeta((prev) => ({ ...prev, ...imported }))}
              onNotify={notify}
            />
          )}

          {activeTab === 'offline' && (
            <OfflineView
              records={offlineRecords}
              currentTrackId={currentTrack?.id}
              isPlaying={isPlaying}
              onPlayAudio={playOfflineRecord}
              onDelete={handleDeleteOffline}
              onAddLocalFiles={handleAddLocalFiles}
            />
          )}

          {activeTab === 'playlists' && (
            <PlaylistsView
              likedTracks={likedTracks}
              playlists={playlists}
              currentTrackId={currentTrack?.id}
              isPlaying={isPlaying}
              onPlayQueue={playFromList}
              onCreatePlaylist={(name) => {
                setPlaylists((prev) => (prev[name] ? prev : { ...prev, [name]: [] }));
                notify(`Playlist “${name}” created.`);
              }}
              onDeletePlaylist={(name) => {
                setPlaylists((prev) => {
                  const next = { ...prev };
                  delete next[name];
                  return next;
                });
                notify(`Deleted “${name}”.`);
              }}
              onRemoveTrackFromPlaylist={(plName, trackId) => {
                setPlaylists((prev) => ({
                  ...prev,
                  [plName]: (prev[plName] || []).filter((t) => t.id !== trackId),
                }));
              }}
              onImportPlaylists={(imported) => setPlaylists((prev) => ({ ...prev, ...imported }))}
              onToggleLike={toggleLike}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 vs-bottom-nav vs-safe-bottom px-2"
        style={{ borderTop: '1px solid var(--vs-border)' }}
        aria-label="Mobile navigation"
      >
      <div className="h-[62px] grid grid-cols-4 items-center">
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[48px] focus:outline-none"
              style={{ color: active ? 'var(--vs-accent)' : 'var(--vs-muted)' }}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </div>
      </nav>

      {/* Bottom Persistent Player (Desktop bar + Mobile mini player) */}
      <BottomPlayer
        track={currentTrack}
        isPlaying={isPlaying}
        isLoading={isAudioLoading}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        isMuted={isMuted}
        shuffle={shuffle}
        repeat={repeat}
        isLiked={currentTrack ? likedIds.has(currentTrack.id) : false}
        rightPanelOpen={rightPanelOpen}
        onTogglePlay={togglePlay}
        onNext={handleNext}
        onPrev={handlePrev}
        onSeek={handleSeek}
        onVolumeChange={(v) => {
          setVolume(v);
          if (v > 0 && isMuted) setIsMuted(false);
        }}
        onToggleMute={() => setIsMuted((m) => !m)}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onCycleRepeat={() =>
          setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
        }
        onToggleLike={() => currentTrack && toggleLike(currentTrack)}
        onOpenFullPlayer={() => setFullPlayerOpen(true)}
        onToggleRightPanel={() => {
          setRightPanelTab('queue');
          setRightPanelOpen((o) => !o);
        }}
        onOpenEQ={() => setEqModalOpen(true)}
        onOpenCarMode={() => setCarModeOpen(true)}
      />

      {/* Right Queue / Lyrics Drawer */}
      <QueueLyricsDrawer
        isOpen={rightPanelOpen}
        initialTab={rightPanelTab}
        queue={queue}
        currentIndex={currentIndex}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        lyrics={lyrics}
        lyricsLoading={lyricsLoading}
        lyricsOffset={lyricsOffset}
        onChangeLyricsOffset={(d) => setLyricsOffset((o) => Math.round((o + d) * 10) / 10)}
        onSeek={handleSeek}
        onPlayIndex={(idx) => playFromList(queue, idx)}
        onMoveItem={(from, to) => {
          if (to < 0 || to >= queue.length) return;
          setQueue((prev) => {
            const copy = [...prev];
            const [moved] = copy.splice(from, 1);
            copy.splice(to, 0, moved);
            return copy;
          });
          if (from === currentIndex) setCurrentIndex(to);
          else if (from < currentIndex && to >= currentIndex) setCurrentIndex((i) => i - 1);
          else if (from > currentIndex && to <= currentIndex) setCurrentIndex((i) => i + 1);
        }}
        onRemoveItem={(idx) => {
          setQueue((prev) => prev.filter((_, i) => i !== idx));
          if (idx < currentIndex) setCurrentIndex((i) => i - 1);
        }}
        onClose={() => setRightPanelOpen(false)}
      />

      {/* Full Screen Player Modal */}
      <FullPlayerModal
        isOpen={fullPlayerOpen}
        track={currentTrack}
        theme={theme}
        isPlaying={isPlaying}
        isLoading={isAudioLoading}
        currentTime={currentTime}
        duration={duration}
        shuffle={shuffle}
        repeat={repeat}
        isLiked={currentTrack ? likedIds.has(currentTrack.id) : false}
        isOfflineSaved={currentTrack ? offlineIds.has(currentTrack.id) : false}
        isPinned={currentTrack ? pinnedTrack?.id === currentTrack.id : false}
        playbackRate={slowedMode ? 0.85 : playbackRate}
        spatialMode={spatialMode}
        slowedMode={slowedMode}
        sleepMinutesLeft={sleepMinutesLeft}
        abLoop={abLoop}
        lyrics={lyrics}
        lyricsLoading={lyricsLoading}
        lyricsOffset={lyricsOffset}
        songNote={currentTrack ? songNotes[currentTrack.id] || '' : ''}
        onSaveSongNote={(note) => {
          if (!currentTrack) return;
          setSongNotes((prev) => ({ ...prev, [currentTrack.id]: note }));
          notify('Note saved.');
        }}
        onChangeLyricsOffset={(d) => setLyricsOffset((o) => Math.round((o + d) * 10) / 10)}
        onClose={() => setFullPlayerOpen(false)}
        onTogglePlay={togglePlay}
        onNext={handleNext}
        onPrev={handlePrev}
        onSeek={handleSeek}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onCycleRepeat={() =>
          setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
        }
        onToggleLike={() => currentTrack && toggleLike(currentTrack)}
        onSaveOffline={() => currentTrack && handleSaveOffline(currentTrack)}
        onAddToPlaylist={() => currentTrack && setPlaylistTarget(currentTrack)}
        onTogglePin={() => {
          if (!currentTrack) return;
          if (pinnedTrack?.id === currentTrack.id) {
            setPinnedTrack(null);
            notify('Track unpinned.');
          } else {
            setPinnedTrack(currentTrack);
            notify('Track pinned to top.');
          }
        }}
        onShare={handleShareTrack}
        onOpenQR={() => setPosterModalOpen(true)}
        onOpenEQ={() => setEqModalOpen(true)}
        onCycleSpeed={cycleSpeed}
        onSetSpatialMode={(mode) => {
          setSpatialMode(mode);
          if (audioRef.current) {
            audioEngine.attachElement(audioRef.current);
          }
          audioEngine.setSpatialMode(mode);
          notify(
            mode === '8d'
              ? '8D 360° Spatial Audio ON (use headphones!).'
              : mode === '4d'
              ? '4D Concert Hall Audio ON (use headphones!).'
              : 'Spatial audio turned off.'
          );
        }}
        onToggleSlowed={() => setSlowedMode((s) => !s)}
        onCycleSleepTimer={cycleSleepTimer}
        onCycleABLoop={cycleABLoop}
        onStartArtistRadio={() => {
          if (!currentTrack) return;
          const artist = currentTrack.artist.split(',')[0].trim();
          setFullPlayerOpen(false);
          setSearchInput(artist);
          runSearch(artist, `${artist} Radio`);
        }}
        playerBgCss={
          playerBgPreset !== 'default'
            ? VIP_PLAYER_BACKGROUNDS.find((b) => b.id === playerBgPreset && hasTier(b.requiredTier))?.css
            : undefined
        }
        customAlbumArt={customAlbumArt}
        karaokeMode={karaokeMode}
      />

      {/* Studio Modals */}
      <EqualizerModal
        isOpen={eqModalOpen}
        eqGains={eqGains}
        ambientMode={ambientMode}
        quality={quality}
        spatialMode={spatialMode}
        onSetGain={(idx, val) => {
          setEqGains((prev) => {
            const next = [...prev] as [number, number, number, number, number];
            next[idx] = val;
            return next;
          });
        }}
        onApplyPreset={(gains) => setEqGains([...gains] as [number, number, number, number, number])}
        onSetAmbient={(mode) => {
          setAmbientMode(mode);
          audioEngine.setAmbient(mode);
          notify(mode === 'off' ? 'Ambient sound off.' : `Ambient ${mode} playing.`);
        }}
        onSetQuality={(q) => {
          setQuality(q);
          notify(`Preferred quality set to ${q} kbps.`);
        }}
        onSetSpatialMode={(mode) => {
          setSpatialMode(mode);
          if (audioRef.current) {
            audioEngine.attachElement(audioRef.current);
          }
          audioEngine.setSpatialMode(mode);
          notify(
            mode === '8d'
              ? '8D 360° Spatial Audio ON (use headphones!).'
              : mode === '4d'
              ? '4D Concert Hall Audio ON (use headphones!).'
              : 'Spatial audio turned off.'
          );
        }}
        onClose={() => setEqModalOpen(false)}
      />

      <ThemeModal
        isOpen={themeModalOpen}
        activeThemeId={theme.id}
        onSelectTheme={(t) => {
          setThemeId(t.id);
          notify(`Theme switched to ${t.name}.`);
        }}
        onClose={() => setThemeModalOpen(false)}
      />

      <ApiManagerModal
        isOpen={apiModalOpen}
        sources={apiSources}
        onAddSource={(name, urlTemplate, kind) => {
          setApiSources((prev) => [
            ...prev,
            {
              id: `custom-${Date.now()}`,
              name,
              urlTemplate,
              kind,
              enabled: true,
              isPrimary: false,
            },
          ]);
          notify(`Added API source: ${name}`);
        }}
        onToggleSource={(id) => {
          setApiSources((prev) =>
            prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s))
          );
        }}
        onSetPrimary={(id, kind) => {
          setApiSources((prev) =>
            prev.map((s) =>
              s.kind === kind ? { ...s, isPrimary: s.id === id, enabled: s.id === id ? true : s.enabled } : s
            )
          );
        }}
        onRemoveSource={(id) => {
          setApiSources((prev) => prev.filter((s) => s.id !== id));
        }}
        onResetDefaults={() => {
          setApiSources(DEFAULT_API_SOURCES);
          notify('Default streaming APIs restored.');
        }}
        onClose={() => setApiModalOpen(false)}
      />

      <AddToPlaylistModal
        track={playlistTarget}
        playlists={playlists}
        onAdd={(plName, track) => {
          setPlaylists((prev) => {
            const existing = prev[plName] || [];
            if (existing.some((t) => t.id === track.id)) return prev;
            return { ...prev, [plName]: [...existing, track] };
          });
          notify(`Added to “${plName}”.`);
        }}
        onCreateAndAdd={(plName, track) => {
          setPlaylists((prev) => ({
            ...prev,
            [plName]: [...(prev[plName] || []).filter((t) => t.id !== track.id), track],
          }));
          notify(`Created “${plName}” and added song.`);
        }}
        onClose={() => setPlaylistTarget(null)}
      />

      <CreatorModal isOpen={creatorModalOpen} onClose={() => setCreatorModalOpen(false)} />

      <StatsModal
        isOpen={statsModalOpen}
        stats={stats}
        likedCount={likedTracks.length}
        offlineCount={offlineRecords.length}
        onClose={() => setStatsModalOpen(false)}
      />

      <SharePosterModal
        isOpen={posterModalOpen}
        track={currentTrack}
        theme={theme}
        onClose={() => setPosterModalOpen(false)}
        onNotify={notify}
      />

      <CarModeModal
        isOpen={carModeOpen}
        track={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        onTogglePlay={togglePlay}
        onNext={handleNext}
        onPrev={handlePrev}
        onClose={() => setCarModeOpen(false)}
      />

      <VipDashboard
        open={vipOpen}
        onClose={() => setVipOpen(false)}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        stats={stats}
        audioQuality={quality}
        onAudioQualityChange={(q) => {
          setQuality(q);
          notify(`Stream quality set to ${q} kbps`);
        }}
        apiSources={apiSources}
        spatialMode={spatialMode}
        onSpatialChange={(m) => {
          setSpatialMode(m);
          if (audioRef.current) audioEngine.attachElement(audioRef.current);
          audioEngine.setSpatialMode(m);
        }}
        slowedReverb={slowedMode}
        onSlowedReverbChange={(v) => setSlowedMode(v)}
        karaokeMode={karaokeMode}
        onKaraokeChange={setKaraokeMode}
        crossfadeSec={crossfadeSec}
        onCrossfadeChange={setCrossfadeSec}
        gapless={gapless}
        onGaplessChange={setGapless}
        activeThemeId={theme.id}
        onSelectTheme={(id) => {
          setThemeId(id);
          notify('VIP Theme applied!');
        }}
        playerBgPreset={playerBgPreset}
        onSelectPlayerBg={setPlayerBgPreset}
        customAppIcon={customAppIcon}
        onSelectAppIcon={setCustomAppIcon}
        customAlbumArt={customAlbumArt}
        onCustomAlbumArtChange={setCustomAlbumArt}
        sleepMinutes={sleepMinutesLeft || 0}
        onSetSleepTimer={(mins) => {
          if (mins <= 0) {
            setSleepEndAt(null);
            notify('Sleep timer turned off.');
          } else {
            setSleepEndAt(Date.now() + mins * 60 * 1000);
            notify(`Sleep timer set for ${mins} min.`);
          }
        }}
        onPlayQuery={(q) => {
          setActiveTab('music');
          setSearchInput(q);
          runSearch(q, q);
        }}
        onPlayTrack={(track, queueList) => {
          const list = queueList && queueList.length ? queueList : [track];
          const idx = Math.max(0, list.findIndex((t) => t.id === track.id));
          setQueue(list);
          setCurrentIndex(idx);
          playTrackNow(track);
        }}
        onApplyDjFx={(fx, cf) => {
          if (audioRef.current) audioEngine.attachElement(audioRef.current);
          const f = fx.toLowerCase();
          if (f === '8d') {
            setSpatialMode('8d');
            setSlowedMode(false);
            audioEngine.setSpatialMode('8d');
          } else if (f === '4d') {
            setSpatialMode('4d');
            setSlowedMode(false);
            audioEngine.setSpatialMode('4d');
          } else if (f === 'slowed') {
            setSpatialMode('off');
            setSlowedMode(true);
            audioEngine.setSpatialMode('off');
          } else if (f === 'bass') {
            setSpatialMode('off');
            setSlowedMode(false);
            audioEngine.setSpatialMode('off');
            audioEngine.setBassBoostDb(5);
          } else {
            setSpatialMode('off');
            setSlowedMode(false);
            audioEngine.setSpatialMode('off');
          }
          if (cf >= 0 && cf <= 12) setCrossfadeSec(cf);
          notify(`AI DJ tuned sound: ${fx.toUpperCase()} + ${cf}s crossfade`);
        }}
      />

      {/* Toast */}
      {toast && (
        <div
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full text-xs font-semibold shadow-2xl pointer-events-none whitespace-nowrap"
          style={{
            backgroundColor: 'var(--vs-surface-solid)',
            color: 'var(--vs-text)',
            border: '1px solid var(--vs-border-strong)',
          }}
          role="status"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

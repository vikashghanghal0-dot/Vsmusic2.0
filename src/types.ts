export type TabId = 'music' | 'videos' | 'movies' | 'offline' | 'playlists';

export type LanguageId =
  | 'all'
  | 'hindi'
  | 'punjabi'
  | 'haryanvi'
  | 'bhojpuri'
  | 'english'
  | 'bhajan';

export type AudioQuality = '320' | '160' | '96';

export type RepeatMode = 'off' | 'all' | 'one';

export type AmbientMode = 'off' | 'rain' | 'wind' | 'lofi';

export type SpatialMode = 'off' | '4d' | '8d';

export type MovieCategory = 'bollywood' | 'south' | 'old';

export type MovieWatchStatus = 'none' | 'plan' | 'watching' | 'watched';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  year?: string;
  duration: number; // seconds
  language?: string;
  artwork: string;
  streamUrl: string;
  streamUrls?: Record<AudioQuality, string>;
  source: 'jiosaavn' | 'audius' | 'itunes' | 'local' | 'custom';
  isOffline?: boolean;
  mediaType?: 'audio' | 'video';
  mimeType?: string;
  addedAt?: number;
}

export interface VideoItem {
  id: string;
  title: string;
  channel: string;
  duration: number;
  thumbnail: string;
  source: 'dailymotion' | 'youtube' | 'local';
  embedUrl?: string;
  externalUrl?: string;
  localBlobUrl?: string;
}

export interface MovieItem {
  id: string;
  title: string;
  year: string;
  category: MovieCategory;
  genre: string;
  language: string;
  director: string;
  synopsis: string;
  runtime: string;
}

export interface MovieMeta {
  status: MovieWatchStatus;
  rating: number; // 0 to 5
}

export type MovieMetaMap = Record<string, MovieMeta>;

export interface LyricLine {
  time: number; // seconds
  text: string;
}

export interface ThemeConfig {
  id: string;
  name: string;
  isLight: boolean;
  bg: string;
  bgElevated: string;
  surface: string;
  surfaceHover: string;
  surfaceSolid: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  muted: string;
  accent: string;
  accentInk: string;
  accent2: string;
  accentSoft: string;
  glow1: string;
  glow2: string;
  glow3: string;
  chrome: string;
}

export interface ApiSource {
  id: string;
  name: string;
  urlTemplate: string;
  enabled: boolean;
  isPrimary?: boolean;
  kind: 'music' | 'video';
  builtin?: boolean;
}

export interface EQPreset {
  id: string;
  name: string;
  gains: [number, number, number, number, number];
}

export type PlaylistMap = Record<string, Track[]>;

export interface ListeningStats {
  totalPlays: number;
  totalMinutes: number;
  artistPlays: Record<string, number>;
  trackPlays: Record<string, { title: string; artist: string; count: number }>;
}

export interface OfflineRecord extends Track {
  blob: Blob;
  sizeBytes: number;
}

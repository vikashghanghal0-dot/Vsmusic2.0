import { ASSETS, MIXED_FEED_QUERIES } from '../constants';
import type { ApiSource, AudioQuality, LyricLine, Track, VideoItem } from '../types';

function decodeHtml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res;
  } finally {
    clearTimeout(id);
  }
}

export function normalizeTrackKey(t: Track): string {
  const title = t.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 28);
  const artist = t.artist.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18);
  return `${title}_${artist}`;
}

export function deduplicateTracks(list: Track[]): Track[] {
  const seen = new Set<string>();
  const out: Track[] = [];
  for (const t of list) {
    if (!t.streamUrl) continue;
    const key = normalizeTrackKey(t);
    if (seen.has(key) || seen.has(t.id)) continue;
    seen.add(key);
    seen.add(t.id);
    out.push(t);
  }
  return out;
}

function mapJioSaavnResults(items: unknown[], preferredQuality: AudioQuality): Track[] {
  const tracks: Track[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const s = raw as Record<string, unknown>;
    const downloadArr = Array.isArray(s.downloadUrl) ? (s.downloadUrl as Array<{ quality?: string; url?: string; link?: string }>) : [];
    if (!downloadArr.length) continue;

    const findUrl = (q: string) =>
      downloadArr.find((d) => String(d.quality || '').includes(q))?.url ||
      downloadArr.find((d) => String(d.quality || '').includes(q))?.link ||
      '';

    const url320 = findUrl('320') || findUrl('160') || findUrl('96') || downloadArr[downloadArr.length - 1]?.url || downloadArr[downloadArr.length - 1]?.link || '';
    const url160 = findUrl('160') || findUrl('96') || url320;
    const url96 = findUrl('96') || url160;
    const streamUrls: Record<AudioQuality, string> = {
      '320': url320,
      '160': url160,
      '96': url96,
    };
    const streamUrl = streamUrls[preferredQuality] || url320;
    if (!streamUrl) continue;

    const imgs = Array.isArray(s.image) ? (s.image as Array<{ quality?: string; url?: string; link?: string }>) : [];
    const artwork =
      imgs.find((i) => String(i.quality || '').includes('500'))?.url ||
      imgs.find((i) => String(i.quality || '').includes('500'))?.link ||
      imgs[imgs.length - 1]?.url ||
      imgs[imgs.length - 1]?.link ||
      ASSETS.defaultCover;

    let artist = 'Unknown Artist';
    const artistsObj = s.artists as { primary?: Array<{ name?: string }> } | undefined;
    if (artistsObj?.primary && Array.isArray(artistsObj.primary) && artistsObj.primary.length) {
      artist = artistsObj.primary
        .map((a) => decodeHtml(a.name || ''))
        .filter(Boolean)
        .slice(0, 3)
        .join(', ');
    } else if (typeof s.primaryArtists === 'string' && s.primaryArtists) {
      artist = decodeHtml(s.primaryArtists);
    }

    const albumObj = s.album as { name?: string } | string | undefined;
    const album = typeof albumObj === 'string' ? decodeHtml(albumObj) : decodeHtml(albumObj?.name || '');

    tracks.push({
      id: `js-${String(s.id || Math.random().toString(36).slice(2))}`,
      title: decodeHtml(String(s.name || s.title || 'Untitled Track')),
      artist,
      album,
      year: s.year ? String(s.year) : undefined,
      duration: Number(s.duration) || 0,
      language: s.language ? String(s.language) : undefined,
      artwork,
      streamUrl,
      streamUrls,
      source: 'jiosaavn',
    });
  }
  return tracks;
}

function mapAudiusResults(items: unknown[]): Track[] {
  const tracks: Track[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const s = raw as Record<string, unknown>;
    const id = String(s.id || '');
    if (!id) continue;
    const artObj = s.artwork as Record<string, string> | undefined;
    const userObj = s.user as { name?: string } | undefined;
    tracks.push({
      id: `au-${id}`,
      title: decodeHtml(String(s.title || 'Untitled Track')),
      artist: decodeHtml(userObj?.name || 'Audius Artist'),
      duration: Number(s.duration) || 0,
      artwork: artObj?.['480x480'] || artObj?.['150x150'] || ASSETS.defaultCover,
      streamUrl: `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(id)}/stream?app_name=vsmusic`,
      source: 'audius',
    });
  }
  return tracks;
}

function mapItunesResults(items: unknown[]): Track[] {
  const tracks: Track[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const s = raw as Record<string, unknown>;
    const previewUrl = String(s.previewUrl || '');
    if (!previewUrl) continue;
    const art100 = String(s.artworkUrl100 || '');
    tracks.push({
      id: `it-${String(s.trackId || Math.random().toString(36).slice(2))}`,
      title: decodeHtml(String(s.trackName || 'Untitled Track')),
      artist: decodeHtml(String(s.artistName || 'Unknown Artist')),
      album: decodeHtml(String(s.collectionName || '')),
      year: s.releaseDate ? String(s.releaseDate).slice(0, 4) : undefined,
      duration: Math.round((Number(s.trackTimeMillis) || 30000) / 1000),
      artwork: art100 ? art100.replace('100x100bb', '600x600bb') : ASSETS.defaultCover,
      streamUrl: previewUrl,
      source: 'itunes',
    });
  }
  return tracks;
}

export async function searchTracks(
  query: string,
  apiSources: ApiSource[],
  quality: AudioQuality = '320',
  page = 1
): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const encoded = encodeURIComponent(trimmed);

  const musicSources = apiSources
    .filter((s) => s.kind === 'music' && s.enabled)
    .sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0));

  const collected: Track[] = [];

  for (const src of musicSources) {
    try {
      let url = src.urlTemplate.replace('{q}', encoded);
      // Append pagination for JioSaavn so users can load hundreds of songs per search!
      if (src.id === 'jiosaavn-primary' || url.includes('jiosaavn')) {
        if (!url.includes('page=')) {
          url += `${url.includes('?') ? '&' : '?'}page=${page}`;
        }
        if (url.includes('limit=20')) {
          url = url.replace('limit=20', 'limit=40');
        }
      } else if (page > 1) {
        // Audius/iTunes fallback endpoints are only queried on page 1
        continue;
      }

      const res = await fetchWithTimeout(url, 8500);
      if (!res.ok) continue;
      const json = await res.json();

      // JioSaavn schema
      if (json?.data?.results && Array.isArray(json.data.results)) {
        const mapped = mapJioSaavnResults(json.data.results, quality);
        collected.push(...mapped);
        // Stop early only when primary returns a rich set of matches
        if (collected.length >= 16) return deduplicateTracks(collected);
        continue;
      }
      // Audius schema
      if (Array.isArray(json?.data) && json.data.some((d: Record<string, unknown>) => d && 'track_id' in d)) {
        const mapped = mapAudiusResults(json.data);
        collected.push(...mapped);
        if (collected.length >= 16) return deduplicateTracks(collected);
        continue;
      }
      // iTunes schema
      if (Array.isArray(json?.results)) {
        const mapped = mapItunesResults(json.results);
        collected.push(...mapped);
        if (collected.length >= 16) return deduplicateTracks(collected);
        continue;
      }
      // Generic custom API returning array of results
      const genericArr = Array.isArray(json) ? json : json?.songs || json?.tracks || json?.data;
      if (Array.isArray(genericArr)) {
        const saavnLike = mapJioSaavnResults(genericArr, quality);
        if (saavnLike.length) {
          collected.push(...saavnLike);
          if (collected.length >= 16) return deduplicateTracks(collected);
          continue;
        }
        const mappedCustom: Track[] = genericArr
          .filter((item: Record<string, unknown>) => item && (item.url || item.streamUrl || item.audio))
          .map((item: Record<string, unknown>, idx: number) => ({
            id: `cu-${src.id}-${idx}-${String(item.id || '')}`,
            title: decodeHtml(String(item.title || item.name || 'Track')),
            artist: decodeHtml(String(item.artist || item.primaryArtists || 'Artist')),
            duration: Number(item.duration) || 0,
            artwork: String(item.artwork || item.thumbnail || ASSETS.defaultCover),
            streamUrl: String(item.streamUrl || item.url || item.audio || ''),
            source: 'custom',
          }));
        collected.push(...mappedCustom);
        if (collected.length >= 16) return deduplicateTracks(collected);
      }
    } catch {
      // Try next configured API source
    }
  }
  return deduplicateTracks(collected);
}

export async function loadMixedFeed(
  apiSources: ApiSource[],
  quality: AudioQuality = '320'
): Promise<Track[]> {
  // Fetch 6 diverse regional + global categories so the home feed feels huge & fresh
  const picks = MIXED_FEED_QUERIES.slice(0, 6);
  const batches = await Promise.all(
    picks.map((q) => searchTracks(q, apiSources, quality, 1).catch(() => []))
  );
  // Interleave results across categories for rich variety
  const interleaved: Track[] = [];
  const maxLen = Math.max(...batches.map((b) => b.length), 0);
  for (let i = 0; i < maxLen; i++) {
    for (const batch of batches) {
      if (batch[i]) interleaved.push(batch[i]);
    }
  }
  return deduplicateTracks(interleaved);
}

export async function searchMusicVideos(
  query: string,
  apiSources: ApiSource[]
): Promise<VideoItem[]> {
  const trimmed = query.trim() || 'Bollywood official music video';
  const encoded = encodeURIComponent(trimmed);
  const videoSources = apiSources.filter((s) => s.kind === 'video' && s.enabled);

  for (const src of videoSources) {
    try {
      const url = src.urlTemplate.replace('{q}', encoded);
      const res = await fetchWithTimeout(url, 8000);
      if (!res.ok) continue;
      const json = await res.json();
      const list = Array.isArray(json?.list) ? json.list : [];
      if (list.length) {
        return list.map((v: Record<string, unknown>) => ({
          id: `dm-${String(v.id)}`,
          title: decodeHtml(String(v.title || 'Music Video')),
          channel: decodeHtml(String(v['owner.screenname'] || 'Channel')),
          duration: Number(v.duration) || 0,
          thumbnail: String(v.thumbnail_480_url || v.thumbnail_240_url || ASSETS.videoBanner),
          source: 'dailymotion' as const,
          embedUrl: `https://www.dailymotion.com/embed/video/${String(v.id)}?autoplay=1`,
          externalUrl: `https://www.dailymotion.com/video/${String(v.id)}`,
        }));
      }
    } catch {
      // continue to next source
    }
  }
  return [];
}

export function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /[?&]v=([a-zA-Z0-9_-]{11})/,
  ];
  for (const p of patterns) {
    const m = trimmed.match(p);
    if (m?.[1]) return m[1];
  }
  return null;
}

export function parseSyncedLyrics(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)/;
  for (const rawLine of lrc.split(/\r?\n/)) {
    const match = rawLine.match(regex);
    if (match) {
      const min = Number(match[1]);
      const sec = Number(match[2]);
      const ms = match[3] ? Number(match[3].padEnd(3, '0')) : 0;
      const text = match[4].trim();
      if (text) {
        lines.push({ time: min * 60 + sec + ms / 1000, text });
      }
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

export async function fetchLyrics(
  track: Track
): Promise<{ synced: LyricLine[]; plain: string; source: string }> {
  const cleanTitle = track.title.replace(/\(.*?\)|\[.*?\]/g, '').trim();
  const primaryArtist = track.artist.split(',')[0].trim();

  try {
    const res = await fetchWithTimeout(
      `https://lrclib.net/api/get?track_name=${encodeURIComponent(cleanTitle)}&artist_name=${encodeURIComponent(primaryArtist)}`,
      7000
    );
    if (res.ok) {
      const data = await res.json();
      if (data?.syncedLyrics) {
        return { synced: parseSyncedLyrics(data.syncedLyrics), plain: data.plainLyrics || '', source: 'LRCLIB Synced' };
      }
      if (data?.plainLyrics) {
        return { synced: [], plain: data.plainLyrics, source: 'LRCLIB' };
      }
    }
  } catch {
    // Fallback to search endpoint
  }

  try {
    const q = encodeURIComponent(`${cleanTitle} ${primaryArtist}`);
    const res = await fetchWithTimeout(`https://lrclib.net/api/search?q=${q}`, 7000);
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list) && list.length) {
        const syncedMatch = list.find((item) => item?.syncedLyrics) || list[0];
        if (syncedMatch?.syncedLyrics) {
          return {
            synced: parseSyncedLyrics(syncedMatch.syncedLyrics),
            plain: syncedMatch.plainLyrics || '',
            source: 'LRCLIB Synced',
          };
        }
        if (syncedMatch?.plainLyrics) {
          return { synced: [], plain: syncedMatch.plainLyrics, source: 'LRCLIB' };
        }
      }
    }
  } catch {
    // Ignore
  }

  return { synced: [], plain: '', source: '' };
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

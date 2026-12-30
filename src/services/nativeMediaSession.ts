import { MediaSession } from '@capgo/capacitor-media-session';
import { ASSETS } from '../constants';
import type { Track } from '../types';

function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

function resolveAbsoluteArtwork(src?: string): string {
  const chosen = src || ASSETS.appIcon;
  if (/^https?:\/\//i.test(chosen)) return chosen;
  if (typeof window !== 'undefined' && chosen.startsWith('/')) {
    return `${window.location.origin}${chosen}`;
  }
  return chosen;
}

function detectMimeType(url: string): string {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

let lastMetadataPayload: {
  title: string;
  artist: string;
  album: string;
  artwork: Array<{ src: string; sizes: string; type: string }>;
} | null = null;
let nativeResyncTimer: number | null = null;

export function updateMediaMetadata(track: Track): void {
  const artworkUrl = resolveAbsoluteArtwork(track.artwork);
  const type = detectMimeType(artworkUrl);
  const metadata = {
    title: track.title || 'Vs Music',
    artist: track.artist || 'Vs Music',
    album: track.album || 'Vs Music',
    artwork: [
      { src: artworkUrl, sizes: '256x256', type },
    ],
  };
  lastMetadataPayload = metadata;

  if (isNativeApp()) {
    // Use ONLY the native Android MediaSessionService inside the APK so WebView
    // never creates a second competing MediaSession that hides the notification.
    MediaSession.setMetadata(metadata).catch(() => {});
    return;
  }

  MediaSession.setMetadata(metadata).catch(() => {});
  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata(metadata);
    } catch {
      // ignore unsupported
    }
  }
}

export function updateMediaPlaybackState(state: 'playing' | 'paused' | 'none'): void {
  if (nativeResyncTimer !== null) {
    window.clearTimeout(nativeResyncTimer);
    nativeResyncTimer = null;
  }

  MediaSession.setPlaybackState({ playbackState: state }).catch(() => {});

  if (isNativeApp()) {
    // Re-send metadata shortly after starting foreground service so title, artist
    // and cover always land even if the first call raced bindService().
    if (state === 'playing' && lastMetadataPayload) {
      const snap = lastMetadataPayload;
      nativeResyncTimer = window.setTimeout(() => {
        nativeResyncTimer = null;
        MediaSession.setMetadata(snap).catch(() => {});
        MediaSession.setPlaybackState({ playbackState: 'playing' }).catch(() => {});
      }, 650);
    }
    return;
  }

  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // ignore
    }
  }
}

export function updateMediaPositionState(
  duration: number,
  position: number,
  playbackRate = 1
): void {
  if (!Number.isFinite(duration) || duration <= 0) return;
  const clampedPos = Math.max(0, Math.min(duration, Number.isFinite(position) ? position : 0));
  const payload = {
    duration,
    position: clampedPos,
    playbackRate: playbackRate > 0 ? playbackRate : 1,
  };
  MediaSession.setPositionState(payload).catch(() => {});

  if (isNativeApp()) return;

  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    try {
      navigator.mediaSession.setPositionState(payload);
    } catch {
      // ignore
    }
  }
}

export interface MediaActionCallbacks {
  onPlay: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeekTo: (time: number) => void;
  onSeekBackward?: (offset: number) => void;
  onSeekForward?: (offset: number) => void;
  onStop: () => void;
}

export function registerMediaActionHandlers(cb: MediaActionCallbacks): void {
  const native = isNativeApp();
  const safeSet = (
    action:
      | 'play'
      | 'pause'
      | 'nexttrack'
      | 'previoustrack'
      | 'seekto'
      | 'seekbackward'
      | 'seekforward'
      | 'stop',
    handler: (details: { seekTime?: number | null; seekOffset?: number | null }) => void
  ) => {
    MediaSession.setActionHandler({ action }, handler).catch(() => {
      if (!native && typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        try {
          navigator.mediaSession.setActionHandler(action, handler as MediaSessionActionHandler);
        } catch {
          // ignore
        }
      }
    });
  };

  safeSet('play', () => cb.onPlay());
  safeSet('pause', () => cb.onPause());
  safeSet('nexttrack', () => cb.onNext());
  safeSet('previoustrack', () => cb.onPrev());
  safeSet('stop', () => cb.onStop());
  safeSet('seekto', (details) => {
    if (typeof details.seekTime === 'number' && Number.isFinite(details.seekTime)) {
      cb.onSeekTo(details.seekTime);
    }
  });
  if (cb.onSeekBackward) {
    safeSet('seekbackward', (details) => {
      cb.onSeekBackward?.(typeof details.seekOffset === 'number' ? details.seekOffset : 10);
    });
  }
  if (cb.onSeekForward) {
    safeSet('seekforward', (details) => {
      cb.onSeekForward?.(typeof details.seekOffset === 'number' ? details.seekOffset : 10);
    });
  }
}

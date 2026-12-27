import { MediaSession } from '@capgo/capacitor-media-session';
import { ASSETS } from '../constants';
import type { Track } from '../types';

function resolveAbsoluteArtwork(src?: string): string {
  const chosen = src || ASSETS.appIcon;
  if (/^https?:\/\//i.test(chosen)) return chosen;
  if (typeof window !== 'undefined' && chosen.startsWith('/')) {
    return `${window.location.origin}${chosen}`;
  }
  return chosen;
}

export function updateMediaMetadata(track: Track): void {
  const artworkUrl = resolveAbsoluteArtwork(track.artwork);
  const metadata = {
    title: track.title,
    artist: track.artist,
    album: track.album || 'Vs Music',
    artwork: [
      {
        src: artworkUrl,
        sizes: '512x512',
        type: artworkUrl.endsWith('.png') ? 'image/png' : 'image/jpeg',
      },
    ],
  };

  MediaSession.setMetadata(metadata).catch(() => {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata(metadata);
      } catch {
        // ignore unsupported
      }
    }
  });
}

export function updateMediaPlaybackState(state: 'playing' | 'paused' | 'none'): void {
  MediaSession.setPlaybackState({ playbackState: state }).catch(() => {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = state;
      } catch {
        // ignore
      }
    }
  });
}

export function updateMediaPositionState(
  duration: number,
  position: number,
  playbackRate = 1
): void {
  if (!Number.isFinite(duration) || duration <= 0) return;
  const clampedPos = Math.max(0, Math.min(duration, Number.isFinite(position) ? position : 0));
  MediaSession.setPositionState({
    duration,
    position: clampedPos,
    playbackRate: playbackRate > 0 ? playbackRate : 1,
  }).catch(() => {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.setPositionState({
          duration,
          position: clampedPos,
          playbackRate: playbackRate > 0 ? playbackRate : 1,
        });
      } catch {
        // ignore
      }
    }
  });
}

export interface MediaActionCallbacks {
  onPlay: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeekTo: (time: number) => void;
  onStop: () => void;
}

export function registerMediaActionHandlers(cb: MediaActionCallbacks): void {
  const safeSet = (
    action: 'play' | 'pause' | 'nexttrack' | 'previoustrack' | 'seekto' | 'stop',
    handler: (details: { seekTime?: number | null }) => void
  ) => {
    MediaSession.setActionHandler({ action }, handler).catch(() => {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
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
}

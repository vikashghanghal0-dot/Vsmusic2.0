import React, { useEffect, useState } from 'react';
import { ASSETS } from '../constants';

interface ArtworkProps {
  src?: string;
  alt: string;
  className?: string;
  isPlaying?: boolean;
  showEqOverlay?: boolean;
}

export const Artwork: React.FC<ArtworkProps> = ({
  src,
  alt,
  className = 'w-12 h-12 rounded-lg',
  isPlaying = false,
  showEqOverlay = false,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const effectiveSrc = !failed && src ? src : ASSETS.defaultCover;

  return (
    <div
      className={`relative overflow-hidden shrink-0 ${className}`}
      style={{ backgroundColor: 'var(--vs-bg-elevated)' }}
    >
      <img
        src={effectiveSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => {
          if (!failed) setFailed(true);
        }}
        className="w-full h-full object-cover transition-transform duration-200"
      />
      {showEqOverlay && isPlaying && (
        <div
          className="absolute inset-0 flex items-center justify-center bg-black/45"
          aria-hidden="true"
        >
          <div className="flex items-end gap-[3px] h-4">
            <span
              className="w-[3px] h-full rounded-full vs-eq-bar"
              style={{ backgroundColor: 'var(--vs-accent)', animationDelay: '0s' }}
            />
            <span
              className="w-[3px] h-full rounded-full vs-eq-bar"
              style={{ backgroundColor: 'var(--vs-accent)', animationDelay: '0.2s' }}
            />
            <span
              className="w-[3px] h-full rounded-full vs-eq-bar"
              style={{ backgroundColor: 'var(--vs-accent)', animationDelay: '0.4s' }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

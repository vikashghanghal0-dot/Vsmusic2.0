import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../services/audioEngine';

interface VisualizerBarsProps {
  isPlaying: boolean;
  accentColor: string;
  barCount?: number;
  className?: string;
}

export const VisualizerBars: React.FC<VisualizerBarsProps> = ({
  isPlaying,
  accentColor,
  barCount = 32,
  className = 'w-full h-12',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dataArray = new Uint8Array(64);
    let rafId = 0;
    let phase = 0;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const draw = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);

      const gap = 3;
      const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);
      const hasLive = isPlaying && audioEngine.getFrequencyData(dataArray);

      if (isPlaying && !prefersReduced) {
        phase += 0.085;
      }

      for (let i = 0; i < barCount; i++) {
        let ratio = 0.1;
        if (isPlaying) {
          if (hasLive) {
            const sampleIdx = Math.floor((i / barCount) * 44);
            ratio = Math.max(0.1, dataArray[sampleIdx] / 255);
          } else {
            // Smooth musical wave contour when remote CDN blocks Web Audio FFT read
            const centerBoost = 1 - Math.abs(i - barCount / 2) / (barCount * 0.65);
            const wave =
              0.42 +
              0.32 * Math.sin(phase + i * 0.45) +
              0.2 * Math.cos(phase * 1.4 - i * 0.72);
            ratio = Math.max(0.12, Math.min(0.95, wave * (0.62 + centerBoost * 0.55)));
          }
        }
        const barHeight = Math.max(3, ratio * height);
        const x = i * (barWidth + gap);
        const y = height - barHeight;

        ctx.fillStyle = accentColor;
        ctx.globalAlpha = isPlaying ? 0.55 + ratio * 0.45 : 0.25;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (isPlaying && !prefersReduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, accentColor, barCount]);

  return (
    <canvas
      ref={canvasRef}
      width={360}
      height={56}
      className={className}
      aria-hidden="true"
    />
  );
};

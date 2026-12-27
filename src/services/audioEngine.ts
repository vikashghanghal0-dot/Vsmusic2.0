import { EQ_FREQUENCIES } from '../constants';
import type { AmbientMode } from '../types';

/**
 * Web Audio Studio Engine for Vs Music:
 * - 5-band peaking EQ
 * - 8D spatial autopanner
 * - HD Studio subtle enhancement
 * - Live frequency analyser (with graceful fallback when CORS prevents reading remote stream)
 * - Procedural Ambient soundscapes (Rain, Soft Wind, Warm Lo-Fi pad)
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private panner: StereoPannerNode | null = null;
  private analyser: AnalyserNode | null = null;
  private connectedEl: HTMLAudioElement | null = null;
  private eqGains: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  private pannerTimer: number | null = null;
  private panAngle = 0;
  private is8DActive = false;
  private corsRestricted = false;

  // Ambient nodes
  private ambientNodes: AudioNode[] = [];
  private ambientMode: AmbientMode = 'off';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public attachElement(audioEl: HTMLAudioElement, skipCorsGraph = false): void {
    if (skipCorsGraph) {
      this.corsRestricted = true;
      return;
    }
    if (this.connectedEl === audioEl) {
      this.ensureContext();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      this.mediaSource = ctx.createMediaElementSource(audioEl);
      this.filters = EQ_FREQUENCIES.map((freq, idx) => {
        const f = ctx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.Q.value = 1.1;
        f.gain.value = this.eqGains[idx];
        return f;
      });
      this.panner = ctx.createStereoPanner();
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.8;

      let prev: AudioNode = this.mediaSource;
      for (const f of this.filters) {
        prev.connect(f);
        prev = f;
      }
      prev.connect(this.panner);
      this.panner.connect(this.analyser);
      this.analyser.connect(ctx.destination);
      this.connectedEl = audioEl;
      this.corsRestricted = false;
    } catch {
      this.corsRestricted = true;
    }
  }

  public setEQGains(gains: [number, number, number, number, number]): void {
    this.eqGains = [...gains] as [number, number, number, number, number];
    this.filters.forEach((filter, idx) => {
      try {
        filter.gain.value = gains[idx];
      } catch {
        // ignore
      }
    });
  }

  public set8D(enabled: boolean): void {
    this.is8DActive = enabled;
    if (this.pannerTimer) {
      window.clearInterval(this.pannerTimer);
      this.pannerTimer = null;
    }
    if (enabled && this.panner) {
      this.ensureContext();
      this.pannerTimer = window.setInterval(() => {
        if (!this.panner || !this.is8DActive) return;
        this.panAngle += 0.045;
        this.panner.pan.value = Math.sin(this.panAngle) * 0.85;
      }, 60);
    } else if (this.panner) {
      this.panner.pan.value = 0;
    }
  }

  public getFrequencyData(target: Uint8Array): boolean {
    if (!this.analyser || this.corsRestricted) return false;
    try {
      this.analyser.getByteFrequencyData(target as Uint8Array<ArrayBuffer>);
      // Detect if buffer is all zeros (e.g. CORS tainted stream)
      let sum = 0;
      for (let i = 0; i < target.length; i++) sum += target[i];
      return sum > 0;
    } catch {
      return false;
    }
  }

  public stopAmbient(): void {
    for (const node of this.ambientNodes) {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.ambientNodes = [];
    this.ambientMode = 'off';
  }

  public setAmbient(mode: AmbientMode, volume = 0.22): void {
    this.stopAmbient();
    if (mode === 'off') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.ambientMode = mode;
    const masterGain = ctx.createGain();
    masterGain.gain.value = Math.max(0.02, Math.min(0.6, volume));
    masterGain.connect(ctx.destination);
    this.ambientNodes.push(masterGain);

    if (mode === 'rain' || mode === 'wind') {
      const bufferSize = ctx.sampleRate * 3;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // Pink/brown-ish filtered noise for natural rain & wind
        output[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = output[i];
        output[i] *= mode === 'rain' ? 2.4 : 3.0;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = mode === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.value = mode === 'rain' ? 1100 : 340;
      filter.Q.value = mode === 'rain' ? 0.55 : 0.8;

      noise.connect(filter);
      filter.connect(masterGain);
      noise.start();
      this.ambientNodes.push(noise, filter);
    } else if (mode === 'lofi') {
      // Warm gentle chord drone + soft vinyl crackle noise
      const freqs = [174.61, 220.0, 261.63, 329.63]; // Fmaj7 calm warm pad
      freqs.forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        osc.type = 'sine';
        osc.frequency.value = freq;
        lp.type = 'lowpass';
        lp.frequency.value = 600;
        g.gain.value = 0.14;
        osc.connect(lp);
        lp.connect(g);
        g.connect(masterGain);
        osc.start();
        this.ambientNodes.push(osc, lp, g);
      });
    }
  }

  public getAmbientMode(): AmbientMode {
    return this.ambientMode;
  }
}

export const audioEngine = new AudioEngine();

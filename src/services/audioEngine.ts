import { EQ_FREQUENCIES } from '../constants';
import type { AmbientMode, SpatialMode } from '../types';

/**
 * Web Audio Studio Engine for Vs Music:
 * - 5-band peaking EQ (works on JioSaavn, iTunes, Audius & offline files)
 * - Real 8D 360° rotating spatial audio (wide stereo orbit + distance filter + hall reverb)
 * - Real 4D concert hall audio (stereo depth echo + gentle float + warm bass fullness)
 * - Live frequency analyser (with graceful fallback if a custom URL lacks CORS)
 * - Procedural Ambient soundscapes (Rain, Soft Wind, Warm Lo-Fi pad)
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private distanceFilter: BiquadFilterNode | null = null;
  private panner: StereoPannerNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private delayLeft: DelayNode | null = null;
  private delayRight: DelayNode | null = null;
  private delayFeedbackL: GainNode | null = null;
  private delayFeedbackR: GainNode | null = null;
  private delayWetGain: GainNode | null = null;
  private bassBoost4D: BiquadFilterNode | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private connectedEl: HTMLAudioElement | null = null;
  private eqGains: [number, number, number, number, number] = [0, 0, 0, 0, 0];

  private spatialTimer: number | null = null;
  private spatialAngle = 0;
  private spatialMode: SpatialMode = 'off';
  private graphReady = false;
  private corsRestricted = false;

  // Ambient nodes
  private ambientNodes: AudioNode[] = [];
  private ambientMode: AmbientMode = 'off';

  public ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createHallImpulse(ctx: AudioContext, duration = 2.1, decay = 2.8): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        // Smooth exponentially decaying stereo room tail
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.48;
      }
    }
    return impulse;
  }

  public isGraphAttached(): boolean {
    return this.graphReady;
  }

  public attachElement(audioEl: HTMLAudioElement): boolean {
    if (this.connectedEl === audioEl && this.graphReady) {
      this.ensureContext();
      this.corsRestricted = false;
      return true;
    }

    const ctx = this.ensureContext();
    if (!ctx) return false;

    try {
      this.mediaSource = ctx.createMediaElementSource(audioEl);

      // 5-Band EQ
      this.filters = EQ_FREQUENCIES.map((freq, idx) => {
        const f = ctx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.Q.value = 1.1;
        f.gain.value = this.eqGains[idx];
        return f;
      });

      // Warm depth shelf for 4D concert mode
      this.bassBoost4D = ctx.createBiquadFilter();
      this.bassBoost4D.type = 'lowshelf';
      this.bassBoost4D.frequency.value = 120;
      this.bassBoost4D.gain.value = 0;

      // Distance lowpass filter (creates front-vs-behind-head illusion in 8D)
      this.distanceFilter = ctx.createBiquadFilter();
      this.distanceFilter.type = 'lowpass';
      this.distanceFilter.frequency.value = 20000;
      this.distanceFilter.Q.value = 0.7;

      // Stereo panner for 8D circular orbit & 4D sway
      this.panner = ctx.createStereoPanner();
      this.panner.pan.value = 0;

      // Dry / Wet Hall Reverb
      this.dryGain = ctx.createGain();
      this.dryGain.gain.value = 1;

      this.reverbNode = ctx.createConvolver();
      this.reverbNode.buffer = this.createHallImpulse(ctx, 2.0, 2.7);
      this.wetGain = ctx.createGain();
      this.wetGain.gain.value = 0;

      // Subtle Stereo Ping-Pong Delay for 4D immersive echo depth
      this.delayLeft = ctx.createDelay(1.0);
      this.delayRight = ctx.createDelay(1.0);
      this.delayLeft.delayTime.value = 0.14;
      this.delayRight.delayTime.value = 0.22;
      this.delayFeedbackL = ctx.createGain();
      this.delayFeedbackR = ctx.createGain();
      this.delayFeedbackL.gain.value = 0.24;
      this.delayFeedbackR.gain.value = 0.24;
      const delayMerger = ctx.createChannelMerger(2);
      this.delayWetGain = ctx.createGain();
      this.delayWetGain.gain.value = 0;

      this.delayLeft.connect(this.delayFeedbackL);
      this.delayFeedbackL.connect(this.delayRight);
      this.delayRight.connect(this.delayFeedbackR);
      this.delayFeedbackR.connect(this.delayLeft);
      this.delayLeft.connect(delayMerger, 0, 0);
      this.delayRight.connect(delayMerger, 0, 1);
      delayMerger.connect(this.delayWetGain);

      // Gentle master limiter/gain to prevent clipping with reverb + EQ boosts
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 1.0;

      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.8;

      // Connect EQ chain
      let prev: AudioNode = this.mediaSource;
      for (const f of this.filters) {
        prev.connect(f);
        prev = f;
      }
      prev.connect(this.bassBoost4D);
      this.bassBoost4D.connect(this.distanceFilter);
      this.distanceFilter.connect(this.panner);

      // Dry path
      this.panner.connect(this.dryGain);
      this.dryGain.connect(this.masterGain);

      // Reverb path
      this.panner.connect(this.reverbNode);
      this.reverbNode.connect(this.wetGain);
      this.wetGain.connect(this.masterGain);

      // 4D Ping-pong echo path
      this.distanceFilter.connect(this.delayLeft);
      this.delayWetGain.connect(this.masterGain);

      this.masterGain.connect(this.analyser);
      this.analyser.connect(ctx.destination);

      this.connectedEl = audioEl;
      this.graphReady = true;
      this.corsRestricted = false;

      // Apply active spatial mode immediately if user turned it on before pressing play
      this.applySpatialMode(this.spatialMode);
      return true;
    } catch {
      this.corsRestricted = true;
      return false;
    }
  }

  public markCorsRestricted(restricted: boolean): void {
    this.corsRestricted = restricted;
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

  public setSpatialMode(mode: SpatialMode): void {
    this.spatialMode = mode;
    this.ensureContext();
    this.applySpatialMode(mode);
  }

  public getSpatialMode(): SpatialMode {
    return this.spatialMode;
  }

  // Convenience wrapper kept for backwards compatibility
  public set8D(enabled: boolean): void {
    this.setSpatialMode(enabled ? '8d' : 'off');
  }

  private applySpatialMode(mode: SpatialMode): void {
    if (this.spatialTimer) {
      window.clearInterval(this.spatialTimer);
      this.spatialTimer = null;
    }
    const ctx = this.ctx;
    if (!ctx || !this.panner || !this.dryGain || !this.wetGain || !this.distanceFilter || !this.delayWetGain || !this.bassBoost4D) {
      return;
    }

    const now = ctx.currentTime;

    if (mode === 'off') {
      this.panner.pan.setTargetAtTime(0, now, 0.08);
      this.distanceFilter.frequency.setTargetAtTime(20000, now, 0.08);
      this.dryGain.gain.setTargetAtTime(1.0, now, 0.08);
      this.wetGain.gain.setTargetAtTime(0.0, now, 0.08);
      this.delayWetGain.gain.setTargetAtTime(0.0, now, 0.08);
      this.bassBoost4D.gain.setTargetAtTime(0.0, now, 0.08);
      return;
    }

    if (mode === '8d') {
      // Unmistakable 360° rotating orbit + subtle concert hall space
      this.dryGain.gain.setTargetAtTime(0.84, now, 0.12);
      this.wetGain.gain.setTargetAtTime(0.32, now, 0.12);
      this.delayWetGain.gain.setTargetAtTime(0.08, now, 0.12);
      this.bassBoost4D.gain.setTargetAtTime(1.5, now, 0.12);

      this.spatialTimer = window.setInterval(() => {
        if (!this.ctx || !this.panner || !this.distanceFilter || this.spatialMode !== '8d') return;
        const t = this.ctx.currentTime;
        // Full orbit every ~7.5 seconds
        this.spatialAngle += 0.042;
        const pan = Math.sin(this.spatialAngle) * 0.94;
        // cos > 0 => "in front" (bright), cos < 0 => "behind head" (warmer)
        const depth = (Math.cos(this.spatialAngle) + 1) * 0.5;
        const cutoff = 3200 + depth * 15500;
        this.panner.pan.setTargetAtTime(pan, t, 0.05);
        this.distanceFilter.frequency.setTargetAtTime(cutoff, t, 0.06);
      }, 50);
      return;
    }

    if (mode === '4d') {
      // Immersive 4D concert hall: wider depth echo + warm bass + gentle figure-8 sway
      this.dryGain.gain.setTargetAtTime(0.82, now, 0.12);
      this.wetGain.gain.setTargetAtTime(0.42, now, 0.12);
      this.delayWetGain.gain.setTargetAtTime(0.24, now, 0.12);
      this.bassBoost4D.gain.setTargetAtTime(3.2, now, 0.12);

      this.spatialTimer = window.setInterval(() => {
        if (!this.ctx || !this.panner || !this.distanceFilter || this.spatialMode !== '4d') return;
        const t = this.ctx.currentTime;
        // Gentle slower dual-axis float so vocals stay rich & wide
        this.spatialAngle += 0.028;
        const pan = Math.sin(this.spatialAngle) * 0.68;
        const breathe = (Math.sin(this.spatialAngle * 2) + 1) * 0.5;
        const cutoff = 6500 + breathe * 12500;
        this.panner.pan.setTargetAtTime(pan, t, 0.07);
        this.distanceFilter.frequency.setTargetAtTime(cutoff, t, 0.08);
      }, 60);
    }
  }

  public getFrequencyData(target: Uint8Array): boolean {
    if (!this.analyser || this.corsRestricted) return false;
    try {
      this.analyser.getByteFrequencyData(target as Uint8Array<ArrayBuffer>);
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
      const freqs = [174.61, 220.0, 261.63, 329.63];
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

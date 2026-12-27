import { EQ_FREQUENCIES } from '../constants';
import type { AmbientMode, SpatialMode } from '../types';

/**
 * Studio HD Web Audio Engine for Vs Music:
 * - True-bypass lightweight path in HD mode (zero Convolver/Delay CPU load → stutter-free on Android!)
 * - Transparent DynamicsCompressorNode limiter + headroom gain (eliminates ALL clipping/distortion)
 * - 5-band peaking EQ with click-free smoothed gain ramps
 * - Warm low-pass filtered plate reverb (1.15s, RMS-normalized) for 8D, 4D & Slowed+Reverb
 * - 8D 360° rotating orbit + distance filter (smooth linearRamp, zero zipper noise)
 * - 4D concert hall stereo depth + warm ping-pong reflection
 * - Live frequency analyser
 * - Procedural Ambient soundscapes (Rain, Soft Wind, Warm Lo-Fi pad)
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private bassBoost4D: BiquadFilterNode | null = null;
  private distanceFilter: BiquadFilterNode | null = null;
  private panner: StereoPannerNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private delayLeft: DelayNode | null = null;
  private delayRight: DelayNode | null = null;
  private delayFeedbackL: GainNode | null = null;
  private delayFeedbackR: GainNode | null = null;
  private delayMerger: ChannelMergerNode | null = null;
  private delayWetGain: GainNode | null = null;
  private preLimiterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private connectedEl: HTMLAudioElement | null = null;
  private eqGains: [number, number, number, number, number] = [0, 0, 0, 0, 0];

  private spatialTimer: number | null = null;
  private spatialAngle = 0;
  private spatialMode: SpatialMode = 'off';
  private reverbActive = false;
  private fxConnected = false;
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
      this.ctx = new AudioCtx({ latencyHint: 'playback' });
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Generates a warm, silky, low-pass smoothed stereo plate reverb impulse (1.15s).
   * Low CPU footprint on mobile Android WebView & zero fizzy distortion.
   */
  private createWarmPlateImpulse(ctx: AudioContext, duration = 1.15, decay = 2.9): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      // One-pole low-pass smoother (~2.8 kHz warm hall damping)
      let lp = 0;
      const alpha = 0.24;
      let energy = 0;
      for (let i = 0; i < length; i++) {
        const progress = i / length;
        // Soft 6ms fade-in prevents harsh initial impulse spike
        const fadeIn = i < sampleRate * 0.006 ? i / (sampleRate * 0.006) : 1;
        const env = Math.pow(1 - progress, decay) * fadeIn;
        const white = Math.random() * 2 - 1;
        lp += alpha * (white - lp);
        const sample = lp * env;
        data[i] = sample;
        energy += sample * sample;
      }
      // RMS normalize so reverb level is always smooth and never clips
      const norm = energy > 0 ? Math.min(0.65, 1 / Math.sqrt(energy / (sampleRate * 0.045))) : 1;
      for (let i = 0; i < length; i++) {
        data[i] *= norm * 0.36;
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
        f.Q.value = idx === 0 || idx === EQ_FREQUENCIES.length - 1 ? 0.75 : 1.05;
        f.gain.value = this.eqGains[idx];
        return f;
      });

      // Warm depth shelf for 4D / Slowed+Reverb
      this.bassBoost4D = ctx.createBiquadFilter();
      this.bassBoost4D.type = 'lowshelf';
      this.bassBoost4D.frequency.value = 115;
      this.bassBoost4D.gain.value = 0;

      // Distance lowpass filter (front-vs-behind-head illusion in 8D)
      this.distanceFilter = ctx.createBiquadFilter();
      this.distanceFilter.type = 'lowpass';
      this.distanceFilter.frequency.value = 20000;
      this.distanceFilter.Q.value = 0.65;

      // Stereo panner for 8D orbit & 4D sway
      this.panner = ctx.createStereoPanner();
      this.panner.pan.value = 0;

      // Dry / Wet gains
      this.dryGain = ctx.createGain();
      this.dryGain.gain.value = 1.0;

      this.reverbNode = ctx.createConvolver();
      this.reverbNode.normalize = true;
      this.reverbNode.buffer = this.createWarmPlateImpulse(ctx);

      this.wetGain = ctx.createGain();
      this.wetGain.gain.value = 0;

      // Low-CPU stereo echo for 4D mode (disconnected when unused)
      this.delayLeft = ctx.createDelay(0.6);
      this.delayRight = ctx.createDelay(0.6);
      this.delayLeft.delayTime.value = 0.13;
      this.delayRight.delayTime.value = 0.21;
      this.delayFeedbackL = ctx.createGain();
      this.delayFeedbackR = ctx.createGain();
      this.delayFeedbackL.gain.value = 0.2;
      this.delayFeedbackR.gain.value = 0.2;
      this.delayMerger = ctx.createChannelMerger(2);
      this.delayWetGain = ctx.createGain();
      this.delayWetGain.gain.value = 0;

      // Internal feedback loop of echo block
      this.delayLeft.connect(this.delayFeedbackL);
      this.delayFeedbackL.connect(this.delayRight);
      this.delayRight.connect(this.delayFeedbackR);
      this.delayFeedbackR.connect(this.delayLeft);
      this.delayLeft.connect(this.delayMerger, 0, 0);
      this.delayRight.connect(this.delayMerger, 0, 1);
      this.delayMerger.connect(this.delayWetGain);

      // Clean headroom + transparent studio limiter so EQ / Bass / 8D / 4D NEVER crackle or clip!
      this.preLimiterGain = ctx.createGain();
      this.preLimiterGain.gain.value = 0.9;

      this.limiter = ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -2.5;
      this.limiter.knee.value = 8;
      this.limiter.ratio.value = 10;
      this.limiter.attack.value = 0.004;
      this.limiter.release.value = 0.15;

      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;

      // Always-connected lean HD core chain (zero Convolver/Delay CPU load!)
      let prev: AudioNode = this.mediaSource;
      for (const f of this.filters) {
        prev.connect(f);
        prev = f;
      }
      prev.connect(this.bassBoost4D);
      this.bassBoost4D.connect(this.distanceFilter);
      this.distanceFilter.connect(this.panner);
      this.panner.connect(this.dryGain);
      this.dryGain.connect(this.preLimiterGain);
      this.preLimiterGain.connect(this.limiter);
      this.limiter.connect(this.analyser);
      this.analyser.connect(ctx.destination);

      this.connectedEl = audioEl;
      this.graphReady = true;
      this.fxConnected = false;
      this.corsRestricted = false;

      this.syncAudioFX();
      return true;
    } catch {
      this.corsRestricted = true;
      return false;
    }
  }

  private setFxGraphConnected(connect: boolean): void {
    if (!this.graphReady || !this.panner || !this.distanceFilter || !this.preLimiterGain || !this.reverbNode || !this.wetGain || !this.delayLeft || !this.delayWetGain) {
      return;
    }
    if (connect === this.fxConnected) return;

    try {
      if (connect) {
        this.panner.connect(this.reverbNode);
        this.reverbNode.connect(this.wetGain);
        this.wetGain.connect(this.preLimiterGain);

        this.distanceFilter.connect(this.delayLeft);
        this.delayWetGain.connect(this.preLimiterGain);
      } else {
        this.panner.disconnect(this.reverbNode);
        this.reverbNode.disconnect(this.wetGain);
        this.wetGain.disconnect(this.preLimiterGain);

        this.distanceFilter.disconnect(this.delayLeft);
        this.delayWetGain.disconnect(this.preLimiterGain);
      }
    } catch {
      // ignore safe disconnect mismatches
    }
    this.fxConnected = connect;
  }

  public markCorsRestricted(restricted: boolean): void {
    this.corsRestricted = restricted;
  }

  public setEQGains(gains: [number, number, number, number, number]): void {
    this.eqGains = [...gains] as [number, number, number, number, number];
    const now = this.ctx?.currentTime ?? 0;

    // Auto-trim slight headroom when heavy positive EQ boosts are active so sound stays crystal clear
    const maxBoost = Math.max(0, ...gains);
    const headroomDb = maxBoost > 2 ? Math.min(5.5, (maxBoost - 2) * 0.55) : 0;
    const targetHeadroom = Math.pow(10, -headroomDb / 20) * 0.92;
    if (this.preLimiterGain && this.ctx) {
      this.preLimiterGain.gain.setTargetAtTime(targetHeadroom, now, 0.04);
    }

    this.filters.forEach((filter, idx) => {
      try {
        const clamped = Math.max(-10, Math.min(10, gains[idx]));
        if (this.ctx) {
          filter.gain.setTargetAtTime(clamped, now, 0.03);
        } else {
          filter.gain.value = clamped;
        }
      } catch {
        // ignore
      }
    });
  }

  public setProEQGains20(gains20: number[]): void {
    if (!Array.isArray(gains20) || gains20.length === 0) return;
    // Map 20-band audiophile curve cleanly across our 5 click-free studio filters + low-shelf bass boost
    // Average adjacent bands so transitions are phase-smooth and zero-CPU on Android WebView
    const avg = (slice: number[]) =>
      slice.length ? slice.reduce((a, b) => a + b, 0) / slice.length : 0;
    const g0 = avg(gains20.slice(0, 4));   // 25–50 Hz sub-bass
    const g1 = avg(gains20.slice(4, 8));   // 63–160 Hz punch
    const g2 = avg(gains20.slice(8, 12));  // 250–1k Hz mids
    const g3 = avg(gains20.slice(12, 16)); // 1.6k–6.3k Hz presence/vocals
    const g4 = avg(gains20.slice(16, 20)); // 8k–16k Hz air/brilliance
    this.setEQGains([g0, g1, g2, g3, g4]);
  }

  public setBassBoostDb(db: number): void {
    if (!this.bassBoost4D || !this.ctx) return;
    const clamped = Math.max(0, Math.min(8, db));
    try {
      this.bassBoost4D.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.05);
    } catch {
      // ignore
    }
  }

  public setSpatialMode(mode: SpatialMode): void {
    this.spatialMode = mode;
    this.ensureContext();
    this.syncAudioFX();
  }

  public setSlowedReverb(enabled: boolean): void {
    this.reverbActive = enabled;
    this.ensureContext();
    this.syncAudioFX();
  }

  public getSpatialMode(): SpatialMode {
    return this.spatialMode;
  }

  public set8D(enabled: boolean): void {
    this.setSpatialMode(enabled ? '8d' : 'off');
  }

  private syncAudioFX(): void {
    if (this.spatialTimer) {
      window.clearInterval(this.spatialTimer);
      this.spatialTimer = null;
    }

    const ctx = this.ctx;
    if (!ctx || !this.panner || !this.dryGain || !this.wetGain || !this.distanceFilter || !this.delayWetGain || !this.bassBoost4D) {
      return;
    }

    const now = ctx.currentTime;
    const needFx = this.spatialMode !== 'off' || this.reverbActive;

    // Pure HD bypass: zero reverb/delay CPU usage → butter-smooth Android playback
    if (!needFx) {
      this.panner.pan.cancelScheduledValues(now);
      this.panner.pan.setTargetAtTime(0, now, 0.06);
      this.distanceFilter.frequency.setTargetAtTime(20000, now, 0.06);
      this.dryGain.gain.setTargetAtTime(1.0, now, 0.06);
      this.wetGain.gain.setTargetAtTime(0.0, now, 0.06);
      this.delayWetGain.gain.setTargetAtTime(0.0, now, 0.06);
      this.bassBoost4D.gain.setTargetAtTime(0.0, now, 0.06);
      // Disconnect heavy nodes once ramped down
      window.setTimeout(() => {
        if (this.spatialMode === 'off' && !this.reverbActive) {
          this.setFxGraphConnected(false);
        }
      }, 220);
      return;
    }

    this.setFxGraphConnected(true);

    if (this.spatialMode === '8d') {
      this.dryGain.gain.setTargetAtTime(0.84, now, 0.1);
      this.wetGain.gain.setTargetAtTime(this.reverbActive ? 0.34 : 0.24, now, 0.1);
      this.delayWetGain.gain.setTargetAtTime(0.05, now, 0.1);
      this.bassBoost4D.gain.setTargetAtTime(1.2, now, 0.1);

      this.spatialTimer = window.setInterval(() => {
        if (!this.ctx || !this.panner || !this.distanceFilter || this.spatialMode !== '8d') return;
        const t = this.ctx.currentTime;
        // Full 360° orbit every ~8.4s at gentle 80ms cadence (zero stutter on mobile WebView)
        this.spatialAngle += 0.06;
        const pan = Math.sin(this.spatialAngle) * 0.92;
        const depth = (Math.cos(this.spatialAngle) + 1) * 0.5;
        const cutoff = 4200 + depth * 14500;
        this.panner.pan.linearRampToValueAtTime(pan, t + 0.085);
        this.distanceFilter.frequency.linearRampToValueAtTime(cutoff, t + 0.085);
      }, 80);
      return;
    }

    if (this.spatialMode === '4d') {
      this.dryGain.gain.setTargetAtTime(0.84, now, 0.1);
      this.wetGain.gain.setTargetAtTime(this.reverbActive ? 0.4 : 0.3, now, 0.1);
      this.delayWetGain.gain.setTargetAtTime(0.18, now, 0.1);
      this.bassBoost4D.gain.setTargetAtTime(2.2, now, 0.1);

      this.spatialTimer = window.setInterval(() => {
        if (!this.ctx || !this.panner || !this.distanceFilter || this.spatialMode !== '4d') return;
        const t = this.ctx.currentTime;
        this.spatialAngle += 0.042;
        const pan = Math.sin(this.spatialAngle) * 0.62;
        const breathe = (Math.sin(this.spatialAngle * 2) + 1) * 0.5;
        const cutoff = 7200 + breathe * 11800;
        this.panner.pan.linearRampToValueAtTime(pan, t + 0.095);
        this.distanceFilter.frequency.linearRampToValueAtTime(cutoff, t + 0.095);
      }, 90);
      return;
    }

    // Slowed + Reverb only (centered crystal stereo + dreamy warm hall tail)
    this.panner.pan.setTargetAtTime(0, now, 0.08);
    this.distanceFilter.frequency.setTargetAtTime(16500, now, 0.08);
    this.dryGain.gain.setTargetAtTime(0.86, now, 0.1);
    this.wetGain.gain.setTargetAtTime(0.32, now, 0.1);
    this.delayWetGain.gain.setTargetAtTime(0.06, now, 0.1);
    this.bassBoost4D.gain.setTargetAtTime(1.5, now, 0.1);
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

  public setAmbient(mode: AmbientMode, volume = 0.2): void {
    this.stopAmbient();
    if (mode === 'off') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.ambientMode = mode;
    const masterGain = ctx.createGain();
    masterGain.gain.value = Math.max(0.02, Math.min(0.45, volume));
    masterGain.connect(ctx.destination);
    this.ambientNodes.push(masterGain);

    if (mode === 'rain' || mode === 'wind') {
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = output[i];
        output[i] *= mode === 'rain' ? 2.1 : 2.6;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = mode === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.value = mode === 'rain' ? 1050 : 340;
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
        lp.frequency.value = 560;
        g.gain.value = 0.12;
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

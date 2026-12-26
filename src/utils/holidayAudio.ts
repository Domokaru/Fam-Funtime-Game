import type { FinaleRankTier, JingleBellVariant } from '../shared/finaleAndAudio';

/**
 * Pure Web Audio API Holiday Sound Engine (synthesized chimes, snare drumroll,
 * and sleigh jingle bells — zero external audio asset files).
 */
class HolidayAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private activeDrumrollNodes: AudioNode[] = [];
  private muted = false;
  private unlocked = false;

  public unlock = (): void => {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  };

  public attachAutoUnlock(): () => void {
    if (typeof window === 'undefined') return () => {};
    const handler = () => this.unlock();
    window.addEventListener('pointerdown', handler, { passive: true });
    window.addEventListener('keydown', handler, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handler);
      window.removeEventListener('keydown', handler);
    };
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    if (next) {
      this.stopDrumroll();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getReadyContext(): AudioContext | null {
    if (this.muted || !this.unlocked) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'triangle',
    peakGain = 0.14
  ): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  /** Winter bell triad: G5 -> B5 -> D6 */
  public playPhaseChime(): void {
    const notes = [783.99, 987.77, 1174.66];
    notes.forEach((freq, i) => {
      this.playTone(freq, i * 0.09, 0.42, 'triangle', 0.12);
      this.playTone(freq * 2, i * 0.09, 0.24, 'sine', 0.04);
    });
  }

  /** Golden arpeggio: C5 -> E5 -> G5 -> C6 */
  public playRevealChord(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.playTone(freq, i * 0.08, 0.55, 'triangle', 0.14);
      this.playTone(freq * 1.5, i * 0.08, 0.3, 'sine', 0.035);
    });
  }

  /** Final 5-second countdown pulse: subtle 880Hz sine */
  public playCountdownTick(): void {
    this.playTone(880, 0, 0.11, 'sine', 0.09);
  }

  /** Immediately silences any active scheduled snare drumroll */
  public stopDrumroll(): void {
    for (const node of this.activeDrumrollNodes) {
      try {
        node.disconnect();
      } catch {
        // Already disconnected
      }
    }
    this.activeDrumrollNodes = [];
  }

  /**
   * Synthesized acoustic snare drumroll crescendo (rapid filtered snare wires
   * + warm drum body thump that accelerates slightly toward the climax).
   */
  public playDrumroll(durationSec = 1.65): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    this.stopDrumroll();

    const master = ctx.createGain();
    master.gain.setValueAtTime(1, ctx.currentTime);
    master.connect(ctx.destination);
    this.activeDrumrollNodes.push(master);

    const noiseBuf = this.getNoiseBuffer(ctx);
    const startTime = ctx.currentTime + 0.02;
    let offset = 0;
    let hitIndex = 0;

    while (offset < durationSec) {
      const progress = Math.min(1, offset / Math.max(0.2, durationSec));
      // Crescendo curve from soft tension to exciting climax
      const intensity = 0.28 + Math.pow(progress, 1.55) * 0.72;
      const accent = hitIndex % 2 === 0 ? 1 : 0.84;
      const hitTime = startTime + offset;

      // 1. Snare wire burst (bandpass-filtered noise)
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2100 + (hitIndex % 2) * 320 + progress * 400, hitTime);
      filter.Q.setValueAtTime(1.4, hitTime);

      const noiseGain = ctx.createGain();
      const snarePeak = 0.115 * intensity * accent;
      noiseGain.gain.setValueAtTime(0.0001, hitTime);
      noiseGain.gain.exponentialRampToValueAtTime(snarePeak, hitTime + 0.006);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, hitTime + 0.055);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(master);

      noise.start(hitTime);
      noise.stop(hitTime + 0.065);

      // 2. Snare drum body resonance (short pitched triangle drop)
      const bodyOsc = ctx.createOscillator();
      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(185 + (hitIndex % 2) * 14, hitTime);
      bodyOsc.frequency.exponentialRampToValueAtTime(112, hitTime + 0.045);

      const bodyGain = ctx.createGain();
      const bodyPeak = 0.075 * intensity * accent;
      bodyGain.gain.setValueAtTime(0.0001, hitTime);
      bodyGain.gain.exponentialRampToValueAtTime(bodyPeak, hitTime + 0.004);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, hitTime + 0.048);

      bodyOsc.connect(bodyGain);
      bodyGain.connect(master);

      bodyOsc.start(hitTime);
      bodyOsc.stop(hitTime + 0.055);

      // Accelerate hit spacing subtly from ~54ms down to ~35ms
      const stepSec = 0.054 - progress * 0.019;
      offset += stepSec;
      hitIndex += 1;
    }
  }

  /**
   * Ascending holiday bell chime for each player revealed during the last-to-first
   * finale count-up. Pitch climbs steadily toward 1st place.
   */
  public playRankRevealChime(
    stepIndex: number,
    totalReveals: number,
    tier: FinaleRankTier = 'other'
  ): void {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5, 1174.66];
    const ratio = totalReveals > 1 ? stepIndex / (totalReveals - 1) : 1;
    const noteIdx = Math.min(scale.length - 1, Math.floor(ratio * (scale.length - 1)));
    const baseFreq = scale[noteIdx];

    if (tier === 'first') {
      this.playCelebrationFanfare();
      this.playJingleBells('flourish', 0.16);
      return;
    }

    if (tier === 'second' || tier === 'third') {
      const chord = tier === 'second' ? [baseFreq, baseFreq * 1.25, baseFreq * 1.5] : [baseFreq, baseFreq * 1.25];
      chord.forEach((f, idx) => {
        this.playTone(f, idx * 0.06, 0.55, 'triangle', 0.14);
        this.playTone(f * 2, idx * 0.06, 0.28, 'sine', 0.04);
      });
      return;
    }

    this.playTone(baseFreq, 0, 0.34, 'triangle', 0.12);
    this.playTone(baseFreq * 2, 0, 0.18, 'sine', 0.035);
  }

  /**
   * Synthesized festive sleigh / jingle bell shimmer using clustered high-frequency
   * metallic bell partials + crisp brass rattle noise.
   */
  public playJingleBells(variant: JingleBellVariant = 'light', delaySec = 0): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    const noiseBuf = this.getNoiseBuffer(ctx);
    const baseTime = ctx.currentTime + delaySec;

    const shakeOffsets =
      variant === 'flourish'
        ? [0, 0.11, 0.22, 0.35, 0.49]
        : variant === 'cheer'
          ? [0, 0.13, 0.27]
          : [0, 0.14];

    const masterLevel = variant === 'flourish' ? 1.0 : variant === 'cheer' ? 0.85 : 0.65;
    // Clustered sleigh-bell inharmonic metallic partials
    const partials = [2793.8, 3520.0, 4434.9, 5587.7];

    shakeOffsets.forEach((offset, idx) => {
      const t = baseTime + offset;
      const accent = idx === shakeOffsets.length - 1 ? 1.15 : idx % 2 === 0 ? 1.0 : 0.78;
      const decay = idx === shakeOffsets.length - 1 ? 0.28 : 0.15;

      // High-pass metallic rattle transient
      const rattle = ctx.createBufferSource();
      rattle.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6200, t);
      hp.Q.setValueAtTime(1.8, t);

      const rattleGain = ctx.createGain();
      rattleGain.gain.setValueAtTime(0.0001, t);
      rattleGain.gain.exponentialRampToValueAtTime(0.038 * masterLevel * accent, t + 0.008);
      rattleGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);

      rattle.connect(hp);
      hp.connect(rattleGain);
      rattleGain.connect(ctx.destination);
      rattle.start(t);
      rattle.stop(t + 0.09);

      // Ringing sleigh-bell metallic partials
      partials.forEach((freq, pIdx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const detune = (Math.random() - 0.5) * 45 + idx * 18;
        osc.frequency.setValueAtTime(freq + detune, t);

        const gain = ctx.createGain();
        const peak = (0.024 / (1 + pIdx * 0.32)) * masterLevel * accent;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(peak, t + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + decay + 0.02);
      });
    });
  }

  /** 7-note festive celebration fanfare for Final Podium */
  public playCelebrationFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51];
    const offsets = [0, 0.11, 0.22, 0.34, 0.5, 0.62, 0.76];
    notes.forEach((freq, i) => {
      const dur = i === notes.length - 1 ? 0.95 : 0.28;
      this.playTone(freq, offsets[i], dur, 'triangle', 0.15);
      this.playTone(freq * 0.5, offsets[i], dur, 'sine', 0.06);
    });
  }
}

export const holidayAudio = new HolidayAudioEngine();

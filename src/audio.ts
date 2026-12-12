export const BPM = 94;
export const BEAT_SEC = 60 / BPM;
export const STEP_SEC = BEAT_SEC / 4; // 16th note

class HipHopAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private running = false;
  private intensity: 'idle' | 'slap' | 'dance' = 'idle';
  private nextStepTime = 0;
  private currentStep = 0;
  private schedulerId: number | null = null;

  // Visual fallback clock when AudioContext is suspended/uninitialized
  private fallbackStart = performance.now() / 1000;
  private kickPulse = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  public getKickPulse(): number {
    return this.kickPulse;
  }

  public decayKickPulse(dt: number): void {
    this.kickPulse = Math.max(0, this.kickPulse - dt * 4.5);
  }

  public setIntensity(mode: 'idle' | 'slap' | 'dance'): void {
    this.intensity = mode;
  }

  public async unlock(): Promise<void> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    if (!this.running) {
      this.running = true;
      this.nextStepTime = this.ctx.currentTime + 0.05;
      this.startScheduler();
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  public getSongTime(): number {
    if (this.ctx && this.ctx.state === 'running') {
      return this.ctx.currentTime;
    }
    return performance.now() / 1000 - this.fallbackStart;
  }

  public getBeatPhase(): { beatIndex: number; phase: number } {
    const t = this.getSongTime();
    const beats = t / BEAT_SEC;
    return {
      beatIndex: Math.floor(beats),
      phase: beats - Math.floor(beats),
    };
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private startScheduler(): void {
    if (this.schedulerId !== null) window.clearInterval(this.schedulerId);
    this.schedulerId = window.setInterval(() => this.schedule(), 25);
  }

  private schedule(): void {
    if (!this.ctx || !this.master || this.ctx.state !== 'running') return;
    const lookahead = 0.12;
    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      // Slight 2000s boom-bap swing on off-16ths
      const swing = this.currentStep % 2 === 1 ? STEP_SEC * 0.14 : 0;
      this.triggerStep(this.currentStep, this.nextStepTime + swing);
      this.nextStepTime += STEP_SEC;
      this.currentStep = (this.currentStep + 1) % 32;
    }
  }

  private triggerStep(step: number, time: number): void {
    if (!this.ctx || !this.master) return;
    const barStep = step % 16;

    // Classic 2000s Boom-Bap / Neptunes Kick Pattern
    const kickSteps = [0, 3, 7, 10, 14];
    if (kickSteps.includes(barStep) || (this.intensity === 'dance' && barStep === 8)) {
      this.playKick(time);
      if (time - this.ctx.currentTime < 0.08) {
        this.kickPulse = 1;
      }
    }

    // Crisp Snare + Clap on 2 and 4 (steps 4 & 12)
    if (barStep === 4 || barStep === 12) {
      this.playSnare(time);
    }

    // Ghost snare in dance mode
    if (this.intensity !== 'idle' && (barStep === 15 || (step >= 16 && barStep === 9))) {
      this.playGhostSnare(time);
    }

    // Hats on 8ths + swung 16ths in dance mode
    if (barStep % 2 === 0 || (this.intensity === 'dance' && barStep % 4 === 3)) {
      const open = barStep === 14;
      this.playHat(time, open, barStep % 4 === 0 ? 0.14 : 0.07);
    }

    // 2000s Sub Bassline (C minor / Phrygian bounce: C2, Eb2, G2, Bb1)
    const bassNotes: Record<number, number> = {
      0: 65.41, // C2
      3: 65.41,
      6: 77.78, // Eb2
      10: 58.27, // Bb1
      12: 65.41,
      14: 98.0, // G2
    };
    const bassFreq = bassNotes[barStep];
    if (bassFreq !== undefined) {
      this.playBass(time, bassFreq, barStep === 0 || barStep === 10 ? 0.34 : 0.2);
    }

    // Brass / Synth Stabs (2000s club hit)
    if (this.intensity !== 'idle') {
      if (step === 0 || step === 16) {
        this.playBrassStab(time, [261.63, 311.13, 392.0], 0.25); // Cm
      } else if (step === 10 || step === 26) {
        this.playBrassStab(time, [233.08, 293.66, 349.23], 0.18); // Bb
      }
      if (this.intensity === 'dance' && (barStep === 2 || barStep === 6 || barStep === 14)) {
        // High Neptunes-style synth pluck
        const pluckFreq = barStep === 6 ? 783.99 : barStep === 14 ? 622.25 : 523.25;
        this.playPluck(time, pluckFreq);
      }
    }
  }

  private playKick(time: number): void {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);
    osc.frequency.exponentialRampToValueAtTime(34, time + 0.24);

    gain.gain.setValueAtTime(0.95, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.26);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + 0.28);
  }

  private playSnare(time: number): void {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    // Noise snap
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, time);
    filter.Q.value = 0.8;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.42, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.17);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.master);
    noise.start(time);
    noise.stop(time + 0.18);

    // Body thump
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, time);
    osc.frequency.exponentialRampToValueAtTime(115, time + 0.07);
    oGain.gain.setValueAtTime(0.32, time);
    oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
    osc.connect(oGain);
    oGain.connect(this.master);
    osc.start(time);
    osc.stop(time + 0.1);
  }

  private playGhostSnare(time: number): void {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    noise.start(time);
    noise.stop(time + 0.08);
  }

  private playHat(time: number, open: boolean, vol: number): void {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const gain = this.ctx.createGain();
    const dur = open ? 0.16 : 0.045;
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.master);
    noise.start(time);
    noise.stop(time + dur + 0.01);
  }

  private playBass(time: number, freq: number, dur: number): void {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, time);
    lp.frequency.exponentialRampToValueAtTime(160, time + dur);
    gain.gain.setValueAtTime(0.28, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playBrassStab(time: number, freqs: number[], dur: number): void {
    if (!this.ctx || !this.master) return;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, time);
    lp.frequency.exponentialRampToValueAtTime(700, time + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.11, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    lp.connect(gain);
    gain.connect(this.master);

    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      osc.connect(lp);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }
  }

  private playPluck(time: number, freq: number): void {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.075, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + 0.12);
  }

  // ===== SFX =====

  public playSlap(heavy: boolean): void {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // Crisp palm-slap whip crack
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(heavy ? 1850 : 2500, now);
    bp.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.95 : 0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.22 : 0.12));

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(this.master);
    noise.start(now);
    noise.stop(now + 0.24);

    // Impact sub thump
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 190 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    oGain.gain.setValueAtTime(heavy ? 0.85 : 0.45, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(oGain);
    oGain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.2);

    if (heavy) {
      this.playCrowdOh();
    }
  }

  public playCrowdOh(): void {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.linearRampToValueAtTime(840, now + 0.18);
    bp.frequency.linearRampToValueAtTime(420, now + 0.55);
    bp.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(this.master);
    noise.start(now);
    noise.stop(now + 0.65);
  }

  public playParry(counterSuccess: boolean): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = counterSuccess ? [880, 1318.5, 1760] : [523.25, 659.25];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.03);
      gain.gain.setValueAtTime(0.22, now + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.03 + 0.25);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now + idx * 0.03);
      osc.stop(now + idx * 0.03 + 0.28);
    });
    if (counterSuccess) this.playScratch();
  }

  public playScratch(): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.21);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.29);

    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 1.6;

    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);

    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playAirhorn(): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const bursts = [
      { start: 0, dur: 0.11 },
      { start: 0.15, dur: 0.11 },
      { start: 0.3, dur: 0.42 },
    ];
    for (const b of bursts) {
      for (const freq of [466.16, 587.33, 698.46]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + b.start);
        osc.frequency.linearRampToValueAtTime(freq * 0.97, now + b.start + b.dur);
        gain.gain.setValueAtTime(0.11, now + b.start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + b.start + b.dur);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now + b.start);
        osc.stop(now + b.start + b.dur + 0.02);
      }
    }
  }

  public playDanceHit(perfect: boolean): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(perfect ? 987.77 : 659.25, now);
    osc.frequency.exponentialRampToValueAtTime(perfect ? 1318.5 : 880, now + 0.08);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playDanceMiss(): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(85, now + 0.12);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.15);
  }
}

export const audio = new HipHopAudioEngine();

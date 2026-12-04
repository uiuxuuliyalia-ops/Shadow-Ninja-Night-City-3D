/**
 * SoundEngine: Procedural Web Audio API sound synthesizer for Shadow Ninja: Night City.
 * 100% self-contained with zero external audio file dependencies.
 */

export type MusicTheme = 'menu' | 'explore' | 'combat' | 'ancient';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicVolume: number = 0.55;
  private musicMuted: boolean = false;
  private adDucked: boolean = false;
  private tabHidden: boolean = false;
  private musicStarted: boolean = false;
  private musicTheme: MusicTheme = 'menu';
  private schedulerId: number | null = null;
  private nextNoteTime: number = 0;
  private currentStep: number = 0;
  private noiseBuffer: AudioBuffer | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windOsc: AudioBufferSourceNode | null = null;
  private ancientRiftOsc: OscillatorNode | null = null;
  private ancientRiftGain: GainNode | null = null;
  private ancientWaterSrc: AudioBufferSourceNode | null = null;
  private ancientWaterGain: GainNode | null = null;

  constructor() {
    // Initialized lazily on first user interaction
  }

  private getEffectiveMusicGain(): number {
    if (this.isMuted || this.musicMuted || this.tabHidden) return 0.0001;
    const duck = this.adDucked ? 0.14 : 1.0;
    return Math.max(0.0001, this.musicVolume * 0.44 * duck);
  }

  private syncMusicBusGain(ramp = 0.08) {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(this.getEffectiveMusicGain(), t, ramp);
  }

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.72, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.setValueAtTime(this.getEffectiveMusicGain(), this.ctx.currentTime);
      this.musicGain.connect(this.masterGain);

      // Shared 1.5s white noise buffer for wind, shakuhachi breath, and percussive edges
      const bufLen = Math.floor(this.ctx.sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.initWindAmbience();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private initWindAmbience() {
    if (!this.ctx || !this.masterGain) return;
    try {
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.5;
      }
      this.windOsc = this.ctx.createBufferSource();
      this.windOsc.buffer = buffer;
      this.windOsc.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.setValueAtTime(350, this.ctx.currentTime);
      this.windFilter.Q.setValueAtTime(1.2, this.ctx.currentTime);

      this.windGain = this.ctx.createGain();
      this.windGain.gain.setValueAtTime(0.001, this.ctx.currentTime);

      this.windOsc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      this.windOsc.start();
    } catch {
      // Audio autoplay policy fallback
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : 0.72, this.ctx.currentTime);
    }
    if (muted && this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
    if (muted && this.ctx) {
      if (this.ancientRiftGain) this.ancientRiftGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      if (this.ancientWaterGain) this.ancientWaterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
    this.syncMusicBusGain(0.05);
  }

  public getMuted() {
    return this.isMuted;
  }

  public setMusicVolume(volume: number) {
    this.musicVolume = Math.min(1, Math.max(0, volume));
    this.syncMusicBusGain(0.06);
  }

  public getMusicVolume() {
    return this.musicVolume;
  }

  public setMusicMuted(muted: boolean) {
    this.musicMuted = muted;
    this.syncMusicBusGain(0.06);
  }

  public getMusicMuted() {
    return this.musicMuted;
  }

  public setAdDucking(ducked: boolean) {
    this.adDucked = ducked;
    this.syncMusicBusGain(0.12);
  }

  public handleVisibilityChange(hidden: boolean) {
    this.tabHidden = hidden;
    if (!this.ctx) return;
    if (hidden) {
      this.syncMusicBusGain(0.03);
      if (this.ancientRiftGain) this.ancientRiftGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
      if (this.ancientWaterGain) this.ancientWaterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
    } else {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.nextNoteTime = Math.max(this.nextNoteTime, this.ctx.currentTime + 0.05);
      this.syncMusicBusGain(0.12);
    }
  }

  public unlockAndStartMusic() {
    this.initCtx();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicStarted) {
      this.musicStarted = true;
      this.nextNoteTime = this.ctx.currentTime + 0.08;
      this.currentStep = 0;
      this.schedulerId = window.setInterval(() => this.schedulerTick(), 55);
    }
    this.syncMusicBusGain(0.25);
  }

  public setMusicTheme(theme: MusicTheme) {
    if (this.musicTheme === theme) return;
    this.musicTheme = theme;
    // Align cleanly on phrase boundary without jarring audio cut
    if (this.ctx && this.musicStarted) {
      this.currentStep = this.currentStep % 16;
    }
  }

  public getMusicTheme(): MusicTheme {
    return this.musicTheme;
  }

  public stopMusic() {
    if (this.schedulerId !== null) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    this.musicStarted = false;
  }

  private schedulerTick() {
    if (!this.ctx || !this.musicGain || !this.musicStarted) return;
    if (this.ctx.state !== 'running' || this.tabHidden) return;

    const bpm = this.musicTheme === 'combat' ? 132 : this.musicTheme === 'explore' ? 112 : 84;
    const stepDuration = 60 / bpm / 4; // 16th note
    const scheduleAheadTime = 0.17;

    // Prevent drift burst after tab resume or debugger pause
    if (this.nextNoteTime < this.ctx.currentTime - 0.3) {
      this.nextNoteTime = this.ctx.currentTime + 0.04;
    }

    while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadTime) {
      this.scheduleStep(this.currentStep, this.nextNoteTime, stepDuration);
      this.nextNoteTime += stepDuration;
      this.currentStep = (this.currentStep + 1) % 64;
    }
  }

  private scheduleStep(step: number, time: number, stepDur: number) {
    // Japanese Hirajoshi (D minor: D4=293.66, E4=329.63, F4=349.23, A4=440, Bb4=466.16, D5=587.33, E5=659.25, F5=698.46, A5=880)
    // Japanese In-sen (D4=293.66, Eb4=311.13, G4=392.00, A4=440.00, C5=523.25, D5=587.33, Eb5=622.25)
    const barStep = step % 16;
    const barIndex = Math.floor(step / 16) % 4;

    if (this.musicTheme === 'menu') {
      // 1. Nocturnal rooftop drone pad on beat 0 of every 2 bars
      if (step % 32 === 0) {
        const padNotes = barIndex === 0 ? [146.83, 220.0, 293.66] : [116.54, 174.61, 261.63];
        this.playNightPad(time, padNotes, stepDur * 31, 0.16);
      }

      // 2. Contemplative Hirajoshi Koto arpeggio
      const menuKoto: Record<number, number> = {
        0: 293.66, // D4
        3: 349.23, // F4
        6: 440.0,  // A4
        10: 466.16, // Bb4
        12: 587.33, // D5
        14: 440.0, // A4
      };
      const kotoFreq = menuKoto[barStep];
      if (kotoFreq) {
        const shift = barIndex === 2 ? 0.8909 : 1; // Subtle C-natural color shift on bar 3
        this.playKotoVoice(time, kotoFreq * shift, 0.95, 0.24);
        this.playKotoVoice(time + stepDur * 2, kotoFreq * shift, 0.55, 0.08);
      }

      // 3. Lyrical Shakuhachi bamboo flute breathing across midnight skyline
      if (step === 0) this.playShakuhachiVoice(time, 587.33, stepDur * 13, 0.19);
      if (step === 20) this.playShakuhachiVoice(time, 659.25, stepDur * 9, 0.16);
      if (step === 32) this.playShakuhachiVoice(time, 698.46, stepDur * 11, 0.18);
      if (step === 48) this.playShakuhachiVoice(time, 440.0, stepDur * 14, 0.17);

      // 4. Subtle distant taiko heartbeat + wooden hyoshigi accent
      if (barStep === 0 || barStep === 10) {
        this.playTaikoVoice(time, barStep === 0, 0.18);
      }
      if (barStep === 14 && barIndex % 2 === 1) {
        this.playHyoshigiVoice(time, 0.12);
      }
      return;
    }

    if (this.musicTheme === 'ancient') {
      // 755 AD Lungmen Monastery: meditative koto pentatonic arpeggio, warm breathy shakuhachi & sparse temple taiko
      if (step % 32 === 0) {
        const padNotes = barIndex < 2 ? [146.83, 220.0, 293.66] : [130.81, 196.0, 293.66];
        this.playNightPad(time, padNotes, stepDur * 31, 0.12);
      }
      const ancientKoto: Record<number, number> = {
        0: 293.66,
        4: 349.23,
        6: 440.0,
        8: 587.33,
        11: 440.0,
        14: 349.23,
      };
      const kNote = ancientKoto[barStep];
      if (kNote) {
        this.playKotoVoice(time, kNote, 1.15, 0.23);
      }
      if (step === 2) this.playShakuhachiVoice(time, 587.33, stepDur * 14, 0.21);
      if (step === 22) this.playShakuhachiVoice(time, 698.46, stepDur * 12, 0.18);
      if (step === 38) this.playShakuhachiVoice(time, 440.0, stepDur * 16, 0.20);
      if (barStep === 0 && barIndex % 2 === 0) {
        this.playTaikoVoice(time, true, 0.16);
      }
      if (barStep === 12) {
        this.playHyoshigiVoice(time, 0.09);
      }
      return;
    }

    if (this.musicTheme === 'explore') {
      // Rooftop Parkour: driving cyber-synth bass + Koto ostinato + kinetic percussion
      const bassRoots = [73.42, 73.42, 87.31, 98.0]; // D2, D2, F2, G2
      const root = bassRoots[barIndex];
      if (barStep % 2 === 0) {
        const octaveBoost = barStep === 6 || barStep === 14 ? 2 : 1;
        this.playSynthBass(time, root * octaveBoost, stepDur * 1.65, 580, barStep % 4 === 0 ? 0.26 : 0.17);
      }

      // Night pad sustained harmonic sheen
      if (step % 32 === 0) {
        this.playNightPad(time, [146.83, 220.0, 349.23], stepDur * 30, 0.11);
      }

      // Kinetic Hirajoshi Koto riff
      const exploreKoto = [
        293.66, 0, 440.0, 349.23, 587.33, 0, 466.16, 440.0,
        293.66, 329.63, 349.23, 0, 587.33, 0, 698.46, 659.25,
      ];
      const note = exploreKoto[barStep];
      if (note > 0) {
        this.playKotoVoice(time, note, 0.42, 0.22);
      }

      // Shakuhachi melodic call every 2 bars
      if (step === 4) this.playShakuhachiVoice(time, 880.0, stepDur * 9, 0.14);
      if (step === 36) this.playShakuhachiVoice(time, 698.46, stepDur * 10, 0.15);

      // Taiko + Shime-daiko pulse + crisp wooden hyoshigi rim
      if (barStep === 0 || barStep === 6 || barStep === 10) {
        this.playTaikoVoice(time, barStep === 0, barStep === 0 ? 0.34 : 0.22);
      }
      if (barStep === 4 || barStep === 12 || (barStep === 15 && barIndex % 2 === 1)) {
        this.playHyoshigiVoice(time, 0.16);
      }
      return;
    }

    // COMBAT THEME (132 BPM): Syndicate confrontation — heavy Taiko, aggressive synthwave bass & In-sen Koto slashes
    const combatRoots = [73.42, 77.78, 98.0, 65.41]; // D2, Eb2, G2, C2 (In-sen tension)
    const root = combatRoots[barIndex];
    const bassFilter = barStep % 4 === 0 ? 1150 : 760;
    this.playSynthBass(time, root * (barStep % 4 === 2 ? 2 : 1), stepDur * 0.9, bassFilter, 0.28);

    // Urgent In-sen Koto lead
    const combatKoto = [
      587.33, 0, 622.25, 587.33, 392.0, 440.0, 523.25, 0,
      587.33, 622.25, 783.99, 0, 622.25, 587.33, 440.0, 392.0,
    ];
    const lead = combatKoto[barStep];
    if (lead > 0) {
      this.playKotoVoice(time, lead, 0.32, 0.26);
    }

    // Piercing Shakuhachi battle cue
    if (step === 0 || step === 32) {
      this.playShakuhachiVoice(time, 880.0, stepDur * 7, 0.18);
    }
    if (step === 16 || step === 48) {
      this.playShakuhachiVoice(time, 622.25, stepDur * 7, 0.17);
    }

    // Heavy War Taiko + rapid hyoshigi clacks
    if (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 11 || barStep === 14) {
      this.playTaikoVoice(time, barStep === 0 || barStep === 8, barStep % 8 === 0 ? 0.44 : 0.28);
    }
    if (barStep === 4 || barStep === 12 || barStep === 10 || barStep === 15) {
      this.playHyoshigiVoice(time, 0.22);
    }
  }

  private playKotoVoice(time: number, freq: number, duration: number, vel: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    harm.type = 'sine';
    harm.frequency.setValueAtTime(freq * 2, time);

    const harmGain = this.ctx.createGain();
    harmGain.gain.setValueAtTime(0.38, time);
    harmGain.gain.exponentialRampToValueAtTime(0.01, time + duration * 0.35);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4800, freq * 6), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), time + duration * 0.65);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vel, time + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    osc.connect(filter);
    harm.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(time);
    harm.start(time);
    osc.stop(time + duration + 0.02);
    harm.stop(time + duration + 0.02);
  }

  private playShakuhachiVoice(time: number, freq: number, duration: number, vel: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    // Characteristic shakuhachi pitch scoop from below
    osc.frequency.setValueAtTime(freq * 0.94, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + Math.min(0.18, duration * 0.25));

    // Gentle bamboo vibrato
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.2, time);
    lfoGain.gain.setValueAtTime(freq * 0.012, time);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vel, time + Math.min(0.24, duration * 0.3));
    gain.gain.setValueAtTime(vel * 0.85, time + duration * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    // Subtle breath air layer
    if (this.noiseBuffer) {
      const breath = this.ctx.createBufferSource();
      breath.buffer = this.noiseBuffer;
      const breathFilter = this.ctx.createBiquadFilter();
      breathFilter.type = 'bandpass';
      breathFilter.frequency.setValueAtTime(freq * 1.5, time);
      breathFilter.Q.setValueAtTime(4.5, time);
      const breathGain = this.ctx.createGain();
      breathGain.gain.setValueAtTime(0.001, time);
      breathGain.gain.linearRampToValueAtTime(vel * 0.28, time + 0.14);
      breathGain.gain.exponentialRampToValueAtTime(0.0005, time + duration);
      breath.connect(breathFilter);
      breathFilter.connect(breathGain);
      breathGain.connect(this.musicGain);
      breath.start(time);
      breath.stop(time + duration + 0.02);
    }

    osc.start(time);
    lfo.start(time);
    osc.stop(time + duration + 0.02);
    lfo.stop(time + duration + 0.02);
  }

  private playTaikoVoice(time: number, accent: boolean, vel: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 124 : 98, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.24);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vel, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.28);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  private playHyoshigiVoice(time: number, vel: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1760, time);
    osc.frequency.exponentialRampToValueAtTime(1320, time + 0.045);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2100, time);
    filter.Q.setValueAtTime(4.0, time);

    gain.gain.setValueAtTime(vel, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.055);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.065);
  }

  private playSynthBass(time: number, freq: number, duration: number, cutoff: number, vel: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.Q.setValueAtTime(2.6, time);
    filter.frequency.setValueAtTime(cutoff, time);
    filter.frequency.exponentialRampToValueAtTime(180, time + duration);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vel, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private playNightPad(time: number, freqs: number[], duration: number, vel: number) {
    if (!this.ctx || !this.musicGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vel, time + Math.min(0.8, duration * 0.25));
    gain.gain.setValueAtTime(vel * 0.85, time + duration * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    filter.connect(gain);
    gain.connect(this.musicGain);

    freqs.forEach((f) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.05);
    });
  }

  /**
   * Kaginawa Titanium Winch & Steel Cable Launch Sound:
   * Sharp spring-loaded metallic click + high-speed steel line whistle.
   */
  public playShadowTraversalShoot() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    // Metallic winch latch click
    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(1450, t);
    clickOsc.frequency.exponentialRampToValueAtTime(420, t + 0.045);
    clickGain.gain.setValueAtTime(0.45, t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    clickOsc.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickOsc.start(t);
    clickOsc.stop(t + 0.06);

    // Steel wire whistling zip
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(680, t);
    osc.frequency.exponentialRampToValueAtTime(2400, t + 0.09);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.17);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, t);
    filter.Q.setValueAtTime(5.5, t);

    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    // Brushed cable hiss component
    const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.14, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseBuffer.length; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.035));
    }
    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = noiseBuffer;
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.35, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noiseNode.connect(noiseGain);
    noiseGain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.19);
    noiseNode.start(t);
  }

  /**
   * Kaginawa Grappling Talon Anchor Sound:
   * Crisp metallic iron bite + cable tension snap.
   */
  public playShadowTraversalAttach() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1680, t);
    osc.frequency.exponentialRampToValueAtTime(480, t + 0.075);

    gain.gain.setValueAtTime(0.45, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.1);
  }

  /**
   * Acrobatic Jump / Web-Release Boost Sound.
   */
  public playJump() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(450, t + 0.15);

    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.22);
  }

  /**
   * Dynamic Wind / Speed Whoosh:
   * Adjusts background aerodynamic air whoosh based on player speed.
   */
  public updateSpeedWind(speedMps: number) {
    if (this.isMuted || !this.ctx || !this.windGain || !this.windFilter) return;

    const norm = Math.min(Math.max((speedMps - 12) / 52, 0), 1);
    const targetGain = norm * 0.44;
    const targetFreq = 260 + norm * 1450;

    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(targetGain, t, 0.09);
    this.windFilter.frequency.setTargetAtTime(targetFreq, t, 0.12);
  }

  /**
   * Heavy Rooftop Concrete Touchdown Thud + Gravel Scatter.
   */
  public playHeavyLanding(intensity = 1.0) {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const scale = Math.min(1.5, Math.max(0.4, intensity));
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.24);
    gain.gain.setValueAtTime(0.62 * scale, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.28);

    // Concrete grit & dust scatter noise
    const bufSize = Math.floor(this.ctx.sampleRate * 0.18);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.3));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, t);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.32 * scale, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.2);
  }

  /**
   * Silent Shinobi Stealth Assassination Slice & Takedown Impact.
   */
  public playStealthAssassinate() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2400, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.14);
    gain.gain.setValueAtTime(0.45, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.17);

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, t + 0.04);
    sub.frequency.exponentialRampToValueAtTime(38, t + 0.24);
    subGain.gain.setValueAtTime(0.55, t + 0.04);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(t + 0.04);
    sub.stop(t + 0.26);
  }

  /**
   * Melee Comic Punch / Kick Impact:
   * Heavy satisfying thud with metallic comic edge.
   */
  public playPunch(comboStep = 1) {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const basePitch = comboStep % 3 === 0 ? 90 : 130 + comboStep * 20;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(basePitch * 1.8, t);
    osc.frequency.exponentialRampToValueAtTime(basePitch * 0.5, t + 0.15);

    gain.gain.setValueAtTime(0.7, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.22);
  }

  /**
   * Shinobi Instinct Alert Sound:
   * Sharp bronze bell / sensory pulse warning of incoming attack.
   */
  public playShadowSense() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(1320, t); // E6
    osc1.frequency.exponentialRampToValueAtTime(1975, t + 0.12);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(660, t); // Octave resonance
    osc2.frequency.exponentialRampToValueAtTime(987, t + 0.12);

    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.30);
    osc2.stop(t + 0.30);
  }

  /**
   * Athletic Shadow Ninja Footstep / Wall-step Sound:
   * Subtle, crisp, rubber-sole contact with slight surface resonance.
   */
  public playFootstep(isWall = false, isSprint = false) {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = isWall ? 'triangle' : 'sine';
    const pitch = isWall ? 230 + Math.random() * 30 : 110 + Math.random() * 25;
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.05);

    const vol = isSprint ? 0.18 : 0.10;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.065);
  }

  /**
   * Shadow Bola Snare Wrapping Sound:
   * Multi-shot fast cable wrap when an enemy is immobilized.
   */
  public playShadowTraversalSnare() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        if (!this.ctx || !this.masterGain) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(800 + i * 200, t);
        osc.frequency.exponentialRampToValueAtTime(200, t + 0.08);

        gain.gain.setValueAtTime(0.3, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(t);
        osc.stop(t + 0.1);
      }, i * 40);
    }
  }

  /**
   * Enemy Knockout / Victory Chime.
   */
  public playDefeat() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, t); // C5
    osc.frequency.setValueAtTime(659.25, t + 0.08); // E5
    osc.frequency.setValueAtTime(783.99, t + 0.16); // G5
    osc.frequency.setValueAtTime(1046.5, t + 0.24); // C6

    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.52);
  }

  /**
   * Kinetic Point Launch Slingshot Sound:
   * Explosive kinetic spring snap with resonant upward whoosh.
   */
  public playPointLaunch() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    // Sub-bass thud
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(140, t);
    osc1.frequency.exponentialRampToValueAtTime(35, t + 0.22);
    gain1.gain.setValueAtTime(0.7, t);
    gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc1.connect(gain1);
    gain1.connect(this.masterGain);
    osc1.start(t);
    osc1.stop(t + 0.25);

    // High velocity slingshot whip
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(320, t);
    osc2.frequency.exponentialRampToValueAtTime(1800, t + 0.12);
    gain2.gain.setValueAtTime(0.4, t);
    gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc2.connect(gain2);
    gain2.connect(this.masterGain);
    osc2.start(t);
    osc2.stop(t + 0.2);
  }

  /**
   * Acrobatic Air Trick Whoosh:
   * Swift, energetic aerial swoosh when performing mid-air parkour spins.
   */
  public playAirTrick() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(650, t + 0.09);
    osc.frequency.exponentialRampToValueAtTime(300, t + 0.18);

    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.22);
  }

  /**
   * Manhattan City Atmosphere:
   * Subtle distant traffic honk in the urban canyon.
   */
  public playCabHorn() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(392, t); // G4
    osc2.frequency.setValueAtTime(440, t); // A4

    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.28);
    osc2.stop(t + 0.28);
  }

  /**
   * Merc Assault Rifle Gunshot:
   * Sharp supersonic bullet crack with low mechanical impulse.
   */
  public playGunshot() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    // Noise burst for muzzle flash crack
    const bufSize = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.2));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.Q.setValueAtTime(2.5, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.55, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.15);

    // Punchy low thud
    const osc = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.1);
    thudGain.gain.setValueAtTime(0.6, t);
    thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

    osc.connect(thudGain);
    thudGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  /**
   * Ninja Shuriken Metallic Whoosh:
   * High-pitch whistling blade spinning through air.
   */
  public playShuriken() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1200, t);
    osc.frequency.linearRampToValueAtTime(2400, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(800, t + 0.18);

    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  /**
   * Combat Dodge Evasive Whoosh:
   * Quick athletic roll/cartwheel air displacement.
   */
  public playDodgeWhoosh() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.16);

    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  /**
   * Sharp metallic shuriken hit on target.
   */
  public playShurikenHit() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(2800, t);
    osc.frequency.exponentialRampToValueAtTime(1100, t + 0.09);

    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  /**
   * Smoke bomb pop and dense expansion hiss.
   */
  public playSmokeBomb() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    // Pop thud
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(50, t + 0.15);
    oscGain.gain.setValueAtTime(0.65, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);

    // Hissing smoke
    const bufSize = Math.floor(this.ctx.sampleRate * 0.4);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.45));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, t);
    filter.frequency.exponentialRampToValueAtTime(600, t + 0.35);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.5, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.42);
  }

  /**
   * Katana Parry & Deflect:
   * Resonant, ringing metallic "CLANG!" with high overtone harmonics.
   */
  public playKatanaParry() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    // Fundamental ringing metal frequencies: 1480Hz & 2960Hz
    [1480, 2960, 4440].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, t + 0.4);

      const amp = idx === 0 ? 0.6 : 0.35 / idx;
      gain.gain.setValueAtTime(amp, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  /**
   * Fast Razor Sword / Katana Slash whoosh with metallic resonance.
   */
  public playSwordSlash() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    // High-pitched razor tone (2100Hz -> 800Hz)
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2200, t);
    osc.frequency.exponentialRampToValueAtTime(650, t + 0.15);
    oscGain.gain.setValueAtTime(0.35, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.2);

    // Fast slicing air noise
    const bufSize = Math.floor(this.ctx.sampleRate * 0.16);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, t);
    filter.frequency.exponentialRampToValueAtTime(900, t + 0.16);
    filter.Q.setValueAtTime(2.5, t);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.55, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.18);
  }

  /**
   * Parkour Crouch Slide ground friction whoosh.
   */
  public playSlide() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.3);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.5));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(800, t);
    filter.Q.setValueAtTime(1.8, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.32);
  }

  /**
   * Wall Bounce explosive kick-off.
   */
  public playWallBounce() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.22);

    gain.gain.setValueAtTime(0.55, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  /**
   * Fluid Landing Roll impact absorption.
   */
  public playLandingRoll() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.2);

    gain.gain.setValueAtTime(0.45, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  /**
   * Perfect Dodge Shadow-Sense slow-mo flash cue.
   */
  public playPerfectDodge() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(580, t);
    osc1.frequency.exponentialRampToValueAtTime(1180, t + 0.15);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(290, t);
    osc2.frequency.exponentialRampToValueAtTime(880, t + 0.22);

    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.36);
    osc2.stop(t + 0.36);
  }

  /**
   * Aerial Ground Slam heavy seismic shockwave.
   */
  public playAirSlam() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.42);

    gain.gain.setValueAtTime(0.85, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  /**
   * Athletic Skid Turn sneaker friction screech on rooftop concrete.
   */
  public playSkid() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.28);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.45));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1250, t);
    filter.frequency.exponentialRampToValueAtTime(650, t + 0.25);
    filter.Q.setValueAtTime(3.2, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.55, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.start(t);
    noise.stop(t + 0.3);
  }

  /**
   * Agile Shinobi Rooftop Parkour Vault Whoosh + Palm Plant.
   */
  public playVault() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.09);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.18);

    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  /**
   * Gold Koban Coin Pickup chime.
   */
  public playCoinPickup() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, t); // C6
    osc.frequency.setValueAtTime(1567.98, t + 0.055); // G6
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  /**
   * Shop Purchase / Upgrade confirmation chime.
   */
  public playPurchaseSuccess() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.045);
      gain.gain.setValueAtTime(0.26, t + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.045 + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t + i * 0.045);
      osc.stop(t + i * 0.045 + 0.24);
    });
  }

  /**
   * Ninja shadow-ash dissolve burst when a defeated enemy vanishes.
   */
  public playEnemyDissolve() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.42);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, t);
    filter.frequency.exponentialRampToValueAtTime(220, t + 0.38);
    filter.Q.setValueAtTime(1.5, t);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.32, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.42);

    const chime = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(480, t);
    chime.frequency.exponentialRampToValueAtTime(190, t + 0.32);
    cGain.gain.setValueAtTime(0.14, t);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    chime.connect(cGain);
    cGain.connect(this.masterGain);
    chime.start(t);
    chime.stop(t + 0.35);
  }

  /**
   * Tetsu-do armor plate pickup clink & shield charge.
   */
  public playArmorPickup() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    [330, 587.33, 880].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.04);
      gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.22, t + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.04 + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t + idx * 0.04);
      osc.stop(t + idx * 0.04 + 0.24);
    });
  }

  /**
   * Jade healing scroll/elixir pickup chime.
   */
  public playHealPickup() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    [523.25, 659.25, 987.77].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.055);
      gain.gain.setValueAtTime(0.24, t + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.055 + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t + idx * 0.055);
      osc.stop(t + idx * 0.055 + 0.3);
    });
  }

  /**
   * Blade Ki empowerment / enemy weapon charge ring.
   */
  public playBladeBuffPickup() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(420, t);
    osc1.frequency.exponentialRampToValueAtTime(1480, t + 0.22);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(840, t);
    osc2.frequency.exponentialRampToValueAtTime(2220, t + 0.28);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, t);
    filter.Q.setValueAtTime(1.8, t);

    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.38);
    osc2.stop(t + 0.38);
  }

  /**
   * Pressurized cryo-propane / gunpowder blast with deep sub punch.
   */
  public playExplosion() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.55);
    subGain.gain.setValueAtTime(0.65, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.68);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, t);
      filter.frequency.exponentialRampToValueAtTime(160, t + 0.72);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.55, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(t);
      noise.stop(t + 0.78);
    }
  }

  /**
   * Storm lightning crack & distant thunder rumble.
   */
  public playThunder() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(110, t + 1.1);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.45, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 1.3);
  }

  /**
   * Deep temple bronze gong resonance (Chrono-Rift finale / Lungmen transition).
   */
  public playGong() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    [110, 165, 233.08, 311.13].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.985, t + 2.2);
      gain.gain.setValueAtTime(idx === 0 ? 0.42 : 0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 2.3);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 2.35);
    });
  }

  /**
   * Bullet Time dilation bass drop / recovery whoosh.
   */
  public playBulletTimeShift(entering: boolean) {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(entering ? 240 : 62, t);
    osc.frequency.exponentialRampToValueAtTime(entering ? 52 : 280, t + 0.35);
    gain.gain.setValueAtTime(0.38, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.42);
  }

  private ensureAncientAmbience() {
    if (!this.ctx || !this.masterGain || this.ancientRiftGain) return;
    try {
      const t = this.ctx.currentTime;
      // 1. Chrono-Rift / Chi resonant low harmonic drone
      const riftOsc = this.ctx.createOscillator();
      riftOsc.type = 'triangle';
      riftOsc.frequency.setValueAtTime(98, t);
      const riftFilter = this.ctx.createBiquadFilter();
      riftFilter.type = 'lowpass';
      riftFilter.frequency.setValueAtTime(210, t);
      const riftGain = this.ctx.createGain();
      riftGain.gain.setValueAtTime(0.0001, t);
      riftOsc.connect(riftFilter);
      riftFilter.connect(riftGain);
      riftGain.connect(this.masterGain);
      riftOsc.start(t);
      this.ancientRiftOsc = riftOsc;
      this.ancientRiftGain = riftGain;

      // 2. Canal & Waterwheel soft water lap
      if (this.noiseBuffer) {
        const wSrc = this.ctx.createBufferSource();
        wSrc.buffer = this.noiseBuffer;
        wSrc.loop = true;
        const wFilter = this.ctx.createBiquadFilter();
        wFilter.type = 'bandpass';
        wFilter.frequency.setValueAtTime(540, t);
        wFilter.Q.setValueAtTime(1.15, t);
        const wGain = this.ctx.createGain();
        wGain.gain.setValueAtTime(0.0001, t);
        wSrc.connect(wFilter);
        wFilter.connect(wGain);
        wGain.connect(this.masterGain);
        wSrc.start(t);
        this.ancientWaterSrc = wSrc;
        this.ancientWaterGain = wGain;
      }
    } catch {
      // Ignore autoplay errors until unlocked
    }
  }

  public updateAncientAmbience(
    active: boolean,
    riftStrength: number,
    templeStrength: number,
    waterStrength: number
  ) {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    if (!active || this.isMuted || this.tabHidden) {
      if (this.ancientRiftGain) this.ancientRiftGain.gain.setTargetAtTime(0.0001, t, 0.14);
      if (this.ancientWaterGain) this.ancientWaterGain.gain.setTargetAtTime(0.0001, t, 0.14);
      return;
    }
    if (!this.ancientRiftGain) {
      this.ensureAncientAmbience();
    }
    if (this.ancientRiftGain) {
      const targetRift = Math.max(0.0001, riftStrength * 0.048 + templeStrength * 0.012);
      this.ancientRiftGain.gain.setTargetAtTime(targetRift, t, 0.18);
    }
    if (this.ancientWaterGain) {
      const targetWater = Math.max(0.0001, waterStrength * 0.032);
      this.ancientWaterGain.gain.setTargetAtTime(targetWater, t, 0.18);
    }
  }

  public playAncientWindChime(intensity = 0.7) {
    if (this.isMuted || this.tabHidden || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const notes = [1567.98, 2093.0];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 14, t + i * 0.09);
      gain.gain.setValueAtTime(0.045 * intensity, t + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.0004, t + i * 0.09 + 1.05);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t + i * 0.09);
      osc.stop(t + i * 0.09 + 1.1);
    });
  }

  public playAncientInspect(
    kind:
      | 'rift'
      | 'gong'
      | 'mechanism'
      | 'wood_creak'
      | 'scroll'
      | 'harbor_bell'
      | 'anvil_forge'
      | 'well_echo'
      | 'kakehi'
      | 'dummy_strike'
      | 'bath_steam'
      | 'noodle_sizzle'
      | 'biwa_pluck'
      | 'horse_neigh'
      | 'viaduct_wind'
  ) {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    if (kind === 'gong') {
      this.playGong();
      return;
    }

    if (kind === 'anvil_forge') {
      // Twin ringing forge hammer clangs followed by pressurized quench steam hiss
      [0, 0.22].forEach((offset, strikeIdx) => {
        [980, 1490, 2260].forEach((freq, hIdx) => {
          const osc = this.ctx!.createOscillator();
          const gain = this.ctx!.createGain();
          osc.type = hIdx === 0 ? 'triangle' : 'sine';
          const pitchShift = strikeIdx === 0 ? 1.0 : 1.06;
          osc.frequency.setValueAtTime(freq * pitchShift, t + offset);
          gain.gain.setValueAtTime(0.16 / (hIdx + 1), t + offset);
          gain.gain.exponentialRampToValueAtTime(0.0008, t + offset + (hIdx === 0 ? 0.55 : 0.38));
          osc.connect(gain);
          gain.connect(this.masterGain!);
          osc.start(t + offset);
          osc.stop(t + offset + 0.6);
        });
      });
      if (this.noiseBuffer) {
        const hiss = this.ctx.createBufferSource();
        hiss.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(3600, t + 0.34);
        filt.frequency.exponentialRampToValueAtTime(1100, t + 0.85);
        filt.Q.setValueAtTime(1.4, t + 0.34);
        const hGain = this.ctx.createGain();
        hGain.gain.setValueAtTime(0.001, t + 0.32);
        hGain.gain.linearRampToValueAtTime(0.22, t + 0.38);
        hGain.gain.exponentialRampToValueAtTime(0.001, t + 0.92);
        hiss.connect(filt);
        filt.connect(hGain);
        hGain.connect(this.masterGain);
        hiss.start(t + 0.32);
        hiss.stop(t + 0.95);
      }
      return;
    }

    if (kind === 'well_echo') {
      // Subterranean stone shaft chord + delayed reverberant crystal chimes
      [0, 0.24, 0.5].forEach((offset, echoIdx) => {
        const volScale = echoIdx === 0 ? 1.0 : echoIdx === 1 ? 0.55 : 0.28;
        [146.83, 293.66, 440.0].forEach((freq) => {
          const osc = this.ctx!.createOscillator();
          const gain = this.ctx!.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t + offset);
          gain.gain.setValueAtTime(0.14 * volScale, t + offset);
          gain.gain.exponentialRampToValueAtTime(0.0008, t + offset + 0.72);
          osc.connect(gain);
          gain.connect(this.masterGain!);
          osc.start(t + offset);
          osc.stop(t + offset + 0.75);
        });
      });
      return;
    }

    if (kind === 'kakehi') {
      // Hollow bamboo shishi-odoshi knock on stone + soft water droplet
      const tube = this.ctx.createOscillator();
      const tubeGain = this.ctx.createGain();
      tube.type = 'triangle';
      tube.frequency.setValueAtTime(640, t + 0.04);
      tube.frequency.exponentialRampToValueAtTime(340, t + 0.14);
      tubeGain.gain.setValueAtTime(0.28, t + 0.04);
      tubeGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      tube.connect(tubeGain);
      tubeGain.connect(this.masterGain);
      tube.start(t + 0.04);
      tube.stop(t + 0.22);

      const drop = this.ctx.createOscillator();
      const dropGain = this.ctx.createGain();
      drop.type = 'sine';
      drop.frequency.setValueAtTime(760, t + 0.22);
      drop.frequency.exponentialRampToValueAtTime(1180, t + 0.3);
      dropGain.gain.setValueAtTime(0.12, t + 0.22);
      dropGain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      drop.connect(dropGain);
      dropGain.connect(this.masterGain);
      drop.start(t + 0.22);
      drop.stop(t + 0.36);
      return;
    }

    if (kind === 'dummy_strike') {
      // Three brisk wooden martial strikes on Wing Chun training dummy
      [0, 0.11, 0.23].forEach((offset, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        const base = idx === 2 ? 310 : 250 + idx * 35;
        osc.frequency.setValueAtTime(base, t + offset);
        osc.frequency.exponentialRampToValueAtTime(115, t + offset + 0.08);
        gain.gain.setValueAtTime(0.25, t + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.1);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t + offset);
        osc.stop(t + offset + 0.11);
      });
      return;
    }

    if (kind === 'rift') {
      [392.0, 587.33, 783.99, 1174.66].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + idx * 0.05);
        gain.gain.setValueAtTime(0.18, t + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + idx * 0.05 + 0.85);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t + idx * 0.05);
        osc.stop(t + idx * 0.05 + 0.9);
      });
      return;
    }

    if (kind === 'wood_creak') {
      // Uguisubari nightingale floor plank chirp
      [0, 0.085].forEach((offset, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        const f0 = idx === 0 ? 1280 : 1480;
        const f1 = idx === 0 ? 1860 : 2120;
        osc.frequency.setValueAtTime(f0, t + offset);
        osc.frequency.exponentialRampToValueAtTime(f1, t + offset + 0.055);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.92, t + offset + 0.11);
        gain.gain.setValueAtTime(0.14, t + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.12);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t + offset);
        osc.stop(t + offset + 0.13);
      });
      return;
    }

    if (kind === 'mechanism') {
      [320, 480].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, t + idx * 0.07);
        gain.gain.setValueAtTime(0.11, t + idx * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.07 + 0.12);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t + idx * 0.07);
        osc.stop(t + idx * 0.07 + 0.14);
      });
      return;
    }

    if (kind === 'harbor_bell') {
      [523.25, 783.99].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + idx * 0.04);
        gain.gain.setValueAtTime(0.18, t + idx * 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + idx * 0.04 + 0.95);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t + idx * 0.04);
        osc.stop(t + idx * 0.04 + 1.0);
      });
      return;
    }

    if (kind === 'bath_steam') {
      if (this.noiseBuffer) {
        const steam = this.ctx.createBufferSource();
        steam.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(1400, t);
        filt.frequency.exponentialRampToValueAtTime(650, t + 0.7);
        filt.Q.setValueAtTime(1.1, t);
        const sGain = this.ctx.createGain();
        sGain.gain.setValueAtTime(0.001, t);
        sGain.gain.linearRampToValueAtTime(0.16, t + 0.12);
        sGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.75);
        steam.connect(filt);
        filt.connect(sGain);
        sGain.connect(this.masterGain);
        steam.start(t);
        steam.stop(t + 0.78);
      }
      // Wooden bath bucket knock + soft water drop
      const bucket = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bucket.type = 'triangle';
      bucket.frequency.setValueAtTime(320, t + 0.05);
      bucket.frequency.exponentialRampToValueAtTime(185, t + 0.15);
      bGain.gain.setValueAtTime(0.18, t + 0.05);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      bucket.connect(bGain);
      bGain.connect(this.masterGain);
      bucket.start(t + 0.05);
      bucket.stop(t + 0.2);
      return;
    }

    if (kind === 'noodle_sizzle') {
      if (this.noiseBuffer) {
        const sizzle = this.ctx.createBufferSource();
        sizzle.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'highpass';
        filt.frequency.setValueAtTime(2800, t);
        const sGain = this.ctx.createGain();
        sGain.gain.setValueAtTime(0.12, t);
        sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
        sizzle.connect(filt);
        filt.connect(sGain);
        sGain.connect(this.masterGain);
        sizzle.start(t);
        sizzle.stop(t + 0.55);
      }
      // Ceramic ramen bowl clink
      [1480, 2240].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + 0.06 + idx * 0.07);
        gain.gain.setValueAtTime(0.12, t + 0.06 + idx * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.28 + idx * 0.07);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t + 0.06 + idx * 0.07);
        osc.stop(t + 0.31 + idx * 0.07);
      });
      return;
    }

    if (kind === 'biwa_pluck') {
      // Expressive pentatonic biwa lute strum arpeggio
      [293.66, 392.0, 440.0, 587.33].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const over = this.ctx!.createOscillator();
        const filt = this.ctx!.createBiquadFilter();
        const gain = this.ctx!.createGain();
        const start = t + idx * 0.065;
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, start);
        over.type = 'triangle';
        over.frequency.setValueAtTime(freq * 2, start);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(2400, start);
        filt.frequency.exponentialRampToValueAtTime(520, start + 0.45);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.14, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.55);
        osc.connect(filt);
        over.connect(filt);
        filt.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(start);
        over.start(start);
        osc.stop(start + 0.58);
        over.stop(start + 0.58);
      });
      return;
    }

    if (kind === 'horse_neigh') {
      // Expressive harmonic equine whinny + warm bronze stirrup ring
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(420, t);
      osc1.frequency.exponentialRampToValueAtTime(760, t + 0.12);
      osc1.frequency.exponentialRampToValueAtTime(340, t + 0.52);

      osc2.frequency.setValueAtTime(630, t);
      osc2.frequency.exponentialRampToValueAtTime(1020, t + 0.12);
      osc2.frequency.exponentialRampToValueAtTime(480, t + 0.52);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(22, t);
      lfoGain.gain.setValueAtTime(28, t);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);

      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(1150, t);
      filt.Q.setValueAtTime(2.2, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.56);

      osc1.connect(filt);
      osc2.connect(filt);
      filt.connect(gain);
      gain.connect(this.masterGain);

      osc1.start(t);
      osc2.start(t);
      lfo.start(t);
      osc1.stop(t + 0.58);
      osc2.stop(t + 0.58);
      lfo.stop(t + 0.58);
      return;
    }

    if (kind === 'viaduct_wind') {
      // High stone viaduct night gust + temple wind-chime harmonic
      if (this.noiseBuffer) {
        const gust = this.ctx.createBufferSource();
        gust.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(420, t);
        filt.frequency.exponentialRampToValueAtTime(1100, t + 0.45);
        filt.frequency.exponentialRampToValueAtTime(380, t + 1.05);
        filt.Q.setValueAtTime(1.6, t);
        const gGain = this.ctx.createGain();
        gGain.gain.setValueAtTime(0.001, t);
        gGain.gain.linearRampToValueAtTime(0.16, t + 0.28);
        gGain.gain.exponentialRampToValueAtTime(0.0008, t + 1.1);
        gust.connect(filt);
        filt.connect(gGain);
        gGain.connect(this.masterGain);
        gust.start(t);
        gust.stop(t + 1.15);
      }
      [659.25, 987.77].forEach((freq, idx) => {
        const chime = this.ctx!.createOscillator();
        const cGain = this.ctx!.createGain();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(freq, t + 0.1 + idx * 0.08);
        cGain.gain.setValueAtTime(0.11, t + 0.1 + idx * 0.08);
        cGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.95);
        chime.connect(cGain);
        cGain.connect(this.masterGain!);
        chime.start(t + 0.1 + idx * 0.08);
        chime.stop(t + 1.0);
      });
      return;
    }

    // Default 'scroll': parchment shimmer + jade chime
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(2400, t);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.12, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      n.connect(filt);
      filt.connect(nGain);
      nGain.connect(this.masterGain);
      n.start(t);
      n.stop(t + 0.18);
    }
    const bell = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(880, t + 0.04);
    bGain.gain.setValueAtTime(0.16, t + 0.04);
    bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    bell.connect(bGain);
    bGain.connect(this.masterGain);
    bell.start(t + 0.04);
    bell.stop(t + 0.48);
  }

  public playBambooRustle() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(1950, t);
      filt.Q.setValueAtTime(1.8, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      src.connect(filt);
      filt.connect(gain);
      gain.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.26);
    }
    const clack = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    clack.type = 'triangle';
    clack.frequency.setValueAtTime(480, t);
    clack.frequency.exponentialRampToValueAtTime(220, t + 0.06);
    cGain.gain.setValueAtTime(0.09, t);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    clack.connect(cGain);
    cGain.connect(this.masterGain);
    clack.start(t);
    clack.stop(t + 0.08);
  }

  public playHorseHoof(isGallop = false) {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    // Dual stone-slate clip-clop transient
    const offsets = isGallop ? [0, 0.048] : [0];
    offsets.forEach((off, idx) => {
      const osc = this.ctx!.createOscillator();
      const filt = this.ctx!.createBiquadFilter();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      const baseFreq = (idx === 0 ? 290 : 340) + Math.random() * 45;
      osc.frequency.setValueAtTime(baseFreq, t + off);
      osc.frequency.exponentialRampToValueAtTime(95, t + off + 0.055);

      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(750 + idx * 140, t + off);
      filt.Q.setValueAtTime(2.0, t + off);

      const vol = isGallop ? 0.14 : 0.095;
      gain.gain.setValueAtTime(vol, t + off);
      gain.gain.exponentialRampToValueAtTime(0.001, t + off + 0.065);

      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t + off);
      osc.stop(t + off + 0.075);
    });
  }

  public playHorseMount(mounting = true) {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    // Saddle leather creak + bronze bridle chime
    const creak = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    creak.type = 'triangle';
    creak.frequency.setValueAtTime(mounting ? 140 : 190, t);
    creak.frequency.exponentialRampToValueAtTime(mounting ? 230 : 110, t + 0.14);
    cGain.gain.setValueAtTime(0.18, t);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    creak.connect(cGain);
    cGain.connect(this.masterGain);
    creak.start(t);
    creak.stop(t + 0.18);

    if (mounting) {
      this.playAncientInspect('horse_neigh');
    }
  }
}

export const soundEngine = new SoundEngine();

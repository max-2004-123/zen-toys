// Pluvio — Procedural Rain, Thunder, Fireplace & Lo-fi Rhodes Soundscape (Web Audio API)
(function (global) {
  const LOFI_CHORDS = [
    [174.61, 220.0, 261.63, 329.63, 392.0],   // Fmaj9
    [164.81, 196.0, 246.94, 293.66, 392.0],   // Em7
    [146.83, 174.61, 220.0, 261.63, 329.63],  // Dm9
    [130.81, 164.81, 196.0, 246.94, 293.66],  // Cmaj9
    [220.0, 261.63, 329.63, 392.0, 493.88],   // Am9
    [196.0, 246.94, 293.66, 329.63, 440.0]    // G6/9
  ];

  class RainSoundscape {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.enabled = false;
      this.rainIntensity = 0.6;

      this.volumes = {
        rain: 0.75,
        thunder: 0.45,
        fire: 0.35,
        lofi: 0.45
      };

      this.gains = {};
      this.rainFilter = null;
      this.chordTimer = null;
      this.crackleTimer = null;
      this.chordIndex = 0;
    }

    createNoiseBuffer(ctx, seconds = 4, type = 'pink') {
      const length = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        if (type === 'brown') {
          let last = 0;
          for (let i = 0; i < length; i++) {
            const white = Math.random() * 2 - 1;
            last = (last + 0.02 * white) / 1.02;
            data[i] = last * 3.2;
          }
        } else {
          // Pink noise approximation
          let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
          for (let i = 0; i < length; i++) {
            const w = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + w * 0.0555179;
            b1 = 0.99332 * b1 + w * 0.0750759;
            b2 = 0.96900 * b2 + w * 0.1538520;
            b3 = 0.86650 * b3 + w * 0.3104856;
            b4 = 0.55000 * b4 + w * 0.5329522;
            b5 = -0.7616 * b5 - w * 0.0168980;
            data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.045;
            b6 = w * 0.115926;
          }
        }
      }
      return buffer;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.ctx.destination);

      const pinkBuf = this.createNoiseBuffer(this.ctx, 5, 'pink');
      const brownBuf = this.createNoiseBuffer(this.ctx, 5, 'brown');
      this.brownBuf = brownBuf;

      // 1. Rain layer (filtered pink + soft brown undertone for muffled glass feel)
      const rainGain = this.ctx.createGain();
      rainGain.gain.value = this.volumes.rain * 0.55;
      rainGain.connect(this.master);
      this.gains.rain = rainGain;

      const rainLP = this.ctx.createBiquadFilter();
      rainLP.type = 'lowpass';
      rainLP.frequency.value = 950 + this.rainIntensity * 1100;
      rainLP.Q.value = 0.7;
      rainLP.connect(rainGain);
      this.rainFilter = rainLP;

      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = pinkBuf;
      rainSrc.loop = true;
      rainSrc.connect(rainLP);
      rainSrc.start();

      const rainDeep = this.ctx.createBufferSource();
      rainDeep.buffer = brownBuf;
      rainDeep.loop = true;
      const deepFilter = this.ctx.createBiquadFilter();
      deepFilter.type = 'lowpass';
      deepFilter.frequency.value = 260;
      const deepGain = this.ctx.createGain();
      deepGain.gain.value = 0.35;
      rainDeep.connect(deepFilter);
      deepFilter.connect(deepGain);
      deepGain.connect(rainGain);
      rainDeep.start();

      // 2. Fireplace warm rumble + crackle bus
      const fireGain = this.ctx.createGain();
      fireGain.gain.value = this.volumes.fire * 0.45;
      fireGain.connect(this.master);
      this.gains.fire = fireGain;

      const hearthSrc = this.ctx.createBufferSource();
      hearthSrc.buffer = brownBuf;
      hearthSrc.loop = true;
      const hearthLP = this.ctx.createBiquadFilter();
      hearthLP.type = 'lowpass';
      hearthLP.frequency.value = 140;
      const hearthGain = this.ctx.createGain();
      hearthGain.gain.value = 0.45;
      hearthSrc.connect(hearthLP);
      hearthLP.connect(hearthGain);
      hearthGain.connect(fireGain);
      hearthSrc.start();

      // 3. Thunder bus
      const thunderGain = this.ctx.createGain();
      thunderGain.gain.value = this.volumes.thunder * 0.9;
      thunderGain.connect(this.master);
      this.gains.thunder = thunderGain;

      // 4. Lo-fi Rhodes bus
      const lofiGain = this.ctx.createGain();
      lofiGain.gain.value = this.volumes.lofi * 0.32;
      lofiGain.connect(this.master);
      this.gains.lofi = lofiGain;

      this.startLoops();
    }

    startLoops() {
      // Periodic warm Lo-fi chord progression
      this.chordTimer = setInterval(() => {
        if (!this.enabled || !this.ctx || this.volumes.lofi <= 0.01) return;
        this.playLofiChord();
      }, 5400);

      // Organic fireplace crackle & glass raindrop micro-taps
      this.crackleTimer = setInterval(() => {
        if (!this.enabled || !this.ctx) return;
        if (this.volumes.fire > 0.02 && Math.random() < 0.42) {
          this.playCrackle();
        }
        if (this.volumes.rain > 0.02 && Math.random() < 0.25 + this.rainIntensity * 0.45) {
          this.playGlassTap();
        }
      }, 170);
    }

    toggle() {
      this.init();
      if (!this.ctx) return false;
      if (this.ctx.state === 'suspended') this.ctx.resume();

      this.enabled = !this.enabled;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.enabled ? 0.85 : 0.0001, now, 0.35);

      if (this.enabled && this.volumes.lofi > 0.05) {
        setTimeout(() => {
          if (this.enabled) this.playLofiChord();
        }, 450);
      }
      return this.enabled;
    }

    setVolume(channel, normVal) {
      this.volumes[channel] = normVal;
      if (!this.ctx || !this.gains[channel]) return;
      const scales = { rain: 0.55, thunder: 0.9, fire: 0.45, lofi: 0.32 };
      this.gains[channel].gain.setTargetAtTime(normVal * scales[channel], this.ctx.currentTime, 0.15);
    }

    setRainIntensity(normVal) {
      this.rainIntensity = normVal;
      if (!this.ctx || !this.rainFilter) return;
      const now = this.ctx.currentTime;
      this.rainFilter.frequency.setTargetAtTime(750 + normVal * 1450, now, 0.25);
      if (this.gains.rain) {
        const dynamicGain = this.volumes.rain * (0.28 + normVal * 0.42);
        this.gains.rain.gain.setTargetAtTime(dynamicGain, now, 0.25);
      }
    }

    playGlassTap() {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const freq = 900 + Math.random() * 1400;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.035);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.03 + Math.random() * 0.035, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

      osc.connect(gain);
      gain.connect(this.gains.rain);
      osc.start(now);
      osc.stop(now + 0.045);
    }

    playCrackle() {
      const now = this.ctx.currentTime;
      const dur = 0.012 + Math.random() * 0.02;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.28));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 1800 + Math.random() * 3200;
      hp.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.16 + Math.random() * 0.22;

      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.gains.fire);
      src.start(now);
    }

    playThunder(delaySec = 1.1) {
      if (!this.enabled || !this.ctx || !this.brownBuf || this.volumes.thunder <= 0.02) return;
      const start = this.ctx.currentTime + delaySec;

      const src = this.ctx.createBufferSource();
      src.buffer = this.brownBuf;
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(140, start);
      lp.frequency.exponentialRampToValueAtTime(52, start + 3.6);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.7, start + 0.28);
      env.gain.exponentialRampToValueAtTime(0.28, start + 1.1);
      env.gain.linearRampToValueAtTime(0.45, start + 1.55);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 4.4);

      src.connect(lp);
      lp.connect(env);
      env.connect(this.gains.thunder);
      src.start(start);
      src.stop(start + 4.6);
    }

    playLofiChord() {
      const now = this.ctx.currentTime;
      const chord = LOFI_CHORDS[this.chordIndex % LOFI_CHORDS.length];
      this.chordIndex++;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 920;
      lp.connect(this.gains.lofi);

      chord.forEach((freq, idx) => {
        const noteStart = now + idx * 0.085;
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, noteStart);
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, noteStart);

        const overGain = this.ctx.createGain();
        overGain.gain.value = 0.08;

        gain.gain.setValueAtTime(0.0001, noteStart);
        gain.gain.linearRampToValueAtTime(0.18, noteStart + 0.09);
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 4.9);

        osc.connect(gain);
        overtone.connect(overGain);
        overGain.connect(gain);
        gain.connect(lp);

        osc.start(noteStart);
        overtone.start(noteStart);
        osc.stop(noteStart + 5.1);
        overtone.stop(noteStart + 5.1);
      });
    }

    playWiperSwoosh() {
      if (!this.enabled || !this.ctx || !this.brownBuf) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.brownBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(320, now);
      bp.frequency.exponentialRampToValueAtTime(680, now + 0.35);
      bp.frequency.exponentialRampToValueAtTime(240, now + 0.72);
      bp.Q.value = 1.4;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.24, now + 0.16);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);

      src.connect(bp);
      bp.connect(env);
      env.connect(this.master);
      src.start(now);
      src.stop(now + 0.8);
    }
  }

  global.RainSoundscape = RainSoundscape;
})(window);

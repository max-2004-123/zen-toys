// Meadow — Cozy Countryside Breeze, Rain, Daytime Birds, Night Crickets & Petting Chimes
(function (global) {
  class FarmAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.breezeGain = null;
      this.rainGain = null;
      this.enabled = false;
      this.isNight = false;
      this.isRaining = false;
      this.natureTimer = null;
    }

    init() {
      if (this.ctx) return;
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;

      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.ctx.destination);

      // Soft pink/brown noise buffer
      const len = this.ctx.sampleRate * 4;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = (last + 0.03 * (Math.random() * 2 - 1)) / 1.03;
        data[i] = last * 2.5;
      }

      // Gentle valley breeze
      const breezeSrc = this.ctx.createBufferSource();
      breezeSrc.buffer = buf;
      breezeSrc.loop = true;
      const breezeFilter = this.ctx.createBiquadFilter();
      breezeFilter.type = 'bandpass';
      breezeFilter.frequency.value = 340;
      breezeFilter.Q.value = 0.8;
      this.breezeGain = this.ctx.createGain();
      this.breezeGain.gain.value = 0.16;
      breezeSrc.connect(breezeFilter);
      breezeFilter.connect(this.breezeGain);
      this.breezeGain.connect(this.master);
      breezeSrc.start();

      // Soft rain layer
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = buf;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 700;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = this.isRaining ? 0.24 : 0.0001;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.master);
      rainSrc.start();

      // Periodic birds (day) or crickets (night)
      this.natureTimer = setInterval(() => {
        if (!this.enabled || !this.ctx) return;
        if (this.isNight) {
          if (Math.random() < 0.55) this.playCricket();
        } else if (!this.isRaining) {
          if (Math.random() < 0.45) this.playBirdChirp();
        }
      }, 2600);
    }

    toggle() {
      this.init();
      if (!this.ctx) return false;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.enabled = !this.enabled;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.enabled ? 0.8 : 0.0001, now, 0.3);
      return this.enabled;
    }

    setAtmosphere(isNight, isRaining) {
      this.isNight = isNight;
      this.isRaining = isRaining;
      if (!this.ctx || !this.rainGain) return;
      this.rainGain.gain.setTargetAtTime(isRaining ? 0.24 : 0.0001, this.ctx.currentTime, 0.4);
    }

    playBirdChirp() {
      const now = this.ctx.currentTime;
      const base = 2100 + Math.random() * 900;
      for (let i = 0; i < 2; i++) {
        const start = now + i * 0.14;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, start);
        osc.frequency.exponentialRampToValueAtTime(base * (1.28 + Math.random() * 0.18), start + 0.07);
        osc.frequency.exponentialRampToValueAtTime(base * 0.92, start + 0.12);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.055, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);

        osc.connect(gain);
        gain.connect(this.master);
        osc.start(start);
        osc.stop(start + 0.15);
      }
    }

    playCricket() {
      const now = this.ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const start = now + i * 0.075;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(4150 + Math.random() * 120, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.022, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.055);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(start);
        osc.stop(start + 0.06);
      }
    }

    playHappyPop(pitch = 1) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const f = 523.25 * pitch;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.25, now + 0.12);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  global.FarmAudio = FarmAudio;
})(window);

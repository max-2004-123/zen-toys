// Karesansui — Procedural Sand Raking Friction, Stone Thud & Shishi-odoshi Bamboo Knock
(function (global) {
  class GardenAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.rakeGain = null;
      this.rakeFilter = null;
      this.enabled = false;
      this.bambooTimer = null;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.ctx.destination);

      // Create granular white/pink noise buffer for sand raking
      const len = this.ctx.sampleRate * 3;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        // Slightly grainy distribution
        data[i] = (Math.random() * 2 - 1) * (0.65 + 0.35 * Math.random());
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      this.rakeFilter = this.ctx.createBiquadFilter();
      this.rakeFilter.type = 'bandpass';
      this.rakeFilter.frequency.value = 1800;
      this.rakeFilter.Q.value = 1.1;

      this.rakeGain = this.ctx.createGain();
      this.rakeGain.gain.value = 0.0001;

      src.connect(this.rakeFilter);
      this.rakeFilter.connect(this.rakeGain);
      this.rakeGain.connect(this.master);
      src.start();

      // Gentle ambient breeze
      const breezeFilter = this.ctx.createBiquadFilter();
      breezeFilter.type = 'lowpass';
      breezeFilter.frequency.value = 280;
      const breezeGain = this.ctx.createGain();
      breezeGain.gain.value = 0.04;
      src.connect(breezeFilter);
      breezeFilter.connect(breezeGain);
      breezeGain.connect(this.master);

      // Periodic bamboo Shishi-odoshi clack every ~13s
      this.bambooTimer = setInterval(() => {
        if (this.enabled) this.playShishiOdoshi();
      }, 13500);
    }

    toggle() {
      this.init();
      if (!this.ctx) return false;
      if (this.ctx.state === 'suspended') this.ctx.resume();

      this.enabled = !this.enabled;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.enabled ? 0.85 : 0.0001, now, 0.2);

      if (this.enabled) {
        setTimeout(() => {
          if (this.enabled) this.playShishiOdoshi();
        }, 700);
      }
      return this.enabled;
    }

    // Live sand friction volume & tone scaled by rake speed
    onRakeMove(speedPx) {
      if (!this.enabled || !this.ctx || !this.rakeGain) return;
      const now = this.ctx.currentTime;
      const norm = Math.min(1, speedPx / 26);
      this.rakeGain.gain.setTargetAtTime(0.015 + norm * 0.22, now, 0.03);
      this.rakeFilter.frequency.setTargetAtTime(1250 + norm * 1650, now, 0.05);
    }

    stopRake() {
      if (!this.ctx || !this.rakeGain) return;
      this.rakeGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
    }

    playStonePlace() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    // Authentic hollow bamboo clack (two resonant wood formants)
    playShishiOdoshi() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;

      const freqs = [418, 865, 1340];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f * 1.03, now);
        osc.frequency.exponentialRampToValueAtTime(f, now + 0.04);

        const amp = idx === 0 ? 0.26 : idx === 1 ? 0.14 : 0.06;
        const decay = idx === 0 ? 0.28 : 0.14;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(amp, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now);
        osc.stop(now + decay + 0.05);
      });
    }
  }

  global.GardenAudio = GardenAudio;
})(window);

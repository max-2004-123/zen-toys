// Generative ambient soundscape & interactive chimes using Web Audio API
(function (global) {
  const SCALES = {
    abyss: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25], // C major pentatonic
    koi: [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99],   // D pentatonic
    cosmos: [220.0, 261.63, 329.63, 392.0, 493.88, 523.25, 659.25, 783.99] // A minor9 dreamy
  };

  class AmbientAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.droneOscs = [];
      this.enabled = false;
      this.theme = 'abyss';
      this.lastChimeTime = 0;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);

      // Soft warm ambient pad (two detuned sine/triangle oscillators through lowpass)
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      filter.Q.value = 1.2;

      const droneGain = this.ctx.createGain();
      droneGain.gain.value = 0.14;
      filter.connect(droneGain);
      droneGain.connect(this.masterGain);

      const freqs = [110, 164.81, 220.5];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx === 1 ? 'triangle' : 'sine';
        osc.frequency.value = f;
        osc.connect(filter);
        osc.start();
        this.droneOscs.push(osc);
      });
    }

    setTheme(theme) {
      this.theme = theme;
      if (!this.ctx || !this.droneOscs.length) return;
      const now = this.ctx.currentTime;
      const roots = {
        abyss: [98.0, 146.83, 196.4],
        koi: [110.0, 164.81, 220.3],
        cosmos: [82.41, 123.47, 196.0]
      }[theme] || [110, 164.81, 220];

      this.droneOscs.forEach((osc, i) => {
        osc.frequency.setTargetAtTime(roots[i], now, 0.8);
      });
    }

    toggle() {
      this.init();
      if (!this.ctx) return false;

      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }

      this.enabled = !this.enabled;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.35 : 0.0001, now, 0.25);
      return this.enabled;
    }

    playChime(intensity = 0.5, pitchOffset = 0) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastChimeTime < 0.065) return;
      this.lastChimeTime = now;

      const scale = SCALES[this.theme] || SCALES.abyss;
      const idx = Math.floor(Math.random() * scale.length);
      const freq = scale[idx] * (pitchOffset ? Math.pow(2, pitchOffset / 12) : 1);

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.006, now + 0.35);

      const peak = Math.min(0.18, 0.05 + intensity * 0.12);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.8);
    }

    playRipple() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.45);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.5);
    }
  }

  global.AmbientAudio = AmbientAudio;
})(window);

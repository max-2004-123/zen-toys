// Aurora — Velocity-Reactive Ethereal Web Audio Synthesizer
(function (global) {
  const SCALES = {
    aurora: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25, 783.99], // C major pentatonic
    cyber:  [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25],  // A minor pentatonic
    ink:    [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99]  // D yo-scale
  };

  class FluidAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.padFilter = null;
      this.padOscs = [];
      this.enabled = false;
      this.palette = 'aurora';
      this.lastHarmonicTime = 0;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.ctx.destination);

      this.padFilter = this.ctx.createBiquadFilter();
      this.padFilter.type = 'lowpass';
      this.padFilter.frequency.value = 340;
      this.padFilter.Q.value = 2.2;

      const padGain = this.ctx.createGain();
      padGain.gain.value = 0.18;
      this.padFilter.connect(padGain);
      padGain.connect(this.master);

      const roots = [130.81, 196.0, 261.9, 329.63];
      roots.forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        osc.connect(this.padFilter);
        osc.start();
        this.padOscs.push(osc);
      });
    }

    setPalette(key) {
      this.palette = key;
      if (!this.ctx || !this.padOscs.length) return;
      const now = this.ctx.currentTime;
      const roots = {
        aurora: [130.81, 196.0, 261.9, 329.63],
        cyber:  [110.0, 164.81, 220.4, 261.63],
        ink:    [146.83, 220.0, 293.9, 329.63]
      }[key] || [130.81, 196.0, 261.9, 329.63];

      this.padOscs.forEach((osc, i) => {
        osc.frequency.setTargetAtTime(roots[i], now, 0.7);
      });
    }

    toggle() {
      this.init();
      if (!this.ctx) return false;
      if (this.ctx.state === 'suspended') this.ctx.resume();

      this.enabled = !this.enabled;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.enabled ? 0.55 : 0.0001, now, 0.3);
      return this.enabled;
    }

    // Called during pointer drag to bloom the filter and emit subtle glass harmonics
    onFlow(speedNorm, normY) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;

      const targetCutoff = 340 + Math.min(1, speedNorm) * 2100;
      this.padFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);

      if (speedNorm > 0.22 && now - this.lastHarmonicTime > 0.14) {
        this.lastHarmonicTime = now;
        this.playHarmonic(normY, Math.min(1, speedNorm));
      }
    }

    relaxFilter() {
      if (!this.enabled || !this.ctx || !this.padFilter) return;
      this.padFilter.frequency.setTargetAtTime(340, this.ctx.currentTime, 0.45);
    }

    playHarmonic(normY = 0.5, intensity = 0.6) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const scale = SCALES[this.palette] || SCALES.aurora;
      const idx = Math.min(scale.length - 1, Math.max(0, Math.floor((1 - normY) * scale.length)));
      const freq = scale[idx];

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.008, now + 0.9);

      const peak = 0.04 + intensity * 0.09;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.5);
    }

    playBurst() {
      if (!this.enabled || !this.ctx) return;
      const scale = SCALES[this.palette] || SCALES.aurora;
      [0, 2, 4, 6].forEach((sIdx, i) => {
        setTimeout(() => {
          if (!this.enabled) return;
          this.playHarmonic(1 - sIdx / scale.length, 0.85);
        }, i * 65);
      });
    }
  }

  global.FluidAudio = FluidAudio;
})(window);

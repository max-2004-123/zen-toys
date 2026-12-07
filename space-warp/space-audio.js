// Hyperion — Deep Space Engine & Warp Resonance Web Audio Synthesizer
(function (global) {
  class SpaceAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.filter = null;
      this.oscs = [];
      this.baseFreqs = [55.0, 82.41, 110.2, 164.81];
      this.enabled = false;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.ctx.destination);

      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 220;
      this.filter.Q.value = 2.8;

      const bus = this.ctx.createGain();
      bus.gain.value = 0.28;
      this.filter.connect(bus);
      bus.connect(this.master);

      this.baseFreqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'sine' : idx === 1 ? 'sawtooth' : 'triangle';
        osc.frequency.value = f;
        const g = this.ctx.createGain();
        g.gain.value = idx === 1 ? 0.14 : 0.32;
        osc.connect(g);
        g.connect(this.filter);
        osc.start();
        this.oscs.push(osc);
      });
    }

    toggle() {
      this.init();
      if (!this.ctx) return false;
      if (this.ctx.state === 'suspended') this.ctx.resume();

      this.enabled = !this.enabled;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.enabled ? 0.65 : 0.0001, now, 0.35);
      return this.enabled;
    }

    // Smoothly modulate engine pitch & harmonic warmth based on current warp factor
    updateWarp(warpFactor) {
      if (!this.enabled || !this.ctx || !this.filter) return;
      const now = this.ctx.currentTime;
      const norm = Math.min(1, Math.max(0, (warpFactor - 0.2) / 14));
      const cutoff = 180 + norm * 1650;
      this.filter.frequency.setTargetAtTime(cutoff, now, 0.12);

      const pitchMult = 1 + norm * 0.48;
      this.oscs.forEach((osc, i) => {
        osc.frequency.setTargetAtTime(this.baseFreqs[i] * pitchMult, now, 0.15);
      });
    }
  }

  global.SpaceAudio = SpaceAudio;
})(window);

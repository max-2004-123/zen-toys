// Lyra — Crystalline Harp & Music-Box Web Audio Synthesizer with Stereo Echo
(function (global) {
  const SCALES = {
    pentatonic: {
      label: '五聲音階 · 光弦物理合成器',
      notes: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 1046.50]
    },
    dreamy: {
      label: '夢幻大九 · 空靈豎琴合成器',
      notes: [220.00, 246.94, 293.66, 329.63, 392.00, 440.00, 493.88, 587.33, 659.25, 739.99, 987.77]
    },
    nocturne: {
      label: '深夜小調 · 星光夜曲合成器',
      notes: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00]
    },
    hirajoshi: {
      label: '和風平調子 · 幽玄古箏合成器',
      notes: [261.63, 293.66, 311.13, 392.00, 415.30, 523.25, 587.33, 622.25, 783.99, 830.61, 1046.50]
    }
  };

  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  function freqToLabel(freq) {
    const midi = Math.round(69 + 12 * Math.log2(freq / 440));
    const name = NOTE_NAMES[((midi % 12) + 12) % 12];
    const oct = Math.floor(midi / 12) - 1;
    return `${name}${oct}`;
  }

  class HarpAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.dryBus = null;
      this.delayNode = null;
      this.feedbackGain = null;
      this.wetGain = null;

      this.enabled = false;
      this.scaleKey = 'pentatonic';
      this.echoAmount = 0.42;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.ctx.destination);

      this.dryBus = this.ctx.createGain();
      this.dryBus.gain.value = 0.82;
      this.dryBus.connect(this.master);

      // Dreamy filtered echo loop
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.36;

      const echoFilter = this.ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.value = 2200;

      this.feedbackGain = this.ctx.createGain();
      this.feedbackGain.gain.value = this.echoAmount * 0.68;

      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = this.echoAmount * 0.55;

      this.dryBus.connect(this.delayNode);
      this.delayNode.connect(echoFilter);
      echoFilter.connect(this.feedbackGain);
      this.feedbackGain.connect(this.delayNode);
      echoFilter.connect(this.wetGain);
      this.wetGain.connect(this.master);
    }

    toggle() {
      this.init();
      if (!this.ctx) return false;
      if (this.ctx.state === 'suspended') this.ctx.resume();

      this.enabled = !this.enabled;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.enabled ? 0.85 : 0.0001, now, 0.08);
      return this.enabled;
    }

    enable() {
      if (!this.enabled) return this.toggle();
      return true;
    }

    setScale(key) {
      if (SCALES[key]) this.scaleKey = key;
    }

    setEcho(normVal) {
      this.echoAmount = normVal;
      if (!this.ctx || !this.feedbackGain) return;
      const now = this.ctx.currentTime;
      this.feedbackGain.gain.setTargetAtTime(normVal * 0.68, now, 0.1);
      this.wetGain.gain.setTargetAtTime(normVal * 0.55, now, 0.1);
    }

    // Map string length (px) to a note in the active scale (shorter = higher pitch)
    getNoteForLength(lengthPx) {
      const notes = SCALES[this.scaleKey].notes;
      const clamped = Math.max(55, Math.min(340, lengthPx));
      const norm = 1 - (clamped - 55) / (340 - 55); // 0 (long/low) -> 1 (short/high)
      const idx = Math.min(notes.length - 1, Math.max(0, Math.round(norm * (notes.length - 1))));
      const freq = notes[idx];
      return { freq, idx, norm, label: freqToLabel(freq) };
    }

    pluck(lengthPx, velocity = 0.75) {
      if (!this.enabled || !this.ctx) return;
      const { freq } = this.getNoteForLength(lengthPx);
      const now = this.ctx.currentTime;
      const vel = Math.max(0.18, Math.min(1.0, velocity));

      // Fundamental warm crystal sine
      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);

      // 2nd harmonic shimmer (triangle)
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now);

      // 3rd harmonic bell ping (decays quickly)
      const osc3 = this.ctx.createOscillator();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(freq * 3, now);

      const g1 = this.ctx.createGain();
      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.linearRampToValueAtTime(0.24 * vel, now + 0.008);
      g1.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);

      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.0001, now);
      g2.gain.linearRampToValueAtTime(0.075 * vel, now + 0.005);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

      const g3 = this.ctx.createGain();
      g3.gain.setValueAtTime(0.0001, now);
      g3.gain.linearRampToValueAtTime(0.032 * vel, now + 0.003);
      g3.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

      osc1.connect(g1); g1.connect(this.dryBus);
      osc2.connect(g2); g2.connect(this.dryBus);
      osc3.connect(g3); g3.connect(this.dryBus);

      osc1.start(now); osc1.stop(now + 2.0);
      osc2.start(now); osc2.stop(now + 0.9);
      osc3.start(now); osc3.stop(now + 0.32);
    }
  }

  global.HarpAudio = HarpAudio;
  global.HARP_SCALES = SCALES;
})(window);

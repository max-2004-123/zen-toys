// Nautilus — Submarine Sonar Ping, Deep Ocean Hull Rumble & Distant Whale Song (Web Audio API)
(function (global) {
  class SonarAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.echoBus = null;
      this.enabled = false;
      this.lastWhaleTime = 0;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.ctx.destination);

      // Deep abyssal underwater pressure drone (lowpass brown noise)
      const len = this.ctx.sampleRate * 4;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        data[i] = last * 3.0;
      }

      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = buf;
      noiseSrc.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 115;

      const rumbleGain = this.ctx.createGain();
      rumbleGain.gain.value = 0.28;
      noiseSrc.connect(lp);
      lp.connect(rumbleGain);
      rumbleGain.connect(this.master);
      noiseSrc.start();

      // Cavernous underwater echo delay for sonar pings & whale calls
      this.echoBus = this.ctx.createGain();
      this.echoBus.gain.value = 0.9;
      this.echoBus.connect(this.master);

      const delay = this.ctx.createDelay(1.5);
      delay.delayTime.value = 0.55;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.42;
      const echoLP = this.ctx.createBiquadFilter();
      echoLP.type = 'lowpass';
      echoLP.frequency.value = 1500;

      this.echoBus.connect(delay);
      delay.connect(echoLP);
      echoLP.connect(fb);
      fb.connect(delay);
      echoLP.connect(this.master);
    }

    toggle() {
      this.init();
      if (!this.ctx) return false;
      if (this.ctx.state === 'suspended') this.ctx.resume();

      this.enabled = !this.enabled;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.enabled ? 0.85 : 0.0001, now, 0.25);
      return this.enabled;
    }

    playPing() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;

      // Iconic submarine sonar metallic sine ping (1318 Hz = E6)
      const osc = this.ctx.createOscillator();
      const over = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const overGain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(1318.5, now);
      osc.frequency.exponentialRampToValueAtTime(1310.0, now + 1.4);

      over.type = 'sine';
      over.frequency.setValueAtTime(2637.0, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.75);

      overGain.gain.setValueAtTime(0.0001, now);
      overGain.gain.linearRampToValueAtTime(0.045, now + 0.006);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

      osc.connect(gain);
      over.connect(overGain);
      gain.connect(this.echoBus);
      overGain.connect(this.echoBus);

      osc.start(now); osc.stop(now + 1.85);
      over.start(now); over.stop(now + 0.6);
    }

    playWhaleSong() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastWhaleTime < 5.5) return;
      this.lastWhaleTime = now;

      const start = now + 0.55;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195, start);
      osc.frequency.exponentialRampToValueAtTime(265, start + 0.9);
      osc.frequency.exponentialRampToValueAtTime(142, start + 2.8);

      lp.type = 'lowpass';
      lp.frequency.value = 460;

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 3.1);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.echoBus);

      osc.start(start);
      osc.stop(start + 3.2);
    }
  }

  global.SonarAudio = SonarAudio;
})(window);

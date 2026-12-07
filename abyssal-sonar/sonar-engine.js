// Nautilus — Active Sonar Wavefront Illumination, Trench Contours, Shipwreck & Giant Whale
(function (global) {
  const PHOSPHORS = {
    cyan:  { name: '深海青光 · 深度 3,840M', rgb: '78, 240, 255', bg: '#010810', tint: '8, 36, 52' },
    green: { name: '潛艇綠螢 · 深度 3,840M', rgb: '82, 255, 152', bg: '#010b06', tint: '10, 42, 24' },
    amber: { name: '深淵琥珀 · 深度 3,840M', rgb: '255, 188, 88', bg: '#0b0602', tint: '46, 26, 10' }
  };

  class SonarEngine {
    constructor(canvas, audio, onContact) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.audio = audio;
      this.onContact = onContact;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.phosphorKey = 'cyan';
      this.autoPing = true;
      this.autoPingTimer = 1.2;
      this.time = 0;

      this.pings = [];
      this.terrainLayers = [];
      this.jellies = [];
      this.snow = [];

      this.wreck = { x: 0, y: 0, illum: 0, pingedIds: new Set() };
      this.whale = {
        x: -220,
        y: 0,
        vx: 0.42,
        phase: 0,
        illum: 0,
        pingedIds: new Set()
      };

      this.resize();
      this.initWorld();
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.buildTerrain();
      this.wreck.x = this.width * 0.72;
      this.wreck.y = this.height * 0.80;
      if (this.whale.y === 0) this.whale.y = this.height * 0.36;
    }

    buildTerrain() {
      this.terrainLayers = [];
      const specs = [
        { yBase: this.height * 0.68, amp: 52, freq: 0.0045, step: 26, depthFade: 0.45 },
        { yBase: this.height * 0.78, amp: 44, freq: 0.0068, step: 22, depthFade: 0.75 },
        { yBase: this.height * 0.87, amp: 34, freq: 0.0095, step: 18, depthFade: 1.0 }
      ];

      specs.forEach((sp, lIdx) => {
        const pts = [];
        for (let x = 0; x <= this.width + sp.step; x += sp.step) {
          const y = sp.yBase +
            Math.sin(x * sp.freq + lIdx * 2.1) * sp.amp +
            Math.cos(x * sp.freq * 2.3 - lIdx) * (sp.amp * 0.38);
          pts.push({ x, y, illum: 0 });
        }
        this.terrainLayers.push({ pts, depthFade: sp.depthFade });
      });
    }

    initWorld() {
      this.jellies = [];
      for (let i = 0; i < 7; i++) {
        this.jellies.push({
          x: Math.random() * this.width,
          y: this.height * (0.18 + Math.random() * 0.45),
          phase: Math.random() * Math.PI * 2,
          r: 8 + Math.random() * 8,
          illum: 0
        });
      }

      this.snow = [];
      for (let i = 0; i < 70; i++) {
        this.snow.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: 0.6 + Math.random() * 1.4,
          vy: -0.15 - Math.random() * 0.25,
          vx: (Math.random() - 0.5) * 0.14,
          alpha: 0.08 + Math.random() * 0.2
        });
      }

      this.whale.x = this.width * 0.22;
      this.whale.y = this.height * 0.36;
    }

    setPhosphor(key) {
      if (PHOSPHORS[key]) this.phosphorKey = key;
    }

    emitPing(x = this.width * 0.5, y = this.height * 0.5) {
      const maxR = Math.hypot(this.width, this.height) * 0.95;
      this.pings.push({
        id: Math.random().toString(36).slice(2),
        x, y,
        r: 4,
        maxR,
        speed: 360, // px/sec
        alpha: 0.95
      });
      if (this.audio) this.audio.playPing();
    }

    update(dt) {
      const dtSec = Math.min(dt / 1000, 0.05);
      const dtScale = dtSec * 60;
      this.time += dtSec;

      // Auto-ping timer
      if (this.autoPing) {
        this.autoPingTimer -= dtSec;
        if (this.autoPingTimer <= 0) {
          this.autoPingTimer = 4.6;
          this.emitPing(this.width * 0.5, this.height * 0.5);
        }
      }

      // Whale gentle gliding
      this.whale.phase += 0.035 * dtScale;
      this.whale.x += this.whale.vx * dtScale;
      this.whale.y += Math.sin(this.whale.phase * 0.4) * 0.14 * dtScale;
      if (this.whale.x > this.width + 240) {
        this.whale.x = -240;
        this.whale.y = this.height * (0.24 + Math.random() * 0.28);
      }

      // Jellyfish drifting
      for (let i = 0; i < this.jellies.length; i++) {
        const j = this.jellies[i];
        j.phase += 0.045 * dtScale;
        j.y -= (0.12 + Math.max(0, Math.sin(j.phase)) * 0.28) * dtScale;
        j.x += Math.cos(j.phase * 0.5) * 0.15 * dtScale;
        if (j.y < -40) {
          j.y = this.height * 0.72;
          j.x = Math.random() * this.width;
        }
        j.illum = Math.max(0.06, j.illum - 0.008 * dtScale);
      }

      // Marine snow
      for (let i = 0; i < this.snow.length; i++) {
        const s = this.snow[i];
        s.x += s.vx * dtScale;
        s.y += s.vy * dtScale;
        if (s.y < 0) s.y = this.height;
        if (s.x < 0) s.x = this.width;
        if (s.x > this.width) s.x = 0;
      }

      // Decay illuminations
      this.whale.illum = Math.max(0.03, this.whale.illum - 0.0065 * dtScale);
      this.wreck.illum = Math.max(0.02, this.wreck.illum - 0.0065 * dtScale);
      for (let l = 0; l < this.terrainLayers.length; l++) {
        const pts = this.terrainLayers[l].pts;
        for (let i = 0; i < pts.length; i++) {
          pts[i].illum = Math.max(0.02, pts[i].illum - 0.0075 * dtScale);
        }
      }

      // Expand active sonar pings & illuminate objects crossed by wavefront
      const waveThickness = 26;
      for (let pIdx = this.pings.length - 1; pIdx >= 0; pIdx--) {
        const p = this.pings[pIdx];
        p.r += p.speed * dtSec;
        p.alpha = Math.max(0, 1 - p.r / p.maxR);

        // Illuminate terrain vertices
        for (let l = 0; l < this.terrainLayers.length; l++) {
          const pts = this.terrainLayers[l].pts;
          for (let i = 0; i < pts.length; i++) {
            const pt = pts[i];
            const d = Math.hypot(pt.x - p.x, pt.y - p.y);
            if (Math.abs(d - p.r) < waveThickness) {
              pt.illum = Math.max(pt.illum, p.alpha * 0.98);
            }
          }
        }

        // Illuminate jellyfish
        for (let i = 0; i < this.jellies.length; i++) {
          const j = this.jellies[i];
          if (Math.abs(Math.hypot(j.x - p.x, j.y - p.y) - p.r) < waveThickness) {
            j.illum = Math.max(j.illum, p.alpha);
          }
        }

        // Illuminate shipwreck
        const wreckDist = Math.hypot(this.wreck.x - p.x, this.wreck.y - p.y);
        if (Math.abs(wreckDist - p.r) < waveThickness) {
          this.wreck.illum = Math.max(this.wreck.illum, Math.min(1, p.alpha + 0.25));
          if (!this.wreck.pingedIds.has(p.id)) {
            this.wreck.pingedIds.add(p.id);
            if (this.onContact) this.onContact('偵測目標：未知沉船殘骸 · 3,890M');
          }
        }

        // Illuminate giant whale & trigger whale song!
        const whaleDist = Math.hypot(this.whale.x - p.x, this.whale.y - p.y);
        if (Math.abs(whaleDist - p.r) < waveThickness + 16) {
          this.whale.illum = Math.max(this.whale.illum, Math.min(1, p.alpha + 0.3));
          if (!this.whale.pingedIds.has(p.id)) {
            this.whale.pingedIds.add(p.id);
            if (this.audio) this.audio.playWhaleSong();
            if (this.onContact) this.onContact('大型生物回波：深海巨鯨 · 距離 ' + Math.round(whaleDist * 0.8) + 'M');
          }
        }

        if (p.r >= p.maxR) {
          this.wreck.pingedIds.delete(p.id);
          this.whale.pingedIds.delete(p.id);
          this.pings.splice(pIdx, 1);
        }
      }
    }

    drawRadarGrid(rgb) {
      const ctx = this.ctx;
      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const maxR = Math.min(this.width, this.height) * 0.44;

      ctx.save();
      ctx.strokeStyle = `rgba(${rgb}, 0.08)`;
      ctx.lineWidth = 1;

      // Range rings
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, (maxR / 3) * i, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Crosshairs
      ctx.beginPath();
      ctx.moveTo(cx - maxR - 20, cy);
      ctx.lineTo(cx + maxR + 20, cy);
      ctx.moveTo(cx, cy - maxR - 20);
      ctx.lineTo(cx, cy + maxR + 20);
      ctx.stroke();

      // Subtle slow rotating sweep arm
      const sweepAng = this.time * 0.45;
      ctx.strokeStyle = `rgba(${rgb}, 0.14)`;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweepAng) * maxR, cy + Math.sin(sweepAng) * maxR);
      ctx.stroke();

      ctx.restore();
    }

    drawTerrain(rgb) {
      const ctx = this.ctx;
      for (let l = 0; l < this.terrainLayers.length; l++) {
        const { pts, depthFade } = this.terrainLayers[l];
        ctx.save();
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const illum = Math.max(a.illum, b.illum) * depthFade;
          if (illum < 0.025) continue;

          ctx.strokeStyle = `rgba(${rgb}, ${(illum * 0.85).toFixed(3)})`;
          ctx.lineWidth = 1.4 + illum * 1.2;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          // Faint contour drop vertical ticks
          if (i % 3 === 0 && illum > 0.18) {
            ctx.strokeStyle = `rgba(${rgb}, ${(illum * 0.22).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(a.x, a.y + 38);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    drawWreck(rgb) {
      const w = this.wreck;
      if (w.illum < 0.03) return;
      const ctx = this.ctx;

      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(-0.12);
      ctx.strokeStyle = `rgba(${rgb}, ${(w.illum * 0.9).toFixed(3)})`;
      ctx.fillStyle = `rgba(${rgb}, ${(w.illum * 0.12).toFixed(3)})`;
      ctx.lineWidth = 1.6;

      // Sunken ship hull silhouette
      ctx.beginPath();
      ctx.moveTo(-68, 0);
      ctx.lineTo(62, -6);
      ctx.lineTo(48, 22);
      ctx.lineTo(-56, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bridge & tilted mast
      ctx.strokeRect(-22, -22, 34, 18);
      ctx.beginPath();
      ctx.moveTo(20, -4);
      ctx.lineTo(36, -54);
      ctx.moveTo(16, -34);
      ctx.lineTo(46, -30);
      ctx.stroke();

      // Target lock label when brightly lit
      if (w.illum > 0.28) {
        ctx.rotate(0.12);
        ctx.fillStyle = `rgba(${rgb}, ${(w.illum * 0.85).toFixed(3)})`;
        ctx.font = '600 10px monospace';
        ctx.fillText('[ WRECK · 3890M ]', -46, -64);
      }
      ctx.restore();
    }

    drawWhale(rgb) {
      const wh = this.whale;
      if (wh.illum < 0.035) return;
      const ctx = this.ctx;
      const tailSway = Math.sin(wh.phase) * 14;

      ctx.save();
      ctx.translate(wh.x, wh.y);

      ctx.strokeStyle = `rgba(${rgb}, ${(wh.illum * 0.95).toFixed(3)})`;
      ctx.fillStyle = `rgba(${rgb}, ${(wh.illum * 0.14).toFixed(3)})`;
      ctx.lineWidth = 1.8;

      // Majestic whale silhouette
      ctx.beginPath();
      ctx.moveTo(96, 2); // nose
      ctx.bezierCurveTo(92, -28, 36, -34, -22, -16); // dorsal arch
      ctx.quadraticCurveTo(-72, -4, -108, tailSway); // tail peduncle
      // Fluke
      ctx.lineTo(-132, tailSway - 24);
      ctx.quadraticCurveTo(-116, tailSway, -130, tailSway + 24);
      ctx.lineTo(-104, tailSway + 6);
      // Belly
      ctx.quadraticCurveTo(-56, 22, 18, 26);
      ctx.bezierCurveTo(64, 28, 96, 18, 96, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pectoral fin
      ctx.beginPath();
      ctx.moveTo(32, 14);
      ctx.quadraticCurveTo(10, 42, -12, 34);
      ctx.quadraticCurveTo(6, 20, 12, 14);
      ctx.stroke();

      // Bioluminescent sonar eye & ribs
      ctx.fillStyle = `rgba(${rgb}, ${wh.illum.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(70, 4, 2.5, 0, Math.PI * 2);
      ctx.fill();

      if (wh.illum > 0.25) {
        ctx.font = '600 10px monospace';
        ctx.fillText('[ BIO-ECHO · LEVIATHAN ]', 20, -40);
      }

      ctx.restore();
    }

    drawJellies(rgb) {
      const ctx = this.ctx;
      for (let i = 0; i < this.jellies.length; i++) {
        const j = this.jellies[i];
        if (j.illum < 0.05) continue;
        const pulse = Math.sin(j.phase) * 2;
        ctx.save();
        ctx.translate(j.x, j.y);
        ctx.strokeStyle = `rgba(${rgb}, ${(j.illum * 0.85).toFixed(3)})`;
        ctx.lineWidth = 1.3;

        // Dome
        ctx.beginPath();
        ctx.arc(0, 0, j.r + pulse * 0.4, Math.PI, 0);
        ctx.stroke();

        // Trailing tentacles
        for (let t = -1; t <= 1; t++) {
          ctx.beginPath();
          ctx.moveTo(t * (j.r * 0.45), 0);
          ctx.quadraticCurveTo(t * 6 + pulse, j.r * 1.1, t * 4 - pulse, j.r * 2.1);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    render() {
      const ctx = this.ctx;
      const ph = PHOSPHORS[this.phosphorKey];
      const rgb = ph.rgb;

      // Pitch-dark abyssal backdrop with faint center illumination
      const bg = ctx.createRadialGradient(
        this.width * 0.5, this.height * 0.48, 20,
        this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.72
      );
      bg.addColorStop(0, `rgba(${ph.tint}, 0.36)`);
      bg.addColorStop(1, ph.bg);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.width, this.height);

      // Subtle radar reticle
      this.drawRadarGrid(rgb);

      // Marine snow specks
      for (let i = 0; i < this.snow.length; i++) {
        const s = this.snow[i];
        ctx.fillStyle = `rgba(${rgb}, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Abyssal entities illuminated by sonar waves
      this.drawTerrain(rgb);
      this.drawWreck(rgb);
      this.drawJellies(rgb);
      this.drawWhale(rgb);

      // Expanding active sonar wavefronts
      ctx.save();
      for (let i = 0; i < this.pings.length; i++) {
        const p = this.pings[i];
        // Crisp leading edge
        ctx.strokeStyle = `rgba(${rgb}, ${(p.alpha * 0.92).toFixed(3)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();

        // Trailing glow halo
        ctx.strokeStyle = `rgba(${rgb}, ${(p.alpha * 0.22).toFixed(3)})`;
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.r - 6), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  global.SonarEngine = SonarEngine;
  global.SONAR_PHOSPHORS = PHOSPHORS;
})(window);

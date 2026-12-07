// Lyra — Elastic String Physics, Stardust Orbs, Ripples & Musical Presets
(function (global) {
  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy || 0.0001;
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    return { dist: Math.hypot(px - cx, py - cy), cx, cy, t };
  }

  function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) =>
      (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
    return (
      ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
      ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
    );
  }

  function pitchColor(norm) {
    // Low (0) = deep indigo/violet, Mid = cyan/mint, High (1) = golden peach
    const hue = 275 - norm * 225; // 275 (violet) -> 175 (cyan/mint) -> 50 (gold)
    return `hsl(${Math.round(hue)}, 92%, 72%)`;
  }

  class HarpEngine {
    constructor(canvas, audio) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.audio = audio;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.params = {
        tempo: 1.1,    // seconds between orb drops per emitter
        gravity: 0.24,
        bounce: 0.82
      };

      this.strings = [];
      this.emitters = [];
      this.orbs = [];
      this.ripples = [];
      this.sparks = [];
      this.bgStars = [];

      this.draftString = null; // live preview while dragging
      this.time = 0;

      this.resize();
      this.initStars();
      this.loadPreset('cascade');
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.initStars();
    }

    initStars() {
      this.bgStars = [];
      for (let i = 0; i < 95; i++) {
        this.bgStars.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: 0.6 + Math.random() * 1.6,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.16 + Math.random() * 0.45
        });
      }
    }

    addString(x1, y1, x2, y2) {
      const length = Math.hypot(x2 - x1, y2 - y1);
      if (length < 36) return null;
      const note = this.audio.getNoteForLength(length);
      const s = {
        id: Math.random().toString(36).slice(2),
        x1, y1, x2, y2,
        length,
        color: pitchColor(note.norm),
        vibAmp: 0,
        vibPhase: 0,
        glow: 0,
        lastHitAt: 0
      };
      this.strings.push(s);
      return s;
    }

    addEmitter(x, y, phaseOffset = 0) {
      this.emitters.push({
        x, y,
        timer: phaseOffset,
        pulse: 0
      });
    }

    spawnOrb(x, y, vx = 0, vy = 0.5) {
      if (this.orbs.length > 48) this.orbs.shift();
      this.orbs.push({
        x, y,
        vx: vx + (Math.random() - 0.5) * 0.25,
        vy,
        r: 5.2,
        trail: [],
        hue: 185 + Math.random() * 100,
        life: 0,
        lastStringId: null,
        lastHitTime: 0
      });
    }

    clearAll() {
      this.strings = [];
      this.orbs = [];
      this.ripples = [];
    }

    loadPreset(name) {
      this.strings = [];
      this.emitters = [];
      this.orbs = [];
      this.ripples = [];

      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const u = Math.min(this.width, this.height);

      if (name === 'cascade') {
        this.addEmitter(cx - u * 0.16, this.height * 0.16, 0.2);
        this.addString(cx - u * 0.26, cy - u * 0.16, cx - u * 0.04, cy - u * 0.06);
        this.addString(cx + u * 0.01, cy + u * 0.06, cx + u * 0.22, cy - u * 0.05);
        this.addString(cx - u * 0.22, cy + u * 0.08, cx - u * 0.02, cy + u * 0.19);
        this.addString(cx + u * 0.03, cy + u * 0.28, cx + u * 0.25, cy + u * 0.18);
        this.addString(cx - u * 0.12, cy + u * 0.34, cx + u * 0.05, cy + u * 0.32);
      } else if (name === 'hourglass') {
        this.addEmitter(cx, this.height * 0.14, 0.1);
        this.addString(cx - u * 0.22, cy - u * 0.18, cx - u * 0.02, cy - u * 0.05);
        this.addString(cx + u * 0.22, cy - u * 0.18, cx + u * 0.04, cy - u * 0.06);
        this.addString(cx - u * 0.09, cy + u * 0.08, cx + u * 0.09, cy + u * 0.04);
        this.addString(cx - u * 0.26, cy + u * 0.18, cx - u * 0.04, cy + u * 0.28);
        this.addString(cx + u * 0.04, cy + u * 0.28, cx + u * 0.26, cy + u * 0.18);
      } else if (name === 'twin') {
        this.addEmitter(cx - u * 0.2, this.height * 0.16, 0);
        this.addEmitter(cx + u * 0.2, this.height * 0.16, this.params.tempo * 0.5);
        this.addString(cx - u * 0.30, cy - u * 0.12, cx - u * 0.10, cy - u * 0.04);
        this.addString(cx + u * 0.10, cy - u * 0.04, cx + u * 0.30, cy - u * 0.12);
        this.addString(cx - u * 0.14, cy + u * 0.10, cx + u * 0.01, cy + u * 0.18);
        this.addString(cx - u * 0.01, cy + u * 0.18, cx + u * 0.14, cy + u * 0.10);
        this.addString(cx - u * 0.16, cy + u * 0.32, cx + u * 0.16, cy + u * 0.32);
      } else if (name === 'fan') {
        this.addEmitter(cx - u * 0.24, this.height * 0.16, 0.15);
        const count = 6;
        for (let i = 0; i < count; i++) {
          const frac = i / (count - 1);
          const x1 = cx - u * 0.32 + frac * u * 0.46;
          const y1 = cy - u * 0.12 + frac * u * 0.36;
          const len = u * (0.26 - frac * 0.14);
          this.addString(x1, y1, x1 + len, y1 + len * 0.34);
        }
      }
    }

    refreshStringColors() {
      for (let i = 0; i < this.strings.length; i++) {
        const s = this.strings[i];
        const note = this.audio.getNoteForLength(s.length);
        s.color = pitchColor(note.norm);
      }
    }

    pluckString(s, hitX, hitY, strength = 0.8) {
      const now = performance.now();
      if (now - s.lastHitAt < 70) return;
      s.lastHitAt = now;

      s.vibAmp = Math.min(20, 9 + strength * 11);
      s.vibPhase = 0;
      s.glow = 1.0;

      this.audio.pluck(s.length, strength);

      this.ripples.push({
        x: hitX,
        y: hitY,
        r: 6,
        maxR: 75 + strength * 55,
        alpha: 0.78,
        color: s.color
      });

      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 0.8 + Math.random() * 2.6;
        this.sparks.push({
          x: hitX,
          y: hitY,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 1.2 + Math.random() * 2.0,
          alpha: 1,
          color: s.color
        });
      }
    }

    strumLine(x1, y1, x2, y2) {
      for (let i = 0; i < this.strings.length; i++) {
        const s = this.strings[i];
        if (segmentsIntersect(x1, y1, x2, y2, s.x1, s.y1, s.x2, s.y2)) {
          const midX = (x1 + x2) * 0.5;
          const midY = (y1 + y2) * 0.5;
          this.pluckString(s, midX, midY, 0.88);
        }
      }
    }

    eraseNear(x, y) {
      for (let i = this.emitters.length - 1; i >= 0; i--) {
        if (Math.hypot(this.emitters[i].x - x, this.emitters[i].y - y) < 22) {
          this.emitters.splice(i, 1);
          return true;
        }
      }
      for (let i = this.strings.length - 1; i >= 0; i--) {
        const s = this.strings[i];
        if (distToSegment(x, y, s.x1, s.y1, s.x2, s.y2).dist < 14) {
          this.strings.splice(i, 1);
          return true;
        }
      }
      return false;
    }

    update(dt) {
      const dtSec = Math.min(dt / 1000, 0.04);
      const dtScale = dtSec * 60;
      this.time += dtSec;

      // Update emitters
      for (let i = 0; i < this.emitters.length; i++) {
        const em = this.emitters[i];
        em.timer += dtSec;
        if (em.pulse > 0) em.pulse = Math.max(0, em.pulse - 0.04 * dtScale);
        if (em.timer >= this.params.tempo) {
          em.timer -= this.params.tempo;
          em.pulse = 1;
          this.spawnOrb(em.x, em.y);
        }
      }

      // Update strings vibration decay
      for (let i = 0; i < this.strings.length; i++) {
        const s = this.strings[i];
        if (s.vibAmp > 0.05) {
          s.vibPhase += 0.65 * dtScale;
          s.vibAmp *= Math.pow(0.91, dtScale);
        } else {
          s.vibAmp = 0;
        }
        if (s.glow > 0) s.glow = Math.max(0, s.glow - 0.028 * dtScale);
      }

      // Update orbs with 2 substeps for crisp bounce detection
      const subSteps = 2;
      const subScale = dtScale / subSteps;
      const now = performance.now();

      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        o.life += dtSec;

        for (let step = 0; step < subSteps; step++) {
          o.vy += this.params.gravity * subScale;
          o.x += o.vx * subScale;
          o.y += o.vy * subScale;

          for (let j = 0; j < this.strings.length; j++) {
            const s = this.strings[j];
            if (o.lastStringId === s.id && now - o.lastHitTime < 90) continue;

            const hit = distToSegment(o.x, o.y, s.x1, s.y1, s.x2, s.y2);
            if (hit.dist < o.r + 3.5) {
              // Compute segment normal pointing toward orb
              const sdx = s.x2 - s.x1;
              const sdy = s.y2 - s.y1;
              let nx = -sdy / s.length;
              let ny = sdx / s.length;
              const toOrbX = o.x - hit.cx;
              const toOrbY = o.y - hit.cy;
              if (toOrbX * nx + toOrbY * ny < 0) {
                nx = -nx;
                ny = -ny;
              }

              const vn = o.vx * nx + o.vy * ny;
              if (vn < 0) {
                const rest = this.params.bounce;
                o.vx = (o.vx - (1 + rest) * vn * nx) * 0.995;
                o.vy = (o.vy - (1 + rest) * vn * ny) * 0.995;

                // Push out of string
                o.x = hit.cx + nx * (o.r + 4.2);
                o.y = hit.cy + ny * (o.r + 4.2);

                o.lastStringId = s.id;
                o.lastHitTime = now;

                const impact = Math.min(1, Math.abs(vn) / 9.5);
                this.pluckString(s, hit.cx, hit.cy, Math.max(0.32, impact));
              }
            }
          }
        }

        o.trail.push({ x: o.x, y: o.y });
        if (o.trail.length > 14) o.trail.shift();

        if (o.y > this.height + 60 || o.x < -80 || o.x > this.width + 80 || o.life > 28) {
          this.orbs.splice(i, 1);
        }
      }

      // Update ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.r += 2.3 * dtScale;
        r.alpha *= Math.pow(0.955, dtScale);
        if (r.r >= r.maxR || r.alpha < 0.015) this.ripples.splice(i, 1);
      }

      // Update sparks
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.x += sp.vx * dtScale;
        sp.y += sp.vy * dtScale;
        sp.vx *= 0.96;
        sp.vy *= 0.96;
        sp.alpha -= 0.025 * dtScale;
        if (sp.alpha <= 0) this.sparks.splice(i, 1);
      }
    }

    render() {
      const ctx = this.ctx;

      // Deep celestial gradient background
      const bg = ctx.createRadialGradient(
        this.width * 0.5, this.height * 0.32, 40,
        this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.78
      );
      bg.addColorStop(0, '#120e29');
      bg.addColorStop(0.55, '#09071a');
      bg.addColorStop(1, '#04030c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.width, this.height);

      // Twinkling background stars
      for (let i = 0; i < this.bgStars.length; i++) {
        const st = this.bgStars[i];
        const a = st.alpha * (0.65 + 0.35 * Math.sin(this.time * 1.4 + st.phase));
        ctx.fillStyle = `rgba(215, 220, 255, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sound ripples
      ctx.save();
      for (let i = 0; i < this.ripples.length; i++) {
        const r = this.ripples[i];
        ctx.globalAlpha = r.alpha;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Luminous elastic harp strings
      for (let i = 0; i < this.strings.length; i++) {
        const s = this.strings[i];
        const midX = (s.x1 + s.x2) * 0.5;
        const midY = (s.y1 + s.y2) * 0.5;
        const nx = -(s.y2 - s.y1) / s.length;
        const ny = (s.x2 - s.x1) / s.length;
        const offset = Math.sin(s.vibPhase) * s.vibAmp;
        const cx = midX + nx * offset;
        const cy = midY + ny * offset;

        ctx.save();
        // Soft outer glow stroke
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = 0.25 + s.glow * 0.55;
        ctx.lineWidth = 7 + s.glow * 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.quadraticCurveTo(cx, cy, s.x2, s.y2);
        ctx.stroke();

        // Crisp core string
        ctx.globalAlpha = 0.92;
        ctx.strokeStyle = s.glow > 0.2 ? '#ffffff' : s.color;
        ctx.lineWidth = 2.2 + s.glow * 1.4;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.quadraticCurveTo(cx, cy, s.x2, s.y2);
        ctx.stroke();

        // Anchor pins
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(s.x1, s.y1, 3.2, 0, Math.PI * 2);
        ctx.arc(s.x2, s.y2, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Live draft string preview while drawing
      if (this.draftString) {
        const d = this.draftString;
        const len = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
        const note = this.audio.getNoteForLength(len);
        const col = pitchColor(note.norm);
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(d.x1, d.y1);
        ctx.lineTo(d.x2, d.y2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (len >= 36) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '600 12px sans-serif';
          ctx.fillText(note.label, (d.x1 + d.x2) * 0.5 + 8, (d.y1 + d.y2) * 0.5 - 8);
        }
        ctx.restore();
      }

      // Emitters
      for (let i = 0; i < this.emitters.length; i++) {
        const em = this.emitters[i];
        const r = 10 + em.pulse * 6;
        ctx.save();
        const grad = ctx.createRadialGradient(em.x, em.y, 2, em.x, em.y, r * 2.2);
        grad.addColorStop(0, 'rgba(180, 245, 255, 0.85)');
        grad.addColorStop(1, 'rgba(140, 110, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(em.x, em.y, r * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(215, 245, 255, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(em.x, em.y, 9, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(em.x, em.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Falling stardust orbs & trails
      for (let i = 0; i < this.orbs.length; i++) {
        const o = this.orbs[i];
        const col = `hsl(${o.hue}, 95%, 78%)`;
        ctx.save();
        if (o.trail.length > 1) {
          for (let t = 1; t < o.trail.length; t++) {
            const p0 = o.trail[t - 1];
            const p1 = o.trail[t];
            const frac = t / o.trail.length;
            ctx.strokeStyle = col;
            ctx.globalAlpha = frac * 0.45;
            ctx.lineWidth = o.r * frac * 1.4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Sparks
      ctx.save();
      for (let i = 0; i < this.sparks.length; i++) {
        const sp = this.sparks[i];
        ctx.globalAlpha = Math.max(0, sp.alpha);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  global.HarpEngine = HarpEngine;
})(window);

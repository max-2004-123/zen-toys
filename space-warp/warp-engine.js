// Hyperion — 3D Starfield Warp Engine with Black Hole Gravitational Lensing, Nebula & Binary Pulsar
(function (global) {
  const SECTORS = {
    blackhole: { subtitle: '卡岡圖亞黑洞 · 重力透鏡星域' },
    nebula:    { subtitle: '獵戶星雲 · 靜謐塵霧航道' },
    pulsar:    { subtitle: '雙星脈衝 · 相對論光束星域' }
  };

  const STAR_COLORS = [
    [185, 220, 255], // O/B blue-white
    [235, 244, 255], // A crisp white
    [255, 240, 210], // F/G warm white
    [255, 205, 145], // K amber
    [160, 235, 255]  // cyan giant
  ];

  class WarpEngine {
    constructor(canvas, audio) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.audio = audio;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.sector = 'blackhole';
      this.params = {
        baseSpeed: 1.4,
        starCount: 900,
        trailStrength: 0.65
      };

      this.currentWarp = 1.4;
      this.boosting = false;
      this.distanceLY = 0;
      this.time = 0;

      // Smooth steering offset (-1 to 1)
      this.targetSteer = { x: 0, y: 0 };
      this.steer = { x: 0, y: 0 };

      this.stars = [];
      this.nebulaClouds = [];
      this.accretionParticles = [];

      this.resize();
      this.syncStars();
      this.initCelestials();
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    createStar(randomZ = true) {
      const spread = Math.max(this.width, this.height) * 1.1;
      const z = randomZ ? Math.random() * 1600 + 20 : 1600 + Math.random() * 200;
      return {
        x: (Math.random() - 0.5) * spread * 2.2,
        y: (Math.random() - 0.5) * spread * 2.2,
        z,
        pz: z,
        color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
        size: 0.7 + Math.random() * 1.4
      };
    }

    syncStars() {
      const target = this.params.starCount;
      while (this.stars.length < target) this.stars.push(this.createStar(true));
      if (this.stars.length > target) this.stars.length = target;
    }

    initCelestials() {
      this.nebulaClouds = [
        { rx: -0.22, ry: -0.14, r: 0.44, color: '138, 68, 220', alpha: 0.22, speed: 0.14 },
        { rx: 0.24,  ry: 0.12,  r: 0.48, color: '42, 165, 215', alpha: 0.18, speed: -0.11 },
        { rx: 0.02,  ry: -0.02, r: 0.36, color: '235, 82, 162', alpha: 0.15, speed: 0.09 },
        { rx: -0.16, ry: 0.22,  r: 0.34, color: '65, 225, 195', alpha: 0.12, speed: -0.16 }
      ];

      this.accretionParticles = [];
      for (let i = 0; i < 110; i++) {
        this.accretionParticles.push({
          angle: Math.random() * Math.PI * 2,
          radius: 1.18 + Math.random() * 1.75,
          speed: (0.45 + Math.random() * 0.9) * (Math.random() < 0.85 ? 1 : 0.6),
          size: 0.8 + Math.random() * 2.1,
          warmth: Math.random()
        });
      }
    }

    setSector(key) {
      if (SECTORS[key]) this.sector = key;
    }

    update(dt) {
      const dtSec = Math.min(dt / 1000, 0.05);
      const dtScale = dtSec * 60;
      this.time += dtSec;

      // Smoothly interpolate warp speed (boost jumps to 14x!)
      const targetWarp = this.boosting ? Math.max(12.5, this.params.baseSpeed * 3.8) : this.params.baseSpeed;
      this.currentWarp += (targetWarp - this.currentWarp) * Math.min(1, 0.07 * dtScale);

      // Smooth steering inertia
      this.steer.x += (this.targetSteer.x - this.steer.x) * Math.min(1, 0.055 * dtScale);
      this.steer.y += (this.targetSteer.y - this.steer.y) * Math.min(1, 0.055 * dtScale);

      this.distanceLY += this.currentWarp * dtSec * 0.42;
      if (this.audio) this.audio.updateWarp(this.currentWarp);

      const moveZ = this.currentWarp * 7.2 * dtScale;
      const steerShiftX = -this.steer.x * (6 + this.currentWarp * 1.1) * dtScale;
      const steerShiftY = -this.steer.y * (6 + this.currentWarp * 1.1) * dtScale;

      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        s.pz = s.z;
        s.z -= moveZ;
        s.x += steerShiftX * (1600 / Math.max(120, s.z)) * 0.14;
        s.y += steerShiftY * (1600 / Math.max(120, s.z)) * 0.14;

        if (s.z <= 12) {
          const fresh = this.createStar(false);
          s.x = fresh.x;
          s.y = fresh.y;
          s.z = fresh.z;
          s.pz = fresh.z;
        }
      }

      // Spin black hole accretion particles
      for (let i = 0; i < this.accretionParticles.length; i++) {
        const p = this.accretionParticles[i];
        p.angle += (p.speed / p.radius) * dtSec * (1 + this.currentWarp * 0.06);
      }
    }

    drawBlackHole(cx, cy) {
      const ctx = this.ctx;
      const baseR = Math.min(this.width, this.height) * 0.115;

      ctx.save();
      ctx.translate(cx, cy);

      // Outer golden-amber gravitational halo
      const halo = ctx.createRadialGradient(0, 0, baseR * 0.9, 0, 0, baseR * 3.8);
      halo.addColorStop(0, 'rgba(255, 195, 115, 0.42)');
      halo.addColorStop(0.28, 'rgba(255, 128, 52, 0.22)');
      halo.addColorStop(0.65, 'rgba(130, 58, 120, 0.07)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 3.8, 0, Math.PI * 2);
      ctx.fill();

      // Upper & lower lensed photon arch (warped light from back of accretion disk)
      ctx.save();
      ctx.rotate(-0.14);
      const archGrad = ctx.createRadialGradient(0, 0, baseR * 0.96, 0, 0, baseR * 1.48);
      archGrad.addColorStop(0, 'rgba(255, 240, 200, 0.92)');
      archGrad.addColorStop(0.35, 'rgba(255, 165, 78, 0.55)');
      archGrad.addColorStop(1, 'rgba(255, 110, 40, 0)');
      ctx.fillStyle = archGrad;
      ctx.beginPath();
      ctx.ellipse(0, -baseR * 0.06, baseR * 1.46, baseR * 1.38, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, baseR * 0.06, baseR * 1.34, baseR * 1.24, 0, 0, Math.PI);
      ctx.fill();
      ctx.restore();

      // Pitch-black Event Horizon
      ctx.fillStyle = '#010104';
      ctx.beginPath();
      ctx.arc(0, 0, baseR, 0, Math.PI * 2);
      ctx.fill();

      // Razor-thin glowing photon ring
      ctx.strokeStyle = 'rgba(255, 232, 185, 0.88)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 1.02, 0, Math.PI * 2);
      ctx.stroke();

      // Foreground tilted accretion disk
      ctx.save();
      ctx.rotate(-0.14);

      const diskGrad = ctx.createLinearGradient(-baseR * 3.1, 0, baseR * 3.1, 0);
      diskGrad.addColorStop(0, 'rgba(255, 115, 45, 0)');
      diskGrad.addColorStop(0.22, 'rgba(255, 155, 72, 0.72)');
      diskGrad.addColorStop(0.5, 'rgba(255, 245, 215, 0.95)');
      diskGrad.addColorStop(0.78, 'rgba(255, 155, 72, 0.72)');
      diskGrad.addColorStop(1, 'rgba(255, 115, 45, 0)');

      ctx.strokeStyle = diskGrad;
      ctx.lineWidth = baseR * 0.24;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(0, 0, baseR * 2.55, baseR * 0.32, 0, 0.04, Math.PI - 0.04);
      ctx.stroke();

      // Swirling plasma motes in disk
      for (let i = 0; i < this.accretionParticles.length; i++) {
        const p = this.accretionParticles[i];
        const px = Math.cos(p.angle) * baseR * p.radius * 1.35;
        const py = Math.sin(p.angle) * baseR * p.radius * 0.2;
        // Skip behind event horizon
        if (Math.sin(p.angle) < 0 && Math.hypot(px, py) < baseR * 0.98) continue;
        const alpha = 0.28 + 0.55 * (0.5 + 0.5 * Math.sin(p.angle));
        ctx.fillStyle = p.warmth > 0.4
          ? `rgba(255, 224, 165, ${alpha.toFixed(2)})`
          : `rgba(255, 145, 72, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      ctx.restore();
    }

    drawNebula(cx, cy) {
      const ctx = this.ctx;
      const minDim = Math.min(this.width, this.height);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < this.nebulaClouds.length; i++) {
        const n = this.nebulaClouds[i];
        const nx = cx + n.rx * this.width + Math.sin(this.time * n.speed + i) * 35;
        const ny = cy + n.ry * this.height + Math.cos(this.time * n.speed * 0.8 + i) * 25;
        const nr = n.r * minDim;
        const grad = ctx.createRadialGradient(nx, ny, nr * 0.08, nx, ny, nr);
        grad.addColorStop(0, `rgba(${n.color}, ${n.alpha})`);
        grad.addColorStop(0.55, `rgba(${n.color}, ${(n.alpha * 0.45).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${n.color}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(nx, ny, nr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Distant ringed gas giant silhouette
      const px = cx + this.width * 0.16;
      const py = cy - this.height * 0.06;
      const pr = minDim * 0.075;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.28);

      // Planet shadow body + rim light
      const pGrad = ctx.createRadialGradient(-pr * 0.4, -pr * 0.35, pr * 0.1, 0, 0, pr);
      pGrad.addColorStop(0, '#5a4388');
      pGrad.addColorStop(0.55, '#19142e');
      pGrad.addColorStop(1, '#070612');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(0, 0, pr, 0, Math.PI * 2);
      ctx.fill();

      // Glowing planetary rings
      ctx.strokeStyle = 'rgba(210, 185, 255, 0.38)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 2.1, pr * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(130, 220, 255, 0.25)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 2.45, pr * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawBinaryPulsar(cx, cy) {
      const ctx = this.ctx;
      const orbitR = Math.min(this.width, this.height) * 0.085;
      const ang = this.time * 0.65;

      const x1 = cx + Math.cos(ang) * orbitR;
      const y1 = cy + Math.sin(ang) * orbitR * 0.45;
      const x2 = cx - Math.cos(ang) * orbitR;
      const y2 = cy - Math.sin(ang) * orbitR * 0.45;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Rotating relativistic pulsar beams from star 1
      ctx.save();
      ctx.translate(x1, y1);
      ctx.rotate(this.time * 2.2);
      const beamLen = Math.max(this.width, this.height) * 0.72;
      const bGrad = ctx.createLinearGradient(-beamLen, 0, beamLen, 0);
      bGrad.addColorStop(0, 'rgba(85, 225, 255, 0)');
      bGrad.addColorStop(0.45, 'rgba(115, 235, 255, 0.28)');
      bGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.75)');
      bGrad.addColorStop(0.55, 'rgba(115, 235, 255, 0.28)');
      bGrad.addColorStop(1, 'rgba(85, 225, 255, 0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(-beamLen, -26);
      ctx.lineTo(beamLen, 26);
      ctx.lineTo(beamLen, -26);
      ctx.lineTo(-beamLen, 26);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Star 1 (Blue-white pulsar)
      const g1 = ctx.createRadialGradient(x1, y1, 2, x1, y1, 78);
      g1.addColorStop(0, '#ffffff');
      g1.addColorStop(0.22, 'rgba(110, 230, 255, 0.85)');
      g1.addColorStop(1, 'rgba(70, 140, 255, 0)');
      ctx.fillStyle = g1;
      ctx.beginPath();
      ctx.arc(x1, y1, 78, 0, Math.PI * 2);
      ctx.fill();

      // Star 2 (Warm rose-gold companion)
      const g2 = ctx.createRadialGradient(x2, y2, 2, x2, y2, 64);
      g2.addColorStop(0, '#fff7e6');
      g2.addColorStop(0.28, 'rgba(255, 148, 115, 0.82)');
      g2.addColorStop(1, 'rgba(220, 75, 130, 0)');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(x2, y2, 64, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    render() {
      const ctx = this.ctx;
      // Subtle motion trail persistence that lengthens during warp
      const fadeAlpha = Math.max(0.18, 0.62 - this.params.trailStrength * 0.35 - Math.min(0.16, this.currentWarp * 0.012));
      ctx.fillStyle = `rgba(2, 4, 12, ${fadeAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);

      const cx = this.width * 0.5 - this.steer.x * this.width * 0.14;
      const cy = this.height * 0.5 - this.steer.y * this.height * 0.14;

      // Background nebula clouds before stars
      if (this.sector === 'nebula') {
        this.drawNebula(cx, cy);
      }

      // Project & render 3D starfield (with gravitational lensing near Black Hole!)
      const fov = 420;
      const isBH = this.sector === 'blackhole';
      const bhRadius = Math.min(this.width, this.height) * 0.115;
      const einsteinSq = (bhRadius * 1.45) * (bhRadius * 1.45);

      ctx.save();
      ctx.lineCap = 'round';

      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const scale = fov / s.z;
        const pScale = fov / s.pz;

        let sx = cx + s.x * scale;
        let sy = cy + s.y * scale;
        let px = cx + s.x * pScale;
        let py = cy + s.y * pScale;

        // Apply Einstein gravitational lensing around the black hole
        if (isBH) {
          const dx = sx - cx;
          const dy = sy - cy;
          const dist = Math.hypot(dx, dy);
          if (dist < bhRadius * 0.92) continue;
          if (dist < bhRadius * 4.5 && dist > 1) {
            const deflect = einsteinSq / (dist * dist * 1.35 + bhRadius * 12);
            const push = Math.min(bhRadius * 1.1, deflect * bhRadius * 1.2);
            sx += (dx / dist) * push;
            sy += (dy / dist) * push;
            px += (dx / dist) * push;
            py += (dy / dist) * push;
          }
        }

        if (sx < -40 || sx > this.width + 40 || sy < -40 || sy > this.height + 40) continue;

        const depthAlpha = Math.min(1, (1 - s.z / 1650) * 1.35);
        const r = Math.max(0.6, s.size * scale * 0.55);
        const [cr, cg, cb] = s.color;

        // Blue-shift tint at high warp
        const warpShift = Math.min(1, Math.max(0, (this.currentWarp - 2.5) / 10));
        const rCol = Math.round(cr * (1 - warpShift * 0.25) + 140 * warpShift * 0.25);
        const gCol = Math.round(cg * (1 - warpShift * 0.1) + 225 * warpShift * 0.1);
        const bCol = Math.min(255, Math.round(cb + 55 * warpShift));

        const streakDist = Math.hypot(sx - px, sy - py);
        if (streakDist > 1.8) {
          ctx.strokeStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${(depthAlpha * 0.92).toFixed(3)})`;
          ctx.lineWidth = Math.min(2.6, r * 1.25);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${depthAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.min(2.8, r), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Render foreground celestial landmark
      if (this.sector === 'blackhole') {
        this.drawBlackHole(cx, cy);
      } else if (this.sector === 'pulsar') {
        this.drawBinaryPulsar(cx, cy);
      }
    }
  }

  global.WarpEngine = WarpEngine;
  global.SPACE_SECTORS = SECTORS;
})(window);

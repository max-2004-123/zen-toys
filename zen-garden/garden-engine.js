// Karesansui — Heightmap Lit Zen Sand Garden, Mossy Stones & Drifting Petals
(function (global) {
  const MOODS = {
    kyoto: {
      subtitle: '白川白砂 · 京都枯山水庭園',
      baseRGB: [222, 216, 204],
      shadeStrength: 44,
      lightDir: [-0.62, -0.78],
      shadowColor: 'rgba(62, 54, 42, 0.34)',
      stoneBase: '#4f5250',
      stoneHighlight: '#7c7e79',
      mossColor: 'rgba(92, 128, 72, 0.72)',
      leafType: 'sakura'
    },
    autumn: {
      subtitle: '楓紅夕照 · 暮色枯山水庭園',
      baseRGB: [212, 186, 158],
      shadeStrength: 50,
      lightDir: [-0.82, -0.57],
      shadowColor: 'rgba(66, 38, 22, 0.42)',
      stoneBase: '#4e4642',
      stoneHighlight: '#886e5c',
      mossColor: 'rgba(118, 120, 56, 0.68)',
      leafType: 'maple'
    },
    moon: {
      subtitle: '月下幽玄 · 銀夜枯山水庭園',
      baseRGB: [148, 162, 182],
      shadeStrength: 46,
      lightDir: [0.58, -0.81],
      shadowColor: 'rgba(12, 18, 32, 0.5)',
      stoneBase: '#2f3744',
      stoneHighlight: '#5e6d84',
      mossColor: 'rgba(62, 102, 86, 0.65)',
      leafType: 'moonpetal'
    }
  };

  class GardenEngine {
    constructor(canvas, audio) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.audio = audio;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.moodKey = 'kyoto';
      this.gridScale = 0.5; // Heightmap resolution ratio (crisp & super fast)

      this.sandCanvas = document.createElement('canvas');
      this.sandCtx = this.sandCanvas.getContext('2d');

      this.stones = [];
      this.leaves = [];
      this.time = 0;

      this.resize();
      this.initLeaves();
      this.seedClassicGarden();
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      this.gw = Math.max(240, Math.floor(this.width * this.gridScale));
      this.gh = Math.max(160, Math.floor(this.height * this.gridScale));

      this.sandCanvas.width = this.gw;
      this.sandCanvas.height = this.gh;
      this.sandImage = this.sandCtx.createImageData(this.gw, this.gh);

      this.heightMap = new Float32Array(this.gw * this.gh);
      this.grainMap = new Float32Array(this.gw * this.gh);
      for (let i = 0; i < this.grainMap.length; i++) {
        this.grainMap[i] = (Math.random() - 0.5) * 14;
      }

      this.flattenSand(false);
    }

    initLeaves() {
      this.leaves = [];
      for (let i = 0; i < 16; i++) {
        this.leaves.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: 0.28 + Math.random() * 0.45,
          vy: 0.18 + Math.random() * 0.35,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.03,
          size: 4.5 + Math.random() * 4.5,
          sway: Math.random() * Math.PI * 2
        });
      }
    }

    seedClassicGarden() {
      this.stones = [];
      const w = this.width;
      const h = this.height;
      // Classic Kyoto Sanzon-seki (triad rock arrangement)
      this.addStone(w * 0.34, h * 0.46, 38, false);
      this.addStone(w * 0.40, h * 0.52, 22, false);
      this.addStone(w * 0.67, h * 0.56, 32, false);

      // Gentle horizontal zen wave background + stone ripples
      this.rakeHorizontalBase();
      this.rakeConcentricAroundStones();
    }

    setMood(key) {
      if (!MOODS[key]) return;
      this.moodKey = key;
      this.shadeRegion(0, 0, this.gw - 1, this.gh - 1);
    }

    flattenSand(redraw = true) {
      this.heightMap.fill(0);
      if (redraw) this.shadeRegion(0, 0, this.gw - 1, this.gh - 1);
    }

    rakeHorizontalBase() {
      for (let y = 0; y < this.gh; y++) {
        const wave = Math.sin(y * 0.52) * 0.42;
        const row = y * this.gw;
        for (let x = 0; x < this.gw; x++) {
          this.heightMap[row + x] = wave;
        }
      }
      this.shadeRegion(0, 0, this.gw - 1, this.gh - 1);
    }

    rakeConcentricAroundStones() {
      for (let s = 0; s < this.stones.length; s++) {
        const st = this.stones[s];
        const gx = st.x * this.gridScale;
        const gy = st.y * this.gridScale;
        const innerR = (st.r + 4) * this.gridScale;
        const outerR = (st.r + 74) * this.gridScale;

        const minX = Math.max(1, Math.floor(gx - outerR - 2));
        const maxX = Math.min(this.gw - 2, Math.ceil(gx + outerR + 2));
        const minY = Math.max(1, Math.floor(gy - outerR - 2));
        const maxY = Math.min(this.gh - 2, Math.ceil(gy + outerR + 2));

        for (let y = minY; y <= maxY; y++) {
          for (let x = minX; x <= maxX; x++) {
            const d = Math.hypot(x - gx, y - gy);
            if (d >= innerR && d <= outerR) {
              const t = (d - innerR) / (outerR - innerR);
              const env = Math.sin(t * Math.PI); // smooth fade in/out
              const ripple = Math.sin((d - innerR) * 0.65) * 0.95;
              const idx = y * this.gw + x;
              this.heightMap[idx] = this.heightMap[idx] * (1 - env * 0.85) + ripple * env;
            }
          }
        }
        this.shadeRegion(minX - 1, minY - 1, maxX + 1, maxY + 1);
      }
    }

    addStone(x, y, radius = null, playSound = true) {
      const r = radius || (22 + Math.random() * 22);
      const pts = [];
      const segs = 11;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const rad = r * (0.78 + Math.random() * 0.34);
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad * (0.76 + Math.random() * 0.2) });
      }
      this.stones.push({
        x, y, r,
        pts,
        mossAngle: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2
      });
      if (playSound && this.audio) this.audio.playStonePlace();
    }

    removeStoneNear(x, y) {
      for (let i = this.stones.length - 1; i >= 0; i--) {
        const s = this.stones[i];
        if (Math.hypot(s.x - x, s.y - y) < s.r + 12) {
          this.stones.splice(i, 1);
          return true;
        }
      }
      return false;
    }

    // Stamp a multi-tine rake or smooth brush along stroke direction
    rakeStamp(x, y, dirX, dirY, tool) {
      const gx = x * this.gridScale;
      const gy = y * this.gridScale;
      const len = Math.hypot(dirX, dirY) || 1;
      const tx = dirX / len;
      const ty = dirY / len;
      const nx = -ty;
      const ny = tx;

      const isSmooth = tool === 'smooth';
      const tines = tool === 'rake3' ? 3 : tool === 'rake7' ? 7 : 5;
      const halfWidth = (tool === 'rake3' ? 28 : tool === 'rake7' ? 30 : 28) * this.gridScale;
      const halfLen = 7 * this.gridScale;

      const bound = Math.ceil(halfWidth + halfLen + 4);
      const minX = Math.max(1, Math.floor(gx - bound));
      const maxX = Math.min(this.gw - 2, Math.ceil(gx + bound));
      const minY = Math.max(1, Math.floor(gy - bound));
      const maxY = Math.min(this.gh - 2, Math.ceil(gy + bound));

      for (let py = minY; py <= maxY; py++) {
        for (let px = minX; px <= maxX; px++) {
          const dx = px - gx;
          const dy = py - gy;
          const along = dx * tx + dy * ty;
          const across = dx * nx + dy * ny;

          if (Math.abs(along) > halfLen || Math.abs(across) > halfWidth) continue;

          const falloffAlong = Math.cos((along / halfLen) * Math.PI * 0.5);
          const falloffAcross = Math.cos((across / halfWidth) * Math.PI * 0.5);
          const weight = falloffAlong * Math.pow(Math.max(0, falloffAcross), 0.35);
          const idx = py * this.gw + px;

          if (isSmooth) {
            this.heightMap[idx] *= (1 - weight * 0.45);
          } else {
            // Multi-tine sinusoidal ridge profile
            const phase = (across / halfWidth) * tines * Math.PI;
            const targetH = Math.cos(phase) * 0.92;
            this.heightMap[idx] = this.heightMap[idx] * (1 - weight * 0.72) + targetH * (weight * 0.72);
          }
        }
      }

      this.shadeRegion(minX - 1, minY - 1, maxX + 1, maxY + 1);
    }

    // Recompute directional sunlight shading on dirty heightmap bounding box
    shadeRegion(x0, y0, x1, y1) {
      const mood = MOODS[this.moodKey];
      const [br, bg, bb] = mood.baseRGB;
      const [lx, ly] = mood.lightDir;
      const strength = mood.shadeStrength;
      const data = this.sandImage.data;
      const hMap = this.heightMap;
      const gMap = this.grainMap;
      const gw = this.gw;

      const sx = Math.max(1, x0);
      const sy = Math.max(1, y0);
      const ex = Math.min(this.gw - 2, x1);
      const ey = Math.min(this.gh - 2, y1);

      for (let y = sy; y <= ey; y++) {
        const row = y * gw;
        for (let x = sx; x <= ex; x++) {
          const idx = row + x;
          const dhdx = hMap[idx + 1] - hMap[idx - 1];
          const dhdy = hMap[idx + gw] - hMap[idx - gw];
          const lit = (dhdx * lx + dhdy * ly) * strength + gMap[idx] * 0.55;

          const p = idx * 4;
          data[p]     = Math.max(0, Math.min(255, br + lit));
          data[p + 1] = Math.max(0, Math.min(255, bg + lit * 0.98));
          data[p + 2] = Math.max(0, Math.min(255, bb + lit * 0.94));
          data[p + 3] = 255;
        }
      }

      this.sandCtx.putImageData(this.sandImage, 0, 0, sx, sy, ex - sx + 1, ey - sy + 1);
    }

    update(dt) {
      const dtScale = Math.min(dt / 16.6667, 2.0);
      this.time += 0.016 * dtScale;

      for (let i = 0; i < this.leaves.length; i++) {
        const l = this.leaves[i];
        l.sway += 0.03 * dtScale;
        l.x += (l.vx + Math.sin(l.sway) * 0.25) * dtScale;
        l.y += (l.vy + Math.cos(l.sway * 0.8) * 0.12) * dtScale;
        l.rot += l.vrot * dtScale;

        if (l.x > this.width + 20) l.x = -20;
        if (l.y > this.height + 20) {
          l.y = -20;
          l.x = Math.random() * this.width;
        }
      }
    }

    drawStones() {
      const ctx = this.ctx;
      const mood = MOODS[this.moodKey];
      const [lx, ly] = mood.lightDir;

      for (let i = 0; i < this.stones.length; i++) {
        const s = this.stones[i];
        ctx.save();
        ctx.translate(s.x, s.y);

        // Soft cast shadow opposite sunlight direction
        ctx.save();
        ctx.translate(-lx * 11, -ly * 11);
        ctx.beginPath();
        s.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.closePath();
        ctx.fillStyle = mood.shadowColor;
        ctx.fill();
        ctx.restore();

        // Organic granite stone body with directional shading gradient
        const grad = ctx.createRadialGradient(
          lx * s.r * 0.45, ly * s.r * 0.45, s.r * 0.1,
          0, 0, s.r * 1.15
        );
        grad.addColorStop(0, mood.stoneHighlight);
        grad.addColorStop(0.65, mood.stoneBase);
        grad.addColorStop(1, '#222423');

        ctx.beginPath();
        s.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // Velvety moss patch hugging one edge
        ctx.save();
        ctx.clip();
        const mx = Math.cos(s.mossAngle) * s.r * 0.42;
        const my = Math.sin(s.mossAngle) * s.r * 0.42;
        const mGrad = ctx.createRadialGradient(mx, my, 2, mx, my, s.r * 0.65);
        mGrad.addColorStop(0, mood.mossColor);
        mGrad.addColorStop(1, 'rgba(90, 120, 70, 0)');
        ctx.fillStyle = mGrad;
        ctx.beginPath();
        ctx.arc(mx, my, s.r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.restore();
      }
    }

    drawLeaves() {
      const ctx = this.ctx;
      const type = MOODS[this.moodKey].leafType;

      ctx.save();
      for (let i = 0; i < this.leaves.length; i++) {
        const l = this.leaves[i];
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.rot);

        if (type === 'maple') {
          ctx.fillStyle = 'rgba(204, 62, 42, 0.82)';
          ctx.beginPath();
          ctx.moveTo(0, -l.size);
          ctx.lineTo(l.size * 0.4, -l.size * 0.25);
          ctx.lineTo(l.size, 0);
          ctx.lineTo(l.size * 0.3, l.size * 0.35);
          ctx.lineTo(0, l.size * 0.9);
          ctx.lineTo(-l.size * 0.3, l.size * 0.35);
          ctx.lineTo(-l.size, 0);
          ctx.lineTo(-l.size * 0.4, -l.size * 0.25);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = type === 'moonpetal'
            ? 'rgba(220, 234, 255, 0.72)'
            : 'rgba(255, 206, 220, 0.86)';
          ctx.beginPath();
          ctx.ellipse(0, 0, l.size * 0.85, l.size * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    render() {
      const ctx = this.ctx;
      // Draw lit sand heightmap smoothly scaled to screen
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.sandCanvas, 0, 0, this.width, this.height);

      this.drawStones();
      this.drawLeaves();

      // Subtle warm wooden garden edge vignette
      const vig = ctx.createRadialGradient(
        this.width * 0.5, this.height * 0.5, Math.min(this.width, this.height) * 0.38,
        this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.78
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(28, 22, 16, 0.26)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  global.GardenEngine = GardenEngine;
  global.GARDEN_MOODS = MOODS;
})(window);

// Meadow — High-Craft Procedural Ligne-Claire Anime Pastoral Live Wallpaper (V2)
// Pure code, zero external images:
// - Offscreen sculpted anime cumulus clouds with fractal ruffled edges & internal cel shadow pockets
// - Recursive branching oak trees with fine stippled leaf dabs & sky gaps + spiky juniper bushes
// - True 3/4 oblique perspective right farmhouse, compound left farmhouse & varied village roofs
// - Faceted cel-shaded mountain ridges, seamless organic country dirt lane & 2,200+ fine swaying wheat blades
(function (global) {
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const GRADE_KEYS = [
    { t: 0.00, night: 1.00, dusk: 0.00, mult: [34, 48, 92],    screen: [8, 16, 42],  vignette: 0.45 },
    { t: 0.23, night: 0.16, dusk: 0.00, mult: [248, 206, 186], screen: [42, 18, 24], vignette: 0.22 },
    { t: 0.38, night: 0.00, dusk: 0.00, mult: [255, 255, 255], screen: [0, 0, 0],    vignette: 0.12 },
    { t: 0.64, night: 0.00, dusk: 0.00, mult: [255, 252, 246], screen: [5, 3, 0],    vignette: 0.14 },
    { t: 0.78, night: 0.28, dusk: 1.00, mult: [240, 156, 114], screen: [50, 18, 22], vignette: 0.28 },
    { t: 0.91, night: 0.92, dusk: 0.14, mult: [46, 56, 102],   screen: [14, 18, 44], vignette: 0.42 },
    { t: 1.00, night: 1.00, dusk: 0.00, mult: [34, 48, 92],    screen: [8, 16, 42],  vignette: 0.45 }
  ];

  function sampleGrade(tNorm) {
    const t = ((tNorm % 1) + 1) % 1;
    for (let i = 0; i < GRADE_KEYS.length - 1; i++) {
      const a = GRADE_KEYS[i];
      const b = GRADE_KEYS[i + 1];
      if (t >= a.t && t <= b.t) {
        const f = (t - a.t) / Math.max(0.0001, b.t - a.t);
        return {
          night: lerp(a.night, b.night, f),
          dusk: lerp(a.dusk, b.dusk, f),
          mult: [
            Math.round(lerp(a.mult[0], b.mult[0], f)),
            Math.round(lerp(a.mult[1], b.mult[1], f)),
            Math.round(lerp(a.mult[2], b.mult[2], f))
          ],
          screen: [
            Math.round(lerp(a.screen[0], b.screen[0], f)),
            Math.round(lerp(a.screen[1], b.screen[1], f)),
            Math.round(lerp(a.screen[2], b.screen[2], f))
          ],
          vignette: lerp(a.vignette, b.vignette, f)
        };
      }
    }
    return GRADE_KEYS[2];
  }

  class FarmEngine {
    constructor(canvas, audio) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.audio = audio;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.sceneCanvas = document.createElement('canvas');
      this.sCtx = this.sceneCanvas.getContext('2d');

      this.timeMode = 'auto';
      this.weather = 'clear';
      this.dayCycle = 0.46;
      this.time = 0;

      this.windBase = 0.6;
      this.windGust = 0;
      this.rotorAngle = 0;

      this.targetParallax = { x: 0, y: 0 };
      this.parallax = { x: 0, y: 0 };

      this.windowLights = [];
      this.chimneyPoints = [];
      this.windmillPos = { x: 0, y: 0, r: 30 };

      this.cloudSprites = [];
      this.wisps = [];
      this.stars = [];
      this.shootingStars = [];
      this.birds = [];
      this.smoke = [];
      this.wheat = [];
      this.pollen = [];
      this.butterflies = [];
      this.fireflies = [];
      this.raindrops = [];
      this.petals = [];
      this.sparkles = [];

      this.resize();
      this.initDynamicEntities();
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      this.pad = 20;
      this.sw = this.width + this.pad * 2;
      this.sh = this.height + this.pad * 2;
      this.sceneCanvas.width = Math.floor(this.sw * this.dpr);
      this.sceneCanvas.height = Math.floor(this.sh * this.dpr);
      this.sCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      this.bakeIllustratedLandscape();
      this.buildCloudSprites();
      this.initStars();
      this.initWheatField();
    }

    initStars() {
      this.stars = [];
      for (let i = 0; i < 160; i++) {
        this.stars.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height * 0.48,
          r: 0.6 + Math.random() * 1.5,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    // =========================================================================
    // 1. SOLID BILLOWING ANIME CUMULUS CLOUDS (Filled Core + Ruffled Cauliflower Towers + Cel Shadows)
    // =========================================================================
    buildCloudSprites() {
      const rand = mulberry32(77123);
      const w = this.width;
      const h = this.height;
      const specs = [
        { x: -w * 0.03, y: h * 0.14, cw: w * 0.31, ch: h * 0.25, speed: 2.6, seed: 501 },
        { x: w * 0.25,  y: h * 0.03, cw: w * 0.40, ch: h * 0.36, speed: 3.1, seed: 502 },
        { x: w * 0.67,  y: h * 0.08, cw: w * 0.37, ch: h * 0.31, speed: 2.9, seed: 503 },
        { x: w * 0.49,  y: h * 0.19, cw: w * 0.27, ch: h * 0.19, speed: 3.8, seed: 504 }
      ];

      this.cloudSprites = specs.map((sp) => {
        const c = document.createElement('canvas');
        const cw = Math.ceil(sp.cw);
        const ch = Math.ceil(sp.ch);
        c.width = cw;
        c.height = ch;
        const g = c.getContext('2d');
        const r = mulberry32(sp.seed);

        const baseY = ch * 0.88;
        const puffs = [];

        // Dense overlapping billowing cauliflower puffs filling the ENTIRE cloud volume from baseY to crest!
        for (let layer = 0; layer < 3; layer++) {
          const count = layer === 0 ? 12 : layer === 1 ? 18 : 26;
          for (let i = 0; i < count; i++) {
            const t = (i + 0.3 + r() * 0.4) / count;
            const arch = Math.pow(Math.sin(clamp(t, 0.02, 0.98) * Math.PI), 0.75);
            const maxH = ch * (0.64 * arch + 0.10);
            const yFrac = layer === 0 ? 0.28 + r() * 0.25 : layer === 1 ? 0.55 + r() * 0.30 : 0.78 + r() * 0.24;
            const px = cw * (0.07 + t * 0.86);
            const py = baseY - maxH * yFrac;
            const rad = (layer === 0 ? ch * 0.17 : layer === 1 ? ch * 0.12 : ch * 0.075) * (0.72 + r() * 0.45);
            puffs.push({ x: px, y: py, r: rad });
          }
        }

        // Solidify the cloud silhouette onto a mask path (puffs + solid lower belly polygon so ZERO gaps!)
        const drawSolidCloud = (dx, dy, scaleR) => {
          g.beginPath();
          // Solid belly connecting left-to-right along baseY
          g.moveTo(cw * 0.06 + dx, baseY + dy);
          g.quadraticCurveTo(cw * 0.5 + dx, baseY - ch * 0.36 + dy, cw * 0.94 + dx, baseY + dy);
          g.closePath();
          g.fill();

          g.beginPath();
          for (let i = 0; i < puffs.length; i++) {
            const p = puffs[i];
            const rad = p.r * scaleR;
            g.moveTo(p.x + dx + rad, p.y + dy);
            g.arc(p.x + dx, p.y + dy, rad, 0, Math.PI * 2);
          }
          g.fill();
        };

        // Pass 1: Cool slate-blue lower/right shadow silhouette
        g.fillStyle = '#9dbad4';
        drawSolidCloud(3, 4, 1.0);

        // Pass 2: Soft periwinkle mid-shadow volume
        g.fillStyle = '#c8dceb';
        drawSolidCloud(1, 1, 0.96);

        // Pass 3: Pale warm ivory body
        g.fillStyle = '#eef4f8';
        drawSolidCloud(-1, -1, 0.93);

        // Pass 4: Pure sunlit white upper-left cauliflower crowns & internal billowing highlights
        g.fillStyle = '#ffffff';
        g.beginPath();
        for (let i = 0; i < puffs.length; i++) {
          const p = puffs[i];
          if (p.y > baseY - ch * 0.16) continue;
          const rad = p.r * 0.84;
          g.moveTo(p.x - 3 + rad, p.y - 3);
          g.arc(p.x - 3, p.y - 3, rad, 0, Math.PI * 2);
        }
        g.fill();

        // Subtle internal cel-shadow pockets tucked inside the middle of the cloud
        g.save();
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = 'rgba(155, 184, 212, 0.42)';
        for (let i = 0; i < 8; i++) {
          const px = cw * (0.20 + r() * 0.62);
          const py = baseY - ch * (0.14 + r() * 0.24);
          this.drawRuffledLobe(g, px, py, cw * (0.05 + r() * 0.06), ch * (0.04 + r() * 0.05), r);
        }
        // Clean flat-ish lower shadow rim
        g.fillStyle = 'rgba(142, 174, 204, 0.52)';
        g.fillRect(0, baseY - 7, cw, 16);
        g.restore();

        // Trim flat misty underside cleanly
        g.save();
        g.globalCompositeOperation = 'destination-out';
        g.fillRect(0, baseY + 2, cw, ch - baseY);
        g.restore();

        return { canvas: c, x: sp.x, y: sp.y, cw, ch, speed: sp.speed };
      });

      // Delicate flat-bottomed wispy cloud streaks in upper azure sky
      this.wisps = [];
      for (let i = 0; i < 14; i++) {
        const len = 55 + rand() * 135;
        const pts = [];
        for (let s = 0; s <= 14; s++) {
          const f = s / 14;
          const bump = Math.sin(f * Math.PI) * (3 + rand() * 5.5);
          pts.push({ x: f * len, y: -bump });
        }
        this.wisps.push({
          x: rand() * w,
          y: h * (0.06 + rand() * 0.25),
          len,
          pts,
          speed: 3.0 + rand() * 4.0
        });
      }
    }

    drawRuffledLobe(g, cx, cy, rx, ry, r) {
      g.beginPath();
      const segs = 14;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const rad = 0.78 + r() * 0.36;
        const px = cx + Math.cos(a) * rx * rad;
        const py = cy + Math.sin(a) * ry * rad;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
    }

    initDynamicEntities() {
      const rand = mulberry32(42108);
      const w = this.width;
      const h = this.height;

      this.birds = [];
      for (let i = 0; i < 6; i++) {
        this.birds.push({
          x: w * 0.22 + i * 26,
          y: h * (0.14 + (i % 3) * 0.04),
          speed: 22 + rand() * 10,
          phase: i * 1.2,
          scale: 0.75 + rand() * 0.4
        });
      }

      this.pollen = [];
      for (let i = 0; i < 42; i++) {
        this.pollen.push({
          x: rand() * w,
          y: h * (0.46 + rand() * 0.54),
          r: 1.0 + rand() * 1.8,
          vx: 8 + rand() * 14,
          vy: -3 - rand() * 6,
          phase: rand() * Math.PI * 2
        });
      }

      this.butterflies = [];
      for (let i = 0; i < 6; i++) {
        this.butterflies.push({
          x: rand() * w,
          y: h * (0.68 + rand() * 0.25),
          vx: (rand() - 0.5) * 32,
          phase: rand() * Math.PI * 2,
          color: ['#fff2a8', '#ffc4de', '#b8f0ff', '#ffe28a'][i % 4]
        });
      }

      this.fireflies = [];
      for (let i = 0; i < 44; i++) {
        this.fireflies.push({
          x: rand() * w,
          y: h * (0.56 + rand() * 0.42),
          phase: rand() * Math.PI * 2,
          speed: 0.45 + rand() * 0.85
        });
      }

      this.raindrops = [];
      for (let i = 0; i < 140; i++) {
        this.raindrops.push({ x: rand() * w, y: rand() * h, len: 14 + rand() * 16, speed: 480 + rand() * 240 });
      }

      this.petals = [];
      for (let i = 0; i < 36; i++) {
        this.petals.push({ x: rand() * w, y: rand() * h, size: 3.5 + rand() * 3.5, rot: rand() * Math.PI * 2, phase: rand() * Math.PI * 2 });
      }
    }

    // 5. ULTRA-DENSE FINE GOLDEN WHEAT FIELD (2,200+ fine curved windswept blades!)
    initWheatField() {
      const rand = mulberry32(99001);
      const w = this.width;
      const h = this.height;
      this.wheat = [];

      const rows = 20;
      for (let r = 0; r < rows; r++) {
        const rowFrac = r / (rows - 1);
        const count = Math.floor(85 + rowFrac * 55);
        for (let i = 0; i < count; i++) {
          const rx = (i + rand() * 0.95) / count;
          const ridgeY = lerp(0.76, 0.885, rx) * h;
          const y = lerp(ridgeY, h + 22, rowFrac) + (rand() - 0.5) * 9;
          const len = lerp(22, 72, rowFrac) * (0.78 + rand() * 0.42);
          this.wheat.push({
            x: rx * (w + 50) - 25,
            y,
            len,
            leanBase: 16 + rowFrac * 24 + (rand() - 0.5) * 10,
            shade: rand(),
            phase: rand() * Math.PI * 2,
            thick: 0.72 + rowFrac * 0.65
          });
        }
      }
    }

    // =========================================================================
    // OFFSCREEN FULL-HD ANIME ILLUSTRATION BAKER
    // =========================================================================
    bakeIllustratedLandscape() {
      const ctx = this.sCtx;
      const w = this.sw;
      const h = this.sh;
      const rand = mulberry32(2026);

      ctx.clearRect(0, 0, w, h);
      this.windowLights = [];
      this.chimneyPoints = [];

      // 4a. Organic Rolling Blue-Green Mountain Range with Curved Valley Shadows (NO vertical stripes!)
      const mtnPts = [];
      for (let x = 0; x <= w; x += 14) {
        const rx = x / w;
        const y = h * (0.445 - (rx > 0.36 ? Math.sin((rx - 0.36) * Math.PI * 1.48) * 0.062 : 0))
          + Math.sin(rx * 16 + 0.6) * 10 + Math.cos(rx * 33) * 4;
        mtnPts.push({ x, y });
      }

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, h);
      mtnPts.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.lineTo(w, h);
      ctx.closePath();
      const mtnGrad = ctx.createLinearGradient(0, h * 0.37, 0, h * 0.52);
      mtnGrad.addColorStop(0, '#538478');
      mtnGrad.addColorStop(1, '#3b665d');
      ctx.fillStyle = mtnGrad;
      ctx.fill();

      // Organic sweeping mountain ridge shadow folds
      ctx.clip();
      ctx.fillStyle = 'rgba(34, 62, 58, 0.52)';
      ctx.beginPath();
      ctx.moveTo(w * 0.48, h * 0.40);
      ctx.quadraticCurveTo(w * 0.58, h * 0.44, w * 0.66, h * 0.50);
      ctx.lineTo(w * 0.44, h * 0.52);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w * 0.74, h * 0.385);
      ctx.quadraticCurveTo(w * 0.84, h * 0.43, w * 0.94, h * 0.49);
      ctx.lineTo(w * 0.70, h * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4b. Rolling Olive-Green Mid Hills with Undulating Golden Pasture Patches (NO straight horizon line!)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 14) {
        const rx = x / w;
        const y = h * 0.468 + Math.sin(rx * 10 + 2.5) * 14 + Math.cos(rx * 22) * 4;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      const hillGrad = ctx.createLinearGradient(0, h * 0.43, 0, h * 0.56);
      hillGrad.addColorStop(0, '#a6bf62');
      hillGrad.addColorStop(1, '#7c9c4c');
      ctx.fillStyle = hillGrad;
      ctx.fill();

      // Organic shaded valley folds
      ctx.fillStyle = 'rgba(70, 96, 44, 0.34)';
      ctx.beginPath();
      ctx.moveTo(w * 0.54, h * 0.462);
      ctx.quadraticCurveTo(w * 0.66, h * 0.485, w * 0.79, h * 0.515);
      ctx.lineTo(w * 0.48, h * 0.525);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Undulating Golden Plains & Lush Valley Floor (organic curved boundary!)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, h * 0.518);
      for (let x = 0; x <= w; x += 20) {
        const rx = x / w;
        const y = h * 0.514 + Math.sin(rx * 8 + 0.5) * 7 + Math.cos(rx * 19) * 3;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      const valleyGrad = ctx.createLinearGradient(0, h * 0.50, 0, h * 0.88);
      valleyGrad.addColorStop(0, '#e3c776');
      valleyGrad.addColorStop(0.11, '#c8b862');
      valleyGrad.addColorStop(0.24, '#8fa852');
      valleyGrad.addColorStop(0.62, '#7c9a49');
      valleyGrad.addColorStop(0.82, '#cfa452');
      valleyGrad.addColorStop(1, '#a8782d');
      ctx.fillStyle = valleyGrad;
      ctx.fill();
      ctx.restore();

      // Distant miniature hedgerow dots along the far sunlit plain
      ctx.fillStyle = 'rgba(62, 90, 44, 0.55)';
      for (let i = 0; i < 36; i++) {
        const hx = w * (0.04 + rand() * 0.92);
        const hy = h * (0.512 + Math.sin((hx / w) * 8 + 0.5) * 0.008 + rand() * 0.015);
        ctx.beginPath();
        ctx.ellipse(hx, hy, 4 + rand() * 8, 2 + rand() * 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle dappled sunlit grass patches across midground
      ctx.fillStyle = 'rgba(182, 198, 92, 0.25)';
      for (let i = 0; i < 14; i++) {
        ctx.beginPath();
        ctx.ellipse(w * (0.08 + rand() * 0.84), h * (0.56 + rand() * 0.16), 35 + rand() * 65, 6 + rand() * 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Distant miniature village houses & trees
      this.drawStippledOakTree(ctx, w * 0.245, h * 0.565, 0.40, 101, true);
      this.drawVillageCottage(ctx, w * 0.275, h * 0.565, 0.34, false);
      this.drawVillageCottage(ctx, w * 0.34, h * 0.57, 0.38, true);
      this.drawVillageCottage(ctx, w * 0.77, h * 0.562, 0.32, false);

      // Midground Village Cluster
      this.drawStippledOakTree(ctx, w * 0.355, h * 0.60, 0.54, 102, true);
      this.drawVillageCottage(ctx, w * 0.39, h * 0.612, 0.72, false);
      this.drawStippledOakTree(ctx, w * 0.455, h * 0.615, 0.86, 103, false);
      this.drawStippledOakTree(ctx, w * 0.495, h * 0.618, 0.64, 104, true);

      this.drawStippledOakTree(ctx, w * 0.575, h * 0.615, 0.80, 105, false);
      this.drawVillageCottage(ctx, w * 0.548, h * 0.62, 0.70, true);
      this.drawVillageCottage(ctx, w * 0.638, h * 0.618, 0.44, false);
      this.drawStippledOakTree(ctx, w * 0.69, h * 0.635, 0.72, 106, true);

      this.drawRanchFence(ctx, w * 0.315, h * 0.612, w * 0.605, h * 0.618, 1.0);

      // Perspective Striped Emerald Crop Fields
      this.drawPerspectiveCropField(ctx, w * 0.37, h * 0.652, w * 0.625, h * 0.652, w * 0.34, h * 0.742, w * 0.642, h * 0.742, 26);
      this.drawPerspectiveCropField(ctx, w * 0.67, h * 0.654, w * 0.765, h * 0.654, w * 0.682, h * 0.708, w * 0.772, h * 0.708, 12);

      // 4c. Seamless Organic Winding Country Dirt Road (Single Polygon, ZERO banding!)
      this.drawSeamlessCountryRoad(ctx, w, h);
      this.drawRanchFence(ctx, w * 0.612, h * 0.62, w * 0.674, h * 0.722, 1.05);

      // 3a. Hero Left Compound Farmhouse + Fence + Tall Steel Lattice Windpump!
      this.drawStippledOakTree(ctx, w * 0.11, h * 0.65, 0.72, 107, true);
      this.drawCompoundLeftHouse(ctx, w * 0.19, h * 0.675, 1.08);
      this.drawRanchFence(ctx, w * 0.055, h * 0.678, w * 0.305, h * 0.674, 1.12);
      this.drawSteelWindpumpTower(ctx, w * 0.161, h * 0.682, h * 0.372);

      // 3b. Hero Right 3/4 Oblique Perspective White Farmhouse + Backing Trees + Paddock Fence!
      this.drawStippledOakTree(ctx, w * 0.855, h * 0.645, 1.05, 108, false);
      this.drawStippledOakTree(ctx, w * 0.758, h * 0.648, 0.74, 109, true);
      this.drawRanchFence(ctx, w * 0.694, h * 0.738, w * 0.772, h * 0.752, 0.92);
      this.drawAngledRightHouse(ctx, w * 0.835, h * 0.758, 1.15);

      // Deep rich golden-ochre wheat bed base
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, h * 0.74);
      ctx.bezierCurveTo(w * 0.32, h * 0.72, w * 0.62, h * 0.78, w, h * 0.885);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      const wheatBase = ctx.createLinearGradient(0, h * 0.73, 0, h);
      wheatBase.addColorStop(0, '#d8aa4e');
      wheatBase.addColorStop(0.38, '#b4802a');
      wheatBase.addColorStop(1, '#6e4712');
      ctx.fillStyle = wheatBase;
      ctx.fill();
      ctx.restore();

      // Tall Hero Framing Oak Trees reaching high into the sky (just like reference!)
      this.drawStippledOakTree(ctx, w * 0.042, h * 0.725, 2.15, 201, true);
      this.drawStippledOakTree(ctx, w * 0.972, h * 0.875, 2.05, 202, true);

      // 2b. Spiky Blue-Green Juniper Bushes (NO round blobs!)
      this.drawSpikyJuniperBush(ctx, w * 0.055, h * 0.765, w * 0.095, h * 0.068, 301);
      this.drawSpikyJuniperBush(ctx, w * 0.315, h * 0.778, w * 0.105, h * 0.062, 302);
      this.drawSpikyJuniperBush(ctx, w * 0.892, h * 0.835, w * 0.054, h * 0.042, 303);
    }

    // 3b. TRUE 3/4 OBLIQUE PERSPECTIVE HERO RIGHT FARMHOUSE (Matches Reference Angle!)
    drawAngledRightHouse(ctx, cx, baseY, s) {
      const ink = '#222e36';
      ctx.save();
      ctx.translate(cx, baseY);
      ctx.lineWidth = 1.2 * s;
      ctx.strokeStyle = ink;

      // Ground shadow
      ctx.fillStyle = 'rgba(26, 42, 26, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-6 * s, 4 * s, 68 * s, 11 * s, 0.05, 0, Math.PI * 2);
      ctx.fill();

      // Left Shaded Front Wall (angled receding toward upper-left)
      ctx.fillStyle = '#cddbe6';
      ctx.beginPath();
      ctx.moveTo(-46 * s, -6 * s);
      ctx.lineTo(14 * s, 2 * s);
      ctx.lineTo(14 * s, -34 * s);
      ctx.lineTo(-46 * s, -40 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right Sunlit Gable End Wall (bright crisp white clapboard!)
      ctx.fillStyle = '#fbf8f1';
      ctx.beginPath();
      ctx.moveTo(14 * s, 2 * s);
      ctx.lineTo(52 * s, -12 * s);
      ctx.lineTo(52 * s, -46 * s);
      ctx.lineTo(33 * s, -72 * s); // gable peak!
      ctx.lineTo(14 * s, -34 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle clapboard siding lines on sunlit gable wall
      ctx.strokeStyle = 'rgba(40, 56, 68, 0.16)';
      ctx.lineWidth = 0.7 * s;
      for (let y = -6; y >= -44; y -= 5.5) {
        ctx.beginPath();
        ctx.moveTo(14 * s, y * s);
        ctx.lineTo(52 * s, (y - 14) * s);
        ctx.stroke();
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2 * s;

      // Stone foundation along sunlit right base
      ctx.fillStyle = '#6f7c82';
      ctx.beginPath();
      ctx.moveTo(14 * s, 2 * s);
      ctx.lineTo(52 * s, -12 * s);
      ctx.lineTo(52 * s, -6 * s);
      ctx.lineTo(14 * s, 7 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Brick Chimney on ridge
      ctx.fillStyle = '#9c5244';
      ctx.fillRect(0 * s, -82 * s, 8 * s, 18 * s);
      ctx.strokeRect(0 * s, -82 * s, 8 * s, 18 * s);
      this.chimneyPoints.push({ x: cx + 4 * s, y: baseY - 82 * s });

      // Sloped 3/4 Slate-Blue Main Roof
      const roofGrad = ctx.createLinearGradient(-48 * s, -74 * s, 20 * s, -32 * s);
      roofGrad.addColorStop(0, '#a4bcd0');
      roofGrad.addColorStop(1, '#738ca2');
      ctx.fillStyle = roofGrad;
      ctx.beginPath();
      ctx.moveTo(-54 * s, -38 * s);
      ctx.lineTo(-22 * s, -74 * s);
      ctx.lineTo(35 * s, -74 * s);
      ctx.lineTo(12 * s, -32 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Standing-seam roof lines
      ctx.strokeStyle = 'rgba(34, 46, 54, 0.25)';
      ctx.lineWidth = 0.8 * s;
      for (let i = 1; i <= 6; i++) {
        const f = i / 7;
        ctx.beginPath();
        ctx.moveTo(lerp(-22, 35, f) * s, -74 * s);
        ctx.lineTo(lerp(-54, 12, f) * s, lerp(-38, -32, f) * s);
        ctx.stroke();
      }

      // Wrap-around Left Shaded Porch Roof + Slender Columns + Railings
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.1 * s;
      ctx.fillStyle = '#8fa7bc';
      ctx.beginPath();
      ctx.moveTo(-58 * s, -22 * s);
      ctx.lineTo(-46 * s, -32 * s);
      ctx.lineTo(14 * s, -24 * s);
      ctx.lineTo(4 * s, -15 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Porch posts & railing
      ctx.strokeStyle = '#f5f2ea';
      ctx.lineWidth = 1.6 * s;
      for (let i = 0; i <= 3; i++) {
        const f = i / 3;
        const px = lerp(-54, 2, f) * s;
        const pyTop = lerp(-21, -15, f) * s;
        const pyBot = lerp(-2, 4, f) * s;
        ctx.beginPath();
        ctx.moveTo(px, pyTop); ctx.lineTo(px, pyBot);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-54 * s, -9 * s); ctx.lineTo(2 * s, -3 * s);
      ctx.stroke();

      // Windows on both porch wall and sunlit gable wall + register night glows!
      const drawWin = (wx, wy, ww, wh, skewY = 0) => {
        ctx.save();
        ctx.translate(wx, wy);
        ctx.transform(1, skewY, 0, 1, 0, 0);
        ctx.fillStyle = '#2a3e4f';
        ctx.fillRect(-ww * 0.5, -wh * 0.5, ww, wh);
        ctx.strokeStyle = '#f5f2ea';
        ctx.lineWidth = 0.9 * s;
        ctx.strokeRect(-ww * 0.5, -wh * 0.5, ww, wh);
        ctx.restore();
        this.windowLights.push({ x: cx + wx, y: baseY + wy, r: 28 * s });
      };

      drawWin(-26 * s, -14 * s, 9 * s, 12 * s, 0.1);   // porch window
      drawWin(26 * s, -20 * s, 8.5 * s, 12 * s, -0.34); // sunlit lower left
      drawWin(41 * s, -26 * s, 8.5 * s, 12 * s, -0.34); // sunlit lower right
      drawWin(33 * s, -48 * s, 7.5 * s, 10 * s, -0.34); // attic gable window

      ctx.restore();
    }

    // 3a. COMPOUND 2-STORY LEFT HERO FARMHOUSE (Main Wing + Lower Side Porch Wing!)
    drawCompoundLeftHouse(ctx, cx, baseY, s) {
      this.drawVillageCottage(ctx, cx - 22 * s, baseY, s * 0.92, false);
      this.drawVillageCottage(ctx, cx + 18 * s, baseY + 2 * s, s * 0.78, true);
    }

    drawVillageCottage(ctx, cx, baseY, scale, faceLeft = false) {
      const w = 82 * scale;
      const h = 38 * scale;
      const roofH = 26 * scale;
      const ink = '#243038';

      ctx.save();
      ctx.translate(cx, baseY);

      ctx.fillStyle = 'rgba(32, 46, 30, 0.30)';
      ctx.beginPath();
      ctx.ellipse(2 * scale, 2 * scale, w * 0.58, 5.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f7f4ec';
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.8, 1.15 * scale);
      ctx.fillRect(-w * 0.5, -h, w, h);

      const shW = w * 0.36;
      ctx.fillStyle = '#cfdbe4';
      ctx.fillRect(faceLeft ? -w * 0.5 : w * 0.5 - shW, -h, shW, h);
      ctx.strokeRect(-w * 0.5, -h, w, h);

      // Chimney
      const chX = faceLeft ? w * 0.14 : w * 0.22;
      ctx.fillStyle = '#9c5244';
      ctx.fillRect(chX, -h - roofH - 6 * scale, 6.5 * scale, 14 * scale);
      ctx.strokeRect(chX, -h - roofH - 6 * scale, 6.5 * scale, 14 * scale);
      if (scale >= 0.88) {
        this.chimneyPoints.push({ x: cx + chX + 3 * scale, y: baseY - h - roofH - 6 * scale });
      }

      // Gable Roof
      ctx.beginPath();
      ctx.moveTo(-w * 0.58, -h + 2 * scale);
      ctx.lineTo(-w * 0.18, -h - roofH);
      ctx.lineTo(w * 0.28, -h - roofH);
      ctx.lineTo(w * 0.58, -h + 2 * scale);
      ctx.closePath();
      const roofGrad = ctx.createLinearGradient(0, -h - roofH, 0, -h);
      roofGrad.addColorStop(0, '#9db4c8');
      roofGrad.addColorStop(1, '#70899e');
      ctx.fillStyle = roofGrad;
      ctx.fill();
      ctx.stroke();

      // Porch overhang
      const porchX = faceLeft ? -w * 0.54 : -w * 0.12;
      const porchW = w * 0.66;
      const porchY = -h * 0.45;
      ctx.fillStyle = '#8ba3b8';
      ctx.fillRect(porchX, porchY - 5 * scale, porchW, 5 * scale);
      ctx.strokeRect(porchX, porchY - 5 * scale, porchW, 5 * scale);

      // Windows
      const winXs = [-w * 0.30, 0, w * 0.28];
      const ww = 7 * scale;
      const wh = 9.5 * scale;
      winXs.forEach((wx, i) => {
        const wy = -h * 0.70;
        ctx.fillStyle = '#2d4152';
        ctx.fillRect(wx - ww * 0.5, wy - wh * 0.5, ww, wh);
        ctx.strokeStyle = '#f5f2ea';
        ctx.lineWidth = Math.max(0.6, 0.85 * scale);
        ctx.strokeRect(wx - ww * 0.5, wy - wh * 0.5, ww, wh);
        if (i !== 1 || scale > 0.7) {
          this.windowLights.push({ x: cx + wx, y: baseY + wy, r: 22 * scale });
        }
      });

      ctx.restore();
    }

    // 2a. RECURSIVE BRANCHING OAK TREE WITH FINE STIPPLED LEAF DABS & SKY GAPS!
    drawStippledOakTree(ctx, cx, baseY, scale, seed, autumnGold = false) {
      const rand = mulberry32(seed);
      ctx.save();
      ctx.translate(cx, baseY);

      // Ground shadow
      ctx.fillStyle = 'rgba(26, 40, 22, 0.28)';
      ctx.beginPath();
      ctx.ellipse(4 * scale, 2 * scale, 28 * scale, 6.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Recursive gnarled dark-ink trunk & twigs reaching into the foliage
      const drawBranch = (x, y, len, angle, width, depth) => {
        const x2 = x + Math.cos(angle) * len;
        const y2 = y + Math.sin(angle) * len;
        ctx.strokeStyle = depth > 2 ? '#3e2d20' : '#291e16';
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo((x + x2) * 0.5 + (rand() - 0.5) * 6 * scale, (y + y2) * 0.5, x2, y2);
        ctx.stroke();

        if (depth <= 0) return;
        const subCount = depth === 3 ? 3 : 2;
        for (let i = 0; i < subCount; i++) {
          const spread = (i - (subCount - 1) * 0.5) * 0.65 + (rand() - 0.5) * 0.25;
          drawBranch(x2, y2, len * (0.64 + rand() * 0.16), angle + spread, width * 0.62, depth - 1);
        }
      };

      drawBranch(0, 2 * scale, 34 * scale, -Math.PI * 0.5 + (rand() - 0.5) * 0.1, 7.5 * scale, 3);

      // Fine stippled angular leaf dabs (NO giant smooth circles — leaves breathe with sky gaps!)
      const cShadow = autumnGold ? '#38401c' : '#1e3a23';
      const cDark   = autumnGold ? '#5a6626' : '#315932';
      const cMid    = autumnGold ? '#8d8b32' : '#4e7e3e';
      const cLit    = autumnGold ? '#d4bc50' : '#85b252';

      const crownY = -62 * scale;
      const rx = 44 * scale;
      const ry = 34 * scale;
      const dabs = Math.floor(170 * Math.max(0.55, Math.min(1.4, scale)));

      const paintDab = (px, py, rad, col) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        const pts = 5;
        for (let k = 0; k < pts; k++) {
          const a = (k / pts) * Math.PI * 2 + rand() * 0.5;
          const r = rad * (0.65 + rand() * 0.55);
          const vx = px + Math.cos(a) * r;
          const vy = py + Math.sin(a) * r * 0.8;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
      };

      for (let i = 0; i < dabs; i++) {
        const a = rand() * Math.PI * 2;
        // Slightly denser inside, airy & ragged at outer silhouette
        const d = Math.pow(rand(), 0.62);
        const px = Math.cos(a) * rx * d;
        const py = crownY + Math.sin(a) * ry * d;
        const rad = (2.8 + rand() * 4.4) * scale;

        // Lighting bias: upper-left sunlit, lower-right shaded
        const sunScore = (-px / rx) * 0.45 + (-(py - crownY) / ry) * 0.55 + (rand() - 0.5) * 0.4;
        const col = sunScore > 0.36 ? cLit : sunScore > 0.0 ? cMid : sunScore > -0.3 ? cDark : cShadow;
        paintDab(px, py, rad, col);
      }

      ctx.restore();
    }

    // 2b. SPIKY BLUE-GREEN JUNIPER BUSHES (Solid dark shrub core + organic angular foliage sprigs!)
    drawSpikyJuniperBush(ctx, cx, baseY, rx, ry, seed) {
      const rand = mulberry32(seed);
      ctx.save();
      ctx.translate(cx, baseY);

      // Cohesive dark-teal scalloped shrub mass so no outer leaf sprigs float detached
      ctx.fillStyle = '#18363c';
      ctx.beginPath();
      ctx.moveTo(-rx * 0.96, 4);
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        const a = Math.PI + t * Math.PI;
        const bump = 0.78 + Math.sin(t * Math.PI * 5 + seed) * 0.16 + rand() * 0.14;
        ctx.lineTo(Math.cos(a) * rx * bump, Math.sin(a) * ry * bump);
      }
      ctx.lineTo(rx * 0.96, 4);
      ctx.closePath();
      ctx.fill();

      const palette = ['#163238', '#234a50', '#38686a', '#64968c'];
      const tufts = 135;

      for (let i = 0; i < tufts; i++) {
        const a = Math.PI + rand() * Math.PI;
        const d = Math.pow(rand(), 0.72) * 0.92;
        const px = Math.cos(a) * rx * d;
        const py = Math.sin(a) * ry * d;
        const size = 4 + rand() * 6.5;

        const sunScore = (-py / ry) * 0.65 + (-px / rx) * 0.25 + (rand() - 0.5) * 0.4;
        const col = sunScore > 0.52 ? palette[3] : sunScore > 0.22 ? palette[2] : sunScore > -0.05 ? palette[1] : palette[0];

        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(px - size * 0.6, py + size * 0.45);
        ctx.lineTo(px + (rand() - 0.5) * 3.5, py - size * 0.95);
        ctx.lineTo(px + size * 0.6, py + size * 0.45);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 4c. SEAMLESS ORGANIC WINDING COUNTRY DIRT ROAD (Single Polygon, ZERO banding!)
    drawSeamlessCountryRoad(ctx, w, h) {
      const rand = mulberry32(8842);
      const steps = 42;
      const leftPts = [];
      const rightPts = [];
      const centerPts = [];

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = lerp(h * 0.618, h * 0.915, t);
        const x = lerp(w * 0.612, w * 0.915, Math.pow(t, 1.42)) + Math.sin(t * Math.PI) * (w * 0.016);
        const halfW = lerp(3.5, 25, t);
        const jitterL = (rand() - 0.5) * (1.5 + t * 3);
        const jitterR = (rand() - 0.5) * (1.5 + t * 3);
        leftPts.push({ x: x - halfW + jitterL, y });
        rightPts.push({ x: x + halfW + jitterR, y });
        centerPts.push({ x, y, halfW });
      }

      ctx.save();
      // Main seamless earthen road polygon
      ctx.beginPath();
      ctx.moveTo(leftPts[0].x, leftPts[0].y);
      for (let i = 1; i < leftPts.length; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
      for (let i = rightPts.length - 1; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
      ctx.closePath();

      const roadGrad = ctx.createLinearGradient(w * 0.61, h * 0.62, w * 0.90, h * 0.91);
      roadGrad.addColorStop(0, '#c8a87a');
      roadGrad.addColorStop(0.5, '#be9562');
      roadGrad.addColorStop(1, '#9c7246');
      ctx.fillStyle = roadGrad;
      ctx.fill();

      // Subtle darker earth border along road edges
      ctx.strokeStyle = 'rgba(92, 66, 40, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Smooth twin wagon wheel ruts
      ctx.strokeStyle = 'rgba(112, 80, 48, 0.42)';
      ctx.lineWidth = 2.0;
      [-0.36, 0.36].forEach((side) => {
        ctx.beginPath();
        centerPts.forEach((p, idx) => {
          const rx = p.x + p.halfW * side;
          if (idx === 0) ctx.moveTo(rx, p.y);
          else ctx.lineTo(rx, p.y);
        });
        ctx.stroke();
      });
      ctx.restore();
    }

    drawSteelWindpumpTower(ctx, cx, baseY, towerH) {
      const topY = baseY - towerH;
      const baseHalf = towerH * 0.095;
      const topHalf = towerH * 0.018;
      this.windmillPos = { x: cx, y: topY, r: towerH * 0.145 };

      ctx.save();
      ctx.fillStyle = '#31454a';
      ctx.strokeStyle = '#1d2b30';
      ctx.lineWidth = 1.4;
      ctx.fillRect(cx - baseHalf * 1.15, baseY - 16, baseHalf * 2.3, 16);
      ctx.strokeRect(cx - baseHalf * 1.15, baseY - 16, baseHalf * 2.3, 16);

      ctx.strokeStyle = '#2c3d48';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx - baseHalf, baseY - 16); ctx.lineTo(cx - topHalf, topY);
      ctx.moveTo(cx + baseHalf, baseY - 16); ctx.lineTo(cx + topHalf, topY);
      ctx.moveTo(cx, baseY - 16); ctx.lineTo(cx, topY);
      ctx.stroke();

      ctx.lineWidth = 1.15;
      const tiers = 7;
      for (let i = 0; i < tiers; i++) {
        const t0 = i / tiers, t1 = (i + 1) / tiers;
        const y0 = lerp(baseY - 16, topY, t0), y1 = lerp(baseY - 16, topY, t1);
        const w0 = lerp(baseHalf, topHalf, t0), w1 = lerp(baseHalf, topHalf, t1);
        ctx.beginPath();
        ctx.moveTo(cx - w0, y0); ctx.lineTo(cx + w0, y0);
        ctx.moveTo(cx - w0, y0); ctx.lineTo(cx + w1, y1);
        ctx.moveTo(cx + w0, y0); ctx.lineTo(cx - w1, y1);
        ctx.stroke();
      }

      const vaneLen = towerH * 0.22;
      ctx.strokeStyle = '#253540';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, topY + 2); ctx.lineTo(cx + vaneLen, topY + 4);
      ctx.stroke();

      ctx.fillStyle = '#334854';
      ctx.beginPath();
      ctx.moveTo(cx + vaneLen * 0.72, topY - 6);
      ctx.lineTo(cx + vaneLen * 1.15, topY - 9);
      ctx.lineTo(cx + vaneLen * 1.12, topY + 12);
      ctx.lineTo(cx + vaneLen * 0.72, topY + 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    drawRanchFence(ctx, x1, y1, x2, y2, scale) {
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const posts = Math.max(3, Math.floor(dist / (14 * scale)));
      const postH = 11 * scale;

      ctx.save();
      ctx.strokeStyle = '#38464c';
      ctx.lineWidth = 2.5 * scale;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - postH * 0.72); ctx.lineTo(x2, y2 - postH * 0.72);
      ctx.moveTo(x1, y1 - postH * 0.34); ctx.lineTo(x2, y2 - postH * 0.34);
      ctx.stroke();

      ctx.strokeStyle = '#f5f2ea';
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - postH * 0.72); ctx.lineTo(x2, y2 - postH * 0.72);
      ctx.moveTo(x1, y1 - postH * 0.34); ctx.lineTo(x2, y2 - postH * 0.34);
      ctx.stroke();

      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const px = lerp(x1, x2, t), py = lerp(y1, y2, t);
        ctx.fillStyle = '#f5f2ea';
        ctx.strokeStyle = '#38464c';
        ctx.lineWidth = 0.8;
        ctx.fillRect(px - 1.2 * scale, py - postH, 2.4 * scale, postH);
        ctx.strokeRect(px - 1.2 * scale, py - postH, 2.4 * scale, postH);
      }
      ctx.restore();
    }

    drawPerspectiveCropField(ctx, tlx, tly, trx, try_, blx, bly, brx, bry, rows) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tlx, tly); ctx.lineTo(trx, try_); ctx.lineTo(brx, bry); ctx.lineTo(blx, bly);
      ctx.closePath();
      ctx.fillStyle = '#29593e';
      ctx.fill();

      for (let i = 0; i < rows; i++) {
        const t = (i + 0.5) / rows;
        const x0 = lerp(tlx, trx, t), y0 = lerp(tly, try_, t);
        const x1 = lerp(blx, brx, t), y1 = lerp(bly, bry, t);
        ctx.strokeStyle = '#1b3e2b';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
        ctx.stroke();

        ctx.strokeStyle = '#4e8f5b';
        ctx.lineWidth = 1.9;
        ctx.setLineDash([4, 2]);
        ctx.beginPath();
        ctx.moveTo(x0 - 1.1, y0); ctx.lineTo(x1 - 1.4, y1);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // =========================================================================
    // LIVE ANIMATION UPDATE & RENDER
    // =========================================================================
    setTimeMode(mode) {
      this.timeMode = mode;
      const fixed = { dawn: 0.23, day: 0.46, dusk: 0.78, night: 0.98 };
      if (fixed[mode] !== undefined) this.dayCycle = fixed[mode];
    }

    setWeather(w) { this.weather = w; }
    addWindGust(amount) { this.windGust = clamp(this.windGust + amount, -3.2, 3.2); }
    setParallax(nx, ny) {
      this.targetParallax.x = clamp(nx, -1, 1);
      this.targetParallax.y = clamp(ny, -1, 1);
    }

    handleClick(x, y) {
      this.addWindGust(0.85);
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 26 + Math.random() * 55;
        this.sparkles.push({
          x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 16,
          r: 1.4 + Math.random() * 2.2, alpha: 1,
          color: i % 2 === 0 ? '#fff2b0' : '#ffd27d'
        });
      }
      if (this.audio) this.audio.playHappyPop(0.95 + Math.random() * 0.35);
    }

    update(dt) {
      const dtSec = Math.min(dt / 1000, 0.05);
      this.time += dtSec;

      if (this.timeMode === 'auto') this.dayCycle = (this.dayCycle + dtSec / 110) % 1;

      const grade = sampleGrade(this.dayCycle);
      const isNight = grade.night > 0.55;
      if (this.audio) this.audio.setAtmosphere(isNight, this.weather === 'rain');

      this.parallax.x += (this.targetParallax.x - this.parallax.x) * Math.min(1, dtSec * 4.5);
      this.parallax.y += (this.targetParallax.y - this.parallax.y) * Math.min(1, dtSec * 4.5);

      this.windGust *= Math.pow(0.95, dtSec * 60);
      const totalWind = this.windBase + this.windGust;
      this.rotorAngle += (1.25 + Math.abs(totalWind) * 1.6) * dtSec;

      for (let i = 0; i < this.cloudSprites.length; i++) {
        const c = this.cloudSprites[i];
        c.x += (c.speed + totalWind * 3.5) * dtSec;
        if (c.x > this.width + 60) c.x = -c.cw - 40;
        if (c.x < -c.cw - 80) c.x = this.width + 40;
      }
      for (let i = 0; i < this.wisps.length; i++) {
        const ws = this.wisps[i];
        ws.x += (ws.speed + totalWind * 2.8) * dtSec;
        if (ws.x > this.width + 40) ws.x = -ws.len - 20;
        if (ws.x < -ws.len - 40) ws.x = this.width + 20;
      }

      for (let i = 0; i < this.birds.length; i++) {
        const b = this.birds[i];
        b.phase += dtSec * 7.5;
        b.x += (b.speed + totalWind * 8) * dtSec;
        b.y += Math.sin(this.time * 0.9 + i) * 5 * dtSec;
        if (b.x > this.width + 40) { b.x = -40 - Math.random() * 80; b.y = this.height * (0.10 + Math.random() * 0.22); }
      }

      const pxOff = -this.pad - this.parallax.x * 11;
      const pyOff = -this.pad - this.parallax.y * 7;
      if (this.chimneyPoints.length && Math.random() < (isNight || grade.dusk > 0.3 ? 0.16 : 0.08) * (dtSec * 60)) {
        const ch = this.chimneyPoints[Math.floor(Math.random() * this.chimneyPoints.length)];
        this.smoke.push({ x: ch.x + pxOff, y: ch.y + pyOff, r: 4.5 + Math.random() * 3.5, alpha: 0.42 });
      }
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const sm = this.smoke[i];
        sm.y -= 17 * dtSec; sm.x += (10 + totalWind * 15) * dtSec; sm.r += 7.5 * dtSec; sm.alpha -= 0.11 * dtSec;
        if (sm.alpha <= 0) this.smoke.splice(i, 1);
      }

      if (isNight && Math.random() < 0.009 * (dtSec * 60)) {
        this.shootingStars.push({
          x: this.width * (0.2 + Math.random() * 0.7), y: this.height * (0.04 + Math.random() * 0.22),
          vx: -380 - Math.random() * 200, vy: 130 + Math.random() * 90, alpha: 1
        });
      }
      for (let i = this.shootingStars.length - 1; i >= 0; i--) {
        const ss = this.shootingStars[i];
        ss.x += ss.vx * dtSec; ss.y += ss.vy * dtSec; ss.alpha -= 1.4 * dtSec;
        if (ss.alpha <= 0) this.shootingStars.splice(i, 1);
      }

      for (let i = 0; i < this.pollen.length; i++) {
        const p = this.pollen[i];
        p.phase += dtSec * 1.8; p.x += (p.vx + totalWind * 24) * dtSec; p.y += (p.vy + Math.sin(p.phase) * 8) * dtSec;
        if (p.x > this.width + 15) p.x = -15;
        if (p.x < -15) p.x = this.width + 15;
        if (p.y < this.height * 0.35) p.y = this.height + 10;
      }
      for (let i = 0; i < this.butterflies.length; i++) {
        const b = this.butterflies[i];
        b.phase += dtSec * 13; b.x += (b.vx + totalWind * 18) * dtSec; b.y += Math.sin(b.phase * 0.4) * 20 * dtSec;
        if (b.x > this.width + 20) b.x = -20;
        if (b.x < -20) b.x = this.width + 20;
      }
      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        f.phase += dtSec * f.speed * 2.4; f.x += Math.cos(f.phase * 0.6) * 15 * dtSec; f.y += Math.sin(f.phase * 0.9) * 11 * dtSec;
      }
      if (this.weather === 'rain') {
        for (let i = 0; i < this.raindrops.length; i++) {
          const r = this.raindrops[i];
          r.y += r.speed * dtSec; r.x += (40 + totalWind * 65) * dtSec;
          if (r.y > this.height) { r.y = -20; r.x = Math.random() * this.width; }
        }
      } else if (this.weather === 'petals') {
        for (let i = 0; i < this.petals.length; i++) {
          const p = this.petals[i];
          p.phase += dtSec * 2.4; p.x += (30 + totalWind * 44 + Math.sin(p.phase) * 16) * dtSec; p.y += (24 + Math.cos(p.phase) * 8) * dtSec; p.rot += dtSec * 1.5;
          if (p.x > this.width + 20) p.x = -20;
          if (p.y > this.height + 20) { p.y = -20; p.x = Math.random() * this.width; }
        }
      }
      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const sp = this.sparkles[i];
        sp.x += sp.vx * dtSec; sp.y += sp.vy * dtSec; sp.vx *= 0.96; sp.vy *= 0.96; sp.alpha -= 1.1 * dtSec;
        if (sp.alpha <= 0) this.sparkles.splice(i, 1);
      }
    }

    drawAnimeClouds() {
      const ctx = this.ctx;

      // Irregular tapered cirrus streaks
      for (let i = 0; i < this.wisps.length; i++) {
        const ws = this.wisps[i];
        ctx.save();
        ctx.translate(ws.x, ws.y);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ws.pts.forEach((p) => ctx.lineTo(p.x, p.y));
        ctx.lineTo(ws.len, 0);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        ctx.fillStyle = 'rgba(165, 198, 224, 0.72)';
        ctx.fillRect(ws.len * 0.08, -1.5, ws.len * 0.84, 2.2);
        ctx.restore();
      }

      // Sculpted volumetric cumulus cloud sprites
      for (let i = 0; i < this.cloudSprites.length; i++) {
        const c = this.cloudSprites[i];
        ctx.drawImage(c.canvas, c.x, c.y);
      }
    }

    drawSpinningRotor(pxOff, pyOff) {
      const ctx = this.ctx;
      const cx = this.windmillPos.x + pxOff;
      const cy = this.windmillPos.y + pyOff;
      const r = this.windmillPos.r;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.rotorAngle);

      const blades = 18;
      for (let i = 0; i < blades; i++) {
        const ang = (i / blades) * Math.PI * 2;
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = i % 2 === 0 ? '#2b3e4c' : '#4d6576';
        ctx.beginPath();
        ctx.moveTo(r * 0.22, -r * 0.042);
        ctx.lineTo(r * 0.98, -r * 0.088);
        ctx.lineTo(r * 0.98, r * 0.068);
        ctx.lineTo(r * 0.22, r * 0.032);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = '#1d2b35';
      ctx.lineWidth = Math.max(1.2, r * 0.045);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#1b2730';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawLiveWheatField() {
      const ctx = this.ctx;
      const wind = this.windBase + this.windGust;
      const colors = ['#785216', '#b07e28', '#d8a944', '#f7da7e'];

      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.wheat.length; i++) {
        const s = this.wheat[i];
        const wave = Math.sin(this.time * 2.3 - s.x * 0.012 + s.phase * 0.5);
        const lean = s.leanBase + wave * (5 + Math.abs(wind) * 9) + wind * 8;
        const tipX = s.x + lean;
        const tipY = s.y - s.len;

        const cIdx = (wave > 0.35 && s.shade > 0.35) ? 3 : s.shade > 0.65 ? 2 : s.shade > 0.28 ? 1 : 0;
        ctx.strokeStyle = colors[cIdx];
        ctx.lineWidth = s.thick;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.quadraticCurveTo(s.x + lean * 0.36, s.y - s.len * 0.56, tipX, tipY);
        ctx.stroke();
      }
      ctx.restore();
    }

    render() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const grade = sampleGrade(this.dayCycle);
      const night = grade.night;

      // 1. Vibrant Cobalt-Azure Sky Base
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.54);
      skyGrad.addColorStop(0, '#3a80be');
      skyGrad.addColorStop(0.55, '#68abd8');
      skyGrad.addColorStop(1, '#badff2');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Night stars behind drifting clouds so clouds naturally occlude stars!
      if (night > 0.25) {
        ctx.save();
        for (let i = 0; i < this.stars.length; i++) {
          const st = this.stars[i];
          const a = (night - 0.2) * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * 2.0 + st.phase)));
          ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.lineCap = 'round';
        for (let i = 0; i < this.shootingStars.length; i++) {
          const ss = this.shootingStars[i];
          ctx.strokeStyle = `rgba(255, 252, 230, ${ss.alpha.toFixed(2)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(ss.x, ss.y);
          ctx.lineTo(ss.x - ss.vx * 0.08, ss.y - ss.vy * 0.08);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Sculpted Volumetric Drifting Clouds
      this.drawAnimeClouds();

      // 3. Gliding Birds
      if (night < 0.55) {
        ctx.save();
        ctx.strokeStyle = `rgba(38, 52, 68, ${(0.65 * (1 - night)).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        for (let i = 0; i < this.birds.length; i++) {
          const b = this.birds[i];
          const flap = Math.sin(b.phase) * 3.8 * b.scale;
          const span = 6.5 * b.scale;
          ctx.beginPath();
          ctx.moveTo(b.x - span, b.y + flap);
          ctx.quadraticCurveTo(b.x - span * 0.35, b.y - 3, b.x, b.y);
          ctx.quadraticCurveTo(b.x + span * 0.35, b.y - 3, b.x + span, b.y + flap);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Cached Full-HD Illustrated Valley with 2.5D Parallax
      const pxOff = -this.pad - this.parallax.x * 11;
      const pyOff = -this.pad - this.parallax.y * 7;
      ctx.drawImage(this.sceneCanvas, pxOff, pyOff, this.sw, this.sh);

      // 5. Live Spinning 18-Blade Windpump Rotor
      this.drawSpinningRotor(pxOff, pyOff);

      // 6. Live Dense Sweeping Golden Wheat Field (2,200+ fine blades!)
      this.drawLiveWheatField();

      // 7. Cinematic Day-Night Color Grading
      const [mr, mg, mb] = grade.mult;
      if (mr < 254 || mg < 254 || mb < 254) {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = `rgb(${mr},${mg},${mb})`;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      const [sr, sg, sb] = grade.screen;
      if (sr > 0 || sg > 0 || sb > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = `rgb(${sr},${sg},${sb})`;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // 8. Soft Diagonal Sunbeams
      if (night < 0.45 && this.weather !== 'rain') {
        const sunVis = 1 - night * 1.6;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let r = 0; r < 3; r++) {
          const rx = w * (0.28 + r * 0.16);
          const rayGrad = ctx.createLinearGradient(rx, 0, rx + 220, h * 0.88);
          rayGrad.addColorStop(0, 'rgba(255, 242, 200, 0)');
          rayGrad.addColorStop(0.25, `rgba(255, 240, 198, ${(0.055 * sunVis).toFixed(3)})`);
          rayGrad.addColorStop(1, 'rgba(255, 240, 198, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(rx - 30, 0); ctx.lineTo(rx + 60, 0);
          ctx.lineTo(rx + 280, h * 0.88); ctx.lineTo(rx + 120, h * 0.88);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 9. Crescent Moon at Night
      if (night > 0.55) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const mx = w * 0.80, my = h * 0.16;
        const mHalo = ctx.createRadialGradient(mx, my, 10, mx, my, 95);
        mHalo.addColorStop(0, `rgba(220, 236, 255, ${(night * 0.32).toFixed(2)})`);
        mHalo.addColorStop(1, 'rgba(220, 236, 255, 0)');
        ctx.fillStyle = mHalo;
        ctx.beginPath();
        ctx.arc(mx, my, 95, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(mx, my);
        ctx.rotate(-0.42);
        ctx.fillStyle = `rgba(255, 248, 224, ${(night * 0.95).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0.25 * Math.PI, 1.75 * Math.PI, false);
        ctx.quadraticCurveTo(-5, 0, 20 * Math.cos(0.25 * Math.PI), 20 * Math.sin(0.25 * Math.PI));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 10. Velvety Chimney Smoke
      for (let i = 0; i < this.smoke.length; i++) {
        const sm = this.smoke[i];
        const a = Math.max(0, sm.alpha * (night > 0.5 ? 0.42 : 0.72));
        const grad = ctx.createRadialGradient(sm.x, sm.y, 0.5, sm.x, sm.y, sm.r * 1.6);
        grad.addColorStop(0, night > 0.5 ? `rgba(188, 206, 232, ${a.toFixed(3)})` : `rgba(246, 248, 252, ${a.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(242, 245, 250, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sm.x, sm.y, sm.r * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // 11. Warm Glowing Farmhouse Windows at Dusk & Night
      const lampStrength = Math.max(night * 0.95, grade.dusk * 0.72);
      if (lampStrength > 0.08) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < this.windowLights.length; i++) {
          const win = this.windowLights[i];
          const wx = win.x + pxOff;
          const wy = win.y + pyOff;
          const flicker = 0.94 + 0.06 * Math.sin(this.time * 3.1 + i * 1.7);
          const glow = ctx.createRadialGradient(wx, wy, 1, wx, wy, win.r);
          glow.addColorStop(0, `rgba(255, 232, 145, ${(lampStrength * 0.85 * flicker).toFixed(3)})`);
          glow.addColorStop(0.35, `rgba(255, 185, 82, ${(lampStrength * 0.42 * flicker).toFixed(3)})`);
          glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(wx, wy, win.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 12. Pollen & Butterflies / Fireflies
      if (night < 0.48) {
        ctx.save();
        for (let i = 0; i < this.pollen.length; i++) {
          const p = this.pollen[i];
          const a = (0.28 + 0.35 * Math.sin(p.phase)) * (1 - night);
          ctx.fillStyle = `rgba(255, 248, 208, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        for (let i = 0; i < this.butterflies.length; i++) {
          const b = this.butterflies[i];
          const wing = Math.abs(Math.sin(b.phase)) * 4.5 + 1.2;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.ellipse(b.x - 2, b.y, wing, 2.8, -0.3, 0, Math.PI * 2);
          ctx.ellipse(b.x + 2, b.y, wing, 2.8, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < this.fireflies.length; i++) {
          const f = this.fireflies[i];
          const pulse = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(f.phase));
          const a = pulse * night;
          const grad = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, 13);
          grad.addColorStop(0, `rgba(255, 250, 175, ${a.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(205, 255, 110, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 13, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 13. Weather Overlays
      if (this.weather === 'rain') {
        ctx.save();
        ctx.strokeStyle = 'rgba(220, 238, 255, 0.36)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (let i = 0; i < this.raindrops.length; i++) {
          const r = this.raindrops[i];
          ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + 4, r.y + r.len);
        }
        ctx.stroke();
        ctx.restore();
      } else if (this.weather === 'petals') {
        ctx.save();
        ctx.fillStyle = night > 0.5 ? 'rgba(225, 200, 234, 0.65)' : 'rgba(255, 212, 230, 0.9)';
        for (let i = 0; i < this.petals.length; i++) {
          const p = this.petals[i];
          ctx.save();
          ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 14. Sparkles & Vignette
      ctx.save();
      for (let i = 0; i < this.sparkles.length; i++) {
        const sp = this.sparkles[i];
        ctx.globalAlpha = Math.max(0, sp.alpha);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const vig = ctx.createRadialGradient(
        w * 0.5, h * 0.48, Math.min(w, h) * 0.38,
        w * 0.5, h * 0.5, Math.max(w, h) * 0.78
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, `rgba(6, 12, 22, ${grade.vignette.toFixed(2)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }
  }

  global.FarmEngine = FarmEngine;
})(window);

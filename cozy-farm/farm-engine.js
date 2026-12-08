// Meadow — 100% Procedural Full-HD Ligne-Claire Anime Pastoral Live Wallpaper
// Zero external images: hand-crafted ink linework, cel-shaded hills, sculpted drifting anime clouds,
// multi-house farmstead village, 18-blade spinning steel windpump, 1-point perspective crop rows,
// winding dirt lane, branching oak trees, juniper bushes, and 1,100+ live swaying golden wheat blades.
(function (global) {
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }

  // Deterministic PRNG for rock-solid procedural trees, bushes, clouds & wheat
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Cinematic Day-Night Grading Keyframes (0=midnight, 0.23=dawn, 0.46=day, 0.78=dusk)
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

      // Offscreen Full-HD cached illustrated landscape (mountains -> village -> bushes)
      this.sceneCanvas = document.createElement('canvas');
      this.sCtx = this.sceneCanvas.getContext('2d');

      this.timeMode = 'auto';
      this.weather = 'clear';
      this.dayCycle = 0.46; // Crisp sunlit afternoon start
      this.time = 0;

      this.windBase = 0.6;
      this.windGust = 0;
      this.rotorAngle = 0;

      this.targetParallax = { x: 0, y: 0 };
      this.parallax = { x: 0, y: 0 };

      // Dynamic landmarks populated during bakeScene()
      this.windowLights = [];
      this.chimneyPoints = [];
      this.windmillPos = { x: 0, y: 0, r: 30 };

      this.clouds = [];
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

      // Overscanned offscreen canvas for subtle 2.5D parallax
      this.pad = 20;
      this.sw = this.width + this.pad * 2;
      this.sh = this.height + this.pad * 2;
      this.sceneCanvas.width = Math.floor(this.sw * this.dpr);
      this.sceneCanvas.height = Math.floor(this.sh * this.dpr);
      this.sCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      this.bakeIllustratedLandscape();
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

    initDynamicEntities() {
      const rand = mulberry32(42108);
      const w = this.width;
      const h = this.height;

      // Sculpted anime cumulus cloud banks (drifting slowly across sky!)
      this.clouds = [
        this.createAnimeCloud(w * 0.14, h * 0.29, w * 0.22, h * 0.14, rand),
        this.createAnimeCloud(w * 0.42, h * 0.26, w * 0.30, h * 0.21, rand), // Grand central cumulus
        this.createAnimeCloud(w * 0.84, h * 0.27, w * 0.28, h * 0.18, rand), // Right towering cumulus
        this.createAnimeCloud(w * 0.64, h * 0.31, w * 0.19, h * 0.11, rand)
      ];

      // Thin horizontal painted anime cloud wisps in upper azure sky
      this.wisps = [];
      for (let i = 0; i < 11; i++) {
        this.wisps.push({
          x: rand() * w,
          y: h * (0.07 + rand() * 0.17),
          len: 55 + rand() * 120,
          thick: 3.5 + rand() * 5,
          speed: 3 + rand() * 4.5
        });
      }

      // Gliding birds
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

      // Floating sunlit golden pollen motes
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

    createAnimeCloud(cx, baseY, width, height, rand) {
      const puffs = [];
      const count = 20;
      for (let i = 0; i < count; i++) {
        const frac = (i / (count - 1)) - 0.5;
        const dome = Math.cos(frac * Math.PI);
        puffs.push({
          ox: frac * width + (rand() - 0.5) * (width * 0.08),
          oy: -dome * height * 0.62 + (rand() - 0.5) * (height * 0.18),
          r: (height * 0.2 + dome * height * 0.34) * (0.82 + rand() * 0.34)
        });
      }
      return { x: cx, y: baseY, width, speed: 3.2 + rand() * 3.5, puffs };
    }

    // Build 1,100+ curved individual sunlit golden wheat blades across the sloping foreground!
    initWheatField() {
      const rand = mulberry32(99001);
      const w = this.width;
      const h = this.height;
      this.wheat = [];

      const rows = 14;
      for (let r = 0; r < rows; r++) {
        const rowFrac = r / (rows - 1); // 0 = back edge, 1 = very bottom foreground
        const count = Math.floor(68 + rowFrac * 42);
        for (let i = 0; i < count; i++) {
          const rx = (i + rand() * 0.9) / count;
          // Sloping ridge line matching the reference: higher on left (0.78), gently lower on right (0.88)
          const ridgeY = lerp(0.77, 0.89, rx) * h;
          const y = lerp(ridgeY, h + 18, rowFrac) + (rand() - 0.5) * 10;
          const len = lerp(26, 68, rowFrac) * (0.82 + rand() * 0.36);
          const shade = rand();
          this.wheat.push({
            x: rx * (w + 40) - 20,
            y,
            len,
            leanBase: 14 + rowFrac * 18 + (rand() - 0.5) * 8,
            shade,
            phase: rand() * Math.PI * 2,
            thick: 1.1 + rowFrac * 0.9
          });
        }
      }
    }

    // =========================================================================
    // OFFSCREEN FULL-HD ANIME ILLUSTRATION BAKER (Ink Linework + Cel Shading!)
    // =========================================================================
    bakeIllustratedLandscape() {
      const ctx = this.sCtx;
      const w = this.sw;
      const h = this.sh;
      const rand = mulberry32(2026);

      ctx.clearRect(0, 0, w, h);
      this.windowLights = [];
      this.chimneyPoints = [];

      // 1. Far Misty Blue-Green Mountain Range (with cel-shaded lit & shadowed faces!)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 14) {
        const rx = x / w;
        const ridge = h * (0.445 - (rx > 0.38 ? Math.sin((rx - 0.38) * Math.PI * 1.45) * 0.055 : 0))
          + Math.sin(rx * 19 + 0.8) * 9 + Math.cos(rx * 37) * 4;
        ctx.lineTo(x, ridge);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      const mtnGrad = ctx.createLinearGradient(0, h * 0.38, 0, h * 0.56);
      mtnGrad.addColorStop(0, '#4f7f74');
      mtnGrad.addColorStop(1, '#3b645c');
      ctx.fillStyle = mtnGrad;
      ctx.fill();

      // Subtle sunlit mountain highlights on left-facing slopes
      ctx.strokeStyle = 'rgba(130, 178, 152, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // 2. Mid-Distant Rolling Sunlit Olive-Green Hills
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 14) {
        const rx = x / w;
        const y = h * 0.468 + Math.sin(rx * 11 + 2.6) * 14 + Math.cos(rx * 23) * 5;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      const hillGrad = ctx.createLinearGradient(0, h * 0.43, 0, h * 0.56);
      hillGrad.addColorStop(0, '#9cb65c');
      hillGrad.addColorStop(1, '#79994a');
      ctx.fillStyle = hillGrad;
      ctx.fill();

      // Soft cel-shaded hill contour shadow bands
      ctx.fillStyle = 'rgba(72, 98, 48, 0.28)';
      ctx.beginPath();
      ctx.ellipse(w * 0.62, h * 0.485, w * 0.14, h * 0.025, 0.06, 0, Math.PI * 2);
      ctx.ellipse(w * 0.26, h * 0.49, w * 0.12, h * 0.02, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3. Sunlit Golden Plains & Rolling Valley Floor
      const valleyGrad = ctx.createLinearGradient(0, h * 0.51, 0, h * 0.88);
      valleyGrad.addColorStop(0, '#e2c574');   // sunlit golden distant plain
      valleyGrad.addColorStop(0.14, '#c7b862');
      valleyGrad.addColorStop(0.28, '#8fa852'); // lush mid-valley grass
      valleyGrad.addColorStop(0.62, '#7d9b4a');
      valleyGrad.addColorStop(0.82, '#cfa452'); // golden meadow transition
      valleyGrad.addColorStop(1, '#b58438');
      ctx.fillStyle = valleyGrad;
      ctx.fillRect(0, h * 0.515, w, h * 0.485);

      // Horizontal golden wheat patchwork fields in the far valley
      ctx.fillStyle = 'rgba(235, 202, 114, 0.68)';
      ctx.fillRect(0, h * 0.515, w * 0.42, h * 0.032);
      ctx.fillRect(w * 0.58, h * 0.512, w * 0.42, h * 0.034);

      // 4. Distant Miniature Farmhouses & Trees along the valley horizon
      this.drawIllustratedTree(ctx, w * 0.25, h * 0.565, 0.42, 101, true);
      this.drawIllustratedFarmhouse(ctx, w * 0.275, h * 0.565, 0.34, false);
      this.drawIllustratedFarmhouse(ctx, w * 0.34, h * 0.57, 0.38, true);
      this.drawIllustratedFarmhouse(ctx, w * 0.77, h * 0.562, 0.32, false);

      // 5. Midground Village Cluster (Center-Left & Center Farmhouses + Detailed Trees!)
      this.drawIllustratedTree(ctx, w * 0.355, h * 0.60, 0.55, 102, true);
      this.drawIllustratedFarmhouse(ctx, w * 0.39, h * 0.612, 0.74, false);
      this.drawIllustratedTree(ctx, w * 0.455, h * 0.615, 0.88, 103, false);
      this.drawIllustratedTree(ctx, w * 0.495, h * 0.618, 0.66, 104, true);

      this.drawIllustratedTree(ctx, w * 0.575, h * 0.615, 0.82, 105, false);
      this.drawIllustratedFarmhouse(ctx, w * 0.548, h * 0.62, 0.72, true);
      this.drawIllustratedFarmhouse(ctx, w * 0.638, h * 0.618, 0.44, false);
      this.drawIllustratedTree(ctx, w * 0.69, h * 0.635, 0.74, 106, true);

      // Connecting white ranch fences behind the crop fields
      this.drawRanchFence(ctx, w * 0.315, h * 0.612, w * 0.605, h * 0.618, 1.0);

      // 6. True 1-Point Perspective Striped Dark-Emerald Crop Fields!
      this.drawPerspectiveCropField(ctx, w * 0.37, h * 0.652, w * 0.625, h * 0.652, w * 0.34, h * 0.742, w * 0.642, h * 0.742, 24);
      this.drawPerspectiveCropField(ctx, w * 0.67, h * 0.654, w * 0.765, h * 0.654, w * 0.682, h * 0.708, w * 0.772, h * 0.708, 11);

      // 7. Winding Perspective Country Dirt Road with Wheel Ruts & Curved White Fence!
      this.drawWindingCountryRoad(ctx, w, h);
      this.drawRanchFence(ctx, w * 0.612, h * 0.62, w * 0.676, h * 0.722, 1.05);

      // 8. Hero Left Farmhouse + White Picket Fence + Tall Steel Lattice Windpump Tower!
      this.drawIllustratedTree(ctx, w * 0.11, h * 0.65, 0.72, 107, true);
      this.drawIllustratedFarmhouse(ctx, w * 0.19, h * 0.672, 1.12, false);
      this.drawRanchFence(ctx, w * 0.055, h * 0.675, w * 0.305, h * 0.672, 1.15);
      this.drawSteelWindpumpTower(ctx, w * 0.161, h * 0.682, h * 0.372);

      // 9. Hero Right White Clapboard Farmhouse + Backing Trees!
      this.drawIllustratedTree(ctx, w * 0.855, h * 0.645, 0.96, 108, false);
      this.drawIllustratedTree(ctx, w * 0.76, h * 0.645, 0.70, 109, true);
      this.drawIllustratedFarmhouse(ctx, w * 0.832, h * 0.752, 1.24, true);

      // 10. Sweeping Golden Wheat Transition Ground + Framing Giant Oak Trees & Blue-Green Juniper Bushes!
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, h * 0.74);
      ctx.bezierCurveTo(w * 0.32, h * 0.72, w * 0.62, h * 0.78, w, h * 0.89);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      const wheatBase = ctx.createLinearGradient(0, h * 0.73, 0, h);
      wheatBase.addColorStop(0, '#dcb25c');
      wheatBase.addColorStop(0.45, '#c6933c');
      wheatBase.addColorStop(1, '#9c6e26');
      ctx.fillStyle = wheatBase;
      ctx.fill();
      ctx.restore();

      // Framing Detailed Leafy Oak Trees (Far Left & Far Right edges — matching reference!)
      this.drawIllustratedTree(ctx, w * 0.048, h * 0.72, 1.52, 201, true);
      this.drawIllustratedTree(ctx, w * 0.975, h * 0.87, 1.62, 202, true);

      // Textured Blue-Green Juniper Bushes nestled along the upper edge of the wheat field!
      this.drawJuniperBush(ctx, w * 0.055, h * 0.765, w * 0.095, h * 0.068, 301);
      this.drawJuniperBush(ctx, w * 0.315, h * 0.778, w * 0.105, h * 0.062, 302);
      this.drawJuniperBush(ctx, w * 0.89, h * 0.835, w * 0.052, h * 0.042, 303);

      // Subtle painted grass strokes across midground meadow
      ctx.strokeStyle = 'rgba(65, 92, 38, 0.25)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 140; i++) {
        const gx = rand() * w;
        const gy = h * (0.56 + rand() * 0.18);
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + 5 + rand() * 8, gy);
        ctx.stroke();
      }
    }

    // Crisp Ligne-Claire Anime Farmhouse with ink siding, porch, gable roof & eaves shadows
    drawIllustratedFarmhouse(ctx, cx, baseY, scale, faceLeft = false) {
      const w = 88 * scale;
      const h = 42 * scale;
      const roofH = 30 * scale;
      const ink = '#243038';

      ctx.save();
      ctx.translate(cx, baseY);

      // Ground contact shadow
      ctx.fillStyle = 'rgba(32, 46, 30, 0.32)';
      ctx.beginPath();
      ctx.ellipse(2 * scale, 2 * scale, w * 0.62, 6 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main house body (lit front + cool shaded side)
      ctx.fillStyle = '#f7f4ec';
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.8, 1.2 * scale);
      ctx.fillRect(-w * 0.5, -h, w, h);

      // Shaded side wall
      const shW = w * 0.38;
      const shX = faceLeft ? -w * 0.5 : w * 0.5 - shW;
      ctx.fillStyle = '#cfdbe4';
      ctx.fillRect(shX, -h, shW, h);

      // Subtle clapboard horizontal siding ink lines
      ctx.strokeStyle = 'rgba(42, 58, 72, 0.18)';
      ctx.lineWidth = Math.max(0.5, 0.7 * scale);
      for (let y = -h + 5 * scale; y < -2; y += 5 * scale) {
        ctx.beginPath();
        ctx.moveTo(-w * 0.5, y);
        ctx.lineTo(w * 0.5, y);
        ctx.stroke();
      }

      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.8, 1.2 * scale);
      ctx.strokeRect(-w * 0.5, -h, w, h);

      // Stone foundation
      ctx.fillStyle = '#6f7b82';
      ctx.fillRect(-w * 0.5, -5 * scale, w, 5 * scale);

      // Brick chimney
      const chX = faceLeft ? w * 0.14 : w * 0.22;
      ctx.fillStyle = '#9c5244';
      ctx.fillRect(chX, -h - roofH - 7 * scale, 7 * scale, 16 * scale);
      ctx.strokeRect(chX, -h - roofH - 7 * scale, 7 * scale, 16 * scale);
      if (scale >= 1.0) {
        this.chimneyPoints.push({ x: cx + chX + 3.5 * scale, y: baseY - h - roofH - 7 * scale });
      }

      // Steep Slate-Blue Gabled Roof with standing-seam lines & overhanging eaves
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

      // Standing-seam roof lines
      ctx.strokeStyle = 'rgba(36, 48, 56, 0.28)';
      ctx.lineWidth = Math.max(0.5, 0.75 * scale);
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 6 * scale, -h - roofH + 2 * scale);
        ctx.lineTo(i * 11 * scale, -h + 1 * scale);
        ctx.stroke();
      }

      // Front Porch Awning, Shadow & Wooden Columns
      const porchX = faceLeft ? -w * 0.56 : -w * 0.12;
      const porchW = w * 0.68;
      const porchY = -h * 0.46;

      // Dark shadow under porch eaves
      ctx.fillStyle = 'rgba(32, 46, 58, 0.35)';
      ctx.fillRect(porchX + 2 * scale, porchY, porchW - 4 * scale, 5 * scale);

      // Sloped porch roof
      ctx.fillStyle = '#8ba3b8';
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.7, 1.0 * scale);
      ctx.beginPath();
      ctx.moveTo(porchX - 3 * scale, porchY + 1 * scale);
      ctx.lineTo(porchX + 3 * scale, porchY - 8 * scale);
      ctx.lineTo(porchX + porchW - 3 * scale, porchY - 8 * scale);
      ctx.lineTo(porchX + porchW + 3 * scale, porchY + 1 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Porch columns & railing
      ctx.strokeStyle = '#f2f0e8';
      ctx.lineWidth = Math.max(1.0, 1.8 * scale);
      for (let i = 0; i <= 3; i++) {
        const px = porchX + 4 * scale + (i / 3) * (porchW - 8 * scale);
        ctx.beginPath();
        ctx.moveTo(px, porchY + 1 * scale);
        ctx.lineTo(px, -2 * scale);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(porchX + 4 * scale, -9 * scale);
      ctx.lineTo(porchX + porchW - 4 * scale, -9 * scale);
      ctx.stroke();

      // Paned Windows (also register their screen coords for warm dusk/night glowing lamps!)
      const winPositions = [
        { ox: -w * 0.32, oy: -h * 0.72 },
        { ox: 0,         oy: -h * 0.72 },
        { ox: w * 0.30,  oy: -h * 0.72 },
        { ox: -w * 0.24, oy: -h * 0.26 },
        { ox: w * 0.22,  oy: -h * 0.26 }
      ];
      const ww = 7.5 * scale;
      const wh = 10.5 * scale;

      winPositions.forEach((wp, idx) => {
        ctx.fillStyle = '#2d4152';
        ctx.fillRect(wp.ox - ww * 0.5, wp.oy - wh * 0.5, ww, wh);
        ctx.strokeStyle = '#f5f2ea';
        ctx.lineWidth = Math.max(0.6, 0.9 * scale);
        ctx.strokeRect(wp.ox - ww * 0.5, wp.oy - wh * 0.5, ww, wh);
        // Window mullion cross
        ctx.beginPath();
        ctx.moveTo(wp.ox, wp.oy - wh * 0.5); ctx.lineTo(wp.ox, wp.oy + wh * 0.5);
        ctx.moveTo(wp.ox - ww * 0.5, wp.oy); ctx.lineTo(wp.ox + ww * 0.5, wp.oy);
        ctx.stroke();

        // Register for night glow
        if (idx % 2 === 0 || scale > 0.7) {
          this.windowLights.push({
            x: cx + wp.ox,
            y: baseY + wp.oy,
            r: 22 * scale
          });
        }
      });

      ctx.restore();
    }

    // Detailed Multi-Branch Ghibli Oak Tree with Ink-Rimmed Layered Leaf Clusters!
    drawIllustratedTree(ctx, cx, baseY, scale, seed, autumnGold = false) {
      const rand = mulberry32(seed);
      const ink = '#232e24';

      ctx.save();
      ctx.translate(cx, baseY);

      // Ground shadow
      ctx.fillStyle = 'rgba(28, 42, 24, 0.28)';
      ctx.beginPath();
      ctx.ellipse(4 * scale, 2 * scale, 26 * scale, 6 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gnarled branching trunk (drawn with crisp dark-ink outline)
      const trunkH = 54 * scale;
      ctx.fillStyle = '#5a4331';
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.9, 1.3 * scale);
      ctx.beginPath();
      ctx.moveTo(-7 * scale, 2 * scale);
      ctx.quadraticCurveTo(-4 * scale, -trunkH * 0.5, -2.5 * scale, -trunkH);
      ctx.lineTo(3 * scale, -trunkH);
      ctx.quadraticCurveTo(5 * scale, -trunkH * 0.5, 8 * scale, 2 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Reaching boughs
      ctx.strokeStyle = '#4a3626';
      ctx.lineWidth = Math.max(1.4, 3.2 * scale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-1 * scale, -trunkH * 0.62);
      ctx.quadraticCurveTo(-18 * scale, -trunkH * 0.85, -28 * scale, -trunkH * 1.05);
      ctx.moveTo(1 * scale, -trunkH * 0.68);
      ctx.quadraticCurveTo(18 * scale, -trunkH * 0.88, 26 * scale, -trunkH * 1.08);
      ctx.moveTo(0, -trunkH * 0.85);
      ctx.lineTo(-4 * scale, -trunkH * 1.25);
      ctx.stroke();

      // 4-tone cel-shaded foliage clusters (deep ink shadow -> forest -> sage -> sunlit gold rim!)
      const cShadow = autumnGold ? '#464d24' : '#234229';
      const cDark   = autumnGold ? '#68732d' : '#356036';
      const cMid    = autumnGold ? '#9c9538' : '#538642';
      const cLit    = autumnGold ? '#d6be54' : '#8ab656';

      const crownY = -trunkH * 1.15;
      const rx = 38 * scale;
      const ry = 30 * scale;
      const lobes = [];
      for (let i = 0; i < 42; i++) {
        const a = rand() * Math.PI * 2;
        const d = Math.pow(rand(), 0.55);
        lobes.push({
          x: Math.cos(a) * rx * d,
          y: crownY + Math.sin(a) * ry * d,
          r: (7 + rand() * 9) * scale
        });
      }

      // Pass 1: Deep ink shadow base
      ctx.fillStyle = cShadow;
      ctx.beginPath();
      lobes.forEach((l) => { ctx.moveTo(l.x + l.r, l.y + 4 * scale); ctx.arc(l.x, l.y + 4 * scale, l.r, 0, Math.PI * 2); });
      ctx.fill();

      // Pass 2: Dark foliage body with subtle ink rim
      ctx.fillStyle = cDark;
      ctx.beginPath();
      lobes.forEach((l) => { ctx.moveTo(l.x + l.r * 0.92, l.y + 1 * scale); ctx.arc(l.x, l.y + 1 * scale, l.r * 0.92, 0, Math.PI * 2); });
      ctx.fill();

      // Pass 3: Mid sunlit leaves
      ctx.fillStyle = cMid;
      ctx.beginPath();
      lobes.forEach((l, idx) => {
        if (idx % 3 === 0) return;
        const r = l.r * 0.78;
        ctx.moveTo(l.x - 1 * scale + r, l.y - 2 * scale);
        ctx.arc(l.x - 1 * scale, l.y - 2 * scale, r, 0, Math.PI * 2);
      });
      ctx.fill();

      // Pass 4: Crisp top-left golden sunlit leaf tips
      ctx.fillStyle = cLit;
      ctx.beginPath();
      lobes.forEach((l) => {
        if (l.y > crownY + 6 * scale || l.x > rx * 0.45) return;
        const r = l.r * 0.52;
        ctx.moveTo(l.x - 2.5 * scale + r, l.y - 4.5 * scale);
        ctx.arc(l.x - 2.5 * scale, l.y - 4.5 * scale, r, 0, Math.PI * 2);
      });
      ctx.fill();

      ctx.restore();
    }

    // Tall Vintage American Steel Lattice Farm Windpump Tower (static tower baked; rotor spins live!)
    drawSteelWindpumpTower(ctx, cx, baseY, towerH) {
      const topY = baseY - towerH;
      const baseHalf = towerH * 0.095;
      const topHalf = towerH * 0.018;

      this.windmillPos = { x: cx, y: topY, r: towerH * 0.145 };

      ctx.save();
      // Pump house base
      ctx.fillStyle = '#31454a';
      ctx.strokeStyle = '#1d2b30';
      ctx.lineWidth = 1.4;
      ctx.fillRect(cx - baseHalf * 1.15, baseY - 16, baseHalf * 2.3, 16);
      ctx.strokeRect(cx - baseHalf * 1.15, baseY - 16, baseHalf * 2.3, 16);

      // Tapered steel lattice legs & X-bracing
      ctx.strokeStyle = '#2c3d48';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx - baseHalf, baseY - 16); ctx.lineTo(cx - topHalf, topY);
      ctx.moveTo(cx + baseHalf, baseY - 16); ctx.lineTo(cx + topHalf, topY);
      ctx.moveTo(cx, baseY - 16); ctx.lineTo(cx, topY); // center pump rod
      ctx.stroke();

      ctx.lineWidth = 1.15;
      const tiers = 7;
      for (let i = 0; i < tiers; i++) {
        const t0 = i / tiers;
        const t1 = (i + 1) / tiers;
        const y0 = lerp(baseY - 16, topY, t0);
        const y1 = lerp(baseY - 16, topY, t1);
        const w0 = lerp(baseHalf, topHalf, t0);
        const w1 = lerp(baseHalf, topHalf, t1);
        ctx.beginPath();
        ctx.moveTo(cx - w0, y0); ctx.lineTo(cx + w0, y0);
        ctx.moveTo(cx - w0, y0); ctx.lineTo(cx + w1, y1);
        ctx.moveTo(cx + w0, y0); ctx.lineTo(cx - w1, y1);
        ctx.stroke();
      }

      // Tail vane extending to the right
      const vaneLen = towerH * 0.22;
      ctx.strokeStyle = '#253540';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, topY + 2);
      ctx.lineTo(cx + vaneLen, topY + 4);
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
      ctx.lineWidth = 2.6 * scale;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - postH * 0.72); ctx.lineTo(x2, y2 - postH * 0.72);
      ctx.moveTo(x1, y1 - postH * 0.34); ctx.lineTo(x2, y2 - postH * 0.34);
      ctx.stroke();

      ctx.strokeStyle = '#f5f2ea';
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - postH * 0.72); ctx.lineTo(x2, y2 - postH * 0.72);
      ctx.moveTo(x1, y1 - postH * 0.34); ctx.lineTo(x2, y2 - postH * 0.34);
      ctx.stroke();

      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const px = lerp(x1, x2, t);
        const py = lerp(y1, y2, t);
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
      ctx.moveTo(tlx, tly);
      ctx.lineTo(trx, try_);
      ctx.lineTo(brx, bry);
      ctx.lineTo(blx, bly);
      ctx.closePath();
      ctx.fillStyle = '#2c5e42';
      ctx.fill();

      for (let i = 0; i < rows; i++) {
        const t = (i + 0.5) / rows;
        const x0 = lerp(tlx, trx, t);
        const y0 = lerp(tly, try_, t);
        const x1 = lerp(blx, brx, t);
        const y1 = lerp(bly, bry, t);

        // Shadow furrow + sunlit emerald leafy crop ridge
        ctx.strokeStyle = '#1f4430';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        ctx.strokeStyle = '#4b8a58';
        ctx.lineWidth = 2.0;
        ctx.setLineDash([4, 2]);
        ctx.beginPath();
        ctx.moveTo(x0 - 1.2, y0);
        ctx.lineTo(x1 - 1.5, y1);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    drawWindingCountryRoad(ctx, w, h) {
      ctx.save();
      ctx.lineCap = 'round';
      // Smooth perspective-tapered S-curve dirt country road
      const steps = 140;
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        const y0 = lerp(h * 0.618, h * 0.91, t0);
        const x0 = lerp(w * 0.612, w * 0.91, Math.pow(t0, 1.45)) + Math.sin(t0 * Math.PI) * (w * 0.015);
        const y1 = lerp(h * 0.618, h * 0.91, t1);
        const x1 = lerp(w * 0.612, w * 0.91, Math.pow(t1, 1.45)) + Math.sin(t1 * Math.PI) * (w * 0.015);
        const rw = lerp(6, 44, t0);

        ctx.strokeStyle = '#8e6d48';
        ctx.lineWidth = rw + 3;
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
        ctx.stroke();

        ctx.strokeStyle = '#caa574';
        ctx.lineWidth = rw;
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawJuniperBush(ctx, cx, baseY, rx, ry, seed) {
      const rand = mulberry32(seed);
      ctx.save();
      ctx.translate(cx, baseY);

      const blobs = [];
      for (let i = 0; i < 46; i++) {
        const a = Math.PI + rand() * Math.PI;
        const d = Math.pow(rand(), 0.55);
        blobs.push({
          x: Math.cos(a) * rx * d,
          y: Math.sin(a) * ry * d,
          r: 6 + rand() * 11
        });
      }

      // Dark ink-teal shadow base
      ctx.fillStyle = '#204248';
      ctx.beginPath();
      blobs.forEach((b) => { ctx.moveTo(b.x + b.r, b.y + 3); ctx.arc(b.x, b.y + 3, b.r, 0, Math.PI * 2); });
      ctx.fill();

      // Mid blue-green foliage
      ctx.fillStyle = '#366568';
      ctx.beginPath();
      blobs.forEach((b) => { ctx.moveTo(b.x + b.r * 0.85, b.y); ctx.arc(b.x, b.y, b.r * 0.85, 0, Math.PI * 2); });
      ctx.fill();

      // Sunlit sage-teal highlights
      ctx.fillStyle = '#629488';
      ctx.beginPath();
      blobs.forEach((b, idx) => {
        if (idx % 2 !== 0 || b.y > -ry * 0.25) return;
        const r = b.r * 0.55;
        ctx.moveTo(b.x - 2 + r, b.y - 3);
        ctx.arc(b.x - 2, b.y - 3, r, 0, Math.PI * 2);
      });
      ctx.fill();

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
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 16,
          r: 1.4 + Math.random() * 2.2,
          alpha: 1,
          color: i % 2 === 0 ? '#fff2b0' : '#ffd27d'
        });
      }
      if (this.audio) this.audio.playHappyPop(0.95 + Math.random() * 0.35);
    }

    update(dt) {
      const dtSec = Math.min(dt / 1000, 0.05);
      this.time += dtSec;

      if (this.timeMode === 'auto') {
        this.dayCycle = (this.dayCycle + dtSec / 110) % 1;
      }

      const grade = sampleGrade(this.dayCycle);
      const isNight = grade.night > 0.55;
      if (this.audio) this.audio.setAtmosphere(isNight, this.weather === 'rain');

      this.parallax.x += (this.targetParallax.x - this.parallax.x) * Math.min(1, dtSec * 4.5);
      this.parallax.y += (this.targetParallax.y - this.parallax.y) * Math.min(1, dtSec * 4.5);

      this.windGust *= Math.pow(0.95, dtSec * 60);
      const totalWind = this.windBase + this.windGust;
      this.rotorAngle += (1.25 + Math.abs(totalWind) * 1.6) * dtSec;

      // Drift anime cumulus clouds & upper wisps
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.x += (c.speed + totalWind * 4) * dtSec;
        if (c.x > this.width + c.width * 0.7) c.x = -c.width * 0.7;
        if (c.x < -c.width * 0.8) c.x = this.width + c.width * 0.65;
      }
      for (let i = 0; i < this.wisps.length; i++) {
        const ws = this.wisps[i];
        ws.x += (ws.speed + totalWind * 3) * dtSec;
        if (ws.x > this.width + 60) ws.x = -ws.len - 20;
        if (ws.x < -ws.len - 40) ws.x = this.width + 40;
      }

      // Birds
      for (let i = 0; i < this.birds.length; i++) {
        const b = this.birds[i];
        b.phase += dtSec * 7.5;
        b.x += (b.speed + totalWind * 8) * dtSec;
        b.y += Math.sin(this.time * 0.9 + i) * 5 * dtSec;
        if (b.x > this.width + 40) {
          b.x = -40 - Math.random() * 80;
          b.y = this.height * (0.10 + Math.random() * 0.22);
        }
      }

      // Chimney smoke
      const pxOff = -this.pad - this.parallax.x * 11;
      const pyOff = -this.pad - this.parallax.y * 7;
      if (this.chimneyPoints.length && Math.random() < (isNight || grade.dusk > 0.3 ? 0.16 : 0.08) * (dtSec * 60)) {
        const ch = this.chimneyPoints[Math.floor(Math.random() * this.chimneyPoints.length)];
        this.smoke.push({
          x: ch.x + pxOff,
          y: ch.y + pyOff,
          r: 4.5 + Math.random() * 3.5,
          alpha: 0.42
        });
      }
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const sm = this.smoke[i];
        sm.y -= 17 * dtSec;
        sm.x += (10 + totalWind * 15) * dtSec;
        sm.r += 7.5 * dtSec;
        sm.alpha -= 0.11 * dtSec;
        if (sm.alpha <= 0) this.smoke.splice(i, 1);
      }

      // Shooting stars at night
      if (isNight && Math.random() < 0.009 * (dtSec * 60)) {
        this.shootingStars.push({
          x: this.width * (0.2 + Math.random() * 0.7),
          y: this.height * (0.04 + Math.random() * 0.22),
          vx: -380 - Math.random() * 200,
          vy: 130 + Math.random() * 90,
          alpha: 1
        });
      }
      for (let i = this.shootingStars.length - 1; i >= 0; i--) {
        const ss = this.shootingStars[i];
        ss.x += ss.vx * dtSec;
        ss.y += ss.vy * dtSec;
        ss.alpha -= 1.4 * dtSec;
        if (ss.alpha <= 0) this.shootingStars.splice(i, 1);
      }

      // Pollen, butterflies, fireflies, weather, sparkles
      for (let i = 0; i < this.pollen.length; i++) {
        const p = this.pollen[i];
        p.phase += dtSec * 1.8;
        p.x += (p.vx + totalWind * 24) * dtSec;
        p.y += (p.vy + Math.sin(p.phase) * 8) * dtSec;
        if (p.x > this.width + 15) p.x = -15;
        if (p.x < -15) p.x = this.width + 15;
        if (p.y < this.height * 0.35) p.y = this.height + 10;
      }
      for (let i = 0; i < this.butterflies.length; i++) {
        const b = this.butterflies[i];
        b.phase += dtSec * 13;
        b.x += (b.vx + totalWind * 18) * dtSec;
        b.y += Math.sin(b.phase * 0.4) * 20 * dtSec;
        if (b.x > this.width + 20) b.x = -20;
        if (b.x < -20) b.x = this.width + 20;
      }
      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        f.phase += dtSec * f.speed * 2.4;
        f.x += Math.cos(f.phase * 0.6) * 15 * dtSec;
        f.y += Math.sin(f.phase * 0.9) * 11 * dtSec;
      }
      if (this.weather === 'rain') {
        for (let i = 0; i < this.raindrops.length; i++) {
          const r = this.raindrops[i];
          r.y += r.speed * dtSec;
          r.x += (40 + totalWind * 65) * dtSec;
          if (r.y > this.height) { r.y = -20; r.x = Math.random() * this.width; }
        }
      } else if (this.weather === 'petals') {
        for (let i = 0; i < this.petals.length; i++) {
          const p = this.petals[i];
          p.phase += dtSec * 2.4;
          p.x += (30 + totalWind * 44 + Math.sin(p.phase) * 16) * dtSec;
          p.y += (24 + Math.cos(p.phase) * 8) * dtSec;
          p.rot += dtSec * 1.5;
          if (p.x > this.width + 20) p.x = -20;
          if (p.y > this.height + 20) { p.y = -20; p.x = Math.random() * this.width; }
        }
      }
      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const sp = this.sparkles[i];
        sp.x += sp.vx * dtSec;
        sp.y += sp.vy * dtSec;
        sp.vx *= 0.96;
        sp.vy *= 0.96;
        sp.alpha -= 1.1 * dtSec;
        if (sp.alpha <= 0) this.sparkles.splice(i, 1);
      }
    }

    drawAnimeClouds() {
      const ctx = this.ctx;
      // Upper wispy horizontal anime cloud shelves
      for (let i = 0; i < this.wisps.length; i++) {
        const ws = this.wisps[i];
        ctx.fillStyle = '#c5dcf0';
        ctx.beginPath();
        ctx.roundRect(ws.x, ws.y + 2, ws.len, ws.thick, 4);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(ws.x + 6, ws.y, ws.len * 0.82, ws.thick * 0.72, 4);
        ctx.fill();
      }

      // Sculpted 3-tone cel-shaded cumulus towers!
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        // Pass 1: Cool periwinkle-blue shaded cloud base
        ctx.fillStyle = '#b4cde3';
        ctx.beginPath();
        for (let p = 0; p < c.puffs.length; p++) {
          const pf = c.puffs[p];
          ctx.moveTo(c.x + pf.ox + pf.r, c.y + pf.oy + 9);
          ctx.arc(c.x + pf.ox, c.y + pf.oy + 9, pf.r * 1.02, 0, Math.PI * 2);
        }
        ctx.fill();

        // Pass 2: Soft pale cream-blue mid volume
        ctx.fillStyle = '#e5eff7';
        ctx.beginPath();
        for (let p = 0; p < c.puffs.length; p++) {
          const pf = c.puffs[p];
          ctx.moveTo(c.x + pf.ox + pf.r * 0.96, c.y + pf.oy + 3);
          ctx.arc(c.x + pf.ox, c.y + pf.oy + 3, pf.r * 0.96, 0, Math.PI * 2);
        }
        ctx.fill();

        // Pass 3: Bright pure sunlit white cloud crowns
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        for (let p = 0; p < c.puffs.length; p++) {
          const pf = c.puffs[p];
          ctx.moveTo(c.x + pf.ox - 2 + pf.r * 0.88, c.y + pf.oy - 4);
          ctx.arc(c.x + pf.ox - 2, c.y + pf.oy - 4, pf.r * 0.88, 0, Math.PI * 2);
        }
        ctx.fill();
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

    // Render 1,100+ individual sweeping golden wheat stalks rippling dynamically in the wind!
    drawLiveWheatField() {
      const ctx = this.ctx;
      const wind = this.windBase + this.windGust;
      const colors = ['#986c22', '#c99638', '#e2b752', '#f7d87c'];

      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.wheat.length; i++) {
        const s = this.wheat[i];
        const wave = Math.sin(this.time * 2.3 - s.x * 0.012 + s.phase * 0.5);
        const lean = s.leanBase + wave * (5 + Math.abs(wind) * 9) + wind * 8;
        const tipX = s.x + lean;
        const tipY = s.y - s.len;

        const cIdx = (wave > 0.35 && s.shade > 0.35) ? 3 : s.shade > 0.68 ? 2 : s.shade > 0.32 ? 1 : 0;
        ctx.strokeStyle = colors[cIdx];
        ctx.lineWidth = s.thick;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.quadraticCurveTo(s.x + lean * 0.35, s.y - s.len * 0.55, tipX, tipY);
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

      // 1. Vibrant Ghibli Cobalt-Azure Sky Base
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.54);
      skyGrad.addColorStop(0, '#3e84c2');
      skyGrad.addColorStop(0.55, '#68abd8');
      skyGrad.addColorStop(1, '#b8ddf0');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // 1b. Night Stars & Shooting Stars behind clouds so drifting clouds naturally occlude them!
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

      // 2. Sculpted Drifting Anime Cumulus Clouds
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

      // 4. Crisp Cached Full-HD Illustrated Valley with 2.5D Parallax
      const pxOff = -this.pad - this.parallax.x * 11;
      const pyOff = -this.pad - this.parallax.y * 7;
      ctx.drawImage(this.sceneCanvas, pxOff, pyOff, this.sw, this.sh);

      // 5. Live Spinning 18-Blade Steel Windpump Rotor
      this.drawSpinningRotor(pxOff, pyOff);

      // 6. Live Sweeping Golden Wheat Field (1,100+ swaying individual blades!)
      this.drawLiveWheatField();

      // 7. Cinematic Day-Night Color Grading (Multiply + Screen Atmosphere)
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

      // 8. Soft Diagonal Sunbeams (Day / Dawn / Dusk)
      if (night < 0.45 && this.weather !== 'rain') {
        const sunVis = 1 - night * 1.6;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let r = 0; r < 3; r++) {
          const rx = w * (0.28 + r * 0.16);
          const rayGrad = ctx.createLinearGradient(rx, 0, rx + 220, h * 0.88);
          rayGrad.addColorStop(0, 'rgba(255, 242, 200, 0)');
          rayGrad.addColorStop(0.25, `rgba(255, 240, 198, ${(0.065 * sunVis).toFixed(3)})`);
          rayGrad.addColorStop(1, 'rgba(255, 240, 198, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(rx - 30, 0);
          ctx.lineTo(rx + 60, 0);
          ctx.lineTo(rx + 280, h * 0.88);
          ctx.lineTo(rx + 120, h * 0.88);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 9. Night Sky Crescent Moon (drawn crisp above night grading)
      if (night > 0.55) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const mx = w * 0.80;
        const my = h * 0.16;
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

      // 11. Warm Glowing Farmhouse Windows at Dusk & Night!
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

      // 12. Pollen & Butterflies (day) / Fireflies (night)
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

      // 13. Weather Overlays (Rain / Petals)
      if (this.weather === 'rain') {
        ctx.save();
        ctx.strokeStyle = 'rgba(220, 238, 255, 0.36)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (let i = 0; i < this.raindrops.length; i++) {
          const r = this.raindrops[i];
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x + 4, r.y + r.len);
        }
        ctx.stroke();
        ctx.restore();
      } else if (this.weather === 'petals') {
        ctx.save();
        ctx.fillStyle = night > 0.5 ? 'rgba(225, 200, 234, 0.65)' : 'rgba(255, 212, 230, 0.9)';
        for (let i = 0; i < this.petals.length; i++) {
          const p = this.petals[i];
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 14. Click Sparkles & Soft Vignette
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

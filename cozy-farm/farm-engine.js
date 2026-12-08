// Meadow — Exquisite Painterly Live-Wallpaper Farm Engine
// Features: 5-stop atmospheric sky, god-rays, Milky Way & shooting stars, shaded cumulus clouds,
// 4-layer misty mountains, detailed half-timbered cottage, latticed windmill, oak/pine trees,
// lantern-lit fences, reflective duck pond with wakes, plowed crop rows, grazing cow, sheep, ducks & hot-air balloon.
(function (global) {
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }
  function lerpRGB(c1, c2, t) {
    return [
      Math.round(lerp(c1[0], c2[0], t)),
      Math.round(lerp(c1[1], c2[1], t)),
      Math.round(lerp(c1[2], c2[2], t))
    ];
  }
  function rgba(c, a = 1) {
    return a >= 0.999 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
  }

  // Rich 5-point atmospheric color palette across day cycle (0..1)
  const PALETTE_KEYS = [
    {
      t: 0.00, night: 1.0, warmth: 0.0,
      skyTop: [7, 12, 30], skyMid: [15, 25, 56], skyBot: [28, 44, 82],
      cloudLit: [78, 96, 134], cloudShade: [32, 44, 74],
      mtnFar: [18, 28, 52], mtnNear: [20, 36, 54],
      hillMid: [22, 46, 44], meadowTop: [28, 62, 46], meadowBot: [15, 34, 28],
      fog: [42, 66, 102]
    },
    {
      t: 0.22, night: 0.22, warmth: 0.78,
      skyTop: [54, 74, 132], skyMid: [168, 124, 152], skyBot: [252, 186, 146],
      cloudLit: [255, 224, 198], cloudShade: [148, 122, 156],
      mtnFar: [96, 94, 128], mtnNear: [74, 88, 108],
      hillMid: [66, 106, 82], meadowTop: [96, 146, 78], meadowBot: [52, 92, 54],
      fog: [255, 206, 178]
    },
    {
      t: 0.36, night: 0.0, warmth: 0.25,
      skyTop: [46, 132, 218], skyMid: [108, 184, 240], skyBot: [212, 242, 252],
      cloudLit: [255, 255, 252], cloudShade: [176, 206, 228],
      mtnFar: [106, 150, 176], mtnNear: [74, 126, 128],
      hillMid: [76, 148, 86], meadowTop: [118, 182, 84], meadowBot: [64, 122, 56],
      fog: [220, 244, 252]
    },
    {
      t: 0.62, night: 0.0, warmth: 0.35,
      skyTop: [42, 126, 212], skyMid: [106, 182, 238], skyBot: [222, 244, 248],
      cloudLit: [255, 253, 246], cloudShade: [174, 200, 224],
      mtnFar: [102, 146, 172], mtnNear: [72, 124, 124],
      hillMid: [78, 146, 82], meadowTop: [122, 180, 78], meadowBot: [66, 118, 52],
      fog: [232, 244, 242]
    },
    {
      t: 0.78, night: 0.32, warmth: 1.0,
      skyTop: [44, 38, 88], skyMid: [158, 76, 98], skyBot: [255, 154, 86],
      cloudLit: [255, 198, 136], cloudShade: [112, 68, 96],
      mtnFar: [86, 62, 92], mtnNear: [66, 56, 78],
      hillMid: [72, 86, 58], meadowTop: [106, 118, 56], meadowBot: [48, 62, 36],
      fog: [255, 172, 118]
    },
    {
      t: 0.90, night: 0.92, warmth: 0.12,
      skyTop: [12, 18, 46], skyMid: [26, 34, 74], skyBot: [52, 54, 96],
      cloudLit: [88, 98, 138], cloudShade: [36, 44, 78],
      mtnFar: [24, 34, 62], mtnNear: [24, 40, 58],
      hillMid: [26, 50, 48], meadowTop: [34, 68, 50], meadowBot: [18, 38, 32],
      fog: [58, 72, 112]
    },
    {
      t: 1.00, night: 1.0, warmth: 0.0,
      skyTop: [7, 12, 30], skyMid: [15, 25, 56], skyBot: [28, 44, 82],
      cloudLit: [78, 96, 134], cloudShade: [32, 44, 74],
      mtnFar: [18, 28, 52], mtnNear: [20, 36, 54],
      hillMid: [22, 46, 44], meadowTop: [28, 62, 46], meadowBot: [15, 34, 28],
      fog: [42, 66, 102]
    }
  ];

  function samplePalette(tNorm) {
    const t = ((tNorm % 1) + 1) % 1;
    for (let i = 0; i < PALETTE_KEYS.length - 1; i++) {
      const a = PALETTE_KEYS[i];
      const b = PALETTE_KEYS[i + 1];
      if (t >= a.t && t <= b.t) {
        const f = (t - a.t) / Math.max(0.0001, b.t - a.t);
        const out = { night: lerp(a.night, b.night, f), warmth: lerp(a.warmth, b.warmth, f) };
        for (const k of ['skyTop', 'skyMid', 'skyBot', 'cloudLit', 'cloudShade', 'mtnFar', 'mtnNear', 'hillMid', 'meadowTop', 'meadowBot', 'fog']) {
          out[k] = lerpRGB(a[k], b[k], f);
        }
        return out;
      }
    }
    return PALETTE_KEYS[0];
  }

  class FarmEngine {
    constructor(canvas, audio) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.audio = audio;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.timeMode = 'auto';
      this.weather = 'clear';
      this.dayCycle = 0.44; // Lush afternoon start
      this.time = 0;

      this.windBase = 0.42;
      this.windGust = 0;
      this.windmillAngle = 0.3;

      this.stars = [];
      this.shootingStars = [];
      this.clouds = [];
      this.birds = [];
      this.balloon = { rx: 0.32, ry: 0.24, phase: 0 };
      this.smoke = [];
      this.grassTufts = [];
      this.distantTrees = [];
      this.crops = [];
      this.sheep = [];
      this.cow = { rx: 0.48, ry: 0.742, dir: 1, grazePhase: 0, headDown: 0, timer: 3 };
      this.chickens = [];
      this.ducks = [];
      this.pondRipples = [];
      this.fireflies = [];
      this.butterflies = [];
      this.raindrops = [];
      this.petals = [];
      this.popEffects = [];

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
      this.initSkyStars();
      this.initGrassTufts();
    }

    initSkyStars() {
      this.stars = [];
      for (let i = 0; i < 165; i++) {
        // Subtle Milky Way diagonal concentration
        const inBand = i < 55;
        const x = Math.random() * this.width;
        const bandY = this.height * (0.48 - (x / Math.max(1, this.width)) * 0.36);
        const y = inBand
          ? clamp(bandY + (Math.random() - 0.5) * this.height * 0.16, 8, this.height * 0.56)
          : Math.random() * this.height * 0.54;
        this.stars.push({
          x, y,
          r: inBand ? 0.5 + Math.random() * 1.1 : 0.6 + Math.random() * 1.7,
          phase: Math.random() * Math.PI * 2,
          tint: i % 5 === 0 ? [255, 224, 185] : i % 4 === 0 ? [185, 225, 255] : [245, 248, 255]
        });
      }
    }

    initGrassTufts() {
      this.grassTufts = [];
      const count = Math.min(240, Math.floor(this.width / 5.5));
      for (let i = 0; i < count; i++) {
        const rx = Math.random();
        const ry = 0.70 + Math.random() * 0.29;
        // Skip pond area
        if (Math.hypot((rx - 0.83) * 1.3, (ry - 0.86) * 2.4) < 0.13) continue;
        this.grassTufts.push({
          rx, ry,
          h: 6 + (ry - 0.68) * 34 + Math.random() * 6,
          blades: 2 + Math.floor(Math.random() * 3),
          phase: Math.random() * Math.PI * 2,
          shade: (Math.random() - 0.5) * 24,
          hasFlower: Math.random() < 0.14,
          flowerColor: ['#fff6d6', '#ffd1e3', '#cfe8ff', '#ffe27a'][Math.floor(Math.random() * 4)]
        });
      }
      this.grassTufts.sort((a, b) => a.ry - b.ry);
    }

    initWorld() {
      const w = this.width;
      const h = this.height;

      // Sculpted multi-puff cumulus clouds (2 parallax layers)
      this.clouds = [];
      for (let i = 0; i < 7; i++) {
        const layer = i < 3 ? 0 : 1;
        const puffs = [];
        const puffCount = 5 + Math.floor(Math.random() * 3);
        for (let p = 0; p < puffCount; p++) {
          const frac = (p / (puffCount - 1)) - 0.5;
          puffs.push({
            ox: frac * 92 + (Math.random() - 0.5) * 12,
            oy: -Math.cos(frac * Math.PI) * 18 + (Math.random() - 0.5) * 8,
            r: (18 + Math.cos(frac * Math.PI) * 18) * (0.85 + Math.random() * 0.3)
          });
        }
        this.clouds.push({
          x: Math.random() * w,
          y: h * (layer === 0 ? 0.10 + Math.random() * 0.14 : 0.18 + Math.random() * 0.15),
          scale: layer === 0 ? 0.65 + Math.random() * 0.35 : 0.95 + Math.random() * 0.55,
          speed: layer === 0 ? 4 + Math.random() * 5 : 9 + Math.random() * 8,
          puffs
        });
      }

      // Distant silhouetted pines along mid hill
      this.distantTrees = [];
      for (let i = 0; i < 34; i++) {
        const rx = 0.02 + (i / 34) * 0.96 + (Math.random() - 0.5) * 0.02;
        if (Math.abs(rx - 0.18) < 0.055 || Math.abs(rx - 0.74) < 0.09) continue; // clear around windmill & cottage
        this.distantTrees.push({
          rx,
          scale: 0.65 + Math.random() * 0.65
        });
      }

      // Distant gliding flock of birds
      this.birds = [];
      for (let i = 0; i < 5; i++) {
        this.birds.push({
          x: w * 0.35 + i * 24,
          y: h * 0.24 + (i % 2) * 12,
          speed: 22 + Math.random() * 6,
          wingPhase: i * 1.1
        });
      }

      // Organized plowed garden crop patch (lower-left golden wheat, sunflowers, tulips & pumpkins)
      this.crops = [];
      const rows = 4;
      const cols = 10;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const rx = 0.065 + c * 0.032 + (r % 2) * 0.008;
          const ry = 0.765 + r * 0.042;
          const type = r < 2 ? (c % 4 === 0 ? 'sunflower' : 'wheat') : (c % 3 === 0 ? 'pumpkin' : c % 2 === 0 ? 'wheat' : 'tulip');
          this.crops.push({
            rx, ry,
            type,
            growth: 0.7 + Math.random() * 0.3,
            phase: Math.random() * Math.PI * 2
          });
        }
      }

      // Fluffy detailed sheep
      this.sheep = [
        { rx: 0.44, ry: 0.77, dir: 1, state: 'graze', stateTimer: 3.2, hop: 0, hopV: 0, phase: 0.4 },
        { rx: 0.51, ry: 0.81, dir: -1, state: 'walk', stateTimer: 4.1, hop: 0, hopV: 0, phase: 1.9 },
        { rx: 0.57, ry: 0.76, dir: 1, state: 'graze', stateTimer: 2.6, hop: 0, hopV: 0, phase: 3.2 },
        { rx: 0.47, ry: 0.86, dir: 1, state: 'walk', stateTimer: 3.8, hop: 0, hopV: 0, phase: 4.8 }
      ];

      // Pecking yard chickens
      this.chickens = [
        { rx: 0.65, ry: 0.79, dir: 1, timer: 2.0, pecking: false, hop: 0, color: '#fffaf0' },
        { rx: 0.69, ry: 0.82, dir: -1, timer: 1.4, pecking: true, hop: 0, color: '#f5d4a6' },
        { rx: 0.72, ry: 0.77, dir: 1, timer: 2.8, pecking: false, hop: 0, color: '#fffaf0' }
      ];

      // Swimming pond ducks
      this.ducks = [
        { angle: 0.4, speed: 0.28, rxRadius: 34, ryRadius: 10 },
        { angle: 3.4, speed: 0.24, rxRadius: 24, ryRadius: 7 }
      ];

      // Fireflies & Butterflies
      this.fireflies = [];
      for (let i = 0; i < 36; i++) {
        this.fireflies.push({
          x: Math.random() * w,
          y: h * (0.56 + Math.random() * 0.38),
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 0.7
        });
      }

      this.butterflies = [];
      for (let i = 0; i < 6; i++) {
        this.butterflies.push({
          x: Math.random() * w,
          y: h * (0.62 + Math.random() * 0.28),
          vx: (Math.random() - 0.5) * 34,
          phase: Math.random() * Math.PI * 2,
          color: ['#ffe082', '#ffb3d9', '#9be7ff', '#fff2cc'][i % 4]
        });
      }

      // Weather particles
      this.raindrops = [];
      for (let i = 0; i < 120; i++) {
        this.raindrops.push({
          x: Math.random() * w,
          y: Math.random() * h,
          len: 12 + Math.random() * 14,
          speed: 440 + Math.random() * 240
        });
      }

      this.petals = [];
      for (let i = 0; i < 34; i++) {
        this.petals.push({
          x: Math.random() * w,
          y: Math.random() * h,
          size: 3.5 + Math.random() * 3.5,
          rot: Math.random() * Math.PI * 2,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    setTimeMode(mode) {
      this.timeMode = mode;
      const fixed = { dawn: 0.23, day: 0.46, dusk: 0.78, night: 0.98 };
      if (fixed[mode] !== undefined) this.dayCycle = fixed[mode];
    }

    setWeather(w) {
      this.weather = w;
    }

    addWindGust(amount) {
      this.windGust = clamp(this.windGust + amount, -2.5, 2.5);
    }

    spawnPop(x, y, text, color) {
      this.popEffects.push({ x, y, vy: -30, alpha: 1, text, color });
    }

    handleClick(x, y) {
      const w = this.width;
      const h = this.height;

      // Cow click
      const cowX = this.cow.rx * w;
      const cowY = this.cow.ry * h;
      if (Math.hypot(x - cowX, y - (cowY - 14)) < 32) {
        this.spawnPop(cowX, cowY - 38, '♥', '#ffd180');
        if (this.audio) this.audio.playHappyPop(0.75);
        return;
      }

      // Sheep click
      for (let i = 0; i < this.sheep.length; i++) {
        const s = this.sheep[i];
        const sx = s.rx * w;
        const sy = s.ry * h;
        if (Math.hypot(x - sx, y - (sy - 12)) < 28) {
          s.hopV = -175;
          s.state = 'walk';
          this.spawnPop(sx, sy - 32, '♥', '#ff85b3');
          if (this.audio) this.audio.playHappyPop(1.0 + Math.random() * 0.25);
          return;
        }
      }

      // Chicken click
      for (let i = 0; i < this.chickens.length; i++) {
        const c = this.chickens[i];
        const cx = c.rx * w;
        const cy = c.ry * h;
        if (Math.hypot(x - cx, y - cy) < 20) {
          c.hop = 15;
          this.spawnPop(cx, cy - 18, '♪', '#ffe082');
          if (this.audio) this.audio.playHappyPop(1.45);
          return;
        }
      }

      // Pond click -> create ripple!
      if (Math.hypot((x - w * 0.83) * 0.9, (y - h * 0.86) * 2.2) < 75) {
        this.pondRipples.push({ x, y, r: 4, maxR: 38, alpha: 0.65 });
        if (this.audio) this.audio.playHappyPop(1.3);
        return;
      }

      // Meadow crop harvest or plant
      if (y > h * 0.70 && y < h * 0.95) {
        for (let i = 0; i < this.crops.length; i++) {
          const cp = this.crops[i];
          const cx = cp.rx * w;
          const cy = cp.ry * h;
          if (Math.hypot(x - cx, y - cy) < 22 && cp.growth >= 0.92) {
            cp.growth = 0.14;
            this.spawnPop(cx, cy - 22, '✦', '#ffe17d');
            if (this.audio) this.audio.playHappyPop(1.22);
            return;
          }
        }
        if (this.crops.length < 88) {
          const types = ['sunflower', 'tulip', 'wheat', 'pumpkin'];
          this.crops.push({
            rx: x / w,
            ry: y / h,
            type: types[Math.floor(Math.random() * types.length)],
            growth: 0.16,
            phase: Math.random() * Math.PI * 2
          });
          this.spawnPop(x, y - 12, '🌱', '#9effa8');
          if (this.audio) this.audio.playHappyPop(0.92);
        }
      }
    }

    update(dt) {
      const dtSec = Math.min(dt / 1000, 0.05);
      this.time += dtSec;

      if (this.timeMode === 'auto') {
        this.dayCycle = (this.dayCycle + dtSec / 105) % 1;
      }

      const pal = samplePalette(this.dayCycle);
      const isNight = pal.night > 0.55;
      if (this.audio) this.audio.setAtmosphere(isNight, this.weather === 'rain');

      // Wind & Windmill
      this.windGust *= Math.pow(0.96, dtSec * 60);
      const totalWind = this.windBase + this.windGust;
      this.windmillAngle += (0.52 + Math.abs(totalWind) * 0.85) * dtSec;

      // Clouds
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.x += (c.speed + totalWind * 12) * dtSec;
        if (c.x > this.width + 190) c.x = -190;
        if (c.x < -210) c.x = this.width + 180;
      }

      // Hot air balloon gentle drift
      this.balloon.phase += dtSec * 0.7;
      this.balloon.rx += (0.0025 + totalWind * 0.002) * dtSec;
      if (this.balloon.rx > 1.12) this.balloon.rx = -0.12;
      if (this.balloon.rx < -0.14) this.balloon.rx = 1.1;

      // Birds gliding across daytime/dusk sky
      for (let i = 0; i < this.birds.length; i++) {
        const b = this.birds[i];
        b.wingPhase += dtSec * 7.2;
        b.x += b.speed * dtSec;
        b.y += Math.sin(this.time * 0.9 + i) * 5 * dtSec;
        if (b.x > this.width + 40) {
          b.x = -40 - Math.random() * 80;
          b.y = this.height * (0.14 + Math.random() * 0.22);
        }
      }

      // Shooting stars at night
      if (isNight && Math.random() < 0.008 * (dtSec * 60)) {
        this.shootingStars.push({
          x: this.width * (0.2 + Math.random() * 0.7),
          y: this.height * (0.05 + Math.random() * 0.24),
          vx: -380 - Math.random() * 200,
          vy: 140 + Math.random() * 90,
          alpha: 1
        });
      }
      for (let i = this.shootingStars.length - 1; i >= 0; i--) {
        const ss = this.shootingStars[i];
        ss.x += ss.vx * dtSec;
        ss.y += ss.vy * dtSec;
        ss.alpha -= 1.35 * dtSec;
        if (ss.alpha <= 0) this.shootingStars.splice(i, 1);
      }

      // Cottage chimney smoke
      if (Math.random() < (isNight ? 0.14 : 0.07) * (dtSec * 60)) {
        this.smoke.push({
          x: this.width * 0.772,
          y: this.height * 0.565,
          r: 4.5 + Math.random() * 3.5,
          alpha: 0.42
        });
      }
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const sm = this.smoke[i];
        sm.y -= 18 * dtSec;
        sm.x += (9 + totalWind * 14) * dtSec;
        sm.r += 7.5 * dtSec;
        sm.alpha -= 0.12 * dtSec;
        if (sm.alpha <= 0) this.smoke.splice(i, 1);
      }

      // Crops grow
      const growRate = this.weather === 'rain' ? 0.055 : 0.02;
      for (let i = 0; i < this.crops.length; i++) {
        if (this.crops[i].growth < 1) this.crops[i].growth = Math.min(1, this.crops[i].growth + growRate * dtSec);
      }

      // Cow gentle grazing
      this.cow.grazePhase += dtSec * 2.2;
      this.cow.timer -= dtSec;
      if (this.cow.timer <= 0) {
        this.cow.headDown = this.cow.headDown > 0.5 ? 0 : 1;
        this.cow.timer = 3 + Math.random() * 4;
      }

      // Sheep
      for (let i = 0; i < this.sheep.length; i++) {
        const s = this.sheep[i];
        s.phase += dtSec * 4.2;
        if (s.hop < 0 || s.hopV < 0) {
          s.hop += s.hopV * dtSec;
          s.hopV += 480 * dtSec;
          if (s.hop > 0) { s.hop = 0; s.hopV = 0; }
        }
        if (isNight) {
          s.state = 'nap';
        } else {
          s.stateTimer -= dtSec;
          if (s.stateTimer <= 0) {
            s.state = Math.random() < 0.55 ? 'walk' : 'graze';
            s.stateTimer = 2.5 + Math.random() * 4.5;
            if (Math.random() < 0.45) s.dir *= -1;
          }
          if (s.state === 'walk') {
            s.rx += s.dir * 0.011 * dtSec;
            if (s.rx < 0.36) { s.rx = 0.36; s.dir = 1; }
            if (s.rx > 0.66) { s.rx = 0.66; s.dir = -1; }
          }
        }
      }

      // Chickens
      for (let i = 0; i < this.chickens.length; i++) {
        const c = this.chickens[i];
        if (c.hop > 0) c.hop = Math.max(0, c.hop - 45 * dtSec);
        c.timer -= dtSec;
        if (c.timer <= 0) {
          c.pecking = !c.pecking;
          c.timer = 1.2 + Math.random() * 2.4;
          if (Math.random() < 0.5) c.dir *= -1;
        }
        if (!c.pecking && !isNight) {
          c.rx += c.dir * 0.016 * dtSec;
          if (c.rx < 0.60) { c.rx = 0.60; c.dir = 1; }
          if (c.rx > 0.74) { c.rx = 0.74; c.dir = -1; }
        }
      }

      // Pond ducks & ripples
      for (let i = 0; i < this.ducks.length; i++) {
        const d = this.ducks[i];
        d.angle += d.speed * dtSec;
      }
      if (this.weather === 'rain' && Math.random() < 0.25 * (dtSec * 60)) {
        this.pondRipples.push({
          x: this.width * 0.83 + (Math.random() - 0.5) * 90,
          y: this.height * 0.86 + (Math.random() - 0.5) * 24,
          r: 2, maxR: 22, alpha: 0.55
        });
      }
      for (let i = this.pondRipples.length - 1; i >= 0; i--) {
        const pr = this.pondRipples[i];
        pr.r += 22 * dtSec;
        pr.alpha -= 0.6 * dtSec;
        if (pr.alpha <= 0 || pr.r >= pr.maxR) this.pondRipples.splice(i, 1);
      }

      // Fireflies & Butterflies
      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        f.phase += dtSec * f.speed * 2.4;
        f.x += Math.cos(f.phase * 0.6) * 14 * dtSec;
        f.y += Math.sin(f.phase * 0.9) * 10 * dtSec;
      }
      for (let i = 0; i < this.butterflies.length; i++) {
        const b = this.butterflies[i];
        b.phase += dtSec * 13;
        b.x += (b.vx + totalWind * 18) * dtSec;
        b.y += Math.sin(b.phase * 0.4) * 20 * dtSec;
        if (b.x > this.width + 20) b.x = -20;
        if (b.x < -20) b.x = this.width + 20;
      }

      // Weather particles
      if (this.weather === 'rain') {
        for (let i = 0; i < this.raindrops.length; i++) {
          const r = this.raindrops[i];
          r.y += r.speed * dtSec;
          r.x += (35 + totalWind * 65) * dtSec;
          if (r.y > this.height) { r.y = -20; r.x = Math.random() * this.width; }
        }
      } else if (this.weather === 'petals') {
        for (let i = 0; i < this.petals.length; i++) {
          const p = this.petals[i];
          p.phase += dtSec * 2.4;
          p.x += (28 + totalWind * 42 + Math.sin(p.phase) * 16) * dtSec;
          p.y += (22 + Math.cos(p.phase) * 8) * dtSec;
          p.rot += dtSec * 1.4;
          if (p.x > this.width + 20) p.x = -20;
          if (p.y > this.height + 20) { p.y = -20; p.x = Math.random() * this.width; }
        }
      }

      for (let i = this.popEffects.length - 1; i >= 0; i--) {
        const pe = this.popEffects[i];
        pe.y += pe.vy * dtSec;
        pe.alpha -= 0.85 * dtSec;
        if (pe.alpha <= 0) this.popEffects.splice(i, 1);
      }
    }

    // Painterly shaded cumulus cloud
    drawCloud(c, pal) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);

      // Shadowed underside pass
      ctx.fillStyle = rgba(pal.cloudShade, pal.night > 0.5 ? 0.34 : 0.72);
      ctx.beginPath();
      for (let i = 0; i < c.puffs.length; i++) {
        const p = c.puffs[i];
        ctx.moveTo(p.ox + p.r, p.oy + 5);
        ctx.arc(p.ox, p.oy + 5, p.r * 0.96, 0, Math.PI * 2);
      }
      ctx.fill();

      // Sunlit upper fluffy pass
      ctx.fillStyle = rgba(pal.cloudLit, pal.night > 0.5 ? 0.28 : 0.88);
      ctx.beginPath();
      for (let i = 0; i < c.puffs.length; i++) {
        const p = c.puffs[i];
        ctx.moveTo(p.ox + p.r, p.oy);
        ctx.arc(p.ox, p.oy, p.r * 0.92, 0, Math.PI * 2);
      }
      ctx.fill();

      ctx.restore();
    }

    drawHotAirBalloon(pal) {
      const ctx = this.ctx;
      const x = this.balloon.rx * this.width;
      const y = this.balloon.ry * this.height + Math.sin(this.balloon.phase) * 8;
      const night = pal.night;

      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = night > 0.6 ? 0.55 : 0.88;

      // Envelope
      const grad = ctx.createRadialGradient(-4, -14, 2, 0, -10, 18);
      grad.addColorStop(0, '#ffe8b8');
      grad.addColorStop(0.55, '#e86852');
      grad.addColorStop(1, '#8c3438');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -12, 13, Math.PI, 0);
      ctx.quadraticCurveTo(13, 0, 4, 8);
      ctx.lineTo(-4, 8);
      ctx.quadraticCurveTo(-13, 0, -13, -12);
      ctx.closePath();
      ctx.fill();

      // Stripe
      ctx.fillStyle = 'rgba(255, 240, 200, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, -10, 4.5, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ropes & basket
      ctx.strokeStyle = 'rgba(80, 60, 50, 0.7)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-3, 8); ctx.lineTo(-2, 14);
      ctx.moveTo(3, 8);  ctx.lineTo(2, 14);
      ctx.stroke();

      ctx.fillStyle = '#6b4932';
      ctx.fillRect(-3.5, 14, 7, 5);
      ctx.restore();
    }

    // Lush Ghibli-style multi-canopy tree swaying in the breeze
    drawOakTree(x, y, scale, pal) {
      const ctx = this.ctx;
      const night = pal.night;
      const sway = Math.sin(this.time * 1.4 + x * 0.02) * (2.5 + Math.abs(this.windGust) * 4);

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      // Ground shadow
      ctx.fillStyle = `rgba(12, 24, 16, ${(0.24 - night * 0.08).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(6, 4, 34, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trunk & branches
      ctx.fillStyle = night > 0.5 ? '#2a2224' : '#5e402c';
      ctx.beginPath();
      ctx.moveTo(-8, 4);
      ctx.quadraticCurveTo(-5, -24, -4 + sway * 0.2, -46);
      ctx.lineTo(5 + sway * 0.2, -46);
      ctx.quadraticCurveTo(6, -24, 10, 4);
      ctx.closePath();
      ctx.fill();

      // Shaded back foliage cluster
      const leafDark = night > 0.5 ? '#1b3532' : pal.warmth > 0.6 ? '#4e6b38' : '#2e6b3e';
      const leafMid  = night > 0.5 ? '#264d44' : pal.warmth > 0.6 ? '#768f3c' : '#4a9848';
      const leafLit  = night > 0.5 ? '#356858' : pal.warmth > 0.6 ? '#c4b44a' : '#82c85c';

      const blobs = [
        { ox: -22, oy: -52, r: 22 },
        { ox: 20,  oy: -50, r: 21 },
        { ox: 0,   oy: -68, r: 26 },
        { ox: -12, oy: -66, r: 20 },
        { ox: 14,  oy: -64, r: 19 }
      ];

      ctx.fillStyle = leafDark;
      ctx.beginPath();
      blobs.forEach((b) => { ctx.moveTo(b.ox + sway + b.r, b.oy + 5); ctx.arc(b.ox + sway, b.oy + 5, b.r, 0, Math.PI * 2); });
      ctx.fill();

      ctx.fillStyle = leafMid;
      ctx.beginPath();
      blobs.forEach((b) => { ctx.moveTo(b.ox + sway + b.r * 0.9, b.oy); ctx.arc(b.ox + sway, b.oy, b.r * 0.9, 0, Math.PI * 2); });
      ctx.fill();

      // Sunlit upper canopy rim highlights
      ctx.fillStyle = leafLit;
      ctx.beginPath();
      ctx.arc(-6 + sway, -76, 15, 0, Math.PI * 2);
      ctx.arc(12 + sway, -71, 12, 0, Math.PI * 2);
      ctx.arc(-20 + sway, -59, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawWindmill(x, y, pal) {
      const ctx = this.ctx;
      const night = pal.night;

      ctx.save();
      ctx.translate(x, y);

      // Soft hill shadow
      ctx.fillStyle = 'rgba(10, 20, 14, 0.22)';
      ctx.beginPath();
      ctx.ellipse(10, 2, 34, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stone base
      ctx.fillStyle = night > 0.5 ? '#343642' : '#8c887e';
      ctx.beginPath();
      ctx.moveTo(-24, 2);
      ctx.lineTo(-19, -24);
      ctx.lineTo(19, -24);
      ctx.lineTo(24, 2);
      ctx.closePath();
      ctx.fill();

      // Timber tower with shaded right side
      const towerGrad = ctx.createLinearGradient(-18, 0, 18, 0);
      towerGrad.addColorStop(0, night > 0.5 ? '#483f48' : '#b88b62');
      towerGrad.addColorStop(0.65, night > 0.5 ? '#352f38' : '#8a6042');
      towerGrad.addColorStop(1, night > 0.5 ? '#25212a' : '#64422c');
      ctx.fillStyle = towerGrad;
      ctx.beginPath();
      ctx.moveTo(-19, -24);
      ctx.lineTo(-11, -92);
      ctx.lineTo(11, -92);
      ctx.lineTo(19, -24);
      ctx.closePath();
      ctx.fill();

      // Wooden gallery balcony
      ctx.fillStyle = night > 0.5 ? '#2d252a' : '#5c3c28';
      ctx.fillRect(-21, -28, 42, 4);

      // Conical tiled dome roof
      ctx.fillStyle = night > 0.5 ? '#4a2630' : '#b8483c';
      ctx.beginPath();
      ctx.moveTo(-16, -90);
      ctx.quadraticCurveTo(0, -118, 16, -90);
      ctx.closePath();
      ctx.fill();

      // Warm glowing window
      ctx.fillStyle = night > 0.28 ? '#ffdc82' : '#4a5a68';
      ctx.beginPath();
      ctx.roundRect(-5, -56, 10, 14, [5, 5, 0, 0]);
      ctx.fill();

      // Detailed 4-sail wooden lattice blades
      ctx.translate(0, -88);
      ctx.rotate(this.windmillAngle);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI * 0.5);
        // Main spar
        ctx.strokeStyle = night > 0.5 ? '#594a42' : '#4a3222';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -68);
        ctx.stroke();

        // Sail cloth
        ctx.fillStyle = night > 0.5 ? 'rgba(185, 188, 210, 0.52)' : 'rgba(255, 249, 235, 0.9)';
        ctx.fillRect(2.5, -64, 15, 46);

        // Wooden lattice crossbars
        ctx.strokeStyle = night > 0.5 ? 'rgba(72, 62, 58, 0.8)' : 'rgba(92, 62, 42, 0.72)';
        ctx.lineWidth = 1;
        ctx.strokeRect(2.5, -64, 15, 46);
        for (let r = -56; r <= -24; r += 8) {
          ctx.beginPath();
          ctx.moveTo(2.5, r);
          ctx.lineTo(17.5, r);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#3b261a';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawCottage(x, y, pal) {
      const ctx = this.ctx;
      const night = pal.night;

      ctx.save();
      ctx.translate(x, y);

      // Soft shadow beneath cottage
      ctx.fillStyle = 'rgba(10, 20, 14, 0.26)';
      ctx.beginPath();
      ctx.ellipse(4, 5, 68, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stone Chimney
      ctx.fillStyle = night > 0.5 ? '#3d3a46' : '#8a7e76';
      ctx.fillRect(28, -94, 16, 44);
      ctx.fillStyle = night > 0.5 ? '#2d2a34' : '#6b6059';
      ctx.fillRect(26, -96, 20, 4);

      // Main Cream Plaster Body
      const wallGrad = ctx.createLinearGradient(-56, 0, 56, 0);
      wallGrad.addColorStop(0, night > 0.5 ? '#524b58' : '#faf0dc');
      wallGrad.addColorStop(0.75, night > 0.5 ? '#433d4a' : '#ebdcc0');
      wallGrad.addColorStop(1, night > 0.5 ? '#35303c' : '#d2be9e');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(-56, -54, 112, 54);

      // Stone foundation band
      ctx.fillStyle = night > 0.5 ? '#343640' : '#8b857b';
      ctx.fillRect(-57, -10, 114, 10);

      // Half-timbered rustic wood beams
      ctx.strokeStyle = night > 0.5 ? '#2d2326' : '#6c4932';
      ctx.lineWidth = 3;
      ctx.strokeRect(-56, -54, 112, 44);
      ctx.beginPath();
      ctx.moveTo(-20, -54); ctx.lineTo(-20, -10);
      ctx.moveTo(20, -54);  ctx.lineTo(20, -10);
      ctx.stroke();

      // Steep Terracotta Shingled Roof with overhanging eaves
      const roofGrad = ctx.createLinearGradient(0, -102, 0, -48);
      roofGrad.addColorStop(0, night > 0.5 ? '#5c2c34' : '#d95c46');
      roofGrad.addColorStop(1, night > 0.5 ? '#3d1c24' : '#a83c2c');
      ctx.fillStyle = roofGrad;
      ctx.beginPath();
      ctx.moveTo(-68, -48);
      ctx.lineTo(0, -102);
      ctx.lineTo(68, -48);
      ctx.closePath();
      ctx.fill();

      // Roof eaves trim
      ctx.strokeStyle = night > 0.5 ? '#2d1a1e' : '#782b20';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-68, -48); ctx.lineTo(0, -102); ctx.lineTo(68, -48);
      ctx.stroke();

      // Attic round dormer window
      const lit = night > 0.22;
      ctx.fillStyle = lit ? '#ffdf88' : '#587488';
      ctx.beginPath();
      ctx.arc(0, -72, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = night > 0.5 ? '#2b2226' : '#5c3c28';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Arched Oak Door
      ctx.fillStyle = night > 0.5 ? '#2d1f18' : '#73482d';
      ctx.beginPath();
      ctx.roundRect(-10, -35, 20, 35, [10, 10, 0, 0]);
      ctx.fill();
      ctx.fillStyle = '#ffd978';
      ctx.beginPath();
      ctx.arc(5, -18, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Paned Windows + Flower Boxes + Warm Night Glow
      const winXs = [-38, 38];
      winXs.forEach((wx) => {
        if (lit) {
          const glow = ctx.createRadialGradient(wx, -30, 3, wx, -30, 44);
          glow.addColorStop(0, `rgba(255, 212, 112, ${(0.25 + night * 0.45).toFixed(2)})`);
          glow.addColorStop(1, 'rgba(255, 212, 112, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(wx, -30, 44, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = lit ? '#ffe28c' : '#5c7c92';
        ctx.fillRect(wx - 10, -39, 20, 17);
        ctx.strokeStyle = night > 0.5 ? '#2d2326' : '#5e3d28';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(wx - 10, -39, 20, 17);
        ctx.beginPath();
        ctx.moveTo(wx, -39); ctx.lineTo(wx, -22);
        ctx.moveTo(wx - 10, -30.5); ctx.lineTo(wx + 10, -30.5);
        ctx.stroke();

        // Flower box with blooming red geraniums
        ctx.fillStyle = '#6c4830';
        ctx.fillRect(wx - 11, -22, 22, 5);
        ctx.fillStyle = night > 0.5 ? '#7c3442' : '#eb5a5a';
        ctx.beginPath();
        ctx.arc(wx - 6, -23, 2.6, 0, Math.PI * 2);
        ctx.arc(wx, -24, 2.8, 0, Math.PI * 2);
        ctx.arc(wx + 6, -23, 2.6, 0, Math.PI * 2);
        ctx.fill();
      });

      // Cute curled-up orange cat on the warm doorstep
      ctx.fillStyle = night > 0.5 ? '#9c5f36' : '#f08e3c';
      ctx.beginPath();
      ctx.ellipse(-22, 2, 9, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-14, -2.5, 4.8, 0, Math.PI * 2);
      ctx.fill();
      // Tiny cat ears
      ctx.beginPath();
      ctx.moveTo(-17, -6); ctx.lineTo(-15, -10); ctx.lineTo(-13, -6);
      ctx.moveTo(-13, -6); ctx.lineTo(-11, -10); ctx.lineTo(-10, -6);
      ctx.fill();
      ctx.strokeStyle = night > 0.5 ? '#9c5f36' : '#f08e3c';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-30, 2);
      ctx.quadraticCurveTo(-38, -5 + Math.sin(this.time * 2.4) * 3.5, -33, -10);
      ctx.stroke();

      ctx.restore();
    }

    drawFencesAndLanterns(pal) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const night = pal.night;

      const fenceY = h * 0.725;
      const startX = w * 0.25;
      const endX = w * 0.63;
      const postGap = 36;

      ctx.save();
      // Horizontal rails
      ctx.strokeStyle = night > 0.5 ? '#3a302b' : '#856044';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(startX, fenceY - 12);
      ctx.lineTo(endX, fenceY - 12);
      ctx.moveTo(startX, fenceY - 5);
      ctx.lineTo(endX, fenceY - 5);
      ctx.stroke();

      // Fence posts + warm glowing lanterns on end posts
      for (let x = startX; x <= endX; x += postGap) {
        ctx.fillStyle = night > 0.5 ? '#322824' : '#735036';
        ctx.fillRect(x - 2.5, fenceY - 19, 5, 22);
      }

      // Two warm wooden lantern posts flanking the pasture
      const lanternXs = [startX, endX];
      lanternXs.forEach((lx) => {
        ctx.fillStyle = night > 0.5 ? '#2e2420' : '#5e402a';
        ctx.fillRect(lx - 3, fenceY - 36, 6, 39);
        ctx.fillRect(lx - 3, fenceY - 36, 13, 3);

        const lit = night > 0.2;
        if (lit) {
          const glow = ctx.createRadialGradient(lx + 8, fenceY - 28, 2, lx + 8, fenceY - 28, 52);
          glow.addColorStop(0, `rgba(255, 220, 128, ${(0.3 + night * 0.55).toFixed(2)})`);
          glow.addColorStop(0.5, `rgba(255, 180, 82, ${(night * 0.22).toFixed(2)})`);
          glow.addColorStop(1, 'rgba(255, 180, 82, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(lx + 8, fenceY - 28, 52, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = lit ? '#ffe699' : '#8c9aa4';
        ctx.fillRect(lx + 5, fenceY - 32, 6, 8);
      });
      ctx.restore();
    }

    drawPondAndDucks(pal) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const px = w * 0.83;
      const py = h * 0.86;
      const night = pal.night;

      ctx.save();
      // Pebbled earthen shoreline rim
      ctx.fillStyle = night > 0.5 ? '#2d3b38' : '#7d8a68';
      ctx.beginPath();
      ctx.ellipse(px, py, 82, 29, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Sky-reflective water gradient
      const waterGrad = ctx.createLinearGradient(px, py - 26, px, py + 26);
      waterGrad.addColorStop(0, rgba(lerpRGB(pal.skyBot, [40, 96, 130], 0.45), 0.92));
      waterGrad.addColorStop(1, rgba(lerpRGB(pal.skyTop, [20, 56, 84], 0.55), 0.95));
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.ellipse(px, py, 76, 25, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Lily pads
      ctx.fillStyle = night > 0.5 ? '#224a3a' : '#4a8e52';
      ctx.beginPath();
      ctx.arc(px - 44, py + 4, 8, 0.3, Math.PI * 2 - 0.3);
      ctx.lineTo(px - 44, py + 4);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + 48, py - 5, 7, 1.2, Math.PI * 2 + 0.6);
      ctx.lineTo(px + 48, py - 5);
      ctx.fill();

      // Expanding water ripples
      for (let i = 0; i < this.pondRipples.length; i++) {
        const pr = this.pondRipples[i];
        ctx.strokeStyle = `rgba(235, 248, 255, ${pr.alpha.toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(pr.x, pr.y, pr.r, pr.r * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Cute swimming white ducks with gentle wake trails
      for (let i = 0; i < this.ducks.length; i++) {
        const d = this.ducks[i];
        const dx = px + Math.cos(d.angle) * d.rxRadius;
        const dy = py + Math.sin(d.angle) * d.ryRadius;
        const facing = Math.sin(d.angle) < 0 ? -1 : 1;

        ctx.save();
        ctx.translate(dx, dy);
        ctx.scale(facing, 1);

        // V-wake ripple behind duck
        ctx.strokeStyle = 'rgba(240, 250, 255, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-6, 1); ctx.lineTo(-16, -2.5);
        ctx.moveTo(-6, 1); ctx.lineTo(-16, 4.5);
        ctx.stroke();

        // Duck body
        ctx.fillStyle = night > 0.5 ? '#bfc6d2' : '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, -1, 6.5, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(5, -4.5, 3, 0, Math.PI * 2);
        ctx.fill();
        // Orange bill
        ctx.fillStyle = '#ff9c38';
        ctx.beginPath();
        ctx.ellipse(8.2, -4.2, 2.2, 1.1, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      ctx.restore();
    }

    drawCow(pal) {
      const ctx = this.ctx;
      const night = pal.night;
      const x = this.cow.rx * this.width;
      const y = this.cow.ry * this.height;
      const headDrop = this.cow.headDown * 7;

      ctx.save();
      ctx.translate(x, y);

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 21, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Legs
      ctx.strokeStyle = night > 0.5 ? '#262830' : '#3a3430';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-12, -5); ctx.lineTo(-12, 4);
      ctx.moveTo(-5, -5);  ctx.lineTo(-5, 4);
      ctx.moveTo(8, -5);   ctx.lineTo(8, 4);
      ctx.moveTo(13, -5);  ctx.lineTo(13, 4);
      ctx.stroke();

      // Cow body
      ctx.fillStyle = night > 0.5 ? '#b6beca' : '#fffdf8';
      ctx.beginPath();
      ctx.roundRect(-17, -23, 34, 19, 8);
      ctx.fill();

      // Black dairy spots
      ctx.fillStyle = night > 0.5 ? '#262a34' : '#33302e';
      ctx.beginPath();
      ctx.ellipse(-6, -15, 6.5, 5, 0.3, 0, Math.PI * 2);
      ctx.ellipse(7, -11, 5, 4, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Head & pink muzzle
      ctx.fillStyle = night > 0.5 ? '#b6beca' : '#fffdf8';
      ctx.beginPath();
      ctx.roundRect(14, -24 + headDrop, 11, 11, 4);
      ctx.fill();
      ctx.fillStyle = night > 0.5 ? '#9c787a' : '#f2b8b5';
      ctx.beginPath();
      ctx.ellipse(23, -16 + headDrop, 4, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawAnimals(pal) {
      const ctx = this.ctx;
      const night = pal.night;
      const woolLit = night > 0.5 ? '#bcc4d2' : '#fffef9';
      const woolShade = night > 0.5 ? '#8894a8' : '#e6dfd0';
      const faceColor = night > 0.5 ? '#242730' : '#38322e';

      this.drawCow(pal);

      // Detailed shaded fluffy sheep
      for (let i = 0; i < this.sheep.length; i++) {
        const s = this.sheep[i];
        const x = s.rx * this.width;
        const y = s.ry * this.height + s.hop;
        const bob = s.state === 'walk' ? Math.abs(Math.sin(s.phase)) * 2.5 : 0;

        ctx.save();
        ctx.translate(x, y - bob);
        ctx.scale(s.dir, 1);

        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.beginPath();
        ctx.ellipse(0, 4 + bob - s.hop, 16, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Walking legs
        const stride = s.state === 'walk' ? Math.sin(s.phase) * 3 : 0;
        ctx.strokeStyle = faceColor;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-7, -3); ctx.lineTo(-7 + stride, 4);
        ctx.moveTo(6, -3);  ctx.lineTo(6 - stride, 4);
        ctx.stroke();

        // Wool lower shade + upper sunlit puffs
        ctx.fillStyle = woolShade;
        ctx.beginPath();
        ctx.arc(-6, -9, 9, 0, Math.PI * 2);
        ctx.arc(3, -10, 10, 0, Math.PI * 2);
        ctx.arc(9, -8, 7.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = woolLit;
        ctx.beginPath();
        ctx.arc(-6, -12, 8.5, 0, Math.PI * 2);
        ctx.arc(3, -14, 9.5, 0, Math.PI * 2);
        ctx.arc(9, -10, 7, 0, Math.PI * 2);
        ctx.arc(-11, -9, 6.2, 0, Math.PI * 2);
        ctx.fill();

        // Head + floppy ear + eye
        const headY = s.state === 'graze' ? -5 : -12;
        ctx.fillStyle = faceColor;
        ctx.beginPath();
        ctx.ellipse(15, headY, 5.8, 4.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
        // Floppy ear
        ctx.beginPath();
        ctx.ellipse(11, headY - 1, 2.2, 4, 0.5, 0, Math.PI * 2);
        ctx.fill();
        // Bright little eye
        if (s.state !== 'nap') {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(17, headY - 1, 1.0, 0, Math.PI * 2);
          ctx.fill();
        }

        if (s.state === 'nap') {
          ctx.scale(s.dir, 1);
          ctx.fillStyle = 'rgba(225, 238, 255, 0.78)';
          ctx.font = '600 10px sans-serif';
          ctx.fillText('zZz', -4, -27 + Math.sin(this.time * 2 + i) * 3);
        }
        ctx.restore();
      }

      // Chickens
      for (let i = 0; i < this.chickens.length; i++) {
        const c = this.chickens[i];
        const x = c.rx * this.width;
        const y = c.ry * this.height - c.hop;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(c.dir, 1);

        ctx.fillStyle = night > 0.5 ? '#adb4c2' : c.color;
        ctx.beginPath();
        ctx.ellipse(0, -5, 6.5, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();
        const hd = c.pecking ? 3.2 : 0;
        ctx.beginPath();
        ctx.arc(6, -8 + hd, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e6493c';
        ctx.beginPath();
        ctx.arc(6, -11.5 + hd, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff9c33';
        ctx.beginPath();
        ctx.moveTo(9, -8 + hd); ctx.lineTo(12, -7 + hd); ctx.lineTo(9, -6 + hd);
        ctx.fill();

        ctx.restore();
      }
    }

    drawGardenPlotAndCrops(pal) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const night = pal.night;
      const wind = this.windBase + this.windGust;

      // Soft plowed rich soil rows beneath the garden patch
      ctx.save();
      ctx.fillStyle = night > 0.5 ? 'rgba(34, 26, 22, 0.55)' : 'rgba(112, 76, 46, 0.48)';
      for (let r = 0; r < 4; r++) {
        const ry = h * (0.765 + r * 0.042);
        ctx.beginPath();
        ctx.roundRect(w * 0.052, ry - 4, w * 0.34, 10, 5);
        ctx.fill();
      }
      ctx.restore();

      // Crops
      for (let i = 0; i < this.crops.length; i++) {
        const cp = this.crops[i];
        const x = cp.rx * w;
        const y = cp.ry * h;
        const sway = Math.sin(this.time * 2.2 + cp.phase + cp.rx * 14) * (2.8 + wind * 5.8);
        const ch = 12 + cp.growth * 21;

        ctx.save();
        ctx.translate(x, y);

        if (cp.type === 'wheat') {
          ctx.strokeStyle = night > 0.5 ? '#7c6e42' : '#dfb44b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(sway * 0.5, -ch * 0.5, sway, -ch);
          ctx.stroke();
          if (cp.growth > 0.5) {
            ctx.fillStyle = night > 0.5 ? '#a08a4c' : '#fae078';
            ctx.beginPath();
            ctx.ellipse(sway, -ch, 3.2, 7, sway * 0.04, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (cp.type === 'sunflower') {
          ctx.strokeStyle = night > 0.5 ? '#2f5834' : '#4a9e44';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(sway * 0.4, -ch * 0.5, sway, -ch);
          ctx.stroke();
          if (cp.growth > 0.45) {
            const r = 4.2 + cp.growth * 4.5;
            ctx.fillStyle = night > 0.5 ? '#a88c34' : '#ffd23f';
            ctx.beginPath();
            ctx.arc(sway, -ch, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#5c3b1e';
            ctx.beginPath();
            ctx.arc(sway, -ch, r * 0.48, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (cp.type === 'tulip') {
          ctx.strokeStyle = night > 0.5 ? '#2f5834' : '#4da247';
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(sway * 0.8, -ch * 0.78);
          ctx.stroke();
          if (cp.growth > 0.4) {
            ctx.fillStyle = night > 0.5 ? '#9c4e66' : '#ff7aa2';
            ctx.beginPath();
            ctx.arc(sway * 0.8, -ch * 0.82, 4.6 * cp.growth, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (cp.type === 'pumpkin') {
          const r = 5 + cp.growth * 7;
          ctx.fillStyle = night > 0.5 ? '#944720' : '#ef7c28';
          ctx.beginPath();
          ctx.ellipse(0, -r * 0.55, r * 1.18, r * 0.82, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = night > 0.5 ? '#6e3214' : '#c95c16';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(0, -r * 0.55, r * 0.55, r * 0.8, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#487a38';
          ctx.fillRect(-1.5, -r * 1.48, 3, 5);
        }
        ctx.restore();
      }
    }

    drawGrassTufts(pal, minRy = 0, maxRy = 1) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const wind = this.windBase + this.windGust;
      const base = pal.meadowBot;

      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.grassTufts.length; i++) {
        const g = this.grassTufts[i];
        if (g.ry < minRy || g.ry >= maxRy) continue;
        const x = g.rx * w;
        const y = g.ry * h;
        const sway = Math.sin(this.time * 2.0 + g.phase + g.rx * 10) * (2.5 + wind * 5);

        const col = [
          clamp(base[0] + g.shade, 0, 255),
          clamp(base[1] + 22 + g.shade, 0, 255),
          clamp(base[2] + g.shade * 0.5, 0, 255)
        ];
        ctx.strokeStyle = rgba(col, 0.85);
        ctx.lineWidth = 1.5;

        for (let b = 0; b < g.blades; b++) {
          const spread = (b - (g.blades - 1) * 0.5) * 4;
          ctx.beginPath();
          ctx.moveTo(x + spread * 0.5, y);
          ctx.quadraticCurveTo(x + spread + sway * 0.4, y - g.h * 0.6, x + spread * 1.3 + sway, y - g.h);
          ctx.stroke();
        }

        if (g.hasFlower && pal.night < 0.7) {
          ctx.fillStyle = g.flowerColor;
          ctx.beginPath();
          ctx.arc(x + sway, y - g.h, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    render() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const pal = samplePalette(this.dayCycle);
      const night = pal.night;

      // 1. 3-stop rich atmospheric sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
      skyGrad.addColorStop(0, rgba(pal.skyTop));
      skyGrad.addColorStop(0.52, rgba(pal.skyMid));
      skyGrad.addColorStop(1, rgba(pal.skyBot));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Milky Way haze + twinkling stars + shooting stars at night
      if (night > 0.14) {
        ctx.save();
        ctx.translate(w * 0.5, h * 0.28);
        ctx.rotate(-0.34);
        const mw = ctx.createLinearGradient(0, -80, 0, 80);
        mw.addColorStop(0, 'rgba(130, 165, 240, 0)');
        mw.addColorStop(0.5, `rgba(145, 180, 255, ${(night * 0.14).toFixed(3)})`);
        mw.addColorStop(1, 'rgba(130, 165, 240, 0)');
        ctx.fillStyle = mw;
        ctx.fillRect(-w * 0.7, -80, w * 1.4, 160);
        ctx.restore();

        for (let i = 0; i < this.stars.length; i++) {
          const st = this.stars[i];
          const a = night * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * 1.8 + st.phase)));
          ctx.fillStyle = rgba(st.tint, a);
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Shooting stars
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < this.shootingStars.length; i++) {
          const ss = this.shootingStars[i];
          ctx.strokeStyle = `rgba(255, 250, 230, ${ss.alpha.toFixed(2)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(ss.x, ss.y);
          ctx.lineTo(ss.x - ss.vx * 0.08, ss.y - ss.vy * 0.08);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Sun + Volumetric God-Rays OR Crescent Moon
      const sunAngle = (this.dayCycle - 0.22) * Math.PI * 2;
      if (night < 0.62) {
        const sx = w * (0.14 + ((this.dayCycle - 0.18 + 1) % 1) * 0.92);
        const sy = h * (0.46 - Math.sin(clamp(sunAngle, 0, Math.PI)) * 0.33);
        const sunVis = 1 - night * 1.4;

        // Soft volumetric diagonal god-rays (smooth fade at top & bottom)
        if (this.weather !== 'rain' && sunVis > 0.1) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          for (let r = 0; r < 3; r++) {
            const rayX = sx + (r - 1) * 75;
            const rayGrad = ctx.createLinearGradient(sx, sy, rayX + 180, h * 0.86);
            rayGrad.addColorStop(0, 'rgba(255, 240, 195, 0)');
            rayGrad.addColorStop(0.18, `rgba(255, 240, 195, ${(0.08 * sunVis).toFixed(3)})`);
            rayGrad.addColorStop(1, 'rgba(255, 240, 195, 0)');
            ctx.fillStyle = rayGrad;
            ctx.beginPath();
            ctx.moveTo(sx - 24, sy);
            ctx.lineTo(sx + 34, sy);
            ctx.lineTo(rayX + 260, h * 0.86);
            ctx.lineTo(rayX + 90, h * 0.86);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        const sunGlow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 125);
        sunGlow.addColorStop(0, `rgba(255, 250, 224, ${Math.max(0, sunVis).toFixed(2)})`);
        sunGlow.addColorStop(0.28, `rgba(255, 212, 140, ${Math.max(0, sunVis * 0.45).toFixed(2)})`);
        sunGlow.addColorStop(1, 'rgba(255, 200, 120, 0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath();
        ctx.arc(sx, sy, 125, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const mx = w * 0.80;
        const my = h * 0.19;
        const mHalo = ctx.createRadialGradient(mx, my, 12, mx, my, 110);
        mHalo.addColorStop(0, `rgba(220, 235, 255, ${(night * 0.28).toFixed(2)})`);
        mHalo.addColorStop(1, 'rgba(220, 235, 255, 0)');
        ctx.fillStyle = mHalo;
        ctx.beginPath();
        ctx.arc(mx, my, 110, 0, Math.PI * 2);
        ctx.fill();

        // True geometric crescent moon (transparent hollow so clouds pass cleanly behind!)
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(-0.42);
        ctx.fillStyle = `rgba(255, 248, 224, ${(night * 0.96).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0.25 * Math.PI, 1.75 * Math.PI, false);
        ctx.quadraticCurveTo(-5, 0, 22 * Math.cos(0.25 * Math.PI), 22 * Math.sin(0.25 * Math.PI));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 4. Shaded cumulus clouds, hot air balloon & distant birds
      for (let i = 0; i < this.clouds.length; i++) this.drawCloud(this.clouds[i], pal);
      this.drawHotAirBalloon(pal);

      if (night < 0.5) {
        ctx.save();
        ctx.strokeStyle = `rgba(45, 58, 72, ${(0.55 * (1 - night)).toFixed(2)})`;
        ctx.lineWidth = 1.4;
        for (let i = 0; i < this.birds.length; i++) {
          const b = this.birds[i];
          const flap = Math.sin(b.wingPhase) * 3.5;
          ctx.beginPath();
          ctx.moveTo(b.x - 6, b.y + flap);
          ctx.quadraticCurveTo(b.x - 2, b.y - 3, b.x, b.y);
          ctx.quadraticCurveTo(b.x + 2, b.y - 3, b.x + 6, b.y + flap);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. Far misty mountain range + aerial perspective fog band
      ctx.fillStyle = rgba(pal.mtnFar);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 28) {
        const y = h * 0.54 + Math.sin(x * 0.0032 + 0.6) * 48 + Math.cos(x * 0.0075) * 20;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Atmospheric valley mist between far & near mountains
      const mist1 = ctx.createLinearGradient(0, h * 0.48, 0, h * 0.66);
      mist1.addColorStop(0, rgba(pal.fog, 0));
      mist1.addColorStop(0.55, rgba(pal.fog, 0.34));
      mist1.addColorStop(1, rgba(pal.fog, 0));
      ctx.fillStyle = mist1;
      ctx.fillRect(0, h * 0.48, w, h * 0.18);

      // Nearer mountain silhouette
      ctx.fillStyle = rgba(pal.mtnNear);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) {
        const y = h * 0.61 + Math.sin(x * 0.0046 + 2.4) * 32 + Math.cos(x * 0.011) * 10;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Mid rolling pasture hill
      ctx.fillStyle = rgba(pal.hillMid);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) {
        const y = h * 0.665 + Math.sin(x * 0.0052 + 3.6) * 22;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Distant pine tree line along the hill ridge
      ctx.fillStyle = rgba(lerpRGB(pal.hillMid, [12, 28, 22], 0.32));
      for (let i = 0; i < this.distantTrees.length; i++) {
        const dt = this.distantTrees[i];
        const tx = dt.rx * w;
        const ty = h * 0.665 + Math.sin(tx * 0.0052 + 3.6) * 22 + 3;
        const ts = 14 * dt.scale;
        ctx.beginPath();
        ctx.moveTo(tx, ty - ts * 1.9);
        ctx.lineTo(tx - ts * 0.55, ty);
        ctx.lineTo(tx + ts * 0.55, ty);
        ctx.closePath();
        ctx.fill();
      }

      // 6. Hero Landmarks: Windmill, Lush Oak Trees, Chimney Smoke & Cottage
      this.drawOakTree(w * 0.08, h * 0.69, 0.92, pal);
      this.drawWindmill(w * 0.18, h * 0.685, pal);
      this.drawOakTree(w * 0.89, h * 0.695, 1.05, pal);

      // Velvety soft-feathered chimney smoke puffs
      for (let i = 0; i < this.smoke.length; i++) {
        const sm = this.smoke[i];
        const a = Math.max(0, sm.alpha * (night > 0.5 ? 0.55 : 0.85));
        const grad = ctx.createRadialGradient(sm.x, sm.y, 0.5, sm.x, sm.y, sm.r * 1.45);
        grad.addColorStop(0, `rgba(232, 238, 248, ${a.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(232, 238, 248, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sm.x, sm.y, sm.r * 1.45, 0, Math.PI * 2);
        ctx.fill();
      }

      this.drawCottage(w * 0.74, h * 0.685, pal);

      // 7. Foreground lush rolling meadow
      const meadowGrad = ctx.createLinearGradient(0, h * 0.68, 0, h);
      meadowGrad.addColorStop(0, rgba(pal.meadowTop));
      meadowGrad.addColorStop(1, rgba(pal.meadowBot));
      ctx.fillStyle = meadowGrad;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72);
      ctx.quadraticCurveTo(w * 0.48, h * 0.665, w, h * 0.725);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Winding warm dirt path from cottage door toward foreground
      ctx.save();
      ctx.strokeStyle = night > 0.5 ? 'rgba(72, 62, 54, 0.55)' : 'rgba(202, 174, 132, 0.72)';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.74, h * 0.69);
      ctx.bezierCurveTo(w * 0.72, h * 0.78, w * 0.62, h * 0.84, w * 0.56, h * 1.02);
      ctx.stroke();
      ctx.restore();

      // 8. Rustic fences + glowing lanterns, duck pond, mid grass, garden plot, animals & foreground grass
      this.drawFencesAndLanterns(pal);
      this.drawPondAndDucks(pal);
      this.drawGrassTufts(pal, 0, 0.89);
      this.drawGardenPlotAndCrops(pal);
      this.drawAnimals(pal);
      this.drawGrassTufts(pal, 0.89, 1.0);

      // 9. Butterflies (day) / Glowing Fireflies (dusk & night)
      if (night < 0.45) {
        for (let i = 0; i < this.butterflies.length; i++) {
          const b = this.butterflies[i];
          const wing = Math.abs(Math.sin(b.phase)) * 4.5 + 1.2;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.ellipse(b.x - 2, b.y, wing, 2.8, -0.3, 0, Math.PI * 2);
          ctx.ellipse(b.x + 2, b.y, wing, 2.8, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < this.fireflies.length; i++) {
          const f = this.fireflies[i];
          const pulse = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(f.phase));
          const a = pulse * night;
          const grad = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, 12);
          grad.addColorStop(0, `rgba(255, 250, 175, ${a.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(205, 255, 110, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 10. Weather overlays
      if (this.weather === 'rain') {
        ctx.save();
        ctx.strokeStyle = 'rgba(215, 236, 255, 0.34)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < this.raindrops.length; i++) {
          const r = this.raindrops[i];
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x + 3.5, r.y + r.len);
        }
        ctx.stroke();
        ctx.restore();
      } else if (this.weather === 'petals') {
        ctx.save();
        ctx.fillStyle = night > 0.5 ? 'rgba(225, 200, 232, 0.65)' : 'rgba(255, 210, 228, 0.88)';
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

      // 11. Subtle cinematic golden warmth / soft vignette
      const vig = ctx.createRadialGradient(
        w * 0.5, h * 0.48, Math.min(w, h) * 0.36,
        w * 0.5, h * 0.5, Math.max(w, h) * 0.78
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, `rgba(10, 14, 24, ${(0.22 + night * 0.22).toFixed(2)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // 12. Floating interaction pops
      ctx.save();
      ctx.font = '700 15px sans-serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < this.popEffects.length; i++) {
        const pe = this.popEffects[i];
        ctx.globalAlpha = Math.max(0, pe.alpha);
        ctx.fillStyle = pe.color;
        ctx.fillText(pe.text, pe.x, pe.y);
      }
      ctx.restore();
    }
  }

  global.FarmEngine = FarmEngine;
})(window);

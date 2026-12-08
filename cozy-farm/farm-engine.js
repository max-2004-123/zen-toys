// Meadow — Authentic 480x270 Pixel-Art Pastoral Valley Live Wallpaper
// Inspired by classic 16-bit/32-bit Japanese pixel landscapes (Mark Ferrari / Ghibli / Stardew)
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
  function rgb(c, a = 1) {
    return a >= 0.999 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
  }

  // Deterministic PRNG so pixel trees, clouds & wheat stay rock-solid without flicker
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Rich pixel-art color palettes across day cycle (0..1)
  const PALETTES = [
    {
      t: 0.00, night: 1.0,
      skyTop: [12, 20, 46], skyMid: [22, 36, 74], skyBot: [38, 56, 98],
      cHi: [112, 132, 168], cMid: [76, 96, 134], cSh: [46, 62, 98],
      hillFar: [22, 42, 54], hillMid: [28, 52, 46], plainGold: [64, 66, 48],
      grassBg: [30, 56, 38], cropDark: [20, 46, 36], cropLit: [32, 68, 50],
      road: [72, 68, 58], roadEdge: [52, 50, 42],
      wheatDark: [78, 62, 36], wheatMid: [110, 88, 48], wheatLit: [142, 114, 64],
      bushDark: [18, 38, 46], bushMid: [28, 56, 66], bushLit: [44, 78, 86],
      wallLit: [148, 158, 174], wallSh: [96, 108, 128], roof: [54, 72, 98]
    },
    {
      t: 0.23, night: 0.2,
      skyTop: [62, 96, 164], skyMid: [158, 148, 186], skyBot: [248, 198, 158],
      cHi: [255, 244, 232], cMid: [232, 208, 206], cSh: [158, 146, 176],
      hillFar: [68, 104, 112], hillMid: [98, 124, 74], plainGold: [212, 182, 106],
      grassBg: [96, 134, 68], cropDark: [44, 92, 64], cropLit: [68, 126, 82],
      road: [204, 178, 138], roadEdge: [156, 130, 96],
      wheatDark: [156, 114, 52], wheatMid: [204, 158, 76], wheatLit: [242, 202, 114],
      bushDark: [36, 72, 74], bushMid: [58, 102, 96], bushLit: [92, 138, 118],
      wallLit: [248, 240, 228], wallSh: [184, 182, 186], roof: [118, 138, 162]
    },
    {
      t: 0.42, night: 0.0,
      skyTop: [52, 124, 196], skyMid: [96, 164, 218], skyBot: [164, 212, 238],
      cHi: [255, 255, 252], cMid: [228, 238, 246], cSh: [154, 182, 210],
      hillFar: [56, 106, 98], hillMid: [112, 142, 74], plainGold: [216, 188, 102],
      grassBg: [108, 142, 66], cropDark: [42, 96, 66], cropLit: [64, 128, 84],
      road: [206, 182, 136], roadEdge: [156, 132, 94],
      wheatDark: [152, 112, 46], wheatMid: [202, 158, 72], wheatLit: [238, 200, 106],
      bushDark: [36, 76, 82], bushMid: [58, 106, 108], bushLit: [92, 142, 134],
      wallLit: [248, 248, 246], wallSh: [176, 190, 206], roof: [116, 142, 168]
    },
    {
      t: 0.62, night: 0.0,
      skyTop: [48, 120, 192], skyMid: [94, 162, 216], skyBot: [172, 214, 236],
      cHi: [255, 254, 248], cMid: [228, 236, 242], cSh: [150, 178, 206],
      hillFar: [58, 106, 96], hillMid: [116, 144, 72], plainGold: [220, 190, 98],
      grassBg: [112, 142, 64], cropDark: [44, 96, 64], cropLit: [68, 128, 82],
      road: [208, 182, 132], roadEdge: [158, 132, 90],
      wheatDark: [156, 114, 46], wheatMid: [208, 162, 72], wheatLit: [242, 204, 108],
      bushDark: [36, 76, 80], bushMid: [60, 106, 106], bushLit: [94, 142, 132],
      wallLit: [248, 246, 242], wallSh: [178, 188, 202], roof: [118, 142, 166]
    },
    {
      t: 0.78, night: 0.32,
      skyTop: [54, 52, 104], skyMid: [164, 96, 114], skyBot: [248, 164, 98],
      cHi: [255, 216, 162], cMid: [224, 152, 132], cSh: [118, 84, 114],
      hillFar: [64, 62, 86], hillMid: [98, 92, 58], plainGold: [208, 144, 72],
      grassBg: [92, 98, 52], cropDark: [38, 68, 48], cropLit: [62, 96, 60],
      road: [188, 142, 102], roadEdge: [138, 98, 70],
      wheatDark: [138, 84, 38], wheatMid: [192, 124, 54], wheatLit: [238, 174, 84],
      bushDark: [34, 54, 64], bushMid: [54, 78, 82], bushLit: [88, 108, 98],
      wallLit: [244, 216, 188], wallSh: [156, 134, 138], roof: [98, 102, 128]
    },
    {
      t: 0.92, night: 0.94,
      skyTop: [14, 22, 52], skyMid: [28, 40, 82], skyBot: [48, 60, 104],
      cHi: [116, 132, 168], cMid: [80, 96, 134], cSh: [48, 62, 98],
      hillFar: [24, 42, 58], hillMid: [30, 54, 48], plainGold: [68, 68, 50],
      grassBg: [32, 58, 40], cropDark: [22, 48, 38], cropLit: [34, 70, 52],
      road: [76, 70, 60], roadEdge: [54, 52, 44],
      wheatDark: [82, 64, 38], wheatMid: [114, 90, 50], wheatLit: [146, 116, 66],
      bushDark: [20, 40, 48], bushMid: [30, 58, 68], bushLit: [46, 80, 88],
      wallLit: [152, 162, 178], wallSh: [98, 110, 130], roof: [56, 74, 100]
    },
    {
      t: 1.00, night: 1.0,
      skyTop: [12, 20, 46], skyMid: [22, 36, 74], skyBot: [38, 56, 98],
      cHi: [112, 132, 168], cMid: [76, 96, 134], cSh: [46, 62, 98],
      hillFar: [22, 42, 54], hillMid: [28, 52, 46], plainGold: [64, 66, 48],
      grassBg: [30, 56, 38], cropDark: [20, 46, 36], cropLit: [32, 68, 50],
      road: [72, 68, 58], roadEdge: [52, 50, 42],
      wheatDark: [78, 62, 36], wheatMid: [110, 88, 48], wheatLit: [142, 114, 64],
      bushDark: [18, 38, 46], bushMid: [28, 56, 66], bushLit: [44, 78, 86],
      wallLit: [148, 158, 174], wallSh: [96, 108, 128], roof: [54, 72, 98]
    }
  ];

  function samplePalette(tNorm) {
    const t = ((tNorm % 1) + 1) % 1;
    for (let i = 0; i < PALETTES.length - 1; i++) {
      const a = PALETTES[i];
      const b = PALETTES[i + 1];
      if (t >= a.t && t <= b.t) {
        const f = (t - a.t) / Math.max(0.0001, b.t - a.t);
        const out = { night: lerp(a.night, b.night, f) };
        for (const k in a) {
          if (k === 't' || k === 'night') continue;
          out[k] = lerpRGB(a[k], b[k], f);
        }
        return out;
      }
    }
    return PALETTES[0];
  }

  class FarmEngine {
    constructor(canvas, audio) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.audio = audio;

      // Crisp 16:9 pixel-art internal buffer (480x270)
      this.pw = 480;
      this.ph = 270;
      this.pxCanvas = document.createElement('canvas');
      this.pxCanvas.width = this.pw;
      this.pxCanvas.height = this.ph;
      this.pCtx = this.pxCanvas.getContext('2d');
      this.pCtx.imageSmoothingEnabled = false;

      this.width = window.innerWidth;
      this.height = window.innerHeight;

      this.timeMode = 'auto';
      this.weather = 'clear';
      this.dayCycle = 0.45; // Crisp sunny midday matching reference!
      this.time = 0;

      this.windBase = 0.55;
      this.windGust = 0;
      this.rotorAngle = 0;

      this.stars = [];
      this.shootingStars = [];
      this.clouds = [];
      this.wisps = [];
      this.birds = [];
      this.smoke = [];
      this.wheatStalks = [];
      this.extraFlowers = [];
      this.sheep = [];
      this.chickens = [];
      this.fireflies = [];
      this.butterflies = [];
      this.raindrops = [];
      this.petals = [];
      this.pops = [];

      this.resize();
      this.initPixelWorld();
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      this.ctx.imageSmoothingEnabled = false;
    }

    initPixelWorld() {
      const rand = mulberry32(20261208);

      // Stars
      this.stars = [];
      for (let i = 0; i < 120; i++) {
        this.stars.push({
          x: Math.floor(rand() * this.pw),
          y: Math.floor(rand() * 112),
          phase: rand() * Math.PI * 2,
          bright: rand() > 0.72
        });
      }

      // Towering sculpted cumulus cloud formations (matching reference silhouette!)
      this.clouds = [
        this.buildCloudCluster(20, 74, 95, 36, rand),
        this.buildCloudCluster(195, 68, 155, 58, rand), // grand central towering cumulus!
        this.buildCloudCluster(405, 72, 130, 48, rand), // right towering cumulus
        this.buildCloudCluster(310, 82, 85, 26, rand)
      ];

      // Thin horizontal wispy cirrus clouds in upper sky
      this.wisps = [];
      for (let i = 0; i < 12; i++) {
        this.wisps.push({
          x: Math.floor(rand() * this.pw),
          y: Math.floor(20 + rand() * 38),
          w: Math.floor(18 + rand() * 38),
          speed: 1.5 + rand() * 1.8
        });
      }

      // Tiny pixel birds
      this.birds = [];
      for (let i = 0; i < 6; i++) {
        this.birds.push({
          x: 110 + i * 16 + rand() * 10,
          y: 38 + (i % 3) * 8,
          speed: 9 + rand() * 3,
          phase: i * 1.2
        });
      }

      // Dense layered foreground golden wheat field (bottom 66px of 270px buffer!)
      this.wheatStalks = [];
      for (let row = 0; row < 12; row++) {
        const y = 204 + row * 6;
        const count = 110 + row * 8;
        for (let i = 0; i < count; i++) {
          const x = (i / count) * (this.pw + 12) - 6 + (rand() - 0.5) * 4;
          // Slight opening for the winding country road on the right
          const roadCenterX = 328 + (y - 200) * 0.75;
          if (y < 236 && Math.abs(x - roadCenterX) < 12) continue;
          this.wheatStalks.push({
            x, y,
            h: 7 + Math.floor(row * 0.75 + rand() * 5),
            tone: rand(), // 0..1 selects dark/mid/lit golden tone
            phase: rand() * Math.PI * 2
          });
        }
      }

      // Cute tiny pixel sheep grazing cleanly on green pasture grass (away from crops/road)
      this.sheep = [
        { x: 132, y: 170, dir: 1, timer: 2.5, walk: true, hop: 0, hopV: 0, minX: 116, maxX: 164 },
        { x: 152, y: 174, dir: -1, timer: 3.6, walk: false, hop: 0, hopV: 0, minX: 116, maxX: 164 },
        { x: 356, y: 196, dir: 1, timer: 2.2, walk: true, hop: 0, hopV: 0, minX: 344, maxX: 374 }
      ];

      // Tiny pixel chickens near the right farmhouse
      this.chickens = [
        { x: 365, y: 205, dir: -1, timer: 1.8, peck: false },
        { x: 376, y: 208, dir: 1, timer: 2.4, peck: true }
      ];

      // Fireflies & Butterflies
      this.fireflies = [];
      for (let i = 0; i < 30; i++) {
        this.fireflies.push({
          x: rand() * this.pw,
          y: 148 + rand() * 112,
          phase: rand() * Math.PI * 2,
          speed: 0.7 + rand() * 0.8
        });
      }

      this.butterflies = [];
      for (let i = 0; i < 6; i++) {
        this.butterflies.push({
          x: rand() * this.pw,
          y: 185 + rand() * 70,
          vx: (rand() - 0.5) * 14,
          phase: rand() * Math.PI * 2,
          color: ['#fff3a8', '#ffb8d6', '#a6ecff'][i % 3]
        });
      }

      this.raindrops = [];
      for (let i = 0; i < 90; i++) {
        this.raindrops.push({ x: rand() * this.pw, y: rand() * this.ph, speed: 150 + rand() * 90 });
      }

      this.petals = [];
      for (let i = 0; i < 28; i++) {
        this.petals.push({ x: rand() * this.pw, y: rand() * this.ph, phase: rand() * Math.PI * 2 });
      }
    }

    buildCloudCluster(cx, baseY, width, height, rand) {
      const puffs = [];
      const count = 18;
      for (let i = 0; i < count; i++) {
        const frac = (i / (count - 1)) - 0.5; // -0.5 .. 0.5
        const dome = Math.cos(frac * Math.PI);
        const r = Math.floor(8 + dome * (height * 0.42) + rand() * 6);
        const ox = Math.floor(frac * width + (rand() - 0.5) * 10);
        const oy = Math.floor(-dome * (height * 0.58) + (rand() - 0.5) * 8);
        puffs.push({ ox, oy, r });
      }
      return { x: cx, y: baseY, speed: 1.8 + rand() * 1.4, puffs };
    }

    setTimeMode(mode) {
      this.timeMode = mode;
      const fixed = { dawn: 0.23, day: 0.45, dusk: 0.78, night: 0.98 };
      if (fixed[mode] !== undefined) this.dayCycle = fixed[mode];
    }

    setWeather(w) {
      this.weather = w;
    }

    addWindGust(amount) {
      this.windGust = clamp(this.windGust + amount, -2.5, 2.5);
    }

    // Convert viewport click to 480x270 pixel coordinates
    screenToPixel(sx, sy) {
      const scale = Math.max(this.width / this.pw, this.height / this.ph);
      const drawW = this.pw * scale;
      const drawH = this.ph * scale;
      const offX = (this.width - drawW) * 0.5;
      const offY = (this.height - drawH) * 0.5;
      return {
        x: (sx - offX) / scale,
        y: (sy - offY) / scale
      };
    }

    handleClick(sx, sy) {
      const pt = this.screenToPixel(sx, sy);

      // Pet sheep
      for (let i = 0; i < this.sheep.length; i++) {
        const s = this.sheep[i];
        if (Math.hypot(pt.x - s.x, pt.y - s.y) < 14) {
          s.hopV = -65;
          this.pops.push({ x: s.x, y: s.y - 8, alpha: 1, text: '♥', color: '#ff8cb8' });
          if (this.audio) this.audio.playHappyPop(1.1);
          return;
        }
      }

      // Plant a pixel wildflower in the golden meadow
      if (pt.y > 196 && pt.y < this.ph - 4) {
        if (this.extraFlowers.length > 40) this.extraFlowers.shift();
        this.extraFlowers.push({
          x: Math.floor(pt.x),
          y: Math.floor(pt.y),
          color: ['#fff2a6', '#ff9ec4', '#a8e8ff', '#ff7b54'][Math.floor(Math.random() * 4)],
          phase: Math.random() * Math.PI * 2
        });
        this.pops.push({ x: pt.x, y: pt.y - 6, alpha: 1, text: '✦', color: '#ffe680' });
        if (this.audio) this.audio.playHappyPop(1.25);
      }
    }

    update(dt) {
      const dtSec = Math.min(dt / 1000, 0.05);
      this.time += dtSec;

      if (this.timeMode === 'auto') {
        this.dayCycle = (this.dayCycle + dtSec / 110) % 1;
      }

      const pal = samplePalette(this.dayCycle);
      const isNight = pal.night > 0.55;
      if (this.audio) this.audio.setAtmosphere(isNight, this.weather === 'rain');

      this.windGust *= Math.pow(0.95, dtSec * 60);
      const totalWind = this.windBase + this.windGust;
      this.rotorAngle += (1.8 + Math.abs(totalWind) * 2.2) * dtSec;

      // Drift cumulus clouds & cirrus wisps
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.x += (c.speed + totalWind * 2.4) * dtSec;
        if (c.x > this.pw + 110) c.x = -110;
        if (c.x < -120) c.x = this.pw + 100;
      }
      for (let i = 0; i < this.wisps.length; i++) {
        const w = this.wisps[i];
        w.x += (w.speed + totalWind * 1.5) * dtSec;
        if (w.x > this.pw + 30) w.x = -w.w - 10;
        if (w.x < -w.w - 20) w.x = this.pw + 20;
      }

      // Birds
      for (let i = 0; i < this.birds.length; i++) {
        const b = this.birds[i];
        b.phase += dtSec * 8;
        b.x += b.speed * dtSec;
        if (b.x > this.pw + 15) { b.x = -15; b.y = 26 + Math.random() * 44; }
      }

      // Shooting stars at night
      if (isNight && Math.random() < 0.008 * (dtSec * 60)) {
        this.shootingStars.push({
          x: 100 + Math.random() * 340,
          y: 8 + Math.random() * 45,
          vx: -140 - Math.random() * 80,
          vy: 45 + Math.random() * 30,
          alpha: 1
        });
      }
      for (let i = this.shootingStars.length - 1; i >= 0; i--) {
        const ss = this.shootingStars[i];
        ss.x += ss.vx * dtSec;
        ss.y += ss.vy * dtSec;
        ss.alpha -= 1.5 * dtSec;
        if (ss.alpha <= 0) this.shootingStars.splice(i, 1);
      }

      // Chimney smoke from right & left farmhouses
      if (Math.random() < (isNight ? 0.14 : 0.07) * (dtSec * 60)) {
        this.smoke.push({ x: 408, y: 171, r: 2, alpha: 0.65 });
      }
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const sm = this.smoke[i];
        sm.y -= 7.5 * dtSec;
        sm.x += (4 + totalWind * 5) * dtSec;
        sm.r += 2.2 * dtSec;
        sm.alpha -= 0.22 * dtSec;
        if (sm.alpha <= 0) this.smoke.splice(i, 1);
      }

      // Sheep
      for (let i = 0; i < this.sheep.length; i++) {
        const s = this.sheep[i];
        if (s.hop < 0 || s.hopV < 0) {
          s.hop += s.hopV * dtSec;
          s.hopV += 220 * dtSec;
          if (s.hop > 0) { s.hop = 0; s.hopV = 0; }
        }
        s.timer -= dtSec;
        if (s.timer <= 0) {
          s.walk = !isNight && Math.random() < 0.55;
          s.timer = 2 + Math.random() * 3.5;
          if (Math.random() < 0.5) s.dir *= -1;
        }
        if (s.walk && !isNight) {
          s.x += s.dir * 4.5 * dtSec;
          if (s.x < s.minX) { s.x = s.minX; s.dir = 1; }
          if (s.x > s.maxX) { s.x = s.maxX; s.dir = -1; }
        }
      }

      // Chickens
      for (let i = 0; i < this.chickens.length; i++) {
        const c = this.chickens[i];
        c.timer -= dtSec;
        if (c.timer <= 0) {
          c.peck = !c.peck;
          c.timer = 1 + Math.random() * 2;
          if (Math.random() < 0.5) c.dir *= -1;
        }
        if (!c.peck && !isNight) {
          c.x += c.dir * 6 * dtSec;
          if (c.x < 350) { c.x = 350; c.dir = 1; }
          if (c.x > 392) { c.x = 392; c.dir = -1; }
        }
      }

      // Fireflies, butterflies, rain, petals, pops
      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        f.phase += dtSec * f.speed * 2.5;
        f.x += Math.cos(f.phase * 0.6) * 6 * dtSec;
        f.y += Math.sin(f.phase * 0.9) * 4 * dtSec;
      }
      for (let i = 0; i < this.butterflies.length; i++) {
        const b = this.butterflies[i];
        b.phase += dtSec * 12;
        b.x += (b.vx + totalWind * 8) * dtSec;
        b.y += Math.sin(b.phase * 0.4) * 7 * dtSec;
        if (b.x > this.pw + 6) b.x = -6;
        if (b.x < -6) b.x = this.pw + 6;
      }
      if (this.weather === 'rain') {
        for (let i = 0; i < this.raindrops.length; i++) {
          const r = this.raindrops[i];
          r.y += r.speed * dtSec;
          r.x += (16 + totalWind * 25) * dtSec;
          if (r.y > this.ph) { r.y = -6; r.x = Math.random() * this.pw; }
        }
      } else if (this.weather === 'petals') {
        for (let i = 0; i < this.petals.length; i++) {
          const p = this.petals[i];
          p.phase += dtSec * 2.5;
          p.x += (12 + totalWind * 16 + Math.sin(p.phase) * 6) * dtSec;
          p.y += 10 * dtSec;
          if (p.x > this.pw + 4) p.x = -4;
          if (p.y > this.ph + 4) { p.y = -4; p.x = Math.random() * this.pw; }
        }
      }
      for (let i = this.pops.length - 1; i >= 0; i--) {
        this.pops[i].y -= 14 * dtSec;
        this.pops[i].alpha -= 0.9 * dtSec;
        if (this.pops[i].alpha <= 0) this.pops.splice(i, 1);
      }
    }

    // Helper: crisp pixel-snapped rectangle
    px(x, y, w, h, color) {
      this.pCtx.fillStyle = color;
      this.pCtx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
    }

    // Helper: crisp pixel-art tree built from multi-tone stippled leaf clusters
    drawPixelTree(cx, baseY, scale, seed, pal, warmTint = false) {
      const rand = mulberry32(seed);
      const night = pal.night;
      const sway = Math.round(Math.sin(this.time * 1.4 + seed) * (0.6 + Math.abs(this.windGust) * 1.2));

      const trunkW = Math.max(2, Math.round(4 * scale));
      const trunkH = Math.round(22 * scale);

      // Trunk & gnarled branches
      this.px(cx - trunkW * 0.5, baseY - trunkH, trunkW, trunkH, night > 0.5 ? '#262228' : '#584232');
      this.px(cx - trunkW * 0.5 - 3 * scale, baseY - trunkH + 3, 4 * scale, 2, night > 0.5 ? '#262228' : '#584232');
      this.px(cx + 1, baseY - trunkH + 4, 4 * scale, 2, night > 0.5 ? '#262228' : '#584232');

      // Leaf cluster colors (3-tone pixel shading)
      const cDark = night > 0.5 ? '#1a322e' : warmTint ? '#565c28' : '#2a4d2c';
      const cMid  = night > 0.5 ? '#26483e' : warmTint ? '#8c7e32' : '#4a7a3a';
      const cLit  = night > 0.5 ? '#366252' : warmTint ? '#c8a642' : '#7ba84e';

      const crownY = baseY - trunkH - 8 * scale;
      const crownR = 16 * scale;
      const clusters = Math.floor(24 * scale);

      // Dark underside clusters
      for (let i = 0; i < clusters; i++) {
        const a = rand() * Math.PI * 2;
        const d = Math.sqrt(rand()) * crownR;
        const lx = cx + sway + Math.cos(a) * d;
        const ly = crownY + Math.sin(a) * d * 0.78 + 2;
        const s = Math.max(2, Math.round((3 + rand() * 4) * scale));
        this.px(lx - s * 0.5, ly - s * 0.5, s, s, cDark);
      }
      // Mid foliage clusters
      for (let i = 0; i < clusters; i++) {
        const a = rand() * Math.PI * 2;
        const d = Math.sqrt(rand()) * crownR * 0.92;
        const lx = cx + sway + Math.cos(a) * d;
        const ly = crownY + Math.sin(a) * d * 0.72;
        const s = Math.max(2, Math.round((2.5 + rand() * 3.5) * scale));
        this.px(lx - s * 0.5, ly - s * 0.5, s, s, cMid);
      }
      // Sunlit top-left highlights
      for (let i = 0; i < Math.floor(clusters * 0.65); i++) {
        const a = Math.PI + rand() * Math.PI * 0.9;
        const d = Math.sqrt(rand()) * crownR * 0.85;
        const lx = cx + sway + Math.cos(a) * d - 1;
        const ly = crownY + Math.sin(a) * d * 0.65 - 2;
        const s = Math.max(1, Math.round((2 + rand() * 2.5) * scale));
        this.px(lx - s * 0.5, ly - s * 0.5, s, s, cLit);
      }
    }

    // Crisp pixel-art white clapboard farmhouse with slate-blue roof & glowing night windows
    drawPixelFarmhouse(x, y, scale, pal, flip = false) {
      const ctx = this.pCtx;
      const w = Math.round(36 * scale);
      const h = Math.round(18 * scale);
      const roofH = Math.round(13 * scale);
      const lit = pal.night > 0.25;

      // Ground shadow
      this.px(x - w * 0.55, y - 1, w * 1.12, 3, 'rgba(18, 28, 22, 0.35)');

      // Main white wall + shaded gable side
      const mainCol = rgb(pal.wallLit);
      const shadeCol = rgb(pal.wallSh);
      const roofCol = rgb(pal.roof);
      const roofDark = rgb(lerpRGB(pal.roof, [20, 28, 42], 0.35));

      this.px(x - w * 0.5, y - h, w, h, mainCol);
      if (flip) {
        this.px(x - w * 0.5, y - h, Math.round(w * 0.35), h, shadeCol);
      } else {
        this.px(x + w * 0.15, y - h, Math.round(w * 0.35), h, shadeCol);
      }

      // Porch overhang & tiny columns
      this.px(x - w * 0.54, y - Math.round(h * 0.45), w * 1.08, 2, roofDark);
      for (let px = -w * 0.44; px <= w * 0.44; px += Math.max(6, Math.round(8 * scale))) {
        this.px(x + px, y - Math.round(h * 0.45), 1, Math.round(h * 0.45), shadeCol);
      }

      // Gabled slate-blue roof (pixelated triangle/trapezoid)
      for (let row = 0; row < roofH; row++) {
        const frac = row / roofH;
        const rw = Math.round(w * (0.45 + frac * 0.65));
        this.px(x - rw * 0.5, y - h - roofH + row, rw, 1, row < 2 ? roofDark : roofCol);
      }
      // Chimney
      this.px(x + w * 0.22, y - h - roofH - 3, Math.max(2, Math.round(3 * scale)), Math.round(7 * scale), shadeCol);

      // Tiny paned windows (glow warm golden amber at dusk & night!)
      const winCol = lit ? '#ffe07a' : '#3a4d62';
      const winW = Math.max(2, Math.round(3 * scale));
      const winH = Math.max(2, Math.round(4 * scale));
      const winYs = [y - h + Math.round(3 * scale), y - Math.round(h * 0.35)];
      const winXs = [x - Math.round(w * 0.32), x - Math.round(w * 0.06), x + Math.round(w * 0.22)];

      winXs.forEach((wx) => {
        winYs.forEach((wy) => {
          if (lit) {
            ctx.fillStyle = `rgba(255, 214, 110, ${(0.22 + pal.night * 0.35).toFixed(2)})`;
            ctx.fillRect(Math.floor(wx - 2), Math.floor(wy - 2), winW + 4, winH + 4);
          }
          this.px(wx, wy, winW, winH, winCol);
        });
      });
    }

    // Tall vintage steel lattice windpump tower with spinning 12-blade pixel wheel!
    drawSteelWindmill(x, baseY, pal) {
      const ctx = this.pCtx;
      const night = pal.night;
      const steel = night > 0.5 ? '#526274' : '#4a5a68';
      const steelLit = night > 0.5 ? '#7c90a8' : '#8ea2b2';
      const towerH = 68;
      const topY = baseY - towerH;

      // Wooden/stone pump house at base
      this.px(x - 6, baseY - 8, 12, 8, night > 0.5 ? '#263238' : '#324a4c');

      // Tapered steel lattice legs & X-bracing
      ctx.strokeStyle = steel;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 6, baseY - 8); ctx.lineTo(x - 1, topY);
      ctx.moveTo(x + 6, baseY - 8); ctx.lineTo(x + 1, topY);
      for (let i = 0; i < 6; i++) {
        const y0 = baseY - 8 - i * 10;
        const y1 = y0 - 10;
        const w0 = 6 - i * 0.8;
        const w1 = 6 - (i + 1) * 0.8;
        ctx.moveTo(x - w0, y0); ctx.lineTo(x + w1, y1);
        ctx.moveTo(x + w0, y0); ctx.lineTo(x - w1, y1);
        ctx.moveTo(x - w0, y0); ctx.lineTo(x + w0, y0);
      }
      ctx.stroke();

      // Tail vane sticking out to the right
      this.px(x + 2, topY - 2, 13, 1, steel);
      this.px(x + 12, topY - 5, 6, 6, night > 0.5 ? '#364656' : '#2f4250');

      // Spinning 12-blade circular turbine rotor!
      const r = 11;
      ctx.save();
      ctx.translate(Math.floor(x), Math.floor(topY));
      ctx.strokeStyle = steelLit;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();

      for (let b = 0; b < 12; b++) {
        const ang = this.rotorAngle + (b / 12) * Math.PI * 2;
        ctx.strokeStyle = b % 2 === 0 ? steelLit : steel;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 2, Math.sin(ang) * 2);
        ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        ctx.stroke();
      }
      this.px(x - 1, topY - 1, 3, 3, steel);
      ctx.restore();
    }

    // Foreground dark blue-green juniper bushes framing the wheat field
    drawPixelBush(cx, baseY, rx, ry, seed, pal) {
      const rand = mulberry32(seed);
      const d = rgb(pal.bushDark);
      const m = rgb(pal.bushMid);
      const l = rgb(pal.bushLit);

      for (let i = 0; i < 38; i++) {
        const a = Math.PI + rand() * Math.PI;
        const dist = Math.sqrt(rand());
        const bx = cx + Math.cos(a) * rx * dist;
        const by = baseY + Math.sin(a) * ry * dist;
        const s = 2 + Math.floor(rand() * 4);
        this.px(bx, by, s, s, d);
      }
      for (let i = 0; i < 32; i++) {
        const a = Math.PI + rand() * Math.PI;
        const dist = Math.sqrt(rand()) * 0.92;
        const bx = cx + Math.cos(a) * rx * dist;
        const by = baseY + Math.sin(a) * ry * dist - 1;
        const s = 2 + Math.floor(rand() * 3);
        this.px(bx, by, s, s, m);
      }
      for (let i = 0; i < 18; i++) {
        const a = Math.PI * 1.1 + rand() * Math.PI * 0.7;
        const dist = Math.sqrt(rand()) * 0.85;
        const bx = cx + Math.cos(a) * rx * dist;
        const by = baseY + Math.sin(a) * ry * dist - 2;
        this.px(bx, by, 2, 2, l);
      }
    }

    render() {
      const ctx = this.pCtx;
      const pw = this.pw;
      const ph = this.ph;
      const pal = samplePalette(this.dayCycle);
      const night = pal.night;
      const wind = this.windBase + this.windGust;

      // 1. Crisp Banded Pixel Sky (classic 16-bit horizontal color bands)
      const skyBands = 18;
      const skyH = 128;
      for (let b = 0; b < skyBands; b++) {
        const f = b / (skyBands - 1);
        const col = f < 0.5
          ? lerpRGB(pal.skyTop, pal.skyMid, f * 2)
          : lerpRGB(pal.skyMid, pal.skyBot, (f - 0.5) * 2);
        const y0 = Math.floor((b / skyBands) * skyH);
        const y1 = Math.ceil(((b + 1) / skyBands) * skyH);
        this.px(0, y0, pw, y1 - y0, rgb(col));
      }

      // 2. Twinkling 1px Stars, Crescent Moon & Shooting Stars at Night
      if (night > 0.18) {
        for (let i = 0; i < this.stars.length; i++) {
          const st = this.stars[i];
          const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(this.time * 2.2 + st.phase));
          this.px(st.x, st.y, 1, 1, `rgba(245, 248, 255, ${(night * tw).toFixed(2)})`);
          if (st.bright && tw > 0.85) {
            this.px(st.x - 1, st.y, 3, 1, `rgba(220, 238, 255, ${(night * 0.45).toFixed(2)})`);
            this.px(st.x, st.y - 1, 1, 3, `rgba(220, 238, 255, ${(night * 0.45).toFixed(2)})`);
          }
        }
        // Shooting stars
        for (let i = 0; i < this.shootingStars.length; i++) {
          const ss = this.shootingStars[i];
          ctx.strokeStyle = `rgba(255, 250, 224, ${ss.alpha.toFixed(2)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(Math.floor(ss.x), Math.floor(ss.y));
          ctx.lineTo(Math.floor(ss.x - ss.vx * 0.08), Math.floor(ss.y - ss.vy * 0.08));
          ctx.stroke();
        }
        // Crisp pixel crescent moon
        if (night > 0.55) {
          ctx.save();
          ctx.translate(390, 32);
          ctx.rotate(-0.4);
          ctx.fillStyle = `rgba(255, 248, 220, ${night.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(0, 0, 9, 0.25 * Math.PI, 1.75 * Math.PI, false);
          ctx.quadraticCurveTo(-2, 0, 9 * Math.cos(0.25 * Math.PI), 9 * Math.sin(0.25 * Math.PI));
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // 3. Upper horizontal cirrus cloud wisps
      for (let i = 0; i < this.wisps.length; i++) {
        const ws = this.wisps[i];
        this.px(ws.x, ws.y, ws.w, 2, rgb(pal.cHi, night > 0.5 ? 0.35 : 0.88));
        this.px(ws.x + 4, ws.y + 2, Math.max(4, ws.w - 8), 1, rgb(pal.cSh, night > 0.5 ? 0.3 : 0.65));
      }

      // 4. Sculpted Towering 3-Tone Pixel Cumulus Clouds!
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        // Flat shaded cloud base bank
        for (let p = 0; p < c.puffs.length; p++) {
          const pf = c.puffs[p];
          ctx.fillStyle = rgb(pal.cSh);
          ctx.beginPath();
          ctx.arc(Math.floor(c.x + pf.ox), Math.floor(c.y + pf.oy + 4), pf.r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Mid-tone cloud volume
        for (let p = 0; p < c.puffs.length; p++) {
          const pf = c.puffs[p];
          ctx.fillStyle = rgb(pal.cMid);
          ctx.beginPath();
          ctx.arc(Math.floor(c.x + pf.ox), Math.floor(c.y + pf.oy + 1), Math.max(2, pf.r - 1), 0, Math.PI * 2);
          ctx.fill();
        }
        // Bright sunlit crisp upper cloud domes
        for (let p = 0; p < c.puffs.length; p++) {
          const pf = c.puffs[p];
          ctx.fillStyle = rgb(pal.cHi);
          ctx.beginPath();
          ctx.arc(Math.floor(c.x + pf.ox - 1), Math.floor(c.y + pf.oy - 2), Math.max(2, pf.r - 3), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Distant gliding birds (day/dusk)
      if (night < 0.5) {
        const bCol = night > 0.25 ? '#483e54' : '#3a5874';
        for (let i = 0; i < this.birds.length; i++) {
          const b = this.birds[i];
          const up = Math.sin(b.phase) > 0 ? -1 : 1;
          this.px(b.x, b.y, 1, 1, bCol);
          this.px(b.x - 2, b.y + up, 2, 1, bCol);
          this.px(b.x + 1, b.y + up, 2, 1, bCol);
        }
      }

      // 5. Distant Rolling Green-Blue Mountain Ridge
      ctx.fillStyle = rgb(pal.hillFar);
      ctx.beginPath();
      ctx.moveTo(0, ph);
      for (let x = 0; x <= pw; x += 6) {
        const y = 112 + Math.sin(x * 0.015 + 1.1) * 7 + Math.cos(x * 0.032 - 0.5) * 4 - (x > 220 ? 5 : 0);
        ctx.lineTo(x, Math.floor(y));
      }
      ctx.lineTo(pw, ph);
      ctx.closePath();
      ctx.fill();

      // 6. Sunlit Mid-Distant Rolling Hills & Golden Plains
      ctx.fillStyle = rgb(pal.hillMid);
      ctx.beginPath();
      ctx.moveTo(0, ph);
      for (let x = 0; x <= pw; x += 6) {
        const y = 124 + Math.sin(x * 0.018 + 3.0) * 6 + Math.cos(x * 0.01) * 4;
        ctx.lineTo(x, Math.floor(y));
      }
      ctx.lineTo(pw, ph);
      ctx.closePath();
      ctx.fill();

      // Golden sunlit distant plains patchwork strip
      this.px(0, 134, pw, 16, rgb(pal.plainGold));
      this.px(0, 148, pw, 122, rgb(pal.grassBg));

      // Subtle sunlit golden patches across mid valley
      this.px(18, 136, 120, 6, rgb(lerpRGB(pal.plainGold, pal.wheatLit, 0.35)));
      this.px(290, 138, 160, 7, rgb(lerpRGB(pal.plainGold, pal.wheatLit, 0.35)));

      // 7. Distant Miniature Village Cluster & Trees (matching reference!)
      this.drawPixelTree(122, 152, 0.55, 11, pal, true);
      this.drawPixelFarmhouse(178, 154, 0.65, pal, false);
      this.drawPixelTree(214, 156, 0.72, 22, pal, false);
      this.drawPixelTree(238, 156, 0.58, 33, pal, true);
      this.drawPixelFarmhouse(262, 156, 0.68, pal, true);
      this.drawPixelTree(286, 156, 0.68, 44, pal, false);
      this.drawPixelFarmhouse(306, 158, 0.45, pal, false);
      this.drawPixelTree(334, 162, 0.62, 55, pal, true);

      // 8. Midground Neat Dark-Emerald Striped Crop Fields
      const drawCropField = (fx, fy, fw, fh) => {
        this.px(fx, fy, fw, fh, rgb(pal.cropDark));
        for (let x = fx + 1; x < fx + fw; x += 3) {
          this.px(x, fy + 1, 1, fh - 2, rgb(pal.cropLit));
        }
      };
      drawCropField(176, 173, 126, 26); // main wide dark-green cornfield
      drawCropField(322, 174, 48, 18);  // right crop field

      // 9. Tapered Perspective Winding Sandy Dirt Country Lane (narrow in distance -> wide in foreground!)
      for (let step = 0; step <= 52; step++) {
        const t = step / 52;
        const ry = 158 + t * 56;
        const rx = 296 + Math.pow(t, 1.35) * 44 + Math.sin(t * Math.PI) * 6;
        const rw = 2 + t * 8.5;
        this.px(rx - rw * 0.5 - 1, ry, rw + 2, 2, rgb(pal.roadEdge));
        this.px(rx - rw * 0.5, ry, rw, 2, rgb(pal.road));
      }

      // 10. Hero Left Farmstead + Steel Windpump Tower + White Picket Fence
      this.drawPixelTree(56, 174, 0.72, 66, pal, true);
      this.drawPixelFarmhouse(92, 182, 1.15, pal, false);
      // White picket fence around left farmstead
      for (let fx = 62; fx <= 136; fx += 4) {
        this.px(fx, 183, 1, 4, rgb(pal.wallLit));
      }
      this.px(62, 184, 75, 1, rgb(pal.wallSh));
      this.drawSteelWindmill(76, 188, pal);

      // 11. Hero Right White Clapboard Farmhouse + Backing Trees + Chimney Smoke
      this.drawPixelTree(416, 178, 0.95, 77, pal, false);
      this.drawPixelTree(376, 176, 0.65, 88, pal, true);

      // Pixel chimney smoke puffs
      for (let i = 0; i < this.smoke.length; i++) {
        const sm = this.smoke[i];
        const sz = Math.max(2, Math.floor(sm.r));
        this.px(sm.x - sz * 0.5, sm.y - sz * 0.5, sz, sz, `rgba(235, 240, 248, ${(sm.alpha * 0.7).toFixed(2)})`);
      }
      this.drawPixelFarmhouse(400, 206, 1.25, pal, true);

      // 12. Cute Pixel Sheep & Chickens in the Meadow
      for (let i = 0; i < this.sheep.length; i++) {
        const s = this.sheep[i];
        const sy = Math.floor(s.y + s.hop);
        this.px(s.x - 3, sy - 3, 6, 3, rgb(pal.wallLit));
        this.px(s.x - 2, sy - 4, 4, 1, rgb(pal.wallLit));
        this.px(s.x + (s.dir > 0 ? 3 : -4), sy - 3, 2, 2, '#2d2a28');
        this.px(s.x - 2, sy, 1, 2, '#2d2a28');
        this.px(s.x + 1, sy, 1, 2, '#2d2a28');
      }
      for (let i = 0; i < this.chickens.length; i++) {
        const c = this.chickens[i];
        this.px(c.x, c.y - 2, 3, 2, rgb(pal.wallLit));
        this.px(c.x + (c.dir > 0 ? 3 : -1), c.y - (c.peck ? 1 : 2), 1, 1, '#ff9c33');
      }

      // 13. Framing Edge Trees (far-left & far-right)
      this.drawPixelTree(24, 198, 1.38, 201, pal, true);
      this.drawPixelTree(468, 240, 1.48, 202, pal, true);

      // 14. Sweeping Animated Foreground Golden Wheat Field (traveling wind waves!)
      // Warm golden wheat base ground
      this.px(0, 204, pw, ph - 204, rgb(pal.wheatDark));
      this.px(195, 200, 118, 12, rgb(pal.wheatMid));

      // Foreground blue-green juniper bushes nestled right along the top edge of the golden wheat!
      this.drawPixelBush(28, 210, 38, 20, 101, pal);
      this.drawPixelBush(148, 212, 46, 20, 102, pal);
      this.drawPixelBush(422, 218, 26, 15, 103, pal);

      const cDark = rgb(pal.wheatDark);
      const cMid  = rgb(pal.wheatMid);
      const cLit  = rgb(pal.wheatLit);

      for (let i = 0; i < this.wheatStalks.length; i++) {
        const st = this.wheatStalks[i];
        // Traveling sine wave across the entire wheat field!
        const wave = Math.sin(this.time * 2.4 - st.x * 0.045 + st.phase * 0.4);
        const lean = Math.round(wave * (1.2 + Math.abs(wind) * 1.4) + wind * 1.2);
        const col = (wave > 0.35 && st.tone > 0.35) || st.tone > 0.78 ? cLit : st.tone > 0.32 ? cMid : cDark;

        // Stalk + leaning grain head
        this.px(st.x, st.y - st.h * 0.5, 1, st.h * 0.5, cDark);
        this.px(st.x + lean, st.y - st.h, 2, Math.max(3, Math.floor(st.h * 0.55)), col);
      }

      // User-planted pixel wildflowers
      for (let i = 0; i < this.extraFlowers.length; i++) {
        const fl = this.extraFlowers[i];
        const lean = Math.round(Math.sin(this.time * 2.4 - fl.x * 0.04 + fl.phase) * 1.5);
        this.px(fl.x, fl.y - 5, 1, 5, '#468c42');
        this.px(fl.x + lean - 1, fl.y - 7, 3, 2, fl.color);
      }

      // 15. Butterflies (day) / Glowing Pixel Fireflies (night)
      if (night < 0.45) {
        for (let i = 0; i < this.butterflies.length; i++) {
          const b = this.butterflies[i];
          const flap = Math.sin(b.phase) > 0 ? 1 : 0;
          this.px(b.x - 1, b.y - flap, 1, 1, b.color);
          this.px(b.x + 1, b.y - flap, 1, 1, b.color);
        }
      } else {
        for (let i = 0; i < this.fireflies.length; i++) {
          const f = this.fireflies[i];
          const glow = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(f.phase));
          const a = glow * night;
          this.px(f.x - 1, f.y - 1, 3, 3, `rgba(255, 245, 145, ${(a * 0.32).toFixed(2)})`);
          this.px(f.x, f.y, 1, 1, `rgba(255, 252, 200, ${a.toFixed(2)})`);
        }
      }

      // 16. Pixel Weather Overlays (Rain / Petals)
      if (this.weather === 'rain') {
        for (let i = 0; i < this.raindrops.length; i++) {
          const r = this.raindrops[i];
          this.px(r.x, r.y, 1, 5, 'rgba(210, 234, 255, 0.42)');
        }
      } else if (this.weather === 'petals') {
        for (let i = 0; i < this.petals.length; i++) {
          const p = this.petals[i];
          this.px(p.x, p.y, 2, 1, night > 0.5 ? 'rgba(225, 195, 232, 0.65)' : 'rgba(255, 206, 226, 0.9)');
        }
      }

      // 17. Interaction Pops
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < this.pops.length; i++) {
        const po = this.pops[i];
        ctx.fillStyle = po.color;
        ctx.globalAlpha = Math.max(0, po.alpha);
        ctx.fillText(po.text, Math.floor(po.x), Math.floor(po.y));
      }
      ctx.globalAlpha = 1;

      // 18. Crisp cover-scale 480x270 pixel buffer onto full-screen canvas!
      const scale = Math.max(this.width / pw, this.height / ph);
      const drawW = Math.ceil(pw * scale);
      const drawH = Math.ceil(ph * scale);
      const offX = Math.floor((this.width - drawW) * 0.5);
      const offY = Math.floor((this.height - drawH) * 0.5);

      this.ctx.imageSmoothingEnabled = false;
      this.ctx.drawImage(this.pxCanvas, offX, offY, drawW, drawH);
    }
  }

  global.FarmEngine = FarmEngine;
})(window);

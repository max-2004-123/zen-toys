// Meadow — Cozy Living Farm Wallpaper Engine (Day-Night Cycle, Windmill, Cottage, Crops & Animals)
(function (global) {
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpColor(c1, c2, t) {
    return [
      Math.round(lerp(c1[0], c2[0], t)),
      Math.round(lerp(c1[1], c2[1], t)),
      Math.round(lerp(c1[2], c2[2], t))
    ];
  }
  function rgbStr(c, a = 1) {
    return a === 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
  }

  // Keyframes along normalized day cycle 0..1 (0=midnight, 0.25=dawn, 0.5=noon, 0.78=dusk)
  const SKY_KEYS = [
    { t: 0.00, top: [10, 16, 38],   bot: [24, 38, 72],   hill1: [20, 34, 46],  hill2: [24, 48, 42],  meadow: [28, 62, 44],  night: 1.0 },
    { t: 0.22, top: [52, 62, 112],  bot: [244, 162, 134], hill1: [68, 76, 98], hill2: [68, 102, 78], meadow: [88, 136, 74], night: 0.25 },
    { t: 0.36, top: [64, 152, 226], bot: [188, 232, 248], hill1: [76, 128, 140], hill2: [74, 150, 92], meadow: [108, 178, 86], night: 0.0 },
    { t: 0.62, top: [58, 144, 218], bot: [192, 232, 245], hill1: [78, 126, 138], hill2: [78, 148, 88], meadow: [112, 176, 82], night: 0.0 },
    { t: 0.78, top: [54, 42, 92],   bot: [245, 132, 82],  hill1: [64, 52, 76],  hill2: [72, 82, 62],  meadow: [96, 112, 58], night: 0.35 },
    { t: 0.90, top: [16, 22, 52],   bot: [42, 46, 86],    hill1: [24, 36, 52],  hill2: [28, 50, 46],  meadow: [32, 66, 48],  night: 0.92 },
    { t: 1.00, top: [10, 16, 38],   bot: [24, 38, 72],    hill1: [20, 34, 46],  hill2: [24, 48, 42],  meadow: [28, 62, 44],  night: 1.0 }
  ];

  function sampleSky(tNorm) {
    const t = ((tNorm % 1) + 1) % 1;
    for (let i = 0; i < SKY_KEYS.length - 1; i++) {
      const a = SKY_KEYS[i];
      const b = SKY_KEYS[i + 1];
      if (t >= a.t && t <= b.t) {
        const f = (t - a.t) / Math.max(0.0001, b.t - a.t);
        return {
          top: lerpColor(a.top, b.top, f),
          bot: lerpColor(a.bot, b.bot, f),
          hill1: lerpColor(a.hill1, b.hill1, f),
          hill2: lerpColor(a.hill2, b.hill2, f),
          meadow: lerpColor(a.meadow, b.meadow, f),
          night: lerp(a.night, b.night, f)
        };
      }
    }
    return SKY_KEYS[0];
  }

  class FarmEngine {
    constructor(canvas, audio) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.audio = audio;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.timeMode = 'auto'; // auto | dawn | day | dusk | night
      this.weather = 'clear'; // clear | rain | petals
      this.dayCycle = 0.42;   // start on a sunny afternoon
      this.time = 0;

      this.windBase = 0.45;
      this.windGust = 0;
      this.windmillAngle = 0;

      this.stars = [];
      this.clouds = [];
      this.smoke = [];
      this.crops = [];
      this.sheep = [];
      this.chickens = [];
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
      this.initStars();
    }

    initStars() {
      this.stars = [];
      for (let i = 0; i < 110; i++) {
        this.stars.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height * 0.56,
          r: 0.6 + Math.random() * 1.5,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    initWorld() {
      const w = this.width;
      const h = this.height;

      // Drifting fluffy clouds
      this.clouds = [];
      for (let i = 0; i < 6; i++) {
        this.clouds.push({
          x: Math.random() * w,
          y: h * (0.09 + Math.random() * 0.24),
          scale: 0.75 + Math.random() * 0.8,
          speed: 6 + Math.random() * 10
        });
      }

      // Initial wheat, sunflowers & pumpkins in the lower meadow
      this.crops = [];
      for (let i = 0; i < 42; i++) {
        const rx = 0.08 + (i / 42) * 0.48 + (Math.random() - 0.5) * 0.015;
        const ry = 0.74 + Math.random() * 0.16;
        const types = ['wheat', 'wheat', 'wheat', 'sunflower', 'tulip', 'pumpkin'];
        this.crops.push({
          rx, ry,
          type: types[Math.floor(Math.random() * types.length)],
          growth: 0.65 + Math.random() * 0.35,
          phase: Math.random() * Math.PI * 2
        });
      }

      // Fluffy autonomous sheep
      this.sheep = [];
      for (let i = 0; i < 4; i++) {
        this.sheep.push({
          rx: 0.32 + i * 0.13 + Math.random() * 0.04,
          ry: 0.76 + Math.random() * 0.11,
          dir: Math.random() < 0.5 ? 1 : -1,
          state: 'walk', // walk | graze | nap
          stateTimer: 2 + Math.random() * 4,
          hop: 0,
          hopV: 0,
          phase: Math.random() * Math.PI * 2
        });
      }

      // Tiny pecking chickens
      this.chickens = [];
      for (let i = 0; i < 3; i++) {
        this.chickens.push({
          rx: 0.64 + i * 0.06,
          ry: 0.80 + Math.random() * 0.08,
          dir: Math.random() < 0.5 ? 1 : -1,
          timer: 1 + Math.random() * 3,
          pecking: false,
          hop: 0
        });
      }

      // Fireflies (night) & Butterflies (day)
      this.fireflies = [];
      for (let i = 0; i < 28; i++) {
        this.fireflies.push({
          x: Math.random() * w,
          y: h * (0.58 + Math.random() * 0.34),
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 0.7
        });
      }

      this.butterflies = [];
      for (let i = 0; i < 5; i++) {
        this.butterflies.push({
          x: Math.random() * w,
          y: h * (0.62 + Math.random() * 0.25),
          vx: (Math.random() - 0.5) * 32,
          phase: Math.random() * Math.PI * 2,
          color: ['#ffe082', '#ffb3d9', '#9be7ff'][i % 3]
        });
      }

      // Rain & Petals pools
      this.raindrops = [];
      for (let i = 0; i < 95; i++) {
        this.raindrops.push({
          x: Math.random() * w,
          y: Math.random() * h,
          len: 10 + Math.random() * 14,
          speed: 420 + Math.random() * 240
        });
      }

      this.petals = [];
      for (let i = 0; i < 26; i++) {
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
      const fixed = { dawn: 0.23, day: 0.48, dusk: 0.78, night: 0.98 };
      if (fixed[mode] !== undefined) this.dayCycle = fixed[mode];
    }

    setWeather(w) {
      this.weather = w;
    }

    addWindGust(amount) {
      this.windGust = Math.max(-2.6, Math.min(2.6, this.windGust + amount));
    }

    spawnPop(x, y, text, color) {
      this.popEffects.push({ x, y, vy: -28, alpha: 1, text, color });
    }

    handleClick(x, y) {
      const w = this.width;
      const h = this.height;

      // 1. Check sheep click (pet them!)
      for (let i = 0; i < this.sheep.length; i++) {
        const s = this.sheep[i];
        const sx = s.rx * w;
        const sy = s.ry * h;
        if (Math.hypot(x - sx, y - (sy - 12)) < 28) {
          s.hopV = -165;
          s.state = 'walk';
          this.spawnPop(sx, sy - 30, '♥', '#ff85b3');
          if (this.audio) this.audio.playHappyPop(1.0 + Math.random() * 0.25);
          return;
        }
      }

      // 2. Check chicken click
      for (let i = 0; i < this.chickens.length; i++) {
        const c = this.chickens[i];
        const cx = c.rx * w;
        const cy = c.ry * h;
        if (Math.hypot(x - cx, y - cy) < 20) {
          c.hop = 14;
          this.spawnPop(cx, cy - 18, '♪', '#ffe082');
          if (this.audio) this.audio.playHappyPop(1.45);
          return;
        }
      }

      // 3. Check mature crop harvest or plant new flower/crop in the meadow
      if (y > h * 0.68 && y < h * 0.95) {
        for (let i = 0; i < this.crops.length; i++) {
          const cp = this.crops[i];
          const cx = cp.rx * w;
          const cy = cp.ry * h;
          if (Math.hypot(x - cx, y - cy) < 22 && cp.growth >= 0.95) {
            cp.growth = 0.12;
            this.spawnPop(cx, cy - 20, '✦', '#ffe17d');
            if (this.audio) this.audio.playHappyPop(1.2);
            return;
          }
        }

        // Plant a new sprout where clicked!
        if (this.crops.length < 75) {
          const types = ['sunflower', 'tulip', 'wheat', 'pumpkin'];
          this.crops.push({
            rx: x / w,
            ry: y / h,
            type: types[Math.floor(Math.random() * types.length)],
            growth: 0.15,
            phase: Math.random() * Math.PI * 2
          });
          this.spawnPop(x, y - 10, '🌱', '#9effa8');
          if (this.audio) this.audio.playHappyPop(0.9);
        }
      }
    }

    update(dt) {
      const dtSec = Math.min(dt / 1000, 0.05);
      this.time += dtSec;

      if (this.timeMode === 'auto') {
        this.dayCycle = (this.dayCycle + dtSec / 95) % 1;
      }

      const sky = sampleSky(this.dayCycle);
      const isNight = sky.night > 0.55;
      if (this.audio) this.audio.setAtmosphere(isNight, this.weather === 'rain');

      // Wind & Windmill sails
      this.windGust *= Math.pow(0.96, dtSec * 60);
      const totalWind = this.windBase + this.windGust;
      this.windmillAngle += (0.55 + Math.abs(totalWind) * 0.85) * dtSec;

      // Clouds
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.x += (c.speed + totalWind * 14) * dtSec;
        if (c.x > this.width + 160) c.x = -160;
        if (c.x < -180) c.x = this.width + 150;
      }

      // Chimney smoke puffs from cottage
      if (Math.random() < (isNight ? 0.12 : 0.05) * (dtSec * 60)) {
        this.smoke.push({
          x: this.width * 0.775,
          y: this.height * 0.595,
          r: 5 + Math.random() * 4,
          alpha: 0.45
        });
      }
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const sm = this.smoke[i];
        sm.y -= 20 * dtSec;
        sm.x += (10 + totalWind * 14) * dtSec;
        sm.r += 7 * dtSec;
        sm.alpha -= 0.14 * dtSec;
        if (sm.alpha <= 0) this.smoke.splice(i, 1);
      }

      // Grow crops (faster in rain!)
      const growRate = this.weather === 'rain' ? 0.055 : 0.022;
      for (let i = 0; i < this.crops.length; i++) {
        const cp = this.crops[i];
        if (cp.growth < 1) cp.growth = Math.min(1, cp.growth + growRate * dtSec);
      }

      // Update sheep
      for (let i = 0; i < this.sheep.length; i++) {
        const s = this.sheep[i];
        s.phase += dtSec * 4;
        if (s.hop < 0 || s.hopV < 0) {
          s.hop += s.hopV * dtSec;
          s.hopV += 460 * dtSec;
          if (s.hop > 0) { s.hop = 0; s.hopV = 0; }
        }

        if (isNight) {
          s.state = 'nap';
        } else {
          s.stateTimer -= dtSec;
          if (s.stateTimer <= 0) {
            s.state = Math.random() < 0.58 ? 'walk' : 'graze';
            s.stateTimer = 2.5 + Math.random() * 4.5;
            if (Math.random() < 0.4) s.dir *= -1;
          }
          if (s.state === 'walk') {
            s.rx += s.dir * 0.012 * dtSec;
            if (s.rx < 0.18) { s.rx = 0.18; s.dir = 1; }
            if (s.rx > 0.72) { s.rx = 0.72; s.dir = -1; }
          }
        }
      }

      // Update chickens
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
          c.rx += c.dir * 0.018 * dtSec;
          if (c.rx < 0.56) { c.rx = 0.56; c.dir = 1; }
          if (c.rx > 0.88) { c.rx = 0.88; c.dir = -1; }
        }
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
        b.phase += dtSec * 12;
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
          r.x += (35 + totalWind * 60) * dtSec;
          if (r.y > this.height) {
            r.y = -20;
            r.x = Math.random() * this.width;
          }
        }
      } else if (this.weather === 'petals') {
        for (let i = 0; i < this.petals.length; i++) {
          const p = this.petals[i];
          p.phase += dtSec * 2.4;
          p.x += (28 + totalWind * 40 + Math.sin(p.phase) * 16) * dtSec;
          p.y += (22 + Math.cos(p.phase) * 8) * dtSec;
          p.rot += dtSec * 1.4;
          if (p.x > this.width + 20) p.x = -20;
          if (p.y > this.height + 20) {
            p.y = -20;
            p.x = Math.random() * this.width;
          }
        }
      }

      // Floating pop icons
      for (let i = this.popEffects.length - 1; i >= 0; i--) {
        const pe = this.popEffects[i];
        pe.y += pe.vy * dtSec;
        pe.alpha -= 0.9 * dtSec;
        if (pe.alpha <= 0) this.popEffects.splice(i, 1);
      }
    }

    drawCloud(x, y, scale, tint) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.arc(24, -8, 32, 0, Math.PI * 2);
      ctx.arc(54, -2, 26, 0, Math.PI * 2);
      ctx.arc(28, 10, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawWindmill(x, y, night) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(x, y);

      // Tapered wooden tower
      ctx.fillStyle = night > 0.5 ? '#352f38' : '#7b5842';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-10, -76);
      ctx.lineTo(10, -76);
      ctx.lineTo(18, 0);
      ctx.closePath();
      ctx.fill();

      // Cap roof
      ctx.fillStyle = night > 0.5 ? '#42262e' : '#b2473b';
      ctx.beginPath();
      ctx.moveTo(-14, -74);
      ctx.lineTo(0, -94);
      ctx.lineTo(14, -74);
      ctx.closePath();
      ctx.fill();

      // Little warm window
      ctx.fillStyle = night > 0.3 ? '#ffd978' : '#3a2c24';
      ctx.fillRect(-4, -46, 8, 11);

      // Rotating 4 wooden sails
      ctx.translate(0, -72);
      ctx.rotate(this.windmillAngle);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI * 0.5);
        ctx.strokeStyle = night > 0.5 ? '#5b4c42' : '#4e3524';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -56);
        ctx.stroke();

        ctx.fillStyle = night > 0.5 ? 'rgba(180, 178, 195, 0.55)' : 'rgba(252, 245, 228, 0.88)';
        ctx.fillRect(2, -52, 12, 36);
      }
      ctx.fillStyle = '#3b281c';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawCottage(x, y, night) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(x, y);

      // Chimney
      ctx.fillStyle = night > 0.5 ? '#3b3740' : '#7d6e66';
      ctx.fillRect(24, -76, 13, 32);

      // Cottage walls
      ctx.fillStyle = night > 0.5 ? '#48414a' : '#f2e4cc';
      ctx.fillRect(-46, -46, 92, 46);

      // Warm terracotta roof
      ctx.fillStyle = night > 0.5 ? '#4e272e' : '#c6503e';
      ctx.beginPath();
      ctx.moveTo(-56, -44);
      ctx.lineTo(0, -84);
      ctx.lineTo(56, -44);
      ctx.closePath();
      ctx.fill();

      // Door
      ctx.fillStyle = night > 0.5 ? '#2e201a' : '#70462c';
      ctx.beginPath();
      ctx.roundRect(-8, -28, 16, 28, [6, 6, 0, 0]);
      ctx.fill();

      // Cozy glowing windows at dusk/night
      const lit = night > 0.25;
      if (lit) {
        const glow = ctx.createRadialGradient(-26, -24, 2, -26, -24, 34);
        glow.addColorStop(0, `rgba(255, 210, 110, ${(night * 0.55).toFixed(2)})`);
        glow.addColorStop(1, 'rgba(255, 210, 110, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(-26, -24, 34, 0, Math.PI * 2);
        ctx.arc(26, -24, 34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = lit ? '#ffdd84' : '#58758a';
      ctx.fillRect(-33, -31, 14, 13);
      ctx.fillRect(19, -31, 14, 13);

      // Cute orange farm cat lounging by the doorstep!
      ctx.fillStyle = night > 0.5 ? '#965c34' : '#eb8c3b';
      ctx.beginPath();
      ctx.ellipse(-22, 2, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-15, -2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // Tail wagging
      ctx.strokeStyle = night > 0.5 ? '#965c34' : '#eb8c3b';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-29, 2);
      ctx.quadraticCurveTo(-36, -4 + Math.sin(this.time * 2.5) * 3, -32, -8);
      ctx.stroke();

      ctx.restore();
    }

    drawCrops(night) {
      const ctx = this.ctx;
      const wind = this.windBase + this.windGust;

      for (let i = 0; i < this.crops.length; i++) {
        const cp = this.crops[i];
        const x = cp.rx * this.width;
        const y = cp.ry * this.height;
        const sway = Math.sin(this.time * 2.2 + cp.phase + cp.rx * 12) * (3 + wind * 6);
        const h = (12 + cp.growth * 20);

        ctx.save();
        ctx.translate(x, y);

        if (cp.type === 'wheat') {
          ctx.strokeStyle = night > 0.5 ? '#7c6e42' : '#e0ba56';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(sway * 0.5, -h * 0.5, sway, -h);
          ctx.stroke();

          if (cp.growth > 0.55) {
            ctx.fillStyle = night > 0.5 ? '#9c864a' : '#f7d56b';
            ctx.beginPath();
            ctx.ellipse(sway, -h, 3, 6.5, sway * 0.04, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (cp.type === 'sunflower') {
          ctx.strokeStyle = night > 0.5 ? '#325a36' : '#4ea347';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(sway * 0.4, -h * 0.5, sway, -h);
          ctx.stroke();

          if (cp.growth > 0.5) {
            const r = 4 + cp.growth * 4;
            ctx.fillStyle = night > 0.5 ? '#a88c34' : '#ffcf3b';
            ctx.beginPath();
            ctx.arc(sway, -h, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#5c3b1e';
            ctx.beginPath();
            ctx.arc(sway, -h, r * 0.48, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (cp.type === 'tulip') {
          ctx.strokeStyle = night > 0.5 ? '#325a36' : '#4fa649';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(sway * 0.8, -h * 0.78);
          ctx.stroke();
          if (cp.growth > 0.4) {
            ctx.fillStyle = night > 0.5 ? '#9c4e66' : '#ff7aa2';
            ctx.beginPath();
            ctx.arc(sway * 0.8, -h * 0.82, 4.5 * cp.growth, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (cp.type === 'pumpkin') {
          const r = 5 + cp.growth * 6.5;
          ctx.fillStyle = night > 0.5 ? '#994b22' : '#eb7a28';
          ctx.beginPath();
          ctx.ellipse(0, -r * 0.6, r * 1.15, r * 0.82, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#487a38';
          ctx.fillRect(-1.5, -r * 1.5, 3, 5);
        }

        ctx.restore();
      }
    }

    drawAnimals(night) {
      const ctx = this.ctx;
      const woolColor = night > 0.5 ? '#b4bcc8' : '#fffdf7';
      const faceColor = night > 0.5 ? '#262830' : '#3a3532';

      // Sheep
      for (let i = 0; i < this.sheep.length; i++) {
        const s = this.sheep[i];
        const x = s.rx * this.width;
        const y = s.ry * this.height + s.hop;
        const bob = s.state === 'walk' ? Math.abs(Math.sin(s.phase)) * 2.5 : 0;

        ctx.save();
        ctx.translate(x, y - bob);
        ctx.scale(s.dir, 1);

        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.beginPath();
        ctx.ellipse(0, 4 + bob - s.hop, 15, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Legs
        ctx.strokeStyle = faceColor;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-7, -3); ctx.lineTo(-7, 4);
        ctx.moveTo(6, -3);  ctx.lineTo(6, 4);
        ctx.stroke();

        // Fluffy wool cloud body
        ctx.fillStyle = woolColor;
        ctx.beginPath();
        ctx.arc(-6, -11, 9, 0, Math.PI * 2);
        ctx.arc(3, -13, 10, 0, Math.PI * 2);
        ctx.arc(9, -9, 7.5, 0, Math.PI * 2);
        ctx.arc(-11, -8, 6.5, 0, Math.PI * 2);
        ctx.fill();

        // Head
        const headY = s.state === 'graze' ? -5 : -12;
        ctx.fillStyle = faceColor;
        ctx.beginPath();
        ctx.ellipse(15, headY, 5.5, 4.5, 0.2, 0, Math.PI * 2);
        ctx.fill();

        // Sleeping zZz at night
        if (s.state === 'nap') {
          ctx.scale(s.dir, 1); // unflip text
          ctx.fillStyle = 'rgba(225, 238, 255, 0.72)';
          ctx.font = '600 10px sans-serif';
          const floatY = Math.sin(this.time * 2 + i) * 3;
          ctx.fillText('zZz', -4, -26 + floatY);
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

        ctx.fillStyle = woolColor;
        ctx.beginPath();
        ctx.ellipse(0, -5, 6.5, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();

        const headDrop = c.pecking ? 3 : 0;
        ctx.beginPath();
        ctx.arc(6, -8 + headDrop, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Tiny red comb & orange beak
        ctx.fillStyle = '#e8483c';
        ctx.beginPath();
        ctx.arc(6, -11.5 + headDrop, 1.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff9c33';
        ctx.beginPath();
        ctx.moveTo(9, -8 + headDrop);
        ctx.lineTo(12, -7 + headDrop);
        ctx.lineTo(9, -6 + headDrop);
        ctx.fill();

        ctx.restore();
      }
    }

    render() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const sky = sampleSky(this.dayCycle);
      const night = sky.night;

      // 1. Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
      skyGrad.addColorStop(0, rgbStr(sky.top));
      skyGrad.addColorStop(1, rgbStr(sky.bot));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Twinkling stars at night
      if (night > 0.15) {
        for (let i = 0; i < this.stars.length; i++) {
          const st = this.stars[i];
          const a = night * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * 1.8 + st.phase)));
          ctx.fillStyle = `rgba(240, 246, 255, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Sun or Crescent Moon arc
      const sunAngle = (this.dayCycle - 0.22) * Math.PI * 2;
      if (night < 0.65) {
        const sx = w * (0.15 + ((this.dayCycle - 0.18 + 1) % 1) * 0.9);
        const sy = h * (0.46 - Math.sin(Math.max(0, Math.min(Math.PI, sunAngle))) * 0.32);
        const sunGlow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 95);
        sunGlow.addColorStop(0, `rgba(255, 248, 210, ${(1 - night).toFixed(2)})`);
        sunGlow.addColorStop(0.35, `rgba(255, 205, 130, ${((1 - night) * 0.4).toFixed(2)})`);
        sunGlow.addColorStop(1, 'rgba(255, 205, 130, 0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath();
        ctx.arc(sx, sy, 95, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Luminous Crescent Moon
        const mx = w * 0.78;
        const my = h * 0.2;
        ctx.save();
        ctx.fillStyle = `rgba(255, 248, 220, ${(night * 0.95).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(mx, my, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgbStr(sky.top);
        ctx.beginPath();
        ctx.arc(mx + 8, my - 5, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Clouds
      const cloudColor = night > 0.5
        ? 'rgba(120, 140, 175, 0.24)'
        : this.dayCycle > 0.7 || this.dayCycle < 0.28
          ? 'rgba(255, 205, 175, 0.58)'
          : 'rgba(255, 255, 255, 0.75)';
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        this.drawCloud(c.x, c.y, c.scale, cloudColor);
      }

      // 5. Distant rolling hills (2 parallax layers)
      ctx.fillStyle = rgbStr(sky.hill1);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 28) {
        const y = h * 0.58 + Math.sin(x * 0.004 + 1.2) * 34 + Math.cos(x * 0.009) * 16;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = rgbStr(sky.hill2);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) {
        const y = h * 0.65 + Math.sin(x * 0.0055 + 3.4) * 26;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // 6. Windmill & Chimney Smoke & Cottage on mid-hill
      this.drawWindmill(w * 0.19, h * 0.675, night);

      // Chimney smoke
      for (let i = 0; i < this.smoke.length; i++) {
        const sm = this.smoke[i];
        ctx.fillStyle = `rgba(235, 238, 245, ${Math.max(0, sm.alpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
        ctx.fill();
      }

      this.drawCottage(w * 0.75, h * 0.68, night);

      // 7. Foreground lush meadow
      const meadowGrad = ctx.createLinearGradient(0, h * 0.66, 0, h);
      meadowGrad.addColorStop(0, rgbStr(sky.meadow));
      meadowGrad.addColorStop(1, rgbStr(lerpColor(sky.meadow, [14, 28, 20], 0.38)));
      ctx.fillStyle = meadowGrad;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.71);
      ctx.quadraticCurveTo(w * 0.5, h * 0.65, w, h * 0.72);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // 8. Small reflective farm pond
      ctx.save();
      ctx.fillStyle = night > 0.5 ? 'rgba(32, 62, 92, 0.75)' : 'rgba(98, 182, 218, 0.72)';
      ctx.beginPath();
      ctx.ellipse(w * 0.84, h * 0.86, 68, 22, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(w * 0.84 + Math.sin(this.time) * 4, h * 0.855, 24, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 9. Crops & Animals
      this.drawCrops(night);
      this.drawAnimals(night);

      // 10. Butterflies (day) or Fireflies (dusk/night)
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
        for (let i = 0; i < this.fireflies.length; i++) {
          const f = this.fireflies[i];
          const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(f.phase));
          const a = pulse * night;
          const grad = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, 11);
          grad.addColorStop(0, `rgba(255, 248, 165, ${a.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(210, 255, 115, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 11, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 11. Weather overlays (Rain or Petals)
      if (this.weather === 'rain') {
        ctx.save();
        ctx.strokeStyle = 'rgba(215, 236, 255, 0.34)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < this.raindrops.length; i++) {
          const r = this.raindrops[i];
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x + 3, r.y + r.len);
        }
        ctx.stroke();
        ctx.restore();
      } else if (this.weather === 'petals') {
        ctx.save();
        ctx.fillStyle = night > 0.5 ? 'rgba(225, 200, 230, 0.65)' : 'rgba(255, 206, 224, 0.85)';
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

      // 12. Floating interaction pops (hearts / stars)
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

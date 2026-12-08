// Meadow — Wallpaper Engine-Grade Live-Painting Farm Animator
// Animates high-resolution illustrated farm artwork with real-time wheat wave mesh shear,
// spinning windpump turbine, 2.5D parallax, day-night cinematic color grading, glowing farmhouse windows,
// curling chimney smoke, birds, butterflies, fireflies, pollen motes, rain & petals.
(function (global) {
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }

  // Normalized landmarks aligned to farm-scene.jpg (16:9)
  const WINDMILL = { rx: 0.161, ry: 0.308, rFrac: 0.029 };
  const CHIMNEYS = [
    { rx: 0.840, ry: 0.588 },
    { rx: 0.205, ry: 0.548 }
  ];
  const WINDOWS = [
    // Left farmhouse
    { rx: 0.148, ry: 0.618, r: 0.022 },
    { rx: 0.194, ry: 0.625, r: 0.026 },
    { rx: 0.218, ry: 0.635, r: 0.022 },
    // Mid-left farmhouse
    { rx: 0.382, ry: 0.576, r: 0.022 },
    { rx: 0.402, ry: 0.578, r: 0.018 },
    // Center farmhouse
    { rx: 0.546, ry: 0.586, r: 0.022 },
    // Far-left & far-right distant cottages
    { rx: 0.272, ry: 0.546, r: 0.012 },
    { rx: 0.772, ry: 0.544, r: 0.012 },
    // Hero right white farmhouse + cozy porch
    { rx: 0.798, ry: 0.708, r: 0.032 },
    { rx: 0.858, ry: 0.696, r: 0.026 },
    { rx: 0.880, ry: 0.698, r: 0.020 }
  ];

  // Time-of-day cinematic grading keyframes (0=midnight, 0.23=dawn, 0.45=day, 0.78=dusk)
  const GRADE_KEYS = [
    { t: 0.00, night: 1.00, dusk: 0.00, dawn: 0.00, mult: [34, 48, 92],   screen: [8, 16, 42],   vignette: 0.48 },
    { t: 0.23, night: 0.18, dusk: 0.00, dawn: 0.90, mult: [248, 206, 188], screen: [46, 20, 26],  vignette: 0.24 },
    { t: 0.38, night: 0.00, dusk: 0.00, dawn: 0.00, mult: [255, 255, 255], screen: [0, 0, 0],     vignette: 0.14 },
    { t: 0.64, night: 0.00, dusk: 0.00, dawn: 0.00, mult: [255, 252, 245], screen: [6, 4, 0],     vignette: 0.16 },
    { t: 0.78, night: 0.28, dusk: 1.00, dawn: 0.00, mult: [238, 154, 112], screen: [52, 18, 22],  vignette: 0.30 },
    { t: 0.91, night: 0.92, dusk: 0.15, dawn: 0.00, mult: [46, 56, 102],   screen: [14, 18, 44],  vignette: 0.44 },
    { t: 1.00, night: 1.00, dusk: 0.00, dawn: 0.00, mult: [34, 48, 92],   screen: [8, 16, 42],   vignette: 0.48 }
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
          dawn: lerp(a.dawn, b.dawn, f),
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

      this.timeMode = 'auto';
      this.weather = 'clear';
      this.dayCycle = 0.46; // Crisp sunlit day start
      this.time = 0;

      this.windBase = 0.65;
      this.windGust = 0;
      this.rotorAngle = 0;

      // Subtle 2.5D Wallpaper Engine cursor parallax
      this.targetParallax = { x: 0, y: 0 };
      this.parallax = { x: 0, y: 0 };

      // Load high-res illustrated master painting
      this.img = new Image();
      this.imgLoaded = false;
      this.img.onload = () => { this.imgLoaded = true; };
      this.img.src = 'farm-scene.jpg';

      this.stars = [];
      this.shootingStars = [];
      this.birds = [];
      this.smoke = [];
      this.pollen = [];
      this.butterflies = [];
      this.fireflies = [];
      this.raindrops = [];
      this.petals = [];
      this.sparkles = [];

      this.resize();
      this.initEffects();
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
      for (let i = 0; i < 150; i++) {
        this.stars.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height * 0.46,
          r: 0.6 + Math.random() * 1.4,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    initEffects() {
      const w = this.width;
      const h = this.height;

      // Gliding birds across the upper sky
      this.birds = [];
      for (let i = 0; i < 6; i++) {
        this.birds.push({
          x: w * 0.25 + i * 28,
          y: h * (0.14 + (i % 3) * 0.045),
          speed: 22 + Math.random() * 10,
          phase: i * 1.15,
          scale: 0.75 + Math.random() * 0.45
        });
      }

      // Floating sunlit golden pollen / dust motes
      this.pollen = [];
      for (let i = 0; i < 42; i++) {
        this.pollen.push({
          x: Math.random() * w,
          y: h * (0.45 + Math.random() * 0.55),
          r: 1.0 + Math.random() * 1.8,
          vx: 8 + Math.random() * 14,
          vy: -3 - Math.random() * 6,
          phase: Math.random() * Math.PI * 2
        });
      }

      // Daytime butterflies
      this.butterflies = [];
      for (let i = 0; i < 6; i++) {
        this.butterflies.push({
          x: Math.random() * w,
          y: h * (0.68 + Math.random() * 0.26),
          vx: (Math.random() - 0.5) * 32,
          phase: Math.random() * Math.PI * 2,
          color: ['#fff2a8', '#ffc4de', '#b8f0ff', '#ffe28a'][i % 4]
        });
      }

      // Nighttime glowing fireflies
      this.fireflies = [];
      for (let i = 0; i < 45; i++) {
        this.fireflies.push({
          x: Math.random() * w,
          y: h * (0.56 + Math.random() * 0.42),
          phase: Math.random() * Math.PI * 2,
          speed: 0.45 + Math.random() * 0.85
        });
      }

      // Rain & Petals
      this.raindrops = [];
      for (let i = 0; i < 140; i++) {
        this.raindrops.push({
          x: Math.random() * w,
          y: Math.random() * h,
          len: 14 + Math.random() * 16,
          speed: 480 + Math.random() * 240
        });
      }

      this.petals = [];
      for (let i = 0; i < 36; i++) {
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
      this.windGust = clamp(this.windGust + amount, -3.0, 3.0);
    }

    setParallax(nx, ny) {
      this.targetParallax.x = clamp(nx, -1, 1);
      this.targetParallax.y = clamp(ny, -1, 1);
    }

    handleClick(x, y) {
      // Gentle golden pollen burst & soft chime on click
      this.addWindGust(0.75);
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 24 + Math.random() * 55;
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

    // Compute cover-scaled drawing rect with 2.5D parallax overscan
    getImageRect() {
      const iw = this.imgLoaded ? this.img.naturalWidth : 16;
      const ih = this.imgLoaded ? this.img.naturalHeight : 9;
      const pad = 22; // overscan for smooth parallax
      const scale = Math.max((this.width + pad * 2) / iw, (this.height + pad * 2) / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (this.width - dw) * 0.5 - this.parallax.x * 12;
      const dy = (this.height - dh) * 0.5 - this.parallax.y * 8;
      return { dx, dy, dw, dh, iw, ih, scale };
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

      // Smooth parallax & wind
      this.parallax.x += (this.targetParallax.x - this.parallax.x) * Math.min(1, dtSec * 4.5);
      this.parallax.y += (this.targetParallax.y - this.parallax.y) * Math.min(1, dtSec * 4.5);

      this.windGust *= Math.pow(0.95, dtSec * 60);
      const totalWind = this.windBase + this.windGust;
      this.rotorAngle += (1.15 + Math.abs(totalWind) * 1.4) * dtSec;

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

      // Chimney smoke puffs from illustrated farmhouses
      const rect = this.getImageRect();
      if (Math.random() < (isNight || grade.dusk > 0.3 ? 0.16 : 0.08) * (dtSec * 60)) {
        const ch = CHIMNEYS[Math.random() < 0.72 ? 0 : 1];
        this.smoke.push({
          x: rect.dx + ch.rx * rect.dw,
          y: rect.dy + ch.ry * rect.dh,
          r: 4 + Math.random() * 3.5,
          alpha: 0.38
        });
      }
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const sm = this.smoke[i];
        sm.y -= 17 * dtSec;
        sm.x += (11 + totalWind * 15) * dtSec;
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

      // Pollen motes
      for (let i = 0; i < this.pollen.length; i++) {
        const p = this.pollen[i];
        p.phase += dtSec * 1.8;
        p.x += (p.vx + totalWind * 26) * dtSec;
        p.y += (p.vy + Math.sin(p.phase) * 8) * dtSec;
        if (p.x > this.width + 15) p.x = -15;
        if (p.x < -15) p.x = this.width + 15;
        if (p.y < this.height * 0.35) p.y = this.height + 10;
      }

      // Butterflies & Fireflies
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

      // Weather particles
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

    drawSpinningWindmillRotor(rect) {
      const ctx = this.ctx;
      const cx = rect.dx + WINDMILL.rx * rect.dw;
      const cy = rect.dy + WINDMILL.ry * rect.dh;
      const r = WINDMILL.rFrac * rect.dw;

      ctx.save();
      // Gently mask the static printed rotor with soft blended sky blue
      const maskGrad = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r * 1.15);
      maskGrad.addColorStop(0, '#c8dceb');
      maskGrad.addColorStop(0.75, 'rgba(182, 210, 232, 0.85)');
      maskGrad.addColorStop(1, 'rgba(182, 210, 232, 0)');
      ctx.fillStyle = maskGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Draw crisp illustrated 18-blade metallic windpump turbine spinning smoothly!
      ctx.translate(cx, cy);
      ctx.rotate(this.rotorAngle);

      const blades = 18;
      for (let i = 0; i < blades; i++) {
        const ang = (i / blades) * Math.PI * 2;
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = i % 2 === 0 ? '#2b3d4a' : '#4a6070';
        ctx.beginPath();
        ctx.moveTo(r * 0.22, -r * 0.04);
        ctx.lineTo(r * 0.98, -r * 0.085);
        ctx.lineTo(r * 0.98, r * 0.065);
        ctx.lineTo(r * 0.22, r * 0.03);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Outer & inner steel support rings
      ctx.strokeStyle = '#1f2e38';
      ctx.lineWidth = Math.max(1.2, r * 0.045);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.stroke();

      // Center hub
      ctx.fillStyle = '#1c2832';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Real-time mesh-strip shear so the illustrated golden wheat field visibly sways in the breeze!
    drawSwayingWheatOverlay(rect) {
      const ctx = this.ctx;
      const wind = this.windBase + this.windGust;
      const startFrac = 0.77;
      const strips = 38;
      const srcStartY = rect.ih * startFrac;
      const srcBandH = rect.ih * (1 - startFrac);
      const dstStartY = rect.dy + rect.dh * startFrac;
      const dstBandH = rect.dh * (1 - startFrac);

      for (let i = 0; i < strips; i++) {
        const t = i / strips; // 0 at top of wheat -> 1 at very bottom foreground
        const sy = srcStartY + t * srcBandH;
        const sh = srcBandH / strips + 1;
        const dy = dstStartY + t * dstBandH;
        const dh = dstBandH / strips + 1.2;

        // Smooth wind wave that intensifies toward foreground bottom
        const ease = t * t;
        const wave = Math.sin(this.time * 2.2 - t * 4.5) * (3.2 + Math.abs(wind) * 3.8) + wind * 2.5;
        const offsetX = wave * ease;

        ctx.drawImage(
          this.img,
          0, sy, rect.iw, sh,
          rect.dx + offsetX, dy, rect.dw, dh
        );
      }
    }

    render() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const grade = sampleGrade(this.dayCycle);
      const night = grade.night;

      ctx.fillStyle = '#0e1726';
      ctx.fillRect(0, 0, w, h);

      if (!this.imgLoaded) return;

      const rect = this.getImageRect();

      // 1. Base High-Resolution Illustrated Farm Painting
      ctx.drawImage(this.img, rect.dx, rect.dy, rect.dw, rect.dh);

      // 2. Real-time Swaying Golden Wheat Field (animated horizontal wind-wave strips!)
      this.drawSwayingWheatOverlay(rect);

      // 3. Spinning Illustrated Steel Windpump Rotor
      this.drawSpinningWindmillRotor(rect);

      // 4. Gliding Birds (day / dawn / dusk)
      if (night < 0.55) {
        ctx.save();
        ctx.strokeStyle = `rgba(38, 52, 68, ${(0.68 * (1 - night)).toFixed(2)})`;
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

      // 6. Cinematic Day-Night Color Grading (Multiply + Screen Atmosphere!)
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

      // 7. Soft Diagonal Sunbeams (day / dawn / dusk)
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

      // 8. Night Sky Stars, Shooting Stars & Crescent Moon
      if (night > 0.25) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < this.stars.length; i++) {
          const st = this.stars[i];
          const a = (night - 0.2) * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * 2.0 + st.phase)));
          ctx.fillStyle = `rgba(240, 246, 255, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Shooting stars
        ctx.lineCap = 'round';
        for (let i = 0; i < this.shootingStars.length; i++) {
          const ss = this.shootingStars[i];
          ctx.strokeStyle = `rgba(255, 250, 224, ${ss.alpha.toFixed(2)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(ss.x, ss.y);
          ctx.lineTo(ss.x - ss.vx * 0.08, ss.y - ss.vy * 0.08);
          ctx.stroke();
        }

        // Luminous crescent moon
        if (night > 0.55) {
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
        }
        ctx.restore();
      }

      // 9. Velvety Chimney Smoke (drawn after night grading so moonlit smoke stays softly visible!)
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

      // 10. Warm Glowing Farmhouse Windows at Dusk & Night!
      const lampStrength = Math.max(night * 0.95, grade.dusk * 0.72);
      if (lampStrength > 0.08) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < WINDOWS.length; i++) {
          const win = WINDOWS[i];
          const wx = rect.dx + win.rx * rect.dw;
          const wy = rect.dy + win.ry * rect.dh;
          const wr = win.r * rect.dw;
          const flicker = 0.94 + 0.06 * Math.sin(this.time * 3.1 + i * 1.7);

          const glow = ctx.createRadialGradient(wx, wy, 1, wx, wy, wr);
          glow.addColorStop(0, `rgba(255, 232, 145, ${(lampStrength * 0.85 * flicker).toFixed(3)})`);
          glow.addColorStop(0.35, `rgba(255, 185, 82, ${(lampStrength * 0.42 * flicker).toFixed(3)})`);
          glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(wx, wy, wr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 10. Floating Sunlit Pollen Motes & Butterflies (day) / Glowing Fireflies (night)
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

      // 11. Weather Overlays (Soft Rain or Falling Sakura Petals)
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

      // 12. Click golden sparkles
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

      // 13. Cinematic edge vignette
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

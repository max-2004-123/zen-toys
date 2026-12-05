// Pluvio — Multi-Layer Rainy Window Engine (Bokeh Scenes, Condensation Fog, Coalescing Raindrops, Wiper)
(function (global) {
  const SCENES = {
    tokyo: {
      label: '東京雨夜 · 窗畔漫思',
      skyTop: '#070b18',
      skyMid: '#121830',
      skyBottom: '#1c182c',
      fogColor: '180, 202, 226',
      bokehColors: [
        '255, 82, 128',   // neon magenta
        '76, 215, 255',   // cyan neon
        '255, 184, 92',   // warm sodium streetlamp
        '255, 70, 70',    // car taillight red
        '155, 130, 255',  // violet signage
        '255, 232, 175'   // headlight warm white
      ],
      hasTraffic: true
    },
    cafe: {
      label: '深夜咖啡 · 暖光微醺',
      skyTop: '#100a08',
      skyMid: '#211510',
      skyBottom: '#2d1c12',
      fogColor: '216, 198, 178',
      bokehColors: [
        '255, 182, 92',   // warm tungsten
        '255, 138, 66',   // amber lantern
        '255, 224, 158',  // cream pendant light
        '120, 210, 170',  // muted jade sign
        '245, 100, 72'    // cozy neon red-orange
      ],
      hasTraffic: true
    },
    forest: {
      label: '山林夜雨 · 靜謐木屋',
      skyTop: '#050c11',
      skyMid: '#0c1c22',
      skyBottom: '#102624',
      fogColor: '168, 204, 198',
      bokehColors: [
        '255, 200, 118',  // cabin lantern
        '120, 225, 195',  // misty moonlight teal
        '175, 220, 235',  // pale moon haze
        '255, 165, 90'    // warm hearth glow
      ],
      hasTraffic: false
    }
  };

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  class RainEngine {
    constructor(canvas, soundscape) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.soundscape = soundscape;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Offscreen layers
      this.bgCanvas = document.createElement('canvas');
      this.bgCtx = this.bgCanvas.getContext('2d');

      this.fogCanvas = document.createElement('canvas');
      this.fogCtx = this.fogCanvas.getContext('2d');

      this.sceneKey = 'tokyo';
      this.params = {
        rainIntensity: 0.6,
        windAngle: 15,      // degrees (-40 to 40)
        fogDensity: 0.58,
        autoRefog: true
      };

      this.drops = [];
      this.staticBeads = [];
      this.bokehOrbs = [];
      this.cars = [];
      this.fallingStreaks = [];

      this.time = 0;
      this.lightningAlpha = 0;
      this.nextAutoLightning = rand(14, 28);
      this.refogAccum = 0;

      // Wiper animation state
      this.wiper = {
        active: false,
        progress: 0, // 0 -> 1 (sweep left) -> 2 (return right)
        angle: -0.18,
        prevAngle: -0.18
      };

      this.resize();
      this.seedSceneEntities();
      this.fillFog(this.params.fogDensity);
      this.seedInitialDrops();
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      this.bgCanvas.width = this.width;
      this.bgCanvas.height = this.height;

      // Preserve existing fog proportionally when resizing
      const oldFog = document.createElement('canvas');
      oldFog.width = this.fogCanvas.width || 1;
      oldFog.height = this.fogCanvas.height || 1;
      if (this.fogCanvas.width > 0) {
        oldFog.getContext('2d').drawImage(this.fogCanvas, 0, 0);
      }

      this.fogCanvas.width = this.width;
      this.fogCanvas.height = this.height;
      if (oldFog.width > 1) {
        this.fogCtx.drawImage(oldFog, 0, 0, this.width, this.height);
      }

      this.renderStaticBackdrop();
      this.seedStaticBeads();
    }

    setScene(key) {
      if (!SCENES[key]) return;
      this.sceneKey = key;
      this.renderStaticBackdrop();
      this.seedSceneEntities();
      this.fillFog(this.params.fogDensity);
    }

    getScene() {
      return SCENES[this.sceneKey];
    }

    // Pre-render moody silhouetted cityscape / cafe / mountain horizon
    renderStaticBackdrop() {
      const ctx = this.bgCtx;
      const w = this.width;
      const h = this.height;
      const scene = this.getScene();

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, scene.skyTop);
      sky.addColorStop(0.55, scene.skyMid);
      sky.addColorStop(1, scene.skyBottom);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      if (this.sceneKey === 'tokyo') {
        // Soft horizon glow
        const glow = ctx.createRadialGradient(w * 0.5, h * 0.72, 20, w * 0.5, h * 0.72, w * 0.65);
        glow.addColorStop(0, 'rgba(92, 58, 128, 0.34)');
        glow.addColorStop(0.6, 'rgba(30, 56, 98, 0.16)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        // Distant blurred skyscraper silhouettes
        ctx.save();
        ctx.filter = 'blur(4px)';
        let x = -20;
        while (x < w + 40) {
          const bw = rand(46, 118);
          const bh = rand(h * 0.28, h * 0.66);
          const by = h - bh;
          ctx.fillStyle = `rgba(${Math.floor(rand(10, 20))}, ${Math.floor(rand(14, 26))}, ${Math.floor(rand(28, 44))}, 0.88)`;
          ctx.fillRect(x, by, bw, bh);

          // Tiny glowing office windows
          const cols = Math.floor(bw / 14);
          const rows = Math.floor(bh / 18);
          for (let r = 1; r < rows - 2; r++) {
            for (let c = 1; c < cols; c++) {
              if (Math.random() < 0.24) {
                const warm = Math.random() < 0.7;
                ctx.fillStyle = warm
                  ? `rgba(255, ${Math.floor(rand(195, 235))}, 145, ${rand(0.25, 0.75)})`
                  : `rgba(110, 225, 255, ${rand(0.22, 0.65)})`;
                ctx.fillRect(x + c * 12, by + r * 16, 5, 7);
              }
            }
          }
          x += bw - rand(4, 16);
        }
        ctx.restore();
      } else if (this.sceneKey === 'cafe') {
        // Warm cozy street & golden interior glow
        const warmGlow = ctx.createRadialGradient(w * 0.35, h * 0.62, 30, w * 0.45, h * 0.62, w * 0.68);
        warmGlow.addColorStop(0, 'rgba(255, 162, 72, 0.35)');
        warmGlow.addColorStop(0.55, 'rgba(145, 72, 32, 0.16)');
        warmGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = warmGlow;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.filter = 'blur(7px)';
        // Distant café windows & warm awnings across the street
        for (let i = 0; i < 6; i++) {
          const wx = (i / 6) * w + rand(-20, 20);
          const ww = rand(90, 150);
          const wh = rand(110, 190);
          const wy = h * 0.52 + rand(-30, 40);
          ctx.fillStyle = 'rgba(255, 180, 95, 0.26)';
          ctx.fillRect(wx, wy, ww, wh);
        }
        ctx.restore();
      } else {
        // Misty forest mountains & soft moonlit haze
        const moonGlow = ctx.createRadialGradient(w * 0.72, h * 0.24, 12, w * 0.72, h * 0.24, w * 0.42);
        moonGlow.addColorStop(0, 'rgba(175, 225, 225, 0.25)');
        moonGlow.addColorStop(0.5, 'rgba(65, 120, 130, 0.1)');
        moonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = moonGlow;
        ctx.fillRect(0, 0, w, h);

        // Layered misty mountain ridges
        ctx.save();
        ctx.filter = 'blur(5px)';
        const layers = [
          { yBase: h * 0.56, amp: 55, color: 'rgba(12, 30, 34, 0.75)' },
          { yBase: h * 0.70, amp: 45, color: 'rgba(8, 22, 24, 0.88)' },
          { yBase: h * 0.84, amp: 32, color: 'rgba(5, 14, 16, 0.95)' }
        ];
        layers.forEach((L, idx) => {
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let px = 0; px <= w; px += 24) {
            const ny = L.yBase + Math.sin(px * 0.005 + idx * 2.1) * L.amp + Math.cos(px * 0.013 - idx) * (L.amp * 0.4);
            ctx.lineTo(px, ny);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fillStyle = L.color;
          ctx.fill();
        });
        ctx.restore();
      }

      // Wet street / lower reflection band
      const ground = ctx.createLinearGradient(0, h * 0.74, 0, h);
      ground.addColorStop(0, 'rgba(0, 0, 0, 0)');
      ground.addColorStop(1, 'rgba(4, 6, 12, 0.72)');
      ctx.fillStyle = ground;
      ctx.fillRect(0, h * 0.74, w, h * 0.26);
    }

    seedSceneEntities() {
      const scene = this.getScene();
      this.bokehOrbs = [];
      const orbCount = this.sceneKey === 'forest' ? 16 : 36;
      for (let i = 0; i < orbCount; i++) {
        this.bokehOrbs.push({
          x: rand(0, this.width),
          y: rand(this.height * 0.18, this.height * 0.92),
          r: rand(18, 62),
          color: scene.bokehColors[Math.floor(Math.random() * scene.bokehColors.length)],
          alpha: rand(0.12, 0.36),
          pulsePhase: rand(0, Math.PI * 2),
          pulseSpeed: rand(0.3, 1.1)
        });
      }

      this.cars = [];
      if (scene.hasTraffic) {
        for (let i = 0; i < 8; i++) {
          const dir = Math.random() < 0.5 ? 1 : -1;
          this.cars.push({
            x: rand(0, this.width),
            y: rand(this.height * 0.72, this.height * 0.9),
            speed: rand(0.35, 1.15) * dir,
            r: rand(22, 42),
            color: dir > 0 ? '255, 224, 168' : '255, 68, 82'
          });
        }
      }

      this.fallingStreaks = [];
      for (let i = 0; i < 75; i++) {
        this.fallingStreaks.push({
          x: rand(0, this.width),
          y: rand(0, this.height),
          len: rand(14, 34),
          speed: rand(9, 17),
          alpha: rand(0.06, 0.18)
        });
      }
    }

    seedStaticBeads() {
      this.staticBeads = [];
      const count = Math.min(260, Math.floor((this.width * this.height) / 4800));
      for (let i = 0; i < count; i++) {
        this.staticBeads.push({
          x: rand(0, this.width),
          y: rand(0, this.height),
          r: rand(0.8, 2.2),
          alpha: rand(0.18, 0.48)
        });
      }
    }

    seedInitialDrops() {
      this.drops = [];
      for (let i = 0; i < 65; i++) {
        this.spawnDrop(rand(0, this.width), rand(0, this.height), rand(2.2, 6.2));
      }
    }

    fillFog(density) {
      const ctx = this.fogCtx;
      const scene = this.getScene();
      ctx.clearRect(0, 0, this.width, this.height);
      if (density <= 0.01) return;

      // Subtle vignette condensation (slightly thicker near edges)
      const grad = ctx.createRadialGradient(
        this.width * 0.5, this.height * 0.5, Math.min(this.width, this.height) * 0.15,
        this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.75
      );
      grad.addColorStop(0, `rgba(${scene.fogColor}, ${(density * 0.42).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${scene.fogColor}, ${(density * 0.72).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    wipeFog(x, y, radius = 38) {
      const ctx = this.fogCtx;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      const grad = ctx.createRadialGradient(x, y, radius * 0.15, x, y, radius);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
      grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.45)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Also brush away drops under finger
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        if (Math.hypot(d.x - x, d.y - y) < radius * 0.85) {
          this.drops.splice(i, 1);
        }
      }
    }

    spawnDrop(x, y, r = null) {
      if (this.drops.length > 260) return;
      const scene = this.getScene();
      const tint = scene.bokehColors[Math.floor(Math.random() * scene.bokehColors.length)];
      this.drops.push({
        x,
        y,
        r: r || rand(2.0, 5.2),
        vy: 0,
        vx: 0,
        wobblePhase: rand(0, Math.PI * 2),
        trailTimer: 0,
        tint
      });
    }

    triggerLightning() {
      this.lightningAlpha = 0.85;
      if (this.soundscape) {
        this.soundscape.playThunder(rand(0.7, 1.5));
      }
    }

    triggerWiper() {
      if (this.wiper.active) return;
      this.wiper.active = true;
      this.wiper.progress = 0;
      this.wiper.angle = -0.18;
      this.wiper.prevAngle = -0.18;
      if (this.soundscape) this.soundscape.playWiperSwoosh();
    }

    clearWiperSector(fromAngle, toAngle) {
      const pivotX = this.width * 0.5;
      const pivotY = this.height + 24;
      const innerR = 48;
      const outerR = Math.hypot(this.width * 0.56, this.height * 0.98);
      const aMin = Math.min(fromAngle, toAngle) - 0.03;
      const aMax = Math.max(fromAngle, toAngle) + 0.03;

      // Erase continuous annular sector between prevAngle and currAngle (no radial gaps!)
      const ctx = this.fogCtx;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.98)';
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, outerR, aMin, aMax, false);
      ctx.arc(pivotX, pivotY, innerR, aMax, aMin, true);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Clear all drops inside the swept sector
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        const px = d.x - pivotX;
        const py = d.y - pivotY;
        const dist = Math.hypot(px, py);
        if (dist >= innerR && dist <= outerR) {
          const ang = Math.atan2(py, px);
          if (ang >= aMin && ang <= aMax) {
            this.drops.splice(i, 1);
          }
        }
      }
    }

    update(dt) {
      const dtScale = clamp(dt / 16.6667, 0.4, 2.0);
      this.time += 0.016 * dtScale;

      const windRad = (this.params.windAngle * Math.PI) / 180;
      const windPush = Math.sin(windRad);

      // Lightning decay & occasional auto-lightning
      if (this.lightningAlpha > 0) {
        this.lightningAlpha = Math.max(0, this.lightningAlpha - 0.045 * dtScale);
      }
      this.nextAutoLightning -= dt / 1000;
      if (this.nextAutoLightning <= 0) {
        if (this.params.rainIntensity > 0.45 && Math.random() < 0.65) {
          this.triggerLightning();
        }
        this.nextAutoLightning = rand(18, 38);
      }

      // Gentle auto-refogging over time
      if (this.params.autoRefog && this.params.fogDensity > 0.05) {
        this.refogAccum += dt;
        if (this.refogAccum > 220) {
          this.refogAccum = 0;
          const scene = this.getScene();
          this.fogCtx.fillStyle = `rgba(${scene.fogColor}, ${(0.008 * this.params.fogDensity).toFixed(4)})`;
          this.fogCtx.fillRect(0, 0, this.width, this.height);
        }
      }

      // Update moving distant traffic lights
      for (let i = 0; i < this.cars.length; i++) {
        const c = this.cars[i];
        c.x += c.speed * dtScale;
        if (c.speed > 0 && c.x > this.width + 80) c.x = -80;
        if (c.speed < 0 && c.x < -80) c.x = this.width + 80;
      }

      // Update background falling rain streaks
      const streakSpeedMult = 0.65 + this.params.rainIntensity * 0.9;
      for (let i = 0; i < this.fallingStreaks.length; i++) {
        const s = this.fallingStreaks[i];
        s.y += s.speed * streakSpeedMult * dtScale;
        s.x += windPush * s.speed * 0.45 * dtScale;
        if (s.y > this.height + 40) {
          s.y = -30;
          s.x = rand(-80, this.width + 80);
        }
      }

      // Spawn new raindrops based on intensity
      const spawnChance = 0.14 + this.params.rainIntensity * 0.72;
      if (Math.random() < spawnChance * dtScale) {
        this.spawnDrop(rand(0, this.width), rand(-10, this.height * 0.92), rand(1.8, 4.4));
      }
      if (this.params.rainIntensity > 0.65 && Math.random() < 0.3 * dtScale) {
        this.spawnDrop(rand(0, this.width), rand(-10, this.height * 0.6), rand(2.5, 5.6));
      }

      // Update raindrops physics & coalescence
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];

        // Slow moisture growth
        d.r += 0.0018 * this.params.rainIntensity * dtScale;

        // Gravity overcomes surface tension above threshold
        if (d.r > 3.6) {
          const gravity = (d.r - 3.3) * 0.095;
          d.vy = Math.min(d.r * 1.15, d.vy + gravity * dtScale);
          d.wobblePhase += 0.15 * dtScale;
          d.vx = windPush * (d.vy * 0.35) + Math.sin(d.wobblePhase) * 0.35;

          // Stick-slip hesitation
          if (Math.random() < 0.03) d.vy *= 0.45;

          const prevX = d.x;
          const prevY = d.y;
          d.x += d.vx * dtScale;
          d.y += d.vy * dtScale;

          // Carve continuous crystal-clear wet streak through the fog
          if (d.vy > 0.45) {
            this.fogCtx.save();
            this.fogCtx.globalCompositeOperation = 'destination-out';
            this.fogCtx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
            this.fogCtx.lineWidth = d.r * 1.85;
            this.fogCtx.lineCap = 'round';
            this.fogCtx.beginPath();
            this.fogCtx.moveTo(prevX, prevY);
            this.fogCtx.lineTo(d.x, d.y);
            this.fogCtx.stroke();
            this.fogCtx.restore();

            // Leave tiny trailing micro-droplet
            d.trailTimer += d.vy * dtScale;
            if (d.trailTimer > 22 && d.r > 4.2 && this.drops.length < 250) {
              d.trailTimer = 0;
              d.r *= 0.975;
              this.drops.push({
                x: d.x + rand(-1.5, 1.5),
                y: d.y - d.r * 1.2,
                r: rand(1.1, 2.1),
                vy: 0,
                vx: 0,
                wobblePhase: rand(0, Math.PI * 2),
                trailTimer: 0,
                tint: d.tint
              });
            }
          }
        }

        // Coalesce with nearby drops
        if (d.vy > 0.25) {
          for (let j = i - 1; j >= 0; j--) {
            const other = this.drops[j];
            const dist = Math.hypot(d.x - other.x, d.y - other.y);
            if (dist < (d.r + other.r) * 0.85) {
              d.r = Math.min(11.5, Math.hypot(d.r, other.r * 0.82));
              d.vy += 0.25;
              this.drops.splice(j, 1);
              i--;
            }
          }
        }

        if (d.y > this.height + 24 || d.x < -30 || d.x > this.width + 30) {
          this.drops.splice(i, 1);
        }
      }

      // Wiper animation
      if (this.wiper.active) {
        this.wiper.progress += 0.032 * dtScale;
        if (this.wiper.progress >= 2) {
          this.wiper.active = false;
          this.wiper.progress = 0;
        } else {
          // Smooth easing arc from right (-0.18 rad) to left (-PI + 0.18 rad) and back
          const t = this.wiper.progress <= 1 ? this.wiper.progress : 2 - this.wiper.progress;
          const eased = 0.5 - 0.5 * Math.cos(t * Math.PI);
          const startAng = -0.18;
          const endAng = -Math.PI + 0.18;
          this.wiper.prevAngle = this.wiper.angle;
          this.wiper.angle = startAng + (endAng - startAng) * eased;
          this.clearWiperSector(this.wiper.prevAngle, this.wiper.angle);
        }
      }
    }

    drawBokeh() {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (let i = 0; i < this.bokehOrbs.length; i++) {
        const o = this.bokehOrbs[i];
        const a = o.alpha * (0.78 + 0.22 * Math.sin(this.time * o.pulseSpeed + o.pulsePhase));
        const grad = ctx.createRadialGradient(o.x, o.y, o.r * 0.1, o.x, o.y, o.r);
        grad.addColorStop(0, `rgba(${o.color}, ${(a * 0.95).toFixed(3)})`);
        grad.addColorStop(0.72, `rgba(${o.color}, ${(a * 0.45).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${o.color}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Moving car headlights / taillights
      for (let i = 0; i < this.cars.length; i++) {
        const c = this.cars[i];
        const grad = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, c.r);
        grad.addColorStop(0, `rgba(${c.color}, 0.58)`);
        grad.addColorStop(0.55, `rgba(${c.color}, 0.22)`);
        grad.addColorStop(1, `rgba(${c.color}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawFallingStreaks() {
      const ctx = this.ctx;
      const windRad = (this.params.windAngle * Math.PI) / 180;
      const dx = Math.sin(windRad);
      const activeCount = Math.floor(this.fallingStreaks.length * (0.3 + this.params.rainIntensity * 0.7));

      ctx.save();
      ctx.strokeStyle = 'rgba(205, 228, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < activeCount; i++) {
        const s = this.fallingStreaks[i];
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + dx * s.len * 0.45, s.y + s.len);
      }
      ctx.stroke();
      ctx.restore();
    }

    drawDrops() {
      const ctx = this.ctx;
      ctx.save();

      // Tiny static micro-beads on glass
      for (let i = 0; i < this.staticBeads.length; i++) {
        const b = this.staticBeads[i];
        ctx.fillStyle = `rgba(215, 232, 255, ${b.alpha})`;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dynamic refractive raindrops
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        const rx = d.r;
        const ry = d.r * (1 + Math.min(0.45, d.vy * 0.08));

        // Subtle drop shadow underneath
        ctx.fillStyle = 'rgba(0, 4, 12, 0.34)';
        ctx.beginPath();
        ctx.ellipse(d.x + 1, d.y + 2, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
        ctx.fill();

        // Glassy body with scene-tinted internal refraction
        const bodyGrad = ctx.createRadialGradient(
          d.x - rx * 0.25, d.y - ry * 0.35, rx * 0.1,
          d.x, d.y, ry
        );
        bodyGrad.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
        bodyGrad.addColorStop(0.55, `rgba(${d.tint}, 0.28)`);
        bodyGrad.addColorStop(1, 'rgba(15, 24, 42, 0.48)');

        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bottom caustic rim highlight (makes drops pop like real glass!)
        ctx.strokeStyle = `rgba(${d.tint}, 0.72)`;
        ctx.lineWidth = Math.max(0.9, d.r * 0.16);
        ctx.beginPath();
        ctx.arc(d.x, d.y + ry * 0.08, rx * 0.82, 0.22 * Math.PI, 0.78 * Math.PI);
        ctx.stroke();

        // Crisp upper-left specular glint
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(d.x - rx * 0.32, d.y - ry * 0.32, Math.max(0.7, d.r * 0.2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawWiper() {
      if (!this.wiper.active) return;
      const ctx = this.ctx;
      const pivotX = this.width * 0.5;
      const pivotY = this.height + 24;
      const bladeLen = Math.hypot(this.width * 0.55, this.height * 0.95);
      const dx = Math.cos(this.wiper.angle);
      const dy = Math.sin(this.wiper.angle);

      ctx.save();
      ctx.strokeStyle = 'rgba(14, 18, 26, 0.88)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(pivotX + dx * bladeLen, pivotY + dy * bladeLen);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(140, 175, 210, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pivotX + dx * 60, pivotY + dy * 60);
      ctx.lineTo(pivotX + dx * bladeLen, pivotY + dy * bladeLen);
      ctx.stroke();
      ctx.restore();
    }

    render() {
      const ctx = this.ctx;

      // 1. Static blurred cityscape/forest backdrop
      ctx.drawImage(this.bgCanvas, 0, 0, this.width, this.height);

      // 2. Live shimmering bokeh & passing car lights
      this.drawBokeh();

      // 3. Distant lightning flash illuminating the sky
      if (this.lightningAlpha > 0.01) {
        const flashGrad = ctx.createLinearGradient(0, 0, 0, this.height * 0.7);
        flashGrad.addColorStop(0, `rgba(210, 232, 255, ${(this.lightningAlpha * 0.55).toFixed(3)})`);
        flashGrad.addColorStop(1, 'rgba(210, 232, 255, 0)');
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, this.width, this.height);
      }

      // 4. Falling rain streaks outside the window
      this.drawFallingStreaks();

      // 5. Condensation fog layer (with finger wipes & raindrop streaks carved out!)
      ctx.drawImage(this.fogCanvas, 0, 0, this.width, this.height);

      // 6. Refractive raindrops on glass
      this.drawDrops();

      // 7. Wiper blade if active
      this.drawWiper();

      // 8. Soft cozy window-frame vignette
      const vig = ctx.createRadialGradient(
        this.width * 0.5, this.height * 0.5, Math.min(this.width, this.height) * 0.35,
        this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.78
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(2, 4, 10, 0.52)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  global.RainEngine = RainEngine;
  global.RAIN_SCENES = SCENES;
})(window);

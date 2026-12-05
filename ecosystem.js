// Aetherium — Interactive Boids Ecosystem Engine
(function (global) {
  const THEMES = {
    abyss: {
      name: '深海秘境 · 生物發光生態箱',
      bgTop: '#041224',
      bgBottom: '#020611',
      trailFade: 'rgba(3, 10, 22, 0.22)',
      boidsPalette: [
        { body: '#4ef2ff', fin: 'rgba(78, 242, 255, 0.42)', glow: '#38e8ff' },
        { body: '#58b4ff', fin: 'rgba(88, 180, 255, 0.4)', glow: '#40a0ff' },
        { body: '#7bffd4', fin: 'rgba(123, 255, 212, 0.38)', glow: '#45f5be' },
        { body: '#b388ff', fin: 'rgba(179, 136, 255, 0.36)', glow: '#a470ff' }
      ],
      predatorColor: { body: '#ff4b7d', fin: 'rgba(255, 75, 125, 0.45)', eye: '#fff3b0' },
      foodColor: '#ffe07d',
      obstacleFill: 'rgba(28, 72, 105, 0.72)',
      obstacleStroke: 'rgba(92, 225, 255, 0.45)',
      rippleColor: 'rgba(100, 235, 255, ',
      vortexColor: 'rgba(82, 240, 255, ',
      attractColor: 'rgba(125, 255, 220, '
    },
    koi: {
      name: '錦鯉禪池 · 靜謐水景生態箱',
      bgTop: '#0d2622',
      bgBottom: '#061514',
      trailFade: 'rgba(8, 26, 24, 0.28)',
      boidsPalette: [
        { body: '#ff6a33', fin: 'rgba(255, 165, 110, 0.5)', spot: '#fff4e6', glow: null },
        { body: '#fff5e8', fin: 'rgba(255, 245, 232, 0.48)', spot: '#e84a27', glow: null },
        { body: '#ffba42', fin: 'rgba(255, 210, 115, 0.48)', spot: '#fff8dc', glow: null },
        { body: '#f2573d', fin: 'rgba(255, 140, 105, 0.45)', spot: '#222222', glow: null }
      ],
      predatorColor: { body: '#27383a', fin: 'rgba(80, 110, 112, 0.5)', eye: '#ffaa44' },
      foodColor: '#f5d487',
      obstacleFill: 'rgba(42, 54, 52, 0.85)',
      obstacleStroke: 'rgba(130, 165, 145, 0.4)',
      rippleColor: 'rgba(210, 245, 235, ',
      vortexColor: 'rgba(190, 240, 225, ',
      attractColor: 'rgba(255, 210, 130, '
    },
    cosmos: {
      name: '星際螢光 · 銀河群體生態箱',
      bgTop: '#120826',
      bgBottom: '#05020d',
      trailFade: 'rgba(9, 4, 22, 0.16)',
      boidsPalette: [
        { body: '#d89eff', fin: 'rgba(216, 158, 255, 0.4)', glow: '#c87dff' },
        { body: '#7be3ff', fin: 'rgba(123, 227, 255, 0.4)', glow: '#5ad4ff' },
        { body: '#ff96d5', fin: 'rgba(255, 150, 213, 0.38)', glow: '#ff78c8' },
        { body: '#ffe082', fin: 'rgba(255, 224, 130, 0.38)', glow: '#ffd257' }
      ],
      predatorColor: { body: '#ff7b3a', fin: 'rgba(255, 123, 58, 0.45)', eye: '#ffffff' },
      foodColor: '#9effd8',
      obstacleFill: 'rgba(48, 28, 78, 0.72)',
      obstacleStroke: 'rgba(205, 155, 255, 0.5)',
      rippleColor: 'rgba(210, 160, 255, ',
      vortexColor: 'rgba(195, 140, 255, ',
      attractColor: 'rgba(255, 220, 140, '
    }
  };

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  class Boid {
    constructor(x, y, paletteCount) {
      this.x = x;
      this.y = y;
      const angle = rand(0, Math.PI * 2);
      const spd = rand(1.8, 3.2);
      this.vx = Math.cos(angle) * spd;
      this.vy = Math.sin(angle) * spd;
      this.ax = 0;
      this.ay = 0;

      this.size = rand(0.82, 1.24);
      this.paletteIdx = Math.floor(Math.random() * paletteCount);
      this.phase = rand(0, Math.PI * 2);
      this.fedGlow = 0;

      // Multi-segment articulated spine for lifelike swimming motion
      this.segments = [];
      const segCount = 6;
      const segLen = 4.6 * this.size;
      for (let i = 0; i < segCount; i++) {
        this.segments.push({
          x: x - Math.cos(angle) * segLen * i,
          y: y - Math.sin(angle) * segLen * i
        });
      }
    }

    updateSpine(dtScale) {
      const segLen = 4.4 * this.size;
      const speed = Math.hypot(this.vx, this.vy);
      this.phase += (0.14 + speed * 0.055) * dtScale;

      this.segments[0].x = this.x;
      this.segments[0].y = this.y;

      for (let i = 1; i < this.segments.length; i++) {
        const prev = this.segments[i - 1];
        const curr = this.segments[i];
        let dx = curr.x - prev.x;
        let dy = curr.y - prev.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        dx /= dist;
        dy /= dist;

        // Subtle tail undulation perpendicular to spine
        const wiggle = Math.sin(this.phase - i * 0.72) * (0.045 * i);
        const wx = -dy * wiggle;
        const wy = dx * wiggle;

        curr.x = prev.x + (dx + wx) * segLen;
        curr.y = prev.y + (dy + wy) * segLen;
      }
    }
  }

  class Predator {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      const angle = rand(0, Math.PI * 2);
      this.vx = Math.cos(angle) * 2.4;
      this.vy = Math.sin(angle) * 2.4;
      this.ax = 0;
      this.ay = 0;
      this.size = 2.05;
      this.phase = rand(0, Math.PI * 2);
      this.segments = [];
      for (let i = 0; i < 9; i++) {
        this.segments.push({
          x: x - Math.cos(angle) * 7.5 * i,
          y: y - Math.sin(angle) * 7.5 * i
        });
      }
    }

    updateSpine(dtScale) {
      const segLen = 7.4;
      const speed = Math.hypot(this.vx, this.vy);
      this.phase += (0.11 + speed * 0.04) * dtScale;

      this.segments[0].x = this.x;
      this.segments[0].y = this.y;

      for (let i = 1; i < this.segments.length; i++) {
        const prev = this.segments[i - 1];
        const curr = this.segments[i];
        let dx = curr.x - prev.x;
        let dy = curr.y - prev.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        dx /= dist;
        dy /= dist;

        const wiggle = Math.sin(this.phase - i * 0.58) * (0.032 * i);
        curr.x = prev.x + (dx - dy * wiggle) * segLen;
        curr.y = prev.y + (dy + dx * wiggle) * segLen;
      }
    }
  }

  class Ecosystem {
    constructor(canvas, audio) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.audio = audio;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.themeKey = 'abyss';
      this.params = {
        count: 220,
        separation: 1.5,
        alignment: 1.1,
        cohesion: 1.0,
        perception: 68,
        maxSpeed: 3.4,
        predators: 1,
        trails: true
      };

      this.boids = [];
      this.predators = [];
      this.foods = [];
      this.obstacles = [];
      this.ripples = [];
      this.sparkles = [];
      this.ambientDust = [];
      this.lilyPads = [];
      this.time = 0;

      // Pointer interaction state
      this.pointer = {
        active: false,
        x: 0,
        y: 0,
        tool: 'feed',
        vortexAngle: 0
      };

      this.resize();
      this.initAmbient();
      this.syncBoidCount();
      this.syncPredatorCount();
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.initLilyPads();
    }

    initAmbient() {
      this.ambientDust = [];
      for (let i = 0; i < 85; i++) {
        this.ambientDust.push({
          x: rand(0, this.width),
          y: rand(0, this.height),
          r: rand(0.7, 2.2),
          vx: rand(-0.18, 0.18),
          vy: rand(-0.22, -0.04),
          alpha: rand(0.18, 0.65),
          twinkle: rand(0, Math.PI * 2)
        });
      }
      this.initLilyPads();
    }

    initLilyPads() {
      this.lilyPads = [];
      const padCount = Math.max(5, Math.min(9, Math.floor(this.width / 220)));
      for (let i = 0; i < padCount; i++) {
        const edge = i % 4;
        let placed = null;
        for (let attempt = 0; attempt < 25; attempt++) {
          let x, y;
          if (edge === 0) { x = rand(46, this.width * 0.28); y = rand(46, this.height * 0.35); }
          else if (edge === 1) { x = rand(this.width * 0.72, this.width - 46); y = rand(46, this.height * 0.38); }
          else if (edge === 2) { x = rand(46, this.width * 0.3); y = rand(this.height * 0.65, this.height - 46); }
          else { x = rand(this.width * 0.7, this.width - 46); y = rand(this.height * 0.62, this.height - 46); }
          const r = rand(26, 46);
          const overlaps = this.lilyPads.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r + 14);
          if (!overlaps) {
            placed = {
              x,
              y,
              r,
              notch: rand(0, Math.PI * 2),
              driftPhase: rand(0, Math.PI * 2),
              hasFlower: Math.random() < 0.42
            };
            break;
          }
        }
        if (placed) this.lilyPads.push(placed);
      }
    }

    setTheme(key) {
      if (!THEMES[key]) return;
      this.themeKey = key;
      if (this.audio) this.audio.setTheme(key);
      // Clear canvas cleanly on theme switch
      this.drawBackground(true);
    }

    getTheme() {
      return THEMES[this.themeKey];
    }

    syncBoidCount() {
      const target = this.params.count;
      const paletteLen = this.getTheme().boidsPalette.length;
      while (this.boids.length < target) {
        this.boids.push(
          new Boid(rand(60, this.width - 60), rand(60, this.height - 60), paletteLen)
        );
      }
      if (this.boids.length > target) {
        this.boids.length = target;
      }
    }

    syncPredatorCount() {
      const target = this.params.predators;
      while (this.predators.length < target) {
        this.predators.push(
          new Predator(rand(100, this.width - 100), rand(100, this.height - 100))
        );
      }
      if (this.predators.length > target) {
        this.predators.length = target;
      }
    }

    addFood(x, y) {
      if (this.foods.length > 90) this.foods.shift();
      this.foods.push({
        x: x + rand(-8, 8),
        y: y + rand(-8, 8),
        vx: rand(-0.25, 0.25),
        vy: rand(-0.25, 0.25),
        r: rand(3.2, 4.8),
        life: 1,
        pulse: rand(0, Math.PI * 2)
      });
      this.addRipple(x, y, 26, 0.4);
    }

    addObstacle(x, y) {
      // Avoid stacking obstacles too closely
      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        if (Math.hypot(o.x - x, o.y - y) < 22) return;
      }
      if (this.obstacles.length > 120) this.obstacles.shift();
      this.obstacles.push({
        x,
        y,
        r: rand(16, 26),
        seed: rand(0, Math.PI * 2)
      });
    }

    eraseObstacleNear(x, y) {
      this.obstacles = this.obstacles.filter((o) => Math.hypot(o.x - x, o.y - y) > o.r + 22);
    }

    addRipple(x, y, maxR = 120, strength = 1) {
      this.ripples.push({
        x,
        y,
        r: 6,
        maxR,
        alpha: 0.7 * strength
      });
    }

    triggerScatter(x, y) {
      this.addRipple(x, y, 190, 1.15);
      this.addRipple(x, y, 130, 0.8);
      if (this.audio) this.audio.playRipple();

      const radius = 210;
      for (let i = 0; i < this.boids.length; i++) {
        const b = this.boids[i];
        const dx = b.x - x;
        const dy = b.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.1 && dist < radius) {
          const force = (1 - dist / radius) * 5.2;
          b.vx += (dx / dist) * force;
          b.vy += (dy / dist) * force;
        }
      }
    }

    spawnSparkles(x, y, color, count = 7) {
      for (let i = 0; i < count; i++) {
        const a = rand(0, Math.PI * 2);
        const s = rand(0.6, 2.4);
        this.sparkles.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          r: rand(1.2, 2.8),
          alpha: 1,
          color
        });
      }
    }

    // Build spatial hash grid for fast neighbor queries
    buildGrid() {
      const cellSize = Math.max(36, this.params.perception);
      const grid = new Map();
      for (let i = 0; i < this.boids.length; i++) {
        const b = this.boids[i];
        const cx = Math.floor(b.x / cellSize);
        const cy = Math.floor(b.y / cellSize);
        const key = `${cx},${cy}`;
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(b);
      }
      return { grid, cellSize };
    }

    update(dt) {
      const dtScale = clamp(dt / 16.6667, 0.4, 2.0);
      this.time += 0.016 * dtScale;

      const { grid, cellSize } = this.buildGrid();
      const perc = this.params.perception;
      const percSq = perc * perc;
      const sepDist = Math.max(20, perc * 0.42);
      const sepDistSq = sepDist * sepDist;
      const maxSpeed = this.params.maxSpeed;
      const maxForce = 0.14 * (maxSpeed / 3.2);

      // Update food gentle drift
      for (let i = this.foods.length - 1; i >= 0; i--) {
        const f = this.foods[i];
        f.x += f.vx * dtScale;
        f.y += f.vy * dtScale;
        f.vx *= 0.992;
        f.vy *= 0.992;
        f.pulse += 0.08 * dtScale;
        if (f.x < 12 || f.x > this.width - 12) f.vx *= -1;
        if (f.y < 12 || f.y > this.height - 12) f.vy *= -1;
      }

      // Update boids
      for (let i = 0; i < this.boids.length; i++) {
        const b = this.boids[i];
        b.ax = 0;
        b.ay = 0;
        if (b.fedGlow > 0) b.fedGlow = Math.max(0, b.fedGlow - 0.025 * dtScale);

        let sepX = 0, sepY = 0, sepCount = 0;
        let aliX = 0, aliY = 0, aliCount = 0;
        let cohX = 0, cohY = 0, cohCount = 0;

        const cx = Math.floor(b.x / cellSize);
        const cy = Math.floor(b.y / cellSize);

        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const bucket = grid.get(`${cx + ox},${cy + oy}`);
            if (!bucket) continue;
            for (let j = 0; j < bucket.length; j++) {
              const other = bucket[j];
              if (other === b) continue;
              const dx = other.x - b.x;
              const dy = other.y - b.y;
              const dSq = dx * dx + dy * dy;
              if (dSq > 0.0001 && dSq < percSq) {
                aliX += other.vx;
                aliY += other.vy;
                aliCount++;

                cohX += other.x;
                cohY += other.y;
                cohCount++;

                if (dSq < sepDistSq) {
                  const inv = 1 / Math.sqrt(dSq);
                  sepX -= dx * inv * inv;
                  sepY -= dy * inv * inv;
                  sepCount++;
                }
              }
            }
          }
        }

        if (sepCount > 0) {
          const mag = Math.hypot(sepX, sepY) || 1;
          b.ax += ((sepX / mag) * maxSpeed - b.vx) * 0.055 * this.params.separation;
          b.ay += ((sepY / mag) * maxSpeed - b.vy) * 0.055 * this.params.separation;
        }

        if (aliCount > 0) {
          aliX /= aliCount;
          aliY /= aliCount;
          const mag = Math.hypot(aliX, aliY) || 1;
          b.ax += ((aliX / mag) * maxSpeed - b.vx) * 0.045 * this.params.alignment;
          b.ay += ((aliY / mag) * maxSpeed - b.vy) * 0.045 * this.params.alignment;
        }

        if (cohCount > 0) {
          cohX = cohX / cohCount - b.x;
          cohY = cohY / cohCount - b.y;
          const mag = Math.hypot(cohX, cohY) || 1;
          b.ax += ((cohX / mag) * maxSpeed - b.vx) * 0.036 * this.params.cohesion;
          b.ay += ((cohY / mag) * maxSpeed - b.vy) * 0.036 * this.params.cohesion;
        }

        // Subtle organic wander
        b.ax += Math.cos(this.time * 1.4 + b.phase * 0.3) * 0.015;
        b.ay += Math.sin(this.time * 1.2 + b.phase * 0.3) * 0.015;

        // Food seeking
        if (this.foods.length > 0) {
          let nearest = null;
          let nearestDist = 230;
          let nearestIdx = -1;
          for (let fIdx = 0; fIdx < this.foods.length; fIdx++) {
            const f = this.foods[fIdx];
            const d = Math.hypot(f.x - b.x, f.y - b.y);
            if (d < nearestDist) {
              nearestDist = d;
              nearest = f;
              nearestIdx = fIdx;
            }
          }
          if (nearest) {
            if (nearestDist < 12) {
              this.foods.splice(nearestIdx, 1);
              b.fedGlow = 1;
              b.size = Math.min(1.42, b.size + 0.025);
              this.spawnSparkles(nearest.x, nearest.y, this.getTheme().foodColor, 8);
              if (this.audio) this.audio.playChime(0.65);
            } else {
              const dx = (nearest.x - b.x) / nearestDist;
              const dy = (nearest.y - b.y) / nearestDist;
              b.ax += dx * 0.24;
              b.ay += dy * 0.24;
            }
          }
        }

        // Predator evasion
        for (let pIdx = 0; pIdx < this.predators.length; pIdx++) {
          const p = this.predators[pIdx];
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.1 && d < 145) {
            const flee = (1 - d / 145) * 0.72;
            b.ax += (dx / d) * flee;
            b.ay += (dy / d) * flee;
          }
        }

        // Obstacle avoidance
        for (let oIdx = 0; oIdx < this.obstacles.length; oIdx++) {
          const o = this.obstacles[oIdx];
          const dx = b.x - o.x;
          const dy = b.y - o.y;
          const d = Math.hypot(dx, dy);
          const avoidR = o.r + 42;
          if (d > 0.1 && d < avoidR) {
            const push = (1 - d / avoidR) * 0.78;
            b.ax += (dx / d) * push;
            b.ay += (dy / d) * push;
          }
        }

        // Pointer tools (Attract / Vortex)
        if (this.pointer.active) {
          const dx = this.pointer.x - b.x;
          const dy = this.pointer.y - b.y;
          const d = Math.hypot(dx, dy);
          if (this.pointer.tool === 'attract' && d > 14 && d < 320) {
            const pull = (1 - d / 320) * 0.34;
            b.ax += (dx / d) * pull;
            b.ay += (dy / d) * pull;
          } else if (this.pointer.tool === 'vortex' && d > 8 && d < 280) {
            const strength = 1 - d / 280;
            const nx = dx / d;
            const ny = dy / d;
            // Tangential swirl + slight inward pull
            b.ax += (-ny * 0.65 + nx * 0.22) * strength;
            b.ay += (nx * 0.65 + ny * 0.22) * strength;
          }
        }

        // Soft margin turn-back
        const margin = 72;
        const turnFactor = 0.26;
        if (b.x < margin) b.ax += turnFactor * (1 - b.x / margin);
        else if (b.x > this.width - margin) b.ax -= turnFactor * (1 - (this.width - b.x) / margin);
        if (b.y < margin) b.ay += turnFactor * (1 - b.y / margin);
        else if (b.y > this.height - margin) b.ay -= turnFactor * (1 - (this.height - b.y) / margin);

        // Clamp acceleration slightly for smoothness
        const aMag = Math.hypot(b.ax, b.ay);
        const limitA = maxForce * 5.2;
        if (aMag > limitA) {
          b.ax = (b.ax / aMag) * limitA;
          b.ay = (b.ay / aMag) * limitA;
        }

        b.vx += b.ax * dtScale;
        b.vy += b.ay * dtScale;

        const speed = Math.hypot(b.vx, b.vy) || 0.001;
        const minSpeed = maxSpeed * 0.42;
        const topSpeed = b.fedGlow > 0.2 ? maxSpeed * 1.25 : maxSpeed * 1.15;
        if (speed > topSpeed) {
          b.vx = (b.vx / speed) * topSpeed;
          b.vy = (b.vy / speed) * topSpeed;
        } else if (speed < minSpeed) {
          b.vx = (b.vx / speed) * minSpeed;
          b.vy = (b.vy / speed) * minSpeed;
        }

        b.x = clamp(b.x + b.vx * dtScale, 4, this.width - 4);
        b.y = clamp(b.y + b.vy * dtScale, 4, this.height - 4);
        b.updateSpine(dtScale);
      }

      // Update Predators (hunt nearby dense clusters smoothly)
      for (let i = 0; i < this.predators.length; i++) {
        const p = this.predators[i];
        p.ax = 0;
        p.ay = 0;

        let targetX = 0, targetY = 0, nearCount = 0;
        for (let j = 0; j < this.boids.length; j += 2) {
          const b = this.boids[j];
          const d = Math.hypot(b.x - p.x, b.y - p.y);
          if (d < 260) {
            targetX += b.x;
            targetY += b.y;
            nearCount++;
          }
        }

        if (nearCount > 0) {
          targetX /= nearCount;
          targetY /= nearCount;
          const dx = targetX - p.x;
          const dy = targetY - p.y;
          const d = Math.hypot(dx, dy) || 1;
          p.ax += (dx / d) * 0.095;
          p.ay += (dy / d) * 0.095;
        } else {
          p.ax += Math.cos(this.time * 0.6 + i * 2) * 0.04;
          p.ay += Math.sin(this.time * 0.5 + i * 2) * 0.04;
        }

        // Avoid obstacles
        for (let oIdx = 0; oIdx < this.obstacles.length; oIdx++) {
          const o = this.obstacles[oIdx];
          const dx = p.x - o.x;
          const dy = p.y - o.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.1 && d < o.r + 56) {
            const push = (1 - d / (o.r + 56)) * 0.55;
            p.ax += (dx / d) * push;
            p.ay += (dy / d) * push;
          }
        }

        // Soft margins
        const m = 95;
        if (p.x < m) p.ax += 0.18;
        else if (p.x > this.width - m) p.ax -= 0.18;
        if (p.y < m) p.ay += 0.18;
        else if (p.y > this.height - m) p.ay -= 0.18;

        p.vx += p.ax * dtScale;
        p.vy += p.ay * dtScale;
        const pMax = Math.max(2.4, maxSpeed * 0.88);
        const spd = Math.hypot(p.vx, p.vy) || 1;
        if (spd > pMax) {
          p.vx = (p.vx / spd) * pMax;
          p.vy = (p.vy / spd) * pMax;
        }

        p.x = clamp(p.x + p.vx * dtScale, 10, this.width - 10);
        p.y = clamp(p.y + p.vy * dtScale, 10, this.height - 10);
        p.updateSpine(dtScale);
      }

      // Update ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.r += 2.6 * dtScale;
        r.alpha *= Math.pow(0.955, dtScale);
        if (r.r >= r.maxR || r.alpha < 0.015) {
          this.ripples.splice(i, 1);
        }
      }

      // Update sparkles
      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const s = this.sparkles[i];
        s.x += s.vx * dtScale;
        s.y += s.vy * dtScale;
        s.vx *= 0.96;
        s.vy *= 0.96;
        s.alpha -= 0.025 * dtScale;
        if (s.alpha <= 0) this.sparkles.splice(i, 1);
      }

      // Update ambient dust/stars
      for (let i = 0; i < this.ambientDust.length; i++) {
        const d = this.ambientDust[i];
        d.x += d.vx * dtScale;
        d.y += d.vy * dtScale;
        d.twinkle += 0.04 * dtScale;
        if (d.x < 0) d.x = this.width;
        if (d.x > this.width) d.x = 0;
        if (d.y < 0) d.y = this.height;
        if (d.y > this.height) d.y = 0;
      }

      if (this.pointer.active && this.pointer.tool === 'vortex') {
        this.pointer.vortexAngle += 0.09 * dtScale;
      }
    }

    drawBackground(hardClear = false) {
      const ctx = this.ctx;
      const theme = this.getTheme();

      if (this.params.trails && !hardClear) {
        ctx.fillStyle = theme.trailFade;
        ctx.fillRect(0, 0, this.width, this.height);
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, this.height);
        grad.addColorStop(0, theme.bgTop);
        grad.addColorStop(1, theme.bgBottom);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      }

      // Subtle atmospheric rays (Abyss) or nebula sheen (Cosmos)
      if (this.themeKey === 'abyss') {
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const x = this.width * (0.2 + i * 0.3) + Math.sin(this.time * 0.25 + i) * 45;
          const rayGrad = ctx.createLinearGradient(x, 0, x + 120, this.height * 0.78);
          rayGrad.addColorStop(0, 'rgba(70, 210, 255, 0.045)');
          rayGrad.addColorStop(1, 'rgba(70, 210, 255, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(x - 45, 0);
          ctx.lineTo(x + 65, 0);
          ctx.lineTo(x + 210, this.height * 0.8);
          ctx.lineTo(x + 40, this.height * 0.8);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawAmbientDust() {
      const ctx = this.ctx;
      ctx.save();
      for (let i = 0; i < this.ambientDust.length; i++) {
        const d = this.ambientDust[i];
        const a = d.alpha * (0.6 + 0.4 * Math.sin(d.twinkle));
        if (this.themeKey === 'cosmos') {
          ctx.fillStyle = `rgba(225, 215, 255, ${a})`;
        } else if (this.themeKey === 'koi') {
          ctx.fillStyle = `rgba(200, 235, 215, ${a * 0.45})`;
        } else {
          ctx.fillStyle = `rgba(110, 240, 255, ${a * 0.65})`;
        }
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawObstacles() {
      const ctx = this.ctx;
      const theme = this.getTheme();
      ctx.save();
      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        ctx.beginPath();
        const points = 9;
        for (let p = 0; p <= points; p++) {
          const ang = (p / points) * Math.PI * 2;
          const wobble = 1 + 0.14 * Math.sin(ang * 3 + o.seed);
          const rx = o.x + Math.cos(ang) * o.r * wobble;
          const ry = o.y + Math.sin(ang) * o.r * wobble;
          if (p === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.fillStyle = theme.obstacleFill;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = theme.obstacleStroke;
        ctx.stroke();
      }
      ctx.restore();
    }

    drawFoods() {
      const ctx = this.ctx;
      const theme = this.getTheme();
      ctx.save();
      for (let i = 0; i < this.foods.length; i++) {
        const f = this.foods[i];
        const glowR = f.r * (2.2 + 0.4 * Math.sin(f.pulse));
        const grad = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, glowR);
        grad.addColorStop(0, theme.foodColor);
        grad.addColorStop(1, 'rgba(255, 224, 125, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff9e6';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawCreature(entity, colors, isPredator = false) {
      const ctx = this.ctx;
      const segs = entity.segments;
      const head = segs[0];
      const next = segs[1];
      const heading = Math.atan2(head.y - next.y, head.x - next.x);
      const scale = entity.size;

      // Koi shadow underneath
      if (this.themeKey === 'koi') {
        ctx.save();
        ctx.translate(6, 9);
        ctx.fillStyle = 'rgba(0, 10, 8, 0.28)';
        ctx.beginPath();
        ctx.ellipse(head.x, head.y, 8 * scale, 3.6 * scale, heading, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Pectoral fins near segment 1
      const finBase = segs[1];
      const finSpread = Math.sin(entity.phase) * 0.18;
      ctx.save();
      ctx.translate(finBase.x, finBase.y);
      ctx.rotate(heading);
      ctx.fillStyle = colors.fin;

      const finLen = (isPredator ? 11 : 7.5) * scale;
      const finWid = (isPredator ? 4.2 : 2.8) * scale;

      ctx.beginPath();
      ctx.ellipse(-1, -4.5 * scale, finLen * 0.55, finWid * 0.5, -0.55 + finSpread, 0, Math.PI * 2);
      ctx.ellipse(-1, 4.5 * scale, finLen * 0.55, finWid * 0.5, 0.55 - finSpread, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Articulated tapered body along spine
      const widths = isPredator
        ? [5.6, 6.2, 5.4, 4.4, 3.4, 2.4, 1.6, 1.0, 0.5]
        : [3.4, 3.8, 3.1, 2.2, 1.3, 0.6];

      const leftPts = [];
      const rightPts = [];

      for (let i = 0; i < segs.length; i++) {
        const curr = segs[i];
        const prev = i === 0 ? segs[0] : segs[i - 1];
        const nxt = i === segs.length - 1 ? segs[i] : segs[i + 1];
        const ang = Math.atan2(prev.y - nxt.y, prev.x - nxt.x);
        const w = (widths[i] || 0.6) * scale;
        const nx = -Math.sin(ang) * w;
        const ny = Math.cos(ang) * w;
        leftPts.push({ x: curr.x + nx, y: curr.y + ny });
        rightPts.push({ x: curr.x - nx, y: curr.y - ny });
      }

      ctx.save();
      // Fast glow without per-boid shadowBlur bottleneck:
      // only predators & recently-fed boids use shadowBlur; regular glowing boids get a soft halo
      if (isPredator || entity.fedGlow > 0.15) {
        ctx.shadowColor = entity.fedGlow > 0.15 ? '#fff2a6' : (colors.glow || colors.body);
        ctx.shadowBlur = isPredator ? 14 : 12;
      } else if (colors.glow && this.themeKey !== 'koi') {
        ctx.fillStyle = colors.fin;
        ctx.beginPath();
        ctx.ellipse(head.x, head.y, 8.5 * scale, 5.2 * scale, heading, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.beginPath();
      // Rounded nose
      const noseX = head.x + Math.cos(heading) * (3.6 * scale);
      const noseY = head.y + Math.sin(heading) * (3.6 * scale);
      ctx.moveTo(noseX, noseY);

      for (let i = 0; i < leftPts.length; i++) {
        ctx.lineTo(leftPts[i].x, leftPts[i].y);
      }
      // Tail fin flare
      const tail = segs[segs.length - 1];
      const beforeTail = segs[segs.length - 2];
      const tailAng = Math.atan2(tail.y - beforeTail.y, tail.x - beforeTail.x);
      const tailLen = (isPredator ? 12 : 7.5) * scale;
      const tailFlare = (isPredator ? 6.5 : 4.2) * scale;
      ctx.lineTo(
        tail.x + Math.cos(tailAng + 0.45) * tailLen,
        tail.y + Math.sin(tailAng + 0.45) * tailLen
      );
      ctx.lineTo(
        tail.x + Math.cos(tailAng) * (tailLen * 0.45),
        tail.y + Math.sin(tailAng) * (tailLen * 0.45)
      );
      ctx.lineTo(
        tail.x + Math.cos(tailAng - 0.45) * tailLen,
        tail.y + Math.sin(tailAng - 0.45) * tailLen
      );

      for (let i = rightPts.length - 1; i >= 0; i--) {
        ctx.lineTo(rightPts[i].x, rightPts[i].y);
      }
      ctx.closePath();

      ctx.fillStyle = entity.fedGlow > 0.2 ? '#fff6bd' : colors.body;
      ctx.fill();

      // Koi dorsal spot marking
      if (!isPredator && colors.spot) {
        ctx.fillStyle = colors.spot;
        ctx.beginPath();
        ctx.ellipse(segs[1].x, segs[1].y, 2.7 * scale, 1.9 * scale, heading, 0, Math.PI * 2);
        ctx.fill();
      }

      // Predator glowing eyes
      if (isPredator) {
        ctx.fillStyle = colors.eye;
        const eyeDist = 3.2 * scale;
        const eyeFwd = 1.6 * scale;
        const ex1 = head.x + Math.cos(heading) * eyeFwd - Math.sin(heading) * eyeDist;
        const ey1 = head.y + Math.sin(heading) * eyeFwd + Math.cos(heading) * eyeDist;
        const ex2 = head.x + Math.cos(heading) * eyeFwd + Math.sin(heading) * eyeDist;
        const ey2 = head.y + Math.sin(heading) * eyeFwd - Math.cos(heading) * eyeDist;
        ctx.beginPath();
        ctx.arc(ex1, ey1, 1.8, 0, Math.PI * 2);
        ctx.arc(ex2, ey2, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawLilyPads() {
      if (this.themeKey !== 'koi') return;
      const ctx = this.ctx;
      ctx.save();
      for (let i = 0; i < this.lilyPads.length; i++) {
        const pad = this.lilyPads[i];
        const px = pad.x + Math.sin(this.time * 0.35 + pad.driftPhase) * 4;
        const py = pad.y + Math.cos(this.time * 0.28 + pad.driftPhase) * 3;

        // Soft shadow on water
        ctx.fillStyle = 'rgba(0, 12, 10, 0.32)';
        ctx.beginPath();
        ctx.arc(px + 5, py + 7, pad.r, pad.notch + 0.18, pad.notch + Math.PI * 2 - 0.18);
        ctx.lineTo(px + 5, py + 7);
        ctx.closePath();
        ctx.fill();

        // Leaf body
        const grad = ctx.createRadialGradient(px - pad.r * 0.2, py - pad.r * 0.2, 4, px, py, pad.r);
        grad.addColorStop(0, '#2e6f56');
        grad.addColorStop(1, '#184435');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, pad.r, pad.notch + 0.18, pad.notch + Math.PI * 2 - 0.18);
        ctx.lineTo(px, py);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(130, 210, 165, 0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Optional lotus blossom
        if (pad.hasFlower) {
          ctx.save();
          ctx.translate(px, py);
          for (let p = 0; p < 8; p++) {
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = p % 2 === 0 ? 'rgba(255, 210, 224, 0.88)' : 'rgba(255, 175, 200, 0.78)';
            ctx.beginPath();
            ctx.ellipse(6, 0, 7, 3.2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#ffe173';
          ctx.beginPath();
          ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    drawRipplesAndEffects() {
      const ctx = this.ctx;
      const theme = this.getTheme();

      // Ripples
      ctx.save();
      for (let i = 0; i < this.ripples.length; i++) {
        const r = this.ripples[i];
        ctx.strokeStyle = `${theme.rippleColor}${r.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Sparkles
      for (let i = 0; i < this.sparkles.length; i++) {
        const s = this.sparkles[i];
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Active pointer tool visual feedback
      if (this.pointer.active) {
        const { x, y, tool } = this.pointer;
        if (tool === 'attract') {
          const grad = ctx.createRadialGradient(x, y, 2, x, y, 48);
          grad.addColorStop(0, `${theme.attractColor}0.65)`);
          grad.addColorStop(1, `${theme.attractColor}0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, y, 48, 0, Math.PI * 2);
          ctx.fill();
        } else if (tool === 'vortex') {
          ctx.strokeStyle = `${theme.vortexColor}0.45)`;
          ctx.lineWidth = 1.5;
          for (let ring = 0; ring < 3; ring++) {
            const rad = 22 + ring * 26;
            const start = this.pointer.vortexAngle + ring * 1.4;
            ctx.beginPath();
            ctx.arc(x, y, rad, start, start + Math.PI * 1.25);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    render() {
      const theme = this.getTheme();
      this.drawBackground(false);
      this.drawAmbientDust();
      this.drawObstacles();
      this.drawFoods();

      // Draw boids
      const palette = theme.boidsPalette;
      for (let i = 0; i < this.boids.length; i++) {
        const b = this.boids[i];
        this.drawCreature(b, palette[b.paletteIdx % palette.length], false);
      }

      // Draw predators
      for (let i = 0; i < this.predators.length; i++) {
        this.drawCreature(this.predators[i], theme.predatorColor, true);
      }

      // Lily pads float above koi
      this.drawLilyPads();
      this.drawRipplesAndEffects();
    }
  }

  global.Ecosystem = Ecosystem;
  global.ECOSYSTEM_THEMES = THEMES;
})(window);

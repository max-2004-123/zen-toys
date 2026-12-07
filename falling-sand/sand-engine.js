// Alchemix — Fast Cellular Automata Falling Sand Alchemy Engine
(function (global) {
  const EL = {
    EMPTY: 0,
    SAND: 1,
    WATER: 2,
    FIRE: 3,
    LAVA: 4,
    WOOD: 5,
    STONE: 6,
    PLANT: 7,
    GUNPOWDER: 8,
    ACID: 9,
    STEAM: 10,
    SMOKE: 11,
    FIREWORK: 12,
    SPARK: 13
  };

  const NAME_TO_EL = {
    erase: EL.EMPTY,
    sand: EL.SAND,
    water: EL.WATER,
    fire: EL.FIRE,
    lava: EL.LAVA,
    wood: EL.WOOD,
    stone: EL.STONE,
    plant: EL.PLANT,
    gunpowder: EL.GUNPOWDER,
    acid: EL.ACID,
    firework: EL.FIREWORK
  };

  const SPARK_COLORS = [
    [255, 95, 162],
    [72, 235, 255],
    [255, 224, 92],
    [152, 255, 118],
    [198, 132, 255]
  ];

  class SandEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');

      this.cellSize = 5;
      this.gravityMode = 'normal'; // normal | zero | reverse
      this.tickCount = 0;

      this.offCanvas = document.createElement('canvas');
      this.offCtx = this.offCanvas.getContext('2d');

      this.resize();
      this.loadPreset('volcano');
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = this.width;
      this.canvas.height = this.height;

      const newW = Math.max(140, Math.floor(this.width / this.cellSize));
      const newH = Math.max(100, Math.floor(this.height / this.cellSize));

      const oldGrid = this.grid;
      const oldW = this.gw || 0;
      const oldH = this.gh || 0;

      this.gw = newW;
      this.gh = newH;
      this.size = newW * newH;

      this.grid = new Uint8Array(this.size);
      this.life = new Uint8Array(this.size);
      this.shade = new Uint8Array(this.size);
      this.updated = new Uint8Array(this.size);

      this.offCanvas.width = newW;
      this.offCanvas.height = newH;
      this.imgData = this.offCtx.createImageData(newW, newH);

      if (oldGrid) {
        const copyW = Math.min(oldW, newW);
        const copyH = Math.min(oldH, newH);
        for (let y = 0; y < copyH; y++) {
          for (let x = 0; x < copyW; x++) {
            const ni = y * newW + x;
            const oi = y * oldW + x;
            this.grid[ni] = oldGrid[oi];
            this.shade[ni] = Math.floor(Math.random() * 255);
          }
        }
      }
    }

    idx(x, y) {
      return y * this.gw + x;
    }

    inBounds(x, y) {
      return x >= 0 && x < this.gw && y >= 0 && y < this.gh;
    }

    setCell(x, y, type, lifeVal = 0) {
      if (!this.inBounds(x, y)) return;
      const i = y * this.gw + x;
      this.grid[i] = type;
      this.life[i] = lifeVal || (type === EL.FIRE ? 24 + Math.floor(Math.random() * 34) :
                                type === EL.SMOKE ? 35 + Math.floor(Math.random() * 45) :
                                type === EL.STEAM ? 45 + Math.floor(Math.random() * 55) :
                                type === EL.SPARK ? 22 + Math.floor(Math.random() * 28) :
                                type === EL.FIREWORK ? Math.floor(Math.random() * SPARK_COLORS.length) : 0);
      this.shade[i] = Math.floor(Math.random() * 255);
      this.updated[i] = this.tickCount & 255;
    }

    swap(i1, i2) {
      const t = this.grid[i1]; this.grid[i1] = this.grid[i2]; this.grid[i2] = t;
      const l = this.life[i1]; this.life[i1] = this.life[i2]; this.life[i2] = l;
      const s = this.shade[i1]; this.shade[i1] = this.shade[i2]; this.shade[i2] = s;
      const mark = this.tickCount & 255;
      this.updated[i1] = mark;
      this.updated[i2] = mark;
    }

    clear() {
      this.grid.fill(0);
      this.life.fill(0);
    }

    paint(screenX, screenY, elementName, radius) {
      const type = NAME_TO_EL[elementName];
      if (type === undefined) return;
      const cx = Math.floor((screenX / this.width) * this.gw);
      const cy = Math.floor((screenY / this.height) * this.gh);
      const isSolid = type === EL.STONE || type === EL.WOOD || type === EL.EMPTY;

      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (dx * dx + dy * dy > radius * radius) continue;
          if (!isSolid && Math.random() > 0.62) continue;
          const x = cx + dx;
          const y = cy + dy;
          if (!this.inBounds(x, y)) continue;
          if (type === EL.EMPTY || this.grid[y * this.gw + x] === EL.EMPTY) {
            this.setCell(x, y, type);
          }
        }
      }
    }

    explode(cx, cy, radius = 9, isFirework = false, colorIdx = 0) {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const d2 = dx * dx + dy * dy;
          if (d2 > radius * radius) continue;
          const x = cx + dx;
          const y = cy + dy;
          if (!this.inBounds(x, y)) continue;
          const i = y * this.gw + x;
          const cur = this.grid[i];
          if (cur === EL.STONE && d2 > radius * radius * 0.4) continue;
          if (cur === EL.GUNPOWDER && Math.random() < 0.5) {
            this.setCell(x, y, EL.FIRE, 42);
            continue;
          }
          const r = Math.random();
          if (isFirework) {
            if (r < 0.55) {
              this.setCell(x, y, EL.SPARK, 26 + Math.floor(Math.random() * 28));
              this.shade[i] = colorIdx;
            } else if (r < 0.72) {
              this.setCell(x, y, EL.SMOKE);
            } else {
              this.setCell(x, y, EL.EMPTY);
            }
          } else {
            if (r < 0.45) this.setCell(x, y, EL.FIRE, 28 + Math.floor(Math.random() * 26));
            else if (r < 0.72) this.setCell(x, y, EL.SMOKE);
            else this.setCell(x, y, EL.EMPTY);
          }
        }
      }
    }

    loadPreset(name) {
      this.clear();
      const w = this.gw;
      const h = this.gh;
      const cx = Math.floor(w * 0.5);

      const drawRect = (x0, y0, x1, y1, type) => {
        for (let y = Math.floor(y0); y <= Math.floor(y1); y++) {
          for (let x = Math.floor(x0); x <= Math.floor(x1); x++) {
            this.setCell(x, y, type);
          }
        }
      };

      if (name === 'volcano') {
        // Stone volcano cone with lava chamber & wooden bridge over water pool
        for (let y = Math.floor(h * 0.28); y < Math.floor(h * 0.68); y++) {
          const prog = (y - h * 0.28) / (h * 0.4);
          const halfW = Math.floor(10 + prog * 36);
          for (let dx = -halfW; dx <= halfW; dx++) {
            if (Math.abs(dx) > halfW - 6) {
              this.setCell(cx + dx, y, EL.STONE);
            } else if (y > h * 0.36 && Math.abs(dx) < halfW - 7) {
              this.setCell(cx + dx, y, EL.LAVA);
            }
          }
        }
        // Wooden bridge & water basin below
        drawRect(cx - 56, h * 0.70, cx + 56, h * 0.72, EL.WOOD);
        drawRect(cx - 64, h * 0.72, cx - 58, h * 0.88, EL.STONE);
        drawRect(cx + 58, h * 0.72, cx + 64, h * 0.88, EL.STONE);
        drawRect(cx - 64, h * 0.87, cx + 64, h * 0.90, EL.STONE);
        drawRect(cx - 56, h * 0.78, cx + 56, h * 0.86, EL.WATER);
        // Little gunpowder fuse on left
        drawRect(cx - 48, h * 0.67, cx - 34, h * 0.69, EL.GUNPOWDER);
      } else if (name === 'hourglass') {
        const top = Math.floor(h * 0.16);
        const mid = Math.floor(h * 0.50);
        const bot = Math.floor(h * 0.84);
        for (let y = top; y <= bot; y++) {
          const dist = Math.abs(y - mid) / (mid - top);
          const halfW = Math.floor(4 + dist * 34);
          for (let t = 0; t < 4; t++) {
            this.setCell(cx - halfW - t, y, EL.STONE);
            this.setCell(cx + halfW + t, y, EL.STONE);
          }
          if (y > top + 4 && y < mid - 3) {
            for (let x = cx - halfW + 2; x <= cx + halfW - 2; x++) {
              this.setCell(x, y, y < top + 16 ? EL.SAND : EL.WATER);
            }
          }
        }
        drawRect(cx - 40, bot, cx + 40, bot + 3, EL.STONE);
      } else if (name === 'garden') {
        // Terraced stone platforms with living vines & water falls
        drawRect(cx - 58, h * 0.78, cx + 58, h * 0.81, EL.STONE);
        drawRect(cx - 44, h * 0.54, cx - 6, h * 0.57, EL.STONE);
        drawRect(cx + 8, h * 0.42, cx + 48, h * 0.45, EL.STONE);
        drawRect(cx - 40, h * 0.49, cx - 10, h * 0.53, EL.PLANT);
        drawRect(cx + 12, h * 0.37, cx + 44, h * 0.41, EL.PLANT);
        drawRect(cx - 48, h * 0.72, cx + 48, h * 0.77, EL.PLANT);
        drawRect(cx - 34, h * 0.18, cx + 34, h * 0.24, EL.WATER);
      }
    }

    step() {
      this.tickCount = (this.tickCount + 1) & 255;
      if (this.tickCount === 0) this.tickCount = 1;
      const mark = this.tickCount;

      const w = this.gw;
      const h = this.gh;
      const g = this.grid;
      const dir = this.gravityMode === 'reverse' ? -1 : 1;
      const isZeroG = this.gravityMode === 'zero';

      const yStart = dir === 1 ? h - 1 : 0;
      const yEnd = dir === 1 ? -1 : h;
      const yStep = -dir;

      for (let y = yStart; y !== yEnd; y += yStep) {
        const leftToRight = ((y + mark) & 1) === 0;
        const xStart = leftToRight ? 0 : w - 1;
        const xEnd = leftToRight ? w : -1;
        const xStep = leftToRight ? 1 : -1;

        for (let x = xStart; x !== xEnd; x += xStep) {
          const i = y * w + x;
          const el = g[i];
          if (el === EL.EMPTY || el === EL.STONE || el === EL.WOOD || this.updated[i] === mark) continue;

          // Zero-gravity gentle micro-drift
          if (isZeroG && el !== EL.PLANT) {
            if (Math.random() < 0.25) {
              const nx = x + (Math.floor(Math.random() * 3) - 1);
              const ny = y + (Math.floor(Math.random() * 3) - 1);
              if (this.inBounds(nx, ny) && g[ny * w + nx] === EL.EMPTY) {
                this.swap(i, ny * w + nx);
              }
            }
            if (el === EL.FIRE || el === EL.SMOKE || el === EL.STEAM || el === EL.SPARK) {
              if (this.life[i] <= 1) g[i] = EL.EMPTY;
              else this.life[i]--;
            }
            continue;
          }

          const ny = y + dir;
          const upY = y - dir;

          // 1. SAND / GUNPOWDER / FIREWORK (granular powders)
          if (el === EL.SAND || el === EL.GUNPOWDER || el === EL.FIREWORK) {
            if (this.inBounds(x, ny)) {
              const below = ny * w + x;
              const bEl = g[below];
              if (bEl === EL.EMPTY || bEl === EL.WATER || bEl === EL.ACID) {
                this.swap(i, below);
                continue;
              }
              const d1 = Math.random() < 0.5 ? -1 : 1;
              const d2 = -d1;
              if (this.inBounds(x + d1, ny) && (g[ny * w + x + d1] === EL.EMPTY || g[ny * w + x + d1] === EL.WATER)) {
                this.swap(i, ny * w + x + d1);
                continue;
              }
              if (this.inBounds(x + d2, ny) && (g[ny * w + x + d2] === EL.EMPTY || g[ny * w + x + d2] === EL.WATER)) {
                this.swap(i, ny * w + x + d2);
                continue;
              }
            }
          }

          // 2. WATER (liquid)
          else if (el === EL.WATER) {
            if (this.inBounds(x, ny) && g[ny * w + x] === EL.EMPTY) {
              this.swap(i, ny * w + x);
              continue;
            }
            const d1 = Math.random() < 0.5 ? -1 : 1;
            if (this.inBounds(x + d1, ny) && g[ny * w + x + d1] === EL.EMPTY) {
              this.swap(i, ny * w + x + d1);
              continue;
            }
            // Horizontal flow (up to 3 cells)
            for (let step = 1; step <= 3; step++) {
              const tx = x + d1 * step;
              if (!this.inBounds(tx, y)) break;
              if (g[y * w + tx] === EL.EMPTY) {
                this.swap(i, y * w + tx);
                break;
              } else if (g[y * w + tx] !== EL.WATER) {
                break;
              }
            }
          }

          // 3. LAVA (viscous hot liquid + reactions)
          else if (el === EL.LAVA) {
            // Check 4 neighbors for reactions
            const nbs = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
            let reacted = false;
            for (let n = 0; n < 4; n++) {
              const [nx, nny] = nbs[n];
              if (!this.inBounds(nx, nny)) continue;
              const ni = nny * w + nx;
              const nel = g[ni];
              if (nel === EL.WATER) {
                this.setCell(x, y, EL.STONE);
                this.setCell(nx, nny, EL.STEAM);
                reacted = true;
                break;
              } else if (nel === EL.WOOD || nel === EL.PLANT) {
                if (Math.random() < 0.14) this.setCell(nx, nny, EL.FIRE);
              } else if (nel === EL.GUNPOWDER) {
                this.explode(nx, nny, 10, false);
              } else if (nel === EL.FIREWORK) {
                this.explode(nx, nny, 11, true, this.life[ni]);
              }
            }
            if (reacted) continue;

            if (Math.random() < 0.04 && this.inBounds(x, upY) && g[upY * w + x] === EL.EMPTY) {
              this.setCell(x, upY, EL.FIRE, 14);
            }
            if (Math.random() < 0.55) {
              if (this.inBounds(x, ny) && g[ny * w + x] === EL.EMPTY) {
                this.swap(i, ny * w + x);
              } else {
                const d1 = Math.random() < 0.5 ? -1 : 1;
                if (this.inBounds(x + d1, y) && g[y * w + x + d1] === EL.EMPTY) {
                  this.swap(i, y * w + x + d1);
                }
              }
            }
          }

          // 4. FIRE (rising flame + ignition)
          else if (el === EL.FIRE) {
            if (this.life[i] <= 1) {
              if (Math.random() < 0.25) this.setCell(x, y, EL.SMOKE);
              else g[i] = EL.EMPTY;
              continue;
            }
            this.life[i]--;

            const nbs = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
            for (let n = 0; n < 4; n++) {
              const [nx, nny] = nbs[n];
              if (!this.inBounds(nx, nny)) continue;
              const ni = nny * w + nx;
              const nel = g[ni];
              if (nel === EL.WATER) {
                this.setCell(x, y, EL.STEAM);
                break;
              } else if (nel === EL.WOOD && Math.random() < 0.06) {
                this.setCell(nx, nny, EL.FIRE, 48);
              } else if (nel === EL.PLANT && Math.random() < 0.18) {
                this.setCell(nx, nny, EL.FIRE, 38);
              } else if (nel === EL.GUNPOWDER) {
                this.explode(nx, nny, 10, false);
              } else if (nel === EL.FIREWORK) {
                this.explode(nx, nny, 12, true, this.life[ni]);
              }
            }

            if (g[i] === EL.FIRE && this.inBounds(x, upY)) {
              const tx = x + (Math.floor(Math.random() * 3) - 1);
              if (this.inBounds(tx, upY) && g[upY * w + tx] === EL.EMPTY) {
                this.swap(i, upY * w + tx);
              }
            }
          }

          // 5. ACID (corrosive liquid)
          else if (el === EL.ACID) {
            const nbs = [[x, ny], [x + 1, y], [x - 1, y]];
            let dissolved = false;
            for (let n = 0; n < nbs.length; n++) {
              const [nx, nny] = nbs[n];
              if (!this.inBounds(nx, nny)) continue;
              const ni = nny * w + nx;
              const nel = g[ni];
              if (nel === EL.STONE || nel === EL.WOOD || nel === EL.SAND || nel === EL.PLANT) {
                if (Math.random() < 0.12) {
                  this.setCell(nx, nny, EL.EMPTY);
                  if (Math.random() < 0.65) this.setCell(x, y, EL.SMOKE, 22);
                  dissolved = true;
                  break;
                }
              }
            }
            if (dissolved) continue;

            if (this.inBounds(x, ny) && g[ny * w + x] === EL.EMPTY) {
              this.swap(i, ny * w + x);
            } else {
              const d1 = Math.random() < 0.5 ? -1 : 1;
              if (this.inBounds(x + d1, y) && g[y * w + x + d1] === EL.EMPTY) {
                this.swap(i, y * w + x + d1);
              }
            }
          }

          // 6. PLANT (grows organically when touching water!)
          else if (el === EL.PLANT) {
            if (Math.random() < 0.06) {
              const nbs = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
              for (let n = 0; n < 4; n++) {
                const [nx, nny] = nbs[n];
                if (this.inBounds(nx, nny) && g[nny * w + nx] === EL.WATER) {
                  this.setCell(nx, nny, EL.PLANT);
                  break;
                }
              }
            }
          }

          // 7. STEAM / SMOKE / SPARK (rising gases & firework embers)
          else if (el === EL.STEAM || el === EL.SMOKE || el === EL.SPARK) {
            if (this.life[i] <= 1) {
              g[i] = EL.EMPTY;
              continue;
            }
            this.life[i]--;
            const targetY = el === EL.SPARK ? (Math.random() < 0.55 ? ny : upY) : upY;
            const tx = x + (Math.floor(Math.random() * 3) - 1);
            if (this.inBounds(tx, targetY) && g[targetY * w + tx] === EL.EMPTY) {
              this.swap(i, targetY * w + tx);
            }
          }
        }
      }
    }

    render() {
      const data = this.imgData.data;
      const g = this.grid;
      const sh = this.shade;
      const lf = this.life;
      const len = this.size;

      for (let i = 0; i < len; i++) {
        const el = g[i];
        const p = i * 4;
        if (el === EL.EMPTY) {
          data[p] = 11; data[p + 1] = 12; data[p + 2] = 18; data[p + 3] = 255;
          continue;
        }

        const v = (sh[i] & 31) - 16; // -16..15 subtle texture grain
        let r = 0, gr = 0, b = 0;

        if (el === EL.SAND) { r = 230 + v; gr = 194 + v; b = 108 + v; }
        else if (el === EL.WATER) { r = 46 + (v >> 1); gr = 158 + v; b = 248; }
        else if (el === EL.FIRE) {
          const heat = Math.min(1, lf[i] / 42);
          r = 255; gr = Math.floor(85 + heat * 165); b = Math.floor(20 + heat * 75);
        } else if (el === EL.LAVA) { r = 255; gr = 68 + (v & 31); b = 22; }
        else if (el === EL.WOOD) { r = 128 + (v >> 1); gr = 82 + (v >> 1); b = 48 + (v >> 2); }
        else if (el === EL.STONE) { r = 112 + v; gr = 118 + v; b = 128 + v; }
        else if (el === EL.PLANT) { r = 46 + (v >> 1); gr = 188 + v; b = 92 + (v >> 1); }
        else if (el === EL.GUNPOWDER) { r = 74 + (v >> 1); gr = 76 + (v >> 1); b = 86 + (v >> 1); }
        else if (el === EL.ACID) { r = 148 + v; gr = 255; b = 48; }
        else if (el === EL.STEAM) { r = 195 + (v >> 1); gr = 212 + (v >> 1); b = 228; }
        else if (el === EL.SMOKE) { const c = 72 + (lf[i] >> 1); r = c; gr = c; b = c + 6; }
        else if (el === EL.FIREWORK) {
          const c = SPARK_COLORS[lf[i] % SPARK_COLORS.length];
          r = c[0]; gr = c[1]; b = c[2];
        } else if (el === EL.SPARK) {
          const c = SPARK_COLORS[sh[i] % SPARK_COLORS.length];
          const fade = Math.min(1, lf[i] / 24);
          r = c[0] * fade; gr = c[1] * fade; b = c[2] * fade;
        }

        data[p] = r; data[p + 1] = gr; data[p + 2] = b; data[p + 3] = 255;
      }

      this.offCtx.putImageData(this.imgData, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
      this.ctx.drawImage(this.offCanvas, 0, 0, this.width, this.height);
    }
  }

  global.SandEngine = SandEngine;
})(window);

// Aurora — WebGL2/WebGL1 Real-Time Navier-Stokes Fluid Simulation Engine
(function (global) {
  const PALETTES = {
    aurora: {
      subtitle: '極光絲綢 · WebGL 流體模擬',
      bg: [0.012, 0.022, 0.048],
      colors: [
        [0.08, 0.92, 0.68], // aurora emerald
        [0.10, 0.78, 0.98], // glacial cyan
        [0.48, 0.34, 0.98], // twilight violet
        [0.82, 0.24, 0.76], // polar magenta
        [0.22, 0.98, 0.84]  // mint glow
      ]
    },
    cyber: {
      subtitle: '賽博霓虹 · 電漿渦流畫布',
      bg: [0.024, 0.008, 0.042],
      colors: [
        [1.00, 0.16, 0.58], // hot pink
        [0.06, 0.92, 1.00], // laser cyan
        [0.62, 0.14, 1.00], // ultraviolet
        [1.00, 0.52, 0.10], // molten amber
        [0.24, 0.52, 1.00]  // electric blue
      ]
    },
    ink: {
      subtitle: '水墨金箔 · 流動宣紙意境',
      bg: [0.028, 0.026, 0.024],
      colors: [
        [0.98, 0.78, 0.32], // liquid gold
        [0.92, 0.90, 0.84], // pearl mist
        [0.84, 0.28, 0.22], // cinnabar seal
        [0.34, 0.68, 0.62], // jade ink
        [0.88, 0.64, 0.26]  // antique bronze
      ]
    }
  };

  class FluidSimulation {
    constructor(canvas) {
      this.canvas = canvas;
      this.paletteKey = 'aurora';
      this.colorCursor = 0;

      this.config = {
        simResolution: 128,
        dyeResolution: 512,
        curl: 32,
        dyeDissipation: 0.985,
        velocityDissipation: 0.988,
        pressureIterations: 18,
        splatRadius: 0.24,
        shading: true,
        autoFlow: true
      };

      this.initGL();
      this.initShaders();
      this.initGeometry();
      this.resize();
      this.initFramebuffers();
    }

    initGL() {
      const params = {
        alpha: false,
        depth: false,
        stencil: false,
        antialias: false,
        preserveDrawingBuffer: true
      };

      let gl = this.canvas.getContext('webgl2', params);
      const isWebGL2 = Boolean(gl);
      if (!gl) {
        gl = this.canvas.getContext('webgl', params) || this.canvas.getContext('experimental-webgl', params);
      }
      if (!gl) {
        throw new Error('WebGL is not supported in this browser.');
      }

      this.gl = gl;
      this.isWebGL2 = isWebGL2;

      let halfFloat;
      let supportLinearFiltering;
      if (isWebGL2) {
        gl.getExtension('EXT_color_buffer_float');
        supportLinearFiltering = Boolean(gl.getExtension('OES_texture_float_linear'));
      } else {
        halfFloat = gl.getExtension('OES_texture_half_float');
        supportLinearFiltering = Boolean(gl.getExtension('OES_texture_half_float_linear'));
      }

      gl.clearColor(0.0, 0.0, 0.0, 1.0);

      const halfFloatTexType = isWebGL2 ? gl.HALF_FLOAT : (halfFloat ? halfFloat.HALF_FLOAT_OES : gl.UNSIGNED_BYTE);
      let formatRGBA, formatRG, formatR;

      if (isWebGL2) {
        formatRGBA = this.getSupportedFormat(gl.RGBA16F, gl.RGBA, halfFloatTexType);
        formatRG = this.getSupportedFormat(gl.RG16F, gl.RG, halfFloatTexType);
        formatR = this.getSupportedFormat(gl.R16F, gl.RED, halfFloatTexType);
      } else {
        formatRGBA = this.getSupportedFormat(gl.RGBA, gl.RGBA, halfFloatTexType);
        formatRG = formatRGBA;
        formatR = formatRGBA;
      }

      this.ext = {
        formatRGBA,
        formatRG,
        formatR,
        halfFloatTexType,
        supportLinearFiltering
      };
    }

    getSupportedFormat(internalFormat, format, type) {
      const gl = this.gl;
      if (!this.supportRenderTextureFormat(internalFormat, format, type)) {
        if (this.isWebGL2) {
          switch (internalFormat) {
            case gl.R16F:
              return this.getSupportedFormat(gl.RG16F, gl.RG, type);
            case gl.RG16F:
              return this.getSupportedFormat(gl.RGBA16F, gl.RGBA, type);
            default:
              return { internalFormat: gl.RGBA, format: gl.RGBA };
          }
        }
        return { internalFormat: gl.RGBA, format: gl.RGBA };
      }
      return { internalFormat, format };
    }

    supportRenderTextureFormat(internalFormat, format, type) {
      const gl = this.gl;
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, 4, 4, 0, format, type, null);

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(texture);
      return status === gl.FRAMEBUFFER_COMPLETE;
    }

    compileShader(type, source, keywords) {
      const gl = this.gl;
      let prefix = '';
      if (keywords) {
        keywords.forEach((k) => { prefix += `#define ${k}\n`; });
      }
      const shader = gl.createShader(type);
      gl.shaderSource(shader, prefix + source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader));
      }
      return shader;
    }

    createProgram(vertexShader, fragmentShader) {
      const gl = this.gl;
      const program = gl.createProgram();
      gl.attachShader(program, vertexShader);
      gl.attachShader(program, fragmentShader);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program));
      }

      const uniforms = {};
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const name = gl.getActiveUniform(program, i).name;
        uniforms[name] = gl.getUniformLocation(program, name);
      }
      return { program, uniforms };
    }

    initShaders() {
      const gl = this.gl;

      const baseVertex = this.compileShader(gl.VERTEX_SHADER, `
        precision highp float;
        attribute vec2 aPosition;
        varying vec2 vUv;
        varying vec2 vL;
        varying vec2 vR;
        varying vec2 vT;
        varying vec2 vB;
        uniform vec2 texelSize;
        void main () {
          vUv = aPosition * 0.5 + 0.5;
          vL = vUv - vec2(texelSize.x, 0.0);
          vR = vUv + vec2(texelSize.x, 0.0);
          vT = vUv + vec2(0.0, texelSize.y);
          vB = vUv - vec2(0.0, texelSize.y);
          gl_Position = vec4(aPosition, 0.0, 1.0);
        }
      `);

      const clearFrag = this.compileShader(gl.FRAGMENT_SHADER, `
        precision mediump float;
        varying highp vec2 vUv;
        uniform sampler2D uTexture;
        uniform float value;
        void main () {
          gl_FragColor = value * texture2D(uTexture, vUv);
        }
      `);

      const splatFrag = this.compileShader(gl.FRAGMENT_SHADER, `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D uTarget;
        uniform float aspectRatio;
        uniform vec3 color;
        uniform vec2 point;
        uniform float radius;
        void main () {
          vec2 p = vUv - point.xy;
          p.x *= aspectRatio;
          vec3 splat = exp(-dot(p, p) / radius) * color;
          vec3 base = texture2D(uTarget, vUv).xyz;
          gl_FragColor = vec4(base + splat, 1.0);
        }
      `);

      const advectionKeywords = this.ext.supportLinearFiltering ? null : ['MANUAL_FILTERING'];
      const advectionFrag = this.compileShader(gl.FRAGMENT_SHADER, `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D uVelocity;
        uniform sampler2D uSource;
        uniform vec2 texelSize;
        uniform vec2 dyeTexelSize;
        uniform float dt;
        uniform float dissipation;

        vec4 bilerp (sampler2D sam, vec2 uv, vec2 tsize) {
          vec2 st = uv / tsize - 0.5;
          vec2 iuv = floor(st);
          vec2 fuv = fract(st);
          vec4 a = texture2D(sam, (iuv + vec2(0.5, 0.5)) * tsize);
          vec4 b = texture2D(sam, (iuv + vec2(1.5, 0.5)) * tsize);
          vec4 c = texture2D(sam, (iuv + vec2(0.5, 1.5)) * tsize);
          vec4 d = texture2D(sam, (iuv + vec2(1.5, 1.5)) * tsize);
          return mix(mix(a, b, fuv.x), mix(c, d, fuv.x), fuv.y);
        }

        void main () {
          #ifdef MANUAL_FILTERING
            vec2 coord = vUv - dt * bilerp(uVelocity, vUv, texelSize).xy * texelSize;
            vec4 result = bilerp(uSource, coord, dyeTexelSize);
          #else
            vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texelSize;
            vec4 result = texture2D(uSource, coord);
          #endif
          gl_FragColor = result * dissipation;
        }
      `, advectionKeywords);

      const divergenceFrag = this.compileShader(gl.FRAGMENT_SHADER, `
        precision mediump float;
        varying highp vec2 vUv;
        varying highp vec2 vL;
        varying highp vec2 vR;
        varying highp vec2 vT;
        varying highp vec2 vB;
        uniform sampler2D uVelocity;
        void main () {
          float L = texture2D(uVelocity, vL).x;
          float R = texture2D(uVelocity, vR).x;
          float T = texture2D(uVelocity, vT).y;
          float B = texture2D(uVelocity, vB).y;
          vec2 C = texture2D(uVelocity, vUv).xy;
          if (vL.x < 0.0) { L = -C.x; }
          if (vR.x > 1.0) { R = -C.x; }
          if (vT.y > 1.0) { T = -C.y; }
          if (vB.y < 0.0) { B = -C.y; }
          float div = 0.5 * (R - L + T - B);
          gl_FragColor = vec4(div, 0.0, 0.0, 1.0);
        }
      `);

      const curlFrag = this.compileShader(gl.FRAGMENT_SHADER, `
        precision mediump float;
        varying highp vec2 vUv;
        varying highp vec2 vL;
        varying highp vec2 vR;
        varying highp vec2 vT;
        varying highp vec2 vB;
        uniform sampler2D uVelocity;
        void main () {
          float L = texture2D(uVelocity, vL).y;
          float R = texture2D(uVelocity, vR).y;
          float T = texture2D(uVelocity, vT).x;
          float B = texture2D(uVelocity, vB).x;
          float vorticity = R - L - T + B;
          gl_FragColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
        }
      `);

      const vorticityFrag = this.compileShader(gl.FRAGMENT_SHADER, `
        precision highp float;
        varying vec2 vUv;
        varying vec2 vL;
        varying vec2 vR;
        varying vec2 vT;
        varying vec2 vB;
        uniform sampler2D uVelocity;
        uniform sampler2D uCurl;
        uniform float curl;
        uniform float dt;
        void main () {
          float L = texture2D(uCurl, vL).x;
          float R = texture2D(uCurl, vR).x;
          float T = texture2D(uCurl, vT).x;
          float B = texture2D(uCurl, vB).x;
          float C = texture2D(uCurl, vUv).x;
          vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
          force /= length(force) + 0.0001;
          force *= curl * C;
          force.y *= -1.0;
          vec2 velocity = texture2D(uVelocity, vUv).xy;
          velocity += force * dt;
          velocity = min(max(velocity, -1000.0), 1000.0);
          gl_FragColor = vec4(velocity, 0.0, 1.0);
        }
      `);

      const pressureFrag = this.compileShader(gl.FRAGMENT_SHADER, `
        precision mediump float;
        varying highp vec2 vUv;
        varying highp vec2 vL;
        varying highp vec2 vR;
        varying highp vec2 vT;
        varying highp vec2 vB;
        uniform sampler2D uPressure;
        uniform sampler2D uDivergence;
        void main () {
          float L = texture2D(uPressure, vL).x;
          float R = texture2D(uPressure, vR).x;
          float T = texture2D(uPressure, vT).x;
          float B = texture2D(uPressure, vB).x;
          float divergence = texture2D(uDivergence, vUv).x;
          float pressure = (L + R + B + T - divergence) * 0.25;
          gl_FragColor = vec4(pressure, 0.0, 0.0, 1.0);
        }
      `);

      const gradSubFrag = this.compileShader(gl.FRAGMENT_SHADER, `
        precision mediump float;
        varying highp vec2 vUv;
        varying highp vec2 vL;
        varying highp vec2 vR;
        varying highp vec2 vT;
        varying highp vec2 vB;
        uniform sampler2D uPressure;
        uniform sampler2D uVelocity;
        void main () {
          float L = texture2D(uPressure, vL).x;
          float R = texture2D(uPressure, vR).x;
          float T = texture2D(uPressure, vT).x;
          float B = texture2D(uPressure, vB).x;
          vec2 velocity = texture2D(uVelocity, vUv).xy;
          velocity.xy -= vec2(R - L, T - B);
          gl_FragColor = vec4(velocity, 0.0, 1.0);
        }
      `);

      const displayFrag = this.compileShader(gl.FRAGMENT_SHADER, `
        precision highp float;
        varying vec2 vUv;
        varying vec2 vL;
        varying vec2 vR;
        varying vec2 vT;
        varying vec2 vB;
        uniform sampler2D uTexture;
        uniform vec3 uBgColor;
        uniform float uShading;
        void main () {
          vec3 c = texture2D(uTexture, vUv).rgb;
          if (uShading > 0.5) {
            vec3 lc = texture2D(uTexture, vL).rgb;
            vec3 rc = texture2D(uTexture, vR).rgb;
            vec3 tc = texture2D(uTexture, vT).rgb;
            vec3 bc = texture2D(uTexture, vB).rgb;

            float dx = length(rc) - length(lc);
            float dy = length(tc) - length(bc);
            vec3 n = normalize(vec3(dx, dy, 0.08));
            vec3 l = normalize(vec3(0.35, 0.55, 0.9));
            float diff = clamp(dot(n, l) * 0.65 + 0.55, 0.65, 1.35);
            float spec = pow(clamp(dot(n, normalize(vec3(0.2, 0.4, 1.0))), 0.0, 1.0), 14.0) * 0.14;
            c = c * diff + vec3(spec) * smoothstep(0.08, 0.65, length(c));
          }
          // Soft filmic tone-mapping so bright overlapping swirls stay luminous instead of clipping flat
          c = c / (1.0 + c * 0.35);
          // Subtle vignette over deep theme backdrop
          vec2 d = vUv - 0.5;
          float vig = 1.0 - dot(d, d) * 0.55;
          vec3 finalColor = uBgColor * vig + c;
          gl_FragColor = vec4(finalColor, 1.0);
        }
      `);

      this.programs = {
        clear: this.createProgram(baseVertex, clearFrag),
        splat: this.createProgram(baseVertex, splatFrag),
        advection: this.createProgram(baseVertex, advectionFrag),
        divergence: this.createProgram(baseVertex, divergenceFrag),
        curl: this.createProgram(baseVertex, curlFrag),
        vorticity: this.createProgram(baseVertex, vorticityFrag),
        pressure: this.createProgram(baseVertex, pressureFrag),
        gradSub: this.createProgram(baseVertex, gradSubFrag),
        display: this.createProgram(baseVertex, displayFrag)
      };
    }

    initGeometry() {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(0);
    }

    blit(target) {
      const gl = this.gl;
      if (target == null) {
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      } else {
        gl.viewport(0, 0, target.width, target.height);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      }
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    }

    createFBO(w, h, internalFormat, format, type, param) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0);
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, param);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, param);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT);

      return {
        texture,
        fbo,
        width: w,
        height: h,
        texelSizeX: 1.0 / w,
        texelSizeY: 1.0 / h,
        attach(id) {
          gl.activeTexture(gl.TEXTURE0 + id);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          return id;
        }
      };
    }

    createDoubleFBO(w, h, internalFormat, format, type, param) {
      let fbo1 = this.createFBO(w, h, internalFormat, format, type, param);
      let fbo2 = this.createFBO(w, h, internalFormat, format, type, param);
      return {
        width: w,
        height: h,
        texelSizeX: fbo1.texelSizeX,
        texelSizeY: fbo1.texelSizeY,
        get read() { return fbo1; },
        get write() { return fbo2; },
        swap() { const temp = fbo1; fbo1 = fbo2; fbo2 = temp; }
      };
    }

    getResolution(baseRes) {
      const gl = this.gl;
      let aspectRatio = gl.drawingBufferWidth / Math.max(1, gl.drawingBufferHeight);
      if (aspectRatio < 1) aspectRatio = 1.0 / aspectRatio;
      const min = Math.round(baseRes);
      const max = Math.round(baseRes * aspectRatio);
      if (gl.drawingBufferWidth > gl.drawingBufferHeight) return { width: max, height: min };
      return { width: min, height: max };
    }

    initFramebuffers() {
      const gl = this.gl;
      const simRes = this.getResolution(this.config.simResolution);
      const dyeRes = this.getResolution(this.config.dyeResolution);
      const texType = this.ext.halfFloatTexType;
      const filtering = this.ext.supportLinearFiltering ? gl.LINEAR : gl.NEAREST;

      this.dye = this.createDoubleFBO(
        dyeRes.width, dyeRes.height,
        this.ext.formatRGBA.internalFormat, this.ext.formatRGBA.format, texType, filtering
      );
      this.velocity = this.createDoubleFBO(
        simRes.width, simRes.height,
        this.ext.formatRG.internalFormat, this.ext.formatRG.format, texType, filtering
      );
      this.divergence = this.createFBO(
        simRes.width, simRes.height,
        this.ext.formatR.internalFormat, this.ext.formatR.format, texType, gl.NEAREST
      );
      this.curl = this.createFBO(
        simRes.width, simRes.height,
        this.ext.formatR.internalFormat, this.ext.formatR.format, texType, gl.NEAREST
      );
      this.pressure = this.createDoubleFBO(
        simRes.width, simRes.height,
        this.ext.formatR.internalFormat, this.ext.formatR.format, texType, gl.NEAREST
      );
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(window.innerWidth * dpr);
      const h = Math.floor(window.innerHeight * dpr);
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
        if (this.dye) this.initFramebuffers();
      }
    }

    setPalette(key) {
      if (!PALETTES[key]) return;
      this.paletteKey = key;
    }

    nextColor(boost = 1.0) {
      const pal = PALETTES[this.paletteKey].colors;
      const idx = Math.floor(this.colorCursor) % pal.length;
      const nextIdx = (idx + 1) % pal.length;
      const t = this.colorCursor - Math.floor(this.colorCursor);
      this.colorCursor = (this.colorCursor + 0.18) % pal.length;

      const c1 = pal[idx];
      const c2 = pal[nextIdx];
      return [
        (c1[0] + (c2[0] - c1[0]) * t) * boost,
        (c1[1] + (c2[1] - c1[1]) * t) * boost,
        (c1[2] + (c2[2] - c1[2]) * t) * boost
      ];
    }

    splat(x, y, dx, dy, color) {
      const gl = this.gl;
      const aspect = this.canvas.width / Math.max(1, this.canvas.height);
      const radius = (this.config.splatRadius / 100.0) * (aspect > 1 ? aspect : 1);

      // Velocity splat
      const p = this.programs.splat;
      gl.useProgram(p.program);
      gl.uniform1i(p.uniforms.uTarget, this.velocity.read.attach(0));
      gl.uniform1f(p.uniforms.aspectRatio, aspect);
      gl.uniform2f(p.uniforms.point, x, y);
      gl.uniform3f(p.uniforms.color, dx, dy, 0.0);
      gl.uniform1f(p.uniforms.radius, radius);
      this.blit(this.velocity.write);
      this.velocity.swap();

      // Dye splat
      gl.uniform1i(p.uniforms.uTarget, this.dye.read.attach(0));
      gl.uniform3f(p.uniforms.color, color[0], color[1], color[2]);
      gl.uniform1f(p.uniforms.radius, radius * 1.15);
      this.blit(this.dye.write);
      this.dye.swap();
    }

    burst(cx = 0.5, cy = 0.5) {
      const spokes = 8;
      for (let i = 0; i < spokes; i++) {
        const ang = (i / spokes) * Math.PI * 2 + Math.random() * 0.25;
        const speed = 380 + Math.random() * 240;
        const dx = Math.cos(ang) * speed;
        const dy = Math.sin(ang) * speed;
        const ox = cx + Math.cos(ang) * 0.025;
        const oy = cy + Math.sin(ang) * 0.025;
        this.splat(ox, oy, dx, dy, this.nextColor(0.85));
      }
    }

    clear() {
      const gl = this.gl;
      const p = this.programs.clear;
      gl.useProgram(p.program);
      gl.uniform1f(p.uniforms.value, 0.0);

      gl.uniform1i(p.uniforms.uTexture, this.dye.read.attach(0));
      this.blit(this.dye.write);
      this.dye.swap();

      gl.uniform1i(p.uniforms.uTexture, this.velocity.read.attach(0));
      this.blit(this.velocity.write);
      this.velocity.swap();
    }

    step(dt) {
      const gl = this.gl;
      const clampedDt = Math.min(dt, 0.01667);

      // 1. Curl
      let p = this.programs.curl;
      gl.useProgram(p.program);
      gl.uniform2f(p.uniforms.texelSize, this.velocity.texelSizeX, this.velocity.texelSizeY);
      gl.uniform1i(p.uniforms.uVelocity, this.velocity.read.attach(0));
      this.blit(this.curl);

      // 2. Vorticity confinement
      p = this.programs.vorticity;
      gl.useProgram(p.program);
      gl.uniform2f(p.uniforms.texelSize, this.velocity.texelSizeX, this.velocity.texelSizeY);
      gl.uniform1i(p.uniforms.uVelocity, this.velocity.read.attach(0));
      gl.uniform1i(p.uniforms.uCurl, this.curl.attach(1));
      gl.uniform1f(p.uniforms.curl, this.config.curl);
      gl.uniform1f(p.uniforms.dt, clampedDt);
      this.blit(this.velocity.write);
      this.velocity.swap();

      // 3. Divergence
      p = this.programs.divergence;
      gl.useProgram(p.program);
      gl.uniform2f(p.uniforms.texelSize, this.velocity.texelSizeX, this.velocity.texelSizeY);
      gl.uniform1i(p.uniforms.uVelocity, this.velocity.read.attach(0));
      this.blit(this.divergence);

      // 4. Clear pressure slightly
      p = this.programs.clear;
      gl.useProgram(p.program);
      gl.uniform1i(p.uniforms.uTexture, this.pressure.read.attach(0));
      gl.uniform1f(p.uniforms.value, 0.8);
      this.blit(this.pressure.write);
      this.pressure.swap();

      // 5. Pressure Jacobi solver
      p = this.programs.pressure;
      gl.useProgram(p.program);
      gl.uniform2f(p.uniforms.texelSize, this.velocity.texelSizeX, this.velocity.texelSizeY);
      gl.uniform1i(p.uniforms.uDivergence, this.divergence.attach(0));
      for (let i = 0; i < this.config.pressureIterations; i++) {
        gl.uniform1i(p.uniforms.uPressure, this.pressure.read.attach(1));
        this.blit(this.pressure.write);
        this.pressure.swap();
      }

      // 6. Subtract pressure gradient from velocity
      p = this.programs.gradSub;
      gl.useProgram(p.program);
      gl.uniform2f(p.uniforms.texelSize, this.velocity.texelSizeX, this.velocity.texelSizeY);
      gl.uniform1i(p.uniforms.uPressure, this.pressure.read.attach(0));
      gl.uniform1i(p.uniforms.uVelocity, this.velocity.read.attach(1));
      this.blit(this.velocity.write);
      this.velocity.swap();

      // 7. Advect velocity
      p = this.programs.advection;
      gl.useProgram(p.program);
      gl.uniform2f(p.uniforms.texelSize, this.velocity.texelSizeX, this.velocity.texelSizeY);
      gl.uniform2f(p.uniforms.dyeTexelSize, this.velocity.texelSizeX, this.velocity.texelSizeY);
      const velId = this.velocity.read.attach(0);
      gl.uniform1i(p.uniforms.uVelocity, velId);
      gl.uniform1i(p.uniforms.uSource, velId);
      gl.uniform1f(p.uniforms.dt, clampedDt);
      gl.uniform1f(p.uniforms.dissipation, this.config.velocityDissipation);
      this.blit(this.velocity.write);
      this.velocity.swap();

      // 8. Advect dye
      gl.uniform2f(p.uniforms.dyeTexelSize, this.dye.texelSizeX, this.dye.texelSizeY);
      gl.uniform1i(p.uniforms.uVelocity, this.velocity.read.attach(0));
      gl.uniform1i(p.uniforms.uSource, this.dye.read.attach(1));
      gl.uniform1f(p.uniforms.dissipation, this.config.dyeDissipation);
      this.blit(this.dye.write);
      this.dye.swap();
    }

    render() {
      const gl = this.gl;
      const p = this.programs.display;
      const bg = PALETTES[this.paletteKey].bg;
      gl.useProgram(p.program);
      gl.uniform2f(p.uniforms.texelSize, 1.0 / this.canvas.width, 1.0 / this.canvas.height);
      gl.uniform1i(p.uniforms.uTexture, this.dye.read.attach(0));
      gl.uniform3f(p.uniforms.uBgColor, bg[0], bg[1], bg[2]);
      gl.uniform1f(p.uniforms.uShading, this.config.shading ? 1.0 : 0.0);
      this.blit(null);
    }
  }

  global.FluidSimulation = FluidSimulation;
  global.FLUID_PALETTES = PALETTES;
})(window);

// Meadow — Cinematic WebGL GLSL Volumetric Sky, Clouds & Living Farm Shader
// 100% GPU procedural art: Rayleigh/Mie sky scattering, directional-lit FBM volumetric clouds,
// aerial-perspective misty mountains, backlit spinning windmill, warm-lit farmhouse silhouette,
// wind-rippled golden meadow waves, fireflies, pollen, rain/petals & ACES filmic tone mapping.
(function (global) {
  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }

  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;

    uniform vec2 uRes;
    uniform float uTime;
    uniform float uDay;       // 0..1 (0=midnight, 0.24=dawn, 0.48=day, 0.77=dusk)
    uniform float uWind;
    uniform float uWeather;   // 0=clear, 1=rain, 2=petals
    uniform vec2 uMouse;      // -1..1 gentle parallax
    uniform vec3 uClick;      // xy=uv, z=strength

    // --- Noise & FBM primitives ---
    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash12(i);
      float b = hash12(i + vec2(1.0, 0.0));
      float c = hash12(i + vec2(0.0, 1.0));
      float d = hash12(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    const mat2 ROT = mat2(0.80, -0.60, 0.60, 0.80);

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p = ROT * p * 2.04 + vec2(1.7, 9.2);
        a *= 0.5;
      }
      return v;
    }

    float fbmLow(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p = ROT * p * 2.02 + vec2(3.1, 4.7);
        a *= 0.5;
      }
      return v;
    }

    // Smooth terrain height profiles
    float mtnFarH(float x) {
      return 0.44 + 0.068 * sin(x * 2.4 + 0.5) + 0.032 * sin(x * 5.7 - 1.2) + 0.025 * fbmLow(vec2(x * 3.8, 1.2));
    }
    float mtnMidH(float x) {
      return 0.375 + 0.048 * sin(x * 3.1 + 2.4) + 0.018 * sin(x * 7.2) + 0.016 * fbmLow(vec2(x * 5.2, 4.5));
    }
    float hillNearH(float x) {
      return 0.315 + 0.032 * sin(x * 2.2 - 0.8) + 0.012 * cos(x * 5.5);
    }
    float meadowRidgeH(float x) {
      return 0.255 + 0.028 * cos(x * 1.9 + 0.6) + 0.008 * sin(x * 4.8);
    }

    // --- Volumetric Cloud Density (projected onto sky plane for authentic 3D horizon perspective!) ---
    float cloudDensity(vec2 p, float t) {
      vec2 q = p + vec2(t * 0.035, 0.0);
      float n1 = fbm(q * 1.15);
      float n2 = fbm(q * 2.45 + vec2(n1 * 0.65, -t * 0.02));
      float d = n1 * 0.68 + n2 * 0.32;
      float cov = mix(0.46, 0.34, step(0.5, uWeather) * step(uWeather, 1.5)); // thicker in rain
      return smoothstep(cov, cov + 0.34, d);
    }

    // --- ACES Filmic Tone Mapping ---
    vec3 aces(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec2 uv = vUv;
      float aspect = uRes.x / max(1.0, uRes.y);

      // Gentle 2.5D parallax offset
      vec2 cam = uMouse * vec2(0.014, 0.008);
      vec2 p = vec2((uv.x - 0.5) * aspect, uv.y) - cam;

      // Time-of-day weights
      float sunPhase = (uDay - 0.22) * 6.2831853;
      float sunElev = sin(sunPhase);                     // -1 midnight .. +1 noon
      float dayW   = smoothstep(-0.08, 0.38, sunElev);
      float nightW = smoothstep(0.12, -0.32, sunElev);
      float twiW   = clamp(1.0 - abs(sunElev - 0.05) * 3.1, 0.0, 1.0); // dawn & dusk golden hour!
      float rainW  = smoothstep(0.4, 1.0, uWeather) * (1.0 - smoothstep(1.4, 2.0, uWeather));

      // Sun & Moon positions
      float sunX = mix(-0.62, 0.62, clamp((uDay - 0.18) / 0.64, 0.0, 1.0)) * aspect * 0.68;
      float sunY = 0.36 + clamp(sunElev, -0.25, 1.0) * 0.46;
      vec2 sunPos = vec2(sunX, sunY);
      vec2 moonPos = vec2(aspect * 0.29, 0.80);

      // --- 1. ATMOSPHERIC RAYLEIGH / MIE SKY ---
      vec3 skyDayTop   = vec3(0.14, 0.42, 0.78);
      vec3 skyDayBot   = vec3(0.68, 0.87, 0.96);
      vec3 skyTwiTop   = vec3(0.16, 0.14, 0.36);
      vec3 skyTwiBot   = vec3(0.98, 0.54, 0.32);
      vec3 skyNightTop = vec3(0.015, 0.028, 0.075);
      vec3 skyNightBot = vec3(0.06, 0.10, 0.22);

      vec3 skyTop = skyDayTop * dayW + skyTwiTop * twiW + skyNightTop * nightW;
      vec3 skyBot = skyDayBot * dayW + skyTwiBot * twiW + skyNightBot * nightW;
      skyTop /= max(0.001, dayW + twiW + nightW);
      skyBot /= max(0.001, dayW + twiW + nightW);

      // Overcast softening in rain
      skyTop = mix(skyTop, vec3(0.22, 0.28, 0.36) * (1.0 - nightW * 0.75), rainW * 0.55);
      skyBot = mix(skyBot, vec3(0.45, 0.52, 0.58) * (1.0 - nightW * 0.75), rainW * 0.45);

      float skyGrad = pow(clamp((uv.y - 0.28) / 0.72, 0.0, 1.0), 0.72);
      vec3 col = mix(skyBot, skyTop, skyGrad);

      // Sun disc + Mie scattering glow
      float dSun = length(p - sunPos);
      float sunVis = smoothstep(-0.14, 0.12, sunElev) * (1.0 - rainW * 0.65);
      vec3 sunColor = mix(vec3(1.0, 0.48, 0.22), vec3(1.0, 0.96, 0.85), dayW);
      col += sunColor * exp(-dSun * 3.8) * 0.52 * sunVis;
      col += vec3(1.0, 0.96, 0.86) * exp(-dSun * 22.0) * 1.15 * sunVis;

      // Golden horizon atmospheric band
      float horizGlow = exp(-abs(uv.y - 0.40) * 8.5) * (twiW * 0.55 + dayW * 0.12);
      col += mix(vec3(1.0, 0.68, 0.42), vec3(1.0, 0.95, 0.82), dayW) * horizGlow;

      // --- 2. NIGHT STARFIELD, MILKY WAY & CRESCENT MOON ---
      if (nightW > 0.05 && uv.y > 0.34) {
        // Subtle Milky Way diagonal FBM band
        vec2 mwUv = ROT * (p * vec2(1.4, 2.2)) + vec2(0.2, 0.4);
        float mwBand = exp(-abs(mwUv.y - 0.85) * 4.5) * fbm(mwUv * 3.5);
        col += vec3(0.26, 0.36, 0.62) * mwBand * nightW * 0.38;

        // Crisp multi-scale twinkling stars
        vec2 starGrid = floor(p * 175.0);
        float sh = hash12(starGrid);
        if (sh > 0.986) {
          vec2 cellUv = fract(p * 175.0) - 0.5;
          float sd = length(cellUv);
          float tw = 0.55 + 0.45 * sin(uTime * (2.0 + fract(sh * 53.0) * 3.0) + sh * 100.0);
          float starB = smoothstep(0.28, 0.02, sd) * tw * nightW * smoothstep(0.34, 0.55, uv.y);
          vec3 sTint = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.92, 0.78), fract(sh * 19.0));
          col += sTint * starB * 1.4;
        }

        // Luminous Crescent Moon (true SDF subtraction, never darkens clouds!)
        float dm = length(p - moonPos);
        float dmCut = length(p - (moonPos + vec2(0.014, 0.008)));
        float moonDisc = smoothstep(0.032, 0.029, dm) * smoothstep(0.024, 0.028, dmCut);
        col += vec3(0.72, 0.84, 1.0) * exp(-dm * 7.5) * 0.32 * nightW;
        col += vec3(1.0, 0.97, 0.88) * moonDisc * nightW * 1.25;
      }

      // --- 3. VOLUMETRIC DIRECTIONALLY-LIT FBM CLOUDS (3D Perspective Sky Plane!) ---
      if (uv.y > 0.33) {
        float persp = 1.0 / (uv.y - 0.24);
        vec2 cloudUv = vec2(p.x * persp * 0.52, persp * 0.42);
        float windShift = uTime * (0.45 + uWind * 0.25);

        float dens = cloudDensity(cloudUv, windShift);
        if (dens > 0.01) {
          // Directional light-marching toward sun for realistic silver-lining & shadow volume!
          vec2 toSun = normalize(sunPos - p) * vec2(0.14, 0.08);
          float densSun = cloudDensity(cloudUv + toSun * 0.8, windShift);
          float lit = clamp(0.62 + (dens - densSun) * 1.65, 0.12, 1.0);
          float rim = pow(clamp(1.0 - dSun * 1.1, 0.0, 1.0), 3.0) * sunVis;

          vec3 cLitDay   = vec3(1.00, 0.99, 0.97);
          vec3 cShDay    = vec3(0.58, 0.71, 0.84);
          vec3 cLitTwi   = vec3(1.00, 0.72, 0.46);
          vec3 cShTwi    = vec3(0.32, 0.22, 0.38);
          vec3 cLitNight = vec3(0.24, 0.33, 0.52);
          vec3 cShNight  = vec3(0.06, 0.09, 0.18);

          vec3 cLit = (cLitDay * dayW + cLitTwi * twiW + cLitNight * nightW) / max(0.001, dayW + twiW + nightW);
          vec3 cSh  = (cShDay * dayW + cShTwi * twiW + cShNight * nightW) / max(0.001, dayW + twiW + nightW);

          vec3 cloudCol = mix(cSh, cLit, lit) + sunColor * rim * 0.48;
          // Fade clouds gently into distant horizon haze
          float horizFade = smoothstep(0.34, 0.50, uv.y);
          col = mix(col, cloudCol, dens * horizFade * 0.94);
        }
      }

      // --- 4. AERIAL-PERSPECTIVE MISTY MOUNTAINS & ROLLING HILLS ---
      vec3 fogCol = mix(skyBot, vec3(1.0, 0.76, 0.52), twiW * 0.45);
      fogCol = mix(fogCol, vec3(0.08, 0.13, 0.26), nightW * 0.85);

      // Layer A: Far Misty Mountain Range
      float hFar = mtnFarH(p.x * 0.95);
      if (uv.y < hFar) {
        float slope = (mtnFarH(p.x * 0.95 + 0.01) - hFar) * 32.0;
        float shade = clamp(0.55 - slope * 0.55, 0.25, 1.0);
        vec3 mCol = mix(vec3(0.18, 0.34, 0.36), vec3(0.34, 0.52, 0.48), shade);
        mCol *= mix(vec3(1.0), vec3(1.05, 0.72, 0.58), twiW * 0.7);
        mCol *= mix(vec3(1.0), vec3(0.18, 0.25, 0.42), nightW);
        // Aerial perspective fog mist
        mCol = mix(mCol, fogCol, 0.46);
        col = mix(col, mCol, smoothstep(hFar, hFar - 0.003, uv.y));
      }

      // Layer B: Mid Sunlit Rolling Valley Hills
      float hMid = mtnMidH(p.x * 1.15);
      if (uv.y < hMid) {
        float slope = (mtnMidH(p.x * 1.15 + 0.01) - hMid) * 38.0;
        float shade = clamp(0.58 - slope * 0.65, 0.22, 1.0);
        float tex = fbmLow(vec2(p.x * 14.0, uv.y * 32.0));
        vec3 hCol = mix(vec3(0.24, 0.42, 0.26), vec3(0.56, 0.68, 0.32), shade * 0.75 + tex * 0.25);
        hCol *= mix(vec3(1.0), vec3(1.12, 0.68, 0.42), twiW * 0.8);
        hCol *= mix(vec3(1.0), vec3(0.15, 0.22, 0.36), nightW);
        hCol = mix(hCol, fogCol, 0.26);
        col = mix(col, hCol, smoothstep(hMid, hMid - 0.003, uv.y));
      }

      // Layer C: Near Pastoral Hill with Farmhouse Silhouette, Glowing Windows & Spinning Windmill!
      float hNear = hillNearH(p.x * 1.35);
      if (uv.y < hNear) {
        float tex = fbmLow(vec2(p.x * 20.0, uv.y * 45.0));
        vec3 nCol = mix(vec3(0.22, 0.38, 0.20), vec3(0.54, 0.64, 0.26), tex);
        // Subtle sunlit golden meadow stripes in valley
        float cropStripe = smoothstep(0.45, 0.75, sin(p.x * 95.0)) * smoothstep(0.18, 0.04, abs(p.x - 0.02)) * smoothstep(0.23, 0.27, uv.y);
        nCol = mix(nCol, vec3(0.16, 0.34, 0.22), cropStripe * 0.45);
        nCol *= mix(vec3(1.0), vec3(1.10, 0.62, 0.38), twiW * 0.85);
        nCol *= mix(vec3(1.0), vec3(0.12, 0.18, 0.30), nightW);
        nCol = mix(nCol, fogCol, 0.12);
        col = mix(col, nCol, smoothstep(hNear, hNear - 0.003, uv.y));
      }

      // --- 5. BACKLIT FARMHOUSE, GLOWING WINDOWS, CHIMNEY SMOKE & SPINNING WINDMILL ---
      vec3 structDark = mix(vec3(0.16, 0.22, 0.24), vec3(0.12, 0.10, 0.16), twiW);
      structDark = mix(structDark, vec3(0.04, 0.06, 0.11), nightW);
      vec3 structLit  = mix(vec3(0.86, 0.88, 0.86), vec3(0.92, 0.68, 0.50), twiW);
      structLit = mix(structLit, vec3(0.18, 0.24, 0.36), nightW);

      // 5a. Tall Steel Windpump on Left Ridge (p.x ~ -0.48)
      vec2 wmBase = vec2(-0.48, hillNearH(-0.48 * 1.35) - 0.01);
      vec2 wmTop  = wmBase + vec2(0.0, 0.195);
      // Tapered steel tower
      if (p.y > wmBase.y && p.y < wmTop.y) {
        float tf = (p.y - wmBase.y) / (wmTop.y - wmBase.y);
        float halfW = mix(0.019, 0.0035, tf);
        float dx = abs(p.x - wmBase.x);
        float leg = smoothstep(0.0024, 0.001, abs(dx - halfW));
        float brace = smoothstep(0.0018, 0.0006, abs(sin(tf * 22.0) * halfW - dx)) * step(dx, halfW);
        float towerMask = clamp(leg + brace * 0.85, 0.0, 1.0);
        col = mix(col, structDark, towerMask * 0.92);
      }
      // Spinning 12-blade turbine wheel!
      vec2 wRel = p - wmTop;
      float wDist = length(wRel);
      if (wDist < 0.052) {
        float wAng = atan(wRel.y, wRel.x) + uTime * (1.35 + abs(uWind) * 1.4);
        float blades = smoothstep(0.35, 0.72, cos(wAng * 12.0)) * smoothstep(0.050, 0.045, wDist) * smoothstep(0.008, 0.013, wDist);
        float rim = smoothstep(0.0028, 0.001, abs(wDist - 0.036)) + smoothstep(0.009, 0.006, wDist);
        float rotorMask = clamp(blades * 0.85 + rim, 0.0, 1.0);
        col = mix(col, structDark, rotorMask * 0.92);
      }

      // 5b. Cozy Gabled Farmhouse on Right Ridge (p.x ~ 0.36)
      vec2 fhBase = vec2(0.36, hillNearH(0.36 * 1.35) - 0.012);
      vec2 fRel = p - fhBase;
      float wallMask = step(abs(fRel.x), 0.056) * step(0.0, fRel.y) * step(fRel.y, 0.046);
      float roofMask = step(0.044, fRel.y) * step(fRel.y, 0.088 - abs(fRel.x) * 0.62) * step(abs(fRel.x), 0.068);
      float chimMask = step(abs(fRel.x - 0.032), 0.007) * step(0.055, fRel.y) * step(fRel.y, 0.098);

      if (wallMask > 0.5) {
        vec3 wCol = mix(structLit, structDark, smoothstep(-0.01, 0.02, fRel.x));
        col = wCol;
      }
      if (roofMask > 0.5 || chimMask > 0.5) {
        col = mix(structDark, vec3(0.34, 0.42, 0.50), dayW * 0.55);
      }

      // Warm Glowing Farmhouse Windows & Porch Light (at Dusk & Night!)
      float lampW = clamp(nightW * 1.1 + twiW * 0.85, 0.0, 1.0);
      vec2 win1 = fhBase + vec2(-0.026, 0.024);
      vec2 win2 = fhBase + vec2(0.006, 0.024);
      vec2 win3 = fhBase + vec2(0.032, 0.022);
      float wRect1 = step(abs(p.x - win1.x), 0.007) * step(abs(p.y - win1.y), 0.009);
      float wRect2 = step(abs(p.x - win2.x), 0.007) * step(abs(p.y - win2.y), 0.009);
      float wRect3 = step(abs(p.x - win3.x), 0.006) * step(abs(p.y - win3.y), 0.008);
      float winMask = clamp(wRect1 + wRect2 + wRect3, 0.0, 1.0);
      if (winMask > 0.5) {
        col = mix(vec3(0.14, 0.22, 0.30), vec3(1.0, 0.86, 0.46), lampW);
      }
      if (lampW > 0.05) {
        float wGlow = exp(-length(p - (fhBase + vec2(0.0, 0.024))) * 14.0) * lampW;
        col += vec3(1.0, 0.72, 0.30) * wGlow * 0.55;
      }

      // Soft Curling FBM Chimney Smoke
      vec2 smOrigin = fhBase + vec2(0.032, 0.098);
      vec2 smRel = p - smOrigin;
      if (smRel.y > 0.0 && smRel.y < 0.22) {
        float driftX = smRel.y * (0.45 + uWind * 0.35) + sin(smRel.y * 28.0 - uTime * 2.0) * 0.014;
        float spread = 0.012 + smRel.y * 0.22;
        float smEnv = exp(-pow((smRel.x - driftX) / spread, 2.0)) * smoothstep(0.0, 0.03, smRel.y) * smoothstep(0.22, 0.05, smRel.y);
        float smTex = fbmLow(vec2(smRel.x * 26.0 - uTime * 0.7, smRel.y * 22.0 - uTime * 1.4));
        vec3 smCol = mix(vec3(0.92, 0.94, 0.96), vec3(0.32, 0.40, 0.56), nightW);
        col = mix(col, smCol, smEnv * smTex * 0.58);
      }

      // --- 6. LUSH WIND-RIPPLED FOREGROUND GOLDEN MEADOW SEA (Domain-Warped FBM!) ---
      float hMeadow = meadowRidgeH(p.x * 1.45);
      // Organic swaying grass tips along the meadow ridge crest
      float crestSway = sin(p.x * 58.0 - uTime * (2.6 + uWind * 1.4)) * 0.005 + fbmLow(vec2(p.x * 42.0 - uTime * 0.8, 2.0)) * 0.012;
      float mEdge = hMeadow + crestSway;

      if (uv.y < mEdge) {
        float depth = clamp((mEdge - uv.y) / max(0.001, mEdge), 0.0, 1.0); // 0 at ridge -> 1 at very bottom
        float windPhase = uTime * (1.8 + uWind * 1.05);

        // Large-scale traveling wind waves sweeping across the meadow
        float windWave = fbmLow(vec2(p.x * 2.8 - windPhase * 0.65, depth * 3.2));
        // Fine diagonal wind-swept grass/wheat blades (no horizontal banding!)
        vec2 bladeUv = vec2(p.x * (34.0 + depth * 18.0) - depth * 12.0 + windWave * 2.4, depth * 7.5);
        float fineBlades = fbm(bladeUv);

        // Interactive cursor breeze ripple
        float clickWave = 0.0;
        if (uClick.z > 0.01) {
          float cd = length(uv - uClick.xy);
          clickWave = sin(cd * 42.0 - uTime * 9.0) * exp(-cd * 6.5) * uClick.z * 0.35;
        }

        // Rich golden-amber sunlit wheat tones with shimmering wind-crest highlights
        vec3 gDark = vec3(0.20, 0.15, 0.05);
        vec3 gMid  = vec3(0.62, 0.46, 0.15);
        vec3 gLit  = vec3(0.96, 0.82, 0.38);

        float shimmer = smoothstep(0.38, 0.78, windWave + clickWave) * (0.45 + 0.55 * fineBlades);
        vec3 grassCol = mix(gDark, gMid, smoothstep(0.20, 0.74, fineBlades));
        grassCol = mix(grassCol, gLit, shimmer * (0.60 + 0.40 * depth));

        // Time-of-day grading on the grass sea
        grassCol *= mix(vec3(1.0), vec3(1.16, 0.64, 0.36), twiW * 0.88);
        grassCol *= mix(vec3(1.0), vec3(0.14, 0.20, 0.32), nightW);

        // Soft backlit rim glow along the ridge crest
        float crestRim = exp(-depth * 14.0) * (dayW * 0.22 + twiW * 0.58);
        grassCol += sunColor * crestRim;

        col = mix(col, grassCol, smoothstep(mEdge, mEdge - 0.004, uv.y));
      }

      // --- 7. FLOATING GOLDEN POLLEN (DAY) / GLOWING FIREFLIES (NIGHT) ---
      for (int i = 0; i < 18; i++) {
        float fi = float(i);
        float seed = fract(sin(fi * 78.233) * 43758.5453);
        float fx = fract(seed * 1.7 + uTime * (0.018 + seed * 0.02) * (1.0 + uWind * 0.4)) * aspect - aspect * 0.5;
        float fy = 0.06 + fract(seed * 3.1) * 0.36 + sin(uTime * (1.2 + seed) + fi) * 0.035;
        float d = length(p - vec2(fx, fy));
        float pulse = 0.25 + 0.75 * (0.5 + 0.5 * sin(uTime * (2.2 + seed * 2.0) + fi * 2.1));

        // Fireflies at dusk/night, golden pollen motes by day
        float glowSize = mix(0.006, 0.015, nightW);
        float intensity = exp(-d / glowSize) * pulse;
        vec3 moteCol = mix(vec3(1.0, 0.94, 0.70) * 0.35, vec3(0.95, 1.0, 0.48) * 1.1, clamp(nightW + twiW * 0.6, 0.0, 1.0));
        col += moteCol * intensity;
      }

      // --- 8. WEATHER OVERLAYS (RAIN STREAKS / FALLING SAKURA PETALS) ---
      if (rainW > 0.05) {
        vec2 rUv = p * vec2(28.0, 6.0) + vec2(uTime * 3.2, uTime * 11.5);
        float rCell = hash12(floor(rUv));
        if (rCell > 0.90) {
          vec2 rf = fract(rUv);
          float streak = smoothstep(0.08, 0.0, abs(rf.x - 0.5)) * smoothstep(0.0, 0.4, rf.y) * smoothstep(1.0, 0.5, rf.y);
          col += vec3(0.65, 0.78, 0.90) * streak * rainW * 0.35;
        }
      }
      if (uWeather > 1.5) {
        for (int i = 0; i < 16; i++) {
          float fi = float(i);
          float s = fract(sin(fi * 45.164) * 19384.23);
          float px = fract(s * 2.3 + uTime * (0.045 + s * 0.03) + sin(uTime + fi) * 0.02) * aspect - aspect * 0.5;
          float py = fract(s * 4.1 - uTime * (0.055 + s * 0.025));
          float pd = length(p - vec2(px, py));
          col = mix(col, mix(vec3(1.0, 0.80, 0.88), vec3(0.62, 0.55, 0.70), nightW), smoothstep(0.007, 0.002, pd) * 0.85);
        }
      }

      // --- 9. FILMIC ACES TONE MAPPING & SUBTLE CINEMATIC VIGNETTE ---
      col = aces(col);
      vec2 vDist = uv - 0.5;
      col *= 1.0 - dot(vDist, vDist) * mix(0.28, 0.58, nightW);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  class FarmEngine {
    constructor(canvas, audio) {
      this.canvas = canvas;
      this.audio = audio;

      this.timeMode = 'auto';
      this.weather = 'clear'; // clear | rain | petals
      this.dayCycle = 0.70;   // Open on breathtaking Golden Hour sunset!
      this.time = 0;

      this.windBase = 0.65;
      this.windGust = 0;
      this.targetParallax = { x: 0, y: 0 };
      this.parallax = { x: 0, y: 0 };
      this.clickWave = { x: 0.5, y: 0.2, strength: 0 };

      this.initGL();
      this.resize();
    }

    initGL() {
      const gl = this.canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true }) ||
                 this.canvas.getContext('experimental-webgl', { antialias: false, alpha: false });
      if (!gl) throw new Error('WebGL not supported');
      this.gl = gl;

      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(sh));
        }
        return sh;
      };

      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(prog));
      }
      gl.useProgram(prog);
      this.program = prog;

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      this.u = {
        res: gl.getUniformLocation(prog, 'uRes'),
        time: gl.getUniformLocation(prog, 'uTime'),
        day: gl.getUniformLocation(prog, 'uDay'),
        wind: gl.getUniformLocation(prog, 'uWind'),
        weather: gl.getUniformLocation(prog, 'uWeather'),
        mouse: gl.getUniformLocation(prog, 'uMouse'),
        click: gl.getUniformLocation(prog, 'uClick')
      };
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5); // crisp & super smooth 60fps!
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    setTimeMode(mode) {
      this.timeMode = mode;
      const fixed = { dawn: 0.24, day: 0.48, dusk: 0.70, night: 0.96 };
      if (fixed[mode] !== undefined) this.dayCycle = fixed[mode];
    }

    setWeather(w) { this.weather = w; }
    addWindGust(amount) { this.windGust = clamp(this.windGust + amount, -2.5, 2.5); }
    setParallax(nx, ny) {
      this.targetParallax.x = clamp(nx, -1, 1);
      this.targetParallax.y = clamp(ny, -1, 1);
    }

    handleClick(x, y) {
      this.addWindGust(0.9);
      this.clickWave.x = x / Math.max(1, this.width);
      this.clickWave.y = 1.0 - y / Math.max(1, this.height);
      this.clickWave.strength = 1.0;
      if (this.audio) this.audio.playHappyPop(0.95 + Math.random() * 0.35);
    }

    update(dt) {
      const dtSec = Math.min(dt / 1000, 0.05);
      this.time += dtSec;

      if (this.timeMode === 'auto') {
        this.dayCycle = (this.dayCycle + dtSec / 110) % 1;
      }

      const sunElev = Math.sin((this.dayCycle - 0.22) * Math.PI * 2);
      if (this.audio) this.audio.setAtmosphere(sunElev < -0.1, this.weather === 'rain');

      this.parallax.x += (this.targetParallax.x - this.parallax.x) * Math.min(1, dtSec * 4.0);
      this.parallax.y += (this.targetParallax.y - this.parallax.y) * Math.min(1, dtSec * 4.0);
      this.windGust *= Math.pow(0.95, dtSec * 60);
      this.clickWave.strength = Math.max(0, this.clickWave.strength - dtSec * 0.9);
    }

    render() {
      const gl = this.gl;
      const weatherId = this.weather === 'rain' ? 1.0 : this.weather === 'petals' ? 2.0 : 0.0;

      gl.uniform2f(this.u.res, this.canvas.width, this.canvas.height);
      gl.uniform1f(this.u.time, this.time);
      gl.uniform1f(this.u.day, this.dayCycle);
      gl.uniform1f(this.u.wind, this.windBase + this.windGust);
      gl.uniform1f(this.u.weather, weatherId);
      gl.uniform2f(this.u.mouse, this.parallax.x, this.parallax.y);
      gl.uniform3f(this.u.click, this.clickWave.x, this.clickWave.y, this.clickWave.strength);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  global.FarmEngine = FarmEngine;
})(window);

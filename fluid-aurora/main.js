// Aurora — Interaction, Autopilot Aurora Flow, Controls & PNG Export
(function () {
  const canvas = document.getElementById('fluid-canvas');
  const audio = new window.FluidAudio();
  const sim = new window.FluidSimulation(canvas);

  let paused = false;
  let zenMode = false;
  let lastTime = performance.now();
  let lastUserAction = performance.now();
  let autoFlowTimer = 0;

  // Track active pointers (supports multi-touch & mouse)
  const pointers = new Map();

  // DOM Elements
  const paletteSubtitle = document.getElementById('palette-subtitle');
  const paletteBtns = document.querySelectorAll('.palette-btn');
  const btnAudio = document.getElementById('btn-audio');
  const btnPause = document.getElementById('btn-pause');
  const btnSettings = document.getElementById('btn-settings');
  const btnZen = document.getElementById('btn-zen');
  const btnZenRestore = document.getElementById('btn-zen-restore');
  const btnBurst = document.getElementById('btn-burst');
  const btnClear = document.getElementById('btn-clear');
  const btnSnapshot = document.getElementById('btn-snapshot');
  const btnReset = document.getElementById('btn-reset');
  const drawer = document.getElementById('settings-drawer');
  const dragHint = document.getElementById('drag-hint');

  // Sliders & toggles
  const elCurl = document.getElementById('param-curl');
  const elDye = document.getElementById('param-dye');
  const elVel = document.getElementById('param-vel');
  const elRadius = document.getElementById('param-radius');
  const elShading = document.getElementById('param-shading');
  const elAuto = document.getElementById('param-auto');

  function setPalette(key) {
    document.body.dataset.palette = key;
    sim.setPalette(key);
    audio.setPalette(key);
    paletteSubtitle.textContent = window.FLUID_PALETTES[key].subtitle;
    paletteBtns.forEach((b) => b.classList.toggle('active', b.dataset.palette === key));
    // Inject a gentle signature ribbon of the new palette
    sim.burst(0.5, 0.5);
  }

  function toggleAudio() {
    const on = audio.toggle();
    btnAudio.classList.toggle('active', on);
    btnAudio.setAttribute('aria-pressed', String(on));
    btnAudio.querySelector('.icon-sound-off').classList.toggle('hidden', on);
    btnAudio.querySelector('.icon-sound-on').classList.toggle('hidden', !on);
  }

  function togglePause() {
    paused = !paused;
    btnPause.classList.toggle('active', paused);
    btnPause.setAttribute('aria-pressed', String(paused));
    btnPause.querySelector('.icon-pause').classList.toggle('hidden', paused);
    btnPause.querySelector('.icon-play').classList.toggle('hidden', !paused);
  }

  function toggleSettings() {
    const open = drawer.classList.toggle('open');
    btnSettings.classList.toggle('active', open);
    btnSettings.setAttribute('aria-expanded', String(open));
    drawer.setAttribute('aria-hidden', String(!open));
  }

  function toggleZen() {
    zenMode = !zenMode;
    document.body.classList.toggle('zen-mode', zenMode);
    btnZenRestore.classList.toggle('hidden', !zenMode);
  }

  function triggerBurst() {
    const cx = 0.25 + Math.random() * 0.5;
    const cy = 0.25 + Math.random() * 0.5;
    sim.burst(cx, cy);
    audio.playBurst();
  }

  function exportPNG() {
    sim.render();
    const link = document.createElement('a');
    link.download = `aurora-${sim.paletteKey}-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function resetParams() {
    sim.config.curl = 32;
    sim.config.dyeDissipation = 0.985;
    sim.config.velocityDissipation = 0.988;
    sim.config.splatRadius = 0.24;
    sim.config.shading = true;
    sim.config.autoFlow = true;

    elCurl.value = 32;
    document.getElementById('val-curl').textContent = '32';
    elDye.value = 98.5;
    document.getElementById('val-dye').textContent = '98.5%';
    elVel.value = 98.8;
    document.getElementById('val-vel').textContent = '98.8%';
    elRadius.value = 0.24;
    document.getElementById('val-radius').textContent = '0.24';
    elShading.checked = true;
    elAuto.checked = true;
  }

  // Bind UI controls
  paletteBtns.forEach((b) => b.addEventListener('click', () => setPalette(b.dataset.palette)));
  btnAudio.addEventListener('click', toggleAudio);
  btnPause.addEventListener('click', togglePause);
  btnSettings.addEventListener('click', toggleSettings);
  btnZen.addEventListener('click', toggleZen);
  btnZenRestore.addEventListener('click', toggleZen);
  btnBurst.addEventListener('click', triggerBurst);
  btnClear.addEventListener('click', () => sim.clear());
  btnSnapshot.addEventListener('click', exportPNG);
  btnReset.addEventListener('click', resetParams);

  elCurl.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    sim.config.curl = v;
    document.getElementById('val-curl').textContent = String(v);
  });

  elDye.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    sim.config.dyeDissipation = v / 100;
    document.getElementById('val-dye').textContent = `${v.toFixed(1)}%`;
  });

  elVel.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    sim.config.velocityDissipation = v / 100;
    document.getElementById('val-vel').textContent = `${v.toFixed(1)}%`;
  });

  elRadius.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    sim.config.splatRadius = v;
    document.getElementById('val-radius').textContent = v.toFixed(2);
  });

  elShading.addEventListener('change', (e) => {
    sim.config.shading = e.target.checked;
  });

  elAuto.addEventListener('change', (e) => {
    sim.config.autoFlow = e.target.checked;
  });

  // Pointer helpers (WebGL UV: origin at bottom-left)
  function getNormCoords(clientX, clientY) {
    return {
      x: clientX / Math.max(1, window.innerWidth),
      y: 1.0 - clientY / Math.max(1, window.innerHeight)
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    dragHint.classList.add('faded');
    lastUserAction = performance.now();

    const pos = getNormCoords(e.clientX, e.clientY);
    const color = sim.nextColor(0.85);
    pointers.set(e.pointerId, { x: pos.x, y: pos.y, color });

    // Gentle initial bloom on click
    const ang = Math.random() * Math.PI * 2;
    sim.splat(pos.x, pos.y, Math.cos(ang) * 140, Math.sin(ang) * 140, color);
    audio.onFlow(0.35, pos.y);
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    lastUserAction = performance.now();

    const pos = getNormCoords(e.clientX, e.clientY);
    const dx = pos.x - p.x;
    const dy = pos.y - p.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 0.0005) {
      // Gently cycle color along stroke
      p.color = sim.nextColor(0.75);
      const force = 6200;
      const vx = Math.max(-1400, Math.min(1400, dx * force));
      const vy = Math.max(-1400, Math.min(1400, dy * force));
      sim.splat(pos.x, pos.y, vx, vy, p.color);
      audio.onFlow(Math.min(1, dist * 24), pos.y);
    }

    p.x = pos.x;
    p.y = pos.y;
  });

  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size === 0) audio.relaxFilter();
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (e.code === 'Space') {
      e.preventDefault();
      togglePause();
    } else if (k === 'b') {
      triggerBurst();
    } else if (k === 'c') {
      sim.clear();
    } else if (k === 'p') {
      exportPNG();
    } else if (k === 'h') {
      toggleZen();
    } else if (k === 'm') {
      toggleAudio();
    } else if (k === 's') {
      toggleSettings();
    }
  });

  window.addEventListener('resize', () => sim.resize());

  // Gentle opening aurora ribbon
  setTimeout(() => {
    sim.burst(0.5, 0.5);
  }, 80);

  // Main render loop
  function frame(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    if (!paused) {
      // Ambient autopilot aurora ribbons when idle
      if (sim.config.autoFlow && pointers.size === 0 && now - lastUserAction > 2600) {
        autoFlowTimer += dt;
        if (autoFlowTimer > 1.35) {
          autoFlowTimer = 0;
          const t = now * 0.00045;
          const x = 0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.7));
          const y = 0.25 + 0.5 * (0.5 + 0.5 * Math.cos(t * 1.3));
          const ang = t * 2.4 + Math.random() * 1.2;
          const spd = 260 + Math.random() * 180;
          sim.splat(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, sim.nextColor(0.55));
        }
      }

      sim.step(dt);
      sim.render();
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();

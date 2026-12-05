// Aetherium — UI Bindings, Input & Animation Loop
(function () {
  const canvas = document.getElementById('ecosystem-canvas');
  const audio = new window.AmbientAudio();
  const eco = new window.Ecosystem(canvas, audio);

  const PRESETS = {
    balanced: { count: 220, separation: 1.5, alignment: 1.1, cohesion: 1.0, perception: 68, maxSpeed: 3.4, predators: 1 },
    tight:    { count: 280, separation: 1.0, alignment: 2.2, cohesion: 2.3, perception: 88, maxSpeed: 3.8, predators: 1 },
    chaotic:  { count: 180, separation: 2.4, alignment: 0.4, cohesion: 0.5, perception: 52, maxSpeed: 3.2, predators: 0 },
    turbo:    { count: 320, separation: 1.6, alignment: 1.8, cohesion: 1.4, perception: 76, maxSpeed: 5.8, predators: 2 }
  };

  let paused = false;
  let zenMode = false;
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let lastFeedDrop = 0;
  let rightMouseDown = false;

  // DOM Elements
  const statBoids = document.getElementById('stat-boids');
  const statFps = document.getElementById('stat-fps');
  const themeSubtitle = document.getElementById('theme-subtitle');
  const themeButtons = document.querySelectorAll('.theme-btn');
  const toolButtons = document.querySelectorAll('.tool-btn');
  const presetButtons = document.querySelectorAll('.preset-chip');

  const btnAudio = document.getElementById('btn-audio');
  const btnPause = document.getElementById('btn-pause');
  const btnSettings = document.getElementById('btn-settings');
  const btnZen = document.getElementById('btn-zen');
  const btnZenRestore = document.getElementById('btn-zen-restore');
  const drawer = document.getElementById('settings-drawer');

  const sliders = {
    count: document.getElementById('param-count'),
    separation: document.getElementById('param-separation'),
    alignment: document.getElementById('param-alignment'),
    cohesion: document.getElementById('param-cohesion'),
    perception: document.getElementById('param-perception'),
    maxSpeed: document.getElementById('param-speed'),
    predators: document.getElementById('param-predators')
  };

  const outputs = {
    count: document.getElementById('val-count'),
    separation: document.getElementById('val-separation'),
    alignment: document.getElementById('val-alignment'),
    cohesion: document.getElementById('val-cohesion'),
    perception: document.getElementById('val-perception'),
    maxSpeed: document.getElementById('val-speed'),
    predators: document.getElementById('val-predators')
  };

  const trailsCheckbox = document.getElementById('param-trails');

  function syncUIFromParams() {
    Object.keys(sliders).forEach((key) => {
      sliders[key].value = eco.params[key];
      outputs[key].textContent = eco.params[key];
    });
    trailsCheckbox.checked = eco.params.trails;
    statBoids.textContent = `${eco.params.count} 隻生物`;
  }

  function applyPreset(name) {
    const preset = PRESETS[name];
    if (!preset) return;
    Object.assign(eco.params, preset);
    eco.syncBoidCount();
    eco.syncPredatorCount();
    syncUIFromParams();
  }

  function setTheme(themeKey) {
    document.body.dataset.theme = themeKey;
    eco.setTheme(themeKey);
    themeSubtitle.textContent = window.ECOSYSTEM_THEMES[themeKey].name;
    themeButtons.forEach((b) => b.classList.toggle('active', b.dataset.theme === themeKey));
  }

  function setTool(tool) {
    eco.pointer.tool = tool;
    toolButtons.forEach((b) => b.classList.toggle('active', b.dataset.tool === tool));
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
    const isOpen = drawer.classList.toggle('open');
    btnSettings.classList.toggle('active', isOpen);
    btnSettings.setAttribute('aria-expanded', String(isOpen));
    drawer.setAttribute('aria-hidden', String(!isOpen));
  }

  function toggleZenMode() {
    zenMode = !zenMode;
    document.body.classList.toggle('zen-mode', zenMode);
    btnZenRestore.classList.toggle('hidden', !zenMode);
  }

  // Bind UI events
  themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => setTheme(btn.dataset.theme));
  });

  toolButtons.forEach((btn) => {
    btn.addEventListener('click', () => setTool(btn.dataset.tool));
  });

  presetButtons.forEach((btn) => {
    btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
  });

  Object.keys(sliders).forEach((key) => {
    sliders[key].addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      eco.params[key] = val;
      outputs[key].textContent = val;
      if (key === 'count') {
        eco.syncBoidCount();
        statBoids.textContent = `${val} 隻生物`;
      } else if (key === 'predators') {
        eco.syncPredatorCount();
      }
    });
  });

  trailsCheckbox.addEventListener('change', (e) => {
    eco.params.trails = e.target.checked;
  });

  document.getElementById('btn-reset-params').addEventListener('click', () => {
    applyPreset('balanced');
    eco.params.trails = true;
    trailsCheckbox.checked = true;
  });

  document.getElementById('btn-clear-obstacles').addEventListener('click', () => {
    eco.obstacles = [];
  });

  document.getElementById('btn-clear-food').addEventListener('click', () => {
    eco.foods = [];
  });

  btnAudio.addEventListener('click', toggleAudio);
  btnPause.addEventListener('click', togglePause);
  btnSettings.addEventListener('click', toggleSettings);
  btnZen.addEventListener('click', toggleZenMode);
  btnZenRestore.addEventListener('click', toggleZenMode);

  // Canvas pointer interactions
  function handleToolAction(x, y, isInitialClick) {
    const tool = eco.pointer.tool;
    if (tool === 'feed') {
      const now = performance.now();
      if (isInitialClick || now - lastFeedDrop > 90) {
        eco.addFood(x, y);
        if (isInitialClick) audio.playChime(0.35, 5);
        lastFeedDrop = now;
      }
    } else if (tool === 'scatter') {
      if (isInitialClick) eco.triggerScatter(x, y);
    } else if (tool === 'obstacle') {
      eco.addObstacle(x, y);
    }
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const x = e.clientX;
    const y = e.clientY;
    eco.pointer.x = x;
    eco.pointer.y = y;

    if (e.button === 2) {
      rightMouseDown = true;
      eco.eraseObstacleNear(x, y);
      return;
    }

    eco.pointer.active = true;
    handleToolAction(x, y, true);
  });

  canvas.addEventListener('pointermove', (e) => {
    const x = e.clientX;
    const y = e.clientY;
    eco.pointer.x = x;
    eco.pointer.y = y;

    if (rightMouseDown) {
      eco.eraseObstacleNear(x, y);
      return;
    }

    if (eco.pointer.active) {
      handleToolAction(x, y, false);
    }
  });

  const endPointer = () => {
    eco.pointer.active = false;
    rightMouseDown = false;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') {
      e.preventDefault();
      togglePause();
    } else if (e.key === 'h' || e.key === 'H') {
      toggleZenMode();
    } else if (e.key === 'm' || e.key === 'M') {
      toggleAudio();
    } else if (e.key === 's' || e.key === 'S') {
      toggleSettings();
    } else if (e.key === '1') {
      setTool('feed');
    } else if (e.key === '2') {
      setTool('attract');
    } else if (e.key === '3') {
      setTool('vortex');
    } else if (e.key === '4') {
      setTool('scatter');
    } else if (e.key === '5') {
      setTool('obstacle');
    }
  });

  window.addEventListener('resize', () => eco.resize());

  // Main animation loop
  function frame(now) {
    const dt = now - lastTime;
    lastTime = now;

    if (!paused) {
      eco.update(dt);
      eco.render();
    }

    fpsAccum += dt;
    fpsFrames++;
    if (fpsAccum >= 500) {
      const fps = Math.round((fpsFrames * 1000) / fpsAccum);
      statFps.textContent = `${fps} FPS`;
      fpsAccum = 0;
      fpsFrames = 0;
    }

    requestAnimationFrame(frame);
  }

  syncUIFromParams();
  eco.drawBackground(true);
  requestAnimationFrame(frame);
})();

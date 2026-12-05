// Pluvio — Controls, Smooth Fog Wiping, Live Clock & Main Loop
(function () {
  const canvas = document.getElementById('rain-canvas');
  const sound = new window.RainSoundscape();
  const engine = new window.RainEngine(canvas, sound);

  let mode = 'wipe'; // 'wipe' | 'drop'
  let zenMode = false;
  let pointerDown = false;
  let lastPt = null;
  let lastTime = performance.now();

  // DOM Elements
  const clockEl = document.getElementById('clock-time');
  const sceneLabelEl = document.getElementById('scene-label');
  const sceneBtns = document.querySelectorAll('.scene-btn');
  const modeBtns = document.querySelectorAll('.dock-btn[data-mode]');
  const btnAudio = document.getElementById('btn-audio');
  const btnMixer = document.getElementById('btn-mixer');
  const btnZen = document.getElementById('btn-zen');
  const btnZenRestore = document.getElementById('btn-zen-restore');
  const btnWiper = document.getElementById('btn-wiper');
  const btnRefog = document.getElementById('btn-refog');
  const btnLightning = document.getElementById('btn-lightning');
  const audioPrompt = document.getElementById('audio-prompt');
  const audioBadge = document.getElementById('audio-status-badge');
  const drawer = document.getElementById('mixer-drawer');

  // Update live clock
  function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    clockEl.textContent = `${hh}:${mm}`;
  }
  updateClock();
  setInterval(updateClock, 10000);

  function setScene(key) {
    document.body.dataset.scene = key;
    engine.setScene(key);
    sceneLabelEl.textContent = window.RAIN_SCENES[key].label;
    sceneBtns.forEach((b) => b.classList.toggle('active', b.dataset.scene === key));
  }

  function setMode(m) {
    mode = m;
    modeBtns.forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
  }

  function toggleAudio() {
    const on = sound.toggle();
    btnAudio.classList.toggle('active', on);
    btnAudio.setAttribute('aria-pressed', String(on));
    btnAudio.querySelector('.icon-sound-off').classList.toggle('hidden', on);
    btnAudio.querySelector('.icon-sound-on').classList.toggle('hidden', !on);
    audioBadge.textContent = on ? '播放中' : '靜音中';
    audioBadge.classList.toggle('live', on);
    if (on) audioPrompt.classList.add('hidden');
  }

  function toggleMixer() {
    const open = drawer.classList.toggle('open');
    btnMixer.classList.toggle('active', open);
    btnMixer.setAttribute('aria-expanded', String(open));
    drawer.setAttribute('aria-hidden', String(!open));
  }

  function toggleZen() {
    zenMode = !zenMode;
    document.body.classList.toggle('zen-mode', zenMode);
    btnZenRestore.classList.toggle('hidden', !zenMode);
  }

  // Bind UI buttons
  sceneBtns.forEach((btn) => btn.addEventListener('click', () => setScene(btn.dataset.scene)));
  modeBtns.forEach((btn) => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
  btnAudio.addEventListener('click', toggleAudio);
  audioPrompt.addEventListener('click', toggleAudio);
  btnMixer.addEventListener('click', toggleMixer);
  btnZen.addEventListener('click', toggleZen);
  btnZenRestore.addEventListener('click', toggleZen);
  btnWiper.addEventListener('click', () => engine.triggerWiper());
  btnRefog.addEventListener('click', () => engine.fillFog(Math.max(0.45, engine.params.fogDensity)));
  btnLightning.addEventListener('click', () => engine.triggerLightning());

  // Weather sliders
  const rainSlider = document.getElementById('param-rain');
  const windSlider = document.getElementById('param-wind');
  const fogSlider = document.getElementById('param-fog');
  const refogCheck = document.getElementById('param-refog');

  rainSlider.addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10);
    document.getElementById('val-rain').textContent = `${v}%`;
    engine.params.rainIntensity = v / 100;
    sound.setRainIntensity(v / 100);
  });

  windSlider.addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10);
    document.getElementById('val-wind').textContent = `${v}°`;
    engine.params.windAngle = v;
  });

  fogSlider.addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10);
    document.getElementById('val-fog').textContent = `${v}%`;
    engine.params.fogDensity = v / 100;
    engine.fillFog(v / 100);
  });

  refogCheck.addEventListener('change', (e) => {
    engine.params.autoRefog = e.target.checked;
  });

  // Audio volume sliders
  const volMap = [
    ['vol-rain', 'val-vol-rain', 'rain'],
    ['vol-thunder', 'val-vol-thunder', 'thunder'],
    ['vol-fire', 'val-vol-fire', 'fire'],
    ['vol-lofi', 'val-vol-lofi', 'lofi']
  ];
  volMap.forEach(([id, outId, channel]) => {
    const el = document.getElementById(id);
    el.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      document.getElementById(outId).textContent = `${v}%`;
      sound.setVolume(channel, v / 100);
    });
  });

  // Smooth interpolated pointer wiping or drop spawning
  function applyPointerStroke(x, y) {
    if (mode === 'wipe') {
      if (lastPt) {
        const dist = Math.hypot(x - lastPt.x, y - lastPt.y);
        const steps = Math.max(1, Math.ceil(dist / 8));
        for (let i = 1; i <= steps; i++) {
          const ix = lastPt.x + ((x - lastPt.x) * i) / steps;
          const iy = lastPt.y + ((y - lastPt.y) * i) / steps;
          engine.wipeFog(ix, iy, 36);
        }
      } else {
        engine.wipeFog(x, y, 36);
      }
    } else if (mode === 'drop') {
      engine.spawnDrop(x + (Math.random() - 0.5) * 10, y + (Math.random() - 0.5) * 10, 4.6 + Math.random() * 3.4);
    }
    lastPt = { x, y };
  }

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointerDown = true;
    lastPt = null;
    applyPointerStroke(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointerDown) return;
    applyPointerStroke(e.clientX, e.clientY);
  });

  const endStroke = () => {
    pointerDown = false;
    lastPt = null;
  };
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === 'h') toggleZen();
    else if (k === 'm') toggleAudio();
    else if (k === 's') toggleMixer();
    else if (k === 'w') engine.triggerWiper();
    else if (k === 'f') engine.fillFog(Math.max(0.45, engine.params.fogDensity));
    else if (k === '1') setMode('wipe');
    else if (k === '2') setMode('drop');
  });

  window.addEventListener('resize', () => engine.resize());

  // Main render loop
  function frame(now) {
    const dt = now - lastTime;
    lastTime = now;
    engine.update(dt);
    engine.render();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();

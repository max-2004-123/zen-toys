// Hyperion — Controls, Warp Boost, Steering & Telemetry Loop
(function () {
  const canvas = document.getElementById('space-canvas');
  const audio = new window.SpaceAudio();
  const engine = new window.WarpEngine(canvas, audio);

  let zenMode = false;
  let lastTime = performance.now();

  const sectorSubtitle = document.getElementById('sector-subtitle');
  const sectorBtns = document.querySelectorAll('.sector-btn');
  const btnAudio = document.getElementById('btn-audio');
  const btnSettings = document.getElementById('btn-settings');
  const btnZen = document.getElementById('btn-zen');
  const btnZenRestore = document.getElementById('btn-zen-restore');
  const btnBoost = document.getElementById('btn-boost');
  const btnReset = document.getElementById('btn-reset');
  const drawer = document.getElementById('settings-drawer');
  const cockpitOverlay = document.getElementById('cockpit-overlay');
  const statWarp = document.getElementById('stat-warp');
  const statLy = document.getElementById('stat-ly');

  const speedSlider = document.getElementById('param-speed');
  const starsSlider = document.getElementById('param-stars');
  const trailSlider = document.getElementById('param-trail');
  const cockpitCheck = document.getElementById('param-cockpit');

  function setSector(key) {
    document.body.dataset.sector = key;
    engine.setSector(key);
    sectorSubtitle.textContent = window.SPACE_SECTORS[key].subtitle;
    sectorBtns.forEach((b) => b.classList.toggle('active', b.dataset.sector === key));
  }

  function setBoost(on) {
    engine.boosting = on;
    btnBoost.classList.toggle('boosting', on);
  }

  function toggleAudio() {
    const on = audio.toggle();
    btnAudio.classList.toggle('active', on);
    btnAudio.setAttribute('aria-pressed', String(on));
    btnAudio.querySelector('.icon-sound-off').classList.toggle('hidden', on);
    btnAudio.querySelector('.icon-sound-on').classList.toggle('hidden', !on);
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

  sectorBtns.forEach((b) => b.addEventListener('click', () => setSector(b.dataset.sector)));
  btnAudio.addEventListener('click', toggleAudio);
  btnSettings.addEventListener('click', toggleSettings);
  btnZen.addEventListener('click', toggleZen);
  btnZenRestore.addEventListener('click', toggleZen);

  btnBoost.addEventListener('pointerdown', (e) => { e.stopPropagation(); setBoost(true); });
  window.addEventListener('pointerup', () => setBoost(false));
  window.addEventListener('pointercancel', () => setBoost(false));

  btnReset.addEventListener('click', () => {
    engine.params.baseSpeed = 1.4;
    speedSlider.value = 1.4;
    document.getElementById('val-speed').textContent = '1.4x';
  });

  speedSlider.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    engine.params.baseSpeed = v;
    document.getElementById('val-speed').textContent = `${v.toFixed(1)}x`;
  });

  starsSlider.addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10);
    engine.params.starCount = v;
    document.getElementById('val-stars').textContent = String(v);
    engine.syncStars();
  });

  trailSlider.addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10);
    engine.params.trailStrength = v / 100;
    document.getElementById('val-trail').textContent = `${v}%`;
  });

  cockpitCheck.addEventListener('change', (e) => {
    cockpitOverlay.classList.toggle('hidden', !e.target.checked);
  });

  // Mouse steering & hold-to-warp on canvas
  window.addEventListener('pointermove', (e) => {
    engine.targetSteer.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    engine.targetSteer.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  });

  canvas.addEventListener('pointerdown', () => setBoost(true));

  // Mouse wheel throttle
  window.addEventListener('wheel', (e) => {
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    engine.params.baseSpeed = Math.max(0.2, Math.min(10, engine.params.baseSpeed + delta));
    speedSlider.value = engine.params.baseSpeed.toFixed(1);
    document.getElementById('val-speed').textContent = `${engine.params.baseSpeed.toFixed(1)}x`;
  }, { passive: true });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') {
      e.preventDefault();
      setBoost(true);
    } else if (e.key.toLowerCase() === 'm') {
      toggleAudio();
    } else if (e.key.toLowerCase() === 'h') {
      toggleZen();
    } else if (e.key.toLowerCase() === 's') {
      toggleSettings();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') setBoost(false);
  });

  window.addEventListener('resize', () => engine.resize());

  function frame(now) {
    const dt = now - lastTime;
    lastTime = now;

    engine.update(dt);
    engine.render();

    statWarp.textContent = `WARP ${engine.currentWarp.toFixed(2)}`;
    statLy.textContent = `${engine.distanceLY.toFixed(2)} LY`;

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();

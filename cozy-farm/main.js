// Meadow — Wallpaper Clock, Breeze Dragging, Controls & Loop
(function () {
  const canvas = document.getElementById('farm-canvas');
  const audio = new window.FarmAudio();
  const engine = new window.FarmEngine(canvas, audio);

  let zenMode = false;
  let showClock = true;
  let lastX = null;
  let pointerDown = false;
  let lastTime = performance.now();

  const wpClock = document.getElementById('wallpaper-clock');
  const wpTime = document.getElementById('wp-time');
  const wpDate = document.getElementById('wp-date');
  const farmSubtitle = document.getElementById('farm-subtitle');
  const farmHint = document.getElementById('farm-hint');

  const timeBtns = document.querySelectorAll('.pill-btn[data-time]');
  const weatherBtns = document.querySelectorAll('.pill-btn[data-weather]');
  const btnClock = document.getElementById('btn-clock');
  const btnAudio = document.getElementById('btn-audio');
  const btnZen = document.getElementById('btn-zen');
  const btnZenRestore = document.getElementById('btn-zen-restore');

  const TIME_NAMES = {
    auto: '自動日夜 · 療癒微風小農場',
    dawn: '清晨微光 · 露珠小農場',
    day: '晴日微風 · 陽光小農場',
    dusk: '金色黃昏 · 炊煙小農場',
    night: '星空螢火 · 靜夜小農場'
  };

  function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    wpTime.textContent = `${hh}:${mm}`;

    const days = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
    wpDate.textContent = `${now.getMonth() + 1} 月 ${now.getDate()} 日 ${days[now.getDay()]} · 微風小農場`;
  }
  updateClock();
  setInterval(updateClock, 10000);

  function toggleClock() {
    showClock = !showClock;
    wpClock.classList.toggle('hidden-clock', !showClock);
    btnClock.classList.toggle('active', showClock);
    btnClock.setAttribute('aria-pressed', String(showClock));
  }

  function toggleAudio() {
    const on = audio.toggle();
    btnAudio.classList.toggle('active', on);
    btnAudio.setAttribute('aria-pressed', String(on));
    btnAudio.querySelector('.icon-sound-off').classList.toggle('hidden', on);
    btnAudio.querySelector('.icon-sound-on').classList.toggle('hidden', !on);
  }

  function toggleZen() {
    zenMode = !zenMode;
    document.body.classList.toggle('zen-mode', zenMode);
    btnZenRestore.classList.toggle('hidden', !zenMode);
  }

  timeBtns.forEach((b) => b.addEventListener('click', () => {
    const mode = b.dataset.time;
    engine.setTimeMode(mode);
    farmSubtitle.textContent = TIME_NAMES[mode];
    timeBtns.forEach((x) => x.classList.toggle('active', x === b));
  }));

  weatherBtns.forEach((b) => b.addEventListener('click', () => {
    engine.setWeather(b.dataset.weather);
    weatherBtns.forEach((x) => x.classList.toggle('active', x === b));
  }));

  btnClock.addEventListener('click', toggleClock);
  btnAudio.addEventListener('click', toggleAudio);
  btnZen.addEventListener('click', toggleZen);
  btnZenRestore.addEventListener('click', toggleZen);

  canvas.addEventListener('pointerdown', (e) => {
    farmHint.classList.add('faded');
    pointerDown = true;
    lastX = e.clientX;
    engine.handleClick(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointermove', (e) => {
    engine.setParallax(
      (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2,
      (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2
    );
    if (lastX !== null) {
      const dx = e.clientX - lastX;
      if (Math.abs(dx) > 2) {
        engine.addWindGust(dx * (pointerDown ? 0.025 : 0.008));
      }
    }
    lastX = e.clientX;
  });

  window.addEventListener('pointerup', () => { pointerDown = false; });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === 'h') toggleZen();
    else if (k === 'm') toggleAudio();
    else if (k === 't') toggleClock();
  });

  window.addEventListener('resize', () => engine.resize());

  function frame(now) {
    const dt = now - lastTime;
    lastTime = now;
    engine.update(dt);
    engine.render();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();

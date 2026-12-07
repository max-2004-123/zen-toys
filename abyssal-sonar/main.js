// Nautilus — Controls, Ping Triggers & Loop
(function () {
  const canvas = document.getElementById('sonar-canvas');
  const audio = new window.SonarAudio();
  const contactEl = document.getElementById('contact-readout');
  const subtitleEl = document.getElementById('sonar-subtitle');

  const engine = new window.SonarEngine(canvas, audio, (msg) => {
    contactEl.textContent = msg;
  });

  let zenMode = false;
  let lastTime = performance.now();

  const phosphorBtns = document.querySelectorAll('.phosphor-btn');
  const btnAudio = document.getElementById('btn-audio');
  const btnAuto = document.getElementById('btn-auto');
  const btnZen = document.getElementById('btn-zen');
  const btnZenRestore = document.getElementById('btn-zen-restore');
  const btnPing = document.getElementById('btn-ping');

  function setPhosphor(key) {
    document.body.dataset.phosphor = key;
    engine.setPhosphor(key);
    subtitleEl.textContent = window.SONAR_PHOSPHORS[key].name;
    phosphorBtns.forEach((b) => b.classList.toggle('active', b.dataset.phosphor === key));
  }

  function toggleAudio() {
    const on = audio.toggle();
    btnAudio.classList.toggle('active', on);
    btnAudio.setAttribute('aria-pressed', String(on));
    btnAudio.querySelector('.icon-sound-off').classList.toggle('hidden', on);
    btnAudio.querySelector('.icon-sound-on').classList.toggle('hidden', !on);
  }

  function toggleAuto() {
    engine.autoPing = !engine.autoPing;
    btnAuto.classList.toggle('active', engine.autoPing);
    btnAuto.setAttribute('aria-pressed', String(engine.autoPing));
  }

  function toggleZen() {
    zenMode = !zenMode;
    document.body.classList.toggle('zen-mode', zenMode);
    btnZenRestore.classList.toggle('hidden', !zenMode);
  }

  phosphorBtns.forEach((b) => b.addEventListener('click', () => setPhosphor(b.dataset.phosphor)));
  btnAudio.addEventListener('click', toggleAudio);
  btnAuto.addEventListener('click', toggleAuto);
  btnZen.addEventListener('click', toggleZen);
  btnZenRestore.addEventListener('click', toggleZen);
  btnPing.addEventListener('click', () => engine.emitPing());

  canvas.addEventListener('pointerdown', (e) => {
    engine.emitPing(e.clientX, e.clientY);
  });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (e.code === 'Space') {
      e.preventDefault();
      engine.emitPing();
    } else if (k === 'm') toggleAudio();
    else if (k === 'a') toggleAuto();
    else if (k === 'h') toggleZen();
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

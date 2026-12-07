// Lyra — Controls, Tools & Animation Loop
(function () {
  const canvas = document.getElementById('harp-canvas');
  const audio = new window.HarpAudio();
  const engine = new window.HarpEngine(canvas, audio);

  let tool = 'draw'; // draw | strum | emitter | erase
  let paused = false;
  let zenMode = false;
  let pointerDown = false;
  let lastPt = null;
  let lastTime = performance.now();

  const scaleSubtitle = document.getElementById('scale-subtitle');
  const scaleBtns = document.querySelectorAll('.scale-btn');
  const toolBtns = document.querySelectorAll('.tool-btn');
  const presetBtns = document.querySelectorAll('.preset-chip');

  const btnAudio = document.getElementById('btn-audio');
  const btnPause = document.getElementById('btn-pause');
  const btnSettings = document.getElementById('btn-settings');
  const btnZen = document.getElementById('btn-zen');
  const btnZenRestore = document.getElementById('btn-zen-restore');
  const btnClear = document.getElementById('btn-clear');
  const audioPrompt = document.getElementById('audio-prompt');
  const drawer = document.getElementById('settings-drawer');

  function syncAudioUI(on) {
    btnAudio.classList.toggle('active', on);
    btnAudio.setAttribute('aria-pressed', String(on));
    btnAudio.querySelector('.icon-sound-off').classList.toggle('hidden', on);
    btnAudio.querySelector('.icon-sound-on').classList.toggle('hidden', !on);
    if (on) audioPrompt.classList.add('hidden');
  }

  function toggleAudio() {
    syncAudioUI(audio.toggle());
  }

  function setScale(key) {
    audio.setScale(key);
    scaleSubtitle.textContent = window.HARP_SCALES[key].label;
    scaleBtns.forEach((b) => b.classList.toggle('active', b.dataset.scale === key));
    engine.refreshStringColors();
  }

  function setTool(t) {
    tool = t;
    toolBtns.forEach((b) => b.classList.toggle('active', b.dataset.tool === t));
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

  // UI Bindings
  scaleBtns.forEach((b) => b.addEventListener('click', () => setScale(b.dataset.scale)));
  toolBtns.forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
  presetBtns.forEach((b) => b.addEventListener('click', () => engine.loadPreset(b.dataset.preset)));

  btnAudio.addEventListener('click', toggleAudio);
  audioPrompt.addEventListener('click', toggleAudio);
  btnPause.addEventListener('click', togglePause);
  btnSettings.addEventListener('click', toggleSettings);
  btnZen.addEventListener('click', toggleZen);
  btnZenRestore.addEventListener('click', toggleZen);
  btnClear.addEventListener('click', () => engine.clearAll());

  document.getElementById('param-tempo').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    engine.params.tempo = v;
    document.getElementById('val-tempo').textContent = `${v.toFixed(2)} 秒`;
  });

  document.getElementById('param-gravity').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    engine.params.gravity = v;
    document.getElementById('val-gravity').textContent = v.toFixed(2);
  });

  document.getElementById('param-bounce').addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10);
    engine.params.bounce = v / 100;
    document.getElementById('val-bounce').textContent = `${v}%`;
  });

  document.getElementById('param-echo').addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10);
    audio.setEcho(v / 100);
    document.getElementById('val-echo').textContent = `${v}%`;
  });

  // Canvas pointer events
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const x = e.clientX;
    const y = e.clientY;

    if (e.button === 2) {
      engine.eraseNear(x, y);
      return;
    }

    pointerDown = true;
    lastPt = { x, y };

    if (tool === 'draw') {
      engine.draftString = { x1: x, y1: y, x2: x, y2: y };
    } else if (tool === 'emitter') {
      engine.addEmitter(x, y, 0);
      engine.spawnOrb(x, y);
    } else if (tool === 'erase') {
      engine.eraseNear(x, y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointerDown) return;
    const x = e.clientX;
    const y = e.clientY;

    if (tool === 'draw' && engine.draftString) {
      engine.draftString.x2 = x;
      engine.draftString.y2 = y;
    } else if (tool === 'strum' && lastPt) {
      engine.strumLine(lastPt.x, lastPt.y, x, y);
    } else if (tool === 'erase') {
      engine.eraseNear(x, y);
    }

    lastPt = { x, y };
  });

  const endPointer = () => {
    if (tool === 'draw' && engine.draftString) {
      const d = engine.draftString;
      const added = engine.addString(d.x1, d.y1, d.x2, d.y2);
      if (added) {
        engine.pluckString(added, (d.x1 + d.x2) * 0.5, (d.y1 + d.y2) * 0.5, 0.72);
      }
      engine.draftString = null;
    }
    pointerDown = false;
    lastPt = null;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (e.code === 'Space') { e.preventDefault(); togglePause(); }
    else if (k === 'm') toggleAudio();
    else if (k === 'h') toggleZen();
    else if (k === 's') toggleSettings();
    else if (k === '1') setTool('draw');
    else if (k === '2') setTool('strum');
    else if (k === '3') setTool('emitter');
    else if (k === '4') setTool('erase');
  });

  window.addEventListener('resize', () => engine.resize());

  function frame(now) {
    const dt = now - lastTime;
    lastTime = now;
    if (!paused) engine.update(dt);
    engine.render();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();

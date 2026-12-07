// Karesansui — Rake Gesture Interpolation, Stone Placement & Controls
(function () {
  const canvas = document.getElementById('garden-canvas');
  const audio = new window.GardenAudio();
  const engine = new window.GardenEngine(canvas, audio);

  let tool = 'rake5'; // rake3 | rake5 | rake7 | smooth | stone
  let zenMode = false;
  let pointerDown = false;
  let lastPt = null;
  let lastTime = performance.now();

  const moodSubtitle = document.getElementById('mood-subtitle');
  const moodBtns = document.querySelectorAll('.mood-btn');
  const toolBtns = document.querySelectorAll('.tool-btn');
  const btnAudio = document.getElementById('btn-audio');
  const btnRipples = document.getElementById('btn-ripples');
  const btnFlatten = document.getElementById('btn-flatten');
  const btnZen = document.getElementById('btn-zen');
  const btnZenRestore = document.getElementById('btn-zen-restore');
  const zenHint = document.getElementById('zen-hint');

  function setMood(key) {
    document.body.dataset.mood = key;
    engine.setMood(key);
    moodSubtitle.textContent = window.GARDEN_MOODS[key].subtitle;
    moodBtns.forEach((b) => b.classList.toggle('active', b.dataset.mood === key));
  }

  function setTool(t) {
    tool = t;
    toolBtns.forEach((b) => b.classList.toggle('active', b.dataset.tool === t));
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

  moodBtns.forEach((b) => b.addEventListener('click', () => setMood(b.dataset.mood)));
  toolBtns.forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
  btnAudio.addEventListener('click', toggleAudio);
  btnRipples.addEventListener('click', () => engine.rakeConcentricAroundStones());
  btnFlatten.addEventListener('click', () => engine.flattenSand(true));
  btnZen.addEventListener('click', toggleZen);
  btnZenRestore.addEventListener('click', toggleZen);

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    zenHint.classList.add('faded');
    const x = e.clientX;
    const y = e.clientY;

    if (e.button === 2) {
      engine.removeStoneNear(x, y);
      return;
    }

    if (tool === 'stone') {
      engine.addStone(x, y);
      return;
    }

    pointerDown = true;
    lastPt = { x, y };
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointerDown || !lastPt) return;
    const x = e.clientX;
    const y = e.clientY;
    const dx = x - lastPt.x;
    const dy = y - lastPt.y;
    const dist = Math.hypot(dx, dy);

    if (dist >= 3) {
      const steps = Math.max(1, Math.ceil(dist / 5));
      for (let i = 1; i <= steps; i++) {
        const ix = lastPt.x + (dx * i) / steps;
        const iy = lastPt.y + (dy * i) / steps;
        engine.rakeStamp(ix, iy, dx, dy, tool);
      }
      audio.onRakeMove(dist);
      lastPt = { x, y };
    }
  });

  const endPointer = () => {
    pointerDown = false;
    lastPt = null;
    audio.stopRake();
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === 'm') toggleAudio();
    else if (k === 'h') toggleZen();
    else if (k === 'r') engine.rakeConcentricAroundStones();
    else if (k === 'c') engine.flattenSand(true);
    else if (k === '1') setTool('rake3');
    else if (k === '2') setTool('rake5');
    else if (k === '3') setTool('rake7');
    else if (k === '4') setTool('smooth');
    else if (k === '5') setTool('stone');
  });

  window.addEventListener('resize', () => {
    engine.resize();
    engine.rakeHorizontalBase();
    engine.rakeConcentricAroundStones();
  });

  function frame(now) {
    const dt = now - lastTime;
    lastTime = now;
    engine.update(dt);
    engine.render();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();

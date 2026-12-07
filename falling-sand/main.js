// Alchemix — Controls, Continuous Brush Painting & Loop
(function () {
  const canvas = document.getElementById('sand-canvas');
  const engine = new window.SandEngine(canvas);

  let currentElement = 'sand';
  let brushRadius = 5;
  let paused = false;
  let zenMode = false;
  let pointerDown = false;
  let rightDown = false;
  let lastPt = null;

  const GRAV_LABELS = {
    normal: '正常重力 · 像素鍊金物理沙盒',
    zero: '無重力漂浮 · 微重力鍊金艙',
    reverse: '反重力上升 · 顛倒鍊金沙盒'
  };

  const gravSubtitle = document.getElementById('gravity-subtitle');
  const gravBtns = document.querySelectorAll('.grav-btn');
  const elBtns = document.querySelectorAll('.el-btn');
  const presetBtns = document.querySelectorAll('.preset-btn');

  const brushSlider = document.getElementById('param-brush');
  const brushOut = document.getElementById('val-brush');
  const btnPause = document.getElementById('btn-pause');
  const btnPresets = document.getElementById('btn-presets');
  const btnZen = document.getElementById('btn-zen');
  const btnZenRestore = document.getElementById('btn-zen-restore');
  const btnClear = document.getElementById('btn-clear');
  const drawer = document.getElementById('preset-drawer');

  function setGravity(mode) {
    engine.gravityMode = mode;
    gravSubtitle.textContent = GRAV_LABELS[mode];
    gravBtns.forEach((b) => b.classList.toggle('active', b.dataset.grav === mode));
  }

  function setElement(name) {
    currentElement = name;
    elBtns.forEach((b) => b.classList.toggle('active', b.dataset.el === name));
  }

  function setBrush(val) {
    brushRadius = Math.max(1, Math.min(14, val));
    brushSlider.value = brushRadius;
    brushOut.textContent = String(brushRadius);
  }

  function togglePause() {
    paused = !paused;
    btnPause.classList.toggle('active', paused);
    btnPause.setAttribute('aria-pressed', String(paused));
    btnPause.querySelector('.icon-pause').classList.toggle('hidden', paused);
    btnPause.querySelector('.icon-play').classList.toggle('hidden', !paused);
  }

  function togglePresets() {
    const open = drawer.classList.toggle('open');
    btnPresets.classList.toggle('active', open);
    btnPresets.setAttribute('aria-expanded', String(open));
    drawer.setAttribute('aria-hidden', String(!open));
  }

  function toggleZen() {
    zenMode = !zenMode;
    document.body.classList.toggle('zen-mode', zenMode);
    btnZenRestore.classList.toggle('hidden', !zenMode);
  }

  gravBtns.forEach((b) => b.addEventListener('click', () => setGravity(b.dataset.grav)));
  elBtns.forEach((b) => b.addEventListener('click', () => setElement(b.dataset.el)));
  presetBtns.forEach((b) => b.addEventListener('click', () => {
    engine.loadPreset(b.dataset.preset);
    if (drawer.classList.contains('open')) togglePresets();
  }));

  brushSlider.addEventListener('input', (e) => setBrush(parseInt(e.target.value, 10)));
  btnPause.addEventListener('click', togglePause);
  btnPresets.addEventListener('click', togglePresets);
  btnZen.addEventListener('click', toggleZen);
  btnZenRestore.addEventListener('click', toggleZen);
  btnClear.addEventListener('click', () => engine.clear());

  function paintStroke(x, y) {
    const el = rightDown ? 'erase' : currentElement;
    if (lastPt) {
      const dist = Math.hypot(x - lastPt.x, y - lastPt.y);
      const steps = Math.max(1, Math.ceil(dist / 6));
      for (let i = 1; i <= steps; i++) {
        const ix = lastPt.x + ((x - lastPt.x) * i) / steps;
        const iy = lastPt.y + ((y - lastPt.y) * i) / steps;
        engine.paint(ix, iy, el, brushRadius);
      }
    } else {
      engine.paint(x, y, el, brushRadius);
    }
    lastPt = { x, y };
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    if (e.button === 2) rightDown = true;
    pointerDown = true;
    lastPt = null;
    paintStroke(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointerDown) return;
    paintStroke(e.clientX, e.clientY);
  });

  const endPointer = () => {
    pointerDown = false;
    rightDown = false;
    lastPt = null;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  window.addEventListener('wheel', (e) => {
    setBrush(brushRadius + (e.deltaY < 0 ? 1 : -1));
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (e.code === 'Space') { e.preventDefault(); togglePause(); }
    else if (k === 'c') engine.clear();
    else if (k === 'h') toggleZen();
    else if (k === 's') togglePresets();
  });

  window.addEventListener('resize', () => engine.resize());

  function frame() {
    if (pointerDown && lastPt) {
      engine.paint(lastPt.x, lastPt.y, rightDown ? 'erase' : currentElement, brushRadius);
    }
    if (!paused) {
      engine.step();
    }
    engine.render();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();

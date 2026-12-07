// Kaleido — Rotating Mirror-Symmetry Mandala Light Painter & Chime Synth
(function () {
  const canvas = document.getElementById('kaleido-canvas');
  const ctx = canvas.getContext('2d');

  // Offscreen high-res mandala layer so rotation stays razor-sharp
  const paintCanvas = document.createElement('canvas');
  const pCtx = paintCanvas.getContext('2d');

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let paintSize = 1000;

  let symmetry = 12;
  let brush = 'prism'; // prism | stardust | neon
  let autoSpin = true;
  let fadeMode = false;
  let zenMode = false;

  let rotation = 0;
  let hue = 195;
  let pointerDown = false;
  let lastLocalPt = null;

  // Lightweight Pentatonic Shimmer Audio
  const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25, 783.99];
  let audioCtx = null;
  let audioEnabled = false;
  let lastChimeAt = 0;

  function playChime(normRadius) {
    if (!audioEnabled) return;
    const now = performance.now();
    if (now - lastChimeAt < 95) return;
    lastChimeAt = now;

    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const idx = Math.min(SCALE.length - 1, Math.max(0, Math.floor((1 - normRadius) * SCALE.length)));
    const freq = SCALE[idx];
    const t = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.08, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 1.15);
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const newSize = Math.ceil(Math.hypot(width, height));
    if (paintCanvas.width === 0) {
      paintSize = newSize;
      paintCanvas.width = paintSize;
      paintCanvas.height = paintSize;
    } else if (newSize > paintSize) {
      const temp = document.createElement('canvas');
      temp.width = paintCanvas.width;
      temp.height = paintCanvas.height;
      temp.getContext('2d').drawImage(paintCanvas, 0, 0);
      paintSize = newSize;
      paintCanvas.width = paintSize;
      paintCanvas.height = paintSize;
      pCtx.drawImage(temp, (paintSize - temp.width) * 0.5, (paintSize - temp.height) * 0.5);
    }
  }

  function screenToMandalaLocal(clientX, clientY) {
    const dx = clientX - width * 0.5;
    const dy = clientY - height * 0.5;
    const cos = Math.cos(-rotation);
    const sin = Math.sin(-rotation);
    return {
      x: dx * cos - dy * sin,
      y: dx * sin + dy * cos
    };
  }

  function drawSymmetricSegment(p1, p2, speed) {
    const cx = paintSize * 0.5;
    const cy = paintSize * 0.5;
    const sector = (Math.PI * 2) / symmetry;

    hue = (hue + 0.65 + Math.min(2.2, speed * 0.04)) % 360;
    const color = `hsl(${Math.round(hue)}, 96%, 68%)`;
    const colorAlt = `hsl(${Math.round((hue + 45) % 360)}, 98%, 78%)`;
    const lineW = Math.max(1.2, Math.min(6.5, 4.5 - speed * 0.05));

    pCtx.save();
    pCtx.translate(cx, cy);
    pCtx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < symmetry; i++) {
      pCtx.save();
      pCtx.rotate(i * sector);

      // Draw original + mirrored reflection across the sector axis
      for (let mirror = 0; mirror < 2; mirror++) {
        pCtx.save();
        if (mirror === 1) pCtx.scale(1, -1);

        if (brush === 'prism') {
          pCtx.strokeStyle = color;
          pCtx.lineWidth = lineW;
          pCtx.lineCap = 'round';
          pCtx.globalAlpha = 0.72;
          pCtx.beginPath();
          pCtx.moveTo(p1.x, p1.y);
          pCtx.lineTo(p2.x, p2.y);
          pCtx.stroke();

          pCtx.strokeStyle = '#ffffff';
          pCtx.lineWidth = Math.max(0.7, lineW * 0.35);
          pCtx.globalAlpha = 0.45;
          pCtx.stroke();
        } else if (brush === 'stardust') {
          for (let s = 0; s < 3; s++) {
            const t = Math.random();
            const sx = p1.x + (p2.x - p1.x) * t + (Math.random() - 0.5) * 14;
            const sy = p1.y + (p2.y - p1.y) * t + (Math.random() - 0.5) * 14;
            const sr = 0.8 + Math.random() * 2.4;
            pCtx.fillStyle = s === 0 ? '#ffffff' : colorAlt;
            pCtx.globalAlpha = 0.65;
            pCtx.beginPath();
            pCtx.arc(sx, sy, sr, 0, Math.PI * 2);
            pCtx.fill();
          }
        } else if (brush === 'neon') {
          const rad = Math.max(4, Math.min(26, 6 + speed * 0.35));
          pCtx.strokeStyle = color;
          pCtx.lineWidth = 1.4;
          pCtx.globalAlpha = 0.48;
          pCtx.beginPath();
          pCtx.arc(p2.x, p2.y, rad, 0, Math.PI * 2);
          pCtx.stroke();
        }

        pCtx.restore();
      }
      pCtx.restore();
    }

    pCtx.restore();
  }

  // Procedurally blossom a gorgeous geometric petal curve
  function blossomMandala() {
    const maxR = Math.min(width, height) * 0.36;
    const baseHue = Math.random() * 360;
    hue = baseHue;
    const loops = 2 + Math.floor(Math.random() * 3);
    const phase = Math.random() * Math.PI * 2;
    let prev = null;

    const steps = 95;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const r = maxR * (0.2 + 0.78 * Math.abs(Math.sin(t * loops * 0.5 + phase)));
      const pt = {
        x: Math.cos(t * 0.45) * r,
        y: Math.sin(t * 0.45) * r
      };
      if (prev) {
        drawSymmetricSegment(prev, pt, 14);
      }
      prev = pt;
    }
    playChime(0.35);
  }

  function clearCanvas() {
    pCtx.clearRect(0, 0, paintSize, paintSize);
  }

  function saveWallpaper() {
    const link = document.createElement('a');
    link.download = `kaleido-${symmetry}axis-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  // UI Bindings
  const symSubtitle = document.getElementById('sym-subtitle');
  const symBtns = document.querySelectorAll('.sym-btn');
  const brushBtns = document.querySelectorAll('.tool-btn[data-brush]');
  const btnAudio = document.getElementById('btn-audio');
  const btnSpin = document.getElementById('btn-spin');
  const btnFade = document.getElementById('btn-fade');
  const btnZen = document.getElementById('btn-zen');
  const btnZenRestore = document.getElementById('btn-zen-restore');

  symBtns.forEach((b) => b.addEventListener('click', () => {
    symmetry = parseInt(b.dataset.sym, 10);
    symSubtitle.textContent = `${symmetry} 軸鏡面 · 鏡面光影萬花筒`;
    symBtns.forEach((x) => x.classList.toggle('active', x === b));
  }));

  brushBtns.forEach((b) => b.addEventListener('click', () => {
    brush = b.dataset.brush;
    brushBtns.forEach((x) => x.classList.toggle('active', x === b));
  }));

  function toggleAudio() {
    audioEnabled = !audioEnabled;
    btnAudio.classList.toggle('active', audioEnabled);
    btnAudio.setAttribute('aria-pressed', String(audioEnabled));
    btnAudio.querySelector('.icon-sound-off').classList.toggle('hidden', audioEnabled);
    btnAudio.querySelector('.icon-sound-on').classList.toggle('hidden', !audioEnabled);
    if (audioEnabled) playChime(0.4);
  }

  function toggleSpin() {
    autoSpin = !autoSpin;
    btnSpin.classList.toggle('active', autoSpin);
    btnSpin.setAttribute('aria-pressed', String(autoSpin));
  }

  function toggleFade() {
    fadeMode = !fadeMode;
    btnFade.classList.toggle('active', fadeMode);
    btnFade.setAttribute('aria-pressed', String(fadeMode));
  }

  function toggleZen() {
    zenMode = !zenMode;
    document.body.classList.toggle('zen-mode', zenMode);
    btnZenRestore.classList.toggle('hidden', !zenMode);
  }

  btnAudio.addEventListener('click', toggleAudio);
  btnSpin.addEventListener('click', toggleSpin);
  btnFade.addEventListener('click', toggleFade);
  btnZen.addEventListener('click', toggleZen);
  btnZenRestore.addEventListener('click', toggleZen);
  document.getElementById('btn-blossom').addEventListener('click', blossomMandala);
  document.getElementById('btn-clear').addEventListener('click', clearCanvas);
  document.getElementById('btn-save').addEventListener('click', saveWallpaper);

  // Pointer Events
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointerDown = true;
    lastLocalPt = screenToMandalaLocal(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointerDown || !lastLocalPt) return;
    const pt = screenToMandalaLocal(e.clientX, e.clientY);
    const speed = Math.hypot(pt.x - lastLocalPt.x, pt.y - lastLocalPt.y);
    if (speed > 1.2) {
      drawSymmetricSegment(lastLocalPt, pt, speed);
      const normR = Math.min(1, Math.hypot(pt.x, pt.y) / (Math.min(width, height) * 0.5));
      playChime(normR);
      lastLocalPt = pt;
    }
  });

  const endPointer = () => {
    pointerDown = false;
    lastLocalPt = null;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === 'm') toggleAudio();
    else if (k === 'r') toggleSpin();
    else if (k === 'f') toggleFade();
    else if (k === 'h') toggleZen();
    else if (k === 'b') blossomMandala();
    else if (k === 'c') clearCanvas();
    else if (k === 'p') saveWallpaper();
    else if (k === '1') { brush = 'prism'; brushBtns.forEach((x) => x.classList.toggle('active', x.dataset.brush === 'prism')); }
    else if (k === '2') { brush = 'stardust'; brushBtns.forEach((x) => x.classList.toggle('active', x.dataset.brush === 'stardust')); }
    else if (k === '3') { brush = 'neon'; brushBtns.forEach((x) => x.classList.toggle('active', x.dataset.brush === 'neon')); }
  });

  window.addEventListener('resize', resize);

  function frame() {
    if (autoSpin) rotation += 0.0022;

    // Optional sparkler fade mode
    if (fadeMode) {
      pCtx.save();
      pCtx.globalCompositeOperation = 'destination-out';
      pCtx.fillStyle = 'rgba(0, 0, 0, 0.015)';
      pCtx.fillRect(0, 0, paintSize, paintSize);
      pCtx.restore();
    }

    // Deep starry backdrop
    const bg = ctx.createRadialGradient(
      width * 0.5, height * 0.5, 20,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.72
    );
    bg.addColorStop(0, '#100a24');
    bg.addColorStop(1, '#04030a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Faint mirror guide spokes
    ctx.save();
    ctx.translate(width * 0.5, height * 0.5);
    ctx.rotate(rotation);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    const guideR = Math.max(width, height) * 0.55;
    for (let i = 0; i < symmetry; i++) {
      const ang = (i / symmetry) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * guideR, Math.sin(ang) * guideR);
      ctx.stroke();
    }

    // Draw crisp rotated mandala canvas
    ctx.drawImage(paintCanvas, -paintSize * 0.5, -paintSize * 0.5);
    ctx.restore();

    requestAnimationFrame(frame);
  }

  resize();
  blossomMandala();
  requestAnimationFrame(frame);
})();

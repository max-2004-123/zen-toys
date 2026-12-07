// Zen Toys Portal — Ambient Drifting Starlight & Keyboard Navigation
(function () {
  const canvas = document.getElementById('portal-bg');
  const ctx = canvas.getContext('2d');

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let pointer = { x: width * 0.5, y: height * 0.4 };

  const motes = [];
  const COLORS = ['96, 240, 215', '110, 185, 255', '188, 140, 255', '255, 180, 125'];

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seed() {
    motes.length = 0;
    for (let i = 0; i < 65; i++) {
      motes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.8 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.06 - Math.random() * 0.2,
        phase: Math.random() * Math.PI * 2,
        color: COLORS[Math.floor(Math.random() * COLORS.length)]
      });
    }
  }

  function frame() {
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, width, height);

    // Soft cursor-following ambient aura
    const aura = ctx.createRadialGradient(pointer.x, pointer.y, 10, pointer.x, pointer.y, 420);
    aura.addColorStop(0, 'rgba(85, 165, 255, 0.11)');
    aura.addColorStop(0.5, 'rgba(135, 90, 235, 0.05)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.x += m.vx;
      m.y += m.vy;
      m.phase += 0.025;
      if (m.x < 0) m.x = width;
      if (m.x > width) m.x = 0;
      if (m.y < 0) m.y = height;

      const alpha = 0.2 + 0.38 * (0.5 + 0.5 * Math.sin(m.phase));
      ctx.fillStyle = `rgba(${m.color}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(frame);
  }

  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  });

  window.addEventListener('resize', () => {
    resize();
    seed();
  });

  // Keyboard shortcuts 1 / 2 / 3 to launch directly
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const card = document.querySelector(`.toy-card[data-key="${e.key}"]`);
    if (card) {
      window.location.href = card.getAttribute('href');
    }
  });

  resize();
  seed();
  requestAnimationFrame(frame);
})();

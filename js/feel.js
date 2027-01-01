// Game feel: drifting particles, art that tilts with the pointer and a character
// that looks at it. Decoration only: the site works the same without this file,
// and nothing here runs when the visitor asks for reduced motion.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const root = document.documentElement;
  const screen = document.querySelector('.select-screen');
  const pointer = { x: -999, y: -999 }; // relative to the select screen

  /* Particles ----------------------------------------------------------- */

  const canvas = document.createElement('canvas');
  canvas.className = 'particles';
  canvas.setAttribute('aria-hidden', 'true');
  screen.prepend(canvas);
  const ctx = canvas.getContext('2d');

  // Each painter draws one particle of radius r centred on 0,0.
  const petal = (r) => { ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -r, r, 0); ctx.quadraticCurveTo(0, r, -r, 0); ctx.fill(); };
  const disc = (r) => { ctx.beginPath(); ctx.arc(0, 0, r * .6, 0, 7); ctx.fill(); };
  const star = (r) => { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? r * .35 : r; ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); } ctx.fill(); };
  const question = (r) => { ctx.font = `800 ${r * 2.2}px Unbounded, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 0); };
  const THEMES = {
    'mexican-ninja': { paint: petal, colors: ['#e0243f', '#2fb6c9', '#8a5cc7'], vx: -26, vy: 20 },
    'zomvilles': { paint: disc, colors: ['#ffb347', '#ffd98a', '#7fbf3f'], vx: 8, vy: -30 },
    'helix-tower': { paint: star, colors: ['#ffffff', '#ffc940', '#6fd0ff'], vx: 0, vy: 26 },
    'dumb-choices': { paint: question, colors: ['#ffffff', '#ffd83d', '#f57fb6'], vx: 12, vy: -14 },
  };

  let width = 0, height = 0, particles = [];
  const random = (min, max) => min + Math.random() * (max - min);
  const spawn = () => ({ x: random(0, width), y: random(0, height), pushX: 0, pushY: 0, r: random(5, 11), speed: random(.5, 1.4), angle: random(0, 6), spin: random(-.8, .8), tone: Math.floor(random(0, 3)) });

  const resize = () => {
    const scale = Math.min(devicePixelRatio || 1, 2);
    width = screen.clientWidth; height = screen.clientHeight;
    canvas.width = width * scale; canvas.height = height * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const count = Math.min(34, Math.round(width * height / 30000));
    particles = Array.from({ length: count }, (_, i) => particles[i] ?? spawn());
  };
  const wrap = (value, size) => (value < -20 ? size + 20 : value > size + 20 ? -20 : value);

  const drawParticles = (dt) => {
    const theme = THEMES[root.dataset.game];
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) {
      // The pointer pushes nearby particles away; the push fades out.
      const dx = p.x - pointer.x, dy = p.y - pointer.y, distance = Math.hypot(dx, dy) || 1;
      if (distance < 130) { const force = (130 - distance) * 9 * dt; p.pushX += dx / distance * force; p.pushY += dy / distance * force; }
      const fade = Math.exp(-2.5 * dt);
      p.pushX *= fade; p.pushY *= fade;
      p.x = wrap(p.x + (theme.vx * p.speed + p.pushX) * dt, width);
      p.y = wrap(p.y + (theme.vy * p.speed + p.pushY) * dt, height);
      p.angle += p.spin * dt;
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(p.angle);
      ctx.globalAlpha = .5; ctx.fillStyle = theme.colors[p.tone];
      theme.paint(p.r);
      ctx.restore();
    }
  };

  // Picking a game kicks the particles away from the chosen thumbnail.
  addEventListener('gamepicked', ({ detail }) => {
    const box = screen.getBoundingClientRect();
    for (const p of particles) {
      const dx = p.x - (detail.x - box.left), dy = p.y - (detail.y - box.top), d = Math.hypot(dx, dy) || 1;
      p.pushX += dx / d * 420; p.pushY += dy / d * 420;
    }
  });

  /* Tilt ---------------------------------------------------------------- */

  const tilt = { x: 0, y: 0, goalX: 0, goalY: 0 };
  screen.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    const box = screen.getBoundingClientRect();
    pointer.x = event.clientX - box.left; pointer.y = event.clientY - box.top;
    tilt.goalX = pointer.x / box.width * 2 - 1;
    tilt.goalY = pointer.y / box.height * 2 - 1;
  });
  screen.addEventListener('pointerleave', () => { pointer.x = pointer.y = -999; tilt.goalX = tilt.goalY = 0; });

  const applyTilt = (dt) => {
    const ease = 1 - Math.exp(-8 * dt);
    tilt.x += (tilt.goalX - tilt.x) * ease;
    tilt.y += (tilt.goalY - tilt.y) * ease;
    screen.style.setProperty('--tilt-x', tilt.x.toFixed(3));
    screen.style.setProperty('--tilt-y', tilt.y.toFixed(3));
  };

  /* Loop: only while the select screen is visible ------------------------ */

  let frame = 0, last = 0;
  const tick = (now) => {
    const dt = Math.min(.05, (now - last) / 1000); // a long pause never becomes a jump
    last = now;
    drawParticles(dt); applyTilt(dt);
    frame = requestAnimationFrame(tick);
  };
  const run = (on) => {
    cancelAnimationFrame(frame); frame = 0;
    if (on) { last = performance.now(); frame = requestAnimationFrame(tick); }
  };
  new ResizeObserver(resize).observe(screen);
  new IntersectionObserver(([entry]) => run(entry.isIntersecting)).observe(screen);

  /* Character: eyes follow the pointer, and it hops when clicked ---------- */

  const picture = document.querySelector('.contact img');
  fetch(picture.src).then((reply) => reply.text()).then((text) => {
    const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    svg.setAttribute('class', 'hoodie');
    svg.setAttribute('aria-hidden', 'true');
    picture.replaceWith(svg);
    addEventListener('pointermove', (event) => {
      const box = svg.getBoundingClientRect();
      if (box.top > innerHeight || box.bottom < 0) return;
      const dx = event.clientX - (box.left + box.width / 2), dy = event.clientY - (box.top + box.height / 3);
      const d = Math.max(1, Math.hypot(dx, dy)), reach = Math.min(1, d / 200);
      svg.style.setProperty('--look-x', `${(dx / d * reach * 7).toFixed(1)}px`);
      svg.style.setProperty('--look-y', `${(dy / d * reach * 6).toFixed(1)}px`);
    });
    svg.addEventListener('click', () => svg.animate(
      [{ transform: 'none' }, { transform: 'translateY(6%) scale(1.04, .94)' }, { transform: 'translateY(-9%) scale(.98, 1.03)' }, { transform: 'none' }],
      { duration: 480, easing: 'ease-out' },
    ));
  }).catch(() => { /* the plain image stays */ });
}

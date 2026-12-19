import { initHud, loadState, saveState, showToast } from '../shared/hud.js';
import { createGameSfx } from '../shared/audio.js';

const TIERS = [
  { name: '陨石', r: 15, c1: '#cbd5e1', c2: '#64748b', score: 2, glow: 'rgba(148,163,184,0.35)' },
  { name: '月球', r: 21, c1: '#f1f5f9', c2: '#94a3b8', score: 4, glow: 'rgba(226,232,240,0.4)' },
  { name: '水星', r: 27, c1: '#a5f3fc', c2: '#0891b2', score: 8, glow: 'rgba(103,232,249,0.42)' },
  { name: '火星', r: 34, c1: '#fecdd3', c2: '#e11d48', score: 16, glow: 'rgba(251,113,133,0.46)' },
  { name: '地球', r: 42, c1: '#bae6fd', c2: '#0284c7', score: 32, glow: 'rgba(56,189,248,0.5)', earth: true },
  { name: '海王星', r: 50, c1: '#c7d2fe', c2: '#4338ca', score: 64, glow: 'rgba(99,102,241,0.52)' },
  { name: '紫魅星', r: 59, c1: '#f3e8ff', c2: '#7e22ce', score: 128, glow: 'rgba(192,132,252,0.56)' },
  { name: '土星', r: 69, c1: '#fef3c7', c2: '#d97706', score: 256, glow: 'rgba(251,191,36,0.6)', ring: true },
  { name: '蓝巨星', r: 80, c1: '#dbeafe', c2: '#2563eb', score: 512, glow: 'rgba(96,165,250,0.72)', corona: true },
  { name: '太阳', r: 92, c1: '#fef9c3', c2: '#ea580c', score: 1024, glow: 'rgba(253,224,71,0.88)', sun: true },
];

const STORE_KEY = 'carscreen_merge_best';

function init() {
  const canvas = document.getElementById('scene-canvas');
  const ctx = canvas.getContext('2d');
  const sfx = createGameSfx();

  const scoreEl = document.getElementById('score-val');
  const bestEl = document.getElementById('best-val');
  const nextDotEl = document.getElementById('next-dot');
  const evoBar = document.getElementById('evo-bar');
  const goModal = document.getElementById('gameover-modal');

  // Evolution bar preview
  TIERS.forEach((t, i) => {
    const dot = document.createElement('span');
    dot.className = 'evo-dot';
    dot.title = t.name;
    const sz = 8 + i * 1.4;
    dot.style.width = `${sz}px`;
    dot.style.height = `${sz}px`;
    dot.style.background = `radial-gradient(circle at 30% 30%, ${t.c1}, ${t.c2})`;
    evoBar.appendChild(dot);
  });

  let bestScore = loadState(STORE_KEY, { best: 0 }).best || 0;
  bestEl.textContent = String(bestScore);

  let w = 0, h = 0;
  let box = { x: 0, y: 0, w: 420, h: 560, scale: 1 };
  let bgStars = [];

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const availH = h - 150;
    const availW = w - 28;
    const targetW = Math.min(480, Math.max(300, Math.min(availW, availH * 0.78)));
    const targetH = Math.min(availH, targetW / 0.76);
    box = {
      x: (w - targetW) / 2,
      y: Math.max(66, (h - targetH) / 2 - 6),
      w: targetW,
      h: targetH,
      scale: targetW / 440,
    };
    bgStars = Array.from({ length: 110 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.3 + 0.3,
      ph: Math.random() * 6.28,
    }));
  }
  layout();
  window.addEventListener('resize', layout);

  const planetR = (tier) => TIERS[tier].r * box.scale;
  const dangerY = () => box.y + Math.min(82, box.h * 0.16);
  const spawnY = () => box.y + 34 * box.scale;

  let bodies = [];
  let particles = [];
  let rings = [];
  let popups = [];
  let score = 0;
  let maxTier = 0;
  let currentTier = 0;
  let nextTier = 1;
  let aimX = 0;
  let lastDrop = 0;
  let gameOver = false;
  let overTimer = 0;
  let idSeq = 1;

  const pickDropTier = () => Math.floor(Math.random() * 4);

  function updateNextDot() {
    const t = TIERS[nextTier];
    nextDotEl.style.background = `radial-gradient(circle at 30% 30%, ${t.c1}, ${t.c2})`;
    nextDotEl.title = t.name;
  }

  function resetGame() {
    bodies = [];
    particles = [];
    rings = [];
    popups = [];
    score = 0;
    maxTier = 0;
    overTimer = 0;
    gameOver = false;
    currentTier = pickDropTier();
    nextTier = pickDropTier();
    aimX = box.x + box.w / 2;
    scoreEl.textContent = '0';
    goModal.classList.remove('open');
    updateNextDot();
  }
  resetGame();

  function addScore(pts) {
    score += pts;
    scoreEl.textContent = String(score);
    if (score > bestScore) {
      bestScore = score;
      bestEl.textContent = String(bestScore);
      saveState(STORE_KEY, { best: bestScore });
    }
  }

  function spawnBurst(x, y, tier) {
    const t = TIERS[tier];
    rings.push({ x, y, r: planetR(tier) * 0.8, maxR: planetR(tier) * 2.2, color: t.c1, life: 1 });
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.6 + Math.random() * 4.2;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color: i % 2 === 0 ? t.c1 : t.c2,
        r: 2 + Math.random() * 3,
        life: 1,
      });
    }
  }

  function clampAim(clientX) {
    const r = planetR(currentTier);
    aimX = Math.max(box.x + r + 4, Math.min(box.x + box.w - r - 4, clientX));
  }

  function dropPlanet() {
    if (gameOver) return;
    const now = performance.now();
    if (now - lastDrop < 360) return;
    lastDrop = now;
    const r = planetR(currentTier);
    const x = Math.max(box.x + r + 4, Math.min(box.x + box.w - r - 4, aimX));
    bodies.push({
      id: idSeq++,
      tier: currentTier,
      x,
      y: spawnY(),
      vx: (Math.random() - 0.5) * 0.25,
      vy: 0.6,
      rot: Math.random() * Math.PI * 2,
      vrot: 0,
      scale: 0.85,
      settled: false,
      bornAt: now,
    });
    sfx.playBounce();
    currentTier = nextTier;
    nextTier = pickDropTier();
    clampAim(aimX);
    updateNextDot();
  }

  canvas.addEventListener('pointermove', (e) => {
    clampAim(e.clientX);
  });
  canvas.addEventListener('pointerdown', (e) => {
    clampAim(e.clientX);
  });
  canvas.addEventListener('pointerup', (e) => {
    clampAim(e.clientX);
    dropPlanet();
  });

  document.getElementById('btn-restart').addEventListener('click', resetGame);
  document.getElementById('btn-go-restart').addEventListener('click', resetGame);

  const btnAudio = document.getElementById('btn-audio');
  btnAudio.addEventListener('click', () => {
    const on = sfx.toggle();
    btnAudio.classList.toggle('active', on);
    btnAudio.textContent = on ? '♪ 音效开' : '♪ 静音';
  });

  initHud({
    toolbarEl: document.getElementById('hud-toolbar'),
    restoreEl: document.getElementById('hud-restore'),
    fullscreenBtn: document.getElementById('btn-full'),
    hideBtn: document.getElementById('btn-hide'),
    backLinkEl: document.getElementById('back-link'),
    autoDim: false,
  });

  function drawPlanet(x, y, tier, rot, scale = 1, alpha = 1) {
    const t = TIERS[tier];
    const r = planetR(tier) * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);

    // Outer ambient glow for high tiers
    if (tier >= 4) {
      const gg = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * (t.sun ? 1.85 : 1.45));
      gg.addColorStop(0, t.glow);
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(0, 0, r * (t.sun ? 1.85 : 1.45), 0, Math.PI * 2);
      ctx.fill();
    }

    // Saturn back ring
    if (t.ring) {
      ctx.save();
      ctx.rotate(-0.26);
      ctx.strokeStyle = 'rgba(255, 232, 165, 0.72)';
      ctx.lineWidth = Math.max(3, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.42, r * 0.34, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Body sphere
    const g = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.08, 0, 0, r);
    g.addColorStop(0, t.c1);
    g.addColorStop(1, t.c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle texture detail
    ctx.save();
    ctx.rotate(rot);
    if (t.earth) {
      ctx.fillStyle = 'rgba(34, 197, 94, 0.55)';
      ctx.beginPath(); ctx.ellipse(-r * 0.25, -r * 0.1, r * 0.34, r * 0.2, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.22, r * 0.2, r * 0.26, r * 0.18, -0.3, 0, Math.PI * 2); ctx.fill();
    } else if (tier <= 1) {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.22)';
      ctx.beginPath(); ctx.arc(r * 0.24, -r * 0.15, r * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-r * 0.3, r * 0.22, r * 0.15, 0, Math.PI * 2); ctx.fill();
    } else if (t.sun) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    // Saturn front ring
    if (t.ring) {
      ctx.save();
      ctx.rotate(-0.26);
      ctx.strokeStyle = 'rgba(255, 238, 184, 0.9)';
      ctx.lineWidth = Math.max(3, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.42, r * 0.34, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    // Specular highlight
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -r * 0.34, r * 0.24, r * 0.12, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function stepPhysics(dt) {
    const gravity = 980 * box.scale;
    const substeps = 6;
    const sdt = dt / substeps;
    const mergeQueue = [];
    const consumed = new Set();

    for (let s = 0; s < substeps; s++) {
      for (const b of bodies) {
        b.vy += gravity * sdt;
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;
        b.rot += b.vrot * sdt;
        b.scale += (1 - b.scale) * 0.16;

        const r = planetR(b.tier);
        if (b.x - r < box.x) {
          b.x = box.x + r;
          b.vx = Math.abs(b.vx) * 0.42;
        } else if (b.x + r > box.x + box.w) {
          b.x = box.x + box.w - r;
          b.vx = -Math.abs(b.vx) * 0.42;
        }
        if (b.y + r > box.y + box.h) {
          b.y = box.y + box.h - r;
          b.vy = -Math.abs(b.vy) * 0.22;
          b.vx *= 0.94;
          b.vrot = b.vx / Math.max(r, 8);
          b.settled = true;
        }
      }

      // Circle collisions & merges
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        if (consumed.has(a.id)) continue;
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j];
          if (consumed.has(b.id)) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const ra = planetR(a.tier);
          const rb = planetR(b.tier);
          const minDist = ra + rb;

          if (dist < minDist) {
            if (a.tier === b.tier && a.tier < TIERS.length - 1) {
              consumed.add(a.id);
              consumed.add(b.id);
              mergeQueue.push({
                tier: a.tier + 1,
                x: (a.x + b.x) / 2,
                y: (a.y + b.y) / 2,
                vx: (a.vx + b.vx) * 0.35,
                vy: -80 * box.scale,
              });
              continue;
            }
            const nx = dist > 0.001 ? dx / dist : 0;
            const ny = dist > 0.001 ? dy / dist : 1;
            const overlap = minDist - dist;
            const ma = ra * ra;
            const mb = rb * rb;
            const tot = ma + mb;
            a.x -= nx * overlap * (mb / tot);
            a.y -= ny * overlap * (mb / tot);
            b.x += nx * overlap * (ma / tot);
            b.y += ny * overlap * (ma / tot);

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const e = 0.24;
              const jImp = (-(1 + e) * vn) / (1 / ma + 1 / mb);
              a.vx -= (jImp / ma) * nx;
              a.vy -= (jImp / ma) * ny;
              b.vx += (jImp / mb) * nx;
              b.vy += (jImp / mb) * ny;
              // Tangent friction
              const tx = -ny, ty = nx;
              const vt = rvx * tx + rvy * ty;
              a.vx += vt * 0.04 * tx;
              b.vx -= vt * 0.04 * tx;
              a.vrot = a.vx / Math.max(ra, 8);
              b.vrot = b.vx / Math.max(rb, 8);
            }
            a.settled = true;
            b.settled = true;
          }
        }
      }
    }

    if (consumed.size > 0) {
      bodies = bodies.filter((b) => !consumed.has(b.id));
      const now = performance.now();
      for (const m of mergeQueue) {
        bodies.push({
          id: idSeq++,
          tier: m.tier,
          x: Math.max(box.x + planetR(m.tier), Math.min(box.x + box.w - planetR(m.tier), m.x)),
          y: Math.min(box.y + box.h - planetR(m.tier), m.y),
          vx: m.vx,
          vy: m.vy,
          rot: 0,
          vrot: 0,
          scale: 0.4,
          settled: true,
          bornAt: now,
        });
        if (m.tier > maxTier) maxTier = m.tier;
        const pts = TIERS[m.tier].score;
        addScore(pts);
        spawnBurst(m.x, m.y, m.tier);
        popups.push({ x: m.x, y: m.y - 12, text: `+${pts} ${TIERS[m.tier].name}`, color: TIERS[m.tier].c1, life: 1 });
        sfx.playMerge(m.tier);
        if (m.tier === TIERS.length - 1) {
          showToast('☀️ 恭喜合成至高天体：太阳！', 3200);
        }
      }
    }

    // Danger line check
    const now = performance.now();
    const dLine = dangerY();
    const breaching = bodies.some((b) => b.settled && now - b.bornAt > 1400 && b.y - planetR(b.tier) < dLine);
    if (breaching) {
      overTimer += dt;
      if (overTimer > 2.2) {
        gameOver = true;
        sfx.playGameOver();
        document.getElementById('go-score').textContent = String(score);
        document.getElementById('go-best').textContent = String(bestScore);
        document.getElementById('go-max').textContent = TIERS[maxTier].name;
        goModal.classList.add('open');
      }
    } else {
      overTimer = Math.max(0, overTimer - dt * 2);
    }
  }

  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min((now - last) * 0.001, 0.033);
    last = now;
    const t = now * 0.001;

    if (!gameOver) stepPhysics(dt);

    // Background
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.35, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    bg.addColorStop(0, '#0f1734');
    bg.addColorStop(1, '#03050e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#dce8ff';
    for (const s of bgStars) {
      ctx.globalAlpha = 0.25 + 0.45 * Math.sin(t * 1.6 + s.ph);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Glass container
    ctx.save();
    ctx.fillStyle = 'rgba(10, 16, 36, 0.58)';
    ctx.strokeStyle = 'rgba(148, 200, 255, 0.26)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, box.h, [10, 10, 22, 22]);
    ctx.fill();
    ctx.stroke();

    // Danger dashed line
    const dLine = dangerY();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = overTimer > 0.1
      ? `rgba(255, 86, 108, ${0.55 + Math.sin(t * 14) * 0.35})`
      : 'rgba(255, 198, 120, 0.26)';
    ctx.lineWidth = overTimer > 0.1 ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(box.x + 8, dLine);
    ctx.lineTo(box.x + box.w - 8, dLine);
    ctx.stroke();
    ctx.setLineDash([]);

    // Aim guide & hovering planet
    if (!gameOver && now - lastDrop > 240) {
      const r = planetR(currentTier);
      const ax = Math.max(box.x + r + 4, Math.min(box.x + box.w - r - 4, aimX));
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = 'rgba(155, 215, 255, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ax, spawnY() + r);
      ctx.lineTo(ax, box.y + box.h - 4);
      ctx.stroke();
      ctx.setLineDash([]);
      drawPlanet(ax, spawnY(), currentTier, 0, 1, 0.94);
    }

    // Active planets
    for (const b of bodies) {
      drawPlanet(b.x, b.y, b.tier, b.rot, b.scale, 1);
    }

    // Merge shockwaves
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.life -= dt * 2.6;
      if (rg.life <= 0) { rings.splice(i, 1); continue; }
      const rr = rg.r + (rg.maxR - rg.r) * (1 - rg.life);
      ctx.strokeStyle = rg.color;
      ctx.globalAlpha = rg.life * 0.72;
      ctx.lineWidth = 2.6 * rg.life;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rr, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.08;
      p.life -= dt * 1.9;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score popups
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 14px -apple-system, BlinkMacSystemFont, sans-serif';
    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.y -= 36 * dt;
      pp.life -= dt * 1.3;
      if (pp.life <= 0) { popups.splice(i, 1); continue; }
      ctx.globalAlpha = pp.life;
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  requestAnimationFrame(loop);
}

init();

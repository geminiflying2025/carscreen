import { initHud, createModal, getParam, loadState, saveState, showToast } from '../shared/hud.js';
import { createFireworkAudio } from '../shared/audio.js';

const PALETTES = [
  {
    name: '鎏金盛世',
    swatch: 'linear-gradient(135deg,#ffd066,#ff6e48)',
    colors: ['#ffe28a', '#ffb84d', '#ff7052', '#fff4d6', '#ffd166', '#ff9f43'],
  },
  {
    name: '赛博霓虹',
    swatch: 'linear-gradient(135deg,#38f2ff,#ff48c4)',
    colors: ['#48f2ff', '#ff55cc', '#a266ff', '#52ffbe', '#ffffff', '#ff98e6'],
  },
  {
    name: '冰蓝樱花',
    swatch: 'linear-gradient(135deg,#88d4ff,#ffb4d4)',
    colors: ['#9cdbff', '#ffc0de', '#e0f4ff', '#ff94c2', '#a8c2ff', '#fff0f7'],
  },
];

const STORE_KEY = 'carscreen_fireworks';

function init() {
  const canvas = document.getElementById('scene-canvas');
  const ctx = canvas.getContext('2d');
  const audio = createFireworkAudio();

  const saved = loadState(STORE_KEY, { title: '新年快乐 · 万事顺遂' });
  let customBanner = getParam('title', saved.title || '新年快乐 · 万事顺遂');
  let palIdx = 0;
  let dense = false;

  let w = 0, h = 0, horizonY = 0;
  let stars = [];
  let skyline = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    horizonY = h * 0.78;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    stars = Array.from({ length: 120 }, () => ({
      x: Math.random() * w,
      y: Math.random() * horizonY * 0.92,
      r: Math.random() * 1.3 + 0.3,
      ph: Math.random() * 6.28,
    }));

    skyline = [];
    let x = 0;
    while (x < w + 40) {
      const bw = 22 + Math.random() * 44;
      const bh = 18 + Math.random() * (h * 0.13);
      skyline.push({ x, w: bw, h: bh });
      x += bw - 2;
    }
  }
  resize();
  window.addEventListener('resize', resize);

  const rockets = [];
  const sparks = [];
  let skyFlash = { alpha: 0, color: '#ffcf70' };

  function pickColor() {
    const arr = PALETTES[palIdx].colors;
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function launchRocket(tx = null, ty = null, style = null) {
    const startX = tx !== null ? tx + (Math.random() - 0.5) * 80 : w * (0.14 + Math.random() * 0.72);
    const targetX = tx !== null ? tx : startX + (Math.random() - 0.5) * 90;
    const targetY = ty !== null ? Math.min(ty, horizonY - 60) : h * (0.14 + Math.random() * 0.36);
    rockets.push({
      x: startX,
      y: horizonY,
      tx: targetX,
      ty: targetY,
      vx: (targetX - startX) / 38,
      vy: -(Math.sqrt(2 * 0.18 * (horizonY - targetY)) + 1.2),
      color: pickColor(),
      style: style || Math.floor(Math.random() * 5),
      trail: [],
    });
  }

  function explode(x, y, color, style) {
    const baseCount = dense ? 95 : 68;
    const col2 = pickColor();
    skyFlash = { alpha: 0.14, color };
    audio.playBurst(style === 1 ? 1.1 : 0.85);

    if (style === 3) {
      // Heart shape
      for (let i = 0; i < 68; i++) {
        const t = (i / 68) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        sparks.push({
          x, y,
          vx: hx * 0.24,
          vy: hy * 0.24,
          color,
          life: 1,
          decay: 0.012 + Math.random() * 0.006,
          drag: 0.965,
          grav: 0.04,
          size: 2.3,
          glitter: false,
        });
      }
      return;
    }

    for (let i = 0; i < baseCount; i++) {
      const ang = (i / baseCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
      let sp;
      let c = color;
      let grav = 0.055;
      let decay = 0.012 + Math.random() * 0.008;
      let glitter = false;

      if (style === 1) {
        // Weeping willow
        sp = 1.6 + Math.random() * 3.8;
        grav = 0.095;
        decay = 0.0085 + Math.random() * 0.004;
        glitter = true;
      } else if (style === 2) {
        // Double concentric ring
        const inner = i % 2 === 0;
        sp = inner ? 2.1 : 4.3;
        c = inner ? col2 : color;
      } else if (style === 4) {
        // Crackle peony
        sp = 1.8 + Math.random() * 4.2;
        glitter = Math.random() > 0.45;
      } else {
        // Chrysanthemum
        sp = 2.0 + Math.random() * 4.1;
      }

      sparks.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        color: c,
        life: 1,
        decay,
        drag: style === 1 ? 0.98 : 0.968,
        grav,
        size: style === 1 ? 2.1 : 2.2 + Math.random() * 1.1,
        glitter,
      });
    }
  }

  // Countdown logic
  const taglineEl = document.getElementById('fw-tagline');
  const countdownEl = document.getElementById('fw-countdown');
  let demoRemaining = -1;
  let celebrateUntil = 0;
  let demoTimer = null;

  function getNextNewYear() {
    const now = new Date();
    const year = now.getFullYear() + 1;
    return { year, target: new Date(`${year}-01-01T00:00:00`).getTime() };
  }

  function renderCountdown() {
    const now = Date.now();
    if (demoRemaining > 0) {
      taglineEl.textContent = '跨年倒计时演示';
      countdownEl.innerHTML = `<div class="fw-demo-big">${demoRemaining}</div>`;
      return;
    }
    if (now < celebrateUntil) {
      taglineEl.textContent = `${getNextNewYear().year} · NEW YEAR`;
      countdownEl.innerHTML = `<div class="fw-celebrate">${customBanner}</div>`;
      return;
    }
    const { year, target } = getNextNewYear();
    const diff = Math.max(0, target - now);
    const d = Math.floor(diff / 86400000);
    const hr = Math.floor((diff % 86400000) / 3600000);
    const mn = Math.floor((diff % 3600000) / 60000);
    const sc = Math.floor((diff % 60000) / 1000);
    taglineEl.textContent = `距离 ${year} 新年还有`;
    countdownEl.innerHTML = `
      <div class="fw-unit"><span class="fw-num">${String(d).padStart(2, '0')}</span><span class="fw-lbl">天</span></div>
      <span class="fw-sep">:</span>
      <div class="fw-unit"><span class="fw-num">${String(hr).padStart(2, '0')}</span><span class="fw-lbl">时</span></div>
      <span class="fw-sep">:</span>
      <div class="fw-unit"><span class="fw-num">${String(mn).padStart(2, '0')}</span><span class="fw-lbl">分</span></div>
      <span class="fw-sep">:</span>
      <div class="fw-unit"><span class="fw-num">${String(sc).padStart(2, '0')}</span><span class="fw-lbl">秒</span></div>
    `;
  }
  renderCountdown();
  setInterval(renderCountdown, 500);

  function startDemo() {
    if (demoTimer) clearInterval(demoTimer);
    demoRemaining = 10;
    renderCountdown();
    demoTimer = setInterval(() => {
      demoRemaining--;
      if (demoRemaining > 0) {
        renderCountdown();
      } else {
        clearInterval(demoTimer);
        demoTimer = null;
        demoRemaining = -1;
        celebrateUntil = Date.now() + 9000;
        renderCountdown();
        // Grand finale salvo!
        for (let i = 0; i < 12; i++) {
          setTimeout(() => launchRocket(w * (0.12 + Math.random() * 0.76), h * (0.14 + Math.random() * 0.34), i % 5), i * 240);
        }
        showToast('新年快乐！盛世烟花齐放 🎆', 2800);
      }
    }, 1000);
  }

  canvas.addEventListener('pointerdown', (e) => {
    launchRocket(e.clientX, e.clientY);
  });

  // UI
  document.getElementById('btn-demo').addEventListener('click', startDemo);
  const btnDensity = document.getElementById('btn-density');
  btnDensity.addEventListener('click', () => {
    dense = !dense;
    btnDensity.textContent = dense ? '密度: 盛大' : '密度: 舒缓';
    btnDensity.classList.toggle('active', dense);
  });

  const swatchWrap = document.getElementById('theme-swatches');
  PALETTES.forEach((p, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `hud-swatch${idx === 0 ? ' active' : ''}`;
    b.title = p.name;
    b.style.background = p.swatch;
    b.addEventListener('click', () => {
      palIdx = idx;
      swatchWrap.querySelectorAll('.hud-swatch').forEach((s, i) => s.classList.toggle('active', i === idx));
      launchRocket();
      showToast(`配色：${p.name}`, 1500);
    });
    swatchWrap.appendChild(b);
  });

  const modal = createModal({
    title: '编辑跨年祝语',
    fields: [{ name: 'title', label: '庆祝横幅文字', value: customBanner, maxLength: 24 }],
    onSave: ({ title }) => {
      customBanner = title || '新年快乐 · 万事顺遂';
      saveState(STORE_KEY, { title: customBanner });
      showToast('标语已更新', 1600);
    },
  });
  document.getElementById('btn-edit').addEventListener('click', () => modal.open({ title: customBanner }));

  const btnAudio = document.getElementById('btn-audio');
  btnAudio.addEventListener('click', async () => {
    const on = await audio.setEnabled(!audio.isEnabled());
    btnAudio.classList.toggle('active', on);
    btnAudio.textContent = on ? '♪ 音效开' : '♪ 音效';
    if (on) launchRocket();
  });

  initHud({
    toolbarEl: document.getElementById('hud-toolbar'),
    restoreEl: document.getElementById('hud-restore'),
    fullscreenBtn: document.getElementById('btn-full'),
    hideBtn: document.getElementById('btn-hide'),
    backLinkEl: document.getElementById('back-link'),
  });

  // Launch opening pair
  setTimeout(() => launchRocket(w * 0.32, h * 0.3, 0), 300);
  setTimeout(() => launchRocket(w * 0.68, h * 0.28, 1), 700);

  let nextLaunch = 1.1;
  let last = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - last) * 0.001, 0.05);
    last = now;
    const t = now * 0.001;

    // Fade trail for silky luminous arcs
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(4, 6, 16, 0.22)';
    ctx.fillRect(0, 0, w, h);

    if (skyFlash.alpha > 0.004) {
      ctx.save();
      ctx.globalAlpha = skyFlash.alpha;
      ctx.fillStyle = skyFlash.color;
      ctx.fillRect(0, 0, w, horizonY);
      ctx.restore();
      skyFlash.alpha *= 0.88;
    }

    // Subtle twinkling stars
    ctx.fillStyle = 'rgba(220,235,255,0.65)';
    for (const s of stars) {
      const a = 0.25 + 0.45 * Math.sin(t * 2 + s.ph);
      ctx.globalAlpha = a;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;

    // Auto launch
    nextLaunch -= dt;
    if (nextLaunch <= 0) {
      launchRocket();
      nextLaunch = dense ? 0.55 + Math.random() * 0.55 : 1.15 + Math.random() * 1.1;
    }

    ctx.globalCompositeOperation = 'lighter';

    // Rockets
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 7) r.trail.shift();
      r.x += r.vx;
      r.y += r.vy;
      r.vy += 0.18;

      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      r.trail.forEach((p, idx) => (idx ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();

      if (r.vy >= -0.4 || r.y <= r.ty) {
        explode(r.x, r.y, r.color, r.style);
        rockets.splice(i, 1);
      }
    }

    // Sparks + mirrored water shimmer
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vx *= sp.drag;
      sp.vy = sp.vy * sp.drag + sp.grav;
      sp.life -= sp.decay;
      if (sp.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      const flicker = sp.glitter && Math.random() > 0.65 ? 0.25 : 1;
      ctx.globalAlpha = sp.life * flicker;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * (0.55 + sp.life * 0.45), 0, Math.PI * 2);
      ctx.fill();

      // Mirror glow onto water below horizon
      if (sp.y < horizonY) {
        const refY = horizonY + (horizonY - sp.y) * 0.36;
        if (refY < h) {
          ctx.globalAlpha = sp.life * 0.26 * flicker;
          ctx.fillRect(sp.x + Math.sin(t * 6 + sp.y * 0.2) * 3, refY, sp.size * 2.2, 2.2);
        }
      }
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // City skyline silhouette
    ctx.fillStyle = '#03050d';
    for (const b of skyline) {
      ctx.fillRect(b.x, horizonY - b.h, b.w, b.h + 4);
    }
    // Subtle dark horizon water divider
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, horizonY, w, 1);
  }
  requestAnimationFrame(animate);
}

init();

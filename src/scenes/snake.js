import { initHud, loadState, saveState, showToast } from '../shared/hud.js';
import { createGameSfx } from '../shared/audio.js';

const SKINS = [
  { name: '极光电蓝', swatch: 'linear-gradient(135deg,#38bdf8,#818cf8)', hue0: 192, hueStep: 2.2 },
  { name: '赛博粉紫', swatch: 'linear-gradient(135deg,#f472b6,#a855f7)', hue0: 326, hueStep: -1.8 },
  { name: '翡翠流光', swatch: 'linear-gradient(135deg,#34d399,#fde047)', hue0: 158, hueStep: -2.0 },
];

const STORE_KEY = 'carscreen_snake_best';

function init() {
  const canvas = document.getElementById('scene-canvas');
  const ctx = canvas.getContext('2d');
  const sfx = createGameSfx();

  const lenEl = document.getElementById('len-val');
  const scoreEl = document.getElementById('score-val');
  const bestEl = document.getElementById('best-val');
  const tipEl = document.getElementById('snake-tip');
  const goModal = document.getElementById('gameover-modal');

  let bestScore = loadState(STORE_KEY, { best: 0 }).best || 0;
  bestEl.textContent = String(bestScore);

  let w = 0, h = 0;
  let skinIdx = 0;
  let wrapMode = true;
  let boosting = false;
  let pointerTarget = null;
  let keys = {};

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  const PAD = 22;
  const SEG_DIST = 7.5;
  let head = { x: 0, y: 0, angle: 0 };
  let segs = [];
  let targetLen = 18;
  let foods = [];
  let bonus = null;
  let sparks = [];
  let score = 0;
  let combo = 0;
  let gameOver = false;
  let nextBonusIn = 9;

  function spawnFood() {
    const margin = 48;
    const x = margin + Math.random() * Math.max(40, w - margin * 2);
    const y = 78 + Math.random() * Math.max(40, h - 170);
    foods.push({
      x, y,
      r: 5 + Math.random() * 2.5,
      hue: 165 + Math.random() * 60,
      ph: Math.random() * 6.28,
    });
  }

  function spawnBonus() {
    bonus = {
      x: 64 + Math.random() * Math.max(40, w - 128),
      y: 88 + Math.random() * Math.max(40, h - 190),
      r: 10,
      life: 10,
      maxLife: 10,
    };
  }

  function resetGame() {
    head = { x: w * 0.5, y: h * 0.5, angle: 0 };
    segs = [];
    targetLen = 18;
    for (let i = 0; i < targetLen; i++) {
      segs.push({ x: head.x - i * SEG_DIST, y: head.y });
    }
    foods = [];
    for (let i = 0; i < 6; i++) spawnFood();
    bonus = null;
    nextBonusIn = 8;
    sparks = [];
    score = 0;
    combo = 0;
    gameOver = false;
    pointerTarget = null;
    scoreEl.textContent = '0';
    lenEl.textContent = String(targetLen);
    goModal.classList.remove('open');
  }
  resetGame();
  setTimeout(() => tipEl && tipEl.classList.add('fade'), 6500);

  function addScore(pts) {
    score += pts;
    scoreEl.textContent = String(score);
    if (score > bestScore) {
      bestScore = score;
      bestEl.textContent = String(bestScore);
      saveState(STORE_KEY, { best: bestScore });
    }
  }

  function emitSparks(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 3.5;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 1, r: 2 + Math.random() * 2 });
    }
  }

  function endGame() {
    if (gameOver) return;
    gameOver = true;
    sfx.playGameOver();
    document.getElementById('go-score').textContent = String(score);
    document.getElementById('go-best').textContent = String(bestScore);
    document.getElementById('go-len').textContent = String(segs.length);
    goModal.classList.add('open');
  }

  // Input
  canvas.addEventListener('pointerdown', (e) => {
    pointerTarget = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons > 0 || e.pointerType === 'touch') {
      pointerTarget = { x: e.clientX, y: e.clientY };
    }
  });
  window.addEventListener('pointerup', () => { pointerTarget = null; });

  window.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ' || e.key === 'Shift') boosting = true;
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
    if (e.key === ' ' || e.key === 'Shift') boosting = false;
  });

  // UI
  const btnMode = document.getElementById('btn-mode');
  btnMode.addEventListener('click', () => {
    wrapMode = !wrapMode;
    btnMode.textContent = wrapMode ? '穿墙休闲' : '经典边界';
    btnMode.classList.toggle('active', wrapMode);
    showToast(wrapMode ? '穿墙休闲模式' : '经典边界模式：勿撞霓虹墙', 1800);
  });

  const btnBoost = document.getElementById('btn-boost');
  btnBoost.addEventListener('pointerdown', (e) => { e.stopPropagation(); boosting = true; });
  window.addEventListener('pointerup', () => { boosting = false; });

  const swatchWrap = document.getElementById('skin-swatches');
  SKINS.forEach((sk, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `hud-swatch${idx === 0 ? ' active' : ''}`;
    b.title = sk.name;
    b.style.background = sk.swatch;
    b.addEventListener('click', () => {
      skinIdx = idx;
      swatchWrap.querySelectorAll('.hud-swatch').forEach((s, i) => s.classList.toggle('active', i === idx));
      showToast(`皮肤：${sk.name}`, 1400);
    });
    swatchWrap.appendChild(b);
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

  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min((now - last) * 0.001, 0.033);
    last = now;
    const t = now * 0.001;

    if (!gameOver) {
      // Steering
      let desired = null;
      let kx = 0, ky = 0;
      if (keys['arrowleft'] || keys['a']) kx -= 1;
      if (keys['arrowright'] || keys['d']) kx += 1;
      if (keys['arrowup'] || keys['w']) ky -= 1;
      if (keys['arrowdown'] || keys['s']) ky += 1;
      if (kx !== 0 || ky !== 0) {
        desired = Math.atan2(ky, kx);
      } else if (pointerTarget) {
        const dx = pointerTarget.x - head.x;
        const dy = pointerTarget.y - head.y;
        if (Math.hypot(dx, dy) > 8) desired = Math.atan2(dy, dx);
      }
      if (desired !== null) {
        const diff = normAngle(desired - head.angle);
        head.angle += diff * Math.min(1, dt * (boosting ? 11 : 8.5));
      }

      const speed = boosting ? 290 : 185;
      head.x += Math.cos(head.angle) * speed * dt;
      head.y += Math.sin(head.angle) * speed * dt;

      if (wrapMode) {
        if (head.x < 0) head.x += w;
        if (head.x > w) head.x -= w;
        if (head.y < 0) head.y += h;
        if (head.y > h) head.y -= h;
      } else {
        if (head.x < PAD || head.x > w - PAD || head.y < 58 || head.y > h - PAD) {
          endGame();
        }
      }

      if (boosting && Math.random() > 0.35) {
        sparks.push({
          x: head.x, y: head.y,
          vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2,
          color: '#7dd3fc', life: 0.55, r: 2.2,
        });
      }

      // Move ribbon spine smoothly (handle wrap jumps cleanly)
      segs.unshift({ x: head.x, y: head.y });
      const filtered = [segs[0]];
      for (let i = 1; i < segs.length; i++) {
        const prev = filtered[filtered.length - 1];
        const cur = segs[i];
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const d = Math.hypot(dx, dy);
        if (d > w * 0.5 || d > h * 0.5) {
          filtered.push({ ...cur });
        } else if (d >= SEG_DIST) {
          filtered.push({
            x: prev.x + (dx / d) * SEG_DIST,
            y: prev.y + (dy / d) * SEG_DIST,
          });
        }
        if (filtered.length >= targetLen) break;
      }
      segs = filtered;

      // Self collision (only in classic mode or skip neck generously)
      if (!wrapMode) {
        for (let i = 14; i < segs.length; i++) {
          if (Math.hypot(head.x - segs[i].x, head.y - segs[i].y) < 9) {
            endGame();
            break;
          }
        }
      }

      // Foods with gentle magnetic pull
      for (let i = foods.length - 1; i >= 0; i--) {
        const f = foods[i];
        const dx = head.x - f.x;
        const dy = head.y - f.y;
        const d = Math.hypot(dx, dy);
        if (d < 68) {
          f.x += (dx / Math.max(d, 1)) * 180 * dt;
          f.y += (dy / Math.max(d, 1)) * 180 * dt;
        }
        if (d < 16 + f.r) {
          foods.splice(i, 1);
          targetLen = Math.min(180, targetLen + 3);
          combo++;
          addScore(10);
          lenEl.textContent = String(targetLen);
          emitSparks(f.x, f.y, `hsl(${f.hue},95%,72%)`, 10);
          sfx.playTone(Math.min(combo % 8, 7));
          spawnFood();
        }
      }

      // Timed golden bonus orb
      if (!bonus) {
        nextBonusIn -= dt;
        if (nextBonusIn <= 0) spawnBonus();
      } else {
        bonus.life -= dt;
        if (Math.hypot(head.x - bonus.x, head.y - bonus.y) < 22) {
          emitSparks(bonus.x, bonus.y, '#fde047', 22);
          addScore(50);
          targetLen = Math.min(180, targetLen + 6);
          lenEl.textContent = String(targetLen);
          sfx.playPowerup();
          showToast('★ 流星果 +50', 1200);
          bonus = null;
          nextBonusIn = 10 + Math.random() * 5;
        } else if (bonus.life <= 0) {
          bonus = null;
          nextBonusIn = 8;
        }
      }
    }

    // Draw background
    ctx.fillStyle = '#040915';
    ctx.fillRect(0, 0, w, h);

    // Subtle hex/grid floor
    ctx.strokeStyle = 'rgba(72, 132, 224, 0.08)';
    ctx.lineWidth = 1;
    const gs = 42;
    for (let x = 0; x < w; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    // Classic border frame
    if (!wrapMode) {
      ctx.strokeStyle = 'rgba(255, 92, 132, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(PAD, 58, w - PAD * 2, h - 58 - PAD, 16);
      ctx.stroke();
    }

    // Foods
    for (const f of foods) {
      const pulse = 1 + Math.sin(t * 4 + f.ph) * 0.16;
      const g = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, f.r * 2.8 * pulse);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, `hsla(${f.hue},95%,68%,0.75)`);
      g.addColorStop(1, `hsla(${f.hue},95%,60%,0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 2.8 * pulse, 0, Math.PI * 2); ctx.fill();
    }

    // Bonus orb with countdown ring
    if (bonus) {
      const ratio = bonus.life / bonus.maxLife;
      const bg = ctx.createRadialGradient(bonus.x, bonus.y, 2, bonus.x, bonus.y, 26);
      bg.addColorStop(0, '#fff9d6');
      bg.addColorStop(0.45, 'rgba(253, 224, 71, 0.8)');
      bg.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(bonus.x, bonus.y, 26, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(bonus.x, bonus.y, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
    }

    // Ribbon snake
    const sk = SKINS[skinIdx];
    for (let i = segs.length - 1; i >= 0; i--) {
      const s = segs[i];
      const frac = 1 - i / Math.max(segs.length, 1);
      const r = 4.5 + frac * 6.5;
      const hue = (sk.hue0 + i * sk.hueStep + 360) % 360;
      ctx.fillStyle = i === 0 ? '#ffffff' : `hsl(${hue}, 92%, ${52 + frac * 22}%)`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cute expressive head eyes
    if (segs.length > 0) {
      const h0 = segs[0];
      const ex = Math.cos(head.angle);
      const ey = Math.sin(head.angle);
      const px = -ey, py = ex;
      ctx.fillStyle = '#071022';
      ctx.beginPath();
      ctx.arc(h0.x + ex * 4 + px * 4, h0.y + ey * 4 + py * 4, 2.1, 0, Math.PI * 2);
      ctx.arc(h0.x + ex * 4 - px * 4, h0.y + ey * 4 - py * 4, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life -= dt * 2.2;
      if (sp.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.globalAlpha = sp.life;
      ctx.fillStyle = sp.color;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r * sp.life, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(loop);
}

init();

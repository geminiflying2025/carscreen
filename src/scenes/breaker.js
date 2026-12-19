import { initHud, loadState, saveState, showToast } from '../shared/hud.js';
import { createGameSfx } from '../shared/audio.js';

const STORE_KEY = 'carscreen_breaker_best';
const ROW_COLORS = ['#38f2ff', '#60a5fa', '#a855f7', '#ec4899', '#fb923c', '#fde047'];

// 5 handcrafted levels: 0=empty, 1=normal, 2=armored(2hp), 3=explosive(3x3)
const LEVELS = [
  [
    '1111111111',
    '1121111211',
    '1111331111',
    '1111111111',
  ],
  [
    '0011221100',
    '0121331210',
    '1112112111',
    '0111331110',
    '0011111100',
  ],
  [
    '2211001122',
    '1311001131',
    '1121001211',
    '1111221111',
    '2113113112',
  ],
  [
    '1020302010',
    '0212121201',
    '1231213212',
    '0121112101',
    '1111221111',
  ],
  [
    '2222332222',
    '2131221312',
    '1212332121',
    '1122112211',
    '2111331112',
  ],
];

function init() {
  const canvas = document.getElementById('scene-canvas');
  const ctx = canvas.getContext('2d');
  const sfx = createGameSfx();

  const lvlEl = document.getElementById('lvl-val');
  const lifeEl = document.getElementById('life-val');
  const scoreEl = document.getElementById('score-val');
  const bestEl = document.getElementById('best-val');
  const tipEl = document.getElementById('breaker-tip');
  const goModal = document.getElementById('gameover-modal');

  let bestScore = loadState(STORE_KEY, { best: 0 }).best || 0;
  bestEl.textContent = String(bestScore);

  let w = 0, h = 0;
  let area = { x: 0, y: 66, w: 600, h: 520 };
  let stars = [];

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const aw = Math.min(920, w - 32);
    const ah = h - 156;
    area = { x: (w - aw) / 2, y: 64, w: aw, h: ah };
    stars = Array.from({ length: 100 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.2 + 0.3,
      ph: Math.random() * 6.28,
    }));
  }
  layout();
  window.addEventListener('resize', () => {
    const oldW = area.w;
    layout();
    const ratio = oldW > 0 ? area.w / oldW : 1;
    bricks.forEach((b) => {
      b.x = area.x + (b.col * (area.w - 32)) / 10 + 16;
      b.w = (area.w - 32) / 10 - 6;
    });
    paddle.x = Math.max(area.x + paddle.w / 2, Math.min(area.x + area.w - paddle.w / 2, paddle.x * ratio));
    paddle.y = area.y + area.h - 26;
  });

  let level = 1;
  let lives = 3;
  let score = 0;
  let combo = 0;
  let paused = false;
  let gameOver = false;
  let shake = 0;
  let wideUntil = 0;
  let laserUntil = 0;
  let bricks = [];
  let balls = [];
  let particles = [];
  let capsules = [];
  let keys = { left: false, right: false };

  const paddle = { x: 0, y: 0, baseW: 120, w: 120, h: 12 };

  function buildBricks() {
    bricks = [];
    const tpl = LEVELS[(level - 1) % LEVELS.length];
    const cols = 10;
    const gap = 6;
    const bw = (area.w - 32 - gap * (cols - 1)) / cols;
    const bh = Math.min(26, Math.max(18, area.h * 0.052));
    tpl.forEach((rowStr, r) => {
      for (let c = 0; c < cols; c++) {
        const ch = rowStr[c];
        if (ch === '0') continue;
        bricks.push({
          row: r,
          col: c,
          x: area.x + 16 + c * (bw + gap),
          y: area.y + 34 + r * (bh + gap),
          w: bw,
          h: bh,
          type: Number(ch),
          hp: ch === '2' ? 2 : 1,
          color: ch === '3' ? '#ff4d6d' : ch === '2' ? '#a5b4fc' : ROW_COLORS[r % ROW_COLORS.length],
        });
      }
    });
  }

  function resetBallOnPaddle() {
    balls = [{
      x: paddle.x,
      y: paddle.y - 11,
      vx: 0,
      vy: 0,
      r: 7.5,
      stuck: true,
      trail: [],
    }];
    tipEl.classList.remove('hidden');
  }

  function launchBalls() {
    let launched = false;
    const speed = 390 + Math.min(level - 1, 6) * 28;
    for (const b of balls) {
      if (b.stuck) {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 0.42;
        b.vx = Math.cos(ang) * speed;
        b.vy = Math.sin(ang) * speed;
        b.stuck = false;
        launched = true;
      }
    }
    if (launched) {
      tipEl.classList.add('hidden');
      sfx.playBounce();
    }
  }

  function resetGame() {
    level = 1;
    lives = 3;
    score = 0;
    combo = 0;
    paused = false;
    gameOver = false;
    wideUntil = 0;
    laserUntil = 0;
    particles = [];
    capsules = [];
    paddle.baseW = Math.min(148, Math.max(96, area.w * 0.19));
    paddle.w = paddle.baseW;
    paddle.x = area.x + area.w / 2;
    paddle.y = area.y + area.h - 26;
    lvlEl.textContent = '1';
    lifeEl.textContent = '3';
    scoreEl.textContent = '0';
    goModal.classList.remove('open');
    document.getElementById('btn-pause').textContent = '❚❚ 暂停';
    buildBricks();
    resetBallOnPaddle();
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

  function spawnShatter(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.4 + Math.random() * 4.0;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color,
        r: 2 + Math.random() * 2.5,
        life: 1,
      });
    }
  }

  function maybeDropCapsule(x, y) {
    if (Math.random() > 0.22) return;
    const kinds = ['W', 'x3', 'L'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    capsules.push({ x, y, vy: 135, kind, r: 12 });
  }

  function destroyBrick(idx, fromExplosion = false) {
    const b = bricks[idx];
    if (!b) return;
    bricks.splice(idx, 1);
    combo++;
    addScore((10 + Math.min(combo, 12) * 2) * (b.type === 2 ? 2 : 1));
    spawnShatter(b.x + b.w / 2, b.y + b.h / 2, b.color, b.type === 3 ? 22 : 11);
    maybeDropCapsule(b.x + b.w / 2, b.y + b.h / 2);
    sfx.playTone(Math.min(combo - 1, 7));

    if (b.type === 3 && !fromExplosion) {
      shake = 7;
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      for (let i = bricks.length - 1; i >= 0; i--) {
        const o = bricks[i];
        if (Math.abs(o.x + o.w / 2 - cx) < b.w * 1.6 && Math.abs(o.y + o.h / 2 - cy) < b.h * 2.2) {
          destroyBrick(i, true);
        }
      }
    }
  }

  function movePaddle(targetX) {
    paddle.x = Math.max(area.x + paddle.w / 2, Math.min(area.x + area.w - paddle.w / 2, targetX));
  }

  canvas.addEventListener('pointermove', (e) => movePaddle(e.clientX));
  canvas.addEventListener('pointerdown', (e) => {
    movePaddle(e.clientX);
    if (!paused && !gameOver) launchBalls();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    if (e.key === ' ') {
      e.preventDefault();
      if (!paused && !gameOver) launchBalls();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  });

  const btnPause = document.getElementById('btn-pause');
  btnPause.addEventListener('click', () => {
    paused = !paused;
    btnPause.textContent = paused ? '▶ 继续' : '❚❚ 暂停';
    btnPause.classList.toggle('active', paused);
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

  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min((now - last) * 0.001, 0.033);
    last = now;
    const t = now * 0.001;

    if (!paused && !gameOver) {
      if (keys.left) movePaddle(paddle.x - 460 * dt);
      if (keys.right) movePaddle(paddle.x + 460 * dt);

      const targetW = now < wideUntil ? paddle.baseW * 1.45 : paddle.baseW;
      paddle.w += (targetW - paddle.w) * 0.14;
      const isLaser = now < laserUntil;

      // Update capsules
      for (let i = capsules.length - 1; i >= 0; i--) {
        const cap = capsules[i];
        cap.y += cap.vy * dt;
        if (
          cap.y + cap.r >= paddle.y &&
          cap.y - cap.r <= paddle.y + paddle.h &&
          Math.abs(cap.x - paddle.x) <= paddle.w / 2 + cap.r
        ) {
          sfx.playPowerup();
          if (cap.kind === 'W') {
            wideUntil = now + 12000;
            showToast('宽板强化 12 秒', 1500);
          } else if (cap.kind === 'L') {
            laserUntil = now + 7000;
            showToast('⚡ 穿透激光球 7 秒', 1500);
          } else if (cap.kind === 'x3') {
            const ref = balls[0];
            if (ref && !ref.stuck) {
              const sp = Math.hypot(ref.vx, ref.vy);
              [-0.36, 0.36].forEach((da) => {
                const a = Math.atan2(ref.vy, ref.vx) + da;
                balls.push({ x: ref.x, y: ref.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: ref.r, stuck: false, trail: [] });
              });
              showToast('三球分身！', 1400);
            }
          }
          capsules.splice(i, 1);
          continue;
        }
        if (cap.y > area.y + area.h + 40) capsules.splice(i, 1);
      }

      // Update balls
      for (let bi = balls.length - 1; bi >= 0; bi--) {
        const b = balls[bi];
        if (b.stuck) {
          b.x = paddle.x;
          b.y = paddle.y - b.r - 2;
          continue;
        }
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 8) b.trail.shift();

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Walls
        if (b.x - b.r < area.x) { b.x = area.x + b.r; b.vx = Math.abs(b.vx); sfx.playBounce(); }
        if (b.x + b.r > area.x + area.w) { b.x = area.x + area.w - b.r; b.vx = -Math.abs(b.vx); sfx.playBounce(); }
        if (b.y - b.r < area.y) { b.y = area.y + b.r; b.vy = Math.abs(b.vy); sfx.playBounce(); }

        // Paddle collision
        if (
          b.vy > 0 &&
          b.y + b.r >= paddle.y &&
          b.y - b.r <= paddle.y + paddle.h + 4 &&
          b.x >= paddle.x - paddle.w / 2 - b.r &&
          b.x <= paddle.x + paddle.w / 2 + b.r
        ) {
          const hit = (b.x - paddle.x) / (paddle.w / 2);
          const speed = Math.hypot(b.vx, b.vy);
          const ang = -Math.PI / 2 + hit * 1.05;
          b.vx = Math.cos(ang) * speed;
          b.vy = -Math.abs(Math.sin(ang) * speed);
          b.y = paddle.y - b.r - 1;
          combo = 0;
          sfx.playBounce();
        }

        // Brick collisions
        for (let i = bricks.length - 1; i >= 0; i--) {
          const br = bricks[i];
          if (
            b.x + b.r > br.x &&
            b.x - b.r < br.x + br.w &&
            b.y + b.r > br.y &&
            b.y - b.r < br.y + br.h
          ) {
            if (!isLaser) {
              const overlapX = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r));
              const overlapY = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
              if (overlapX < overlapY) b.vx *= -1;
              else b.vy *= -1;
            }
            br.hp--;
            if (br.hp <= 0) {
              destroyBrick(i);
            } else {
              spawnShatter(b.x, b.y, br.color, 6);
              sfx.playBounce();
            }
            if (!isLaser) break;
          }
        }

        if (b.y > area.y + area.h + 24) {
          balls.splice(bi, 1);
        }
      }

      if (balls.length === 0) {
        lives--;
        lifeEl.textContent = String(lives);
        combo = 0;
        if (lives <= 0) {
          gameOver = true;
          sfx.playGameOver();
          document.getElementById('go-score').textContent = String(score);
          document.getElementById('go-best').textContent = String(bestScore);
          document.getElementById('go-lvl').textContent = String(level);
          goModal.classList.add('open');
        } else {
          resetBallOnPaddle();
        }
      }

      if (bricks.length === 0) {
        level++;
        lvlEl.textContent = String(level);
        addScore(150);
        sfx.playPowerup();
        showToast(`通关！进入第 ${level} 关`, 2000);
        buildBricks();
        resetBallOnPaddle();
      }
    }

    // Draw
    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      shake *= 0.85;
    }

    const bg = ctx.createRadialGradient(w * 0.5, h * 0.3, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    bg.addColorStop(0, '#0d1532');
    bg.addColorStop(1, '#03050d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#dbeafe';
    for (const s of stars) {
      ctx.globalAlpha = 0.2 + 0.4 * Math.sin(t * 1.8 + s.ph);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Playfield frame
    ctx.fillStyle = 'rgba(8, 13, 30, 0.52)';
    ctx.strokeStyle = 'rgba(120, 190, 255, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(area.x, area.y, area.w, area.h, 18);
    ctx.fill();
    ctx.stroke();

    // Bricks
    for (const br of bricks) {
      ctx.save();
      ctx.fillStyle = br.color;
      ctx.shadowColor = br.color;
      ctx.shadowBlur = br.type === 3 ? 14 : 6;
      ctx.beginPath();
      ctx.roundRect(br.x, br.y, br.w, br.h, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (br.type === 2 && br.hp === 2) {
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (br.type === 3) {
        ctx.fillStyle = '#fff5f7';
        ctx.font = '700 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✦', br.x + br.w / 2, br.y + br.h / 2 + 0.5);
      }
      ctx.restore();
    }

    // Power-up capsules
    for (const cap of capsules) {
      const col = cap.kind === 'W' ? '#38bdf8' : cap.kind === 'x3' ? '#c084fc' : '#fde047';
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(cap.x, cap.y, cap.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#070b18';
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cap.kind, cap.x, cap.y + 0.5);
    }

    // Paddle
    const pg = ctx.createLinearGradient(paddle.x - paddle.w / 2, 0, paddle.x + paddle.w / 2, 0);
    pg.addColorStop(0, '#38bdf8');
    pg.addColorStop(0.5, '#f0f9ff');
    pg.addColorStop(1, '#a855f7');
    ctx.save();
    ctx.fillStyle = pg;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.roundRect(paddle.x - paddle.w / 2, paddle.y, paddle.w, paddle.h, 8);
    ctx.fill();
    ctx.restore();

    // Balls + trails
    const isLaser = now < laserUntil;
    for (const b of balls) {
      for (let i = 0; i < b.trail.length; i++) {
        const pt = b.trail[i];
        const a = ((i + 1) / b.trail.length) * 0.35;
        ctx.fillStyle = isLaser ? `rgba(253, 224, 71, ${a})` : `rgba(103, 232, 249, ${a})`;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, b.r * ((i + 1) / b.trail.length) * 0.85, 0, Math.PI * 2); ctx.fill();
      }
      ctx.save();
      ctx.fillStyle = isLaser ? '#fef08a' : '#ffffff';
      ctx.shadowColor = isLaser ? '#facc15' : '#67e8f9';
      ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Shatter particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.1;
      p.life -= dt * 2.2;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  requestAnimationFrame(loop);
}

init();

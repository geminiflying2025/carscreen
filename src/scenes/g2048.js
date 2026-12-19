import { initHud, loadState, saveState, showToast } from '../shared/hud.js';
import { createGameSfx } from '../shared/audio.js';

const STORE_KEY = 'carscreen_g2048_state';

const TILE_STYLES = {
  2:    { bg: 'linear-gradient(135deg,#1e293b,#334155)', fg: '#e2e8f0' },
  4:    { bg: 'linear-gradient(135deg,#312e81,#4338ca)', fg: '#e0e7ff' },
  8:    { bg: 'linear-gradient(135deg,#0369a1,#0ea5e9)', fg: '#f0f9ff' },
  16:   { bg: 'linear-gradient(135deg,#0e7490,#06b6d4)', fg: '#ecfeff' },
  32:   { bg: 'linear-gradient(135deg,#047857,#10b981)', fg: '#ecfdf5' },
  64:   { bg: 'linear-gradient(135deg,#6d28d9,#a855f7)', fg: '#faf5ff' },
  128:  { bg: 'linear-gradient(135deg,#a21caf,#e879f9)', fg: '#fdf4ff', glow: '0 0 22px rgba(232,121,249,0.45)' },
  256:  { bg: 'linear-gradient(135deg,#be123c,#fb7185)', fg: '#fff1f2', glow: '0 0 24px rgba(251,113,133,0.48)' },
  512:  { bg: 'linear-gradient(135deg,#c2410c,#fb923c)', fg: '#fff7ed', glow: '0 0 26px rgba(251,146,60,0.52)' },
  1024: { bg: 'linear-gradient(135deg,#ca8a04,#facc15)', fg: '#1c1500', glow: '0 0 28px rgba(250,204,21,0.58)' },
  2048: { bg: 'linear-gradient(135deg,#f59e0b,#fef08a)', fg: '#261800', glow: '0 0 36px rgba(253,224,71,0.75)' },
  4096: { bg: 'linear-gradient(135deg,#38bdf8,#a855f7,#fde047)', fg: '#07101f', glow: '0 0 42px rgba(125,211,252,0.82)' },
};

function initBgAurora() {
  const c = document.getElementById('bg-canvas');
  const ctx = c.getContext('2d');
  let w = 0, h = 0;
  let stars = [];
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    c.width = w * dpr; c.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: 85 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.3 + 0.3, ph: Math.random() * 6.28 }));
  };
  resize();
  window.addEventListener('resize', resize);
  const draw = (now) => {
    const t = now * 0.001;
    const bg = ctx.createRadialGradient(w * (0.3 + Math.sin(t * 0.2) * 0.1), h * 0.25, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.9);
    bg.addColorStop(0, 'rgba(34, 211, 238, 0.16)');
    bg.addColorStop(0.45, 'rgba(88, 60, 180, 0.14)');
    bg.addColorStop(1, '#040714');
    ctx.fillStyle = '#040714';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#dbeafe';
    for (const s of stars) {
      ctx.globalAlpha = 0.25 + 0.45 * Math.sin(t * 1.5 + s.ph);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

function init() {
  initBgAurora();
  const sfx = createGameSfx();
  const scoreEl = document.getElementById('score-val');
  const bestEl = document.getElementById('best-val');
  const boardWrap = document.getElementById('board-wrap');
  const tileLayer = document.getElementById('tile-layer');
  const modal = document.getElementById('status-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  const btnContinue = document.getElementById('btn-modal-continue');

  let grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  let score = 0;
  let best = 0;
  let history = [];
  let wonShown = false;

  const cloneGrid = (g) => g.map((r) => [...r]);

  function persist() {
    saveState(STORE_KEY, { grid, score, best, wonShown });
  }

  function spawnTile(g) {
    const empty = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (g[r][c] === 0) empty.push([r, c]);
      }
    }
    if (!empty.length) return null;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    g[r][c] = Math.random() < 0.9 ? 2 : 4;
    return `${r},${c}`;
  }

  function render(spawnKey = null, mergedKeys = new Set()) {
    scoreEl.textContent = String(score);
    bestEl.textContent = String(best);

    const rect = tileLayer.getBoundingClientRect();
    const gap = 10;
    const cellW = (rect.width - gap * 3) / 4;
    const cellH = (rect.height - gap * 3) / 4;
    tileLayer.innerHTML = '';

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const val = grid[r][c];
        if (!val) continue;
        const st = TILE_STYLES[val] || TILE_STYLES[4096];
        const el = document.createElement('div');
        el.className = 'tile';
        const key = `${r},${c}`;
        if (key === spawnKey) el.classList.add('spawn');
        if (mergedKeys.has(key)) el.classList.add('pop');
        el.style.width = `${cellW}px`;
        el.style.height = `${cellH}px`;
        el.style.transform = `translate(${c * (cellW + gap)}px, ${r * (cellH + gap)}px)`;
        el.style.background = st.bg;
        el.style.color = st.fg;
        if (st.glow) el.style.boxShadow = st.glow;
        const fs = val >= 1024 ? cellW * 0.28 : val >= 128 ? cellW * 0.34 : cellW * 0.4;
        el.style.fontSize = `${Math.max(18, fs)}px`;
        el.textContent = String(val);
        tileLayer.appendChild(el);
      }
    }
  }

  function newGame() {
    grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    score = 0;
    history = [];
    wonShown = false;
    spawnTile(grid);
    const k2 = spawnTile(grid);
    modal.classList.remove('open');
    persist();
    render(k2);
  }

  function hasMoves() {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (grid[r][c] === 0) return true;
        if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
        if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
      }
    }
    return false;
  }

  function move(dir) {
    const prev = cloneGrid(grid);
    const prevScore = score;
    let moved = false;
    let maxMerged = 0;
    const mergedKeys = new Set();

    const slideLine = (arr) => {
      const compact = arr.filter((v) => v !== 0);
      const out = [];
      const mergedIdx = [];
      let i = 0;
      while (i < compact.length) {
        if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
          const val = compact[i] * 2;
          out.push(val);
          mergedIdx.push(out.length - 1);
          score += val;
          if (val > maxMerged) maxMerged = val;
          i += 2;
        } else {
          out.push(compact[i]);
          i++;
        }
      }
      while (out.length < 4) out.push(0);
      return { out, mergedIdx };
    };

    if (dir === 'left' || dir === 'right') {
      for (let r = 0; r < 4; r++) {
        const line = dir === 'left' ? [...grid[r]] : [...grid[r]].reverse();
        const { out, mergedIdx } = slideLine(line);
        const finalLine = dir === 'left' ? out : out.reverse();
        if (finalLine.some((v, idx) => v !== grid[r][idx])) moved = true;
        grid[r] = finalLine;
        mergedIdx.forEach((idx) => mergedKeys.add(`${r},${dir === 'left' ? idx : 3 - idx}`));
      }
    } else {
      for (let c = 0; c < 4; c++) {
        const col = [grid[0][c], grid[1][c], grid[2][c], grid[3][c]];
        const line = dir === 'up' ? col : col.reverse();
        const { out, mergedIdx } = slideLine(line);
        const finalCol = dir === 'up' ? out : out.reverse();
        for (let r = 0; r < 4; r++) {
          if (finalCol[r] !== grid[r][c]) moved = true;
          grid[r][c] = finalCol[r];
        }
        mergedIdx.forEach((idx) => mergedKeys.add(`${dir === 'up' ? idx : 3 - idx},${c}`));
      }
    }

    if (!moved) return;

    history.push({ grid: prev, score: prevScore });
    if (history.length > 5) history.shift();

    if (score > best) best = score;
    const sk = spawnTile(grid);
    persist();
    render(sk, mergedKeys);

    if (maxMerged > 0) {
      sfx.playMerge(Math.log2(maxMerged));
    } else {
      sfx.playBounce();
    }

    if (maxMerged >= 2048 && !wonShown) {
      wonShown = true;
      modalTitle.textContent = '达成 2048！';
      modalDesc.textContent = '恭喜融合出极光核心，是否继续冲刺 4096？';
      btnContinue.style.display = '';
      modal.classList.add('open');
      sfx.playPowerup();
      persist();
      return;
    }

    if (!hasMoves()) {
      modalTitle.textContent = '棋盘已满';
      modalDesc.textContent = `本局得分 ${score}，最高分 ${best}。可撤回一步或重开新局！`;
      btnContinue.style.display = 'none';
      modal.classList.add('open');
      sfx.playGameOver();
    }
  }

  // Keyboard
  window.addEventListener('keydown', (e) => {
    const map = {
      ArrowLeft: 'left', a: 'left', A: 'left',
      ArrowRight: 'right', d: 'right', D: 'right',
      ArrowUp: 'up', w: 'up', W: 'up',
      ArrowDown: 'down', s: 'down', S: 'down',
    };
    const dir = map[e.key];
    if (dir) {
      e.preventDefault();
      move(dir);
    }
  });

  // Touch/mouse swipe
  let sx = 0, sy = 0, tracking = false;
  boardWrap.addEventListener('pointerdown', (e) => {
    tracking = true;
    sx = e.clientX;
    sy = e.clientY;
  });
  window.addEventListener('pointerup', (e) => {
    if (!tracking) return;
    tracking = false;
    const dx = e.clientX - sx;
    const dy = e.clientY - sy;
    if (Math.hypot(dx, dy) < 28) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  });

  // Buttons
  document.getElementById('btn-undo').addEventListener('click', () => {
    if (!history.length) {
      showToast('没有可撤回的步骤', 1400);
      return;
    }
    const last = history.pop();
    grid = last.grid;
    score = last.score;
    modal.classList.remove('open');
    persist();
    render();
    showToast('已撤回一步', 1000);
  });

  document.getElementById('btn-restart').addEventListener('click', newGame);
  document.getElementById('btn-modal-restart').addEventListener('click', newGame);
  btnContinue.addEventListener('click', () => modal.classList.remove('open'));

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

  window.addEventListener('resize', () => render());

  // Restore saved state or start fresh
  const saved = loadState(STORE_KEY, null);
  if (saved && Array.isArray(saved.grid) && saved.grid.length === 4) {
    grid = saved.grid;
    score = saved.score || 0;
    best = saved.best || 0;
    wonShown = Boolean(saved.wonShown);
    render();
  } else {
    newGame();
  }
}

init();

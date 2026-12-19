const SCENES = [
  {
    id: 'starry',
    route: '/starry/',
    category: 'cosmos',
    featured: true,
    ribbon: '主打 · 星空展示',
    title: '苍穹星海 · 3D 沉浸星空',
    desc: '横跨天际的银河星云、5 组可切换星座连线、指尖划过的流星雨与星际穿梭三视角。',
    tags: ['银河星云', '星座连线', '流星雨', '星际穿梭'],
  },
  {
    id: 'christmas',
    route: '/christmas/',
    category: 'festival',
    title: '星河粒子圣诞树',
    desc: '数万颗流光粒子汇聚成旋转圣诞树，支持星云散开变形、3D 烟花秀与八音盒旋律。',
    tags: ['3D 粒子树', '星云变形', '3D 烟花', '八音盒'],
  },
  {
    id: 'aurora',
    route: '/aurora/',
    category: 'cosmos',
    title: '极光穹顶 · 冰湖倒影',
    desc: 'GLSL 实时演算多层北欧极光幕布，远山剪影、冰湖水波倒影与冬日飘雪交融。',
    tags: ['GLSL 极光', '实时倒影', '冬日飘雪', '白噪音'],
  },
  {
    id: 'jellyfish',
    route: '/jellyfish/',
    category: 'light',
    title: '深海荧光水母',
    desc: '菲涅尔边缘发光的 3D 半透明水母群缓缓律动，轻触屏幕激发深海生物发光涟漪。',
    tags: ['3D 生物发光', '触屏涟漪', '菲涅尔光晕', '舒缓'],
  },
  {
    id: 'fireworks',
    route: '/fireworks/',
    category: 'festival',
    title: '盛世烟花 · 跨年倒计时',
    desc: '5 种烟花弹型与水面映辉，自带新年倒计时、10 秒跨年盛典演示与触屏燃放。',
    tags: ['实时倒计时', '10秒演示', '触屏燃放', '水面倒影'],
  },
  {
    id: 'sakura',
    route: '/sakura/',
    category: 'utility',
    title: '月夜落樱 · 氛围光时钟',
    desc: '明月剪影下 3D 落樱与暖金流萤飞舞，融合车主迎宾语、纪念天数与纯净赏景模式。',
    tags: ['3D 落樱流萤', '氛围时钟', '车主迎宾', '纪念日'],
  },
  {
    id: 'merge',
    route: '/merge/',
    category: 'game',
    ribbon: '小游戏',
    isGame: true,
    title: '合成大星球 · 宇宙合合乐',
    desc: '单指瞄准投放星球，两颗同阶星球碰撞合成更大天体，一路进化到光芒万丈的太阳。',
    tags: ['物理合成', '单指点击', '十阶星球'],
  },
  {
    id: 'breaker',
    route: '/breaker/',
    category: 'game',
    ribbon: '小游戏',
    isGame: true,
    title: '星际弹球 · 霓虹打砖块',
    desc: '拖板反弹能量球击碎霓虹砖阵，接取宽板、三球分身与穿透激光道具，内置 5 关递进。',
    tags: ['单指拖板', '多球道具', '连击音效'],
  },
  {
    id: 'snake',
    route: '/snake/',
    category: 'game',
    ribbon: '小游戏',
    isGame: true,
    title: '霓虹光蛇 · 吞噬星尘',
    desc: '无网格丝滑自由转向，指尖牵引吞噬星尘与限时流星果，支持穿墙休闲与加速冲刺。',
    tags: ['丝滑无格', '指尖牵引', '加速冲刺'],
  },
  {
    id: 'g2048',
    route: '/g2048/',
    category: 'game',
    ribbon: '小游戏',
    isGame: true,
    title: '极光 2048 · 数字融合',
    desc: '极光玻璃质感的经典 2048，支持四向滑屏、5 步撤回与进度自动保存，冲刺 4096。',
    tags: ['四向滑屏', '支持撤回', '冲刺 4096'],
  },
];

// Subtle background starfield
function initBgStars() {
  const canvas = document.getElementById('bg-stars');
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0;
  let stars = [];

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(180, Math.floor((w * h) / 7000));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.4 + 0.35,
      a: Math.random() * 0.65 + 0.2,
      sp: Math.random() * 1.4 + 0.4,
      ph: Math.random() * Math.PI * 2,
    }));
  };
  resize();
  window.addEventListener('resize', resize);

  const render = (t) => {
    ctx.clearRect(0, 0, w, h);
    const s = t * 0.001;
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      const alpha = st.a * (0.6 + 0.4 * Math.sin(s * st.sp + st.ph));
      ctx.fillStyle = `rgba(218, 232, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(render);
  };
  requestAnimationFrame(render);
}

// Live animated 2D previews for each card
function createPreviewPainter(id, canvas) {
  const ctx = canvas.getContext('2d');
  let w = 320, h = 180;
  const setup = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(160, rect.width || 320);
    h = Math.max(90, rect.height || 180);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  setup();

  const rand = (a, b) => a + Math.random() * (b - a);

  if (id === 'starry') {
    const stars = Array.from({ length: 140 }, (_, i) => {
      const inBand = i < 85;
      const u = Math.random();
      const spread = inBand ? (Math.random() - 0.5) * (Math.random() - 0.5) * 0.9 : (Math.random() - 0.5) * 1.4;
      const x = u;
      const y = inBand ? 0.85 - u * 0.72 + spread * 0.45 : Math.random();
      return { x, y, r: Math.random() * 1.5 + 0.4, c: i % 5 === 0 ? '#ffd79a' : i % 3 === 0 ? '#9cc8ff' : '#ffffff', ph: Math.random() * 6.28 };
    });
    const constPts = [[0.2,0.28],[0.27,0.24],[0.33,0.27],[0.39,0.25],[0.41,0.34],[0.48,0.35],[0.49,0.25]];
    return (t) => {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#04081a');
      bg.addColorStop(0.5, '#0c1638');
      bg.addColorStop(1, '#060a18');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // Milky way glow band
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate(-0.42);
      const band = ctx.createRadialGradient(0, 0, 10, 0, 0, w * 0.58);
      band.addColorStop(0, 'rgba(130, 175, 255, 0.34)');
      band.addColorStop(0.35, 'rgba(148, 108, 255, 0.18)');
      band.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.scale(1.3, 0.42);
      ctx.fillStyle = band;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      ctx.restore();
      // Stars
      for (const s of stars) {
        const a = 0.45 + 0.55 * Math.sin(t * 2.1 + s.ph);
        ctx.globalAlpha = a;
        ctx.fillStyle = s.c;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Constellation lines
      ctx.strokeStyle = 'rgba(145, 215, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      constPts.forEach(([px, py], i) => (i ? ctx.lineTo(px * w, py * h) : ctx.moveTo(px * w, py * h)));
      ctx.lineTo(constPts[3][0] * w, constPts[3][1] * h);
      ctx.stroke();
      // Shooting star
      const mp = (t * 0.35) % 1;
      if (mp < 0.35) {
        const k = mp / 0.35;
        const mx = w * (0.15 + k * 0.65);
        const my = h * (0.12 + k * 0.32);
        const grad = ctx.createLinearGradient(mx, my, mx - 58, my - 28);
        grad.addColorStop(0, 'rgba(255,255,255,0.95)');
        grad.addColorStop(0.4, 'rgba(130,210,255,0.55)');
        grad.addColorStop(1, 'rgba(130,210,255,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - 58, my - 28);
        ctx.stroke();
      }
    };
  }

  if (id === 'christmas') {
    const pts = Array.from({ length: 180 }, (_, i) => {
      const f = i / 180;
      const angle = f * Math.PI * 18;
      const r = f * 0.24;
      const color = i % 9 === 0 ? '#ff6f61' : i % 4 === 0 ? '#ffd86b' : '#4ef29c';
      return { f, angle, r, color };
    });
    return (t) => {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.55, 10, w * 0.5, h * 0.5, w * 0.7);
      bg.addColorStop(0, '#0f2020');
      bg.addColorStop(1, '#04060d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const cx = w * 0.5;
      for (const p of pts) {
        const a = p.angle + t * 0.7;
        const x = cx + Math.sin(a) * p.r * w;
        const y = h * (0.16 + p.f * 0.72) + Math.cos(a) * 4;
        const depth = 0.45 + 0.55 * (Math.cos(a) * 0.5 + 0.5);
        ctx.globalAlpha = depth;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(x, y, 1.3 + depth * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Top star glow
      const sg = ctx.createRadialGradient(cx, h * 0.14, 1, cx, h * 0.14, 22);
      sg.addColorStop(0, '#fff7cc');
      sg.addColorStop(0.35, 'rgba(255, 212, 92, 0.7)');
      sg.addColorStop(1, 'rgba(255, 212, 92, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(cx, h * 0.14, 22, 0, Math.PI * 2);
      ctx.fill();
    };
  }

  if (id === 'aurora') {
    const stars = Array.from({ length: 65 }, () => ({ x: Math.random(), y: Math.random() * 0.62, r: Math.random() * 1.1 + 0.3 }));
    return (t) => {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#020816');
      bg.addColorStop(0.68, '#081b2e');
      bg.addColorStop(1, '#040b18');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(220,240,255,0.7)';
      for (const s of stars) {
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Flowing ribbons
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 6) {
          const y = h * (0.34 + k * 0.08) + Math.sin(x * 0.015 + t * (0.7 + k * 0.2) + k * 2) * 18 + Math.cos(x * 0.028 - t * 0.5) * 9;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h * 0.72);
        ctx.lineTo(0, h * 0.72);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, h * 0.12, 0, h * 0.72);
        if (k === 0) {
          g.addColorStop(0, 'rgba(130, 90, 255, 0)');
          g.addColorStop(0.45, 'rgba(42, 245, 178, 0.36)');
          g.addColorStop(1, 'rgba(42, 245, 178, 0)');
        } else {
          g.addColorStop(0, 'rgba(72, 210, 255, 0)');
          g.addColorStop(0.5, 'rgba(90, 232, 200, 0.26)');
          g.addColorStop(1, 'rgba(138, 100, 255, 0)');
        }
        ctx.fillStyle = g;
        ctx.fill();
      }
      // Lake reflection & mountain ridge
      ctx.fillStyle = '#030813';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72);
      ctx.lineTo(w * 0.18, h * 0.62);
      ctx.lineTo(w * 0.34, h * 0.7);
      ctx.lineTo(w * 0.56, h * 0.58);
      ctx.lineTo(w * 0.78, h * 0.69);
      ctx.lineTo(w, h * 0.63);
      ctx.lineTo(w, h * 0.74);
      ctx.lineTo(0, h * 0.74);
      ctx.closePath();
      ctx.fill();
      const ref = ctx.createLinearGradient(0, h * 0.74, 0, h);
      ref.addColorStop(0, 'rgba(56, 235, 186, 0.22)');
      ref.addColorStop(1, 'rgba(5, 12, 26, 0.92)');
      ctx.fillStyle = ref;
      ctx.fillRect(0, h * 0.74, w, h * 0.26);
    };
  }

  if (id === 'jellyfish') {
    const jellies = [
      { x: 0.32, y: 0.44, s: 1.0, ph: 0, c: '#38e8ff' },
      { x: 0.68, y: 0.52, s: 0.78, ph: 2.1, c: '#b67bff' },
      { x: 0.52, y: 0.34, s: 0.6, ph: 4.0, c: '#5effc8' },
    ];
    return (t) => {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.25, 10, w * 0.5, h * 0.55, w * 0.78);
      bg.addColorStop(0, '#07244a');
      bg.addColorStop(1, '#020714');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      for (const j of jellies) {
        const pulse = Math.sin(t * 2.1 + j.ph);
        const cx = j.x * w + Math.sin(t * 0.6 + j.ph) * 8;
        const cy = j.y * h + Math.cos(t * 0.7 + j.ph) * 7 - pulse * 5;
        const r = 24 * j.s * (1 + pulse * 0.12);
        const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 2.3);
        glow.addColorStop(0, `${j.c}66`);
        glow.addColorStop(1, `${j.c}00`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = j.c;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.68, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.65;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          const tx = cx + i * r * 0.34;
          ctx.moveTo(tx, cy);
          ctx.quadraticCurveTo(tx + Math.sin(t * 2.5 + i) * 9, cy + r * 0.9, tx + Math.cos(t * 1.9 + i) * 12, cy + r * 2.0);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    };
  }

  if (id === 'fireworks') {
    const bursts = [
      { x: 0.28, y: 0.36, c: '#ffce5c', ph: 0 },
      { x: 0.68, y: 0.28, c: '#ff6ba6', ph: 0.35 },
      { x: 0.5, y: 0.42, c: '#66e3ff', ph: 0.68 },
    ];
    return (t) => {
      ctx.fillStyle = '#050611';
      ctx.fillRect(0, 0, w, h);
      for (const b of bursts) {
        const k = (t * 0.48 + b.ph) % 1;
        const cx = b.x * w;
        const cy = b.y * h;
        const rad = k * 56;
        const alpha = Math.max(0, 1 - k * 1.12);
        const rays = 20;
        ctx.strokeStyle = b.c;
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = alpha;
        for (let i = 0; i < rays; i++) {
          const a = (i / rays) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * rad * 0.45, cy + Math.sin(a) * rad * 0.45 + k * k * 12);
          ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad + k * k * 18);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      // Water reflection glow
      const wg = ctx.createLinearGradient(0, h * 0.78, 0, h);
      wg.addColorStop(0, 'rgba(255, 190, 100, 0.2)');
      wg.addColorStop(1, 'rgba(6, 8, 18, 0.95)');
      ctx.fillStyle = wg;
      ctx.fillRect(0, h * 0.78, w, h * 0.22);
    };
  }

  if (id === 'merge') {
    const orbs = [
      { x: 0.24, y: 0.66, r: 16, c1: '#e0f2fe', c2: '#38bdf8', ph: 0 },
      { x: 0.44, y: 0.68, r: 22, c1: '#fde68a', c2: '#f59e0b', ring: true, ph: 1.4 },
      { x: 0.66, y: 0.64, r: 18, c1: '#f5d0fe', c2: '#a855f7', ph: 2.5 },
      { x: 0.80, y: 0.72, r: 13, c1: '#fecdd3', c2: '#fb7185', ph: 3.4 },
    ];
    return (t) => {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#070a1c');
      bg.addColorStop(1, '#120f2c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // Drop guide
      const dropX = w * (0.5 + Math.sin(t * 0.9) * 0.18);
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = 'rgba(148, 210, 255, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(dropX, h * 0.24);
      ctx.lineTo(dropX, h * 0.84);
      ctx.stroke();
      ctx.setLineDash([]);
      // Golden merge pulse ring
      const p = (t * 0.7) % 1;
      ctx.strokeStyle = `rgba(253, 224, 71, ${(1 - p) * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w * 0.44, h * 0.68, 22 + p * 34, 0, Math.PI * 2);
      ctx.stroke();
      // Floating planet ready to drop
      const fg = ctx.createRadialGradient(dropX - 3, h * 0.21 - 3, 1, dropX, h * 0.21, 11);
      fg.addColorStop(0, '#fff7cc');
      fg.addColorStop(1, '#f59e0b');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(dropX, h * 0.21, 11, 0, Math.PI * 2);
      ctx.fill();
      for (const o of orbs) {
        const ox = o.x * w;
        const oy = o.y * h + Math.sin(t * 1.8 + o.ph) * 4;
        const g = ctx.createRadialGradient(ox - o.r * 0.3, oy - o.r * 0.3, 2, ox, oy, o.r);
        g.addColorStop(0, o.c1);
        g.addColorStop(1, o.c2);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ox, oy, o.r, 0, Math.PI * 2);
        ctx.fill();
        if (o.ring) {
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(-0.28);
          ctx.strokeStyle = 'rgba(255, 232, 160, 0.78)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, o.r * 1.55, o.r * 0.4, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    };
  }

  if (id === 'breaker') {
    const colors = ['#38f2ff', '#a855f7', '#ff64aa', '#ffcb52'];
    return (t) => {
      ctx.fillStyle = '#050816';
      ctx.fillRect(0, 0, w, h);
      // Neon bricks
      const cols = 7, rows = 3;
      const bw = (w - 48) / cols;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if ((r + c) === 5 && Math.sin(t * 1.2) > 0) continue;
          ctx.fillStyle = colors[(r + c) % colors.length];
          ctx.globalAlpha = 0.88;
          ctx.beginPath();
          ctx.roundRect(24 + c * bw + 2, 22 + r * 16, bw - 4, 11, 4);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      // Paddle
      const px = w * 0.5 + Math.sin(t * 1.9) * (w * 0.24);
      const pw = 66;
      const pg = ctx.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
      pg.addColorStop(0, '#38bdf8');
      pg.addColorStop(0.5, '#e0f2fe');
      pg.addColorStop(1, '#a855f7');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.roundRect(px - pw / 2, h - 22, pw, 8, 4);
      ctx.fill();
      // Ball + trail
      const bx = w * 0.5 + Math.sin(t * 2.5) * (w * 0.28);
      const by = h * 0.52 + Math.cos(t * 3.1) * (h * 0.24);
      for (let i = 5; i >= 1; i--) {
        const tx = w * 0.5 + Math.sin((t - i * 0.04) * 2.5) * (w * 0.28);
        const ty = h * 0.52 + Math.cos((t - i * 0.04) * 3.1) * (h * 0.24);
        ctx.fillStyle = `rgba(110, 231, 255, ${(6 - i) * 0.08})`;
        ctx.beginPath();
        ctx.arc(tx, ty, 5 - i * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
      ctx.fill();
    };
  }

  if (id === 'snake') {
    return (t) => {
      ctx.fillStyle = '#040a16';
      ctx.fillRect(0, 0, w, h);
      // Faint grid
      ctx.strokeStyle = 'rgba(80, 140, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 28) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y < h; y += 28) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      // Golden stardust orbs
      const ox = w * 0.72, oy = h * 0.48 + Math.sin(t * 2) * 6;
      const og = ctx.createRadialGradient(ox, oy, 1, ox, oy, 16);
      og.addColorStop(0, '#fff7cc');
      og.addColorStop(0.4, 'rgba(255, 208, 90, 0.6)');
      og.addColorStop(1, 'rgba(255, 208, 90, 0)');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(ox, oy, 16, 0, Math.PI * 2); ctx.fill();
      // Glowing ribbon snake
      const segs = 22;
      for (let i = segs; i >= 0; i--) {
        const s = t * 2.2 - i * 0.14;
        const sx = w * 0.42 + Math.sin(s) * (w * 0.2) + Math.cos(s * 0.5) * 20;
        const sy = h * 0.52 + Math.sin(s * 1.7) * (h * 0.24);
        const r = 4.5 + (1 - i / segs) * 4.5;
        ctx.fillStyle = i === 0 ? '#ffffff' : `hsl(${188 + i * 3.5}, 92%, ${68 - i * 1.1}%)`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
  }

  if (id === 'g2048') {
    const vals = [
      [16, 64, 128, 32],
      [4, 256, 512, 8],
      [2, 1024, 2048, 64],
      [8, 32, 16, 4],
    ];
    const tcol = {
      2: 'rgba(148,163,184,0.28)', 4: 'rgba(99,102,241,0.4)', 8: 'rgba(56,189,248,0.52)',
      16: 'rgba(34,211,238,0.58)', 32: 'rgba(52,211,153,0.62)', 64: 'rgba(167,139,250,0.68)',
      128: 'rgba(232,121,249,0.72)', 256: 'rgba(251,113,133,0.75)', 512: 'rgba(251,146,60,0.8)',
      1024: 'rgba(250,204,21,0.82)', 2048: 'rgba(253,224,71,0.95)',
    };
    return (t) => {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#070b1d');
      bg.addColorStop(1, '#121a35');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const boardS = Math.min(w, h) * 0.78;
      const gx = (w - boardS) / 2;
      const gy = (h - boardS) / 2;
      const gap = 5;
      const cs = (boardS - gap * 5) / 4;
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.roundRect(gx, gy, boardS, boardS, 10);
      ctx.fill();
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const v = vals[r][c];
          const x = gx + gap + c * (cs + gap);
          const y = gy + gap + r * (cs + gap);
          const pop = v === 2048 ? 1 + Math.sin(t * 3) * 0.05 : 1;
          ctx.save();
          ctx.translate(x + cs / 2, y + cs / 2);
          ctx.scale(pop, pop);
          ctx.fillStyle = tcol[v];
          ctx.beginPath();
          ctx.roundRect(-cs / 2, -cs / 2, cs, cs, 5);
          ctx.fill();
          ctx.fillStyle = v === 2048 ? '#1b1400' : '#f8fafc';
          ctx.font = `700 ${v >= 1024 ? 9 : 11}px -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(v), 0, 0.5);
          ctx.restore();
        }
      }
    };
  }

  // sakura
  const petals = Array.from({ length: 28 }, () => ({
    x: rand(0, 1),
    y: rand(0, 1),
    sp: rand(0.08, 0.16),
    sz: rand(2.5, 4.8),
    ph: rand(0, 6.28),
  }));
  return (t) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#100c24');
    bg.addColorStop(1, '#22142b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // Moon glow
    const mg = ctx.createRadialGradient(w * 0.74, h * 0.28, 8, w * 0.74, h * 0.28, 56);
    mg.addColorStop(0, '#fff4e0');
    mg.addColorStop(0.28, 'rgba(255, 224, 190, 0.52)');
    mg.addColorStop(1, 'rgba(255, 180, 200, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(w * 0.74, h * 0.28, 56, 0, Math.PI * 2);
    ctx.fill();
    // Minimal live clock preview
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    ctx.fillStyle = 'rgba(255, 245, 248, 0.92)';
    ctx.font = '600 32px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${hh}:${mm}`, w * 0.5, h * 0.54);
    // Petals
    ctx.fillStyle = '#ffb8d2';
    for (const p of petals) {
      const x = ((p.x + t * p.sp * 0.5 + Math.sin(t + p.ph) * 0.04) % 1.1) * w;
      const y = ((p.y + t * p.sp) % 1.1) * h;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t + p.ph);
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.sz, p.sz * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  };
}

function renderCards() {
  const grid = document.getElementById('card-grid');
  const painters = [];

  SCENES.forEach((scene) => {
    const a = document.createElement('a');
    a.className = `scene-card${scene.featured ? ' featured' : ''}`;
    a.href = scene.route;
    a.dataset.category = scene.category;

    const preview = document.createElement('div');
    preview.className = 'card-preview';
    const canvas = document.createElement('canvas');
    preview.appendChild(canvas);

    const vignette = document.createElement('div');
    vignette.className = 'preview-vignette';
    preview.appendChild(vignette);

    if (scene.ribbon) {
      const ribbon = document.createElement('span');
      ribbon.className = `card-ribbon${scene.isGame ? ' game-ribbon' : ''}`;
      ribbon.textContent = scene.ribbon;
      preview.appendChild(ribbon);
    }

    const routeBadge = document.createElement('span');
    routeBadge.className = 'card-route';
    routeBadge.textContent = scene.route;
    preview.appendChild(routeBadge);

    const body = document.createElement('div');
    body.className = 'card-body';

    const head = document.createElement('div');
    head.className = 'card-head';
    const title = document.createElement('h2');
    title.className = 'card-title';
    title.textContent = scene.title;
    const enter = document.createElement('span');
    enter.className = 'card-enter';
    enter.textContent = '→';
    head.append(title, enter);

    const desc = document.createElement('p');
    desc.className = 'card-desc';
    desc.textContent = scene.desc;

    const tags = document.createElement('div');
    tags.className = 'card-tags';
    scene.tags.forEach((t) => {
      const span = document.createElement('span');
      span.className = 'card-tag';
      span.textContent = t;
      tags.appendChild(span);
    });

    body.append(head, desc, tags);
    a.append(preview, body);
    grid.appendChild(a);

    painters.push({ el: a, draw: createPreviewPainter(scene.id, canvas) });
  });

  const loop = (now) => {
    const t = now * 0.001;
    for (const p of painters) {
      if (p.el.style.display !== 'none') p.draw(t);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  // Filter chips
  document.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      const filter = chip.dataset.filter;
      painters.forEach((p) => {
        const match = filter === 'all' || p.el.dataset.category === filter;
        p.el.style.display = match ? '' : 'none';
      });
    });
  });
}

initBgStars();
renderCards();

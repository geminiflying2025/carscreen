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
      ribbon.className = 'card-ribbon';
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

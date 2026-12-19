import * as THREE from 'three';
import { initHud, createWebGLFallback, showToast } from '../shared/hud.js';
import { createAuroraAmbient } from '../shared/audio.js';

const THEMES = [
  {
    name: '冰岛翠绿',
    swatch: 'linear-gradient(135deg,#18e89e,#47a8ff)',
    c1: [0.08, 0.96, 0.62],
    c2: [0.16, 0.68, 1.0],
    c3: [0.58, 0.34, 0.96],
    skyTop: [0.008, 0.02, 0.055],
    skyHor: [0.028, 0.075, 0.14],
    quote: '追光而行',
    sub: 'ICELAND · 64.9°N',
  },
  {
    name: '极地紫魅',
    swatch: 'linear-gradient(135deg,#8b4dff,#ff66cc)',
    c1: [0.56, 0.34, 1.0],
    c2: [0.96, 0.38, 0.78],
    c3: [0.22, 0.85, 0.98],
    skyTop: [0.015, 0.01, 0.048],
    skyHor: [0.06, 0.032, 0.14],
    quote: '星穹幻梦',
    sub: 'TROMSØ · 69.6°N',
  },
  {
    name: '磁暴绯红',
    swatch: 'linear-gradient(135deg,#ff4466,#ffbb55)',
    c1: [1.0, 0.28, 0.44],
    c2: [0.98, 0.66, 0.28],
    c3: [0.46, 0.22, 0.86],
    skyTop: [0.022, 0.008, 0.03],
    skyHor: [0.09, 0.028, 0.065],
    quote: '极夜燃光',
    sub: 'LAPLAND · 67.8°N',
  },
  {
    name: '暖金极光',
    swatch: 'linear-gradient(135deg,#ffd066,#5ef2c2)',
    c1: [1.0, 0.82, 0.38],
    c2: [0.34, 0.92, 0.76],
    c3: [0.38, 0.56, 0.98],
    skyTop: [0.012, 0.018, 0.04],
    skyHor: [0.075, 0.065, 0.09],
    quote: '静候晨曦',
    sub: 'LOFOTEN · 68.2°N',
  },
];

const QUALITY_SCALE = { low: 0.65, medium: 1.0, high: 1.4 };

const VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uRes;
  uniform vec3 uC1;
  uniform vec3 uC2;
  uniform vec3 uC3;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHor;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  float mountainHeight(float x) {
    float m = 0.0;
    m += sin(x * 3.1 + 0.4) * 0.045;
    m += sin(x * 7.8 + 1.9) * 0.024;
    m += abs(sin(x * 15.2 + 0.7)) * 0.018;
    m += sin(x * 29.0) * 0.006;
    return 0.28 + max(0.0, m + 0.035);
  }

  vec3 renderSky(vec2 uv, float t) {
    vec3 col = mix(uSkyHor, uSkyTop, smoothstep(0.24, 0.96, uv.y));

    // Crisp twinkling starfield
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 sg = vec2(uv.x * aspect, uv.y) * 95.0;
    vec2 sid = floor(sg);
    vec2 sf = fract(sg) - 0.5;
    float r = hash(sid);
    if (r > 0.945 && uv.y > 0.30) {
      float d = length(sf);
      float twinkle = 0.55 + 0.45 * sin(t * (1.8 + r * 5.0) + r * 90.0);
      float star = smoothstep(0.16, 0.0, d) * twinkle * smoothstep(0.30, 0.52, uv.y);
      col += vec3(0.86, 0.93, 1.0) * star * (0.65 + (r - 0.945) * 18.0);
    }

    // Layered volumetric Aurora curtains
    vec3 aur = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float wave = fbm(vec2(uv.x * (2.2 + fi * 0.9) + t * (0.055 + fi * 0.018), t * 0.04 + fi * 4.1));
      float base = 0.42 + fi * 0.065 + (wave - 0.5) * 0.22;
      float band = uv.y - base;
      if (band > -0.04 && band < 0.48) {
        float verticalRay = fbm(vec2(uv.x * (16.0 + fi * 6.0) + sin(t * 0.14 + fi) * 0.8, uv.y * 1.4 - t * 0.08));
        float sharpEdge = smoothstep(-0.03, 0.035, band);
        float fadeTop = exp(-max(band, 0.0) * (5.2 - fi * 0.5));
        float intensity = sharpEdge * fadeTop * (0.35 + verticalRay * 1.35);
        float grad = clamp(band * 3.0, 0.0, 1.0);
        vec3 ribbonCol = mix(uC1, uC2, smoothstep(0.0, 0.55, grad));
        ribbonCol = mix(ribbonCol, uC3, smoothstep(0.45, 1.0, grad));
        aur += ribbonCol * intensity * (0.58 - fi * 0.12);
      }
    }
    col += aur;
    return col;
  }

  void main() {
    vec2 uv = vUv;
    float t = uTime;
    float horizon = 0.28;
    vec3 col;

    if (uv.y >= horizon) {
      col = renderSky(uv, t);
      float mh = mountainHeight(uv.x);
      if (uv.y < mh) {
        // Dark Nordic mountain silhouette with faint edge rim light
        float edge = smoothstep(mh - 0.008, mh, uv.y);
        col = mix(vec3(0.007, 0.013, 0.028), mix(uC1, uC2, 0.4) * 0.28, edge * 0.65);
      }
    } else {
      // Shimmering glacial lake reflection
      float depth = (horizon - uv.y) / horizon;
      float ripple = sin(uv.x * 48.0 + t * 1.6 + depth * 18.0) * 0.005 * depth;
      ripple += sin(uv.y * 92.0 - t * 2.1) * 0.0045;
      vec2 refUv = vec2(clamp(uv.x + ripple, 0.0, 1.0), horizon + (horizon - uv.y) * 1.35);
      col = renderSky(refUv, t) * (0.62 - depth * 0.28);
      // Soft moonlight/aurora horizontal glints
      float shimmer = pow(max(0.0, sin(uv.x * 110.0 + sin(uv.y * 80.0 - t * 1.9) * 3.0)), 6.0);
      col += mix(uC1, uC2, 0.5) * shimmer * 0.16 * (1.0 - depth * 0.6);
      col = mix(col, vec3(0.006, 0.012, 0.028), depth * 0.48);
    }

    // Gentle cinematic vignette
    float vig = smoothstep(1.15, 0.25, length((uv - 0.5) * vec2(1.25, 1.1)));
    col *= 0.8 + 0.2 * vig;

    gl_FragColor = vec4(col, 1.0);
  }
`;

function init() {
  const canvas = document.getElementById('scene-canvas');
  const snowCanvas = document.getElementById('snow-canvas');
  const sCtx = snowCanvas.getContext('2d');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch {
    createWebGLFallback(document.body);
    return;
  }

  let themeIdx = 0;
  let speed = 1.0;
  let snowOn = true;
  let qualityKey = 'medium';
  const audio = createAuroraAmbient();

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uC1: { value: new THREE.Vector3(...THEMES[0].c1) },
    uC2: { value: new THREE.Vector3(...THEMES[0].c2) },
    uC3: { value: new THREE.Vector3(...THEMES[0].c3) },
    uSkyTop: { value: new THREE.Vector3(...THEMES[0].skyTop) },
    uSkyHor: { value: new THREE.Vector3(...THEMES[0].skyHor) },
  };
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms })
  );
  scene.add(quad);

  // Foreground snow particles
  let flakes = [];
  function resetSnow() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    flakes = Array.from({ length: 110 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.9 + Math.random() * 2.2,
      vy: 16 + Math.random() * 34,
      vx: -8 + Math.random() * 16,
      ph: Math.random() * 6.28,
      a: 0.25 + Math.random() * 0.55,
    }));
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const scale = QUALITY_SCALE[qualityKey] || 1;
    const dpr = Math.min((window.devicePixelRatio || 1) * scale, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    uniforms.uRes.value.set(w * dpr, h * dpr);

    const sdpr = Math.min(window.devicePixelRatio || 1, 2);
    snowCanvas.width = w * sdpr;
    snowCanvas.height = h * sdpr;
    sCtx.setTransform(sdpr, 0, 0, sdpr, 0, 0);
    resetSnow();
  }
  resize();
  window.addEventListener('resize', resize);

  // UI
  const quoteEl = document.getElementById('aurora-quote');
  const swatchWrap = document.getElementById('theme-swatches');
  THEMES.forEach((th, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `hud-swatch${idx === 0 ? ' active' : ''}`;
    b.title = th.name;
    b.style.background = th.swatch;
    b.addEventListener('click', () => {
      themeIdx = idx;
      swatchWrap.querySelectorAll('.hud-swatch').forEach((s, i) => s.classList.toggle('active', i === idx));
      quoteEl.querySelector('h1').textContent = th.quote;
      quoteEl.querySelector('p').textContent = th.sub;
      showToast(`氛围：${th.name}`, 1600);
    });
    swatchWrap.appendChild(b);
  });

  const btnSnow = document.getElementById('btn-snow');
  btnSnow.addEventListener('click', () => {
    snowOn = !snowOn;
    btnSnow.classList.toggle('active', snowOn);
  });

  const btnSpeed = document.getElementById('btn-speed');
  btnSpeed.addEventListener('click', () => {
    speed = speed < 1.5 ? 2.1 : 1.0;
    btnSpeed.textContent = speed > 1.5 ? '流速: 灵动' : '流速: 舒缓';
    btnSpeed.classList.toggle('active', speed > 1.5);
  });

  const btnQuote = document.getElementById('btn-quote');
  btnQuote.addEventListener('click', () => {
    const hide = quoteEl.classList.toggle('hidden');
    btnQuote.classList.toggle('active', !hide);
  });

  document.getElementById('sel-quality').addEventListener('change', (e) => {
    qualityKey = e.target.value;
    resize();
  });

  const btnAudio = document.getElementById('btn-audio');
  btnAudio.addEventListener('click', async () => {
    const on = await audio.toggle();
    btnAudio.classList.toggle('active', on);
    btnAudio.textContent = on ? '♪ 播放中' : '♪ 白噪音';
  });

  initHud({
    toolbarEl: document.getElementById('hud-toolbar'),
    restoreEl: document.getElementById('hud-restore'),
    fullscreenBtn: document.getElementById('btn-full'),
    hideBtn: document.getElementById('btn-hide'),
    backLinkEl: document.getElementById('back-link'),
  });

  const targetC1 = new THREE.Vector3();
  const targetC2 = new THREE.Vector3();
  const targetC3 = new THREE.Vector3();
  const targetTop = new THREE.Vector3();
  const targetHor = new THREE.Vector3();
  let last = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - last) * 0.001, 0.05);
    last = now;
    uniforms.uTime.value += dt * speed;

    const th = THEMES[themeIdx];
    const k = Math.min(1, dt * 3.0);
    uniforms.uC1.value.lerp(targetC1.set(...th.c1), k);
    uniforms.uC2.value.lerp(targetC2.set(...th.c2), k);
    uniforms.uC3.value.lerp(targetC3.set(...th.c3), k);
    uniforms.uSkyTop.value.lerp(targetTop.set(...th.skyTop), k);
    uniforms.uSkyHor.value.lerp(targetHor.set(...th.skyHor), k);

    renderer.render(scene, camera);

    const w = window.innerWidth;
    const h = window.innerHeight;
    sCtx.clearRect(0, 0, w, h);
    if (snowOn) {
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(uniforms.uTime.value * 0.9 + f.ph) * 14) * dt;
        if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w; }
        if (f.x < -6) f.x = w + 6;
        if (f.x > w + 6) f.x = -6;
        sCtx.fillStyle = `rgba(235, 246, 255, ${f.a})`;
        sCtx.beginPath();
        sCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        sCtx.fill();
      }
    }
  }
  requestAnimationFrame(animate);
}

init();

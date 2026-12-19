import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { initHud, createWebGLFallback, createModal, loadState, saveState, showToast } from '../shared/hud.js';
import { createSakuraAmbient } from '../shared/audio.js';

const MOODS = [
  {
    name: '月夜落樱',
    swatch: 'linear-gradient(135deg,#ff9bc2,#ffd6e8)',
    bgTop: '#0d0920',
    bgBot: '#291532',
    moon: '#fff4e4',
    moonHalo: '#ff9ec2',
    petals: ['#ffbfd6', '#ff8fb8', '#ffe4ef', '#ffadd0'],
    firefly: '#ffe08a',
  },
  {
    name: '夏夜流萤',
    swatch: 'linear-gradient(135deg,#2dd4a8,#ffe066)',
    bgTop: '#041218',
    bgBot: '#0b2c2a',
    moon: '#e8fff6',
    moonHalo: '#48e8be',
    petals: ['#8ef2d4', '#4cd6b0', '#c8ffea', '#56b8a0'],
    firefly: '#ffee66',
  },
  {
    name: '金秋银杏',
    swatch: 'linear-gradient(135deg,#ffb84d,#ffe08a)',
    bgTop: '#120b09',
    bgBot: '#2d1c12',
    moon: '#fff5d8',
    moonHalo: '#ffb85c',
    petals: ['#ffd266', '#ffaa38', '#ffe49e', '#ff8e30'],
    firefly: '#ffd878',
  },
];

const QUALITY = {
  low: { petals: 140, fireflies: 45 },
  medium: { petals: 260, fireflies: 80 },
  high: { petals: 400, fireflies: 120 },
};

const STORE_KEY = 'carscreen_sakura';
const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

function init() {
  const canvas = document.getElementById('scene-canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    createWebGLFallback(document.body);
    return;
  }

  const saved = loadState(STORE_KEY, {
    welcome: 'smart 专属座舱 · 晚安，旅途愉快',
    startDate: '',
  });
  let welcomeText = saved.welcome;
  let startDate = saved.startDate;
  let moodIdx = 0;
  let qualityKey = 'medium';
  let use24h = true;
  const audio = createSakuraAmbient();

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 140);
  camera.position.set(0, 0, 24);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.58, 0.5, 0.25));

  // Gradient night sky backdrop
  const bgGeo = new THREE.PlaneGeometry(140, 80);
  const bgMat = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(MOODS[0].bgTop) },
      uBot: { value: new THREE.Color(MOODS[0].bgBot) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uBot;
      varying vec2 vUv;
      void main(){
        gl_FragColor = vec4(mix(uBot, uTop, smoothstep(0.0, 0.9, vUv.y)), 1.0);
      }
    `,
  });
  const bgMesh = new THREE.Mesh(bgGeo, bgMat);
  bgMesh.position.z = -38;
  scene.add(bgMesh);

  // Glowing Moon & Halo (tucked cleanly upper-right away from clock digits)
  const moonMesh = new THREE.Mesh(
    new THREE.CircleGeometry(3.0, 48),
    new THREE.MeshBasicMaterial({ color: MOODS[0].moon })
  );
  moonMesh.position.set(24.5, 14.5, -28);
  scene.add(moonMesh);

  const haloGeo = new THREE.CircleGeometry(10.0, 48);
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(MOODS[0].moonHalo) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform vec3 uColor;
      void main(){
        float d = length(vUv - 0.5) * 2.0;
        float glow = exp(-d * d * 4.5) * 0.42;
        gl_FragColor = vec4(uColor, glow);
      }
    `,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.set(24.5, 14.5, -27.5);
  scene.add(haloMesh);

  function makeSoftSprite() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.32, 'rgba(255,255,255,0.48)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const softSprite = makeSoftSprite();

  // Curved sakura petal geometry
  function makePetalGeometry() {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.22);
    shape.bezierCurveTo(0.24, -0.05, 0.22, 0.26, 0, 0.22);
    shape.bezierCurveTo(-0.22, 0.26, -0.24, -0.05, 0, -0.22);
    return new THREE.ShapeGeometry(shape, 6);
  }

  let petalGroup = new THREE.Group();
  let petalItems = [];
  let fireflies = null;
  let fireflyVels = [];

  function buildParticles() {
    scene.remove(petalGroup);
    petalGroup = new THREE.Group();
    petalItems = [];
    if (fireflies) {
      scene.remove(fireflies);
      fireflies.geometry.dispose();
      fireflies.material.dispose();
    }

    const mood = MOODS[moodIdx];
    const cfg = QUALITY[qualityKey];
    bgMat.uniforms.uTop.value.set(mood.bgTop);
    bgMat.uniforms.uBot.value.set(mood.bgBot);
    moonMesh.material.color.set(mood.moon);
    haloMat.uniforms.uColor.value.set(mood.moonHalo);

    const pGeo = makePetalGeometry();
    const pMats = mood.petals.map((c) => new THREE.MeshBasicMaterial({
      color: c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.86,
    }));

    for (let i = 0; i < cfg.petals; i++) {
      const m = new THREE.Mesh(pGeo, pMats[i % pMats.length]);
      const sc = 0.6 + Math.random() * 0.9;
      m.scale.setScalar(sc);
      m.position.set(
        (Math.random() - 0.5) * 44,
        (Math.random() - 0.5) * 28,
        -16 + Math.random() * 28
      );
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      petalGroup.add(m);
      petalItems.push({
        mesh: m,
        vx: 0.8 + Math.random() * 1.4,
        vy: -0.9 - Math.random() * 1.1,
        rx: (Math.random() - 0.5) * 2.2,
        ry: (Math.random() - 0.5) * 2.2,
        rz: (Math.random() - 0.5) * 1.6,
        ph: Math.random() * 6.28,
      });
    }
    scene.add(petalGroup);

    // Rising golden fireflies
    const fc = cfg.fireflies;
    const fPos = new Float32Array(fc * 3);
    fireflyVels = [];
    for (let i = 0; i < fc; i++) {
      fPos[i * 3] = (Math.random() - 0.5) * 38;
      fPos[i * 3 + 1] = (Math.random() - 0.5) * 22;
      fPos[i * 3 + 2] = -12 + Math.random() * 22;
      fireflyVels.push({ ph: Math.random() * 6.28, sp: 0.4 + Math.random() * 0.7 });
    }
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    fireflies = new THREE.Points(
      fGeo,
      new THREE.PointsMaterial({
        size: 0.62,
        map: softSprite,
        color: new THREE.Color(mood.firefly),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(fireflies);
  }

  buildParticles();

  // Clock updater
  const timeEl = document.getElementById('clock-time');
  const dateEl = document.getElementById('clock-date');
  const welcomeEl = document.getElementById('clock-welcome');
  const daysEl = document.getElementById('clock-days');

  function updateClock() {
    const now = new Date();
    let h = now.getHours();
    let suffix = '';
    if (!use24h) {
      suffix = h >= 12 ? ' PM' : ' AM';
      h = h % 12 || 12;
    }
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    timeEl.textContent = `${String(h).padStart(2, '0')}:${m}:${s}${suffix}`;
    dateEl.textContent = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 · ${WEEKDAYS[now.getDay()]}`;
    welcomeEl.textContent = welcomeText;

    if (startDate) {
      const start = new Date(`${startDate}T00:00:00`).getTime();
      if (!Number.isNaN(start)) {
        const diff = Math.floor((Date.now() - start) / 86400000);
        daysEl.textContent = diff >= 0 ? `已相伴第 ${diff} 天` : `距纪念日还有 ${-diff} 天`;
      } else {
        daysEl.textContent = '';
      }
    } else {
      daysEl.textContent = '';
    }
  }
  updateClock();
  setInterval(updateClock, 500);

  // UI
  const swatchWrap = document.getElementById('theme-swatches');
  MOODS.forEach((m, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `hud-swatch${idx === 0 ? ' active' : ''}`;
    b.title = m.name;
    b.style.background = m.swatch;
    b.addEventListener('click', () => {
      moodIdx = idx;
      swatchWrap.querySelectorAll('.hud-swatch').forEach((s, i) => s.classList.toggle('active', i === idx));
      buildParticles();
      showToast(`氛围：${m.name}`, 1600);
    });
    swatchWrap.appendChild(b);
  });

  const clockWrap = document.getElementById('clock-wrap');
  const btnClock = document.getElementById('btn-clock');
  btnClock.addEventListener('click', () => {
    const hide = clockWrap.classList.toggle('hidden');
    btnClock.classList.toggle('active', !hide);
    btnClock.textContent = hide ? '纯净赏景' : '显示时钟';
  });

  const btn24h = document.getElementById('btn-24h');
  btn24h.addEventListener('click', () => {
    use24h = !use24h;
    btn24h.textContent = use24h ? '24h' : '12h';
    updateClock();
  });

  const modal = createModal({
    title: '车主迎宾与纪念日',
    fields: [
      { name: 'welcome', label: '迎宾标语', value: welcomeText, maxLength: 36 },
      { name: 'startDate', label: '提车/纪念日期（可选）', type: 'date', value: startDate },
    ],
    onSave: ({ welcome, startDate: sd }) => {
      welcomeText = welcome || 'smart 专属座舱 · 晚安，旅途愉快';
      startDate = sd || '';
      saveState(STORE_KEY, { welcome: welcomeText, startDate });
      updateClock();
      showToast('迎宾信息已保存', 1600);
    },
  });
  document.getElementById('btn-edit').addEventListener('click', () => modal.open({ welcome: welcomeText, startDate }));

  document.getElementById('sel-quality').addEventListener('change', (e) => {
    qualityKey = e.target.value;
    buildParticles();
  });

  const btnAudio = document.getElementById('btn-audio');
  btnAudio.addEventListener('click', async () => {
    const on = await audio.toggle();
    btnAudio.classList.toggle('active', on);
    btnAudio.textContent = on ? '♪ 播放中' : '♪ 轻音';
  });

  initHud({
    toolbarEl: document.getElementById('hud-toolbar'),
    restoreEl: document.getElementById('hud-restore'),
    fullscreenBtn: document.getElementById('btn-full'),
    hideBtn: document.getElementById('btn-hide'),
    backLinkEl: document.getElementById('back-link'),
  });

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    composer.setSize(w, h);
  }
  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    for (const p of petalItems) {
      p.mesh.position.x += (p.vx + Math.sin(t * 0.9 + p.ph) * 0.85) * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      p.mesh.rotation.z += p.rz * dt;
      if (p.mesh.position.y < -15) {
        p.mesh.position.y = 15;
        p.mesh.position.x = (Math.random() - 0.5) * 44;
      }
      if (p.mesh.position.x > 24) p.mesh.position.x = -24;
    }

    if (fireflies) {
      const attr = fireflies.geometry.attributes.position;
      for (let i = 0; i < fireflyVels.length; i++) {
        const fv = fireflyVels[i];
        let y = attr.getY(i) + dt * fv.sp * 0.6;
        let x = attr.getX(i) + Math.sin(t * fv.sp + fv.ph) * dt * 0.55;
        if (y > 12) y = -12;
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    }

    composer.render();
  }
  animate();
}

init();

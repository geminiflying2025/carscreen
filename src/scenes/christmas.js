import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { initHud, createWebGLFallback, createModal, getParam, loadState, saveState, showToast } from '../shared/hud.js';
import { createChristmasPlayer } from '../shared/audio.js';

const PALETTES = [
  {
    name: '经典绿金',
    swatch: 'linear-gradient(135deg,#1fd97e,#ffd966)',
    leaves: ['#0e8a4a', '#1fd97e', '#48f2a2', '#19a868'],
    ornaments: ['#ffd866', '#ff5e5e', '#fff0bf', '#ff9d42'],
    ribbon: '#ffe285',
    star: '#fff1b8',
    halo: '#ffd166',
  },
  {
    name: '冰雪极光',
    swatch: 'linear-gradient(135deg,#52d1ff,#d6f4ff)',
    leaves: ['#1d78c8', '#42c4ff', '#9be7ff', '#318ce7'],
    ornaments: ['#ffffff', '#a29bff', '#66ffe0', '#d0f2ff'],
    ribbon: '#e0f8ff',
    star: '#ffffff',
    halo: '#66d6ff',
  },
  {
    name: '玫瑰香槟',
    swatch: 'linear-gradient(135deg,#ff80b5,#ffd8b8)',
    leaves: ['#a63a68', '#ff6fa5', '#ffb0cf', '#d6568b'],
    ornaments: ['#ffe2b8', '#ffffff', '#ff9966', '#ffc2dd'],
    ribbon: '#ffdfbe',
    star: '#fff2e0',
    halo: '#ff9ec2',
  },
  {
    name: '午夜紫金',
    swatch: 'linear-gradient(135deg,#8a4dff,#ffd466)',
    leaves: ['#4a22a8', '#8352ff', '#be8cff', '#6638d8'],
    ornaments: ['#ffd466', '#ff70c8', '#78e8ff', '#fff0cc'],
    ribbon: '#ffd875',
    star: '#fff0be',
    halo: '#a272ff',
  },
];

const QUALITY = {
  low: 16000,
  medium: 32000,
  high: 52000,
};

const STORE_KEY = 'carscreen_christmas';

function init() {
  const canvas = document.getElementById('scene-canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    createWebGLFallback(document.body);
    return;
  }

  const saved = loadState(STORE_KEY, { title: 'Merry Christmas' });
  const initialTitle = getParam('title', saved.title || 'Merry Christmas');
  const titleEl = document.getElementById('xmas-title');
  titleEl.textContent = initialTitle;

  let paletteIdx = 0;
  let qualityKey = 'medium';
  let autoRotate = true;
  let morphTarget = 0; // 0 = tree, 1 = nebula
  let morphValue = 0;
  const audio = createChristmasPlayer();

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#04050c');
  scene.fog = new THREE.FogExp2('#04050c', 0.012);

  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0, 6, 35);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.36, 0.42, 0.36));

  function makeSoftSprite() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.3, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const softSprite = makeSoftSprite();

  const treeGroup = new THREE.Group();
  treeGroup.position.y = -3.4;
  scene.add(treeGroup);

  const uniforms = {
    uTime: { value: 0 },
    uMorph: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };

  let treePoints = null;
  let haloPoints = null;
  let starGroup = null;
  let snowPoints = null;

  function buildTree() {
    if (treePoints) {
      treeGroup.remove(treePoints);
      treePoints.geometry.dispose();
      treePoints.material.dispose();
    }
    if (haloPoints) {
      treeGroup.remove(haloPoints);
      haloPoints.geometry.dispose();
      haloPoints.material.dispose();
    }
    if (starGroup) {
      treeGroup.remove(starGroup);
    }

    const pal = PALETTES[paletteIdx];
    const count = QUALITY[qualityKey];
    const treePos = new Float32Array(count * 3);
    const nebPos = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    const leafCols = pal.leaves.map((c) => new THREE.Color(c));
    const ornCols = pal.ornaments.map((c) => new THREE.Color(c));
    const ribCol = new THREE.Color(pal.ribbon);

    const height = 18.5;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      let tx, ty, tz, c, sz;
      const rRoll = Math.random();
      if (rRoll < 0.14) {
        // Spiraling golden garland ribbon
        const t = i / count;
        const angle = t * Math.PI * 16 + (Math.random() - 0.5) * 0.2;
        const radius = (1 - t) * 7.6 + 0.35 + (Math.random() - 0.5) * 0.28;
        tx = Math.cos(angle) * radius;
        ty = t * height - 7.5;
        tz = Math.sin(angle) * radius;
        c = ribCol;
        sz = 2.6 + Math.random() * 2.2;
      } else if (rRoll < 0.21) {
        // Glowing ornaments
        const t = Math.pow(Math.random(), 0.9);
        const angle = Math.random() * Math.PI * 2;
        const radius = (1 - t) * 7.5 + 0.25;
        tx = Math.cos(angle) * radius;
        ty = t * height - 7.5;
        tz = Math.sin(angle) * radius;
        c = ornCols[i % ornCols.length];
        sz = 4.0 + Math.random() * 2.8;
      } else {
        // Conical layered pine needles
        const t = Math.pow(Math.random(), 1.25);
        const tierWave = 1 + Math.sin(t * Math.PI * 11) * 0.16;
        const maxR = (1 - t) * 7.4 * tierWave;
        const rad = maxR * Math.pow(Math.random(), 0.42);
        const angle = Math.random() * Math.PI * 2;
        tx = Math.cos(angle) * rad;
        ty = t * height - 7.5;
        tz = Math.sin(angle) * rad;
        c = leafCols[Math.floor(Math.random() * leafCols.length)];
        sz = 1.4 + Math.random() * 1.9;
      }
      treePos[i3] = tx;
      treePos[i3 + 1] = ty;
      treePos[i3 + 2] = tz;

      // Galaxy nebula target positions
      const nr = 5 + Math.pow(Math.random(), 0.72) * 28;
      const na = Math.random() * Math.PI * 2;
      const np = Math.acos(2 * Math.random() - 1);
      nebPos[i3] = Math.sin(np) * Math.cos(na) * nr;
      nebPos[i3 + 1] = Math.cos(np) * nr * 0.55;
      nebPos[i3 + 2] = Math.sin(np) * Math.sin(na) * nr;

      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
      sizes[i] = sz;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(treePos, 3));
    geo.setAttribute('aNebula', new THREE.BufferAttribute(nebPos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aNebula;
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vTwinkle;
        uniform float uTime;
        uniform float uMorph;
        uniform float uPixelRatio;
        void main() {
          vec3 p = mix(position, aNebula, uMorph);
          // Subtle swirl while morphing
          float swirl = sin(uMorph * 3.14159) * 1.4;
          float s = sin(swirl + aPhase * 0.5);
          float c = cos(swirl + aPhase * 0.5);
          p.xz = mat2(c, -s, s, c) * p.xz;
          vColor = aColor;
          vTwinkle = 0.65 + 0.35 * sin(uTime * 2.4 + aPhase * 5.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * uPixelRatio * (52.0 / max(-mv.z, 8.0)), 1.5, 22.0);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float glow = exp(-d * d * 18.0);
          gl_FragColor = vec4(vColor * (0.72 + glow * 0.42), glow * vTwinkle * 0.62);
        }
      `,
    });
    treePoints = new THREE.Points(geo, mat);
    treeGroup.add(treePoints);

    // Radiant floor halo rings
    const hCount = 2600;
    const hPos = new Float32Array(hCount * 3);
    for (let i = 0; i < hCount; i++) {
      const ring = 4.2 + (i % 4) * 2.4 + (Math.random() - 0.5) * 0.8;
      const ang = Math.random() * Math.PI * 2;
      hPos[i * 3] = Math.cos(ang) * ring;
      hPos[i * 3 + 1] = -7.8 + (Math.random() - 0.5) * 0.2;
      hPos[i * 3 + 2] = Math.sin(ang) * ring;
    }
    const hGeo = new THREE.BufferGeometry();
    hGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
    const hMat = new THREE.PointsMaterial({
      size: 0.36,
      map: softSprite,
      color: new THREE.Color(pal.halo),
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    haloPoints = new THREE.Points(hGeo, hMat);
    treeGroup.add(haloPoints);

    // Radiant top star
    starGroup = new THREE.Group();
    starGroup.position.set(0, height - 7.1, 0);
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.9, 1),
      new THREE.MeshBasicMaterial({ color: pal.star })
    );
    starGroup.add(core);
    for (let i = 0; i < 3; i++) {
      const ray = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 3.6, 6),
        new THREE.MeshBasicMaterial({ color: pal.star, transparent: true, opacity: 0.65 })
      );
      ray.rotation.z = (i * Math.PI) / 3;
      starGroup.add(ray);
      const ray2 = ray.clone();
      ray2.rotation.z = -(i * Math.PI) / 3 + Math.PI;
      starGroup.add(ray2);
    }
    treeGroup.add(starGroup);
  }

  // Drifting snow
  const sCount = 900;
  const sPos = new Float32Array(sCount * 3);
  for (let i = 0; i < sCount; i++) {
    sPos[i * 3] = (Math.random() - 0.5) * 60;
    sPos[i * 3 + 1] = (Math.random() - 0.5) * 40;
    sPos[i * 3 + 2] = (Math.random() - 0.5) * 50;
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  snowPoints = new THREE.Points(
    sGeo,
    new THREE.PointsMaterial({
      size: 0.46,
      map: softSprite,
      color: 0xeaf4ff,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  scene.add(snowPoints);

  // 3D Firework Bursts around the tree
  const fireworks = [];
  function spawnFirework() {
    const pal = PALETTES[paletteIdx];
    const center = new THREE.Vector3(
      (Math.random() - 0.5) * 26,
      5 + Math.random() * 11,
      -4 + (Math.random() - 0.5) * 18
    );
    const n = 200;
    const pos = new Float32Array(n * 3);
    const vels = [];
    const colHex = pal.ornaments[Math.floor(Math.random() * pal.ornaments.length)];
    for (let i = 0; i < n; i++) {
      pos[i * 3] = center.x;
      pos[i * 3 + 1] = center.y;
      pos[i * 3 + 2] = center.z;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 5 + Math.random() * 8;
      vels.push(new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed,
        Math.sin(phi) * Math.sin(theta) * speed
      ));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.68,
      map: softSprite,
      color: new THREE.Color(colHex),
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    fireworks.push({ pts, vels, age: 0, maxAge: 1.8 });
  }

  buildTree();

  // Orbit drag & zoom
  let dragging = false, lx = 0, ly = 0;
  let yaw = 0, pitch = 0.14, dist = 35;
  let targetYaw = 0, targetPitch = 0.14, targetDist = 35;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    targetYaw -= (e.clientX - lx) * 0.006;
    targetPitch = Math.max(-0.2, Math.min(0.9, targetPitch + (e.clientY - ly) * 0.005));
    lx = e.clientX; ly = e.clientY;
  });
  window.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('wheel', (e) => {
    targetDist = Math.max(14, Math.min(54, targetDist + e.deltaY * 0.03));
  }, { passive: true });

  // UI Wiring
  const btnRotate = document.getElementById('btn-rotate');
  const btnMorph = document.getElementById('btn-morph');
  const btnFw = document.getElementById('btn-fw');
  const btnEdit = document.getElementById('btn-edit');
  const btnAudio = document.getElementById('btn-audio');
  const btnNext = document.getElementById('btn-next');
  const selQuality = document.getElementById('sel-quality');
  const swatchWrap = document.getElementById('theme-swatches');

  PALETTES.forEach((p, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `hud-swatch${idx === 0 ? ' active' : ''}`;
    b.title = p.name;
    b.style.background = p.swatch;
    b.addEventListener('click', () => {
      paletteIdx = idx;
      swatchWrap.querySelectorAll('.hud-swatch').forEach((s, i) => s.classList.toggle('active', i === idx));
      buildTree();
      showToast(`配色：${p.name}`, 1500);
    });
    swatchWrap.appendChild(b);
  });

  btnRotate.addEventListener('click', () => {
    autoRotate = !autoRotate;
    btnRotate.classList.toggle('active', autoRotate);
    btnRotate.textContent = autoRotate ? '❚❚ 旋转' : '▶ 旋转';
  });

  btnMorph.addEventListener('click', () => {
    morphTarget = morphTarget === 0 ? 1 : 0;
    btnMorph.classList.toggle('active', morphTarget === 1);
    btnMorph.textContent = morphTarget === 1 ? '凝聚树形' : '星云散开';
  });

  btnFw.addEventListener('click', () => {
    for (let i = 0; i < 4; i++) setTimeout(spawnFirework, i * 280);
    showToast('烟花秀绽放中 ✨', 1800);
  });

  const modal = createModal({
    title: '编辑祝福语',
    fields: [{ name: 'title', label: '顶部祝福文字', value: initialTitle, maxLength: 32 }],
    onSave: ({ title }) => {
      const next = title || 'Merry Christmas';
      titleEl.textContent = next;
      saveState(STORE_KEY, { title: next });
      showToast('祝福语已更新', 1600);
    },
  });
  btnEdit.addEventListener('click', () => modal.open({ title: titleEl.textContent }));

  btnAudio.addEventListener('click', async () => {
    const on = await audio.toggle();
    btnAudio.classList.toggle('active', on);
    btnAudio.textContent = on ? '♪ 播放中' : '♪ 音乐';
    if (on) showToast(`正在播放：${audio.getTrackName()}`, 2200);
  });

  btnNext.addEventListener('click', async () => {
    const name = await audio.nextTrack();
    showToast(`切歌：${name}`, 2000);
  });

  selQuality.addEventListener('change', (e) => {
    qualityKey = e.target.value;
    buildTree();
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
    uniforms.uPixelRatio.value = dpr;
  }
  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    uniforms.uTime.value = elapsed;
    morphValue += (morphTarget - morphValue) * Math.min(1, dt * 2.4);
    uniforms.uMorph.value = morphValue;

    if (autoRotate && !dragging) targetYaw += dt * 0.24;
    yaw += (targetYaw - yaw) * Math.min(1, dt * 5);
    pitch += (targetPitch - pitch) * Math.min(1, dt * 5);
    dist += (targetDist - dist) * Math.min(1, dt * 5);

    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * dist,
      Math.sin(pitch) * dist + 2.5,
      Math.cos(yaw) * Math.cos(pitch) * dist
    );
    camera.lookAt(0, 1.2, 0);

    if (starGroup) {
      starGroup.rotation.y += dt * 0.85;
      const sc = 1 - morphValue * 0.7 + Math.sin(elapsed * 3) * 0.08;
      starGroup.scale.setScalar(Math.max(0.05, sc));
    }

    // Drift snow
    const sp = snowPoints.geometry.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      let y = sp.getY(i) - dt * 1.4;
      let x = sp.getX(i) + Math.sin(elapsed + i * 0.3) * dt * 0.4;
      if (y < -20) { y = 20; x = (Math.random() - 0.5) * 60; }
      sp.setY(i, y);
      sp.setX(i, x);
    }
    sp.needsUpdate = true;

    // Update 3D fireworks
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const f = fireworks[i];
      f.age += dt;
      const attr = f.pts.geometry.attributes.position;
      for (let j = 0; j < f.vels.length; j++) {
        const v = f.vels[j];
        v.y -= 4.6 * dt;
        v.multiplyScalar(0.985);
        attr.setXYZ(j, attr.getX(j) + v.x * dt, attr.getY(j) + v.y * dt, attr.getZ(j) + v.z * dt);
      }
      attr.needsUpdate = true;
      f.pts.material.opacity = Math.max(0, 1 - f.age / f.maxAge);
      if (f.age >= f.maxAge) {
        scene.remove(f.pts);
        f.pts.geometry.dispose();
        f.pts.material.dispose();
        fireworks.splice(i, 1);
      }
    }

    composer.render();
  }
  animate();
}

init();

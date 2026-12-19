import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { initHud, createWebGLFallback, showToast } from '../shared/hud.js';
import { createOceanAmbient } from '../shared/audio.js';

const PALETTES = [
  {
    name: '深海电光蓝',
    swatch: 'linear-gradient(135deg,#00d4ff,#6e5cff)',
    rim: ['#28e2ff', '#5c9eff', '#9c6eff'],
    core: '#c8f8ff',
    bg: '#02091c',
    fog: '#03122c',
  },
  {
    name: '珊瑚荧光粉',
    swatch: 'linear-gradient(135deg,#ff55aa,#ffb07c)',
    rim: ['#ff5ca8', '#ff82c4', '#ffb88c'],
    core: '#ffe0f2',
    bg: '#140414',
    fog: '#210722',
  },
  {
    name: '极光翡翠绿',
    swatch: 'linear-gradient(135deg,#24ffbe,#3cb8ff)',
    rim: ['#22ffb8', '#34d8ff', '#80ffa0'],
    core: '#dbfff2',
    bg: '#021210',
    fog: '#041f1b',
  },
  {
    name: '幻彩水母群',
    swatch: 'linear-gradient(135deg,#38e8ff,#ff6cc4,#ffd266)',
    rim: ['#28e2ff', '#ff64c4', '#6effbc', '#b67cff'],
    core: '#ffffff',
    bg: '#040819',
    fog: '#08102a',
  },
];

const QUALITY = {
  low: { count: 5, plankton: 1000 },
  medium: { count: 7, plankton: 1800 },
  high: { count: 9, plankton: 2800 },
};

function init() {
  const canvas = document.getElementById('scene-canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    createWebGLFallback(document.body);
    return;
  }

  let palIdx = 0;
  let qualityKey = 'medium';
  let rhythm = 1.0;
  const audio = createOceanAmbient();

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTES[0].bg);
  scene.fog = new THREE.FogExp2(PALETTES[0].fog, 0.022);

  const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 0, 26);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.56, 0.46, 0.30));

  function makeSoftSprite() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.32, 'rgba(255,255,255,0.4)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const softSprite = makeSoftSprite();

  // Soft volumetric abyss light shafts
  const shafts = [];
  for (let i = 0; i < 4; i++) {
    const geo = new THREE.PlaneGeometry(8 + i * 2, 42);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(PALETTES[0].rim[0]) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform vec3 uColor;
        void main() {
          float horiz = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
          float vert = smoothstep(0.0, 0.85, vUv.y);
          gl_FragColor = vec4(uColor, horiz * vert * 0.065);
        }
      `,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(-14 + i * 9.5, 6, -12 - (i % 2) * 5);
    m.rotation.z = -0.18 + i * 0.07;
    scene.add(m);
    shafts.push(m);
  }

  let jellies = [];
  let plankton = null;
  const ripples = [];

  function createJellyfish(colorHex, coreHex, scale, phase) {
    const group = new THREE.Group();
    const uTime = { value: 0 };

    // Bell dome with sinusoidal swimming pulse + Fresnel bioluminescent rim
    const bellGeo = new THREE.SphereGeometry(2.1, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const bellMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime,
        uPhase: { value: phase },
        uColor: { value: new THREE.Color(colorHex) },
        uCore: { value: new THREE.Color(coreHex) },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uPhase;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying float vH;
        void main() {
          float pulse = sin(uTime * 1.9 + uPhase);
          vec3 p = position;
          float skirt = smoothstep(0.9, -0.5, p.y);
          p.xz *= 1.0 + pulse * 0.16 * skirt;
          p.y *= 1.0 - pulse * 0.09;
          p.y += sin(atan(p.z, p.x) * 8.0 + uTime * 2.0) * 0.04 * skirt;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vViewPos = -mv.xyz;
          vNormal = normalize(normalMatrix * normal);
          vH = clamp((p.y + 0.8) / 2.9, 0.0, 1.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uCore;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying float vH;
        void main() {
          vec3 n = normalize(vNormal);
          vec3 v = normalize(vViewPos);
          float fresnel = pow(1.0 - abs(dot(n, v)), 2.2);
          float rimBand = smoothstep(0.28, 0.0, vH) * 0.75;
          vec3 col = mix(uColor, uCore, fresnel * 0.65 + smoothstep(0.65, 1.0, vH) * 0.4);
          float alpha = fresnel * 0.88 + rimBand * 0.55 + 0.12;
          gl_FragColor = vec4(col * (0.95 + fresnel * 0.7), alpha);
        }
      `,
    });
    const bell = new THREE.Mesh(bellGeo, bellMat);
    group.add(bell);

    // Glowing inner core
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 16, 12),
      new THREE.MeshBasicMaterial({ color: coreHex, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    core.position.y = 0.65;
    group.add(core);

    // Flowing curved tentacles
    const tentacleLines = [];
    const tCount = 12;
    for (let i = 0; i < tCount; i++) {
      const ang = (i / tCount) * Math.PI * 2;
      const rad = i < 4 ? 0.35 : 1.48;
      const segs = 16;
      const pts = [];
      for (let s = 0; s <= segs; s++) {
        pts.push(new THREE.Vector3(Math.cos(ang) * rad, -s * 0.38, Math.sin(ang) * rad));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: i < 4 ? 0.65 : 0.44,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      group.add(line);
      tentacleLines.push({ line, ang, rad, segs, offset: Math.random() * Math.PI * 2, len: i < 4 ? 0.46 : 0.36 + (i % 3) * 0.08 });
    }

    group.scale.setScalar(scale);
    return {
      group,
      uTime,
      tentacleLines,
      phase,
      baseX: (Math.random() - 0.5) * 24,
      baseY: (Math.random() - 0.5) * 12,
      baseZ: -10 + Math.random() * 14,
      nudge: new THREE.Vector3(),
      driftSp: 0.35 + Math.random() * 0.3,
    };
  }

  function buildScene() {
    jellies.forEach((j) => scene.remove(j.group));
    jellies = [];
    if (plankton) {
      scene.remove(plankton);
      plankton.geometry.dispose();
      plankton.material.dispose();
    }

    const pal = PALETTES[palIdx];
    const cfg = QUALITY[qualityKey];
    scene.background.set(pal.bg);
    scene.fog.color.set(pal.fog);
    shafts.forEach((m, i) => m.material.uniforms.uColor.value.set(pal.rim[i % pal.rim.length]));

    for (let i = 0; i < cfg.count; i++) {
      const col = pal.rim[i % pal.rim.length];
      const sc = i === 0 ? 1.25 : 0.62 + Math.random() * 0.55;
      const j = createJellyfish(col, pal.core, sc, i * 1.45);
      if (i === 0) {
        j.baseX = -3.5; j.baseY = 1.2; j.baseZ = 2;
      } else if (i === 1) {
        j.baseX = 6.2; j.baseY = -1.6; j.baseZ = -2;
      }
      j.group.position.set(j.baseX, j.baseY, j.baseZ);
      scene.add(j.group);
      jellies.push(j);
    }

    // Luminous drifting plankton
    const pc = cfg.plankton;
    const pPos = new Float32Array(pc * 3);
    const pCol = new Float32Array(pc * 3);
    const cols = pal.rim.map((c) => new THREE.Color(c));
    for (let i = 0; i < pc; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 52;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 32;
      pPos[i * 3 + 2] = -20 + Math.random() * 34;
      const c = cols[i % cols.length];
      pCol[i * 3] = c.r; pCol[i * 3 + 1] = c.g; pCol[i * 3 + 2] = c.b;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    plankton = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        size: 0.45,
        map: softSprite,
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(plankton);
  }

  function spawnRipple(x = 0, y = 0, z = 0) {
    const pal = PALETTES[palIdx];
    const ringGeo = new THREE.RingGeometry(0.4, 0.58, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: pal.rim[0],
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    ripples.push({ mesh, age: 0, maxAge: 1.8 });
    audio.playRipple();

    // Gently nudge nearby jellyfish
    jellies.forEach((j) => {
      const diff = j.group.position.clone().sub(mesh.position);
      const dist = diff.length();
      if (dist < 14) {
        diff.normalize().multiplyScalar((1 - dist / 14) * 2.2);
        j.nudge.add(diff);
      }
    });
  }

  buildScene();

  canvas.addEventListener('pointerdown', (e) => {
    const ndc = new THREE.Vector2(
      (e.clientX / window.innerWidth) * 2 - 1,
      -(e.clientY / window.innerHeight) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const pt = new THREE.Vector3();
    ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), pt);
    spawnRipple(pt.x, pt.y, 0);
  });

  // UI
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
      buildScene();
      showToast(`荧光主题：${p.name}`, 1600);
    });
    swatchWrap.appendChild(b);
  });

  document.getElementById('btn-ripple').addEventListener('click', () => {
    spawnRipple((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 6, 0);
  });

  const btnRhythm = document.getElementById('btn-rhythm');
  btnRhythm.addEventListener('click', () => {
    rhythm = rhythm < 1.5 ? 1.85 : 1.0;
    btnRhythm.textContent = rhythm > 1.5 ? '节奏: 灵动' : '节奏: 静谧';
    btnRhythm.classList.toggle('active', rhythm > 1.5);
  });

  document.getElementById('sel-quality').addEventListener('change', (e) => {
    qualityKey = e.target.value;
    buildScene();
  });

  const btnAudio = document.getElementById('btn-audio');
  btnAudio.addEventListener('click', async () => {
    const on = await audio.toggle();
    btnAudio.classList.toggle('active', on);
    btnAudio.textContent = on ? '♪ 播放中' : '♪ 深海音';
  });

  initHud({
    toolbarEl: document.getElementById('hud-toolbar'),
    restoreEl: document.getElementById('hud-restore'),
    fullscreenBtn: document.getElementById('btn-full'),
    hideBtn: document.getElementById('btn-hide'),
    backLinkEl: document.getElementById('back-link'),
    badgeEl: document.getElementById('scene-badge'),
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
    const t = clock.elapsedTime * rhythm;

    // Gentle camera float
    camera.position.x = Math.sin(t * 0.14) * 1.4;
    camera.position.y = Math.cos(t * 0.11) * 0.8;
    camera.lookAt(0, 0, -2);

    jellies.forEach((j) => {
      j.uTime.value = t;
      j.nudge.multiplyScalar(0.94);
      const pulseLift = Math.sin(t * 1.9 + j.phase - 0.5) * 0.45;
      j.group.position.x = j.baseX + Math.sin(t * j.driftSp + j.phase) * 2.2 + j.nudge.x;
      j.group.position.y = j.baseY + Math.cos(t * j.driftSp * 0.7 + j.phase) * 1.6 + pulseLift + j.nudge.y;
      j.group.position.z = j.baseZ + Math.sin(t * 0.25 + j.phase) * 1.5;
      j.group.rotation.z = Math.sin(t * j.driftSp + j.phase) * 0.18;
      j.group.rotation.x = Math.cos(t * 0.35 + j.phase) * 0.12;

      j.tentacleLines.forEach((tl) => {
        const attr = tl.line.geometry.attributes.position;
        for (let s = 0; s <= tl.segs; s++) {
          const frac = s / tl.segs;
          const sway = Math.sin(t * 1.8 - s * 0.45 + tl.offset) * frac * 0.95;
          const swayZ = Math.cos(t * 1.5 - s * 0.38 + tl.offset) * frac * 0.65;
          attr.setXYZ(
            s,
            Math.cos(tl.ang) * tl.rad * (1 - frac * 0.35) + sway,
            -s * tl.len,
            Math.sin(tl.ang) * tl.rad * (1 - frac * 0.35) + swayZ
          );
        }
        attr.needsUpdate = true;
      });
    });

    if (plankton) {
      const pp = plankton.geometry.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        let y = pp.getY(i) + dt * 0.38;
        if (y > 16) y = -16;
        pp.setY(i, y);
      }
      pp.needsUpdate = true;
      plankton.rotation.y += dt * 0.012;
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.age += dt;
      const p = r.age / r.maxAge;
      r.mesh.scale.setScalar(1 + p * 14);
      r.mesh.material.opacity = Math.max(0, (1 - p) * 0.85);
      if (r.age >= r.maxAge) {
        scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        ripples.splice(i, 1);
      }
    }

    composer.render();
  }
  animate();
}

init();

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { initHud, createWebGLFallback, showToast } from '../shared/hud.js';
import { createSpaceAmbient } from '../shared/audio.js';

const PALETTES = [
  {
    id: 'milky',
    name: '银心深蓝',
    swatch: 'linear-gradient(135deg,#2a54ff,#93c8ff)',
    bgTop: '#020512',
    bgBot: '#091430',
    nebula: ['#2856d6', '#5a44d6', '#1c96c8', '#b88aff', '#ffbe8a'],
    starMix: ['#9bc5ff', '#d8e9ff', '#ffffff', '#ffe4b8', '#ffbd88'],
    constLine: '#8ad8ff',
    meteorHead: '#ffffff',
    meteorTail: '#7cd0ff',
  },
  {
    id: 'amethyst',
    name: '紫罗兰星云',
    swatch: 'linear-gradient(135deg,#7d38ff,#ff7ad9)',
    bgTop: '#060312',
    bgBot: '#1b0b30',
    nebula: ['#7a2fe6', '#d645b8', '#3c4be0', '#ff8ae0', '#8fe6ff'],
    starMix: ['#d9b8ff', '#ffd6f4', '#ffffff', '#b8d8ff', '#ffd29f'],
    constLine: '#d6a4ff',
    meteorHead: '#fff7ff',
    meteorTail: '#e288ff',
  },
  {
    id: 'gold',
    name: '极昼鎏金',
    swatch: 'linear-gradient(135deg,#ffb84d,#ffe9a6)',
    bgTop: '#05040a',
    bgBot: '#1a120a',
    nebula: ['#c87d2e', '#944a38', '#42609e', '#f2bd6b', '#ffdfab'],
    starMix: ['#ffe2ad', '#fff1d1', '#ffffff', '#b8d2ff', '#ffaa64'],
    constLine: '#ffd88a',
    meteorHead: '#fffaf0',
    meteorTail: '#ffbe66',
  },
  {
    id: 'crimson',
    name: '绯红深空',
    swatch: 'linear-gradient(135deg,#d9386b,#ff9966)',
    bgTop: '#080208',
    bgBot: '#1f0814',
    nebula: ['#b8295c', '#7c2ea0', '#d85c48', '#ff7aa2', '#ffc296'],
    starMix: ['#ffc2d4', '#ffd8c4', '#ffffff', '#b2d4ff', '#ff92a8'],
    constLine: '#ff9ec0',
    meteorHead: '#fff5f8',
    meteorTail: '#ff7098',
  },
];

const QUALITY = {
  low: { stars: 18000, nebula: 140, warp: 1800 },
  medium: { stars: 36000, nebula: 220, warp: 3000 },
  high: { stars: 56000, nebula: 320, warp: 4200 },
};

const VIEW_MODES = [
  { id: 'dome', label: '穹顶仰望' },
  { id: 'warp', label: '星际穿梭' },
  { id: 'orbit', label: '自由环绕' },
];

// Stylized celestial constellations around the sky dome
const CONSTELLATIONS = [
  {
    name: '北斗七星',
    center: [-26, 28, -72],
    stars: [
      [-10, 4, 0], [-4, 6, 1], [1.5, 4.5, 0], [6.5, 2.5, -1],
      [7.5, -2.5, -1], [13.5, -3.5, 0], [14.5, 2.0, 0],
    ],
    edges: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,3]],
  },
  {
    name: '猎户座',
    center: [30, 14, -68],
    stars: [
      [-6, 10, 0], [5, 8.5, 1], [-2, 1, 0], [0, 0.3, 0],
      [2, -0.4, 0], [-5.5, -9, 1], [6, -10, 0],
    ],
    edges: [[0,1],[0,2],[1,4],[2,3],[3,4],[2,5],[4,6],[5,6]],
  },
  {
    name: '仙后座',
    center: [-46, 38, -56],
    stars: [
      [-9, 3, 0], [-4.5, -3, 1], [0, 1.5, 0], [4.5, -4, 1], [9.5, 2, 0],
    ],
    edges: [[0,1],[1,2],[2,3],[3,4]],
  },
  {
    name: '天鹅座',
    center: [4, 42, -62],
    stars: [
      [0, 10, 0], [0, 2, 0], [0, -9, 0], [-9, 1.5, 1], [9, 2.5, 1],
    ],
    edges: [[0,1],[1,2],[3,1],[1,4]],
  },
  {
    name: '天蝎座',
    center: [56, 20, -48],
    stars: [
      [-7, 8, 0], [-3, 5, 0], [0, 1, 0], [1.5, -4, 0],
      [4.5, -8, 1], [9, -8.5, 1], [10.5, -4.5, 1],
    ],
    edges: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6]],
  },
];

function createSoftSprite(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.28)') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.25, mid);
  g.addColorStop(0.65, 'rgba(255,255,255,0.05)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function init() {
  const canvas = document.getElementById('scene-canvas');
  const labelCanvas = document.getElementById('label-canvas');
  const labelCtx = labelCanvas.getContext('2d');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    createWebGLFallback(document.body);
    return;
  }

  let paletteIdx = 0;
  let qualityKey = 'medium';
  let viewModeIdx = 0;
  let showConstellations = true;
  const audio = createSpaceAmbient();

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 480);
  camera.position.set(0, 4, 24);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.58, // strength
    0.48, // radius
    0.28  // threshold
  );
  composer.addPass(bloomPass);

  // 1. Background gradient sky dome
  const skyGeo = new THREE.SphereGeometry(240, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(PALETTES[0].bgTop) },
      uBot: { value: new THREE.Color(PALETTES[0].bgBot) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uBot;
      varying vec3 vPos;
      void main() {
        float h = smoothstep(-0.25, 0.72, vPos.y);
        vec3 col = mix(uBot, uTop, h);
        // Subtle horizon airglow
        float glow = exp(-abs(vPos.y - 0.0) * 6.5) * 0.22;
        col += uBot * glow * 1.8;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // 2. Subtle alpine ridge silhouette + reflective night lake (visible in dome view)
  const terrainGroup = new THREE.Group();
  const ridgeGeo = new THREE.BufferGeometry();
  const ridgeSegs = 128;
  const ridgeVerts = [];
  const ridgeRadius = 46;
  for (let i = 0; i <= ridgeSegs; i++) {
    const a = (i / ridgeSegs) * Math.PI * 2;
    const x = Math.sin(a) * ridgeRadius;
    const z = Math.cos(a) * ridgeRadius;
    const peak =
      Math.pow(Math.abs(Math.sin(a * 3.0 + 0.6)), 1.7) * 5.8 +
      Math.sin(a * 7.0 + 1.2) * 1.6 +
      Math.cos(a * 13.0) * 0.75 +
      0.8;
    ridgeVerts.push(x, -9.5, z);
    ridgeVerts.push(x, -7.2 + peak, z);
  }
  ridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(ridgeVerts, 3));
  const ridgeIndices = [];
  for (let i = 0; i < ridgeSegs; i++) {
    const b = i * 2;
    ridgeIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  ridgeGeo.setIndex(ridgeIndices);
  const ridgeMat = new THREE.MeshBasicMaterial({ color: 0x02040a, side: THREE.DoubleSide, depthWrite: true });
  const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
  ridgeMesh.renderOrder = 3;
  terrainGroup.add(ridgeMesh);

  // Faint horizon mirror sheen
  const lakeGeo = new THREE.CircleGeometry(46, 64);
  const lakeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color('#1c3c8c') },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTint;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        float dist = length(vWorld.xz) / 46.0;
        float ripple = sin(vWorld.x * 0.22 + uTime * 1.1) * cos(vWorld.z * 0.35 - uTime * 0.8);
        float glint = smoothstep(0.6, 1.0, sin(vWorld.x * 0.9 + uTime * 1.8) * cos(vWorld.z * 1.1 - uTime * 1.4));
        vec3 col = mix(vec3(0.008, 0.014, 0.03), uTint * 0.55, (1.0 - dist) * 0.36 + ripple * 0.05);
        col += uTint * glint * 0.25 * (1.0 - dist);
        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });
  const lake = new THREE.Mesh(lakeGeo, lakeMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.y = -7.2;
  lake.renderOrder = 2;
  terrainGroup.add(lake);
  scene.add(terrainGroup);

  // 3. Milky Way Galaxy + Deep Stars + Volumetric Nebula
  const galaxyGroup = new THREE.Group();
  galaxyGroup.position.set(0, 14, -18);
  galaxyGroup.rotation.z = 0.48;
  galaxyGroup.rotation.x = -0.32;
  scene.add(galaxyGroup);

  const nebulaTex = createSoftSprite('rgba(255,255,255,0.5)', 'rgba(255,255,255,0.16)');
  const warpTex = createSoftSprite('rgba(255,255,255,1)', 'rgba(190,226,255,0.45)');
  let starPoints = null;
  let nebulaPoints = null;
  let warpPoints = null;
  const starUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };
  const nebulaUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };

  function buildGalaxy() {
    if (starPoints) {
      galaxyGroup.remove(starPoints);
      starPoints.geometry.dispose();
      starPoints.material.dispose();
    }
    if (nebulaPoints) {
      galaxyGroup.remove(nebulaPoints);
      nebulaPoints.geometry.dispose();
      nebulaPoints.material.dispose();
    }
    if (warpPoints) {
      scene.remove(warpPoints);
      warpPoints.geometry.dispose();
      warpPoints.material.dispose();
    }

    const pal = PALETTES[paletteIdx];
    const cfg = QUALITY[qualityKey];
    const count = cfg.stars;

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const colorPool = pal.starMix.map((c) => new THREE.Color(c));

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      let x, y, z;
      const inBand = i < count * 0.62;
      if (inBand) {
        // Sweeping 3D Milky Way spiral disk encircling the dome (outside terrain ridge)
        const arm = (i % 4) * (Math.PI * 0.5);
        const r = 74 + Math.pow(Math.random(), 0.72) * 115;
        const spin = r * 0.036;
        const theta = arm + spin + (Math.random() - 0.5) * 1.15;
        const thick = (Math.random() - 0.5) * (Math.random() - 0.5) * 34;
        x = Math.cos(theta) * r;
        y = thick + Math.sin(theta * 2.0) * 6.0;
        z = Math.sin(theta) * r;
      } else {
        // Deep outer spherical star dome
        const u = Math.random();
        const v = Math.random();
        const theta = u * Math.PI * 2;
        const phi = Math.acos(2 * v - 1);
        const r = 95 + Math.random() * 125;
        x = r * Math.sin(phi) * Math.cos(theta);
        y = r * Math.cos(phi);
        z = r * Math.sin(phi) * Math.sin(theta);
      }
      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;

      const c = colorPool[Math.floor(Math.random() * colorPool.length)];
      const bright = inBand ? 0.8 + Math.random() * 0.5 : 0.65 + Math.random() * 0.45;
      colors[i3] = c.r * bright;
      colors[i3 + 1] = c.g * bright;
      colors[i3 + 2] = c.b * bright;

      sizes[i] = Math.random() > 0.985 ? 4.8 + Math.random() * 4.5 : 0.8 + Math.pow(Math.random(), 2.2) * 3.1;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const starMat = new THREE.ShaderMaterial({
      uniforms: starUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vTwinkle;
        uniform float uTime;
        uniform float uPixelRatio;
        void main() {
          vColor = aColor;
          vTwinkle = 0.62 + 0.38 * sin(uTime * (1.2 + fract(aPhase) * 2.2) + aPhase * 6.283);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * uPixelRatio * (145.0 / max(-mv.z, 12.0)), 1.2, 26.0);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float core = exp(-d * d * 24.0);
          float halo = pow(max(0.0, 1.0 - d * 2.0), 2.4) * 0.65;
          // Subtle 4-point diffraction spike on brighter cores
          float spike = (exp(-abs(uv.x) * 26.0) + exp(-abs(uv.y) * 26.0)) * exp(-d * 6.5) * 0.28;
          float alpha = (core + halo + spike) * vTwinkle;
          gl_FragColor = vec4(vColor * (1.0 + core * 0.9), alpha);
        }
      `,
    });
    starPoints = new THREE.Points(starGeo, starMat);
    galaxyGroup.add(starPoints);

    // Volumetric soft Nebula clouds along Milky Way band
    const nc = cfg.nebula;
    const nPos = new Float32Array(nc * 3);
    const nCol = new Float32Array(nc * 3);
    const nSize = new Float32Array(nc);
    const nebColors = pal.nebula.map((c) => new THREE.Color(c));
    for (let i = 0; i < nc; i++) {
      const i3 = i * 3;
      const angle = (i / nc) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
      const r = 45 + Math.random() * 88;
      nPos[i3] = Math.cos(angle) * r;
      nPos[i3 + 1] = (Math.random() - 0.5) * 22;
      nPos[i3 + 2] = Math.sin(angle) * r;
      const c = nebColors[i % nebColors.length];
      nCol[i3] = c.r;
      nCol[i3 + 1] = c.g;
      nCol[i3 + 2] = c.b;
      nSize[i] = 36 + Math.random() * 58;
    }
    const nGeo = new THREE.BufferGeometry();
    nGeo.setAttribute('position', new THREE.BufferAttribute(nPos, 3));
    nGeo.setAttribute('aColor', new THREE.BufferAttribute(nCol, 3));
    nGeo.setAttribute('aSize', new THREE.BufferAttribute(nSize, 1));
    const nMat = new THREE.ShaderMaterial({
      uniforms: { ...nebulaUniforms, uTex: { value: nebulaTex } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        varying vec3 vColor;
        uniform float uPixelRatio;
        void main() {
          vColor = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * uPixelRatio * (180.0 / max(-mv.z, 28.0)), 18.0, 260.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        varying vec3 vColor;
        void main() {
          vec4 t = texture2D(uTex, gl_PointCoord);
          gl_FragColor = vec4(vColor, t.a * 0.14);
        }
      `,
    });
    nebulaPoints = new THREE.Points(nGeo, nMat);
    galaxyGroup.add(nebulaPoints);

    // Warp tunnel stars (visible/active in warp mode)
    const wc = cfg.warp;
    const wPos = new Float32Array(wc * 3);
    const wCol = new Float32Array(wc * 3);
    for (let i = 0; i < wc; i++) {
      const i3 = i * 3;
      const rad = 3 + Math.random() * 52;
      const ang = Math.random() * Math.PI * 2;
      wPos[i3] = Math.cos(ang) * rad;
      wPos[i3 + 1] = Math.sin(ang) * rad;
      wPos[i3 + 2] = (Math.random() - 0.5) * 200;
      const c = colorPool[i % colorPool.length];
      wCol[i3] = c.r;
      wCol[i3 + 1] = c.g;
      wCol[i3 + 2] = c.b;
    }
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    wGeo.setAttribute('color', new THREE.BufferAttribute(wCol, 3));
    const wMat = new THREE.PointsMaterial({
      size: 1.45,
      map: warpTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    warpPoints = new THREE.Points(wGeo, wMat);
    scene.add(warpPoints);

    // Update dome/lake colors
    skyMat.uniforms.uTop.value.set(pal.bgTop);
    skyMat.uniforms.uBot.value.set(pal.bgBot);
    lakeMat.uniforms.uTint.value.set(pal.nebula[0]);
    if (constLineMat) constLineMat.color.set(pal.constLine);
  }

  // 4. 3D Constellations overlay
  const constGroup = new THREE.Group();
  const lineVerts = [];
  const starVerts = [];
  const labelAnchors = [];
  CONSTELLATIONS.forEach((con) => {
    const [cx, cy, cz] = con.center;
    const pts = con.stars.map(([x, y, z]) => new THREE.Vector3(cx + x, cy + y, cz + z));
    con.edges.forEach(([a, b]) => {
      lineVerts.push(pts[a].x, pts[a].y, pts[a].z, pts[b].x, pts[b].y, pts[b].z);
    });
    pts.forEach((p) => starVerts.push(p.x, p.y, p.z));
    labelAnchors.push({ name: con.name, pos: new THREE.Vector3(cx, cy + 12, cz) });
  });
  const constLineGeo = new THREE.BufferGeometry();
  constLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
  const constLineMat = new THREE.LineBasicMaterial({
    color: PALETTES[0].constLine,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
  });
  constGroup.add(new THREE.LineSegments(constLineGeo, constLineMat));

  const constStarGeo = new THREE.BufferGeometry();
  constStarGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
  const constStarMat = new THREE.PointsMaterial({
    size: 4.0,
    color: 0xffffff,
    map: createSoftSprite('rgba(255,255,255,1)', 'rgba(180,228,255,0.65)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  constGroup.add(new THREE.Points(constStarGeo, constStarMat));
  scene.add(constGroup);

  // 5. Interactive Meteor Shower Engine
  const meteors = [];
  const meteorGroup = new THREE.Group();
  scene.add(meteorGroup);

  function spawnMeteor(origin = null, dir = null) {
    const pal = PALETTES[paletteIdx];
    const start = origin
      ? origin.clone()
      : new THREE.Vector3((Math.random() - 0.5) * 110, 28 + Math.random() * 44, -55 - Math.random() * 45);
    const velocity = dir
      ? dir.clone().multiplyScalar(68 + Math.random() * 34)
      : new THREE.Vector3(-42 - Math.random() * 36, -24 - Math.random() * 20, Math.random() * 14).normalize().multiplyScalar(66 + Math.random() * 32);
    const tailLen = 14 + Math.random() * 14;
    const maxLife = 0.85 + Math.random() * 0.65;

    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(6);
    const col = new Float32Array(6);
    const head = new THREE.Color(pal.meteorHead);
    const tail = new THREE.Color(pal.meteorTail);
    col[0] = head.r; col[1] = head.g; col[2] = head.b;
    col[3] = tail.r * 0.2; col[4] = tail.g * 0.2; col[5] = tail.b * 0.2;
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    // Glowing head spark
    const headDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 8, 8),
      new THREE.MeshBasicMaterial({ color: pal.meteorHead, transparent: true, opacity: 1 })
    );
    meteorGroup.add(line);
    meteorGroup.add(headDot);
    meteors.push({ pos: start, vel: velocity, tailLen, age: 0, maxLife, line, headDot });
  }

  function triggerShower() {
    for (let i = 0; i < 16; i++) {
      setTimeout(() => spawnMeteor(), i * 160);
    }
    showToast('流星雨来袭，快许个愿吧 ✨', 2400);
  }

  // Build initial galaxy
  buildGalaxy();

  // Camera inertia & touch interaction
  let dragging = false;
  let pointerMoved = false;
  let lastX = 0, lastY = 0;
  let yaw = 0, pitch = 0.22;
  let targetYaw = 0, targetPitch = 0.22;
  let orbitDist = 52;
  let targetOrbitDist = 52;
  const hintEl = document.getElementById('star-hint');
  setTimeout(() => hintEl && hintEl.classList.add('fade'), 7000);

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    pointerMoved = false;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) pointerMoved = true;
    lastX = e.clientX;
    lastY = e.clientY;
    targetYaw -= dx * 0.0042;
    targetPitch = Math.max(-0.18, Math.min(1.05, targetPitch + dy * 0.0038));
  });
  window.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    if (!pointerMoved) {
      // Tap anywhere to launch a custom shooting star through that sky coordinate
      const ndc = new THREE.Vector2(
        (e.clientX / window.innerWidth) * 2 - 1,
        -(e.clientY / window.innerHeight) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, camera);
      const target = raycaster.ray.origin.clone().add(raycaster.ray.direction.clone().multiplyScalar(82));
      const dir = new THREE.Vector3(-0.78, -0.45, 0.1).normalize();
      const origin = target.clone().addScaledVector(dir, -18);
      spawnMeteor(origin, dir);
    }
  });
  canvas.addEventListener('wheel', (e) => {
    targetOrbitDist = Math.max(22, Math.min(95, targetOrbitDist + e.deltaY * 0.05));
  }, { passive: true });

  // UI Wiring
  const btnView = document.getElementById('btn-view');
  const btnShower = document.getElementById('btn-shower');
  const btnConst = document.getElementById('btn-const');
  const btnAudio = document.getElementById('btn-audio');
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
      buildGalaxy();
      showToast(`已切换：${p.name}`, 1600);
    });
    swatchWrap.appendChild(b);
  });

  btnView.addEventListener('click', () => {
    viewModeIdx = (viewModeIdx + 1) % VIEW_MODES.length;
    const mode = VIEW_MODES[viewModeIdx];
    btnView.textContent = `视角: ${mode.label}`;
    showToast(`视角切换至：${mode.label}`, 1600);
  });

  btnShower.addEventListener('click', triggerShower);
  btnConst.addEventListener('click', () => {
    showConstellations = !showConstellations;
    btnConst.classList.toggle('active', showConstellations);
  });
  selQuality.addEventListener('change', (e) => {
    qualityKey = e.target.value;
    buildGalaxy();
    showToast(`画质已调整为：${e.target.options[e.target.selectedIndex].text}`, 1600);
  });
  btnAudio.addEventListener('click', async () => {
    const on = await audio.toggle();
    btnAudio.classList.toggle('active', on);
    btnAudio.textContent = on ? '♪ 播放中' : '♪ 宇宙音';
  });

  initHud({
    toolbarEl: document.getElementById('hud-toolbar'),
    restoreEl: document.getElementById('hud-restore'),
    fullscreenBtn: document.getElementById('btn-full'),
    hideBtn: document.getElementById('btn-hide'),
    backLinkEl: document.getElementById('back-link'),
    badgeEl: document.getElementById('scene-badge'),
  });

  // Resize handler
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    composer.setSize(w, h);
    starUniforms.uPixelRatio.value = dpr;
    nebulaUniforms.uPixelRatio.value = dpr;
    labelCanvas.width = w * dpr;
    labelCanvas.height = h * dpr;
    labelCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  // Main render loop
  const clock = new THREE.Clock();
  const tempVec = new THREE.Vector3();
  let nextAmbientMeteor = 1.6;
  let warpMix = 0;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    const mode = VIEW_MODES[viewModeIdx].id;

    starUniforms.uTime.value = elapsed;
    nebulaUniforms.uTime.value = elapsed;
    lakeMat.uniforms.uTime.value = elapsed;

    // Gentle Milky Way rotation
    galaxyGroup.rotation.y += dt * (mode === 'warp' ? 0.04 : 0.018);

    // Smooth camera mode transitions
    yaw += (targetYaw - yaw) * Math.min(1, dt * 5);
    pitch += (targetPitch - pitch) * Math.min(1, dt * 5);
    orbitDist += (targetOrbitDist - orbitDist) * Math.min(1, dt * 5);

    const targetWarp = mode === 'warp' ? 1 : 0;
    warpMix += (targetWarp - warpMix) * Math.min(1, dt * 3.0);
    terrainGroup.visible = mode !== 'warp';
    constGroup.visible = showConstellations && mode !== 'warp';
    if (warpPoints) {
      warpPoints.material.opacity = warpMix * 0.92;
      if (warpMix > 0.02) {
        const attr = warpPoints.geometry.attributes.position;
        for (let i = 0; i < attr.count; i++) {
          let z = attr.getZ(i) + dt * (55 * warpMix + 8);
          if (z > 65) z = -135;
          attr.setZ(i, z);
        }
        attr.needsUpdate = true;
      }
    }

    if (mode === 'dome') {
      camera.position.lerp(tempVec.set(0, -1.5, 16), dt * 3.5);
      const lookX = Math.sin(yaw + Math.sin(elapsed * 0.08) * 0.08) * 60;
      const lookY = Math.sin(pitch) * 52 + 12;
      const lookZ = -Math.cos(yaw) * 60;
      camera.lookAt(lookX, lookY, lookZ);
    } else if (mode === 'warp') {
      camera.position.lerp(tempVec.set(Math.sin(elapsed * 0.3) * 2.2, Math.cos(elapsed * 0.25) * 1.4, 22), dt * 3.5);
      camera.lookAt(Math.sin(yaw) * 18, Math.sin(pitch - 0.15) * 14, -100);
    } else {
      // Orbit around 3D galaxy
      const autoYaw = dragging ? 0 : elapsed * 0.08;
      const a = yaw + autoYaw;
      camera.position.x += (Math.sin(a) * Math.cos(pitch) * orbitDist - camera.position.x) * dt * 4;
      camera.position.y += (Math.sin(pitch) * orbitDist * 0.72 + 8 - camera.position.y) * dt * 4;
      camera.position.z += (Math.cos(a) * Math.cos(pitch) * orbitDist - camera.position.z) * dt * 4;
      camera.lookAt(0, 0, 0);
    }

    // Periodic ambient shooting stars
    nextAmbientMeteor -= dt;
    if (nextAmbientMeteor <= 0) {
      spawnMeteor();
      nextAmbientMeteor = 2.2 + Math.random() * 3.2;
    }

    // Update active meteors
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.age += dt;
      m.pos.addScaledVector(m.vel, dt);
      const lifeRatio = 1 - m.age / m.maxLife;
      const attr = m.line.geometry.attributes.position;
      const dir = m.vel.clone().normalize();
      const tailPos = m.pos.clone().addScaledVector(dir, -m.tailLen * Math.min(1, m.age * 4.5));
      attr.setXYZ(0, m.pos.x, m.pos.y, m.pos.z);
      attr.setXYZ(1, tailPos.x, tailPos.y, tailPos.z);
      attr.needsUpdate = true;
      m.headDot.position.copy(m.pos);
      m.line.material.opacity = Math.max(0, lifeRatio);
      m.headDot.material.opacity = Math.max(0, lifeRatio * 1.15);

      if (m.age >= m.maxLife) {
        meteorGroup.remove(m.line);
        meteorGroup.remove(m.headDot);
        m.line.geometry.dispose();
        m.line.material.dispose();
        m.headDot.geometry.dispose();
        m.headDot.material.dispose();
        meteors.splice(i, 1);
      }
    }

    composer.render();

    // Crisp 2D projected constellation labels
    const lw = window.innerWidth;
    const lh = window.innerHeight;
    labelCtx.clearRect(0, 0, lw, lh);
    if (constGroup.visible) {
      labelCtx.font = '500 12.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      labelCtx.textAlign = 'center';
      labelCtx.textBaseline = 'middle';
      const pal = PALETTES[paletteIdx];
      labelAnchors.forEach((anchor) => {
        const p = anchor.pos.clone().project(camera);
        if (p.z > 1 || p.z < -1) return;
        const sx = (p.x * 0.5 + 0.5) * lw;
        const sy = (-p.y * 0.5 + 0.5) * lh;
        if (sx < -40 || sx > lw + 40 || sy < -40 || sy > lh + 40) return;
        labelCtx.fillStyle = pal.constLine;
        labelCtx.globalAlpha = 0.78;
        labelCtx.fillText(anchor.name, sx, sy);
      });
      labelCtx.globalAlpha = 1;
    }
  }

  animate();
}

init();

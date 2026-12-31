/* ============================================================
   A New Year Wish · 2027 时间星环
   55000 颗 GPU 粒子 · 星环烟花 · 3D 环幕 35mm 电影胶片墙 · 国风配乐
   纯 Three.js，无任何其它依赖；可一键另存为单个离线 HTML
   ============================================================ */
import * as THREE from './vendor/three/three.module.js';

const IS_EMBED = !!window.__NY2027_EMBED__;
const EMBED = window.__NY2027_EMBED__ || null;
const LS_KEY = 'ny2027:state:v1';
const MAX_PHOTOS = 24;
const PARTICLE_COUNT = 55000;
const TAU = Math.PI * 2;

/* ---------------- 状态 ---------------- */
const state = {
  name: (EMBED && EMBED.name) || '亲爱的',
  blessing: (EMBED && EMBED.blessing) || '愿新的一年，所有星光都奔你而来',
  photos: [],
};
if (!IS_EMBED) {
  try {
    const saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    if (saved) {
      if (typeof saved.name === 'string' && saved.name) state.name = saved.name;
      if (typeof saved.blessing === 'string' && saved.blessing) state.blessing = saved.blessing;
    }
  } catch (e) { /* ignore */ }
}
function persist() {
  if (IS_EMBED) return;
  try { localStorage.setItem(LS_KEY, JSON.stringify({ name: state.name, blessing: state.blessing })); } catch (e) { /* ignore */ }
}

/* ---------------- DOM ---------------- */
const $ = (id) => document.getElementById(id);
const els = {
  stage: $('stage'),
  countdown: $('countdown'),
  blessing: $('blessing'),
  hint: $('hint'),
  btnFilm: $('btn-film'),
  btnEdit: $('btn-edit'),
  btnMusic: $('btn-music'),
  btnExport: $('btn-export'),
  modal: $('modal'),
  modalClose: $('modal-close'),
  modalCancel: $('modal-cancel'),
  modalSave: $('modal-save'),
  inputName: $('input-name'),
  inputBlessing: $('input-blessing'),
  inputPhotos: $('input-photos'),
  btnPhotosReset: $('btn-photos-reset'),
  photoCount: $('photo-count'),
  lightbox: $('lightbox'),
  lightboxImg: $('lightbox-img'),
  lightboxClose: $('lightbox-close'),
  toast: $('toast'),
};

let toastTimer = 0;
function toast(msg, ms = 2400) {
  if (!msg) { els.toast.classList.remove('is-visible'); return; }
  els.toast.textContent = msg;
  els.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), ms);
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------------- 渲染器 / 相机 / 场景 ---------------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x03040b, 1);
renderer.autoClear = false;
els.stage.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);
let camBaseZ = 18;
camera.position.set(0, 1.0, camBaseZ);
const camTarget = new THREE.Vector3(0, 0.75, 0);
camera.lookAt(camTarget);

const sceneBack = new THREE.Scene();   // 星空 / 粒子 / 烟花（加法混合辉光层）
const sceneFront = new THREE.Scene();  // 35mm 胶片墙（独立图层，不会被辉光冲白）

/* ---------------- 背景：星空 + 星云底光 ---------------- */
const starsGroup = new THREE.Group();
sceneBack.add(starsGroup);
(function buildStars() {
  const N = 2600;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const warm = new THREE.Color(0xffe9c4);
  const cool = new THREE.Color(0xa9ccff);
  const white = new THREE.Color(0xffffff);
  for (let i = 0; i < N; i++) {
    const r = 55 + Math.random() * 85;
    const th = Math.random() * TAU;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
    pos[i * 3 + 1] = Math.cos(ph) * r;
    pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r - 30;
    const roll = Math.random();
    const base = roll < 0.16 ? warm : roll < 0.36 ? cool : white;
    const k = 0.35 + Math.random() * 0.65;
    col[i * 3] = base.r * k;
    col[i * 3 + 1] = base.g * k;
    col[i * 3 + 2] = base.b * k;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 1.5, sizeAttenuation: false, vertexColors: true, transparent: true,
    opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  starsGroup.add(pts);
})();

function radialTexture(stops) {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  for (const [p, col] of stops) grad.addColorStop(p, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(52, 34),
  new THREE.MeshBasicMaterial({
    map: radialTexture([[0, 'rgba(110,140,255,0.30)'], [0.38, 'rgba(90,60,170,0.12)'], [1, 'rgba(0,0,0,0)']]),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  })
);
backdrop.position.set(0, 1.2, -12);
sceneBack.add(backdrop);

/* ---------------- 形状采样（canvas → 世界坐标点） ---------------- */
const WORLD_W = 22;     // 采样画布宽度对应的世界宽度
const CENTER_Y = 0.75;  // 形状中心在世界里的高度
const SHAPE_W = 1600;
const SHAPE_H = 1000;

function collectPoints(drawFn, W, H, step) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, W, H);
  drawFn(g, W, H);
  const data = g.getImageData(0, 0, W, H).data;
  const out = [];
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      if (data[(y * W + x) * 4 + 3] > 60) out.push(x, y);
    }
  }
  return out;
}

function pointsToTarget(pts, W, H, count, jitter = 0.055) {
  const arr = new Float32Array(count * 3);
  const n = Math.floor(pts.length / 2);
  const scale = WORLD_W / W;
  if (n === 0) {
    // 兜底：环形
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const r = 4.2 + (Math.random() - 0.5) * 0.3;
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = Math.sin(a) * r + CENTER_Y;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
    }
    return arr;
  }
  for (let i = 0; i < count; i++) {
    const j = (Math.random() * n) | 0;
    const px = pts[j * 2];
    const py = pts[j * 2 + 1];
    arr[i * 3] = (px - W / 2) * scale + (Math.random() - 0.5) * jitter;
    arr[i * 3 + 1] = (H / 2 - py) * scale + CENTER_Y + (Math.random() - 0.5) * jitter;
    arr[i * 3 + 2] = (Math.random() - 0.5) * jitter;
  }
  return arr;
}

/* 2027 + 时间星环（刻度和表盘） */
function drawRing2027(g, W, H) {
  const cx = W / 2, cy = H / 2, R = 404;
  g.strokeStyle = '#fff';
  g.fillStyle = '#fff';
  // 外圈
  g.lineWidth = 6;
  g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
  // 内细圈
  g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, R * 0.95, 0, TAU); g.stroke();
  // 刻度（72 格，每 9 格一个长刻度）
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const long = i % 9 === 0;
    const r1 = R - (long ? 48 : 18);
    const r2 = R - 4;
    g.lineWidth = long ? 5 : 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    g.stroke();
  }
  // 四个方向的小菱形
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const x = cx + Math.cos(a) * (R + 26);
    const y = cy + Math.sin(a) * (R + 26);
    g.save();
    g.translate(x, y);
    g.rotate(a + Math.PI / 4);
    g.fillRect(-8, -8, 16, 16);
    g.restore();
  }
  // 2027
  g.font = '700 272px "Helvetica Neue", Arial, Helvetica, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('2027', cx, cy + 12);
}

/* 名字（按 T 夜空拼字） */
function drawName(g, W, H, text) {
  const txt = (String(text || '').trim().slice(0, 12)) || '新年快乐';
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const fontFor = (s) => `900 ${s}px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Source Han Sans SC", sans-serif`;
  let fs = 300;
  g.font = fontFor(fs);
  const maxW = W * 0.82;
  const w = g.measureText(txt).width;
  if (w > maxW) {
    fs = Math.max(60, Math.floor(fs * maxW / w));
    g.font = fontFor(fs);
  }
  g.fillText(txt, W / 2, H / 2 + 10);
}

function buildBaseTarget() {
  let pts = collectPoints(drawRing2027, SHAPE_W, SHAPE_H, 1);
  if (pts.length < 800) pts = collectPoints(drawRing2027, SHAPE_W, SHAPE_H, 2);
  return pointsToTarget(pts, SHAPE_W, SHAPE_H, PARTICLE_COUNT);
}
function buildNameTarget(name) {
  let pts = collectPoints((g, W, H) => drawName(g, W, H, name), SHAPE_W, SHAPE_H, 2);
  if (pts.length < 600) pts = collectPoints((g, W, H) => drawName(g, W, H, name), SHAPE_W, SHAPE_H, 1);
  return pointsToTarget(pts, SHAPE_W, SHAPE_H, PARTICLE_COUNT);
}

/* ---------------- 55000 粒子系统 ---------------- */
const pGeo = new THREE.BufferGeometry();
const posBase = buildBaseTarget();
const posNameArr = buildNameTarget(state.name);
const posScatter = new Float32Array(PARTICLE_COUNT * 3);
const aColor = new Float32Array(PARTICLE_COUNT * 3);
const aSize = new Float32Array(PARTICLE_COUNT);
const aSeed = new Float32Array(PARTICLE_COUNT);

for (let i = 0; i < PARTICLE_COUNT; i++) {
  // 爆炸星云：收在镜头前的球状云团，留出黑夜的空隙
  const r = 2.2 + Math.pow(Math.random(), 0.72) * 8.4;
  const u = Math.random() * 2 - 1;
  const th = Math.random() * TAU;
  const s = Math.sqrt(Math.max(0, 1 - u * u));
  posScatter[i * 3] = s * Math.cos(th) * r * 1.2;
  posScatter[i * 3 + 1] = u * r * 0.7 + CENTER_Y;
  posScatter[i * 3 + 2] = s * Math.sin(th) * r * 0.42 - 1.4;

  const roll = Math.random();
  let cr, cg, cb;
  if (roll < 0.34) { cr = 1.0; cg = 0.93; cb = 0.74; }        // 暖白
  else if (roll < 0.62) { cr = 1.0; cg = 0.78; cb = 0.42; }  // 香槟金
  else if (roll < 0.86) { cr = 0.52; cg = 0.8; cb = 1.0; }   // 冰蓝
  else if (roll < 0.95) { cr = 1.0; cg = 0.62; cb = 0.82; }  // 樱粉
  else { cr = 1.0; cg = 1.0; cb = 1.0; }
  const kb = 0.7 + Math.random() * 0.3;
  aColor[i * 3] = cr * kb;
  aColor[i * 3 + 1] = cg * kb;
  aColor[i * 3 + 2] = cb * kb;

  aSize[i] = 0.5 + Math.pow(Math.random(), 1.8) * 1.0;
  aSeed[i] = Math.random();
}
pGeo.setAttribute('position', new THREE.BufferAttribute(posBase, 3));
pGeo.setAttribute('aName', new THREE.BufferAttribute(posNameArr, 3));
pGeo.setAttribute('aScatter', new THREE.BufferAttribute(posScatter, 3));
pGeo.setAttribute('aColor', new THREE.BufferAttribute(aColor, 3));
pGeo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
pGeo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));

const pUniforms = {
  uTime: { value: 0 },
  uDpr: { value: DPR },
  uSize: { value: 1.0 },
  uName: { value: 0 },
  uScatter: { value: 0 },
  uOpacity: { value: 1 },
};

const PARTICLE_VS = /* glsl */`
  uniform float uTime;
  uniform float uDpr;
  uniform float uName;
  uniform float uScatter;
  uniform float uSize;
  attribute vec3 aName;
  attribute vec3 aScatter;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;
  varying vec3 vColor;
  varying float vTw;
  void main() {
    vec3 p = mix(position, aName, uName);
    p = mix(p, aScatter, uScatter);
    float t = uTime;
    p.x += sin(t * 0.50 + aSeed * 21.0) * 0.04;
    p.y += cos(t * 0.43 + aSeed * 15.0) * 0.04;
    p.z += sin(t * 0.36 + aSeed * 11.0) * 0.10;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uDpr * aSize * (120.0 / max(3.0, -mv.z));
    vColor = aColor;
    vTw = 0.55 + 0.45 * sin(t * 2.1 + aSeed * 50.0);
  }
`;
const PARTICLE_FS = /* glsl */`
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vTw;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = pow(smoothstep(0.5, 0.0, d), 2.3);
    gl_FragColor = vec4(vColor * (0.78 + 0.32 * vTw), glow * uOpacity * (0.62 + 0.38 * vTw));
  }
`;
const pMat = new THREE.ShaderMaterial({
  uniforms: pUniforms,
  vertexShader: PARTICLE_VS,
  fragmentShader: PARTICLE_FS,
  transparent: true,
  depthWrite: false,
  depthTest: true,
  blending: THREE.AdditiveBlending,
});
const particleGroup = new THREE.Group();
const particlePoints = new THREE.Points(pGeo, pMat);
particlePoints.frustumCulled = false;
particleGroup.add(particlePoints);
sceneBack.add(particleGroup);

/* ---------------- 烟花 ---------------- */
const FIRE_COLORS = [0xffd27a, 0xff8fb8, 0x9fd8ff, 0xfff2cc, 0xb99bff, 0x9fffe0, 0xffb36b];
const FIRE_VS = /* glsl */`
  uniform float uT;
  uniform float uLife;
  uniform float uDpr;
  attribute vec3 aVel;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float t = uT;
    float drag = (1.0 - exp(-t * 1.3)) / 1.3;
    vec3 p = position + aVel * drag + vec3(0.0, -1.0 * t * t, 0.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float k = 1.0 - clamp(t / uLife, 0.0, 1.0);
    gl_PointSize = uDpr * aSize * (95.0 / max(3.0, -mv.z)) * (0.5 + 0.5 * k);
    vColor = aColor;
    vAlpha = k * k * (0.65 + 0.35 * sin(t * 20.0 + aSeed * 40.0));
  }
`;
const FIRE_FS = /* glsl */`
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = pow(smoothstep(0.5, 0.0, d), 2.2);
    gl_FragColor = vec4(vColor, glow * vAlpha);
  }
`;
const fireworks = [];
const _fwColor = new THREE.Color();

function spawnFirework(origin, opts = {}) {
  const count = opts.count || 420;
  const life = opts.life || 2.0;
  const speed = opts.speed || 6.2;
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const seed = new Float32Array(count);
  _fwColor.set(opts.color !== undefined ? opts.color : FIRE_COLORS[(Math.random() * FIRE_COLORS.length) | 0]);
  const cr = _fwColor.r, cg = _fwColor.g, cb = _fwColor.b;
  for (let i = 0; i < count; i++) {
    pos[i * 3] = origin.x;
    pos[i * 3 + 1] = origin.y;
    pos[i * 3 + 2] = origin.z;
    const u = Math.random() * 2 - 1;
    const th = Math.random() * TAU;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    const sp = speed * (0.32 + Math.pow(Math.random(), 0.6) * 0.88);
    vel[i * 3] = s * Math.cos(th) * sp;
    vel[i * 3 + 1] = u * sp * 0.92;
    vel[i * 3 + 2] = s * Math.sin(th) * sp * 0.55;
    const w = Math.random() * 0.55;
    col[i * 3] = cr * (1 - w) + w;
    col[i * 3 + 1] = cg * (1 - w) + w;
    col[i * 3 + 2] = cb * (1 - w) + w;
    size[i] = 0.7 + Math.random() * 1.15;
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uLife: { value: life }, uDpr: { value: DPR } },
    vertexShader: FIRE_VS,
    fragmentShader: FIRE_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  sceneBack.add(points);
  fireworks.push({ points, mat, geo, t: 0, life });
  if (fireworks.length > 16) {
    const old = fireworks.shift();
    sceneBack.remove(old.points);
    old.geo.dispose();
    old.mat.dispose();
  }
}
function updateFireworks(dt) {
  for (let i = fireworks.length - 1; i >= 0; i--) {
    const f = fireworks[i];
    f.t += dt;
    f.mat.uniforms.uT.value = f.t;
    if (f.t >= f.life) {
      sceneBack.remove(f.points);
      f.geo.dispose();
      f.mat.dispose();
      fireworks.splice(i, 1);
    }
  }
}
function spawnAmbientFirework() {
  const a = Math.random() * TAU;
  const r = 5.5 + Math.random() * 5.5;
  spawnFirework(
    new THREE.Vector3(Math.cos(a) * r, CENTER_Y + 1.2 + (Math.random() - 0.35) * 4.5, -3 + Math.random() * 2),
    { count: 240 + ((Math.random() * 160) | 0), speed: 3.6 + Math.random() * 2.2, life: 1.5 + Math.random() * 0.7 }
  );
}
function spawnBurst() {
  for (let i = 0; i < 4; i++) {
    const a = Math.random() * TAU;
    const r = 4 + Math.random() * 6.5;
    spawnFirework(
      new THREE.Vector3(Math.cos(a) * r, CENTER_Y + (Math.random() - 0.25) * 5.5, -2.5 + Math.random() * 2),
      { count: 380, speed: 4.6 + Math.random() * 2.6, life: 1.8 + Math.random() * 0.8 }
    );
  }
}

/* ---------------- 胶片墙（3D 环幕 35mm 电影胶片 CoverFlow） ---------------- */
const filmGroup = new THREE.Group();
filmGroup.visible = false;
sceneFront.add(filmGroup);

const RING_R = 8.5;
const FRAME_W = 3.1;
const FRAME_H = 3.875;
const FRAME_Y = 0.95;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

let frames = [];        // { mesh, mat, tex, angle, index }
let anglesList = [];
let filmSpacing = TAU / 8;
let frontIndex = 0;
let filmRot = 0;
let filmTargetRot = 0;
let filmOpen = false;
let filmOpenT = 0;
let lightboxOpen = false;
let lastInteract = 0;
let autoTimer = 0;

function wrapAngle(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}
function nearestRep(base, cur) {
  return base + Math.round((cur - base) / TAU) * TAU;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function drawCover(g, img, x, y, w, h) {
  const iw = img.width || img.naturalWidth || 1;
  const ih = img.height || img.naturalHeight || 1;
  const sc = Math.max(w / iw, h / ih);
  const sw = w / sc;
  const sh = h / sc;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  g.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/* 把一张照片「洗」成 35mm 电影胶片帧 */
function makeFilmTexture(img, idx, total) {
  const W = 560, H = 700;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');

  // 胶片黑底
  g.fillStyle = '#08080b';
  roundRect(g, 0, 0, W, H, 16);
  g.fill();
  g.fillStyle = '#050507';
  g.fillRect(0, 0, W, 58);
  g.fillRect(0, H - 58, W, 58);

  // 齿孔
  for (let x = 14; x < W - 20; x += 38) {
    g.fillStyle = '#1c1c23';
    roundRect(g, x, 14, 22, 30, 4);
    g.fill();
    roundRect(g, x, H - 44, 22, 30, 4);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.06)';
    roundRect(g, x + 2, 16, 18, 6, 3);
    g.fill();
    roundRect(g, x + 2, H - 42, 18, 6, 3);
    g.fill();
  }

  // 照片
  const px = 26, py = 70, pw = W - 52, ph = H - 140;
  g.fillStyle = '#101015';
  g.fillRect(px, py, pw, ph);
  if (img) {
    try { drawCover(g, img, px, py, pw, ph); } catch (e) { /* ignore */ }
  }
  // 照片内描边
  g.strokeStyle = 'rgba(255,255,255,0.16)';
  g.lineWidth = 2;
  g.strokeRect(px + 1, py + 1, pw - 2, ph - 2);

  // 片号角标
  const no = String(idx + 1).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
  g.font = '700 13px Arial, sans-serif';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const tw = g.measureText(no).width;
  g.fillStyle = 'rgba(4,4,8,0.62)';
  roundRect(g, px + 12, py + ph - 34, tw + 18, 22, 11);
  g.fill();
  g.fillStyle = 'rgba(246,225,178,0.9)';
  g.fillText(no, px + 21, py + ph - 23);

  // 胶卷边标
  g.font = '700 11px Arial, sans-serif';
  g.fillStyle = 'rgba(232,201,138,0.55)';
  g.textAlign = 'right';
  g.fillText('KODAK 2027 · 35mm SAFETY FILM', W - 14, H - 29);
  g.textAlign = 'left';
  g.fillText('2026 MEMORY', 14, 29);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

async function rebuildFilmWall(resetFront = true) {
  for (const f of frames) {
    filmGroup.remove(f.mesh);
    f.mesh.geometry.dispose();
    f.mat.dispose();
    f.tex.dispose();
  }
  frames = [];
  anglesList = [];
  const srcs = state.photos;
  const N = srcs.length;
  if (!N) return;
  filmSpacing = TAU / N;
  const imgs = await Promise.all(srcs.map((src) => loadImage(src).catch(() => null)));
  for (let i = 0; i < N; i++) {
    const tex = makeFilmTexture(imgs[i], i, N);
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0, toneMapped: false, depthWrite: false, side: THREE.FrontSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W, FRAME_H), mat);
    const angle = i * filmSpacing;
    mesh.position.set(Math.sin(angle) * RING_R, FRAME_Y, Math.cos(angle) * RING_R);
    mesh.rotation.y = angle;
    mesh.visible = false;
    filmGroup.add(mesh);
    frames.push({ mesh, mat, tex, angle, index: i });
    anglesList.push(angle);
  }
  if (resetFront) {
    frontIndex = Math.min(frontIndex, N - 1);
    filmTargetRot = nearestRep(-anglesList[frontIndex], filmRot);
  }
}

function goFront(i) {
  if (!frames.length) return;
  frontIndex = ((i % frames.length) + frames.length) % frames.length;
  filmTargetRot = nearestRep(-anglesList[frontIndex], filmTargetRot);
}
function snapToNearest() {
  if (!anglesList.length) return;
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < anglesList.length; i++) {
    const diff = Math.abs(wrapAngle(filmRot - (-anglesList[i])));
    if (diff < bestD) { bestD = diff; best = i; }
  }
  frontIndex = best;
  filmTargetRot = nearestRep(-anglesList[best], filmRot);
}

function updateFilm(dt) {
  filmOpenT += ((filmOpen ? 1 : 0) - filmOpenT) * Math.min(1, dt * 4.5);
  filmGroup.visible = filmOpenT > 0.01;
  if (!filmGroup.visible) return;

  filmRot += (filmTargetRot - filmRot) * (1 - Math.exp(-dt * 5.5));
  filmGroup.rotation.y = filmRot;
  filmGroup.scale.setScalar(0.82 + 0.18 * filmOpenT);

  for (const f of frames) {
    const rel = wrapAngle(f.angle + filmRot);
    const facing = Math.max(0, Math.cos(rel));
    const boost = Math.pow(facing, 10);
    f.mesh.scale.setScalar(0.9 + 0.24 * boost);
    f.mesh.position.y = FRAME_Y + 0.12 * boost;
    f.mat.opacity = filmOpenT * (0.26 + 0.74 * Math.max(0, Math.cos(rel * 0.8)));
    f.mesh.visible = Math.abs(rel) < 1.95;
  }

  // 自动放映
  const now = performance.now();
  if (filmOpen && !dragging && !lightboxOpen && now - lastInteract > 4800) {
    autoTimer += dt;
    if (autoTimer > 3.4) {
      autoTimer = 0;
      if (frames.length > 1) goFront(frontIndex + 1);
      lastInteract = now - 3600;
    }
  } else {
    autoTimer = 0;
  }
}

/* ---------------- 占位胶片（默认 8 张） ---------------- */
const PLACEHOLDER_LABELS = ['春', '夏', '秋', '冬', '烟火', '山海', '笑声', '我们'];
const PLACEHOLDER_PALETTES = [
  ['#14254d', '#4b6fd6', '#ffd9a0'],
  ['#0f3a3c', '#2aa8a0', '#ffe2a8'],
  ['#3b1d0f', '#d1793a', '#ffe0b0'],
  ['#101a3a', '#5a7bd8', '#dff1ff'],
  ['#2a1030', '#b64fa8', '#ffd27a'],
  ['#0b2a44', '#3a86c8', '#ffdca8'],
  ['#30170f', '#c05a3e', '#ffdfae'],
  ['#1b1636', '#7a63d8', '#ffe6c0'],
];
function hexA(hex, a) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
function makePlaceholder(i) {
  const c = document.createElement('canvas');
  c.width = 800; c.height = 900;
  const g = c.getContext('2d');
  const [c1, c2, c3] = PLACEHOLDER_PALETTES[i % PLACEHOLDER_PALETTES.length];
  const grad = g.createLinearGradient(0, 0, 800, 900);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  g.fillStyle = grad;
  g.fillRect(0, 0, 800, 900);
  for (let k = 0; k < 5; k++) {
    const x = 100 + Math.random() * 600;
    const y = 100 + Math.random() * 700;
    const r = 90 + Math.random() * 210;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, hexA(c3, 0.28));
    rg.addColorStop(1, hexA(c3, 0));
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.fillStyle = 'rgba(255,255,255,0.8)';
  for (let k = 0; k < 70; k++) {
    const x = Math.random() * 800;
    const y = Math.random() * 900;
    const s = Math.random() * 1.8 + 0.4;
    g.beginPath();
    g.arc(x, y, s, 0, TAU);
    g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 300px "Songti SC", "Noto Serif SC", Georgia, serif';
  g.fillText(PLACEHOLDER_LABELS[i % PLACEHOLDER_LABELS.length], 400, 425);
  g.font = '600 32px Arial, sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.72)';
  g.fillText('2 0 2 6  ·  M E M O R Y', 400, 640);
  g.font = '400 24px "PingFang SC", "Microsoft YaHei", sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.66)';
  g.fillText('点右上角「名字 / 祝福」换成你的合照', 400, 722);
  return c.toDataURL('image/jpeg', 0.86);
}
function makeDefaultPhotos() {
  const out = [];
  for (let i = 0; i < 8; i++) out.push(makePlaceholder(i));
  return out;
}

/* ---------------- 交互状态 ---------------- */
let exploded = false;   // 粒子是否炸成星云
let nameShow = false;   // 是否用粒子拼名字
let nameCur = 0;
let scatterCur = 0;
let dragging = false;
let dragDist = 0;
let dragLastX = 0;
let pointerStart = null;
let mouseNX = 0;
let mouseNY = 0;
let ambientTimer = 1.2;

const raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

function pickFrame(clientX, clientY) {
  if (!frames.length) return null;
  const rect = renderer.domElement.getBoundingClientRect();
  _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(_ndc, camera);
  const hits = raycaster.intersectObjects(frames.map((f) => f.mesh), false);
  if (hits.length) {
    const hit = frames.find((f) => f.mesh === hits[0].object);
    if (hit) return hit;
  }
  return null;
}

function updateHint() {
  if (filmOpen) {
    els.hint.innerHTML = '拖动 · 旋转胶片环幕　｜　点击照片 · 放大看　｜　Esc · 回到星环';
  } else if (nameShow) {
    els.hint.innerHTML = '夜空正在拼出「' + escapeHtml(state.name) + '」　｜　按 <kbd>T</kbd> 回到 2027　｜　点击星环 · 展开胶片墙';
  } else {
    els.hint.innerHTML = '点击星环 · 炸开星云与胶片墙　｜　按 <kbd>T</kbd> · 夜空拼名字　｜　拖动胶片环幕旋转';
  }
}

function openFilm() {
  if (filmOpen) return;
  filmOpen = true;
  exploded = true;
  if (nameShow) {
    nameShow = false;
  }
  lastInteract = performance.now();
  autoTimer = 0;
  spawnBurst();
  els.btnFilm.textContent = '✦ 回星环';
  renderer.domElement.classList.add('is-film');
  updateHint();
}
function closeFilm() {
  if (!filmOpen) return;
  filmOpen = false;
  exploded = false;
  lastInteract = performance.now();
  els.btnFilm.textContent = '🎞 胶片墙';
  renderer.domElement.classList.remove('is-film');
  updateHint();
}
function toggleName() {
  nameShow = !nameShow;
  if (nameShow) {
    if (filmOpen) closeFilm();
    exploded = false;
    spawnFirework(new THREE.Vector3((Math.random() - 0.5) * 6, CENTER_Y + 4.5 + Math.random() * 2, -2), { count: 300, speed: 4.2, life: 1.6 });
    toast('夜空正在拼出「' + state.name + '」', 1800);
  }
  updateHint();
}

function openLightbox(idx) {
  const src = state.photos[idx];
  if (!src) return;
  els.lightboxImg.src = src;
  els.lightbox.hidden = false;
  lightboxOpen = true;
}
function closeLightbox() {
  els.lightbox.hidden = true;
  els.lightboxImg.removeAttribute('src');
  lightboxOpen = false;
  lastInteract = performance.now();
}

/* ---------------- 指针 / 滚轮 / 键盘 ---------------- */
const dom = renderer.domElement;
dom.style.touchAction = 'none';

dom.addEventListener('pointerdown', (e) => {
  pointerStart = { x: e.clientX, y: e.clientY, id: e.pointerId };
  dragDist = 0;
  dragLastX = e.clientX;
  dragging = filmOpen && !lightboxOpen;
  if (filmOpen) {
    filmTargetRot = filmRot;
    lastInteract = performance.now();
    autoTimer = 0;
  }
});

window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    mouseNX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseNY = (e.clientY / window.innerHeight) * 2 - 1;
  }
  if (!pointerStart || e.pointerId !== pointerStart.id) return;
  const dxTotal = e.clientX - pointerStart.x;
  const dyTotal = e.clientY - pointerStart.y;
  dragDist = Math.max(dragDist, Math.hypot(dxTotal, dyTotal));
  if (filmOpen && dragging) {
    const dx = e.clientX - dragLastX;
    dragLastX = e.clientX;
    filmRot += dx * 0.0055;
    filmTargetRot = filmRot;
    lastInteract = performance.now();
    autoTimer = 0;
  }
});

function endPointer(e, canceled) {
  if (!pointerStart || e.pointerId !== pointerStart.id) return;
  const wasStart = pointerStart;
  pointerStart = null;
  const moved = dragDist;
  if (filmOpen) {
    if (dragging) {
      dragging = false;
      if (!canceled && moved < 6) {
        const f = pickFrame(e.clientX, e.clientY);
        if (f) openLightbox(f.index);
      } else if (!canceled) {
        snapToNearest();
      }
    }
    lastInteract = performance.now();
    autoTimer = 0;
  } else if (!canceled && moved < 8) {
    // 点星环：炸开星云 + 展开胶片墙
    openFilm();
  }
  void wasStart;
}
window.addEventListener('pointerup', (e) => endPointer(e, false));
window.addEventListener('pointercancel', (e) => endPointer(e, true));

window.addEventListener('wheel', (e) => {
  if (!filmOpen || lightboxOpen || !els.modal.hidden) return;
  e.preventDefault();
  goFront(frontIndex + (e.deltaY > 0 ? 1 : -1));
  lastInteract = performance.now();
  autoTimer = 0;
}, { passive: false });

window.addEventListener('keydown', (e) => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    if (e.key === 'Escape') els.modal.hidden = true;
    if (e.key === 'Enter') saveModal();
    return;
  }
  if (e.key === 't' || e.key === 'T') {
    e.preventDefault();
    if (!els.modal.hidden) return;
    toggleName();
  } else if (e.key === 'Escape') {
    if (!els.lightbox.hidden) closeLightbox();
    else if (!els.modal.hidden) els.modal.hidden = true;
    else if (filmOpen) closeFilm();
    else if (nameShow) toggleName();
  } else if (e.key === 'r' || e.key === 'R') {
    closeLightbox();
    if (filmOpen) closeFilm();
    if (nameShow) toggleName();
  }
});

/* ---------------- 名字 / 祝福 / 照片 弹窗 ---------------- */
function updatePhotoUI() {
  els.photoCount.textContent = state.photos.length + ' / ' + MAX_PHOTOS;
}
function refreshTexts() {
  els.blessing.textContent = state.blessing ? '—— ' + state.blessing : '';
  updateHint();
}
function openModal() {
  els.inputName.value = state.name;
  els.inputBlessing.value = state.blessing;
  updatePhotoUI();
  els.modal.hidden = false;
  setTimeout(() => els.inputName.focus(), 30);
}
function saveModal() {
  state.name = els.inputName.value.trim().slice(0, 12) || '亲爱的';
  state.blessing = els.inputBlessing.value.trim().slice(0, 40) || '愿新的一年，所有星光都奔你而来';
  persist();
  refreshTexts();
  rebuildNameTarget();
  els.modal.hidden = true;
  toast('已保存 ✦ 按 T 可看夜空拼名字');
}
function rebuildNameTarget() {
  const arr = buildNameTarget(state.name);
  const attr = pGeo.getAttribute('aName');
  attr.array.set(arr);
  attr.needsUpdate = true;
}
function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const maxSide = 1000;
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

els.btnFilm.addEventListener('click', () => (filmOpen ? closeFilm() : openFilm()));
els.btnEdit.addEventListener('click', openModal);
els.modalClose.addEventListener('click', () => { els.modal.hidden = true; });
els.modalCancel.addEventListener('click', () => { els.modal.hidden = true; });
els.modalSave.addEventListener('click', saveModal);
els.modal.addEventListener('pointerdown', (e) => { if (e.target === els.modal) els.modal.hidden = true; });
els.lightbox.addEventListener('click', (e) => { if (e.target === els.lightbox || e.target === els.lightboxImg) closeLightbox(); });
els.lightboxClose.addEventListener('click', closeLightbox);

els.inputPhotos.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []);
  e.target.value = '';
  if (!files.length) return;
  const remain = MAX_PHOTOS - state.photos.length;
  if (remain <= 0) { toast('最多 24 张胶片，先「恢复默认胶片」或减少照片'); return; }
  const take = files.slice(0, remain);
  toast('正在把照片洗成 35mm 胶片…', 2600);
  const urls = [];
  for (const f of take) {
    try { urls.push(await fileToDataURL(f)); } catch (err) { /* 跳过无法读取的文件 */ }
  }
  if (!urls.length) { toast('这些文件读不出来，换图片试试'); return; }
  state.photos = state.photos.concat(urls).slice(0, MAX_PHOTOS);
  await rebuildFilmWall(true);
  updatePhotoUI();
  toast('已加入 ' + urls.length + ' 张胶片，共 ' + state.photos.length + ' 张 ✦');
});

els.btnPhotosReset.addEventListener('click', async () => {
  state.photos = makeDefaultPhotos();
  frontIndex = 0;
  await rebuildFilmWall(true);
  updatePhotoUI();
  toast('已恢复默认胶片');
});

/* ---------------- 国风配乐（Web Audio 现场合成） ---------------- */
const NOTE = {
  C3: 130.81, D3: 146.83, E3: 164.81, 'F#3': 185.0, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, 'F#4': 369.99, A4: 440.0, B4: 493.88,
  D5: 587.33, E5: 659.25, 'F#5': 739.99, A5: 880.0, B5: 987.77, D6: 1174.66, E6: 1318.51,
};
const MELODY = [
  'D5', 'A4', 'B4', 'A4', 'F#4', 'A4', 'B4', 'D5',
  'E5', 'D5', 'B4', 'A4', 'F#4', 'E4', 'F#4', 'A4',
  'D5', 'E5', 'F#5', 'A5', 'F#5', 'E5', 'D5', 'B4',
  'A4', 'B4', 'D5', 'E5', 'D5', 'B4', 'A4', 'F#4',
  'B4', 'D5', 'E5', 'F#5', 'A5', 'F#5', 'E5', 'D5',
  'B4', 'A4', 'F#4', 'E4', 'F#4', 'A4', 'B4', 'D5',
  'E5', 'D5', 'B4', 'D5', 'E5', 'F#5', 'E5', 'D5',
  'B4', 'A4', 'F#4', 'E4', 'D4', null, null, null,
];
const PAD_ROOTS = ['D3', 'D3', 'B3', 'A3', 'B3', 'A3', 'D3', 'D3'];
const EIGHTH = 60 / 76 / 2;

const Music = { ctx: null, master: null, on: false, timer: 0, nextNoteTime: 0, step: 0 };

function musicPluck(freq, time, gain = 0.16) {
  const ctx = Music.ctx;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  const osc2 = ctx.createOscillator();
  osc2.type = 'sawtooth';
  osc2.frequency.setValueAtTime(freq * 2.003, time);
  const g2 = ctx.createGain();
  g2.gain.value = 0.1;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(5200, freq * 6), time);
  lp.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.5), time + 0.5);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(gain, time + 0.014);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 1.65);
  osc.connect(lp);
  osc2.connect(g2);
  g2.connect(lp);
  lp.connect(g);
  g.connect(Music.master);
  osc.start(time);
  osc2.start(time);
  osc.stop(time + 1.8);
  osc2.stop(time + 1.8);
}
function musicPad(freq, time, dur) {
  const ctx = Music.ctx;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, time);
  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 1.5, time);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(0.075, time + 0.9);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.6);
  const g2 = ctx.createGain();
  g2.gain.value = 0.3;
  osc.connect(g);
  osc2.connect(g2);
  g2.connect(g);
  g.connect(Music.master);
  osc.start(time);
  osc2.start(time);
  osc.stop(time + dur + 0.9);
  osc2.stop(time + dur + 0.9);
}
function musicBell(freq, time, gain = 0.035) {
  const ctx = Music.ctx;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, time);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(gain, time + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 2.4);
  osc.connect(g);
  g.connect(Music.master);
  osc.start(time);
  osc.stop(time + 2.5);
}
function scheduleMusic() {
  const ctx = Music.ctx;
  if (!ctx || !Music.on) return;
  while (Music.nextNoteTime < ctx.currentTime + 0.28) {
    const step = Music.step;
    const t = Math.max(Music.nextNoteTime, ctx.currentTime + 0.02);
    const name = MELODY[step % MELODY.length];
    if (name) musicPluck(NOTE[name], t, step % 8 === 0 ? 0.19 : 0.13);
    if (step % 8 === 0) {
      const bar = Math.floor(step / 8) % PAD_ROOTS.length;
      musicPad(NOTE[PAD_ROOTS[bar]], t, EIGHTH * 8);
    }
    if (step % 8 === 4) musicBell(NOTE.D6 * (Math.random() < 0.5 ? 1 : 0.84), t, 0.032);
    if (step % 16 === 12) musicBell(NOTE.A5, t, 0.028);
    Music.step++;
    Music.nextNoteTime += EIGHTH;
  }
}
function startMusic() {
  if (Music.on) return;
  if (!Music.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { toast('当前浏览器不支持 Web Audio'); return; }
    Music.ctx = new AC();
    Music.master = Music.ctx.createGain();
    Music.master.gain.value = 0.0001;
    Music.master.connect(Music.ctx.destination);
  }
  Music.ctx.resume();
  const now = Music.ctx.currentTime;
  Music.master.gain.cancelScheduledValues(now);
  Music.master.gain.setValueAtTime(Math.max(0.0001, Music.master.gain.value), now);
  Music.master.gain.exponentialRampToValueAtTime(0.85, now + 1.0);
  Music.on = true;
  Music.nextNoteTime = now + 0.15;
  Music.step = 0;
  if (!Music.timer) Music.timer = window.setInterval(scheduleMusic, 80);
  els.btnMusic.textContent = '♫ 配乐 · 开';
  els.btnMusic.classList.add('is-on');
}
function stopMusic() {
  if (!Music.ctx || !Music.on) return;
  Music.on = false;
  const now = Music.ctx.currentTime;
  Music.master.gain.cancelScheduledValues(now);
  Music.master.gain.setValueAtTime(Math.max(0.0001, Music.master.gain.value), now);
  Music.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
  clearInterval(Music.timer);
  Music.timer = 0;
  els.btnMusic.textContent = '♫ 配乐';
  els.btnMusic.classList.remove('is-on');
}
els.btnMusic.addEventListener('click', () => {
  if (Music.on) { stopMusic(); toast('配乐已关'); }
  else { startMusic(); toast('国风配乐 · 开'); }
});

/* ---------------- 一键另存离线 HTML ---------------- */
async function buildStandalone() {
  const [html, css, app, three] = await Promise.all([
    fetch('./index.html').then((r) => { if (!r.ok) throw new Error('index.html ' + r.status); return r.text(); }),
    fetch('./styles.css').then((r) => { if (!r.ok) throw new Error('styles.css ' + r.status); return r.text(); }),
    fetch('./app.js').then((r) => { if (!r.ok) throw new Error('app.js ' + r.status); return r.text(); }),
    fetch('./vendor/three/three.module.js').then((r) => { if (!r.ok) throw new Error('three.module.js ' + r.status); return r.text(); }),
  ]);
  // 把 three 的 export 改成 const THREE = { ... }，让整个页面成为真正的单文件模块
  const threeInline = three.replace(/export\s*\{([^}]*)\}\s*;?\s*$/, 'const THREE = { $1 };');
  if (threeInline === three) throw new Error('three 源码结构不符，无法内联');
  const appInline = app.replace(/^\s*import\s*\*\s*as\s+THREE\s+from\s+['"][^'"]+['"];?\s*$/m, '');
  if (appInline === app) throw new Error('app.js 里未找到 THREE import');
  const embedState = JSON.stringify({
    name: state.name,
    blessing: state.blessing,
    photos: state.photos,
  }).replace(/</g, '\\u003c');

  const openTag = '<' + 'script type="module">';
  const closeTag = '<' + '/script>';
  const inlineScript = [
    openTag,
    threeInline,
    'window.__NY2027_EMBED__ = ' + embedState + ';',
    '(async () => {',
    appInline,
    '})();',
    closeTag,
  ].join('\n');

  let out = html.replace(/<link[^>]+href=["']\.\/styles\.css["'][^>]*>/i, () => '<style>\n' + css + '\n</style>');
  if (out === html) throw new Error('未找到 styles.css 引用');
  const before = out;
  out = out.replace(/<script[^>]+src=["']\.\/app\.js["'][^>]*>\s*<\s*\/script>/i, () => inlineScript);
  if (out === before) throw new Error('未找到 app.js 引用');
  return out;
}

els.btnExport.addEventListener('click', async () => {
  try {
    toast('正在打包离线网页…', 5000);
    const html = await buildStandalone();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '2027-时间星环.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    toast('已另存离线 HTML：断网双击就能看 ✦', 3400);
  } catch (err) {
    console.error(err);
    toast(IS_EMBED ? '当前已是离线单文件版，无需再次保存' : '导出失败：' + ((err && err.message) || err), 3200);
  }
});

/* ---------------- 倒计时 & 零点 ---------------- */
const TARGET_2027 = new Date(2027, 0, 1, 0, 0, 0);
let midnightFired = false;
function pad2(n) { return String(n).padStart(2, '0'); }
function updateCountdown() {
  const diff = TARGET_2027.getTime() - Date.now();
  if (diff > 0) {
    const s = Math.floor(diff / 1000);
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    els.countdown.textContent = d > 0
      ? '距 2027 还有 ' + d + ' 天 ' + pad2(h) + ':' + pad2(m) + ':' + pad2(sec)
      : '距 2027 还有 ' + pad2(h) + ':' + pad2(m) + ':' + pad2(sec);
  } else {
    els.countdown.textContent = '2027 新年快乐 ✦';
    if (!midnightFired) {
      midnightFired = true;
      toast('2027 新年快乐 ✦', 5000);
      for (let i = 0; i < 8; i++) {
        setTimeout(() => {
          const a = Math.random() * TAU;
          spawnFirework(
            new THREE.Vector3(Math.cos(a) * (4 + Math.random() * 7), 2 + Math.random() * 6, -3 + Math.random() * 2),
            { count: 420, speed: 5 + Math.random() * 3, life: 2 + Math.random() * 0.8 }
          );
        }, i * 220);
      }
    }
  }
}

/* ---------------- 尺寸自适应 ---------------- */
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camBaseZ = 18 * Math.max(1, Math.min(1.6, 1.1 / camera.aspect));
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  pUniforms.uDpr.value = renderer.getPixelRatio();
}
window.addEventListener('resize', onResize);
onResize();

/* ---------------- 主循环 ---------------- */
const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  pUniforms.uTime.value = elapsed;
  nameCur += ((nameShow ? 1 : 0) - nameCur) * Math.min(1, dt * 3.6);
  scatterCur += ((exploded ? 1 : 0) - scatterCur) * Math.min(1, dt * 3.8);
  pUniforms.uName.value = nameCur;
  pUniforms.uScatter.value = scatterCur;
  pUniforms.uOpacity.value = 1 - 0.5 * scatterCur;
  pUniforms.uSize.value = 1 - 0.36 * scatterCur;

  particleGroup.rotation.y = Math.sin(elapsed * 0.22) * (0.15 * (1 - scatterCur * 0.55));
  particleGroup.rotation.x = Math.sin(elapsed * 0.17) * 0.04;
  particleGroup.position.y = Math.sin(elapsed * 0.5) * 0.06;

  starsGroup.rotation.y = elapsed * 0.004;
  backdrop.material.opacity = 0.85 + Math.sin(elapsed * 0.6) * 0.15;

  // 环境烟花
  ambientTimer -= dt;
  if (ambientTimer <= 0) {
    ambientTimer = (exploded ? 2.0 : 2.8) + Math.random() * 2.6;
    spawnAmbientFirework();
  }
  updateFireworks(dt);
  updateFilm(dt);

  // 相机轻微视差
  const k = Math.min(1, dt * 2.4);
  camera.position.x += (mouseNX * 1.0 - camera.position.x) * k;
  camera.position.y += (1.0 - mouseNY * 0.5 - camera.position.y) * k;
  camera.position.z += (camBaseZ + filmOpenT * 1.7 - camera.position.z) * Math.min(1, dt * 3);
  camera.lookAt(camTarget);

  // 选择性辉光：先画粒子/烟花/星空（加法发光层），清深度后再画胶片墙（不被辉光冲白）
  renderer.clear();
  renderer.render(sceneBack, camera);
  renderer.clearDepth();
  renderer.render(sceneFront, camera);
}

/* ---------------- 启动 ---------------- */
async function boot() {
  if (EMBED && Array.isArray(EMBED.photos) && EMBED.photos.length) {
    state.photos = EMBED.photos.slice(0, MAX_PHOTOS);
  } else {
    state.photos = makeDefaultPhotos();
  }
  refreshTexts();
  updatePhotoUI();
  updateCountdown();
  window.setInterval(updateCountdown, 1000);
  await rebuildFilmWall(true);
  filmOpenT = 0;
  animate();
}

boot().catch((err) => {
  console.error(err);
  toast('加载出错：' + ((err && err.message) || err), 6000);
});

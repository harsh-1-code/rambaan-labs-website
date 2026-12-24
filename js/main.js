import * as THREE from 'three';

const $ = (sel) => document.querySelector(sel);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ============ SOUND (Web Audio, no audio files) ============ */
let actx = null, master = null, soundOn = true;

function audio() {
  if (!actx) {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    master = actx.createGain();
    master.gain.value = 0.18;
    master.connect(actx.destination);
  }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}

function tone({ type = 'sine', from = 880, to = null, dur = 0.08, vol = 0.4, at = 0 }) {
  if (!soundOn) return;
  const c = audio(), t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

const bootSound = () => {
  tone({ type: 'sawtooth', from: 60, to: 1400, dur: 1.1, vol: 0.5 });
  tone({ type: 'triangle', from: 220, to: 1760, dur: 0.6, vol: 0.25, at: 0.2 });
  tone({ type: 'square', from: 1200, dur: 0.05, vol: 0.2, at: 1.1 });
};
const hoverSound = () => tone({ type: 'sine', from: 1320, to: 1760, dur: 0.05, vol: 0.12 });
const clickSound = () => tone({ type: 'square', from: 520, to: 260, dur: 0.09, vol: 0.18 });

/* ============ WEBGL BACKGROUND ============ */
const canvas = $('#bg');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
camera.position.z = 6;

// Particle field, blue and orange
const COUNT = 1800;
const pGeo = new THREE.BufferGeometry();
const pos = new Float32Array(COUNT * 3);
const col = new Float32Array(COUNT * 3);
const cBlue = new THREE.Color('#0a5bff');
const cOrange = new THREE.Color('#ff9d12');
const cWhite = new THREE.Color('#dfe9ff');
for (let i = 0; i < COUNT; i++) {
  pos.set([(Math.random() - 0.5) * 24, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 14 - 3], i * 3);
  const r = Math.random();
  const c = r < 0.6 ? cBlue : r < 0.85 ? cWhite : cOrange;
  col.set([c.r, c.g, c.b], i * 3);
}
pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
const points = new THREE.Points(pGeo, new THREE.PointsMaterial({
  size: 0.035, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false,
}));
scene.add(points);

// Hero object: wireframe core inside an orange ring
const group = new THREE.Group();
const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.5, 1),
  new THREE.MeshBasicMaterial({ color: cBlue, wireframe: true, transparent: true, opacity: 0.45 })
);
const innerCore = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.55, 0),
  new THREE.MeshBasicMaterial({ color: cOrange, wireframe: true })
);
const ring = new THREE.Mesh(
  new THREE.TorusGeometry(2.4, 0.012, 8, 220),
  new THREE.MeshBasicMaterial({ color: cOrange, transparent: true, opacity: 0.8 })
);
const ring2 = new THREE.Mesh(
  new THREE.TorusGeometry(2.9, 0.006, 8, 220),
  new THREE.MeshBasicMaterial({ color: cBlue, transparent: true, opacity: 0.6 })
);
ring.rotation.x = Math.PI / 2.4;
ring2.rotation.y = Math.PI / 3;
group.add(core, innerCore, ring, ring2);
scene.add(group);

// Distant planet with a glow rim (solar-system feel from the reference)
const planet = new THREE.Group();
planet.position.set(7, -3.4, -9);
planet.add(new THREE.Mesh(new THREE.SphereGeometry(3, 48, 48), new THREE.MeshBasicMaterial({ color: 0x0a2350 })));
planet.add(new THREE.Mesh(new THREE.SphereGeometry(3.25, 48, 48), new THREE.MeshBasicMaterial({
  color: 0x3d86ff, side: THREE.BackSide, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false,
})));
planet.add(new THREE.Mesh(new THREE.SphereGeometry(3.02, 24, 16), new THREE.MeshBasicMaterial({
  color: 0x0a5bff, wireframe: true, transparent: true, opacity: 0.12,
})));
scene.add(planet);

const mouse = { x: 0, y: 0 };
let scrollY = 0;

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  group.position.set(w > 860 ? 2.7 : 0, w > 860 ? 0 : -1.6, 0);
  group.scale.setScalar(w > 860 ? 1 : 0.7);
}
addEventListener('resize', resize);
resize();

addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = (e.clientY / innerHeight) * 2 - 1;
  const glow = document.querySelector('.cursor-glow');
  glow.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
});
const clock = new THREE.Clock();
function frame() {
  const t = clock.getElapsedTime();
  const speed = reduceMotion ? 0.3 : 1;
  core.rotation.y = t * 0.2 * speed + mouse.x * 0.6;
  core.rotation.x = t * 0.1 * speed + mouse.y * 0.4;
  innerCore.rotation.y = -t * 0.5 * speed;
  ring.rotation.z = t * 0.3 * speed;
  ring2.rotation.x = t * 0.15 * speed;
  points.rotation.y = t * 0.02 * speed;
  planet.rotation.y = t * 0.05 * speed;

  const targetY = -scrollY * 0.0015 - mouse.y * 0.3;
  camera.position.x += (mouse.x * 0.4 - camera.position.x) * 0.05;
  camera.position.y += (targetY - camera.position.y) * 0.05;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });


/* ============ CINEMATIC INTRO: sun → arrow → impact → reveal → site ============ */
const intro = $('#intro');
const enterBtn = $('#enter');
const skipBtn = $('#skip');
const flashEl = intro.querySelector('.flash');
// Timeline in seconds (slow-motion and acceleration are applied to this clock)
const TL = { LOGO: 1.6, CHARGE: 3.2, LAUNCH: 4.6, IMPACT: 5.6, COVER: 6.4, COVER_OUT: 6.9, REVEAL: 7.1, END: 9.2 };
let introDone = false, introRunning = false, tl = 0, impacted = false, shake = 0, lastNow = 0, morphStarted = false;
const fired = {};
const once = (key, fn) => { if (!fired[key]) { fired[key] = true; fn(); } };
const ease = (x) => x * x * (3 - 2 * x);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const expoOut = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));

const introR = new THREE.WebGLRenderer({ canvas: $('#intro3d'), antialias: true, alpha: true });
introR.setPixelRatio(Math.min(devicePixelRatio, 2));
const introS = new THREE.Scene();
const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
keyLight.position.set(-2, 3, 4);
introS.add(keyLight, new THREE.AmbientLight(0xffffff, 0.6));
const introC = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
introC.position.z = 13;
const stage = new THREE.Group();
stage.position.y = 0.1;
introS.add(stage);
function sizeIntro() {
  introR.setSize(innerWidth, innerHeight, false);
  introC.aspect = innerWidth / innerHeight;
  introC.updateProjectionMatrix();
  stage.scale.setScalar(introC.aspect < 1 ? 0.55 : 1); // fit narrow screens
}
sizeIntro();
addEventListener('resize', sizeIntro);

// Starfield
const starPos = new Float32Array(900 * 3);
for (let i = 0; i < 900; i++) starPos.set([(Math.random() - 0.5) * 34, (Math.random() - 0.5) * 24, -4 - Math.random() * 8], i * 3);
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
introS.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdfe9ff, size: 0.04, transparent: true, opacity: 0.7, depthWrite: false })));

function softTex(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
const dotCv = document.createElement('canvas');
dotCv.width = dotCv.height = 64;
const dotCtx = dotCv.getContext('2d');
const dotGrad = dotCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
dotGrad.addColorStop(0, 'rgba(255,255,255,1)');
dotGrad.addColorStop(0.45, 'rgba(255,255,255,0.85)');
dotGrad.addColorStop(1, 'rgba(255,255,255,0)');
dotCtx.fillStyle = dotGrad;
dotCtx.fillRect(0, 0, 64, 64);
const dotTex = new THREE.CanvasTexture(dotCv);

// ---- Layout constants (world units) ----
const LW = 11, LH = LW * 1024 / 1536;
const ARROW_Y = -(0.464 - 0.5) * LH;
const ARROW_HALF = (0.763 - 0.238) * LW / 2;
const SUN = new THREE.Vector3(6.4, 0, 0);          // left limb of the sun = arrow hit point
const SUN_C = new THREE.Vector3(10.9, 0, 0), SUN_BIG = 4.5;

// ---- Logo: hidden until the sequence starts ----
const logoGroup = new THREE.Group();
logoGroup.visible = false;
stage.add(logoGroup);
let scanBand = null;
const logoImg = new Image();
logoImg.src = 'assets/logo.png';
logoImg.onload = buildLogo;

let ARROW_X0 = 0; // where the logo's arrow sits after the emblem is re-centred
function buildLogo() {
  const W0 = logoImg.naturalWidth, H0 = logoImg.naturalHeight;
  const src = document.createElement('canvas');
  src.width = W0; src.height = H0;
  const sx = src.getContext('2d');
  sx.drawImage(logoImg, 0, 0);
  const d = sx.getImageData(0, 0, W0, H0).data;

  // Split into bow (orange, minus the flying arrow) and R (blue/white) at full resolution
  const bowC = document.createElement('canvas'), rC = document.createElement('canvas');
  bowC.width = rC.width = W0; bowC.height = rC.height = H0;
  const bowD = bowC.getContext('2d').createImageData(W0, H0), rD = rC.getContext('2d').createImageData(W0, H0);
  const box = () => ({ x0: W0, x1: 0, y0: H0, y1: 0 });
  const bb = box(), rb = box();
  const grow = (bx, x, y) => { bx.x0 = Math.min(bx.x0, x); bx.x1 = Math.max(bx.x1, x); bx.y0 = Math.min(bx.y0, y); bx.y1 = Math.max(bx.y1, y); };
  for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
    const i = (y * W0 + x) * 4;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (Math.max(r, g, b) < 60) continue;            // black background
    const u = x / W0, v = y / H0;
    const isOrange = r > 150 && b < 110 && r - b > 100;
    if (isOrange && v > 0.40 && v < 0.53 && u > 0.22 && u < 0.78) continue; // the arrow flies separately
    const lum = Math.max(r, g, b) / 255;
    const inTilak = u > 0.33 && u < 0.58 && v > 0.12 && v < 0.45;
    const bow = isOrange && !inTilak;
    let nr = r, ng = g, nb = b;
    if (bow) { const q = 0.55 + 0.45 * lum; nr = 214 * q; ng = 158 * q; nb = 70 * q; }                              // bow: solid orange
    else if (inTilak && isOrange) { nr = 190; ng = 120; nb = 50; }                    // tilak centre: orange
    else if (inTilak && Math.min(r, g, b) > 170) { nr = 240; ng = 222; nb = 180; }    // tilak feathers: gold
    else if (!isOrange && b > r + 60) { nr = 12 + 20 * lum; ng = 45 + 60 * lum; nb = 150 + 80 * lum; } // R: electric blue
    const out = bow ? bowD : rD, bx = bow ? bb : rb;
    out.data.set([nr, ng, nb, 255], i);
    grow(bx, x, y);
  }
  bowC.getContext('2d').putImageData(bowD, 0, 0);
  rC.getContext('2d').putImageData(rD, 0, 0);

  // Bow scaled to the R's height, then the whole emblem centred left-right
  const bw = bb.x1 - bb.x0, bh = bb.y1 - bb.y0, rh = rb.y1 - rb.y0;
  const k = rh / bh;
  const bcx = (bb.x0 + bb.x1) / 2, bcy = (bb.y0 + bb.y1) / 2;
  const minX = Math.min(bcx + (bb.x0 - bcx) * k, rb.x0), maxX = Math.max(bcx + (bb.x1 - bcx) * k, rb.x1);
  const shiftPx = W0 / 2 - (minX + maxX) / 2;
  ARROW_X0 = (shiftPx / W0) * LW;
  arrowGroup.position.x = ARROW_X0;

  const F = document.createElement('canvas');
  F.width = W0; F.height = H0;
  const fx = F.getContext('2d');
  fx.drawImage(rC, shiftPx, 0);
  fx.drawImage(bowC, bcx * (1 - k) + shiftPx, bcy * (1 - k), W0 * k, H0 * k);

  // Depth map: blurred alpha mask, so edges get a smooth bevel
  const mask = document.createElement('canvas');
  mask.width = W0; mask.height = H0;
  const mctx = mask.getContext('2d');
  const fd = fx.getImageData(0, 0, W0, H0);
  const md = mctx.createImageData(W0, H0);
  for (let i = 0; i < fd.data.length; i += 4) {
    const on = fd.data[i + 3] > 20 ? 255 : 0;
    md.data[i] = md.data[i + 1] = md.data[i + 2] = on; md.data[i + 3] = 255;
  }
  mctx.putImageData(md, 0, 0);
  const depthC = document.createElement('canvas');
  depthC.width = W0; depthC.height = H0;
  const dctx2 = depthC.getContext('2d');
  dctx2.filter = 'blur(10px)';
  dctx2.drawImage(mask, 0, 0);

  // HD relief plane: colour texture + depth-driven bevel and metallic lighting
  const logoTex = new THREE.CanvasTexture(F);
  logoTex.colorSpace = THREE.SRGBColorSpace;
  const depthTex = new THREE.CanvasTexture(depthC);
  const reliefMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: logoTex }, depthMap: { value: depthTex }, uGlow: { value: 0 }, uTexel: { value: new THREE.Vector2(2 / W0, 2 / H0) } },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform sampler2D depthMap; varying vec2 vUv;
      void main() {
        vUv = uv;
        float dpt = texture2D(depthMap, uv).r;
        vec3 p = position; p.z += dpt * 0.7;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform sampler2D depthMap; uniform float uGlow; uniform vec2 uTexel; varying vec2 vUv;
      void main() {
        vec4 col = texture2D(map, vUv);
        if (col.a < 0.02) discard;
        float dx = texture2D(depthMap, vUv + vec2(uTexel.x * 3.0, 0.0)).r - texture2D(depthMap, vUv - vec2(uTexel.x * 3.0, 0.0)).r;
        float dy = texture2D(depthMap, vUv + vec2(0.0, uTexel.y * 3.0)).r - texture2D(depthMap, vUv - vec2(0.0, uTexel.y * 3.0)).r;
        vec3 n = normalize(vec3(-dx * 3.0, -dy * 3.0, 1.0));
        vec3 L = normalize(vec3(-0.4, 0.6, 0.8));
        float diff = max(dot(n, L), 0.0);
        float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 60.0);
        vec3 lit = col.rgb * (0.4 + 0.75 * diff) + vec3(1.0) * spec * 0.7;
        lit += vec3(0.04, 0.3, 1.0) * uGlow * 0.3;
        gl_FragColor = vec4(lit, col.a);
      }`,
  });
  const relief = new THREE.Mesh(new THREE.PlaneGeometry(LW, LH, 220, 160), reliefMat);
  logoGroup.add(relief);

  intro.classList.add('has3d');
}

// ---- The logo's arrow: bright core, diamond head, chevron fletching, glowing tip ----
const arrowGroup = new THREE.Group();
arrowGroup.position.set(0, ARROW_Y, 0.5);
const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, ARROW_HALF * 2 - 0.5, 8), new THREE.MeshStandardMaterial({ color: 0xc98a3a, metalness: 0.75, roughness: 0.3, emissive: 0x8a4a10, emissiveIntensity: 0.15 }));
shaft.rotation.z = Math.PI / 2;
const shaftCore = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, ARROW_HALF * 2 - 0.5, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
shaftCore.rotation.z = Math.PI / 2;
const headGeo = new THREE.ConeGeometry(0.16, 0.5, 4);
const head = new THREE.Mesh(headGeo, new THREE.MeshStandardMaterial({ color: 0xe0b070, metalness: 0.85, roughness: 0.25 }));
head.rotation.z = -Math.PI / 2;
head.position.x = ARROW_HALF - 0.25;
const chevron = new THREE.ShapeGeometry(new THREE.Shape([
  new THREE.Vector2(0, 0), new THREE.Vector2(-0.6, 0.32), new THREE.Vector2(-0.42, 0), new THREE.Vector2(-0.6, -0.32),
]));
const fletchMat = new THREE.MeshStandardMaterial({ color: 0xb7762e, metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide });
const fletchA = new THREE.Mesh(chevron, fletchMat);
const fletchB = new THREE.Mesh(chevron, fletchMat);
fletchB.rotation.y = Math.PI / 2;
fletchA.position.x = fletchB.position.x = -ARROW_HALF + 0.6;
const nock = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
nock.position.x = -ARROW_HALF + 0.02;
const tipGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: softTex([[0, 'rgba(255,240,190,1)'], [0.4, 'rgba(255,157,18,0.5)'], [1, 'rgba(255,157,18,0)']]),
  blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
}));
tipGlow.scale.setScalar(1.1);
tipGlow.position.x = ARROW_HALF;
arrowGroup.add(shaft, shaftCore, head, fletchA, fletchB, nock, tipGlow);
logoGroup.add(arrowGroup);

// ---- The sun: fiery shader sphere on the right, limb = hit point ----
const sunGroup = new THREE.Group();
sunGroup.visible = false;
stage.add(sunGroup);
const sunMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uFlash: { value: 0 } },
  vertexShader: `
    varying vec3 vPos; varying vec3 vN;
    void main() {
      vPos = position;
      vN = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform float uTime; uniform float uFlash; varying vec3 vPos; varying vec3 vN;
    float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x) {
      vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 6; i++) { v += a * noise(p); p = p * 2.07 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
      return v;
    }
    void main() {
      vec3 dir = normalize(vPos);
      float mu = clamp(abs(normalize(vN).z), 0.0, 1.0);   // 1 at disc centre, 0 at limb
      vec3 p = dir * 4.0;
      // Swirling flow: rotate the sample by noise so the plasma forms curved streaks
      float ang = fbm(p * 1.3 + vec3(uTime * 0.05)) * 6.2831;
      vec3 pr = vec3(p.x * cos(ang) - p.y * sin(ang), p.x * sin(ang) + p.y * cos(ang), p.z);
      float streak = fbm(pr * vec3(3.0, 10.0, 3.0) + vec3(uTime * 0.1));
      float base = fbm(p * 1.6 + vec3(uTime * 0.03));
      float t = clamp(base * 0.8 + streak * 0.55 - 0.15, 0.0, 1.0);
      // Palette from the reference: dark amber bands, bright amber, gold highlights
      vec3 dark = vec3(0.35, 0.10, 0.02);
      vec3 amber = vec3(1.0, 0.50, 0.08);
      vec3 gold = vec3(1.0, 0.82, 0.35);
      vec3 c = mix(dark, amber, smoothstep(0.1, 0.55, t));
      c = mix(c, gold, smoothstep(0.6, 0.95, t));
      // Sparkling plasma speckles, flickering
      float sp = step(0.985, hash(floor(dir * 180.0 + vec3(uTime * 0.6))));
      c += gold * sp * 0.35;
      // 3D relief: bump-map the granulation with a noise gradient, then light it from the logo side
      float h0 = fbm(p * 2.2 + vec3(uTime * 0.02));
      vec3 e = vec3(0.04, 0.0, 0.0);
      vec3 grad = vec3(fbm(p * 2.2 + e.xyy) - h0, fbm(p * 2.2 + e.yxy) - h0, fbm(p * 2.2 + e.yyx) - h0) / e.x;
      vec3 nb = normalize(normalize(vN) - (grad - dot(grad, dir) * dir) * 0.09);
      vec3 Ld = normalize(vec3(-1.0, 0.35, 0.9));
      float diff = max(dot(nb, Ld), 0.0);
      float spec = pow(max(dot(reflect(-Ld, nb), vec3(0.0, 0.0, 1.0)), 0.0), 18.0);
      c *= 0.35 + 0.85 * diff;
      c += vec3(1.0, 0.85, 0.55) * spec * 0.18;
      // Limb: darker toward the edge, then a sharp bright rim
      c *= mix(0.45, 1.0, pow(mu, 0.5));
      float rim = pow(1.0 - mu, 3.0);
      c += vec3(1.0, 0.6, 0.2) * rim * 1.0;
      c += vec3(1.0, 0.9, 0.6) * uFlash;
      gl_FragColor = vec4(c, 1.0);
    }`,
});
const sunCore = new THREE.Mesh(new THREE.SphereGeometry(SUN_BIG, 96, 96), sunMat);
sunCore.position.copy(SUN_C);
sunGroup.add(sunCore);
const loops = [];
for (let i = 0; i < 2; i++) {
  const loop = new THREE.Mesh(
    new THREE.TorusGeometry(0.5 + Math.random() * 0.6, 0.025, 8, 80, Math.PI * (0.9 + Math.random() * 0.5)),
    new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  loop.position.set(SUN.x + 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 3.5, (Math.random() - 0.5) * 0.4);
  loop.rotation.set(0, Math.PI / 2, Math.random() * Math.PI * 2);
  sunGroup.add(loop);
  loops.push(loop);
}
const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: softTex([[0, 'rgba(255,220,150,0.55)'], [0.25, 'rgba(255,140,30,0.22)'], [1, 'rgba(255,120,20,0)']]),
  blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
}));
sunGlow.scale.setScalar(4.2);
sunGlow.position.copy(SUN);
sunGroup.add(sunGlow);
// Wide, faint corona halo for the photographic bloom
const sunCorona = new THREE.Sprite(new THREE.SpriteMaterial({
  map: softTex([[0, 'rgba(255,170,60,0.22)'], [0.4, 'rgba(255,120,30,0.07)'], [1, 'rgba(255,100,20,0)']]),
  blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
}));
sunCorona.scale.setScalar(8.5);
sunCorona.position.copy(SUN);
sunGroup.add(sunCorona);

// ---- Impact: fragments and shockwave ----
const BURST = 1400;
const burstPos = new Float32Array(BURST * 3), burstVel = new Float32Array(BURST * 3), burstTarget = new Float32Array(BURST * 3);
for (let i = 0; i < BURST; i++) {
  const d = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  const s = 2 + Math.random() * 7;
  burstVel.set([d.x * s, d.y * s, d.z * s], i * 3);
}
const burstGeo = new THREE.BufferGeometry();
burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
const burstMat = new THREE.PointsMaterial({
  color: 0xffe2a8, size: 0.05, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const burst = new THREE.Points(burstGeo, burstMat);
burst.position.copy(SUN);
burst.visible = false;
stage.add(burst);
const SPARKS = 220;
const sparkP = new Float32Array(SPARKS * 3), sparkV = new Float32Array(SPARKS * 3);
for (let i = 0; i < SPARKS; i++) {
  sparkP.set([SUN.x, SUN.y, 0], i * 3);
  sparkV.set([3 + Math.random() * 8, 1 + Math.random() * 7, (Math.random() - 0.5) * 4], i * 3);
}
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 6), 3));
const sparkMat = new THREE.LineBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
const sparks = new THREE.LineSegments(sparkGeo, sparkMat);
sparks.visible = false;
stage.add(sparks);
const blastRing = new THREE.Mesh(
  new THREE.RingGeometry(0.3, 0.36, 96),
  new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
);
blastRing.position.copy(SUN);
blastRing.visible = false;
stage.add(blastRing);

// ---- Golden full-screen energy (covers the view, then fades to reveal the site) ----
const coverMat = new THREE.ShaderMaterial({
  uniforms: { uCover: { value: 0 }, uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1.78 }, uTime: { value: 0 } },
  transparent: true, depthWrite: false,
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform float uCover; uniform vec2 uCenter; uniform float uAspect; uniform float uTime; varying vec2 vUv;
    void main() {
      vec2 p = vUv - uCenter; p.x *= uAspect;
      float d = length(p);
      float ang = atan(p.y, p.x);
      // Liquid edge: layered waves that grow as the splash travels outward
      float turb = uCover * (0.07 + 0.04 * sin(uTime * 1.3));
      float n = sin(ang * 6.0 + uTime * 1.7) * 0.5 + sin(ang * 13.0 - uTime * 2.9) * 0.3 + sin(ang * 23.0 + d * 18.0 - uTime * 4.1) * 0.2;
      float edge = d + n * turb;
      float R = uCover * 3.6;
      float fill = smoothstep(R, R - 0.25, edge) * step(0.001, uCover);
      float ridge = smoothstep(R - 0.06, R - 0.01, edge) * smoothstep(R + 0.02, R - 0.01, edge);
      vec3 inner = mix(vec3(1.0, 0.94, 0.82), vec3(0.95, 0.70, 0.36), clamp(d * 1.1, 0.0, 1.0));
      vec3 c = inner + vec3(1.0, 0.92, 0.75) * ridge * 0.9;
      gl_FragColor = vec4(c, max(fill, ridge));
    }`,
});
const flare = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.35), new THREE.MeshBasicMaterial({
  map: softTex([[0, 'rgba(255,240,200,1)'], [0.3, 'rgba(255,190,90,0.5)'], [1, 'rgba(255,160,60,0)']]),
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
}));
flare.position.copy(SUN);
flare.visible = false;
stage.add(flare);
const coverMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), coverMat);
coverMesh.position.z = 3;
introS.add(coverMesh);

// ---- Circuit network for the reveal ----
const cPts = [];
for (let n = 0; n < 90; n++) {
  let x = (Math.random() - 0.5) * 20, y = (Math.random() - 0.5) * 12, horiz = Math.random() < 0.5;
  for (let s = 0; s < 5; s++) {
    const len = (0.4 + Math.random() * 1.4) * (Math.random() < 0.5 ? 1 : -1);
    const nx = horiz ? x + len : x, ny = horiz ? y : y + len;
    cPts.push(x, y, -1.5, nx, ny, -1.5);
    x = nx; y = ny; horiz = !horiz;
  }
}
const circuitGeo = new THREE.BufferGeometry();
circuitGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPts, 3));
const circuitMat = new THREE.LineBasicMaterial({ color: 0x0a5bff, transparent: true, opacity: 0 });
introS.add(new THREE.LineSegments(circuitGeo, circuitMat));

function slowScale(x) {
  if (x >= TL.IMPACT && x < TL.IMPACT + 0.9) return 0.35;      // slow motion on impact
  if (x >= TL.IMPACT + 0.9 && x < TL.IMPACT + 1.6) return 1.6; // then a hard acceleration
  return 1;
}

// Cinematic impact: sub thump, filtered body, sharp transient and a debris tail
function noiseBurst(c, dur, type, f0, f1, gain, when = 0) {
  const len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = type;
  f.frequency.setValueAtTime(f0, c.currentTime + when);
  f.frequency.exponentialRampToValueAtTime(f1, c.currentTime + when + dur);
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(master);
  src.start(c.currentTime + when);
}
function boom() {
  if (!soundOn) return;
  const c = audio();
  tone({ type: 'sine', from: 75, to: 26, dur: 1.8, vol: 0.9 });                 // sub thump
  noiseBurst(c, 1.8, 'lowpass', 1400, 60, 1.1);                                  // body of the impact
  tone({ type: 'square', from: 2600, to: 400, dur: 0.06, vol: 0.10 });           // transient click
  noiseBurst(c, 2.6, 'bandpass', 5200, 1400, 0.22, 0.25);                        // debris tail
}

// Spark physics: gravity, floor bounce and motion trails
const FLOOR = SUN.y - 2.2;
function updateSparks(dts) {
  const sp = sparkGeo.attributes.position;
  for (let i = 0; i < SPARKS; i++) {
    const o = i * 3;
    sparkV[o + 1] -= 9 * dts;
    sparkP[o] += sparkV[o] * dts; sparkP[o + 1] += sparkV[o + 1] * dts; sparkP[o + 2] += sparkV[o + 2] * dts;
    if (sparkP[o + 1] < FLOOR) {
      sparkP[o + 1] = FLOOR; sparkV[o + 1] *= -0.35; sparkV[o] *= 0.8; sparkV[o + 2] *= 0.8;
    }
    sp.setXYZ(i * 2, sparkP[o], sparkP[o + 1], sparkP[o + 2]);
    sp.setXYZ(i * 2 + 1, sparkP[o] - sparkV[o] * 0.05, sparkP[o + 1] - sparkV[o + 1] * 0.05, sparkP[o + 2] - sparkV[o + 2] * 0.05);
  }
  sp.needsUpdate = true;
}

function makeBurstTargets() {
  // Digital grid targets across the visible screen (stage-local, relative to the burst origin)
  const hh = Math.tan(THREE.MathUtils.degToRad(introC.fov / 2)) * (introC.position.z - 0.5);
  const hw = hh * introC.aspect;
  for (let i = 0; i < BURST; i++) {
    const x = Math.round(((Math.random() - 0.5) * 2 * hw) / 0.2) * 0.2;
    const y = Math.round(((Math.random() - 0.5) * 2 * hh) / 0.2) * 0.2;
    burstTarget.set([x - SUN.x, y, 0], i * 3);
  }
}

function impact() {
  impacted = true;
  arrowGroup.visible = false;
  loops.forEach((l) => (l.visible = false));
  burst.visible = true;
  sparks.visible = true;
  flare.visible = true;
  boom();
  shake = reduceMotion ? 0 : 1;
  flashEl.animate([{ opacity: 0 }, { opacity: 0.55 }, { opacity: 0 }], { duration: 1000, easing: 'ease-out' });
  const v = stage.localToWorld(SUN.clone()).project(introC);
  coverMat.uniforms.uCenter.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
}

function finishIntro() {
  if (introDone) return;
  introDone = true;
  introRunning = false;
  intro.classList.add('done');
  document.body.classList.remove('locked');
  startTyping();
}

function startIntro() {
  if (introRunning || introDone || enterBtn.disabled) return;
  introRunning = true;
  intro.classList.add('blasting');
  if (reduceMotion) {
    // Reduced motion: no flashing or camera moves, just show the brand and enter
    logoGroup.visible = true;
    intro.classList.add('reveal');
    setTimeout(finishIntro, 1800);
    return;
  }
  sunGroup.visible = true;
  try {
    audio();
    tone({ type: 'sawtooth', from: 60, to: 520, dur: TL.CHARGE + 0.2, vol: 0.12 }); // rising whoosh as the camera moves in
    tone({ type: 'sine', from: 42, dur: 6, vol: 0.14 });                             // low cinematic bass
  } catch (_) {}
}

function skipIntro() { if (!introDone) finishIntro(); }

// Character-by-character title reveal
document.querySelectorAll('.reveal-text h2').forEach((h) => {
  const txt = h.textContent;
  h.textContent = '';
  [...txt].forEach((ch, i) => {
    const sp = document.createElement('span');
    sp.className = 'ch';
    sp.style.setProperty('--i', i);
    sp.textContent = ch === ' ' ? '\u00a0' : ch;
    h.appendChild(sp);
  });
});

// Film grain: a small random noise tile, animated in CSS
(function makeGrain() {
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const x = c.getContext('2d');
  const img = x.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  document.querySelector('.grain').style.backgroundImage = `url(${c.toDataURL()})`;
})();

function introLoop(now) {
  if (introDone) return;
  const dt = Math.min((now - lastNow) / 1000, 0.05); lastNow = now;
  const t = now / 1000;
  sunMat.uniforms.uTime.value = t;
  if (scanBand) scanBand.position.y = (((t * 0.45) % 1) - 0.5) * LH;

  if (introRunning && !reduceMotion) {
    const dts = dt * slowScale(tl);
    tl += dts;

    // Camera dollies toward the sun, then zooms through the golden energy
    introC.position.z = 13 - 2 * expoOut(clamp01(tl / TL.LOGO)) - 2 * expoOut(clamp01((tl - TL.COVER) / 1.2));

    // Sun grows in on the right
    loops.forEach((l, i) => { l.rotation.z += 0.004 * (i % 2 ? 1 : -1); l.material.opacity = 0.18 + 0.12 * Math.sin(t * 2 + i); });

    // Logo emerges, then the arrow charges and launches
    if (tl >= TL.LOGO) logoGroup.visible = true;
    logoGroup.scale.setScalar(0.85 + 0.15 * ease(clamp01((tl - TL.LOGO) / 1.6)));
    const sway = tl < TL.LAUNCH;
    logoGroup.rotation.y += ((sway ? mouse.x * 0.2 : 0) - logoGroup.rotation.y) * 0.05;
    logoGroup.rotation.x += ((sway ? -mouse.y * 0.15 : 0) - logoGroup.rotation.x) * 0.05;

    const charge = clamp01((tl - TL.CHARGE) / (TL.LAUNCH - TL.CHARGE));
    const flight = clamp01((tl - TL.LAUNCH) / (TL.IMPACT - TL.LAUNCH));
    const endX = SUN.x - ARROW_HALF; // tip touches the sun's limb
    if (tl < TL.LAUNCH) arrowGroup.position.x = ARROW_X0 - 0.8 * ease(charge);
    else if (!impacted) arrowGroup.position.x = ARROW_X0 - 0.8 + (endX - ARROW_X0 + 0.8) * flight * flight;
    tipGlow.scale.setScalar(0.8 + 1.4 * charge);
    tipGlow.material.opacity = 0.35 + 0.35 * charge;
    if (tl >= TL.LAUNCH) once('launch', () => tone({ type: 'triangle', from: 1400, to: 160, dur: 0.18, vol: 0.35 }));

    // Impact → shockwave → fragments
    if (tl >= TL.IMPACT && !impacted) impact();
    if (impacted) {
      const k = tl - TL.IMPACT;
      sunMat.uniforms.uFlash.value = Math.max(0, 1 - k / 1.6);
      sunGlow.material.opacity = Math.max(0, 1 - k / 1.2);
      blastRing.scale.setScalar(1 + 60 * ease(clamp01(k / 1.8)));
      blastRing.material.opacity = Math.max(0, 1 - k / 2.4);
      flare.material.opacity = 0.4 * Math.max(0, 1 - k / 1.6);
      const p = burstGeo.attributes.position;
      if (tl < TL.COVER) {
        for (let i = 0; i < BURST; i++) {
          p.array[i * 3] += burstVel[i * 3] * dts;
          p.array[i * 3 + 1] += burstVel[i * 3 + 1] * dts;
          p.array[i * 3 + 2] += burstVel[i * 3 + 2] * dts;
          burstVel[i * 3 + 1] -= 9 * dts;
          burstVel[i * 3] *= 0.98; burstVel[i * 3 + 1] *= 0.98; burstVel[i * 3 + 2] *= 0.98;
        }
      } else {
        // Fragments snap onto the digital grid
        if (!morphStarted) { morphStarted = true; makeBurstTargets(); burstMat.color.set(0xffd36b); }
        for (let i = 0; i < BURST * 3; i++) p.array[i] += (burstTarget[i] - p.array[i]) * 0.08;
        burstMat.size = 0.035;
      }
      p.needsUpdate = true;
      if (tl < TL.COVER) updateSparks(dts);
      sparkMat.opacity = Math.max(0, 0.9 - k / 1.6);
      burstMat.opacity = 1 - clamp01((tl - TL.COVER_OUT) / 0.8);
      shake *= 0.92;
    }

    // Golden cover: grows over the screen, then fades out
    const cover = expoOut(clamp01((tl - TL.IMPACT) / 1.0));
    const coverOut = ease(clamp01((tl - TL.COVER_OUT) / 0.6));
    coverMat.uniforms.uAspect.value = introC.aspect;
    coverMat.uniforms.uTime.value = t;
    coverMat.uniforms.uCover.value = cover * (1 - coverOut);
    const dist = introC.position.z - 3;
    const hh = Math.tan(THREE.MathUtils.degToRad(introC.fov / 2)) * dist;
    coverMesh.position.set(introC.position.x, introC.position.y, 3);
    coverMesh.scale.set(hh * introC.aspect * 2, hh * 2, 1);

    // Camera follows the arrow, with shake on impact
    const followX = flight * 0.6;
    introC.position.x = followX + (Math.random() - 0.5) * shake * 0.3;
    introC.position.y = (Math.random() - 0.5) * shake * 0.3;

    once('splash', () => { if (soundOn) noiseBurst(audio(), 2.6, 'lowpass', 300, 2600, 0.3); });
    // Reveal: dark background, circuits, brand text
    if (tl >= TL.REVEAL) {
      intro.classList.add('reveal');
      circuitMat.opacity = ease(clamp01((tl - TL.REVEAL) / 1.2)) * 0.28;
      once('shimmer', () => tone({ type: 'sine', from: 880, to: 1760, dur: 1.6, vol: 0.16 }));
    }
    if (tl >= TL.END) { finishIntro(); return; }
  }

  introR.render(introS, introC);
  if (!introDone) requestAnimationFrame(introLoop);
}
requestAnimationFrame(introLoop);

setTimeout(() => { enterBtn.disabled = false; enterBtn.focus({ preventScroll: true }); }, 2200);
document.body.classList.add('locked');
enterBtn.addEventListener('click', startIntro);
skipBtn.addEventListener('click', skipIntro);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') skipIntro();
  if (e.key === 'Enter' && !introRunning && !enterBtn.disabled) startIntro();
});

// In-page links (nav, buttons): scroll to the section, clear the intro if it is still running
document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const id = link.getAttribute('href').slice(1);
    const target = id && document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    if (!introDone) skipIntro();
    document.body.classList.remove('locked');
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', '#' + id);
  });
});

/* ============ TYPED TAGLINE ============ */
const phrases = ['RESEARCH.', 'INNOVATION.', 'FUTURISTIC SOLUTIONS.'];
const typedEl = $('#typed');
let typing = false;
function startTyping() {
  if (typing) return;
  typing = true;
  if (reduceMotion) { typedEl.textContent = phrases.join(' '); return; }
  let p = 0, i = 0, deleting = false;
  const step = () => {
    const word = phrases[p];
    if (!deleting) {
      typedEl.textContent = word.slice(0, ++i);
      if (i === word.length) { deleting = true; return setTimeout(step, 1300); }
      setTimeout(step, 80);
    } else {
      typedEl.textContent = word.slice(0, --i);
      if (i === 0) { deleting = false; p = (p + 1) % phrases.length; return setTimeout(step, 250); }
      setTimeout(step, 35);
    }
  };
  step();
}

/* ============ REVEAL ON SCROLL ============ */
const io = new IntersectionObserver((entries) => {
  for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

/* ============ INTERACTIONS: hover sound + card spotlight ============ */
let lastHover = null;
document.addEventListener('pointerover', (e) => {
  const el = e.target.closest('[data-hover]');
  if (el && el !== lastHover) { lastHover = el; if (introDone) hoverSound(); }
  if (!el) lastHover = null;
});
document.addEventListener('pointermove', (e) => {
  const card = e.target.closest('.card');
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - r.left}px`);
  card.style.setProperty('--my', `${e.clientY - r.top}px`);
});
document.addEventListener('click', (e) => {
  if (e.target.closest('a, button')) clickSound();
});

/* Sound + day/night toggles (icon only; nav and intro share the same class hooks) */
document.querySelectorAll('.js-sound').forEach((btn) => btn.addEventListener('click', () => {
  soundOn = !soundOn;
  document.querySelectorAll('.js-sound').forEach((b) => {
    b.setAttribute('aria-pressed', String(soundOn));
    b.classList.toggle('off', !soundOn);
  });
  if (soundOn) { audio(); clickSound(); }
}));
document.querySelectorAll('.js-theme').forEach((btn) => btn.addEventListener('click', () => {
  const light = document.body.classList.toggle('light');
  document.querySelectorAll('.js-theme').forEach((b) => b.setAttribute('aria-pressed', String(light)));
  points.material.color.set(light ? 0x5a6a9a : 0xffffff); // keep star dust visible on light bg
}));

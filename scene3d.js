/* ============================================================
   scene3d.js — the fully-3D layer of the portfolio.
   Two Three.js renderers:
   1. #webgl-bg — one fixed world behind the page, desktop only and
      masked (style.css) to the two free strips beside the main
      column. The camera flies down a shaft of chapter "stations" as
      you scroll: a brass gear machine (hero), blueprint frames,
      a photo halo, a journey path, a voxel contribution skyline,
      stacked education slabs, the store's gear shelf, and a contact
      signal core. Mouse position parallaxes the camera. On screens
      below 1200px this scene is not built or rendered at all.
   2. #gallery-webgl — the "Life In Frames" photo ring as textured
      3D planes: drag to spin, click a frame to open the lightbox
      (handled by script.js via the "gallery:open" event).
   If anything here fails (no WebGL, CDN blocked), init() aborts and
   .has-webgl is removed so index.html fallbacks (CSS ring gallery,
   static sim diagram) take over. Reduced-motion freezes all
   autonomous rotation; the camera still follows scroll.
   ============================================================ */
import * as THREE from "three";

const html = document.documentElement;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(pointer: fine)").matches;
const isCoarse = window.matchMedia("(pointer: coarse)").matches;
const CAPTIONS = [
  "01 — PRESENCE", "02 — FOCUS", "03 — STILL", "04 — FORM",
  "05 — LIFE", "06 — TERRAIN", "07 — EQUILIBRIUM",
];
const PHOTOS = [1, 2, 3, 4, 5, 6, 7].map((n) => `assets/sayid${n}.jpg`);
/* Focal points matching the old CSS ring's per-photo object-position. */
const PHOTO_FOCALS = [
  [0.5, 0.22], [0.5, 0.18], [0.5, 0.2], [0.5, 0.22],
  [0.5, 0.22], [0.5, 0.5], [0.5, 0.5],
];
const CHAPTER_NAMES = ["Intro", "About", "Gallery", "Journey", "GitHub", "Education", "Store", "Contact"];
const STATION_GAP = 4.4;
/* Desktop-only background world: each station sits in one of the two
   free strips beside the main column (sign = side; the magnitude is
   recomputed per viewport in resize()). Below 1200px the background
   scene is never built or rendered — only the in-container gallery
   ring (#gallery-webgl) runs, on every screen size. */
const SIDE_X = [7.2, 6.8, -6.8, -6.4, 6.8, -6.8, 6.8, -6.8];
const desktop3d = window.matchMedia("(min-width: 1200px)");
/* Crossing the breakpoint swaps which scenes exist, so reload once
   and let init() re-decide from scratch. */
desktop3d.addEventListener?.("change", () => window.location.reload());

/* Low-end phone tier (e.g. Helio G-class, 4 GB RAM): coarse pointer on a
   small screen, or a device reporting little memory / few cores. The
   scene keeps its shape but renders at lower resolution and ~30 fps,
   without antialiasing or the environment map, with smaller textures,
   and without the scroll-tilt DOM transforms. */
const lite3d = (() => {
  try {
    const shortSide = Math.min(window.screen?.width || 9999, window.screen?.height || 9999);
    const mem = navigator.deviceMemory ?? 99;
    const cores = navigator.hardwareConcurrency ?? 99;
    return isCoarse && (shortSide < 560 || mem <= 4 || cores <= 4);
  } catch {
    return false;
  }
})();

/* Seeded PRNG so the voxel skyline / particle fields look the same
   on every load. */
/* Downscale a decoded photo before it becomes a GPU texture — a
   2000px JPEG costs ~16 MB of VRAM with mipmaps; 1024px costs ~4 MB. */
function shrinkImage(img, maxW) {
  if (!img || !img.width || img.width <= maxW) return img;
  const c = document.createElement("canvas");
  c.width = maxW;
  c.height = Math.round(img.height * (maxW / img.width));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c;
}
/* Reproduce CSS `object-fit: cover` + `object-position` on a texture:
   crop the UV rectangle to the plane's aspect, anchored at the focal
   point (fractions from the image's top-left, like the old ring cards'
   object-position values — faces sit near the top of these photos). */
function applyCoverCrop(tex, planeAspect, focal) {
  const img = tex.image;
  if (!img || !img.width || !img.height) return;
  const imgAspect = img.width / img.height;
  let rx = 1;
  let ry = 1;
  if (imgAspect > planeAspect) rx = planeAspect / imgAspect;
  else ry = imgAspect / planeAspect;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(rx, ry);
  tex.offset.set((1 - rx) * focal[0], (1 - ry) * (1 - focal[1]));
}
function loadSizedTexture(loader, src, maxW, planeAspect, focal) {
  const tex = loader.load(src, (loaded) => {
    const small = shrinkImage(loaded.image, maxW);
    if (small !== loaded.image) loaded.image = small;
    if (planeAspect) applyCoverCrop(loaded, planeAspect, focal || [0.5, 0.5]);
    loaded.needsUpdate = true;
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- material factories (fresh instances so per-station fading works) ----------
   Pastel-tinted metals on the linear-gradient ground: deep teal ink,
   silvery mint steel, slate gray, lavender graphite, violet signal.
   Contrast still comes mainly from value against the light wash. */
const matInk = () => new THREE.MeshStandardMaterial({ color: 0x1c2f2c, metalness: 0.55, roughness: 0.42, envMapIntensity: 0.9 });
const matSteel = () => new THREE.MeshStandardMaterial({ color: 0xb7d9d1, metalness: 0.95, roughness: 0.26, envMapIntensity: 1.0 });
const matDark = () => new THREE.MeshStandardMaterial({ color: 0x4d5d66, metalness: 0.7, roughness: 0.5, envMapIntensity: 0.7 });
const matGraphite = () => new THREE.MeshStandardMaterial({ color: 0x8f8aa8, metalness: 0.85, roughness: 0.38, envMapIntensity: 0.85 });
const matSignal = () => new THREE.MeshStandardMaterial({ color: 0x2d244e, metalness: 0.35, roughness: 0.32, envMapIntensity: 1.1 });
const matAccent = () => new THREE.MeshStandardMaterial({ color: 0xc9e8dd, emissive: 0x2dd4bf, emissiveIntensity: 0.38, metalness: 0.4, roughness: 0.35, envMapIntensity: 0.9 });
const matFrost = () => new THREE.MeshStandardMaterial({ color: 0xccfbf1, emissive: 0x0d9488, emissiveIntensity: 0.45, metalness: 0.15, roughness: 0.18, transparent: true, opacity: 0.55, envMapIntensity: 1.0 });

function addLights(scene) {
  /* Neutral studio lighting: bright white key, soft gray rim/fill. */
  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(5, 8, 7);
  scene.add(key);
  const rim = new THREE.PointLight(0xc4b5fd, 55, 40, 1.8);
  rim.position.set(-7, 3, 4);
  scene.add(rim);
  const bounce = new THREE.PointLight(0xa7f3d0, 35, 40, 1.8);
  bounce.position.set(6, -4, 5);
  scene.add(bounce);
  const fill = new THREE.DirectionalLight(0xe8eaed, 0.5);
  fill.position.set(-4, -6, 6);
  scene.add(fill);
}

/* ---------- geometry helpers ---------- */
function gearGeometry(radius, teeth, depth) {
  const shape = new THREE.Shape();
  const root = radius * 0.8;
  const step = (Math.PI * 2) / teeth;
  let first = true;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const ring = [
      [root, a], [radius, a + step * 0.26], [radius, a + step * 0.5], [root, a + step * 0.76],
    ];
    for (const [r, ang] of ring) {
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (first) { shape.moveTo(x, y); first = false; }
      else shape.lineTo(x, y);
    }
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, radius * 0.3, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 1, curveSegments: 36,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function makeGear(radius, teeth, depth, mat) {
  const g = new THREE.Group();
  const wheel = new THREE.Mesh(gearGeometry(radius, teeth, depth), mat);
  g.add(wheel);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.3, radius * 0.3, depth * 1.9, 24), mat);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.12, radius * 0.12, depth * 2.6, 16), matDark());
  axle.rotation.x = Math.PI / 2;
  g.add(axle);
  g.userData.wheel = wheel;
  return g;
}

function makeTextSprite(text, worldW, color = "#111113") {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 160;
  const ctx = c.getContext("2d");
  ctx.font = '700 74px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(255,255,255,0.9)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = color;
  ctx.fillText(text, 512, 84);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.scale.set(worldW, worldW * (160 / 1024), 1);
  return spr;
}

function edgesOf(mesh, color = 0x17181a, opacity = 0.9) {
  return new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity })
  );
}

function haloRing(radius, mat, z = -1.4) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.018, 10, 90), mat);
  m.position.z = z;
  return m;
}

/* ============================================================
   Chapter builders — each returns { group, update(t, dt, w) }.
   `t` is the (possibly frozen) animation clock, `w` the station's
   scroll-proximity weight 0..1 used for fading.
   ============================================================ */
function buildHeroMachine() {
  const group = new THREE.Group();
  const main = makeGear(2.5, 18, 0.45, matInk());
  group.add(main);
  const second = makeGear(1.3, 12, 0.4, matSteel());
  second.position.set(2.85, -2.1, -0.35);
  group.add(second);
  const third = makeGear(0.72, 10, 0.34, matGraphite());
  third.position.set(-2.35, 1.7, -0.55);
  group.add(third);

  const orbit = new THREE.Group();
  orbit.rotation.set(1.0, 0.25, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.045, 12, 110), matSteel());
  orbit.add(ring);
  for (let i = 0; i < 8; i++) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 6), i % 2 ? matInk() : matDark());
    const a = (i / 8) * Math.PI * 2;
    bolt.position.set(Math.cos(a) * 3.05, Math.sin(a) * 3.05, 0);
    bolt.rotation.x = Math.PI / 2;
    orbit.add(bolt);
  }
  group.add(orbit);

  const cubes = [];
  const rand = mulberry32(7);
  for (let i = 0; i < 11; i++) {
    const s = 0.16 + rand() * 0.2;
    const cube = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), matFrost());
    cube.add(edgesOf(cube, 0x55555a, 0.95));
    cube.position.set(-3.4 + rand() * 6.8, -2.4 + rand() * 4.8, -1 + rand() * 1.6);
    cube.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    cube.userData = { baseY: cube.position.y, phase: rand() * 6.28, spin: 0.3 + rand() * 0.7 };
    cubes.push(cube);
    group.add(cube);
  }
  return {
    group,
    update(t, dt, w) {
      main.userData.wheel.rotation.z = t * 0.22;
      second.userData.wheel.rotation.z = -t * 0.42 + 0.4;
      third.userData.wheel.rotation.z = -t * 0.6;
      orbit.rotation.z = t * 0.1;
      orbit.rotation.x = 1.0 + Math.sin(t * 0.24) * 0.18;
      for (const c of cubes) {
        c.position.y = c.userData.baseY + Math.sin(t * 0.9 + c.userData.phase) * 0.14;
        c.rotation.x += dt * c.userData.spin * (dt > 0 ? 1 : 0);
        c.rotation.y += dt * c.userData.spin * 0.7 * (dt > 0 ? 1 : 0);
      }
    },
  };
}

function buildBlueprint() {
  const group = new THREE.Group();
  const frames = [];
  const specs = [
    { size: [2.3, 2.3, 0.08], pos: [0, 0.2, 0], rot: [0.4, 0.6, 0], speed: 0.22, mat: matSteel() },
    { size: [1.6, 1.6, 0.08], pos: [0.7, -0.3, 0.7], rot: [0.9, 0.2, 0.5], speed: -0.3, mat: matInk() },
    { size: [1.0, 1.0, 0.08], pos: [-0.8, 0.7, 1.1], rot: [0.2, 1.1, 0.8], speed: 0.42, mat: matGraphite() },
  ];
  for (const sp of specs) {
    const geo = new THREE.BoxGeometry(...sp.size);
    const fill = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      color: 0xe3e4e7, transparent: true, opacity: 0.4, metalness: 0.3, roughness: 0.5,
    }));
    const wire = new THREE.LineSegments(new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: 0x9aa3ad, transparent: true, opacity: 0.95 }));
    const holder = new THREE.Group();
    holder.add(fill, wire);
    holder.position.set(...sp.pos);
    holder.rotation.set(...sp.rot);
    holder.userData.speed = sp.speed;
    frames.push(holder);
    group.add(holder);
  }
  const measure = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.025, 8, 80), matInk());
  measure.add(ring);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.035, i % 6 === 0 ? 0.24 : 0.12, 0.035), matSteel());
    tick.position.set(Math.cos(a) * 1.85, Math.sin(a) * 1.85, 0);
    tick.rotation.z = a + Math.PI / 2;
    measure.add(tick);
  }
  measure.position.set(0, 0, -0.9);
  group.add(measure);
  const label = makeTextSprite("DESIGN · MEASURE · BUILD", 3.0, "#55555a");
  label.position.set(0, -1.9, 0);
  group.add(label);
  return {
    group,
    update(t) {
      for (const f of frames) {
        f.rotation.y = t * f.userData.speed;
        f.rotation.x += 0; // keep authored tilt
      }
      measure.rotation.z = t * 0.12;
      measure.rotation.x = Math.sin(t * 0.2) * 0.25;
    },
  };
}

function buildGalleryHalo(texLoader) {
  const group = new THREE.Group();
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.45, 0.4, 110, 14), matSteel());
  group.add(knot);
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.035, 10, 100), matInk());
  ringA.rotation.x = 1.15;
  group.add(ringA);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.025, 10, 100), matSignal());
  ringB.rotation.set(0.5, 0.4, 0);
  group.add(ringB);
  // A few drifting photo cards preview the ring in the background.
  const cards = new THREE.Group();
  [0, 3, 5].forEach((pi, i) => {
    const tex = loadSizedTexture(texLoader, PHOTOS[pi], 512, 0.96 / 1.26, PHOTO_FOCALS[pi]);
    const holder = new THREE.Group();
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.36, 0.05), matDark());
    holder.add(back);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.26),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92 }));
    face.position.z = 0.035;
    holder.add(face);
    const ang = (i / 3) * Math.PI * 2 + 0.5;
    holder.position.set(Math.cos(ang) * 3.1, Math.sin(ang) * 1.5, -0.6 - i * 0.3);
    holder.rotation.set(0.15, -ang + Math.PI / 2 + 0.35, 0.06 * (i - 1));
    holder.userData = { baseY: holder.position.y, phase: i * 2.1 };
    cards.add(holder);
  });
  group.add(cards);
  return {
    group,
    update(t) {
      knot.rotation.x = t * 0.16;
      knot.rotation.y = t * 0.22;
      ringA.rotation.z = t * 0.1;
      ringB.rotation.z = -t * 0.07;
      cards.rotation.y = t * 0.06;
      cards.children.forEach((c) => {
        c.position.y = c.userData.baseY + Math.sin(t * 0.8 + c.userData.phase) * 0.12;
      });
    },
  };
}

function buildJourneyPath() {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.3, 0),
    new THREE.Vector3(1.25, 1.15, -0.4),
    new THREE.Vector3(-1.15, 0, -0.2),
    new THREE.Vector3(1.05, -1.15, -0.5),
    new THREE.Vector3(0, -2.3, 0),
  ]);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.035, 8), matAccent());
  group.add(tube);
  const stops = [
    { t: 0.04, label: "2020 · CS STUDENT" },
    { t: 0.5, label: "2025 · WEB DEV" },
    { t: 0.96, label: "2026 · STORE OWNER" },
  ];
  const markers = [];
  for (const stop of stops) {
    const p = curve.getPointAt(stop.t);
    const node = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), matSignal());
    node.add(ball);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 10, 40), matInk());
    collar.rotation.x = Math.PI / 2.4;
    node.add(collar);
    const spr = makeTextSprite(stop.label, 1.7, "#111113");
    spr.position.set(0, 0.62, 0);
    node.add(spr);
    node.position.copy(p);
    node.userData.collar = collar;
    markers.push(node);
    group.add(node);
  }
  const courier = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), matAccent());
  group.add(courier);
  return {
    group,
    update(t) {
      markers.forEach((m, i) => {
        m.userData.collar.rotation.z = t * (0.5 + i * 0.17);
      });
      const u = (t * 0.045) % 1;
      courier.position.copy(curve.getPointAt(u));
      group.rotation.y = Math.sin(t * 0.15) * 0.35;
    },
  };
}

function buildGithubVoxels() {
  const group = new THREE.Group();
  const rand = mulberry32(42);
  const cols = 26;
  const rows = 7;
  const spacing = 0.335;
  const geo = new THREE.BoxGeometry(0.27, 1, 0.27);
  geo.translate(0, 0.5, 0);
  const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({
    metalness: 0.35, roughness: 0.45, envMapIntensity: 0.7,
  }), cols * rows);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const cDark = new THREE.Color(0xbbf7d0);
  const cLow = new THREE.Color(0x2dd4bf);
  const cHigh = new THREE.Color(0x7c3aed);
  const cCyan = new THREE.Color(0x059669);
  const col = new THREE.Color();
  let idx = 0;
  for (let cx = 0; cx < cols; cx++) {
    for (let rz = 0; rz < rows; rz++) {
      const r = rand();
      const wave = 0.35 + 0.3 * Math.sin(cx * 0.55 + rz * 0.8);
      let hgt = 0.12 + Math.pow(r, 2.4) * 1.5 * wave + (rand() > 0.93 ? 0.9 : 0);
      pos.set((cx - cols / 2) * spacing, 0, (rz - rows / 2) * spacing);
      scl.set(1, hgt, 1);
      m4.compose(pos, q, scl);
      inst.setMatrixAt(idx, m4);
      if (r > 0.965) col.copy(cCyan);
      else col.copy(cDark).lerp(r > 0.55 ? cHigh : cLow, Math.min(1, hgt / 1.4));
      inst.setColorAt(idx, col);
      idx++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  group.add(inst);
  const base = new THREE.Mesh(new THREE.BoxGeometry(cols * spacing + 0.5, 0.16, rows * spacing + 0.5), matDark());
  base.position.y = -0.08;
  group.add(base);
  const label = makeTextSprite("CONTRIBUTIONS — 52 WEEKS", 3.2, "#55555a");
  label.position.set(0, 2.15, 0);
  group.add(label);
  group.scale.setScalar(0.62);
  group.rotation.set(0.5, -0.55, 0);
  return {
    group,
    update(t) {
      group.rotation.y = -0.55 + Math.sin(t * 0.18) * 0.22;
      group.position.y = Math.sin(t * 0.5) * 0.08;
    },
  };
}

function buildEducationStack() {
  const group = new THREE.Group();
  const slabDefs = [
    { y: -0.55, rot: -0.22, mat: matDark(), w: 2.7 },
    { y: 0, rot: 0.14, mat: matSteel(), w: 2.45 },
    { y: 0.55, rot: -0.08, mat: matInk(), w: 2.2 },
  ];
  slabDefs.forEach((d) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(d.w, 0.5, 1.85), d.mat);
    slab.add(edgesOf(slab, 0x17181a, 0.55));
    slab.position.y = d.y;
    slab.rotation.y = d.rot;
    group.add(slab);
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 2.4, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xa7abb2, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.y = 2.0;
  group.add(beam);
  const sparks = [];
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), matSignal());
    s.userData.phase = i / 3;
    sparks.push(s);
    group.add(s);
  }
  const cap = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 10, 50), matDark());
  cap.rotation.x = Math.PI / 2;
  cap.position.y = 1.55;
  group.add(cap);
  const label = makeTextSprite("B.SC · COMPUTER SCIENCE", 2.8, "#111113");
  label.position.set(0, -1.5, 0);
  group.add(label);
  return {
    group,
    update(t) {
      cap.rotation.z = t * 0.2;
      cap.position.y = 1.55 + Math.sin(t * 0.9) * 0.07;
      for (const s of sparks) {
        const u = (t * 0.16 + s.userData.phase) % 1;
        s.position.set(Math.sin(u * 9) * 0.12, 0.85 + u * 2.2, Math.cos(u * 7) * 0.12);
        s.scale.setScalar(1 - u * 0.5);
      }
      group.rotation.y = Math.sin(t * 0.14) * 0.3;
    },
  };
}

function buildStoreShelf() {
  const group = new THREE.Group();
  const rand = mulberry32(23);
  const shelfGroup = new THREE.Group();
  const canMats = [matInk(), matGraphite(), matSteel(), matDark()];
  for (let level = 0; level < 3; level++) {
    const y = -1.05 + level * 1.05;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, 1.05), matDark());
    plank.position.y = y;
    shelfGroup.add(plank);
    let x = -1.55;
    while (x < 1.45) {
      if (rand() > 0.25) {
        const h = 0.42 + rand() * 0.3;
        const can = rand() > 0.45
          ? new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, h, 18), canMats[(rand() * 4) | 0])
          : new THREE.Mesh(new THREE.BoxGeometry(0.34, h, 0.34), canMats[(rand() * 4) | 0]);
        can.position.set(x, y + 0.07 + h / 2, (rand() - 0.5) * 0.4);
        can.rotation.y = rand() * 0.6;
        shelfGroup.add(can);
        x += 0.42 + rand() * 0.2;
      } else {
        x += 0.3;
      }
    }
  }
  shelfGroup.position.set(-1.15, 0, 0);
  shelfGroup.rotation.y = 0.28;
  group.add(shelfGroup);

  const gear = makeGear(1.05, 14, 0.36, matInk());
  gear.position.set(2.15, 0.75, -0.3);
  group.add(gear);
  const gear2 = makeGear(0.62, 10, 0.3, matSteel());
  gear2.position.set(3.25, -0.35, -0.45);
  group.add(gear2);

  const wrench = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.2, 0.11), matSteel());
  wrench.add(handle);
  const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 10, 26, 4.4), matSteel());
  jaw.position.x = 0.98;
  jaw.rotation.z = 0.7;
  wrench.add(jaw);
  const jaw2 = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.08, 10, 22, 4.4), matSteel());
  jaw2.position.x = -0.92;
  jaw2.rotation.z = -2.2;
  wrench.add(jaw2);
  wrench.position.set(0.4, -1.85, 0.9);
  wrench.rotation.set(0.25, 0.3, -0.5);
  group.add(wrench);

  const label = makeTextSprite("SHAHIN MACHINERY", 2.9, "#111113");
  label.position.set(0, 2.2, 0);
  group.add(label);
  return {
    group,
    update(t) {
      gear.userData.wheel.rotation.z = t * 0.3;
      gear2.userData.wheel.rotation.z = -t * 0.52 + 0.3;
      wrench.position.y = -1.85 + Math.sin(t * 0.8) * 0.1;
      wrench.rotation.z = -0.5 + Math.sin(t * 0.5) * 0.08;
      shelfGroup.rotation.y = 0.28 + Math.sin(t * 0.12) * 0.1;
    },
  };
}

function buildContactSignal() {
  const group = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 20), matSignal());
  group.add(core);
  const wire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.78, 1)),
    new THREE.LineBasicMaterial({ color: 0x17181a, transparent: true, opacity: 0.8 })
  );
  group.add(wire);
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.MeshBasicMaterial({ color: 0x111113, transparent: true, opacity: 0.5, depthWrite: false });
    m.userData.noFade = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.02, 8, 80), m);
    ring.userData.phase = i / 3;
    rings.push(ring);
    group.add(ring);
  }
  const orbit = new THREE.Group();
  orbit.rotation.x = 1.05;
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), i % 2 ? matInk() : matSteel());
    const a = (i / 6) * Math.PI * 2;
    c.position.set(Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9);
    c.rotation.set(i, i * 0.7, 0);
    orbit.add(c);
  }
  group.add(orbit);
  const label = makeTextSprite("GET IN TOUCH", 2.6, "#111113");
  label.position.set(0, -1.7, 0);
  group.add(label);
  return {
    group,
    update(t, dt, w) {
      const pulse = 1 + Math.sin(t * 2) * 0.12;
      core.scale.setScalar(pulse);
      wire.rotation.y = t * 0.25;
      wire.rotation.x = t * 0.1;
      orbit.rotation.y = t * 0.4;
      for (const r of rings) {
        const u = (t * 0.22 + r.userData.phase) % 1;
        r.scale.setScalar(0.7 + u * 2.1);
        r.material.opacity = (1 - u) * 0.55 * w;
        r.rotation.x = Math.PI / 2.6;
      }
    },
  };
}

/* ============================================================
   Gallery WebGL ring
   ============================================================ */
function initGallery(scene, canvas) {
  const gallery = { visible: false, rotY: 0, targetRotY: 0, vel: 0, dragging: false, moved: 0, autoPaused: reducedMotion.matches };
  const group = new THREE.Group();
  scene.add(group);
  const STEP = (Math.PI * 2) / PHOTOS.length;
  const photoMeshes = [];
  const texLoader = new THREE.TextureLoader();
  const PLANE_W = 1.5;
  const PLANE_H = 1.95;
  const PLANE_ASPECT = PLANE_W / PLANE_H;
  PHOTOS.forEach((src, i) => {
    const holder = new THREE.Group();
    holder.rotation.y = i * STEP;
    const tex = loadSizedTexture(texLoader, src, lite3d ? 640 : 1024, PLANE_ASPECT, PHOTO_FOCALS[i]);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.52, roughness: 0.65, metalness: 0.05,
    });
    // Photo on BOTH faces of the slab (like the CSS cards' visible
    // backfaces) — no more black rectangles when the ring turns.
    const edgeMat = matDark();
    const backMat = faceMat.clone();
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(PLANE_W + 0.12, PLANE_H + 0.12, 0.07),
      [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, backMat]
    );
    slab.position.z = 2.95;
    slab.userData.index = i;
    holder.add(slab);
    photoMeshes.push(slab);
    const frame = edgesOf(slab, 0x7c3aed, 0.85);
    frame.position.z = 2.95;
    holder.add(frame);
    const spr = makeTextSprite(CAPTIONS[i], 1.5, "#111113");
    spr.position.set(0, -1.38, 2.95);
    holder.add(spr);
    group.add(holder);
  });
  const track = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.016, 8, 120),
    new THREE.MeshBasicMaterial({ color: 0x0d9488, transparent: true, opacity: 0.45 }));
  track.rotation.x = Math.PI / 2;
  track.position.y = -1.78;
  group.add(track);
  group.position.y = 0.08;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let lastX = 0;
  let downX = 0;
  canvas.addEventListener("pointerdown", (e) => {
    gallery.dragging = true;
    gallery.started = true;
    gallery.moved = 0;
    gallery.vel = 0;
    lastX = downX = e.clientX;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* noop */ }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!gallery.dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    // Displacement from the tap point (not cumulative jitter) decides
    // drag-vs-tap — touch taps wander a few px and must still open.
    gallery.moved = Math.max(gallery.moved, Math.abs(e.clientX - downX));
    gallery.targetRotY += dx * 0.005;
    gallery.vel = dx * 0.005;
  });
  const endDrag = (e) => {
    if (!gallery.dragging) return;
    gallery.dragging = false;
    if (gallery.moved < 12 && e && e.type === "pointerup") {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, gallery.camera);
      const hits = raycaster.intersectObjects(photoMeshes, false);
      if (hits.length) {
        window.dispatchEvent(new CustomEvent("gallery:open", {
          detail: { index: hits[0].object.userData.index, opener: canvas },
        }));
      }
    } else {
      gallery.targetRotY += THREE.MathUtils.clamp(gallery.vel * 10, -0.7, 0.7);
    }
    gallery.vel = 0;
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  const announcement = document.getElementById("gallery-announcement");
  const dotButtons = Array.from(document.querySelectorAll("#gallery-dots [data-dot]"));
  const pauseBtn = document.getElementById("gallery-pause");
  const pauseIcon = document.getElementById("gallery-pause-icon");
  const playIcon = document.getElementById("gallery-play-icon");
  const activeIndex = () => {
    const wrapped = ((Math.round(-gallery.targetRotY / STEP) % 7) + 7) % 7;
    return wrapped;
  };
  const syncDots = () => {
    const a = activeIndex();
    dotButtons.forEach((btn, i) => {
      if (i === a) btn.setAttribute("aria-current", "true");
      else btn.removeAttribute("aria-current");
    });
    return a;
  };
  const goTo = (idx, announce = true) => {
    const n = ((idx % 7) + 7) % 7;
    const target = -n * STEP;
    let delta = ((target - gallery.targetRotY) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    gallery.targetRotY += delta;
    syncDots();
    if (announce && announcement) announcement.textContent = `Frame ${n + 1} of 7: ${CAPTIONS[n]}`;
  };
  const syncPause = () => {
    if (!pauseBtn) return;
    pauseBtn.setAttribute("aria-label", gallery.autoPaused ? "Resume automatic gallery spin" : "Pause automatic gallery spin");
    pauseBtn.setAttribute("aria-pressed", String(gallery.autoPaused));
    if (pauseIcon) { if (gallery.autoPaused) pauseIcon.setAttribute("hidden", ""); else pauseIcon.removeAttribute("hidden"); }
    if (playIcon) { if (gallery.autoPaused) playIcon.removeAttribute("hidden"); else playIcon.setAttribute("hidden", ""); }
  };
  pauseBtn?.addEventListener("click", () => { gallery.autoPaused = !gallery.autoPaused; syncPause(); });
  reducedMotion.addEventListener?.("change", (e) => { gallery.autoPaused = e.matches; syncPause(); });
  document.getElementById("gallery-prev")?.addEventListener("click", () => goTo(activeIndex() - 1));
  document.getElementById("gallery-next")?.addEventListener("click", () => goTo(activeIndex() + 1));
  dotButtons.forEach((btn, i) => {
    btn.addEventListener("click", () => goTo(i));
    btn.addEventListener("focus", () => goTo(i, false));
  });
  // Arrows work anywhere inside the gallery widget (canvas, dots, buttons),
  // as they did with the CSS ring's root-level handler.
  const galleryWrap = document.getElementById("gallery-webgl-wrap");
  galleryWrap?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); goTo(activeIndex() - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); goTo(activeIndex() + 1); }
  });
  syncPause();

  gallery.update = (dt) => {
    if (!gallery.dragging && !gallery.autoPaused && !reducedMotion.matches) {
      gallery.targetRotY -= dt * 0.16;
    }
    gallery.rotY = THREE.MathUtils.damp(gallery.rotY, gallery.targetRotY, 7, dt || 0.016);
    group.rotation.y = gallery.rotY;
    syncDots();
  };
  return gallery;
}

/* ============================================================
   Main init
   ============================================================ */
let RoomEnvironment = null;
if (!lite3d) {
  try {
    ({ RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js"));
  } catch {
    RoomEnvironment = null; /* lights alone still carry the materials */
  }
}

function fail3d() {
  /* The CSS fallback ring's JS (script.js) decides at parse time whether
     .has-webgl is present, so simply removing the class here would leave
     a static, dead-controls ring. Instead: remember the failure for this
     tab session and reload once — the pre-paint gate in index.html then
     skips .has-webgl and the fallback initializes fully. The session flag
     prevents a reload loop; if storage is unavailable we just unclass. */
  try {
    if (!window.sessionStorage.getItem("scene3d-off")) {
      window.sessionStorage.setItem("scene3d-off", "1");
      window.location.reload();
      return;
    }
  } catch { /* storage unavailable: fall through */ }
  html.classList.remove("has-webgl");
}

function init() {
  /* Fallback mode already decided for this tab (see the gate in
     index.html): don't even attempt WebGL contexts. */
  try {
    if (window.sessionStorage.getItem("scene3d-off")) {
      html.classList.remove("has-webgl");
      return;
    }
  } catch { /* storage unavailable: attempt init as usual */ }
  const showBg = desktop3d.matches;
  const bgCanvas = document.getElementById("webgl-bg");
  const galleryCanvas = document.getElementById("gallery-webgl");
  const chapterEls = Array.from(document.querySelectorAll("[data-chapter]"))
    .sort((a, b) => Number(a.dataset.chapter) - Number(b.dataset.chapter));
  if ((showBg && !bgCanvas) || chapterEls.length === 0) { fail3d(); return; }

  let renderer = null;
  let galleryRenderer = null;
  try {
    if (showBg) {
      renderer = new THREE.WebGLRenderer({
        canvas: bgCanvas, antialias: !lite3d, alpha: true,
        powerPreference: lite3d ? "low-power" : "high-performance",
      });
    }
    if (galleryCanvas) {
      galleryRenderer = new THREE.WebGLRenderer({ canvas: galleryCanvas, antialias: !lite3d, alpha: true });
    }
  } catch {
    fail3d();
    return;
  }
  if (showBg) {
    const maxPR = lite3d ? 1.15 : Math.min(window.devicePixelRatio || 1, isCoarse ? 1.6 : 2);
    renderer.setPixelRatio(maxPR);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
  }
  if (galleryRenderer) {
    galleryRenderer.setPixelRatio(lite3d ? 1.2 : Math.min(window.devicePixelRatio || 1, 2));
    galleryRenderer.setClearColor(0x000000, 0);
    galleryRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    galleryRenderer.toneMappingExposure = 1.08;
  }

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xe9f6f1, 0.02);
  addLights(scene);
  if (showBg && RoomEnvironment) {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    } catch { /* env map is a bonus, not a requirement */ }
  }
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
  camera.position.set(0, 1.4, 10);

  /* Build the nine stations. */
  const texLoader = new THREE.TextureLoader();
  const builders = [
    buildHeroMachine,
    buildBlueprint,
    () => buildGalleryHalo(texLoader),
    buildJourneyPath,
    buildGithubVoxels,
    buildEducationStack,
    buildStoreShelf,
    buildContactSignal,
  ];
  const stations = showBg ? builders.map((build, i) => {
    const { group, update } = build();
    const y = -i * STATION_GAP;
    group.position.set(SIDE_X[i] || 0, y, i === 2 ? -1.2 : 0);
    const halo = haloRing(3.5, new THREE.MeshBasicMaterial({ color: 0x0f766e, transparent: true, opacity: 0.18 }));
    group.add(halo);
    scene.add(group);
    const fadeMats = [];
    group.traverse((obj) => {
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m.userData.noFade) continue;
          m.transparent = true;
          fadeMats.push({ mat: m, base: m.opacity });
        }
      }
    });
    return { group, update, fadeMats, index: i, signX: Math.sign(SIDE_X[i]) || 1, x: SIDE_X[i] || 0, y };
  }) : [];

  /* Global drifting dust between stations. */
  const dustCount = lite3d ? 180 : isCoarse ? 380 : 750;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustCol = new Float32Array(dustCount * 3);
  const rand = mulberry32(99);
  const cInk = new THREE.Color(0x059669);
  const cCyan = new THREE.Color(0x0d9488);
  const cMid = new THREE.Color(0x8b5cf6);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rand() - 0.5) * 30;
    dustPos[i * 3 + 1] = 6 - rand() * 46;
    dustPos[i * 3 + 2] = -8 + rand() * 13;
    const c = rand() > 0.82 ? cCyan : rand() > 0.55 ? cInk : cMid;
    dustCol[i * 3] = c.r; dustCol[i * 3 + 1] = c.g; dustCol[i * 3 + 2] = c.b;
  }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("color", new THREE.BufferAttribute(dustCol, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 0.05, vertexColors: true, transparent: true, opacity: 0.75, sizeAttenuation: true, depthWrite: false,
  }));
  if (showBg) scene.add(dust);

  /* Gallery scene. */
  let gallery = null;
  let galleryScene = null;
  let galleryCamera = null;
  if (galleryRenderer && galleryCanvas) {
    try {
      galleryScene = new THREE.Scene();
      galleryScene.fog = new THREE.FogExp2(0xe9f6f1, 0.012);
      addLights(galleryScene);
      if (RoomEnvironment) {
        try {
          const pmrem = new THREE.PMREMGenerator(galleryRenderer);
          galleryScene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        } catch { /* noop */ }
      }
      galleryCamera = new THREE.PerspectiveCamera(42, 1.6, 0.1, 80);
      galleryCamera.position.set(0, 0.3, 8.4);
      galleryCamera.lookAt(0, 0, 0);
      gallery = initGallery(galleryScene, galleryCanvas);
      gallery.camera = galleryCamera;
    } catch {
      /* Gallery-only failure must not leave an empty widget behind:
         fall back to the fully-working CSS ring (reloads once). */
      fail3d();
      return;
    }
  }

  /* Chapter HUD (dot rail, desktop only via CSS). */
  const hud = document.createElement("nav");
  hud.className = "chapter-hud";
  hud.setAttribute("aria-label", "Chapters");
  const hudLinks = chapterEls.map((el, i) => {
    const a = document.createElement("a");
    a.href = `#${el.id || "hero"}`;
    a.innerHTML = `<span class="hud-label">${CHAPTER_NAMES[i] || ""}</span><span class="hud-dot" aria-hidden="true"></span>`;
    a.setAttribute("aria-label", `Go to ${CHAPTER_NAMES[i] || "section"}`);
    hud.appendChild(a);
    return a;
  });
  if (showBg) document.body.appendChild(hud);
  let hudActive = -1;
  const syncHud = (idx) => {
    if (idx === hudActive) return;
    hudActive = idx;
    hudLinks.forEach((a, i) => a.classList.toggle("is-active", i === idx));
  };

  /* DOM 3D: sections tilt as they fly past center; hero photo tilts
     with the pointer (fine pointers, motion allowed). */
  if (showBg) chapterEls.forEach((el) => el.classList.add("fly-panel"));
  const heroPhoto = document.querySelector(".hero-photo-wrap");
  const heroSection = document.getElementById("hero");
  let tiltX = 0; let tiltY = 0; let tiltTX = 0; let tiltTY = 0;
  if (finePointer && heroPhoto && heroSection) {
    heroSection.addEventListener("pointermove", (e) => {
      if (reducedMotion.matches) return;
      const r = heroPhoto.getBoundingClientRect();
      if (!r.width) return;
      const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
      tiltTY = THREE.MathUtils.clamp(nx, -1.4, 1.4) * 13;
      tiltTX = THREE.MathUtils.clamp(-ny, -1.4, 1.4) * 10;
    }, { passive: true });
    heroSection.addEventListener("pointerleave", () => { tiltTX = 0; tiltTY = 0; });
  }
  const applyFly = () => {
    if (!showBg || lite3d || reducedMotion.matches) return;
    const vh = window.innerHeight;
    for (const el of chapterEls) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) {
        if (el.style.transform) el.style.transform = "";
        continue;
      }
      const n = THREE.MathUtils.clamp((r.top + r.height / 2 - vh / 2) / (vh * 0.8), -1.6, 1.6);
      const an = Math.abs(n);
      el.style.transform = `perspective(1500px) rotateX(${(-n * 6.5).toFixed(2)}deg) translateY(${(n * 16).toFixed(1)}px) scale(${(1 - Math.min(an, 1) * 0.035).toFixed(3)})`;
    }
  };

  /* Scroll → continuous chapter index. */
  let centers = [];
  const computeCenters = () => {
    if (!showBg) return;
    const vh = window.innerHeight;
    centers = chapterEls.map((el) => {
      const r = el.getBoundingClientRect();
      return Math.max(0, r.top + window.scrollY + r.height / 2 - vh / 2);
    });
    for (let i = 1; i < centers.length; i++) centers[i] = Math.max(centers[i], centers[i - 1] + 1);
  };
  const chapterAt = (y) => {
    if (!centers.length) return 0;
    if (y <= centers[0]) return 0;
    for (let i = 1; i < centers.length; i++) {
      if (y <= centers[i]) {
        const span = Math.max(centers[i] - centers[i - 1], 1);
        return i - 1 + (y - centers[i - 1]) / span;
      }
    }
    return centers.length - 1;
  };

  /* Pointer parallax for the camera. */
  let mouseX = 0; let mouseY = 0; let mouseTX = 0; let mouseTY = 0;
  if (finePointer && !isCoarse) {
    window.addEventListener("pointermove", (e) => {
      mouseTX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseTY = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  const camPos = new THREE.Vector3(0, 1.4, 10);
  const camTarget = new THREE.Vector3(0, 0, 0);
  const desiredPos = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  const smooth01 = (x) => { x = THREE.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  /* Resize. The background world only runs on desktop, where the
     canvas is masked to the two strips beside the 960px column
     (style.css --main-col-half: 488px = 960/2 + 8px gap). Centre each
     station in its strip: the strip's centre sits at NDC
     0.5 + 488/width, and with the camera/target X-factors in frame()
     (0.08 each) a station at world X projects to roughly
     X·(1−0.08−0.08) / (camZ·tan(hFov/2)) — solved below for X. */
  let camZ = 8.8;
  const resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (showBg) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camZ = camera.aspect < 0.75 ? 13.5 : camera.aspect < 1.15 ? 10.5 : 8.8;
      const tanh = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
      const gutterCentreNdc = 0.5 + 488 / w;
      const stationAbsX = THREE.MathUtils.clamp((gutterCentreNdc * camZ * tanh) / 0.84, 4.5, 9);
      for (const st of stations) {
        st.x = st.signX * stationAbsX;
        st.group.position.x = st.x;
      }
      camera.updateProjectionMatrix();
    }
    if (galleryRenderer && galleryCanvas) {
      const cw = galleryCanvas.clientWidth || galleryCanvas.parentElement.clientWidth || 800;
      const ch = galleryCanvas.clientHeight || 420;
      galleryRenderer.setSize(cw, ch, false);
      galleryCamera.aspect = cw / ch;
      // Frame the ring big like the CSS carousel did: the front plane
      // should fill ~60% of the canvas height, sides cropping off-edge.
      if (galleryCamera.aspect < 1) {
        galleryCamera.fov = 50;
        galleryCamera.position.z = 6.6;
      } else if (galleryCamera.aspect < 1.35) {
        galleryCamera.fov = 45;
        galleryCamera.position.z = 6.9;
      } else {
        galleryCamera.fov = 41;
        galleryCamera.position.z = 7.0;
      }
      galleryCamera.lookAt(0, 0, 0);
      galleryCamera.updateProjectionMatrix();
    }
    computeCenters();
  };
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  });
  window.addEventListener("load", computeCenters);
  if (document.fonts?.ready) document.fonts.ready.then(computeCenters).catch(() => {});

  /* Gallery render gating: only while near the viewport. */
  let galleryVisible = false;
  if (galleryCanvas) {
    const gio = new IntersectionObserver((entries) => {
      galleryVisible = entries[0]?.isIntersecting ?? false;
    }, { rootMargin: "240px 0px" });
    gio.observe(galleryCanvas);
  }

  resize();
  window.__scene3dReady = true;
  html.dataset.scene3d = "ready";
  html.dataset.lite3d = String(lite3d);

  let last = performance.now();
  let animTime = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    /* Low-end phones render at ~30 fps: slow mechanical motion (gears,
       orbits, the photo ring) stays smooth, battery/GPU cost halves. */
    if (lite3d && now - last < 33) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (document.hidden) return;
    const isPaused = reducedMotion.matches;
    if (!isPaused) animTime += dt;
    const animDt = isPaused ? 0 : dt;

    if (showBg) {
      const floatIdx = chapterAt(window.scrollY || 0);
      syncHud(Math.round(floatIdx));

      // Camera keyframes interpolated between neighbouring stations.
      // Small X-factors keep the camera near centre so each station
      // stays framed in its side strip (see resize()).
      const i0 = Math.floor(floatIdx);
      const i1 = Math.min(i0 + 1, stations.length - 1);
      const f = smooth01(floatIdx - i0);
      const stA = stations[i0];
      const stB = stations[i1];
      const stationX = THREE.MathUtils.lerp(stA.x, stB.x, f);
      const stationY = THREE.MathUtils.lerp(stA.y, stB.y, f);
      mouseX = THREE.MathUtils.damp(mouseX, mouseTX, 4, dt);
      mouseY = THREE.MathUtils.damp(mouseY, mouseTY, 4, dt);
      const par = reducedMotion.matches ? 0 : 1;
      desiredPos.set(
        -stationX * 0.08 + mouseX * 0.85 * par,
        stationY + 1.35 - mouseY * 0.5 * par,
        camZ
      );
      desiredTarget.set(
        stationX * 0.08 + mouseX * 0.3 * par,
        stationY - 0.1 - mouseY * 0.25 * par,
        0
      );
      const k = 1 - Math.exp(-3.4 * dt);
      camPos.lerp(desiredPos, k);
      camTarget.lerp(desiredTarget, k);
      camera.position.copy(camPos);
      camera.lookAt(camTarget);

      // Stations: fade/visibility by proximity, run their animations.
      for (const st of stations) {
        const w = Math.pow(smooth01(1 - Math.abs(floatIdx - st.index)), 1.4);
        const visible = w > 0.02;
        st.group.visible = visible;
        if (!visible) continue;
        for (const rec of st.fadeMats) rec.mat.opacity = rec.base * w;
        st.update(animTime, animDt, w, dt);
      }
      dust.rotation.y = animTime * 0.008;
      dust.position.y = Math.sin(animTime * 0.1) * 0.15;

      renderer.render(scene, camera);
    }

    if (galleryRenderer && galleryScene && galleryVisible && !document.hidden) {
      if (gallery) gallery.update(dt);
      galleryRenderer.render(galleryScene, galleryCamera);
    }

    applyFly();
    if (heroPhoto && finePointer && !reducedMotion.matches) {
      tiltX = THREE.MathUtils.damp(tiltX, tiltTX, 6, dt);
      tiltY = THREE.MathUtils.damp(tiltY, tiltTY, 6, dt);
      if (Math.abs(tiltX) > 0.01 || Math.abs(tiltY) > 0.01 || tiltTX !== 0 || tiltTY !== 0) {
        heroPhoto.style.transform = `perspective(950px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
      } else if (heroPhoto.style.transform) {
        heroPhoto.style.transform = "";
      }
    }
  };
  requestAnimationFrame(frame);

  /* Context loss: drop .has-webgl so fallbacks return next visit
     (the already-running DOM fallbacks are unaffected this visit
     except the gallery ring, which stays static). */
  if (showBg) bgCanvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    fail3d();
  });
}

try {
  init();
} catch (err) {
  console.error("3D scenes failed to initialize; showing fallbacks.", err);
  fail3d();
}

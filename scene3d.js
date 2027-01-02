/* ============================================================
   scene3d.js — the in-container 3D layer of the portfolio.
   One Three.js renderer: #gallery-webgl, the "Life In Frames"
   photo ring inside the main container — drag to spin, click a
   frame to open the lightbox (handled by script.js via the
   "gallery:open" event). It also drives the hero photo's pointer
   tilt (a preserve-3d stack inside the container).

   There is deliberately NO 3D outside the main container: the
   fixed background scene (chapter stations in the side strips,
   camera flight, dust, chapter HUD, section fly-tilts) has been
   removed completely. Outside the container only color animates
   — the CSS aurora layer (.color-bg in style.css).

   If anything here fails (no WebGL, CDN blocked), init() aborts
   and .has-webgl is removed so index.html fallbacks (the CSS ring
   gallery) take over. Reduced-motion freezes the ring's autonomous
   rotation; dragging still works.
   ============================================================ */
import * as THREE from "three";

const html = document.documentElement;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(pointer: fine)").matches;
const isCoarse = window.matchMedia("(pointer: coarse)").matches;
const CAPTIONS = [
  "01 — PRESENCE", "02 — FOCUS", "03 — STILL", "04 — FORM",
  "05 — LIFE", "06 — TERRAIN", "07 — EQUILIBRIUM",
  "08 — SHADE", "09 — PORTRAIT", "10 — NIGHT", "11 — HERITAGE",
];
const PHOTOS = [
  "assets/sayid1.jpg", "assets/sayid2.jpg", "assets/sayid3.jpg",
  "assets/sayid4.jpg", "assets/sayid5.jpg", "assets/sayid6.jpg",
  "assets/sayid7.jpg", "assets/sayid8.jpg", "assets/sayid9.png",
  "assets/sayid10.jpg", "assets/sayid11.jpg",
];
/* Focal points matching the CSS ring's per-photo object-position. */
const PHOTO_FOCALS = [
  [0.5, 0.22], [0.5, 0.18], [0.5, 0.2], [0.5, 0.22],
  [0.5, 0.22], [0.5, 0.5], [0.5, 0.5],
  [0.5, 0.38], [0.5, 0.35], [0.5, 0.4], [0.5, 0.25],
];

/* Low-end phone tier (e.g. Helio G-class, 4 GB RAM): coarse pointer on a
   small screen, or a device reporting little memory / few cores. The
   gallery keeps its shape but renders at lower resolution and ~30 fps,
   without antialiasing or the environment map, with smaller textures. */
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
   point (fractions from the image's top-left, like the CSS ring cards'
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

/* Gallery slab edge material (the photo faces carry the color). */
const matDark = () => new THREE.MeshStandardMaterial({ color: 0x4d5d66, metalness: 0.7, roughness: 0.5, envMapIntensity: 0.7 });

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

function makeTextSprite(text, worldW, color = "#111113") {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 192;
  const ctx = c.getContext("2d");
  ctx.font = '700 72px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.beginPath();
  ctx.moveTo(54, 22);
  ctx.arcTo(1000, 22, 1000, 52, 30);
  ctx.arcTo(1000, 170, 970, 170, 30);
  ctx.arcTo(24, 170, 24, 140, 30);
  ctx.arcTo(24, 22, 54, 22, 30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(124,58,237,0.72)";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.fillText(text, 512, 96, 920);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  spr.scale.set(worldW, worldW * (192 / 1024), 1);
  return spr;
}

function edgesOf(mesh, color = 0x17181a, opacity = 0.9) {
  return new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity })
  );
}

/* ============================================================
   Gallery WebGL ring (inside the main container)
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
    // Photo colors should come directly from the source image. Lighting and
    // the emissive map were stacking on the texture and washing highlights
    // toward white, so the two photo faces use an unlit, un-tone-mapped mat.
    const faceMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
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
    const captionHeight = 1.5 * (192 / 1024);
    const slabBottom = (PLANE_H + 0.12) / 2;
    // Keep the caption tucked closer to the frame on touch screens.
    const captionGap = isCoarse ? 0.02 : 0.04;
    spr.position.set(0, -slabBottom - captionGap - captionHeight / 2, 3.04);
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
        // A touch tap is followed by compatibility mouse events; with
        // the lightbox already open here, that click lands on its
        // overlay and would close it instantly. Canceling the
        // pointerup suppresses it where supported — script.js also
        // ignores overlay clicks right after opening, as a backstop.
        try { e.preventDefault(); } catch { /* noop */ }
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
    const wrapped = ((Math.round(-gallery.targetRotY / STEP) % PHOTOS.length) + PHOTOS.length) % PHOTOS.length;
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
    const n = ((idx % PHOTOS.length) + PHOTOS.length) % PHOTOS.length;
    const target = -n * STEP;
    let delta = ((target - gallery.targetRotY) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    gallery.targetRotY += delta;
    syncDots();
    if (announce && announcement) announcement.textContent = `Frame ${n + 1} of ${PHOTOS.length}: ${CAPTIONS[n]}`;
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
     index.html): don't even attempt a WebGL context. */
  try {
    if (window.sessionStorage.getItem("scene3d-off")) {
      html.classList.remove("has-webgl");
      return;
    }
  } catch { /* storage unavailable: attempt init as usual */ }
  const galleryCanvas = document.getElementById("gallery-webgl");
  if (!galleryCanvas) { fail3d(); return; }

  let galleryRenderer = null;
  try {
    galleryRenderer = new THREE.WebGLRenderer({ canvas: galleryCanvas, antialias: !lite3d, alpha: true });
  } catch {
    fail3d();
    return;
  }
  galleryRenderer.setPixelRatio(lite3d ? 1.2 : Math.min(window.devicePixelRatio || 1, 2));
  galleryRenderer.setClearColor(0x000000, 0);
  galleryRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  galleryRenderer.toneMappingExposure = 1.08;

  /* Gallery scene (inside the main container — the only WebGL scene). */
  let gallery = null;
  let galleryScene = null;
  let galleryCamera = null;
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
    /* Gallery failure must not leave an empty widget behind:
       fall back to the fully-working CSS ring (reloads once). */
    fail3d();
    return;
  }

  /* Hero photo tilt: the preserve-3d stack inside the hero tilts with
     the pointer (fine pointers, motion allowed). */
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

  /* Resize the gallery canvas to its widget box. */
  const resize = () => {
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
  };
  // Mobile browser chrome and orientation changes can resize the canvas
  // without a reliable window resize event. Follow the element itself so
  // the renderer and camera always match its current CSS dimensions.
  const galleryResizeObserver = new ResizeObserver(resize);
  galleryResizeObserver.observe(galleryCanvas);

  /* Gallery render gating: only while near the viewport. */
  let galleryVisible = false;
  const gio = new IntersectionObserver((entries) => {
    galleryVisible = entries[0]?.isIntersecting ?? false;
  }, { rootMargin: "240px 0px" });
  gio.observe(galleryCanvas);

  resize();
  window.__scene3dReady = true;
  html.dataset.scene3d = "ready";
  html.dataset.lite3d = String(lite3d);

  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    /* Low-end phones render at ~30 fps: the photo ring stays smooth,
       battery/GPU cost halves. */
    if (lite3d && now - last < 33) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (document.hidden) return;

    if (galleryRenderer && galleryScene && galleryVisible && !document.hidden) {
      if (gallery) gallery.update(dt);
      galleryRenderer.render(galleryScene, galleryCamera);
    }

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
}

try {
  init();
} catch (err) {
  console.error("3D gallery failed to initialize; showing fallback.", err);
  fail3d();
}

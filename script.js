/* Page behavior (vanilla JS):
   - header/nav, scrollspy, mobile sheet, copy buttons, store status
   - GalleryRing: CSS 3D ring + lightbox Dialog (fallback when WebGL is
     unavailable; with WebGL, scene3d.js renders the ring and opens
     frames here via the "gallery:open" event)
   - GitHubProfile: GitHub API + fallback + contribution chart
   - StoreStatus: Asia/Dhaka open/closed pill */
(() => {
  "use strict";

  const EMAIL = "sayid2kx@gmail.com";
  const STORE_ADDRESS =
    "Shahin Machinery and Hardware Store, B.O.C More, Ray Bazar, Atharabari, Ishwargonj, Mymensingh";
  const MAPS_URL = "https://share.google/M3bdx9U0iHBYfvYTG";
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const smoothBehavior = prefersReducedMotion.matches ? "auto" : "smooth";

  const COPY_ICON =
    '<svg class="icon-16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
  const CHECK_ICON =
    '<svg class="icon-16 icon-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

  /* ---------- Footer year ---------- */
  const footerYear = document.getElementById("footer-year");
  if (footerYear) footerYear.textContent = String(new Date().getFullYear());

  /* ---------- Scroll-to-top (shared) ---------- */
  const scrollToTop = (event) => {
    if (event) event.preventDefault();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };
  document.querySelectorAll("[data-scroll-top]").forEach((el) => {
    el.addEventListener("click", scrollToTop);
  });

  /* ---------- Header scrolled state + scroll progress spring + back-to-top ---------- */
  const header = document.getElementById("site-header");
  const scrollTopBtn = document.getElementById("scroll-top-btn");
  const progressEl = document.getElementById("scroll-progress");
  let ticking = false;

  const spring = { x: 0, v: 0, target: 0, raf: 0, last: 0, running: false };
  const springFrame = (now) => {
    const dt = Math.min((now - spring.last) / 1000, 0.05) || 0.016;
    spring.last = now;
    const stiffness = 120, damping = 30;
    const accel = -stiffness * (spring.x - spring.target) - damping * spring.v;
    spring.v += accel * dt;
    spring.x += spring.v * dt;
    if (Math.abs(spring.v) < 0.001 && Math.abs(spring.x - spring.target) < 0.001) {
      spring.x = spring.target; spring.v = 0;
      if (progressEl) progressEl.style.transform = `scaleX(${spring.x})`;
      spring.running = false;
      return;
    }
    if (progressEl) progressEl.style.transform = `scaleX(${Math.min(1, Math.max(0, spring.x))})`;
    spring.raf = requestAnimationFrame(springFrame);
  };
  const kickSpring = () => {
    if (spring.running) return;
    spring.running = true;
    spring.last = performance.now();
    spring.raf = requestAnimationFrame(springFrame);
  };

  const updateScrollState = () => {
    const y = window.scrollY || document.documentElement.scrollTop;
    header?.classList.toggle("is-scrolled", y > 20);
    if (scrollTopBtn) {
      const show = y > 400;
      if (show) { scrollTopBtn.hidden = false; requestAnimationFrame(() => scrollTopBtn.classList.add("is-visible")); }
      else { scrollTopBtn.classList.remove("is-visible"); scrollTopBtn.hidden = true; }
    }
    const max = document.documentElement.scrollHeight - window.innerHeight;
    spring.target = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
    kickSpring();
    if (y < 160) setActiveSection("");
    ticking = false;
  };
  const requestScrollUpdate = () => {
    if (ticking) return;
    window.requestAnimationFrame(updateScrollState);
    ticking = true;
  };
  window.addEventListener("scroll", requestScrollUpdate, { passive: true });
  scrollTopBtn?.addEventListener("click", (event) => scrollToTop(event));

  /* ---------- Scrollspy ---------- */
  const spyIds = ["about", "gallery", "journey", "github", "education", "store", "contact"];
  function setActiveSection(id) {
    document.querySelectorAll("[data-spy]").forEach((link) => {
      const active = link.getAttribute("data-spy") === id && id !== "";
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  {
    const sections = spyIds.map((id) => document.getElementById(id)).filter(Boolean);
    if (sections.length && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          if (window.scrollY < 160) return;
          for (const entry of entries) {
            if (entry.isIntersecting) setActiveSection(entry.target.id);
          }
        },
        { rootMargin: "-40% 0px -48% 0px", threshold: 0 }
      );
      sections.forEach((s) => io.observe(s));
    }
  }
  updateScrollState();

  /* ---------- Mobile sheet ---------- */
  const sheetTrigger = document.getElementById("sheet-trigger");
  const sheetPanel = document.getElementById("mobile-sheet");
  const sheetOverlay = document.getElementById("sheet-overlay");
  const sheetClose = document.getElementById("sheet-close");
  let sheetOpen = false;
  const sheetFocusables = () =>
    sheetPanel ? Array.from(sheetPanel.querySelectorAll('a[href], button:not([hidden])')) : [];
  const openSheet = () => {
    if (!sheetPanel || sheetOpen) return;
    sheetOpen = true;
    sheetPanel.classList.add("is-open");
    sheetOverlay?.classList.add("is-open");
    sheetPanel.setAttribute("aria-hidden", "false");
    sheetTrigger?.setAttribute("aria-expanded", "true");
    document.body.classList.add("sheet-open");
    sheetClose?.focus();
  };
  const closeSheet = (returnFocus) => {
    if (!sheetPanel || !sheetOpen) return;
    sheetOpen = false;
    sheetPanel.classList.remove("is-open");
    sheetOverlay?.classList.remove("is-open");
    sheetPanel.setAttribute("aria-hidden", "true");
    sheetTrigger?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("sheet-open");
    if (returnFocus) sheetTrigger?.focus();
  };
  sheetTrigger?.addEventListener("click", openSheet);
  sheetClose?.addEventListener("click", () => closeSheet(true));
  sheetOverlay?.addEventListener("click", () => closeSheet(true));
  sheetPanel?.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener("click", () => closeSheet(false)));
  sheetPanel?.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      const items = sheetFocusables();
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });

  /* ---------- Store status (Asia/Dhaka 9:30 AM - 11:30 PM) ---------- */
  function computeStoreStatus() {
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Dhaka", hour12: false, hour: "numeric", minute: "numeric",
      }).formatToParts(new Date());
      const hourPart = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
      const minPart = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
      const totalMinutes = (hourPart === 24 ? 0 : hourPart) * 60 + minPart;
      const openMinutes = 9 * 60 + 30;
      const closeMinutes = 23 * 60 + 30;
      if (totalMinutes >= openMinutes && totalMinutes < closeMinutes) {
        return { isOpen: true, label: "Open now", detail: "Closes 11:30 PM BST" };
      }
      return { isOpen: false, label: "Closed now", detail: "Opens 9:30 AM BST" };
    } catch {
      return { isOpen: true, label: "Daily", detail: "9:30 AM – 11:30 PM" };
    }
  }
  function renderStoreStatuses() {
    const status = computeStoreStatus();
    document.querySelectorAll("[data-store-status]").forEach((el) => {
      const compact = el.getAttribute("data-compact") === "true";
      el.classList.toggle("is-open", status.isOpen);
      el.classList.toggle("is-closed", !status.isOpen);
      el.innerHTML =
        '<span class="store-status-dot" aria-hidden="true"></span>' +
        `<span>${status.label}</span>` +
        (compact ? "" : `<span class="store-status-detail">· ${status.detail}</span>`);
    });
  }
  renderStoreStatuses();
  setInterval(renderStoreStatuses, 60000);

  /* ---------- Copy email / address ---------- */
  function wireCopy(buttonId, statusId, text, copiedLabel, srText, fallback) {
    const btn = document.getElementById(buttonId);
    const statusEl = document.getElementById(statusId);
    if (!btn) return;
    const original = btn.innerHTML;
    let timer = 0;
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);
        btn.innerHTML = `${CHECK_ICON}<span>${copiedLabel}</span>`;
        if (statusEl) statusEl.textContent = srText;
        clearTimeout(timer);
        timer = setTimeout(() => {
          btn.innerHTML = original;
          if (statusEl) statusEl.textContent = "";
        }, 2400);
      } catch {
        fallback();
      }
    });
  }
  wireCopy("copy-email-btn", "copy-email-status", EMAIL, "Copied", `${EMAIL} copied to clipboard.`, () => {
    window.location.href = `mailto:${EMAIL}`;
  });
  wireCopy("copy-address-btn", "copy-address-status", STORE_ADDRESS, "Address Copied", "Store address copied to clipboard.", () => {
    window.open(MAPS_URL, "_blank", "noopener,noreferrer");
  });

  /* ---------- Reveal on scroll (framer-motion whileInView) ---------- */
  if (!prefersReducedMotion.matches && "IntersectionObserver" in window) {
    const targets = document.querySelectorAll("[data-reveal], .reveal-target");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) { entry.target.classList.add("is-in"); io.unobserve(entry.target); }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    targets.forEach((el) => io.observe(el));
    const dotIo = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) { entry.target.classList.add("is-in"); dotIo.unobserve(entry.target); }
        });
      },
      { threshold: 0.5 }
    );
    document.querySelectorAll("[data-reveal-dot]").forEach((el) => dotIo.observe(el));
  } else {
    document.querySelectorAll("[data-reveal], .reveal-target").forEach((el) => el.classList.add("is-in"));
    document.querySelectorAll("[data-reveal-dot]").forEach((el) => el.classList.add("is-in"));
  }

  /* ---------- Motion system ----------
     Split headings, scroll entrances, parallax + scroll-velocity skew,
     journey line draw, card spotlight, magnetic buttons. All gated on
     prefers-reduced-motion (CSS entrance states also require no-preference
     + .motion-ready, so content is never hidden for reduced/no-JS users). */
  window.__motionInit = true;
  const finePointer = window.matchMedia("(pointer: fine)");

  // Shared rise reveal for eyebrows/subcopy without per-element HTML churn.
  document.querySelectorAll(".eyebrow, .section-sub").forEach((el) => {
    if (!el.hasAttribute("data-motion")) {
      el.setAttribute("data-motion", "rise");
      el.style.setProperty("--d", el.classList.contains("section-sub") ? ".15s" : "0s");
    }
  });

  // Word-masked split headings; screen readers hear the aria-label text.
  if (!prefersReducedMotion.matches) {
    document.querySelectorAll("[data-split]").forEach((el) => {
      const text = el.textContent.replace(/\s+/g, " ").trim();
      if (!text) return;
      el.setAttribute("aria-label", text);
      el.replaceChildren();
      text.split(" ").forEach((word, i) => {
        if (i) el.appendChild(document.createTextNode(" "));
        const wrap = document.createElement("span");
        wrap.className = "split-w";
        wrap.setAttribute("aria-hidden", "true");
        const inner = document.createElement("span");
        inner.className = "split-wi";
        inner.textContent = word;
        inner.style.setProperty("--wi", String(i));
        wrap.appendChild(inner);
        el.appendChild(wrap);
      });
      el.classList.add("split-ready");
    });
  }

  const motionEls = document.querySelectorAll("[data-motion], [data-motion-group], [data-split]");
  if (!prefersReducedMotion.matches && "IntersectionObserver" in window) {
    const motionIo = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) { entry.target.classList.add("is-in"); motionIo.unobserve(entry.target); }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    motionEls.forEach((el) => motionIo.observe(el));
  } else {
    motionEls.forEach((el) => el.classList.add("is-in"));
  }

  // Parallax + velocity skew + journey line draw in one settle-stopping rAF loop.
  const parallaxEls = Array.from(document.querySelectorAll("[data-parallax]"));
  const skewEls = Array.from(document.querySelectorAll("[data-skew]"));
  const journeyLines = Array.from(document.querySelectorAll(".journey-line"));
  let motionRunning = false;
  let motionLastY = window.scrollY || 0;
  let motionLastScrollAt = 0;
  let curSkew = 0;
  const motionFrame = () => {
    const vh = window.innerHeight;
    const y = window.scrollY || 0;
    const vy = y - motionLastY;
    motionLastY = y;
    const targetSkew = Math.max(-1.6, Math.min(1.6, vy * 0.05));
    curSkew += (targetSkew - curSkew) * 0.14;
    if (Math.abs(curSkew) < 0.005) curSkew = 0;
    if (skewEls.length) {
      const t = curSkew ? `skewX(${curSkew.toFixed(3)}deg)` : "";
      skewEls.forEach((el) => { el.style.transform = t; });
    }
    if (parallaxEls.length) {
      parallaxEls.forEach((el) => {
        const r = el.getBoundingClientRect();
        const off = (r.top + r.height / 2 - vh / 2) * -parseFloat(el.dataset.parallax || "0.05");
        el.style.transform = `translateY(${off.toFixed(1)}px)`;
      });
    }
    if (journeyLines.length && !prefersReducedMotion.matches) {
      journeyLines.forEach((line) => {
        const r = line.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, (vh * 0.78 - r.top) / Math.max(r.height, 1)));
        line.style.transform = `scaleY(${p.toFixed(3)})`;
      });
    }
    if (!curSkew && performance.now() - motionLastScrollAt > 160) { motionRunning = false; return; }
    requestAnimationFrame(motionFrame);
  };
  const kickMotion = () => {
    motionLastScrollAt = performance.now();
    if (!motionRunning && !prefersReducedMotion.matches) {
      motionRunning = true;
      motionLastY = window.scrollY || 0;
      requestAnimationFrame(motionFrame);
    }
  };
  if (!prefersReducedMotion.matches && (parallaxEls.length || skewEls.length || journeyLines.length)) {
    window.addEventListener("scroll", kickMotion, { passive: true });
    window.addEventListener("resize", kickMotion, { passive: true });
    kickMotion();
  }
  prefersReducedMotion.addEventListener?.("change", (e) => {
    if (!e.matches) return;
    motionEls.forEach((el) => el.classList.add("is-in"));
    document.querySelectorAll("[data-parallax], [data-skew], .journey-line").forEach((el) => { el.style.transform = ""; });
  });

  // Card spotlight: track pointer position as --mx/--my custom properties.
  if (finePointer.matches && !prefersReducedMotion.matches) {
    document.addEventListener("pointermove", (e) => {
      const card = e.target instanceof Element ? e.target.closest(".ui-card") : null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      if (!r.width || !r.height) return;
      card.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
    }, { passive: true });

    // Magnetic buttons: drift toward the cursor (clamped), spring back on leave.
    document.querySelectorAll("[data-magnetic]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = Math.max(-8, Math.min(8, (e.clientX - (r.left + r.width / 2)) * 0.22));
        const yy = Math.max(-6, Math.min(6, (e.clientY - (r.top + r.height / 2)) * 0.3));
        el.style.transform = `translate(${x.toFixed(1)}px, ${yy.toFixed(1)}px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  /* ============================================================
     GalleryRing (3D carousel + lightbox)
     ============================================================ */
  const galleryRoot = document.getElementById("gallery-ring");
  const stage = document.getElementById("ring-stage");
  const ringEl = document.getElementById("ring");
  const cells = stage ? Array.from(stage.querySelectorAll(".ring-cell")) : [];
  const ringCards = stage ? Array.from(stage.querySelectorAll(".ring-card")) : [];
  const dotsWrap = document.getElementById("gallery-dots");
  const dotButtons = dotsWrap ? Array.from(dotsWrap.querySelectorAll("[data-dot]")) : [];
  const announcementEl = document.getElementById("gallery-announcement");
  const pauseBtn = document.getElementById("gallery-pause");
  const pauseIcon = document.getElementById("gallery-pause-icon");
  const playIcon = document.getElementById("gallery-play-icon");
  const GALLERY_ITEMS = [
    { src: "assets/sayid1.jpg", label: "Everyday Presence", objectPosition: "50% 22%" },
    { src: "assets/sayid2.jpg", label: "Focused And Grounded", objectPosition: "50% 18%" },
    { src: "assets/sayid3.jpg", label: "Simple Moments", objectPosition: "50% 20%" },
    { src: "assets/sayid4.jpg", label: "Personal Style", objectPosition: "50% 22%" },
    { src: "assets/sayid5.jpg", label: "Life Outside Work", objectPosition: "50% 22%" },
    { src: "assets/sayid6.jpg", label: "Local Roots", objectPosition: "50% 50%" },
    { src: "assets/sayid7.jpg", label: "Work-Life Balance", objectPosition: "50% 50%" },
    { src: "assets/sayid8.jpg", label: "Sunglasses Selfie", objectPosition: "50% 38%" },
    { src: "assets/sayid9.png", label: "Studio Portrait", objectPosition: "50% 35%" },
    { src: "assets/sayid10.jpg", label: "Night Portrait", objectPosition: "50% 40%" },
    { src: "assets/sayid11.jpg", label: "Traditional Portrait", objectPosition: "50% 25%" },
  ];
  const GALLERY_CAPTIONS = [
    "01 — PRESENCE", "02 — FOCUS", "03 — STILL", "04 — FORM",
    "05 — LIFE", "06 — TERRAIN", "07 — EQUILIBRIUM",
    "08 — SHADE", "09 — PORTRAIT", "10 — NIGHT", "11 — HERITAGE",
  ];
  const TOTAL = GALLERY_ITEMS.length;
  const STEP = 360 / TOTAL;
  const RING_SPEED = 9.5;

  function shortestDeltaAngle(currentAngle, targetAngle) {
    let diff = (((targetAngle - currentAngle) % 360) + 540) % 360 - 180;
    if (diff < -180) diff += 360;
    return diff;
  }

  const ringState = {
    angle: 0, radius: 220, dragging: false, captured: false,
    moved: false, lastX: 0, downX: 0, resumeAt: 0, anim: null, raf: 0, last: 0,
  };
  let activeFrame = 0;
  let autoPaused = false;
  let stageVisible = true;
  let lightboxIndex = null;
  let lastOpener = null;
  let lightboxOpenedAt = 0;

  function syncPauseButton() {
    if (!pauseBtn) return;
    pauseBtn.setAttribute("aria-label", autoPaused ? "Resume automatic gallery spin" : "Pause automatic gallery spin");
    pauseBtn.setAttribute("aria-pressed", String(autoPaused));
    // The icons are SVGs: setting the `hidden` IDL property on an SVG element
    // does not reflect to the content attribute (it only creates an expando),
    // so the [hidden] CSS rule never applies and the icon never swaps.
    // Toggle the attribute directly instead.
    if (pauseIcon) {
      if (autoPaused) pauseIcon.setAttribute("hidden", "");
      else pauseIcon.removeAttribute("hidden");
    }
    if (playIcon) {
      if (autoPaused) playIcon.removeAttribute("hidden");
      else playIcon.setAttribute("hidden", "");
    }
  }
  function setAutoPaused(paused) {
    autoPaused = paused;
    // Resuming via the button should restart the spin immediately, not
    // wait out a leftover drag/hover resume delay — including the delay a
    // still-running goToFrame animation would set when it completes.
    if (!paused) { ringState.resumeAt = 0; ringState.anim = null; }
    syncPauseButton();
  }

  function layoutRing() {
    const cell = cells[0];
    if (!cell) return;
    // Radius from the frame count: half-width / tan(half-step) is the
    // smallest radius where neighbouring cards (11 now, step ~33deg)
    // don't intersect; 1.08 leaves a small gap between cards.
    const halfStep = (STEP * Math.PI) / 360;
    const R = Math.max(145, (cell.offsetWidth / 2 / Math.tan(halfStep)) * 1.08);
    ringState.radius = R;
    cells.forEach((c, idx) => {
      c.style.transform = `rotateY(${idx * STEP}deg) translateZ(${R}px)`;
    });
  }

  function paintRing(angle) {
    if (!ringEl) return;
    ringEl.style.transform = `rotateY(${angle}deg)`;
    let front = 0;
    let best = Infinity;
    cells.forEach((c, idx) => {
      const rel = (((idx * STEP + angle) % 360) + 360) % 360;
      const depth = (Math.cos((rel * Math.PI) / 180) + 1) / 2;
      const d = Math.min(rel, 360 - rel);
      if (d < best) { best = d; front = idx; }
      if (!c) return;
      c.style.opacity = String((0.14 + 0.86 * Math.pow(depth, 1.75)).toFixed(3));
      c.style.filter = `brightness(${(0.56 + 0.44 * depth).toFixed(3)})`;
      c.style.pointerEvents = depth > 0.3 ? "auto" : "none";
    });
    if (front !== activeFrame) {
      activeFrame = front;
      dotButtons.forEach((btn, i) => {
        if (i === front) btn.setAttribute("aria-current", "true");
        else btn.removeAttribute("aria-current");
      });
    }
  }

  function goToFrame(idx, announce = true) {
    const normalized = ((idx % TOTAL) + TOTAL) % TOTAL;
    const st = ringState;
    const targetAngle = -normalized * STEP;
    const delta = shortestDeltaAngle(st.angle, targetAngle);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      st.anim = null;
      st.angle = st.angle + delta;
      paintRing(st.angle);
    } else {
      st.anim = { from: st.angle, to: st.angle + delta, start: performance.now() };
    }
    if (announce) {
      const label = GALLERY_CAPTIONS[normalized] ?? GALLERY_ITEMS[normalized]?.label;
      if (announcementEl) announcementEl.textContent = `Frame ${normalized + 1} of ${TOTAL}: ${label}`;
    }
  }
  function stepRing(deltaFrames) {
    const nextIdx = ((activeFrame + deltaFrames) % TOTAL + TOTAL) % TOTAL;
    goToFrame(nextIdx, true);
  }

  // With WebGL the photo ring is rendered in 3D by scene3d.js instead;
  // this CSS ring (and its loops/listeners) only runs as the fallback.
  const useDomRing = !document.documentElement.classList.contains("has-webgl");
  if (stage && ringEl && useDomRing) {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) setAutoPaused(true);
    const onMqChange = (e) => setAutoPaused(e.matches);
    mq.addEventListener("change", onMqChange);
    syncPauseButton();

    layoutRing();
    paintRing(ringState.angle);

    const st = ringState;
    const frame = (t) => {
      const dt = Math.min((t - st.last) / 1000, 0.1);
      st.last = t;
      if (st.anim) {
        const k = Math.min((t - st.anim.start) / 480, 1);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        st.angle = st.anim.from + (st.anim.to - st.anim.from) * e;
        if (k >= 1) { st.anim = null; st.resumeAt = t + 2400; }
      } else {
        // NOTE: no hover-pause — hovering the gallery (or a tap's synthesized
        // hover on touch devices, which may never fire mouseleave) froze the
        // slow auto-spin indefinitely. The pause button is the explicit stop.
        const paused =
          autoPaused || st.dragging || lightboxIndex !== null ||
          !stageVisible || document.hidden || t < st.resumeAt;
        if (!paused && dt > 0) st.angle = (st.angle - RING_SPEED * dt) % 360;
      }
      paintRing(st.angle);
      st.raf = requestAnimationFrame(frame);
    };

    const ro = new ResizeObserver(() => layoutRing());
    ro.observe(stage);
    const io = new IntersectionObserver(
      (entries) => {
        stageVisible = entries[0]?.isIntersecting ?? true;
        if (stageVisible) st.last = performance.now();
      },
      { threshold: 0.05 }
    );
    io.observe(stage);
    window.addEventListener("resize", layoutRing);
    st.last = performance.now();
    st.raf = requestAnimationFrame(frame);

    stage.addEventListener("pointerdown", (e) => {
      const s = ringState;
      s.anim = null; s.dragging = true; s.captured = false; s.moved = false;
      s.lastX = e.clientX; s.downX = e.clientX; s.resumeAt = Infinity;
    });
    stage.addEventListener("pointermove", (e) => {
      const s = ringState;
      if (!s.dragging) return;
      const dx = e.clientX - s.lastX;
      s.lastX = e.clientX;
      s.angle = (s.angle + dx * 0.25) % 360;
      if (Math.abs(e.clientX - s.downX) > 8) {
        s.moved = true;
        if (!s.captured) {
          s.captured = true;
          try { stage.setPointerCapture?.(e.pointerId); } catch {}
        }
      }
      paintRing(s.angle);
    });
    const onRingEnd = () => {
      const s = ringState;
      if (!s.dragging) return;
      s.dragging = false; s.captured = false;
      s.resumeAt = performance.now() + 2500;
    };
    stage.addEventListener("pointerup", onRingEnd);
    stage.addEventListener("pointercancel", onRingEnd);
    // Safety net: if a drag ends outside the stage without pointer capture,
    // also clear `dragging`/`resumeAt (= Infinity)` here — otherwise the
    // auto-spin would stay paused forever.
    window.addEventListener("pointerup", onRingEnd);
    window.addEventListener("pointercancel", onRingEnd);

    ringCards.forEach((btn, i) => {
      btn.addEventListener("focus", () => goToFrame(i, false));
      btn.addEventListener("click", (e) => {
        if (ringState.moved) {
          e.preventDefault(); e.stopPropagation();
          ringState.moved = false;
          return;
        }
        openLightbox(i, btn);
      });
    });

    dotButtons.forEach((btn, i) => btn.addEventListener("click", () => goToFrame(i, true)));
    document.getElementById("gallery-prev")?.addEventListener("click", () => stepRing(-1));
    document.getElementById("gallery-next")?.addEventListener("click", () => stepRing(1));
    pauseBtn?.addEventListener("pointerdown", (e) => e.stopPropagation());
    pauseBtn?.addEventListener("click", () => setAutoPaused(!autoPaused));

    galleryRoot?.addEventListener("keydown", (e) => {
      if (lightboxIndex !== null) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); stepRing(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); stepRing(1); }
    });
  }

  /* ---------- Gallery lightbox ---------- */
  const lightboxRoot = document.getElementById("lightbox-root");
  const lightboxOverlay = document.getElementById("lightbox-overlay");
  const lightboxStage = document.getElementById("lightbox-stage");
  const lightboxImage = document.getElementById("lightbox-image");
  const lightboxCounter = document.getElementById("lightbox-counter");
  const lightboxCaptionText = document.getElementById("lightbox-caption-text");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxCloseBtn = document.getElementById("lightbox-close");
  const lightboxPrevBtn = document.getElementById("lightbox-prev");
  const lightboxNextBtn = document.getElementById("lightbox-next");
  let lightboxSwipeX = null;

  function renderLightbox() {
    if (lightboxIndex === null || !lightboxImage) return;
    const item = GALLERY_ITEMS[lightboxIndex];
    const caption = GALLERY_CAPTIONS[lightboxIndex] ?? item.label;
    lightboxImage.src = item.src;
    lightboxImage.alt = caption;
    if (lightboxCounter) lightboxCounter.textContent = `${String(lightboxIndex + 1).padStart(2, "0")} / ${String(TOTAL).padStart(2, "0")}`;
    if (lightboxCaptionText) lightboxCaptionText.textContent = caption;
    if (lightboxTitle) lightboxTitle.textContent = caption ? `Photo preview: ${caption}` : "Gallery preview";
    // Crossfade-scale the incoming frame (prev/next/swipe/open).
    if (!prefersReducedMotion.matches && typeof lightboxImage.animate === "function") {
      try {
        lightboxImage.animate(
          [
            { opacity: 0.35, transform: "scale(1.02)", filter: "blur(6px)" },
            { opacity: 1, transform: "scale(1)", filter: "blur(0)" },
          ],
          { duration: 340, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
        );
      } catch {}
    }
  }
  function openLightbox(index, opener) {
    if (!lightboxRoot) return;
    lightboxIndex = index;
    lightboxOpenedAt = performance.now();
    lastOpener = opener || ringCards[index] || null;
    lightboxRoot.hidden = false;
    renderLightbox();
    document.body.classList.add("lightbox-open");
    lightboxCloseBtn?.focus();
  }
  function closeLightbox() {
    if (!lightboxRoot || lightboxIndex === null) return;
    lightboxIndex = null;
    const opener = lastOpener;
    lastOpener = null;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      lightboxRoot.hidden = true;
      document.body.classList.remove("lightbox-open");
      if (lightboxImage) { lightboxImage.removeAttribute("src"); lightboxImage.alt = ""; }
      opener?.focus();
    };
    // Exit animation (CSS handles entry); fall back to instant close.
    if (!prefersReducedMotion.matches && typeof lightboxRoot.animate === "function") {
      const anim = lightboxRoot.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 190, easing: "cubic-bezier(0.5, 0, 0.75, 0)" });
      anim.onfinish = finish;
      setTimeout(finish, 320); // safety if onfinish never fires
    } else {
      finish();
    }
  }
  // The WebGL gallery (scene3d.js) opens frames through this event;
  // detail.opener is refocused on close (the <canvas> itself).
  window.addEventListener("gallery:open", (event) => {
    const index = event.detail?.index;
    if (Number.isInteger(index) && index >= 0 && index < TOTAL) {
      openLightbox(index, event.detail?.opener || ringCards[index] || null);
    }
  });
  lightboxCloseBtn?.addEventListener("click", closeLightbox);
  lightboxOverlay?.addEventListener("click", () => {
    // A touch tap that opens the lightbox (WebGL pointerup) is followed
    // by a compatibility click that hit-tests onto the overlay — that
    // click must not instantly close what the tap just opened.
    if (performance.now() - lightboxOpenedAt < 500) return;
    closeLightbox();
  });
  lightboxPrevBtn?.addEventListener("click", () => {
    if (lightboxIndex === null) return;
    lightboxIndex = (lightboxIndex - 1 + TOTAL) % TOTAL;
    renderLightbox();
  });
  lightboxNextBtn?.addEventListener("click", () => {
    if (lightboxIndex === null) return;
    lightboxIndex = (lightboxIndex + 1) % TOTAL;
    renderLightbox();
  });
  lightboxStage?.addEventListener("pointerdown", (e) => { lightboxSwipeX = e.clientX; });
  lightboxStage?.addEventListener("pointerup", (e) => {
    if (lightboxSwipeX === null || lightboxIndex === null) return;
    const dx = e.clientX - lightboxSwipeX;
    lightboxSwipeX = null;
    if (Math.abs(dx) > 48) {
      lightboxIndex = (lightboxIndex + (dx < 0 ? 1 : -1) + TOTAL) % TOTAL;
      renderLightbox();
    }
  });
  lightboxRoot?.addEventListener("keydown", (e) => {
    if (lightboxIndex === null) return;
    if (e.key === "Tab") {
      const items = [lightboxPrevBtn, lightboxNextBtn, lightboxCloseBtn].filter(Boolean);
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  document.addEventListener("keydown", (e) => {
    if (lightboxIndex === null) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      lightboxIndex = (lightboxIndex - 1 + TOTAL) % TOTAL;
      renderLightbox();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      lightboxIndex = (lightboxIndex + 1) % TOTAL;
      renderLightbox();
    } else if (e.key === "Escape") {
      closeLightbox();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSheet(true);
  });

  /* ---------- Portfolio pyramid (CSS 3D strip between hero and marquee) ----------
     Slow auto-spin + drag with inertia, transform-only. Paused while
     offscreen or the tab is hidden; under reduced motion there is no
     auto-spin (dragging still works — it is directly finger-driven). */
  {
    const pyrStage = document.getElementById("pyramid-stage");
    const pyrEl = document.getElementById("hero-pyramid");
    if (pyrStage && pyrEl) {
      let ry = -24;
      let rx = -16;
      let vel = 0;
      let dragging = false;
      let lastX = 0;
      let lastY = 0;
      let visible = false;
      let lastT = performance.now();
      const applyPyr = () => {
        pyrEl.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      };
      applyPyr();
      new IntersectionObserver((entries) => {
        visible = entries[0]?.isIntersecting ?? false;
        lastT = performance.now();
      }, { threshold: 0.12 }).observe(pyrStage);
      const pyrTick = (now) => {
        requestAnimationFrame(pyrTick);
        const dt = Math.min((now - lastT) / 1000, 0.05);
        lastT = now;
        if (!visible || document.hidden || dragging) return;
        if (!prefersReducedMotion.matches) ry += dt * 24;
        if (vel) {
          ry += vel * dt;
          vel *= Math.exp(-2.4 * dt);
          if (Math.abs(vel) < 1) vel = 0;
        }
        applyPyr();
      };
      requestAnimationFrame(pyrTick);
      pyrStage.addEventListener("pointerdown", (e) => {
        dragging = true;
        vel = 0;
        lastX = e.clientX;
        lastY = e.clientY;
        try { pyrStage.setPointerCapture(e.pointerId); } catch {}
      });
      pyrStage.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        ry += dx * 0.35;
        rx = Math.max(-75, Math.min(75, rx + dy * 0.25));
        vel = vel * 0.6 + dx * 0.35 * 60 * 0.4;
        applyPyr();
      });
      const endPyrDrag = () => { dragging = false; };
      pyrStage.addEventListener("pointerup", endPyrDrag);
      pyrStage.addEventListener("pointercancel", endPyrDrag);
    }
  }

  /* ============================================================
     GitHubProfile — port of GitHubProfile.tsx
     ============================================================ */
  const githubBody = document.getElementById("github-body");
  if (githubBody) {
    const USERNAME = "sayid2kx";
    const API_URL = `https://api.github.com/users/${USERNAME}`;
    const PROFILE_URL = `https://github.com/${USERNAME}`;
    const CACHE_KEY = "github-profile-cache-v1";
    const CACHE_TTL_MS = 10 * 60 * 1000;
    const CHART_HEX = "1d1d1f";
    const FALLBACK_USER = {
      login: "sayid2kx", name: "Sarowar Jahan Sayid",
      avatar_url: "https://avatars.githubusercontent.com/u/95705800?v=4",
      bio: "CS Graduate → Hardware Business Owner", location: "Bangladesh",
      company: "Self Employed", blog: "https://sayid2kx.github.io/",
      html_url: PROFILE_URL, public_repos: 9, followers: 13, following: 72,
      created_at: "2021-12-07T16:28:17Z", updated_at: "2026-08-28T03:04:07Z",
    };
    let ghUser = null, ghLoading = true, ghLive = false, ghError = false, ghRetryKey = 0, ghChartError = false;
    let ghAbort = null;

    const GH_MARK = (cls) =>
      `<svg class="${cls}" width="16" height="16" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>`;
    const iconSvg = (inner, cls) =>
      `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
    const ICONS = {
      mapPin: iconSvg('<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>', "icon-12"),
      building: iconSvg('<path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/>', "icon-12"),
      external: iconSvg('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>', "icon-12"),
      external14: iconSvg('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>', "icon-14"),
      link2: iconSvg('<path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><line x1="8" x2="16" y1="12" y2="12"/>', "icon-12"),
      calendar: iconSvg('<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>', "icon-14 icon-primary"),
      refresh: (spinning) => iconSvg(
        '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
        spinning ? "icon-12 is-spinning" : "icon-12"),
      activity: iconSvg('<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>', "icon-16"),
      bookmarked: iconSvg('<path d="M10 2v8l3-3 3 3V2"/><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>', "icon-16"),
      users: iconSvg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>', "icon-16"),
      userPlus: iconSvg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>', "icon-16"),
    };
    const SKELETON_HTML = `
          <div aria-label="Loading GitHub profile" aria-busy="true" class="github-skeleton">
            <div class="github-skeleton-grid">
              <div class="github-skeleton-profile">
                <div class="skeleton-pulse skeleton-circle"></div>
                <div class="skeleton-lines">
                  <div class="skeleton-pulse skeleton-line-lg"></div>
                  <div class="skeleton-pulse skeleton-line-sm"></div>
                  <div class="skeleton-pulse skeleton-line-full"></div>
                  <div class="skeleton-pulse skeleton-pill"></div>
                </div>
              </div>
              <div class="github-skeleton-stats">
                <div class="skeleton-pulse github-skeleton-stat"><div class="skeleton-num"></div><div class="skeleton-sub"></div></div>
                <div class="skeleton-pulse github-skeleton-stat"><div class="skeleton-num"></div><div class="skeleton-sub"></div></div>
                <div class="skeleton-pulse github-skeleton-stat"><div class="skeleton-num"></div><div class="skeleton-sub"></div></div>
              </div>
            </div>
            <div class="skeleton-pulse github-skeleton-chart"></div>
          </div>`;

    function formatDate(iso) {
      try {
        return new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric" });
      } catch { return iso; }
    }
    function esc(s) {
      return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }
    function updateLiveBadge() {
      const badge = document.getElementById("github-live-badge");
      const dot = document.getElementById("github-live-dot");
      const text = document.getElementById("github-live-text");
      if (!badge || !dot || !text) return;
      const variant = ghLive && !ghLoading ? "badge-secondary" : "badge-outline";
      badge.className = `badge badge-gap badge-mono ${variant}`;
      dot.className = "github-live-dot " + (ghLoading ? "is-loading" : ghLive ? "is-live" : "is-snapshot");
      text.textContent = ghLoading ? "Syncing…" : ghLive ? "Live" : "Snapshot";
    }
    function renderGithub() {
      updateLiveBadge();
      if (ghLoading && !ghUser) {
        githubBody.innerHTML = SKELETON_HTML;
        return;
      }
      const display = ghUser ?? FALLBACK_USER;
      const memberSince = formatDate(display.created_at);
      const blogHref = display.blog
        ? (display.blog.startsWith("http") ? display.blog : `https://${display.blog}`)
        : "";
      const blogText = display.blog ? display.blog.replace(/^https?:\/\//, "") : "";
      const chartHtml = !ghChartError
        ? `<div class="github-chart-scroll-wrap">
                <div role="region" tabindex="0" aria-label="GitHub daily contribution activity chart — scroll horizontally on small screens" class="github-chart-scroll">
                  <img id="gh-chart-img" src="https://ghchart.rshah.org/${CHART_HEX}/${USERNAME}" alt="GitHub contribution graph for ${USERNAME} over the last 12 months" width="663" height="104" decoding="async" />
                </div>
                <div aria-hidden="true" class="github-chart-fade"></div>
              </div>`
        : `<div class="github-chart-fallback">
                <p>Live contribution chart is temporarily unavailable offline or behind strict network filters.</p>
                <a href="${PROFILE_URL}" target="_blank" rel="noopener noreferrer">Open GitHub Profile ${ICONS.external14}</a>
              </div>`;
      githubBody.innerHTML = `
          <div class="github-loaded">
            <div class="github-top-grid">
              <div class="github-profile-card">
                <img id="gh-avatar" src="${esc(display.avatar_url)}" alt="${esc(display.name ?? display.login)} GitHub avatar" width="80" height="80" decoding="async" class="github-avatar" />
                <div class="github-profile-body">
                  <h3>${esc(display.name ?? display.login)}</h3>
                  <p class="github-login">@${esc(display.login)}</p>
                  ${display.bio ? `<p class="github-bio">${esc(display.bio)}</p>` : ""}
                  <div class="github-meta-row">
                    ${display.location ? `<span>${ICONS.mapPin}${esc(display.location)}</span>` : ""}
                    ${display.company ? `<span>${ICONS.building}${esc(display.company)}</span>` : ""}
                  </div>
                  <a href="${esc(display.html_url)}" target="_blank" rel="noopener noreferrer" class="touch-target github-view-btn">
                    ${GH_MARK("icon-14")} View Profile ${ICONS.external}
                  </a>
                </div>
              </div>
              <div class="github-stats-col">
                <div class="github-stats-grid">
                  <div class="github-stat">${ICONS.bookmarked}<div class="github-stat-num">${display.public_repos}</div><div class="github-stat-label">Repos</div></div>
                  <div class="github-stat">${ICONS.users}<div class="github-stat-num">${display.followers}</div><div class="github-stat-label">Followers</div></div>
                  <div class="github-stat">${ICONS.userPlus}<div class="github-stat-num">${display.following}</div><div class="github-stat-label">Following</div></div>
                </div>
                <div class="github-meta-bar">
                  <div class="github-meta-left">
                    <span class="github-since">${ICONS.calendar}Since ${memberSince}</span>
                    ${display.blog ? `<a href="${esc(blogHref)}" target="_blank" rel="noopener noreferrer" class="github-blog">${ICONS.link2}<span>${esc(blogText)}</span></a>` : ""}
                  </div>
                  <div>
                    ${ghError
                      ? `<button type="button" class="touch-target github-retry-btn" data-gh-retry>${ICONS.refresh(ghLoading)}Retry live</button>`
                      : `<span>Updated ${formatDate(display.updated_at)}</span>`}
                  </div>
                </div>
              </div>
            </div>
            <div class="github-chart-card">
              <div class="github-chart-head">
                <div class="github-chart-head-left">
                  <div class="github-chart-icon">${ICONS.activity}</div>
                  <h3>Contributions</h3>
                  <span class="badge badge-secondary badge-mono">last 12 months</span>
                </div>
                <a href="${PROFILE_URL}" target="_blank" rel="noopener noreferrer" class="github-chart-link">@${USERNAME} ${ICONS.external}</a>
              </div>
              ${chartHtml}
              <p class="github-chart-note">Daily public contributions. View repositories and full commit history on GitHub.</p>
            </div>
          </div>`;
      const avatar = document.getElementById("gh-avatar");
      avatar?.addEventListener("error", () => {
        if (!avatar.src.endsWith("/assets/sayid-new.webp") && !avatar.src.endsWith("assets/sayid-new.webp")) {
          avatar.src = "assets/sayid-new.webp";
        }
      });
      const chartImg = document.getElementById("gh-chart-img");
      chartImg?.addEventListener("error", () => { ghChartError = true; renderGithub(); });
    }
    githubBody.addEventListener("click", (event) => {
      if (event.target.closest("[data-gh-retry]")) {
        ghRetryKey += 1;
        loadGithub(true);
      }
    });

    function loadGithub(forceRefresh) {
      if (ghAbort) ghAbort.abort();
      const ctrl = new AbortController();
      ghAbort = ctrl;
      if (!forceRefresh) {
        try {
          const raw = sessionStorage.getItem(CACHE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Date.now() - parsed.ts < CACHE_TTL_MS && parsed.data?.login) {
              ghUser = parsed.data; ghLive = true; ghError = false; ghLoading = false;
              renderGithub();
              return;
            }
          }
        } catch {}
      }
      ghLoading = true; ghError = false;
      renderGithub();
      fetch(API_URL, { signal: ctrl.signal, cache: forceRefresh ? "no-store" : "default" })
        .then((res) => {
          if (!res.ok) throw new Error(`GitHub API: ${res.status}`);
          return res.json();
        })
        .then((data) => {
          ghUser = data; ghLive = true; ghLoading = false;
          try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data })); } catch {}
          renderGithub();
        })
        .catch((err) => {
          if (err?.name === "AbortError") return;
          ghUser = FALLBACK_USER; ghLive = false; ghError = true; ghLoading = false;
          renderGithub();
        });
    }
    loadGithub(false);
  }
})();

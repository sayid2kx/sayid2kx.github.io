# Sarowar Jahan Sayid - Personal Portfolio

A fully-3D portfolio showcasing the transition from Computer Science graduate to entrepreneur running **Shahin Machinery and Hardware Store**. One shared WebGL world flies past as you scroll — brass gears, an a 3D photo ring, a voxel contribution skyline — behind dark-glass panels. Built with vanilla HTML, CSS, and JavaScript plus Three.js (`scene3d.js`, loaded from CDN) — no build step. Just serve the folder statically (ES modules need http(s), not `file://`).

**🌐 Live:** [sayid2kx.github.io](https://sayid2kx.github.io/)
**📧 Contact:** sayid2kx@gmail.com | 📍 Mymensingh, Bangladesh

## ✨ Features

- **Fully-3D scrollytelling ("digital workshop")** — a fixed WebGL canvas (`#webgl-bg`) renders one continuous world of eight chapter stations; scrolling flies the camera between them (brass gear machine → blueprint frames → photo halo → journey path → voxel GitHub skyline → education slabs → store gear shelf → contact signal), with mouse parallax on desktop and dust particles throughout
- **3D photo ring** — "Life In Frames" as textured WebGL slabs with brass frames and caption sprites: photos cover-cropped at the same focal points as the original cards (no stretching), visible from both sides, framed large like the CSS carousel. Drag to spin (with inertia), tap/click a frame to open the lightbox, arrow keys anywhere in the widget + dots (focus-to-turn) + prev/next + pause all work; the original CSS ring remains as the no-WebGL fallback, engaged via a one-time reload so its controls always initialize live
- **3D DOM layers** — hero photo is a preserve-3d stack (photo, ring, floating `</>` / gear / "SINCE 2026" chips at different depths) that tilts with the pointer; sections tilt in 3D as they fly past viewport center (desktop only)
- **Portfolio pyramid strip** — between the hero and the marquee, a CSS-3D pyramid (no WebGL cost) whose four triangular faces are Code / Hardware / Store / Mymensingh, topped with a finial ball; slowly auto-spins, drags with inertia, pauses offscreen and under reduced motion
- **Chapter HUD** — fixed dot rail (desktop) tracking the current 3D station, clickable to jump; nav gains a pause/resume 3D-motion toggle
- **Two rendering tiers** — desktop gets antialiasing, environment-lit metals, full pixel ratio and 60 fps; low-end phones (coarse pointer + small screen / ≤4 GB / ≤4 cores) automatically get a lite build: ~30 fps cap, reduced render resolution, no antialiasing/env-map, downscaled textures, fewer particles, no scroll-tilt, cheaper glass blur — tuned for smooth scrolling on Helio G-class devices with 4 GB RAM
- **Studio design system, dark workshop edition** — near-black world, warm off-white type, brass primary + cyan signal accents, Space Grotesk headings with Inter + JetBrains Mono, subtle film grain, dark glass panels, and a hairline frame with a slowly rotating conic sheen
- **Hero** — staged load choreography, CS → business-owner badge, location pill, magnetic call-to-action buttons, social links, and a parallax profile photo whose glow gently breathes
- **Marquee band** — a slow, edge-masked services ticker between the hero and About sections (decorative, `aria-hidden`, pauses on hover)
- **Photo Gallery — "Life In Frames"** — a WebGL 3D ring carousel that slowly auto-rotates, with play/pause (`aria-pressed`), drag-to-spin with inertia, prev/next arrows, dot navigation, arrow-key support, click-to-open, and the lightbox (keyboard arrows, swipe, counter + caption, animated open/close). No WebGL? The CSS ring carousel runs instead, unchanged
- **Live GitHub profile** — fetches `sayid2kx` from the GitHub API (10-minute cache) with a skeleton loader, a snapshot fallback when offline, a Live/Snapshot badge, retry, and the last-12-months contribution chart
- **Career Journey timeline** — the connecting line draws itself as you scroll; steps stagger in with a spring settle
- **Education & Store cards** — hover-lift cards with a pointer-tracking spotlight, plus a live Google Maps embed with copy-address button
- **Store status pill** — open/closed state computed in the Asia/Dhaka timezone (9:30 AM – 11:30 PM), refreshed every minute
- **Contact** — copy-email and copy-address buttons with clipboard feedback, store hours, and map link
- **Scroll-aware navbar** — shrinks into a floating pill after scrolling (always visible), with scrollspy active-section highlighting and a spring-smoothed scroll-progress bar
- **Mobile navigation** — slide-in sheet with staggered links and a focus trap

## 🎞️ Motion System

A small, dependency-free motion layer in CSS + vanilla JS (no animation library):

- **Entrance choreography** — hero elements animate in with staggered delays (blur + rise + settle, expo-out easing via `--ease-expo`)
- **Word-masked split headings** — every section title rises word-by-word from behind an overflow mask; screen readers still get the full heading text via `aria-label`
- **Scroll-triggered reveals** — `[data-reveal]` / `[data-motion]` elements (plus staggered `[data-motion-group]` children) animate in once via `IntersectionObserver`
- **Parallax + scroll-velocity skew** — the hero photo drifts against scroll, and skew subtly with scroll velocity before springing level; one settle-stopping `requestAnimationFrame` loop drives parallax, skew, and the Journey line, and it stops completely when idle
- **Journey line draw** — each timeline segment scales in based on its position in the viewport
- **Pointer polish (fine pointers only)** — card spotlight that follows the cursor (`--mx`/`--my` custom properties) and magnetic buttons that drift toward the cursor; both are disabled on touch devices
- **Micro-interactions** — gallery card sheen sweep, underline-grow links, mobile-sheet link cascade, GitHub content cascade, lightbox crossfade/exit animation (Web Animations API)
- **Mobile tuning** — blur radii are reduced under 640px (cheaper repaints on phones), and all loops stop when settled so there is no idle battery drain
- **Safety gates** — entrance states only apply under `.motion-ready` (added pre-paint by a small inline script in `<head>`) **and** `prefers-reduced-motion: no-preference`; with reduced motion or no JavaScript the page simply renders in its final state

Useful hooks when editing: `data-hero` (load stagger, `--d` delay), `data-split` (headings), `data-motion` / `data-motion-group` (scroll reveals), `data-parallax="0.05"` / `data-skew` (scroll-linked transforms), `data-magnetic`.

## 📂 Structure

```
portfolio/
├── index.html        # Page markup (sections, gallery cards, lightbox, footer,
│                     # WebGL/fallback gates, import map for Three.js)
├── style.css         # Design tokens, layout, components, motion system,
│                     # and the 3D world/glass/tier overrides
├── script.js         # Header/scrollspy, CSS-ring fallback + lightbox, GitHub
│                     # profile, store status, copy buttons, motion engine,
│                     # learning-chip → 3D bridge events
├── scene3d.js        # Three.js scenes: scroll-flight world + WebGL photo ring,
│                     # desktop/lite tiers, chapter HUD, hero tilt (ES module)
└── assets/
    ├── sayid-new.webp  # Profile photo (hero, avatar, footer)
    ├── favicon.svg
    └── sayid1-7.jpg    # Gallery photos ("Life In Frames")
```

## 🧩 Sections

1. **Hero** — Name, transition badge (CS → Business Owner), location, social links, profile photo
2. **About** — Technology/business mindset card, stats (Product Areas, Business Focus), live store-status pill
3. **Gallery** — "Life In Frames" 3D ring with lightbox preview
4. **Journey** — Timeline: CS Student → Web Development → Hardware Business Owner (Current Chapter)
5. **GitHub** — Live profile stats, contribution chart, and snapshot fallback
6. **Education** — Netrokona University, Advanced Residential Model College, Atharabari M.C High School
7. **Store** — Industrial Machinery, Cycle Parts & Accessories, General Hardware + Google Maps listing
8. **Contact** — Address, email (copy button), and business hours
9. **Footer** — Brand, bio, socials, copyright

## 🛠️ Tech Stack

- **HTML5** — Semantic structure, Open Graph & Twitter meta tags, skip link, ARIA landmarks/dialogs
- **CSS3** — Custom properties, Grid/Flexbox, `@property` animated conic frame, keyframe/token-driven motion system, `clamp()` responsive sizing, masked marquee, `backdrop-filter` with fallbacks
- **JavaScript (vanilla + Three.js module)** — `IntersectionObserver` reveals, a shared rAF motion loop (parallax/skew/line-draw), Web Animations API lightbox transitions, `ResizeObserver` ring layout (fallback), WebGL scroll-flight scene + photo ring (`scene3d.js`), GitHub API + cache + fallback, `Intl` Asia/Dhaka store hours, Clipboard API with fallbacks
- **Three.js (CDN)** — `three@0.160.0` via jsDelivr import map (core + `RoomEnvironment` addon on desktop tier only). If the CDN or WebGL is unavailable, `scene3d.js` never signals ready, the pre-paint gate removes `.has-webgl` after 8s, and the CSS-ring gallery + static learning diagram take over automatically
- **External requests** — Google Fonts, Three.js CDN, GitHub API/chart images, and the Google Maps embed; everything else is local

## 🚀 Performance

- No build step and no CSS frameworks — local `style.css` / `script.js` / `scene3d.js` plus images; Three.js is the only script dependency (CDN, with full fallback)
- **Desktop tier** — antialiased WebGL at up to 2× pixel ratio, PMREM room environment for the metals, mouse parallax, hero pointer-tilt, 3D scroll-tilt sections, chapter HUD
- **Lite tier (low-end phones)** — auto-detected (coarse pointer + short screen side < 560px, or `deviceMemory ≤ 4`, or ≤ 4 cores): render resolution capped (~1.15× CSS pixels), antialiasing and environment map off, `low-power` GPU preference, ~30 fps frame cap, photo textures downscaled before upload (≤640px gallery / ≤512px halo), dust cut from 750 → 180 points, scroll-tilt transforms off, panel backdrop-blur reduced to 4px with a more opaque panel. The gallery renderer only draws while near the viewport; both loops pause when the tab is hidden
- DOM animations target `transform` / `opacity` / `filter` only; scroll loops run on `requestAnimationFrame` and stop when settled; reveal observers unobserve after firing
- Hero image uses `fetchpriority="high"`; the Maps iframe loads lazily; fixed aspect-ratio containers prevent layout shift
- Spotlight/magnetic effects are skipped entirely on coarse pointers; blur-heavy entrances are cheapened on small screens

## ♿ Accessibility

- Semantic landmarks (`nav`, `main`, `section`, `footer`) and a skip-to-content link
- ARIA labels and states throughout: gallery play/pause `aria-pressed`, scrollspy `aria-current`, dialog/carousel roles, live regions for copy/gallery announcements
- Split headings expose their full text to screen readers via `aria-label` (animated word spans are `aria-hidden`)
- Visible focus outlines via `:focus-visible` (plus a `forced-colors` variant); focus trap in the mobile sheet and lightbox
- `prefers-reduced-motion` disables entrance, parallax, skew, marquee, and magnetic/spotlight motion (the page renders in its final state); mid-session OS changes are handled live
- The navbar never hides on scroll — it only shrinks into a pill — so navigation is always reachable
- `safe-area-inset-*` variables for notched devices; `overflow-x: clip` prevents horizontal scroll without breaking sticky positioning

## 🕘 Recent Updates

- **Fully-3D digital workshop** — dark-glass re-theme; one WebGL world flown through on scroll (gear machine, learning core, blueprint, halo, journey path, voxel skyline, education slabs, store shelf, contact signal); WebGL photo ring with drag/inertia/click-to-lightbox; 3D-tilting hero photo stack and flying sections; chapter HUD; nav 3D pause toggle; desktop + low-end-phone rendering tiers; automatic no-WebGL fallbacks (CSS ring + static diagram)
- **Modern motion system** — staggered hero/load choreography, word-masked split headings, blur/rise scroll reveals, parallax + velocity skew, Journey line-draw, rotating frame sheen, marquee band, cursor spotlight + magnetic buttons, lightbox crossfade/exit — all reduced-motion and mobile aware
- **Gallery auto-scroll fixes** — the ring now auto-rotates reliably (including while hovering, and after touch taps, which previously froze it indefinitely), and the play/pause button's icon now swaps correctly (SVG `hidden` attribute toggle) with `aria-pressed` state sync
- **Store map preview** — embedded Google Map in the Store section with a copy-address action

## 📞 Connect

- **Facebook:** [facebook.com/sayid2kx](https://facebook.com/sayid2kx)
- **X (Twitter):** [x.com/sayid2kx](https://x.com/sayid2kx)
- **GitHub:** [github.com/sayid2kx](https://github.com/sayid2kx)
- **Email:** sayid2kx@gmail.com

---

**Built with vanilla HTML, CSS, and JavaScript**
© Sarowar Jahan Sayid

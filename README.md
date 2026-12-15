# Sarowar Jahan Sayid - Personal Portfolio

A modern, responsive portfolio showcasing the transition from Computer Science graduate to entrepreneur running **Shahin Machinery and Hardware Store**. Built with vanilla HTML, CSS, and JavaScript — no frameworks, no build step. Just open `index.html` or serve the folder statically.

**🌐 Live:** [sayid2kx.github.io](https://sayid2kx.github.io/)
**📧 Contact:** sayid2kx@gmail.com | 📍 Mymensingh, Bangladesh

## ✨ Features

- **Studio design system** — black/white palette (`#111113` on `#ffffff`, `#f5f5f7` cards), Inter + JetBrains Mono, subtle film grain, glass panels with backdrop blur, and a hairline frame with a slowly rotating conic sheen
- **Hero** — staged load choreography, CS → business-owner badge, location pill, magnetic call-to-action buttons, social links, and a parallax profile photo whose glow gently breathes
- **Continuous Learning simulation** — an interactive canvas diagram (Study / Code / Tools / Ideas feeding a "Daily Practice" core) with hover/pin interaction and a play/stop toggle
- **Marquee band** — a slow, edge-masked services ticker between the simulation and About sections (decorative, `aria-hidden`, pauses on hover)
- **Photo Gallery — "Life In Frames"** — a 3D ring carousel that slowly auto-rotates (9.5°/sec), with an explicit play/pause toggle button (`aria-pressed`), drag-to-spin, prev/next arrows, dot navigation, arrow-key support, and a lightbox (keyboard arrows, swipe, counter + caption, animated open/close)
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
- **Parallax + scroll-velocity skew** — the hero photo and simulation drift against scroll, and skew subtly with scroll velocity before springing level; one settle-stopping `requestAnimationFrame` loop drives parallax, skew, and the Journey line, and it stops completely when idle
- **Journey line draw** — each timeline segment scales in based on its position in the viewport
- **Pointer polish (fine pointers only)** — card spotlight that follows the cursor (`--mx`/`--my` custom properties) and magnetic buttons that drift toward the cursor; both are disabled on touch devices
- **Micro-interactions** — gallery card sheen sweep, underline-grow links, mobile-sheet link cascade, GitHub content cascade, lightbox crossfade/exit animation (Web Animations API)
- **Mobile tuning** — blur radii are reduced under 640px (cheaper repaints on phones), and all loops stop when settled so there is no idle battery drain
- **Safety gates** — entrance states only apply under `.motion-ready` (added pre-paint by a small inline script in `<head>`) **and** `prefers-reduced-motion: no-preference`; with reduced motion or no JavaScript the page simply renders in its final state

Useful hooks when editing: `data-hero` (load stagger, `--d` delay), `data-split` (headings), `data-motion` / `data-motion-group` (scroll reveals), `data-parallax="0.05"` / `data-skew` (scroll-linked transforms), `data-magnetic`.

## 📂 Structure

```
portfolio/
├── index.html        # Page markup (sections, gallery cards, lightbox, footer)
├── style.css         # Design tokens, layout, components, and the motion system
├── script.js         # Header/scrollspy, gallery ring + lightbox, simulation,
│                     # GitHub profile, store status, copy buttons, motion engine
└── assets/
    ├── sayid-new.webp  # Profile photo (hero, avatar, footer)
    ├── favicon.svg
    └── sayid1-7.jpg    # Gallery photos ("Life In Frames")
```

## 🧩 Sections

1. **Hero** — Name, transition badge (CS → Business Owner), location, social links, profile photo
2. **Continuous Learning** — Interactive canvas simulation ("Study, build, serve")
3. **About** — Technology/business mindset card, stats (Product Areas, Business Focus), live store-status pill
4. **Gallery** — "Life In Frames" 3D ring with lightbox preview
5. **Journey** — Timeline: CS Student → Web Development → Hardware Business Owner (Current Chapter)
6. **GitHub** — Live profile stats, contribution chart, and snapshot fallback
7. **Education** — Netrokona University, Advanced Residential Model College, Atharabari M.C High School
8. **Store** — Industrial Machinery, Cycle Parts & Accessories, General Hardware + Google Maps listing
9. **Contact** — Address, email (copy button), and business hours
10. **Footer** — Brand, bio, socials, copyright

## 🛠️ Tech Stack

- **HTML5** — Semantic structure, Open Graph & Twitter meta tags, skip link, ARIA landmarks/dialogs
- **CSS3** — Custom properties, Grid/Flexbox, `@property` animated conic frame, keyframe/token-driven motion system, `clamp()` responsive sizing, masked marquee, `backdrop-filter` with fallbacks
- **JavaScript (vanilla)** — `IntersectionObserver` reveals, a shared rAF motion loop (parallax/skew/line-draw), Web Animations API lightbox transitions, `ResizeObserver` ring layout, Canvas 2D simulation (DPR-aware), GitHub API + cache + fallback, `Intl` Asia/Dhaka store hours, Clipboard API with fallbacks
- **External requests** — Google Fonts, GitHub API/chart images, and the Google Maps embed are the only network dependencies; everything else is local

## 🚀 Performance

- No build step and no JS/CSS frameworks — two local files (`style.css`, `script.js`) plus images
- Animations target `transform` / `opacity` / `filter` only; scroll loops run on `requestAnimationFrame` and stop when settled; reveal observers unobserve after firing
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

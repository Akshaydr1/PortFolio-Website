# Vendored front-end libraries

All files are self-hosted (no runtime CDN). Downloaded 2026-11-19 from jsDelivr.

| Library | Version | Files | Load style |
|---|---|---|---|
| GSAP | 3.13.0 | `gsap/gsap.min.js`, `ScrollTrigger.min.js`, `Flip.min.js`, `SplitText.min.js` | classic `<script>` (global `gsap`) |
| Lenis | 1.1.20 | `lenis/lenis.min.js` | classic `<script>` (global `Lenis`) |
| Three.js | 0.160.1 | `three/three.module.min.js` | ES module (import map) |
| Barba.js | 2.10.3 | `barba/barba.umd.js` | classic `<script>` (global `barba`) |

Notes
- GSAP 3.13+ makes ScrollTrigger, Flip and SplitText free.
- Versions are pinned and were released well over two weeks before the download date.
- Fonts are vendored separately in `static/fonts/` (Fontsource woff2: Bodoni Moda, Jost,
  Tiro Devanagari Marathi).

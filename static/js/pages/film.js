/* Parallax on stills and a scroll-driven preview of the next film. */
export function film(root) {
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const reduced = document.body.dataset.motion === "reduce";
  const scope = root || document;
  const cleanups = [];

  if (!reduced && gsap && ScrollTrigger) {
    stillsParallax();
    nextFilm();
  }

  // --- stills parallax -------------------------------------------
  function stillsParallax() {
    scope.querySelectorAll(".film-stills__item img").forEach((img, i) => {
      gsap.fromTo(img, { yPercent: -6 }, {
        yPercent: 6, ease: "none",
        scrollTrigger: { trigger: img.closest(".film-stills__item"),
          start: "top bottom", end: "bottom top", scrub: true },
      });
    });
  }

  // --- next film: grow the preview as the reel fills -------------
  function nextFilm() {
    const sec = scope.querySelector("[data-next-film]");
    if (!sec) return;
    const frame = sec.querySelector("[data-next-frame]");
    const fillCircle = sec.querySelector("[data-reel-fill]");
    if (reduced || !frame || !ScrollTrigger) return;

    const url = sec.dataset.nextUrl || sec.querySelector(".next-film__link")?.getAttribute("href");
    const R = 54, C = 2 * Math.PI * R;
    if (fillCircle) { fillCircle.style.strokeDasharray = C; fillCircle.style.strokeDashoffset = C; }

    let fired = false;
    const st = ScrollTrigger.create({
      trigger: sec, start: "top 85%", end: "bottom bottom", scrub: 0.4,
      onUpdate: (self) => {
        const p = self.progress;
        gsap.set(frame, { scale: 0.42 + 0.58 * p });
        if (fillCircle) fillCircle.style.strokeDashoffset = C * (1 - p);
      },
      // When the reel fills (scrolled to the end), advance to the next film.
      onLeave: () => {
        if (fired || !url) return;
        fired = true;
        if (window.barba) window.barba.go(url);
        else window.location.href = url;
      },
    });
    cleanups.push(() => st.kill());
  }

  return () => { cleanups.forEach((fn) => { try { fn(); } catch {} }); };
}

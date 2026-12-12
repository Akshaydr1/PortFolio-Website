/* 3D tilt — cards/frames lean toward the cursor in perspective, with a slight
   lift, then ease back on leave. Pointer (mouse) only; a no-op on touch and
   when the element is being reflow-animated. Returns a cleanup. */
export function initCardTilt(scope, selector, { max = 22, lift = 34 } = {}) {
  const els = [...(scope || document).querySelectorAll(selector)];
  if (!els.length) return () => {};
  // Touch devices have no cursor — lean the cards with scroll position instead.
  if (window.matchMedia("(pointer: coarse)").matches) return scrollTilt(els);

  const cleanups = [];

  els.forEach((el) => {
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;   // -0.5 … 0.5
      const py = (e.clientY - r.top) / r.height - 0.5;
      el.style.transition = "transform 80ms linear";
      el.style.transform =
        `perspective(1000px) rotateX(${(-py * max).toFixed(2)}deg) ` +
        `rotateY(${(px * max).toFixed(2)}deg) translateZ(${lift}px)`;
    };
    const onLeave = () => { el.style.transition = ""; el.style.transform = ""; };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    cleanups.push(() => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.style.transition = ""; el.style.transform = "";
    });
  });

  return () => cleanups.forEach((fn) => fn());
}

/* Mobile fallback: lean each card by its position in the viewport as you
   scroll (cards near the top lean back, near the bottom lean forward). */
function scrollTilt(els, max = 7) {
  els.forEach((el) => { el.style.transition = "transform 0.12s linear"; });
  let raf = 0;
  const update = () => {
    raf = 0;
    const vh = window.innerHeight || 1;
    els.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -60 || r.top > vh + 60) return;
      const t = ((r.top + r.height / 2) / vh - 0.5) * 2;   // -1 (top) … 1 (bottom)
      el.style.transform = `perspective(900px) rotateX(${(-t * max).toFixed(2)}deg)`;
    });
  };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  update();
  return () => {
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
    cancelAnimationFrame(raf);
    els.forEach((el) => { el.style.transform = ""; el.style.transition = ""; });
  };
}

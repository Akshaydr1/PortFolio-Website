/* Full-screen letterbox overlay for page transitions: two black bars
   that close (meet in the middle) and open. */
let overlay, topBar, bottomBar;

function ensure() {
  if (overlay) return;
  overlay = document.createElement("div");
  overlay.className = "lb-overlay";
  overlay.setAttribute("aria-hidden", "true");
  topBar = document.createElement("span");
  topBar.className = "lb-overlay__bar lb-overlay__bar--top";
  bottomBar = document.createElement("span");
  bottomBar.className = "lb-overlay__bar lb-overlay__bar--bottom";
  overlay.append(topBar, bottomBar);
  document.body.appendChild(overlay);
}

export function closeLetterbox({ duration = 0.55 } = {}) {
  ensure();
  overlay.style.pointerEvents = "auto";
  return window.gsap.to([topBar, bottomBar],
    { height: "50vh", duration, ease: "power3.inOut" });
}

export function openLetterbox({ duration = 0.85, delay = 0 } = {}) {
  ensure();
  const tween = window.gsap.to([topBar, bottomBar], {
    height: "0vh", duration, delay, ease: "power3.inOut",
    onComplete: () => { overlay.style.pointerEvents = "none"; },
  });
  // Safety: force the page open even if rAF/GSAP never advances.
  setTimeout(() => {
    if (topBar && parseFloat(getComputedStyle(topBar).height) > 1) {
      window.gsap.set([topBar, bottomBar], { height: "0vh" });
      overlay.style.pointerEvents = "none";
    }
  }, (duration + delay) * 1000 + 400);
  return tween;
}

export function setLetterboxClosed() {
  ensure();
  window.gsap.set([topBar, bottomBar], { height: "50vh" });
  overlay.style.pointerEvents = "auto";
}

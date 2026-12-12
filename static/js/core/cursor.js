/* Custom cursor (desktop, fine pointer only): a small bone dot that expands
   into a "Play" circle over film cards and shrinks + glows amber over links. */
import { device } from "./device.js";

export function initCursor() {
  if (!device.pointerFine || device.coarse) return;
  const gsap = window.gsap;
  if (!gsap) return;

  const dot = document.createElement("div");
  dot.className = "cursor";
  dot.setAttribute("aria-hidden", "true");
  dot.innerHTML = '<span class="cursor__label">Play</span>';
  document.body.appendChild(dot);
  document.body.classList.add("cursor-on");
  gsap.set(dot, { xPercent: -50, yPercent: -50 });

  const xTo = gsap.quickTo(dot, "x", { duration: 0.22, ease: "power3" });
  const yTo = gsap.quickTo(dot, "y", { duration: 0.22, ease: "power3" });

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    xTo(e.clientX); yTo(e.clientY);
    dot.classList.add("is-visible");
  }, { passive: true });

  window.addEventListener("pointerout", (e) => {
    if (!e.relatedTarget) dot.classList.remove("is-visible");
  });

  // Hover states via delegation so it survives Barba container swaps.
  document.addEventListener("pointerover", (e) => {
    const play = e.target.closest('[data-cursor="play"]');
    const link = e.target.closest("a, button, input, textarea, select");
    dot.classList.toggle("is-play", !!play);
    dot.classList.toggle("is-link", !!link && !play);
  });
}

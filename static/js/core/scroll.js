/* Lenis smooth scroll, driven by GSAP's ticker and synced to ScrollTrigger.
   Disabled under reduced motion (native scroll is used instead). */
import { isReduced } from "./motion.js";

let lenis = null;
let tick;
let wheelConstraint;

export function registerGsap() {
  const { gsap, ScrollTrigger, Flip, SplitText } = window;
  if (gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger, Flip, SplitText);
  }
}

export function initScroll() {
  registerGsap();
  const { gsap, ScrollTrigger, Lenis } = window;
  if (lenis) return lenis;
  if (isReduced() || !Lenis || !gsap) return null;

  lenis = new Lenis({
    duration: 1.1,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 0.9,
    touchMultiplier: 1.4,
    virtualScroll: (input) => wheelConstraint?.(input, lenis),
  });
  lenis.on("scroll", ScrollTrigger.update);
  tick = (time) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

export function getLenis() { return lenis; }
export function constrainSmoothWheel(constraint) {
  wheelConstraint = constraint;
  return () => { if (wheelConstraint === constraint) wheelConstraint = undefined; };
}
export function scrollTop(immediate = true) {
  if (lenis) lenis.scrollTo(0, { immediate });
  else window.scrollTo(0, 0);
}
export function destroyScroll() {
  if (!lenis) return;
  window.gsap?.ticker.remove(tick);
  lenis.destroy();
  lenis = null;
  tick = null;
}

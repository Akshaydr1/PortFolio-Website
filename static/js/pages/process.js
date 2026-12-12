import { initMotionShot } from "../core/motion-shot.js";

/* Process page (Phase 6): the pipeline cards stack as you scroll (CSS sticky);
   each card dims and shrinks a touch as the next covers it, the director
   bibles deal in, and the compare frame shows the composition axes. */
export function process(root) {
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const scope = root || document;
  const stopGuide = initMotionShot(scope.querySelector("[data-motion-shot]"));
  if (!gsap || !ScrollTrigger || document.body.dataset.motion === "reduce") return stopGuide;

  // Pipeline: each card recedes as the next one stacks over it.
  const cards = [...scope.querySelectorAll(".pipeline__card")];
  const pipelineMotion = gsap.matchMedia();
  pipelineMotion.add("(min-width: 761px) and (min-height: 680px)", () => {
    cards.slice(0, -1).forEach((card, i) => {
      gsap.to(card, {
        scale: 0.96, filter: "brightness(0.75)", ease: "none",
        scrollTrigger: { trigger: cards[i + 1], start: "top 92%", end: "top 55%", scrub: true },
      });
    });
  });

  // Director bibles deal in (they sit below the fold, so a reveal is safe).
  const bibles = scope.querySelectorAll(".bible");
  if (bibles.length) {
    gsap.from(bibles, {
      y: 40, autoAlpha: 0, duration: 0.8, ease: "power3.out", stagger: 0.12,
      scrollTrigger: { trigger: ".bibles__grid", start: "top 82%" },
    });
  }

  return () => {
    pipelineMotion.revert();
    stopGuide?.();
  };
}

/* Work page — category filters that reflow the grid with GSAP Flip,
   plus a subtle 3D tilt on the film cards. */
import { isReduced, onMotionChange } from "../core/motion.js";
import { initCardTilt } from "../effects/card-tilt.js";

function initFilmCollage(collage) {
  const replay = collage?.querySelector("[data-replay-motion]");
  if (!replay) return () => {};
  let disposed = false;
  let loading = false;
  let sequence;
  // Desktop only: skip the 3D film-frames intro on phones/touch so the lead
  // poster shows immediately (no brief black intro before the image).
  const desktop = window.matchMedia("(min-width: 761px) and (pointer: fine)");
  const leadPoster = collage.querySelector(".film-collage__item--lead img");
  const canStartIntro = () => collage.dataset.reelIntro === "pending" &&
    leadPoster && getComputedStyle(leadPoster).visibility === "hidden";

  function showPosters() {
    if (collage.dataset.reelIntro !== "pending") return;
    delete collage.dataset.reelIntro;
    sequence?.enableReplay();
  }

  const introDeadline = setTimeout(showPosters, 1600);
  if (location.hash) showPosters();

  function syncMotion() {
    if (disposed) return;
    if (isReduced() || !desktop.matches) {
      showPosters();
      sequence?.stop();
      return;
    }
    if (sequence) {
      sequence.enableReplay();
      return;
    }
    if (loading) return;
    loading = true;
    import("../effects/film-frames.js").then(async ({ createFilmFrames }) => {
      if (disposed || isReduced() || !desktop.matches) return;
      const next = await createFilmFrames(collage, replay);
      if (disposed || isReduced() || !desktop.matches) {
        next?.destroy();
        return;
      }
      sequence = next;
      if (!sequence) showPosters();
      else if (canStartIntro()) sequence.startWhenVisible(canStartIntro);
      else {
        showPosters();
        sequence.enableReplay();
      }
    }).catch(showPosters).finally(() => { loading = false; });
  }

  syncMotion();
  const unsubscribe = onMotionChange(syncMotion);
  desktop.addEventListener("change", syncMotion);
  return () => {
    disposed = true;
    clearTimeout(introDeadline);
    unsubscribe();
    desktop.removeEventListener("change", syncMotion);
    sequence?.destroy();
  };
}

export function work(root) {
  const gsap = window.gsap;
  const Flip = window.Flip;
  const scope = root || document;
  const cleanCollage = initFilmCollage(scope.querySelector("[data-film-collage]"));
  let tiltCleanup;
  const syncTilt = (reduce) => {
    if (reduce) {
      tiltCleanup?.();
      tiltCleanup = null;
    } else {
      tiltCleanup ??= initCardTilt(scope, "[data-film-card]");
    }
  };
  syncTilt(isReduced());
  const stopTilt = onMotionChange(syncTilt);
  const cleanup = () => {
    cleanCollage();
    stopTilt();
    tiltCleanup?.();
  };
  const grid = scope.querySelector("[data-grid]");
  const filters = [...scope.querySelectorAll("[data-filter]")];
  if (!grid || !filters.length) return cleanup;

  const cards = [...grid.querySelectorAll("[data-film-card]")];
  const reduced = () => document.body.dataset.motion === "reduce";

  function apply(cat) {
    const state = (!reduced() && Flip) ? Flip.getState(cards) : null;
    cards.forEach((c) => {
      const show = cat === "all" || c.dataset.category === cat;
      c.classList.toggle("is-hidden", !show);
    });
    if (state) {
      Flip.from(state, {
        duration: 0.6, ease: "power3.inOut", scale: true, absolute: true,
        onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, scale: 0.8 },
          { autoAlpha: 1, scale: 1, duration: 0.4, ease: "power2.out" }),
        onLeave: (els) => gsap.to(els, { autoAlpha: 0, scale: 0.8, duration: 0.3 }),
      });
    }
  }

  const onClick = (btn) => {
    filters.forEach((b) => { b.classList.remove("is-active"); b.setAttribute("aria-pressed", "false"); });
    btn.classList.add("is-active");
    btn.setAttribute("aria-pressed", "true");
    apply(btn.dataset.filter);
  };
  filters.forEach((btn) => btn.addEventListener("click", () => onClick(btn)));

  return cleanup;
}

import { isReduced, onMotionChange } from "../core/motion.js";

function initPortraits(root) {
  const slideshow = root.querySelector("[data-portrait-slideshow]");
  if (!slideshow) return () => {};
  const photos = [...slideshow.querySelectorAll(".jharokha__photo")];
  const control = slideshow.querySelector("[data-portrait-toggle]");
  let index = 0;
  let paused = false;
  let timer;

  function nextPhoto() {
    for (let offset = 1; offset < photos.length; offset++) {
      const next = (index + offset) % photos.length;
      if (!photos[next].complete || !photos[next].naturalWidth) continue;
      photos[index].classList.remove("is-current");
      photos[index].setAttribute("aria-hidden", "true");
      photos[next].classList.add("is-current");
      photos[next].removeAttribute("aria-hidden");
      index = next;
      break;
    }
  }

  function sync() {
    clearInterval(timer);
    const reduced = isReduced();
    control.textContent = reduced ? "Next photo" : paused ? "Resume photos" : "Pause photos";
    if (!paused && !reduced && !document.hidden) timer = setInterval(nextPhoto, 4500);
  }

  function useControl() {
    if (isReduced()) nextPhoto();
    else paused = !paused;
    sync();
  }

  control.hidden = false;
  control.addEventListener("click", useControl);
  document.addEventListener("visibilitychange", sync);
  sync();
  const unsubscribe = onMotionChange(sync);
  return () => {
    clearInterval(timer);
    unsubscribe();
    document.removeEventListener("visibilitychange", sync);
    control.removeEventListener("click", useControl);
  };
}

/* Story page — "The Line".
   A light traces the rail down the page as you scroll and each station lights up;
   station prints unfold in 3D on approach and open in place for detail. A
   floating 3D dust layer carries the hero's light motif through the journey. */
export function story(root) {
  const scope = root || document;
  const stopPortraits = initPortraits(scope);
  const journey = scope.querySelector("[data-journey]");
  const { gsap, ScrollTrigger } = window;
  if (!journey || !gsap || !ScrollTrigger) return stopPortraits;

  const stations = [...journey.querySelectorAll("[data-stop]")].map((stop) => ({
    stop,
    node: stop.querySelector(".journey__node"),
    offset: 0,
  }));
  let trigger;
  const prints = [...journey.querySelectorAll('[data-station-print]')];
  let printMotion;

  // Floating 3D dust over the journey (a viewport-fixed layer, shown only while
  // the journey is on screen) — carries the hero's light motif through.
  let lightField = null;
  let disposed = false;
  function syncLights() {
    if (isReduced()) {
      lightField?.destroy();
      lightField = null;
      return;
    }
    if (lightField) return;
    import("../effects/light-field.js").then(({ initLightField }) => {
      if (disposed || lightField || isReduced()) return;
      lightField = initLightField(journey, {
        accent: "#C9A24A",
        coarse: window.matchMedia("(pointer: coarse)").matches,
        count: 90, opacity: 0.5, fixed: true,
      });
    }).catch(() => {});
  }

  function draw(progress) {
    journey.style.setProperty("--journey-progress", (100 * progress) + "%");
    for (const station of stations) {
      station.stop.classList.toggle("is-lit", progress >= station.offset);
    }
  }

  function measure(instance) {
    const rect = journey.getBoundingClientRect();
    for (const station of stations) {
      const node = station.node.getBoundingClientRect();
      station.offset = (node.top + node.height / 2 - rect.top) / rect.height;
    }
    draw(instance.progress);
  }

  function reset() {
    printMotion?.revert();
    printMotion = null;
    trigger?.kill();
    trigger = null;
    delete journey.dataset.railMotion;
    draw(1);
  }

  function sync() {
    reset();
    syncLights();
    if (isReduced()) return;
    journey.dataset.railMotion = "on";
    trigger = ScrollTrigger.create({
      trigger: journey,
      start: "top center",
      end: "bottom center",
      onRefresh: measure,
      onUpdate: (instance) => draw(instance.progress),
    });
    measure(trigger);
    printMotion = gsap.context(() => {
      for (const print of prints) {
        gsap.fromTo(print, { "--print-open": 0 }, {
          "--print-open": 1,
          ease: "none",
          scrollTrigger: { trigger: print, start: "top 97%", end: "top 50%", scrub: true },
        });
      }
    }, journey);
  }

  let refreshFrame;
  function refreshStations() {
    cancelAnimationFrame(refreshFrame);
    refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
  }
  journey.addEventListener("toggle", refreshStations, true);

  sync();
  const unsubscribe = onMotionChange(sync);
  return () => {
    disposed = true;
    stopPortraits();
    unsubscribe();
    lightField?.destroy();
    cancelAnimationFrame(refreshFrame);
    journey.removeEventListener("toggle", refreshStations, true);
    reset();
  };
}

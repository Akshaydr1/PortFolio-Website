import { isReduced, onMotionChange } from "./motion.js";

export function initMotionShot(shot) {
  const replay = shot?.querySelector("[data-motion-replay]");
  if (!replay) return () => {};

  function play() {
    if (isReduced()) return;
    delete shot.dataset.motionPlaying;
    // Commit the resting state so replay restarts the CSS sequence.
    void shot.offsetWidth;
    shot.dataset.motionPlaying = "true";
    observer.disconnect();
  }

  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) play();
  }, { threshold: .45 });

  const sync = () => {
    replay.hidden = isReduced();
    if (isReduced()) {
      observer.disconnect();
      delete shot.dataset.motionPlaying;
    } else {
      observer.observe(shot);
    }
  };

  replay.addEventListener("click", play);
  sync();
  const unsubscribe = onMotionChange(sync);
  return () => {
    unsubscribe();
    observer.disconnect();
    replay.removeEventListener("click", play);
    replay.hidden = true;
    delete shot.dataset.motionPlaying;
  };
}

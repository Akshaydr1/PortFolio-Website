/* Site motion is on by default. A visitor can opt into reduced motion. */
const KEY = "aj-motion";
const subs = new Set();

function stored() { try { return localStorage.getItem(KEY); } catch { return null; } }

export function isReduced() {
  return stored() === "reduce";
}

export function applyMotion() {
  const reduced = isReduced();
  document.body.dataset.motion = reduced ? "reduce" : "full";
  syncMotionButton(document, reduced);
  subs.forEach((fn) => fn(reduced));
  return reduced;
}

export function syncMotionButton(root, reduced = isReduced()) {
  root.querySelectorAll("[data-motion-toggle]").forEach((button) => {
    button.setAttribute("aria-pressed", String(reduced));
  });
}

export function toggleMotion() {
  const next = document.body.dataset.motion !== "reduce";
  try { localStorage.setItem(KEY, next ? "reduce" : "full"); } catch {}
  return applyMotion();
}

export function onMotionChange(fn) { subs.add(fn); return () => subs.delete(fn); }

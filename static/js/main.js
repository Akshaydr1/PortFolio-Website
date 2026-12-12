/* ------------------------------------------------------------------ *
   main.js — boot. Order: motion → UI → scroll → cursor →
   Barba (page router) → first page init.
 * ------------------------------------------------------------------ */
import { applyMotion, onMotionChange, syncMotionButton } from "./core/motion.js";
import { initUI } from "./core/ui.js";
import { initFestivals } from "./core/festivals.js";
import { destroyScroll, initScroll } from "./core/scroll.js";
import { initCursor } from "./core/cursor.js";
import { destroyPage, runPage } from "./pages/index.js";
import { initBarba, restoreDestination } from "./core/transitions.js";

// The SPA owns scroll — stop the browser restoring a stale position on
// back/forward, which otherwise fights the reset-to-top and breaks pins.
if ("scrollRestoration" in history) {
  try { history.scrollRestoration = "manual"; } catch {}
}

applyMotion();

initUI();
initScroll();
onMotionChange((reduced) => {
  if (reduced) destroyScroll();
  else initScroll();
});
initCursor();
initFestivals();

const container = () => document.querySelector('[data-barba="container"]');
const namespace = () =>
  container()?.dataset.barbaNamespace || document.documentElement.dataset.page || "";

// Subsequent navigations are handled by Barba.
initBarba({ onEnter: (c, ns) => {
  syncMotionButton(c);
  runPage(ns, c);
}, onLeave: destroyPage });

runPage(namespace(), container());
if (location.hash) restoreDestination(container(), { focus: true });

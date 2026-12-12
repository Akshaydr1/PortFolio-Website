/* Per-page init registry. runPage() is called on first load and on every
   Barba enter; the previous page's cleanup runs first. */
import { home } from "./home.js";
import { work } from "./work.js";
import { film } from "./film.js";
import { story } from "./story.js";
import { process } from "./process.js";
import { contact } from "./contact.js";

const registry = { home, work, film, story, process, contact };
let cleanup = null;

export function runPage(namespace, container) {
  destroyPage();
  const fn = registry[namespace];
  if (typeof fn === "function") {
    try { cleanup = fn(container || document) || null; } catch (e) { console.error(e); }
  }
}

export function destroyPage() {
  if (typeof cleanup === "function") { try { cleanup(); } catch {} }
  cleanup = null;
}

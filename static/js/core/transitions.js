/* Barba.js page transitions.
   - default "cinema": fade through a closing/opening letterbox.
   - "film-open": a gallery or commission poster opens into the player.
   Keeps <head>, body page-class, title and nav in sync; kills ScrollTriggers. */
import { isReduced } from "./motion.js";
import { getLenis, scrollTop } from "./scroll.js";
import { closeLetterbox, openLetterbox } from "../effects/letterbox.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function restoreDestination(container, { focus = false } = {}) {
  requestAnimationFrame(() => {
    if (!container?.isConnected || container.hidden) return;
    window.ScrollTrigger?.refresh();
    const target = location.hash && document.getElementById(location.hash.slice(1));
    const destination = target && container.contains(target) ? target : null;
    if (destination) {
      const lenis = getLenis();
      const margin = parseFloat(getComputedStyle(destination).scrollMarginTop) || 0;
      if (lenis) lenis.scrollTo(destination, { immediate: true, offset: -margin });
      else destination.scrollIntoView();
    }
    if (focus) (destination || document.getElementById("main"))?.focus({ preventScroll: true });
  });
}

function waitForStylesheet(stylesheet) {
  if (stylesheet.sheet) return Promise.resolve(true);
  return new Promise((resolve) => {
    const events = new AbortController();
    const finish = (loaded) => {
      clearTimeout(timer);
      events.abort();
      if (!loaded) stylesheet.remove();
      resolve(loaded);
    };
    const timer = setTimeout(() => finish(false), 5000);
    stylesheet.addEventListener("load", () => finish(true), { signal: events.signal });
    stylesheet.addEventListener("error", () => finish(false), { signal: events.signal });
  });
}

async function applyNextMeta(html) {
  let doc;
  try { doc = new DOMParser().parseFromString(html, "text/html"); } catch { return false; }
  const styles = [];
  for (const link of doc.querySelectorAll('head link[rel="stylesheet"]')) {
    const href = link.getAttribute("href");
    if (!href) continue;
    const existing = [...document.head.querySelectorAll('link[rel="stylesheet"]')].find((item) =>
      item.getAttribute("href") === href);
    const stylesheet = existing || document.createElement("link");
    if (!existing) {
      stylesheet.rel = "stylesheet";
      stylesheet.href = href;
    }
    styles.push(waitForStylesheet(stylesheet));
    if (!existing) document.head.appendChild(stylesheet);
  }
  if (!(await Promise.all(styles)).every(Boolean)) return false;

  if (doc.title) document.title = doc.title;
  const b = document.body;
  [...b.classList].filter((c) => c.startsWith("page-")).forEach((c) => b.classList.remove(c));
  [...doc.body.classList].filter((c) => c.startsWith("page-")).forEach((c) => b.classList.add(c));
  document.documentElement.dataset.page = doc.documentElement.dataset.page || "";
  return true;
}

function updateNav() {
  const path = location.pathname;
  document.querySelectorAll(".nav__link").forEach((a) => {
    const href = a.getAttribute("href");
    const match = href === path;
    const section = href === "/work" && path.startsWith("/work/");
    a.classList.toggle("is-current", match || section);
    if (match || section) a.setAttribute("aria-current", match ? "page" : "location");
    else a.removeAttribute("aria-current");
  });
}

function makePosterStage(trigger, current) {
  if (isReduced() || !window.gsap) return null;
  const source = trigger?.closest?.("[data-film-card], [data-collage-film]") ||
    (trigger?.dataset?.posterOrigin &&
      current.querySelector('[data-poster-source="' + trigger.dataset.posterOrigin + '"]'));
  if (!source) return null;

  const image = source.querySelector("img");
  const rect = image?.getBoundingClientRect();
  const compact = window.matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  const canExpand = !compact && image?.complete && image.naturalWidth && rect.width > 2 &&
    rect.height > 2 && rect.bottom > 0 && rect.top < window.innerHeight;

  const stage = document.createElement("div");
  stage.className = "poster-transition";
  stage.dataset.posterMode = canExpand ? "expand" : "dissolve";
  stage.setAttribute("aria-hidden", "true");

  let poster, title;
  if (canExpand) {
    poster = document.createElement("img");
    poster.className = "poster-transition__image";
    poster.alt = "";
    poster.src = image.currentSrc || image.src;
    const frame = image.closest(".film-card__frame, .commission__media, .film-collage__frame") || image;
    poster.style.borderRadius = getComputedStyle(frame).borderRadius;
    Object.assign(poster.style, {
      left: rect.left + "px", top: rect.top + "px",
      width: rect.width + "px", height: rect.height + "px",
    });
    title = document.createElement("span");
    title.className = "poster-transition__title";
    stage.append(poster, title);
  }
  document.body.appendChild(stage);
  return { stage, poster, title };
}

async function revealFilm({ stage, poster, title }, container) {
  const gsap = window.gsap;
  let timeline;
  let deadline;
  try {
    if (isReduced()) return;
    const rect = container.querySelector(".film-hero__frame")?.getBoundingClientRect();
    const heading = container.querySelector(".film-meta h1");
    await new Promise((resolve) => {
      deadline = setTimeout(resolve, 1250);
      timeline = gsap.timeline({ onComplete: resolve });
      if (poster && rect?.width > 2 && rect.height > 2) {
        const nextImage = container.querySelector(".film-hero__video, .film-hero__poster");
        if (nextImage) {
          title.textContent = heading?.textContent.trim() || "";
          title.lang = heading?.getAttribute("lang") || "en";
          title.classList.toggle("poster-transition__title--native", title.lang === "mr");
          title.style.top = Math.min(rect.bottom - 18, window.innerHeight - 18) + "px";
        }
        timeline.to(poster, {
          left: rect.left, top: rect.top, width: rect.width, height: rect.height,
          borderRadius: 0, duration: 0.56, ease: "power3.inOut",
        });
        timeline.fromTo(title, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.18 }, 0.39);
        timeline.to(stage, { opacity: 0, duration: 0.26 }, 0.63);
      } else {
        timeline.to(stage, { opacity: 0, duration: 0.24, ease: "power1.out" });
      }
    });
  } finally {
    clearTimeout(deadline);
    timeline?.kill();
    stage.remove();
  }
}

export function initBarba({ onEnter, onLeave } = {}) {
  const { barba, ScrollTrigger } = window;
  if (!barba) return;
  const killTriggers = () => ScrollTrigger && ScrollTrigger.getAll().forEach((t) => t.kill());

  const commonEnter = async (current, next) => {
    if (!(await applyNextMeta(next.html))) {
      window.location.replace(next.url.href);
      return false;
    }
    current.container.hidden = true;
    next.container.hidden = false;
    updateNav();
    scrollTop(true);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    onEnter?.(next.container, next.namespace);
    return true;
  };

  // Hide only a container inserted by a page swap. Barba also calls beforeEnter on startup.
  barba.hooks.nextAdded(({ next }) => { next.container.hidden = true; });
  barba.init({
    debug: false,
    prevent: ({ el }) => {
      if (!el) return false;
      const href = el.getAttribute("href") || "";
      return el.hasAttribute("data-barba-prevent") || el.target === "_blank" ||
        href.startsWith("mailto:") || href.startsWith("tel:") ||
        href.startsWith("http") || href.includes("#");
    },
    transitions: [
      {
        name: "film-open",
        to: { namespace: ["film"] },
        leave(data) {
          const { current, trigger } = data;
          data.posterTransition = makePosterStage(trigger, current.container);
          onLeave?.(current.container);
          killTriggers();
        },
        async enter({ current, next, posterTransition }) {
          try {
            if (!(await commonEnter(current, next))) return;
            if (posterTransition) await revealFilm(posterTransition, next.container);
            else if (!isReduced()) openLetterbox({ duration: 0.7 });
          } finally {
            posterTransition?.stage.remove();
          }
        },
        afterEnter({ next }) { restoreDestination(next.container, { focus: true }); },
      },
      {
        name: "cinema",
        async leave({ current }) {
          onLeave?.(current.container);
          killTriggers();
          if (!isReduced()) { closeLetterbox({ duration: 0.5 }); await wait(520); }
          else current.container.style.opacity = "0";
        },
        async enter({ current, next }) {
          if (!(await commonEnter(current, next))) return;
          if (!isReduced()) openLetterbox({ duration: 0.75 });
          else next.container.style.opacity = "1";
        },
        afterEnter({ next }) { restoreDestination(next.container, { focus: true }); },
      },
    ],
  });
}

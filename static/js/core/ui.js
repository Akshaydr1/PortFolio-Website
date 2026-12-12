/* Persistent chrome + delegated UI. Nav and footer live outside the Barba
   container, so these bind once; copy buttons use delegation to survive swaps. */
import { toggleMotion } from "./motion.js";
import { device } from "./device.js";

export function initUI() {
  const body = document.body;

  // Mobile nav
  const toggle = document.querySelector("[data-nav-toggle]");
  const nav = toggle?.closest("[data-nav]");
  if (toggle && nav) {
    const setMenu = (open) => {
      body.classList.toggle("nav-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.querySelector(".nav__toggle-label").textContent = open ? "Close" : "Menu";
    };
    toggle.addEventListener("click", () => setMenu(!body.classList.contains("nav-open")));
    document.addEventListener("click", (event) => {
      if (!body.classList.contains("nav-open")) return;
      if (!nav.contains(event.target) || event.target.closest(".nav__menu a, .nav__brand")) {
        setMenu(false);
        if (nav.contains(event.target)) toggle.focus();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && body.classList.contains("nav-open")) {
        setMenu(false);
        toggle.focus();
      }
    });
    nav.addEventListener("focusout", (event) => {
      if (event.relatedTarget && !nav.contains(event.relatedTarget)) setMenu(false);
    });
    window.matchMedia("(max-width: 720px)").addEventListener("change", () => setMenu(false));
  }

  // Reduced-motion toggle
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-motion-toggle]")) toggleMotion();
  });

  // Nav lamp-glow (desktop)
  const navMenu = document.querySelector(".nav__menu");
  const glow = document.querySelector("[data-nav-glow]");
  if (navMenu && glow && device.pointerFine) {
    navMenu.querySelectorAll(".nav__link").forEach((link) => {
      link.addEventListener("mouseenter", () => {
        const r = link.getBoundingClientRect();
        const pr = navMenu.getBoundingClientRect();
        glow.style.opacity = "1";
        glow.style.width = `${r.width + 24}px`;
        glow.style.transform = `translateX(${r.left - pr.left - 12}px)`;
      });
    });
    navMenu.addEventListener("mouseleave", () => { glow.style.opacity = "0"; });
  }

  // Festival badge dismiss
  const badge = document.querySelector("[data-festival-badge]");
  const fkey = document.documentElement.dataset.festival || "";
  if (badge && fkey) {
    try {
      if (localStorage.getItem("aj-festival-dismissed") === fkey) badge.classList.add("is-dismissed");
    } catch {}
    badge.querySelector("[data-festival-close]")?.addEventListener("click", () => {
      badge.classList.add("is-dismissed");
      try { localStorage.setItem("aj-festival-dismissed", fkey); } catch {}
    });
  }

  // Copy email (delegated — works across page transitions)
  const copyFeedback = new WeakMap();
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-copy]");
    if (!btn) return;
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      const previous = copyFeedback.get(btn);
      const label = previous?.label ?? btn.textContent;
      clearTimeout(previous?.timer);
      btn.textContent = "Copied";
      btn.classList.add("is-copied");
      const timer = setTimeout(() => {
        btn.textContent = label;
        btn.classList.remove("is-copied");
        copyFeedback.delete(btn);
      }, 1800);
      copyFeedback.set(btn, { label, timer });
    } catch { /* mailto link still works */ }
  });
}

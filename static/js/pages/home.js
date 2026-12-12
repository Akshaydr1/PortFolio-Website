/* Home page interactions.
   Dealt moments: the gold light field and the
   cinema-lens reveal that opens over the commission poster on scroll.
   Everything else stays quiet. All effects are gated on reduced motion /
   capability and cleaned up. */
import { device } from "../core/device.js";
import { isReduced, onMotionChange } from "../core/motion.js";
import { constrainSmoothWheel, getLenis } from "../core/scroll.js";

/* Cinema-lens reveal over the commission poster (a lens iris opens on scroll).
   Handles reduced motion itself; lazily loads the heavy WebGL module. */
function initCinemaLens(host) {
  const replay = host?.querySelector("[data-lens-replay]");
  if (!replay) return () => {};

  let loading = false;
  let disposed = false;
  let available = true;
  let lens;

  const sync = () => {
    replay.hidden = isReduced() || !available || !lens;
    if (isReduced() || !available) {
      observer.disconnect();
      if (isReduced()) lens?.stop();
    } else if (!lens) {
      observer.observe(host);
    }
  };
  const unavailable = () => {
    available = false;
    sync();
  };

  async function play() {
    if (loading || disposed || !available || isReduced()) return;
    if (lens) {
      lens.play();
      return;
    }
    loading = true;
    try {
      const { createCinemaLens } = await import("../effects/cinema-lens.js");
      if (disposed || isReduced()) return;
      const sequence = await createCinemaLens(host);
      if (disposed || isReduced()) {
        sequence?.destroy();
        return;
      }
      lens = sequence;
      if (lens) {
        sync();
        lens.play();
      } else {
        unavailable();
      }
    } catch {
      unavailable();
    } finally {
      loading = false;
    }
  }

  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    void play();
  }, { threshold: .45 });

  replay.addEventListener("click", play);
  host.addEventListener("cinemalensunavailable", unavailable);
  sync();

  const unsubscribe = onMotionChange(sync);
  return () => {
    disposed = true;
    unsubscribe();
    observer.disconnect();
    replay.removeEventListener("click", play);
    host.removeEventListener("cinemalensunavailable", unavailable);
    lens?.destroy();
  };
}

function initFilmReel(reel) {
  if (!reel) return () => {};
  const runway = reel.closest("[data-reel-runway]");
  const viewport = reel.querySelector("[data-reel-viewport]");
  const track = reel.querySelector("[data-reel-track]");
  const controls = reel.querySelector("[data-reel-controls]");
  const [previous, next] = controls.querySelectorAll("[data-reel-step]");
  const cards = [...track.querySelectorAll("[data-film-card]")];
  const events = new AbortController();
  const options = { signal: events.signal };
  const desktop = window.matchMedia("(min-width: 761px) and (hover: hover) and (pointer: fine)");
  const { gsap, ScrollTrigger } = window;
  const setTrackX = gsap?.quickSetter(track, "x", "px");
  const previewDelay = 240;
  let activeVideo, hoveredVideo, settleTimer, animation;
  let arrowTween, manualPosition, wheelPass;
  let lastActivity = 0;
  let distance = 0;
  let height = 0;
  let linkedPosition = 0;
  let scrollProgress = 0;

  function stopPreview() {
    if (!activeVideo) return;
    activeVideo.classList.remove("is-playing");
    activeVideo.pause();
    activeVideo.removeAttribute("src");
    activeVideo.load();
    activeVideo = null;
  }

  function updateControls() {
    const left = animation ? linkedPosition : viewport.scrollLeft;
    const hide = distance <= 1;
    const atStart = left <= 1;
    const atEnd = left >= distance - 1;
    if (controls.hidden !== hide) controls.hidden = hide;
    if (previous.disabled !== atStart) previous.disabled = atStart;
    if (next.disabled !== atEnd) next.disabled = atEnd;
  }

  function settle() {
    const remaining = previewDelay - (performance.now() - lastActivity);
    if (remaining > 0) {
      settleTimer = setTimeout(settle, remaining);
      return;
    }
    settleTimer = null;
    viewport.classList.remove("is-scrolling");
    const video = hoveredVideo;
    if (!video || video === activeVideo || isReduced() || document.hidden ||
        !video.closest("[data-film-card]").matches(":hover")) return;
    activeVideo = video;
    video.muted = true;
    video.src = video.dataset.previewSrc;
    video.play().catch(() => { if (activeVideo === video) stopPreview(); });
  }

  function noteActivity() {
    lastActivity = performance.now();
    if (settleTimer == null) settleTimer = setTimeout(settle, previewDelay);
  }

  function removeAnimation() {
    if (!animation) return;
    arrowTween?.kill();
    manualPosition = null;
    wheelPass = null;
    animation.scrollTrigger.kill();
    animation.kill();
    animation = null;
    runway.classList.remove("is-scroll-linked");
    runway.style.removeProperty("--reel-height");
    runway.style.removeProperty("--reel-travel");
    viewport.classList.remove("is-scroll-linked", "is-scrolling");
    gsap.set(track, { clearProps: "transform" });
    viewport.scrollLeft = linkedPosition;
  }

  function renderPosition(position) {
    if (Math.abs(position - linkedPosition) < 0.1) return;
    linkedPosition = position;
    setTrackX(-position);
    updateControls();
    if (!viewport.classList.contains("is-scrolling")) {
      viewport.classList.add("is-scrolling");
      stopPreview();
    }
    noteActivity();
  }

  function scrollPosition(progress) {
    if (!manualPosition) return progress * distance;
    const { at, left } = manualPosition;
    if (progress <= 0 || progress >= 1) {
      manualPosition = null;
      return progress * distance;
    }
    if (progress < at) return left * progress / at;
    return left + (distance - left) * (progress - at) / (1 - at);
  }

  function syncReel() {
    const previousDistance = distance;
    const previousHeight = height;
    distance = Math.max(0, track.scrollWidth - viewport.clientWidth);
    height = reel.offsetHeight;
    if (!gsap || !ScrollTrigger || !desktop.matches || isReduced() || distance <= 1 ||
        !CSS.supports("overflow", "clip")) {
      removeAnimation();
      updateControls();
      return;
    }

    const travel = Math.round(distance * 1.2);
    runway.style.setProperty("--reel-height", height + "px");
    runway.style.setProperty("--reel-travel", travel + "px");
    if (!animation) {
      viewport.scrollLeft = 0;
      runway.classList.add("is-scroll-linked");
      viewport.classList.add("is-scroll-linked");
      gsap.set(track, { force3D: true });
      const driver = { progress: 0 };
      scrollProgress = -1;
      animation = gsap.to(driver, {
        progress: 1, ease: "none",
        scrollTrigger: {
          id: "home-film-reel-scroll", trigger: runway,
          start: () => "top " + getComputedStyle(reel).top,
          end: () => "+=" + Math.round(distance * 1.2),
          scrub: getLenis() ? true : 0.15, invalidateOnRefresh: true,
        },
        onUpdate() {
          if (driver.progress === scrollProgress) return;
          scrollProgress = driver.progress;
          arrowTween?.kill();
          renderPosition(scrollPosition(scrollProgress));
        },
      });
    } else if (distance !== previousDistance || height !== previousHeight) {
      manualPosition = null;
      scrollProgress = -1;
      animation.scrollTrigger.refresh();
    }
    updateControls();
  }

  function slideToFilm(left, immediate = false) {
    const target = Math.max(0, Math.min(distance, left));
    const show = (position) => {
      manualPosition = { at: scrollProgress, left: position };
      renderPosition(position);
    };
    arrowTween?.kill();
    if (immediate) {
      show(target);
      return;
    }
    const slide = { position: linkedPosition };
    arrowTween = gsap.to(slide, {
      position: target, duration: 0.36, ease: "power2.out",
      onUpdate: () => show(slide.position),
    });
  }

  const easePass = (t) => t * t * (3 - 2 * t);
  // Finish the horizontal pass, then spend the rest of the same wheel gesture.
  const releaseWheel = constrainSmoothWheel((input, lenis) => {
    const { deltaX, deltaY, event } = input;
    if (!animation || !lenis || event.type !== "wheel" || event.ctrlKey || event.defaultPrevented ||
        !deltaY || Math.abs(deltaX) > Math.abs(deltaY)) return;

    const { start, end } = animation.scrollTrigger;
    const current = lenis.animatedScroll;
    const direction = Math.sign(deltaY);
    if (wheelPass && Math.abs(lenis.targetScroll - wheelPass.boundary) > 1) wheelPass = null;
    if (wheelPass?.direction === direction) {
      wheelPass.destination = Math.max(0, Math.min(lenis.limit, wheelPass.destination + deltaY));
      event.preventDefault();
      return false;
    }

    const destination = (wheelPass ? current : lenis.targetScroll) + deltaY;
    wheelPass = null;
    let boundary;
    if (deltaY > 0 && current < end - 1 && destination > end) boundary = end;
    else if (deltaY < 0 && current > start + 1 && destination < start) boundary = start;
    else {
      input.deltaY = destination - lenis.targetScroll;
      return;
    }

    event.preventDefault();
    const pass = { boundary, direction, destination: Math.max(0, Math.min(lenis.limit, destination)) };
    wheelPass = pass;
    lenis.scrollTo(boundary, {
      programmatic: false, duration: 0.76, easing: easePass,
      onComplete: () => requestAnimationFrame(() => {
        if (wheelPass !== pass) return;
        wheelPass = null;
        if (Math.abs(lenis.animatedScroll - pass.boundary) > 1) return;
        lenis.scrollTo(pass.destination, { programmatic: false, duration: 0.65, easing: easePass });
      }),
    });
    return false;
  });

  for (const button of [previous, next]) {
    button.addEventListener("click", () => {
      if (cards.length < 2) return;
      const step = Number(button.dataset.reelStep) * (cards[1].offsetLeft - cards[0].offsetLeft);
      if (animation) slideToFilm(linkedPosition + step);
      else viewport.scrollBy({ left: step, behavior: isReduced() ? "instant" : "smooth" });
    }, options);
  }
  viewport.addEventListener("scroll", updateControls, options);
  desktop.addEventListener("change", syncReel, options);
  const resize = new ResizeObserver(syncReel);
  resize.observe(viewport);
  resize.observe(reel);
  syncReel();

  for (const card of cards) {
    const video = card.querySelector("[data-preview-src]");
    card.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse" || isReduced()) return;
      hoveredVideo = video;
      noteActivity();
    }, options);
    card.addEventListener("pointerleave", () => {
      if (hoveredVideo !== video) return;
      hoveredVideo = null;
      stopPreview();
    }, options);
    card.addEventListener("focus", () => {
      if (!animation) return;
      const start = card.offsetLeft;
      const end = start + card.offsetWidth - viewport.clientWidth;
      if (start < linkedPosition || end > linkedPosition) slideToFilm(end > linkedPosition ? end : start, true);
    }, options);
    video.addEventListener("playing", () => {
      if (activeVideo === video) video.classList.add("is-playing");
    }, options);
    video.addEventListener("timeupdate", () => {
      if (video.currentTime >= 6) video.currentTime = 0;
    }, options);
    video.addEventListener("error", () => { if (activeVideo === video) stopPreview(); }, options);
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopPreview(); }, options);
  const unsubscribe = onMotionChange((reduced) => {
    if (reduced) stopPreview();
    syncReel();
  });
  return () => {
    events.abort();
    unsubscribe();
    releaseWheel();
    resize.disconnect();
    removeAnimation();
    clearTimeout(settleTimer);
    stopPreview();
  };
}

export function home(root) {
  const scope = root || document;
  const stopReel = initFilmReel(scope.querySelector("[data-film-reel]"));
  const gsap = window.gsap;
  if (!gsap) return stopReel;
  const reduced = document.body.dataset.motion === "reduce";
  const cleanups = [];
  let disposed = false;
  let jali = null;
  let lights = null;

  // Cinema-lens reveal on the commission poster.
  const stopLens = initCinemaLens(scope.querySelector("[data-cinema-lens]"));

  const ctx = gsap.context(() => {
    if (!reduced) necklace();
  }, scope);


  // --- Queen's Necklace: bulbs light up on enter -----------------
  function necklace() {
    const cta = scope.querySelector(".cta");
    if (!cta) return;
    const bulbs = document.createElement("span");
    bulbs.className = "necklace-bulbs";
    for (let i = 0; i < 26; i++) bulbs.appendChild(document.createElement("i"));
    cta.appendChild(bulbs);
    gsap.from(bulbs.children, {
      autoAlpha: 0, scale: 0.2, ease: "power1.out", stagger: 0.04,
      scrollTrigger: { trigger: cta, start: "top 72%" },
    });
    cleanups.push(() => bulbs.remove());
  }

  // --- WebGL jali light over the hero ----------------------------
  const heroMedia = scope.querySelector(".hero__media");
  const syncHeroLight = (reduce) => {
    if (reduce) {
      jali?.destroy();
      lights?.destroy();
      jali = null;
      lights = null;
      return;
    }
    if (!heroMedia) return;
    const accent = getComputedStyle(scope.querySelector("[data-hero]") || document.body)
      .getPropertyValue("--hero-accent").trim() || "#C8862E";

    // Floating 3D light field runs everywhere (fewer particles + auto-drift
    // on phones, where there's no cursor to parallax).
    import("../effects/light-field.js")
      .then(({ initLightField }) => {
        if (!disposed && !lights && !isReduced()) {
          lights = initLightField(heroMedia, { accent, coarse: device.coarse });
        }
      })
      .catch(() => {});

    // The heavier full-screen jali shader only on capable (non-phone) devices.
    if (!device.lowPower) {
      const cssJali = heroMedia.querySelector("[data-jali]");
      import("../effects/jali-light.js")
        .then(({ initJaliLight }) => {
          if (!disposed && !jali && !isReduced()) {
            jali = initJaliLight(heroMedia, { accent, coarse: device.coarse });
            if (jali && cssJali) cssJali.style.opacity = "0";
          }
        })
        .catch(() => {});
    }
  };
  syncHeroLight(isReduced());
  const stopHeroLight = onMotionChange(syncHeroLight);

  return () => {
    disposed = true;
    stopReel();
    stopLens();
    stopHeroLight();
    jali?.destroy();
    lights?.destroy();
    cleanups.forEach((fn) => { try { fn(); } catch {} });
    ctx.revert();
  };
}

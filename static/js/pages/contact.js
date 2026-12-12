/* Contact page (Phase 6): the Queen's Necklace lights glow on along the line,
   and the form fields ease in. Copy-to-clipboard is handled globally (ui.js).
   The form submits to Web3Forms from the browser (free tier is client-side
   only) and shows an in-page success/error message without leaving the SPA. */
export function contact(root) {
  const scope = root || document;
  const cleanups = [];

  // --- Contact form → Web3Forms (runs regardless of motion preference) ---
  const form = scope.querySelector("[data-contact-form]");
  if (form?.querySelector('[name="access_key"]') && !form.dataset.bound) {
    form.dataset.bound = "1";
    const status = form.querySelector("[data-form-status]");
    const btn = form.querySelector("button[type=submit]");
    const label = btn ? btn.textContent : "";

    const say = (msg, kind) => {
      if (!status) return;
      status.textContent = msg;
      status.className = "flash flash--" + kind;
      status.hidden = false;
    };

    const onSubmit = async (e) => {
      e.preventDefault();
      // honeypots: if a bot filled these, silently drop it
      if (form.querySelector('input[name="company_url"]')?.value) return;
      if (form.querySelector('input[name="botcheck"]')?.checked) return;

      if (btn) { btn.disabled = true; btn.textContent = "Sending…"; }
      try {
        const res = await fetch(form.action, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: new FormData(form),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          form.reset();
          say("Thanks — I'll be in touch soon.", "success");
        } else {
          say("Sorry, that didn't send. Please email me directly.", "error");
        }
      } catch {
        say("Sorry, that didn't send. Please check your connection or email me directly.", "error");
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = label; }
      }
    };

    form.addEventListener("submit", onSubmit);
    cleanups.push(() => form.removeEventListener("submit", onSubmit));
  }

  // --- Decorative animations (motion-gated) ---------------------------
  const gsap = window.gsap;
  const reduced = document.body.dataset.motion === "reduce";
  if (gsap && !reduced) {
    const section = scope.querySelector(".contact");
    const line = scope.querySelector(".contact__necklace");
    if (section && line) {
      const bulbs = document.createElement("span");
      bulbs.className = "contact-bulbs";
      for (let i = 0; i < 30; i++) bulbs.appendChild(document.createElement("i"));
      section.appendChild(bulbs);
      gsap.from(bulbs.children, {
        autoAlpha: 0, scale: 0.2, ease: "power1.out", stagger: 0.03, duration: 0.5, delay: 0.2,
      });
      cleanups.push(() => bulbs.remove());
    }

    const fields = scope.querySelectorAll(".contact-form .field, .contact-form .btn");
    if (fields.length) {
      gsap.from(fields, {
        y: 18, autoAlpha: 0, duration: 0.6, ease: "power3.out", stagger: 0.06,
        scrollTrigger: { trigger: ".contact-form", start: "top 85%" },
      });
    }
  }

  return () => { cleanups.forEach((fn) => { try { fn(); } catch {} }); };
}

# Akshay Jargad — AI Filmmaker Portfolio

A cinematic, animated portfolio built with Flask (no database). Concept: *From the Pink City
to the City of Dreams* — the site is a dark, letterboxed cinema holding two worlds, Jaipur and
Mumbai.

## Run it

```bash
# from this folder (akshay-portfolio/)
py -m venv .venv                      # already created
./.venv/Scripts/python -m pip install -r requirements.txt   # Flask 3.1
./.venv/Scripts/python -m flask run   # http://127.0.0.1:5000
```

On macOS/Linux use `.venv/bin/python` instead of `./.venv/Scripts/python`.

No other services are required. Content lives in `data/*.json` and is loaded once at startup.
The contact form appends to `contact_messages.log` (no database, no email yet).

## Build phases

- [x] **Phase 1 — Scaffold & design system:** Flask app + routes + JSON, base template, self-hosted
      fonts, colour tokens, typography, nav, footer, 404.
- [x] **Phase 2 — Core motion:** Lenis smooth scroll, GSAP, first-visit preloader, letterbox, Barba
      page transitions, custom cursor, reduced-motion + device detection.
- [x] **Phase 3 — Home:** WebGL jali-light hero, SplitText headline, commission jali-mask reveal,
      day→night split, pinned brand strip, Queen's Necklace CTA.
- [x] **Phase 4 — Work + film pages:** GSAP Flip filters, card→film hero-grow transition, themed
      film pages, logline reveal, stills parallax, next-film scroll-grow + auto-advance.
- [x] **Phase 5 — Story:** Jaipur→Mumbai day→night journey, jharokha portrait, train-map timeline.
      (Festivals became a site-wide theme instead of a Story section — see Phase 7.)
- [x] **Phase 6 — Process + Contact:** stacking pipeline deck, director-bible cards, Queen's Necklace
      contact lights, form interactions.
- [x] **Phase 7 — Festival engine:** when a festival is active (by date or `?festival=<key>`) the
      whole site adopts its accent colour, shows its name in the badge, and runs a per-festival
      effect (Holi gulaal, Diwali diyas, Sankranti kites, Teej rain, petals).
- [x] **Phase 8 — Polish:** mobile layouts, accessibility pass, no-JS fallback, `tools/compress_videos.sh`.

Preview any festival theme with `?festival=holi` (or `sankranti`, `gangaur`, `teej`, `ganesh`,
`diwali`) on any page.

## TODO — content to supply

- **Videos:** `static/videos/<slug>.mp4` (+ `.webm`, previews, posters). Until a file exists, each
  film shows a "Film coming soon" placeholder. Compression script comes in Phase 8. Source → slug
  map is in the brief (§10).
- **Portrait:** `static/images/akshay-portrait.jpg` for the Story page jharokha frame (placeholder
  shown now).
- **Festival clips/stills:** one looping clip or still per festival panel on the Story page.
- **Story copy:** `[TODO]` placeholders in `templates/story.html` (Chapters 1 and 3).
- **Festival dates — `TODO: verify`:** every range in `data/festivals.json` is lunar and changes
  yearly; only a provisional Makar Sankranti 2027 range is filled, and all are marked
  `"verified": false`. Verify before each year.
- **Stills:** currently the real captured frames for 6 films; brand films use palette-gradient
  placeholders until stills/clips are added.

## Notes / design-skill conflict

The brief's creative direction wins. The installed `design-taste-frontend` skill is a different,
static build system with an anti-scroll-animation stance (it forbids scroll-reveal, parallax on
text, and "one section per screen"), which conflicts with this brief's Flask + GSAP scroll-cinema
approach. Non-conflicting principles from it are followed (equal edges, real imagery, one coherent
system, tasteful hover micro-interactions, no captions under images, strict accessibility/perf).
`frontend-design` aligns with the brief and is applied throughout.

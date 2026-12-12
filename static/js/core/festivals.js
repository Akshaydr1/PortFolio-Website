/* Festival engine — when a festival is active (by date, or ?festival=<key>),
   the whole site adopts its palette: the signature accent becomes the festival
   colour, soft festival-coloured glows sit behind the page, and a light,
   per-festival effect drifts across it. The corner badge names the festival.
   Reduced motion / low-power: colours + badge + static glow only. */
import { device } from "./device.js";
import { isReduced } from "./motion.js";

export function initFestivals() {
  const root = document.documentElement;
  const key = root.dataset.festival;
  if (!key) return;

  let data = {};
  try { data = JSON.parse(document.getElementById("festival-data").textContent); } catch {}
  const fest = data[key];
  if (!fest || !Array.isArray(fest.colors) || !fest.colors.length) return;

  fest.colors.forEach((c, i) => root.style.setProperty("--fc" + (i + 1), c));
  root.style.setProperty("--festival-accent", fest.colors[0]);
  root.classList.add("has-festival");

  const layer = document.querySelector("[data-festival-layer]");
  if (!layer || isReduced() || device.lowPower) return;   // colours + glow + badge only

  if (key === "holi") {
    import("../effects/holi-fluid.js")
      .then(({ initHoliFluid }) => {
        const stage = document.createElement("div");
        stage.className = "festival-holi-stage";
        layer.appendChild(stage);
        initHoliFluid(stage, { coarse: device.coarse });
      })
      .catch(() => {});
    return;
  }
  particles(layer, fest.colors, key);
}

function particles(layer, colors, key) {
  const gsap = window.gsap;
  if (!gsap) return;
  const canvas = document.createElement("canvas");
  canvas.className = "festival-canvas";
  layer.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0;
  const resize = () => { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; };
  resize();
  window.addEventListener("resize", resize, { passive: true });

  const N = key === "diwali" ? 30 : 22;
  const rand = (a, b) => a + Math.random() * (b - a);
  const spawn = (fromBottom) => ({
    x: rand(0, W), y: fromBottom ? H + 20 : rand(-40, H),
    s: rand(7, 16), vy: rand(0.2, 0.6), vx: rand(-0.3, 0.3),
    a: rand(0, Math.PI * 2), va: rand(-0.02, 0.02),
    c: colors[(Math.random() * colors.length) | 0], o: rand(0.22, 0.5),
  });
  const P = Array.from({ length: N }, () => spawn(false));

  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (const p of P) {
      if (key === "teej") { p.y += p.vy * 5; p.x += 0.4; }
      else if (key === "sankranti") { p.x += 0.7; p.y += Math.sin(p.a) * 0.3; p.a += p.va; }
      else if (key === "diwali") { p.y -= p.vy * 0.8; }
      else { p.y += p.vy; p.x += p.vx; p.a += p.va; }
      if (p.y > H + 30 || p.y < -30 || p.x > W + 30 || p.x < -30) Object.assign(p, spawn(key === "diwali"));

      ctx.globalAlpha = p.o;
      ctx.fillStyle = p.c;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      if (key === "teej") { ctx.fillRect(-1, -9, 2, 18); }                           // rain
      else if (key === "sankranti") {                                                 // kites
        ctx.beginPath(); ctx.moveTo(0, -p.s); ctx.lineTo(p.s * 0.7, 0);
        ctx.lineTo(0, p.s); ctx.lineTo(-p.s * 0.7, 0); ctx.closePath(); ctx.fill();
      } else if (key === "diwali") {                                                   // diyas
        ctx.shadowBlur = 14; ctx.shadowColor = p.c;
        ctx.beginPath(); ctx.arc(0, 0, p.s * 0.28, 0, 7); ctx.fill();
      } else {                                                                         // petals / dots
        ctx.beginPath(); ctx.ellipse(0, 0, p.s * 0.5, p.s * 0.28, 0, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  gsap.ticker.add(draw);
}

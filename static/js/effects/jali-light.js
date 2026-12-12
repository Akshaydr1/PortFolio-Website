/* WebGL "jali light" — warm sunlight falling through a Rajasthani palace
   lattice, drifting slowly and parallaxing with the cursor. A single
   full-screen plane + fragment shader, blended over the hero (CSS screen).
   Pauses when off-screen; disposes fully on destroy. */
import * as THREE from "three";

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform vec2  uMouse;
uniform vec2  uRes;
uniform vec3  uAccent;

// soft bright "hole" at the centre of each rotated diamond cell
float lattice(vec2 p){
  mat2 r = mat2(0.7071, -0.7071, 0.7071, 0.7071);
  vec2 q = r * p;
  vec2 c = abs(fract(q) - 0.5);
  float d = c.x + c.y;                 // diamond distance field
  return smoothstep(0.28, 0.04, d);
}

void main(){
  vec2 uv = vUv;
  vec2 p = uv - 0.5;
  p.x *= uRes.x / uRes.y;

  vec2 drift = vec2(uTime * 0.012, uTime * 0.007) + uMouse * 0.06;
  float scale = 8.5;
  float holes = lattice(p * scale + drift * scale);
  // a second, larger lattice for depth
  holes = max(holes, lattice(p * scale * 0.5 - drift * scale * 0.6) * 0.5);

  // sun position (upper area), nudged by the cursor
  vec2 sun = vec2(0.22, 0.28) + uMouse * 0.18;
  float fall = smoothstep(1.25, 0.0, length(p - sun));
  float flicker = 0.92 + 0.08 * sin(uTime * 0.8);

  float light = holes * fall * flicker;
  vec3 col = uAccent * light * 1.5;
  gl_FragColor = vec4(col, light * 0.6);
}`;

const VERT = `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }`;

function hexToRgb(hex) {
  const h = (hex || "#C8862E").replace("#", "");
  return [parseInt(h.slice(0, 2), 16) / 255,
          parseInt(h.slice(2, 4), 16) / 255,
          parseInt(h.slice(4, 6), 16) / 255];
}

export function initJaliLight(host, { accent = "#C8862E", coarse = false } = {}) {
  if (!host) return null;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  } catch { return null; }

  const canvas = renderer.domElement;
  canvas.className = "jali-gl";
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const uniforms = {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uRes: { value: new THREE.Vector2(1, 1) },
    uAccent: { value: new THREE.Vector3(...hexToRgb(accent)) },
  };
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  scene.add(mesh);

  const target = new THREE.Vector2(0, 0);
  function resize() {
    const r = host.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    uniforms.uRes.value.set(r.width, r.height);
  }
  resize();
  window.addEventListener("resize", resize, { passive: true });

  function onMove(e) {
    const r = host.getBoundingClientRect();
    target.set(((e.clientX - r.left) / r.width) * 2 - 1,
               -(((e.clientY - r.top) / r.height) * 2 - 1));
  }
  if (!coarse) window.addEventListener("pointermove", onMove, { passive: true });

  // Pause when the hero scrolls out of view.
  let visible = true;
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; },
    { threshold: 0.01 });
  io.observe(host);

  const tick = (time) => {
    if (!visible) return;
    uniforms.uTime.value = time;
    // auto-drift on touch, else ease toward the cursor
    if (coarse) target.set(Math.sin(time * 0.3) * 0.6, Math.cos(time * 0.23) * 0.4);
    uniforms.uMouse.value.lerp(target, 0.05);
    renderer.render(scene, camera);
  };
  const ticker = (t) => tick(t);
  window.gsap.ticker.add(ticker);

  return {
    destroy() {
      window.gsap.ticker.remove(ticker);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      io.disconnect();
      mesh.geometry.dispose(); mat.dispose(); renderer.dispose();
      canvas.remove();
    },
  };
}

/* Floating light field — soft bokeh/dust specks drifting in real 3D depth
   behind the hero, parallaxing with the cursor. Points + additive shader,
   perspective camera for true depth. Pauses off-screen; disposes on destroy.
   Mirrors the lifecycle of jali-light.js (gsap.ticker, IntersectionObserver). */
import * as THREE from "three";

const VERT = `
  attribute float aSize;
  attribute float aBright;
  varying float vBright;
  uniform float uScale;
  void main(){
    vBright = aBright;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = min(aSize * (uScale / -mv.z), 160.0);
    gl_Position = projectionMatrix * mv;
  }`;

const FRAG = `
  precision highp float;
  varying float vBright;
  uniform vec3 uColor;
  void main(){
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);   // soft round bokeh falloff
    a = pow(a, 1.6);
    vec3 col = mix(uColor, vec3(1.0, 0.92, 0.72), 0.4); // warm-white glow
    gl_FragColor = vec4(col * vBright * 1.45, a * vBright);
  }`;

export function initLightField(host, { accent = "#C8862E", coarse = false, count = 0, opacity = 1, fixed = false } = {}) {
  if (!host) return null;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "low-power" });
  } catch { return null; }

  const canvas = renderer.domElement;
  canvas.className = fixed ? "light-field-gl light-field-gl--fixed" : "light-field-gl";
  if (opacity !== 1) canvas.style.opacity = String(opacity);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  camera.position.z = 6;

  const COUNT = count || (coarse ? 120 : 270);
  const RX = 15, RY = 10, ZN = -18, ZF = 1;
  const positions = new Float32Array(COUNT * 3);
  const sizes = new Float32Array(COUNT);
  const brights = new Float32Array(COUNT);
  const speeds = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    positions[i * 3] = (Math.random() * 2 - 1) * RX;
    positions[i * 3 + 1] = (Math.random() * 2 - 1) * RY;
    positions[i * 3 + 2] = ZN + Math.random() * (ZF - ZN);
    sizes[i] = 3 + Math.random() * 20;          // mix of tiny sharp + big soft bokeh
    brights[i] = 0.4 + Math.random() * 0.6;
    speeds[i] = 0.15 + Math.random() * 0.55;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute("aBright", new THREE.BufferAttribute(brights, 1));

  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: { uColor: { value: new THREE.Color(accent) }, uScale: { value: 40 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);

  const pos = geo.attributes.position.array;
  const target = new THREE.Vector2(0, 0);
  const mouse = new THREE.Vector2(0, 0);

  function resize() {
    const r = host.getBoundingClientRect();
    const w = fixed ? window.innerWidth : r.width;
    const h = fixed ? window.innerHeight : r.height;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    mat.uniforms.uScale.value = Math.max(h, 320) / 20;
  }
  resize();
  window.addEventListener("resize", resize, { passive: true });

  function onMove(e) {
    const r = host.getBoundingClientRect();
    const w = fixed ? window.innerWidth : r.width;
    const h = fixed ? window.innerHeight : r.height;
    const ox = fixed ? 0 : r.left;
    const oy = fixed ? 0 : r.top;
    target.set(((e.clientX - ox) / w) * 2 - 1, -(((e.clientY - oy) / h) * 2 - 1));
  }
  if (!coarse) window.addEventListener("pointermove", onMove, { passive: true });

  let visible = true;
  const io = new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (fixed) canvas.style.opacity = visible ? String(opacity) : "0";
  }, { threshold: 0 });
  io.observe(host);

  let last = 0;
  const tick = (time) => {
    if (!visible) return;
    const dt = Math.min((time - last) / 1000, 0.05) || 0.016; last = time;
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3 + 1] += speeds[i] * dt * 1.0;              // drift upward
      pos[i * 3] += Math.sin(time * 0.0002 + i) * dt * 0.2;
      if (pos[i * 3 + 1] > RY) {                           // wrap to the bottom
        pos[i * 3 + 1] = -RY;
        pos[i * 3] = (Math.random() * 2 - 1) * RX;
      }
    }
    geo.attributes.position.needsUpdate = true;

    if (coarse) target.set(Math.sin(time * 0.0003) * 0.6, Math.cos(time * 0.00023) * 0.4);
    mouse.lerp(target, 0.04);
    camera.position.x = mouse.x * 2.8;
    camera.position.y = mouse.y * 1.8;
    camera.lookAt(0, 0, -6);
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
      geo.dispose(); mat.dispose(); renderer.dispose(); canvas.remove();
    },
  };
}

/* Holi gulaal — a single-pass procedural powder field (domain-warped fbm in
   the Holi palette: pink, saffron, green, blue) that drifts, settles, and
   bursts brighter under the cursor. One full-screen shader, no render
   targets — robust everywhere. Fades out to "clear and reveal" on demand. */
import * as THREE from "three";

const VERT = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position,1.0); }`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uTime, uFade, uAspect, uPointerT;
uniform vec2 uPointer;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float vnoise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), d=hash(i+vec2(1,1));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
float fbm(vec2 p){
  float s=0.0, a=0.5;
  for(int i=0;i<5;i++){ s+=a*vnoise(p); p*=2.02; a*=0.5; }
  return s;
}
void main(){
  vec2 p = vUv; p.x *= uAspect;
  float t = uTime*0.06;
  vec2 q = p*2.6;
  vec2 warp = vec2(fbm(q + t), fbm(q + vec2(5.2, 1.3) + t*0.8));
  float n  = fbm(q + warp*1.6 + t*0.5);
  float n2 = fbm(q*1.7 - warp + t*0.35);
  float n3 = fbm(q*0.8 + warp*0.7);

  vec3 pink  = vec3(0.894,0.275,0.498);
  vec3 saff  = vec3(0.949,0.627,0.027);
  vec3 green = vec3(0.243,0.482,0.227);
  vec3 blue  = vec3(0.118,0.306,0.549);
  vec3 col = mix(pink, saff, smoothstep(0.30,0.70,n));
  col = mix(col, green, smoothstep(0.42,0.82,n2));
  col = mix(col, blue,  smoothstep(0.52,0.92,n3));

  float density = smoothstep(0.34,0.72,n)*0.85 + smoothstep(0.5,0.9,n2)*0.5;

  // cursor burst
  vec2 d = p - vec2(uPointer.x*uAspect, uPointer.y);
  float burst = exp(-dot(d,d)*7.0) * uPointerT;
  density += burst*1.3;
  col = mix(col, saff, clamp(burst,0.0,1.0));

  density = clamp(density, 0.0, 1.0) * uFade;
  gl_FragColor = vec4(col * (0.6 + 0.4*density), density);
}`;

export function initHoliFluid(host, { coarse = false } = {}) {
  if (!host) return null;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" }); }
  catch { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);
  renderer.domElement.className = "holi-gl";

  const scene = new THREE.Scene();
  const cam = new THREE.Camera();
  const uniforms = {
    uTime: { value: 0 }, uFade: { value: 1 }, uAspect: { value: 1 },
    uPointer: { value: new THREE.Vector2(0.5, 0.5) }, uPointerT: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

  function resize() {
    const r = host.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    uniforms.uAspect.value = r.width / Math.max(r.height, 1);
  }
  resize();
  window.addEventListener("resize", resize, { passive: true });

  function onMove(e) {
    const r = host.getBoundingClientRect();
    uniforms.uPointer.value.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
    uniforms.uPointerT.value = 1;
  }
  if (!coarse) host.addEventListener("pointermove", onMove, { passive: true });

  let fadeTarget = 1;
  const ticker = (time) => {
    uniforms.uTime.value = time / 1000;
    uniforms.uPointerT.value *= 0.95;                 // burst decays
    if (coarse) {                                     // auto-shimmer on touch
      uniforms.uPointer.value.set(0.5 + 0.3 * Math.sin(time / 1400), 0.5 + 0.3 * Math.cos(time / 1700));
      uniforms.uPointerT.value = 0.5;
    }
    uniforms.uFade.value += (fadeTarget - uniforms.uFade.value) * 0.02;
    renderer.render(scene, cam);
  };
  window.gsap.ticker.add(ticker);

  return {
    clear() { fadeTarget = 0.18; },
    splatBurst() { uniforms.uPointerT.value = 1.2; },
    destroy() {
      window.gsap.ticker.remove(ticker);
      window.removeEventListener("resize", resize);
      host.removeEventListener("pointermove", onMove);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

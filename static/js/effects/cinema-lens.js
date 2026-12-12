import * as THREE from "three";

const ROUND_SEGMENTS = 72;

function makeOpticalImage(image) {
  const frame = document.createElement("canvas");
  frame.width = 800;
  frame.height = 800;
  const ink = frame.getContext("2d");
  const scale = Math.max(frame.width / image.naturalWidth, frame.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  ink.drawImage(image, (frame.width - width) / 2, (frame.height - height) / 2, width, height);

  const vignette = ink.createRadialGradient(400, 362, 180, 400, 400, 400);
  vignette.addColorStop(0, "transparent");
  vignette.addColorStop(1, "rgba(7, 15, 22, .82)");
  ink.fillStyle = vignette;
  ink.fillRect(0, 0, 800, 800);

  const coating = ink.createLinearGradient(0, 100, 640, 800);
  coating.addColorStop(0, "rgba(154, 213, 225, .24)");
  coating.addColorStop(.4, "transparent");
  coating.addColorStop(.75, "transparent");
  coating.addColorStop(1, "rgba(171, 112, 48, .24)");
  ink.fillStyle = coating;
  ink.fillRect(0, 0, 800, 800);
  const texture = new THREE.CanvasTexture(frame);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function addBand(lens, radius, depth, metal, finish, grooves) {
  const band = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * .97, depth, ROUND_SEGMENTS, 1, true), finish);
  body.rotation.x = Math.PI / 2;
  band.add(body);

  for (const edge of [-1, 1]) {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(radius - .018, .041, 12, ROUND_SEGMENTS), metal);
    lip.position.z = edge * depth / 2;
    band.add(lip);
  }

  if (grooves) {
    const grips = new THREE.InstancedMesh(new THREE.BoxGeometry(.045, .07, depth * .63), metal, grooves);
    const jig = new THREE.Object3D();
    for (let index = 0; index < grooves; index++) {
      const angle = index / grooves * Math.PI * 2;
      jig.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      jig.rotation.z = angle;
      jig.updateMatrix();
      grips.setMatrixAt(index, jig.matrix);
    }
    band.add(grips);
  }
  lens.add(band);
  return band;
}

export async function createCinemaLens(host) {
  const poster = host.querySelector("img");
  await poster.decode();
  if (!host.isConnected) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  canvas.className = "commission__lens";
  canvas.setAttribute("aria-hidden", "true");
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 40);
  const lens = new THREE.Group();
  scene.add(lens);
  const brass = new THREE.MeshStandardMaterial({ color: 0xc79a62, metalness: .48, roughness: .29 });
  const graphite = new THREE.MeshStandardMaterial({
    color: 0x252b2d, metalness: .39, roughness: .4, side: THREE.DoubleSide,
  });
  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x644829, metalness: .48, roughness: .37, side: THREE.DoubleSide,
  });
  const rear = addBand(lens, 1.25, .48, brass, graphite, 0);
  const focus = addBand(lens, 1.43, .58, brass, graphite, 64);
  const rim = addBand(lens, 1.53, .28, brass, gunmetal, 0);
  const glass = makeOpticalImage(poster);
  const opticalSurface = new THREE.MeshBasicMaterial({ map: glass });
  const image = new THREE.Mesh(new THREE.CircleGeometry(1.39, ROUND_SEGMENTS), opticalSurface);
  lens.add(image);

  const fill = new THREE.HemisphereLight(0xf9e0ba, 0x33444d, 2);
  const key = new THREE.DirectionalLight(0xffd299, 4);
  key.position.set(-3, 4, 6);
  const edge = new THREE.DirectionalLight(0xaedff1, 3.4);
  edge.position.set(4, 1, -3);
  scene.add(fill, key, edge);

  let frame = 0;
  let width = 0;
  let height = 0;
  let available = true;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    canvas.remove();
    host.dataset.lensMotion = "complete";
  }

  function contextLost() {
    available = false;
    stop();
    host.dispatchEvent(new Event("cinemalensunavailable"));
  }
  canvas.addEventListener("webglcontextlost", contextLost);

  function play() {
    if (!available || frame || !host.isConnected) return;
    const start = performance.now();
    canvas.style.opacity = "0";
    host.dataset.lensMotion = "playing";
    host.appendChild(canvas);
    frame = requestAnimationFrame(draw);

    function draw(now) {
      const seconds = (now - start) / 1000;
      if (seconds > 3.65 || !host.clientWidth || !host.clientHeight) {
        stop();
        return;
      }

      if (host.clientWidth !== width || host.clientHeight !== height) {
        width = host.clientWidth;
        height = host.clientHeight;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
      }
      const settle = THREE.MathUtils.smoothstep(seconds, .08, 2.03);
      const push = THREE.MathUtils.smoothstep(seconds, 2.08, 3.52);
      lens.rotation.set(.2 * (1 - settle), -.9 * (1 - settle), -.24 * (1 - settle));
      lens.position.x = -.38 * (1 - settle);
      rear.position.z = THREE.MathUtils.lerp(-1.72, -.57, settle);
      focus.position.z = THREE.MathUtils.lerp(-.33, .03, settle);
      focus.rotation.z = 1.65 * settle;
      rim.position.z = THREE.MathUtils.lerp(.94, .47, settle);
      image.position.z = THREE.MathUtils.lerp(-.66, .44, settle);

      const distance = Math.max(6.5, 7.2 / camera.aspect);
      camera.position.set(.24 * (1 - settle), .34 * (1 - settle),
                          THREE.MathUtils.lerp(distance, 1.45, push));
      camera.lookAt(0, 0, 0);
      canvas.style.opacity = String(THREE.MathUtils.smoothstep(seconds, 0, .25) *
        (1 - THREE.MathUtils.smoothstep(seconds, 2.91, 3.63)));
      renderer.render(scene, camera);
      frame = requestAnimationFrame(draw);
    }
  }

  return {
    play,
    stop,
    destroy() {
      stop();
      canvas.removeEventListener("webglcontextlost", contextLost);
      lens.traverse((node) => {
        node.geometry?.dispose();
        if (node.isInstancedMesh) node.dispose();
      });
      brass.dispose();
      graphite.dispose();
      gunmetal.dispose();
      opticalSurface.dispose();
      glass.dispose();
      renderer.dispose();
    },
  };
}

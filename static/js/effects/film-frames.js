import * as THREE from "three";

const SHOTS = [
  { from: [-2.65, -.7, 2.05], to: [0, 0, 1.05], angle: [-.4, .92, -.65], end: [0, 0, 0], width: 4.45 },
  { from: [-4.8, 1.5, -2.8], to: [-2.1, .6, -.2], angle: [.5, -1.3, .85], end: [-.08, .42, .18], width: 4.05 },
  { from: [4.5, 1.9, -1.1], to: [1.95, .85, -.45], angle: [-.32, 1.4, -.7], end: [.13, -.48, -.17], width: 3.95 },
  { from: [3.45, -1.95, 1.4], to: [1.55, -1.05, -.75], angle: [.75, -.9, .55], end: [-.12, -.38, .28], width: 3.75 },
];

function printTexture(image) {
  const sheet = document.createElement("canvas");
  sheet.width = 896;
  sheet.height = 548;
  const ink = sheet.getContext("2d");
  const photo = { x: 26, y: 42, width: 844, height: 464 };
  const scale = Math.max(photo.width / image.naturalWidth, photo.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;

  ink.fillStyle = "#1b1713";
  ink.fillRect(0, 0, sheet.width, sheet.height);
  ink.strokeStyle = "#8a6d45";
  ink.lineWidth = 4;
  ink.strokeRect(3, 3, sheet.width - 6, sheet.height - 6);

  ink.save();
  ink.beginPath();
  ink.rect(photo.x, photo.y, photo.width, photo.height);
  ink.clip();
  ink.drawImage(image, (sheet.width - width) / 2, (sheet.height - height) / 2, width, height);
  ink.restore();

  ink.fillStyle = "#aa8b5a";
  for (let x = 32; x < sheet.width - 27; x += 46) {
    ink.fillRect(x, 15, 13, 9);
    ink.fillRect(x, sheet.height - 24, 13, 9);
  }

  const texture = new THREE.CanvasTexture(sheet);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export async function createFilmFrames(collage, replay) {
  const host = collage.querySelector(".film-collage__item--lead .film-collage__frame");
  const images = [...collage.querySelectorAll("[data-collage-film] img")].slice(0, SHOTS.length);
  const loaded = await Promise.allSettled(images.map((image) => image.decode()));
  if (!host?.isConnected || loaded.filter((image) => image.status === "fulfilled").length < 2) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  } catch {
    return null;
  }

  const canvas = renderer.domElement;
  canvas.className = "film-collage__motion";
  canvas.setAttribute("aria-hidden", "true");
  canvas.addEventListener("webglcontextlost", contextLost);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x100e0c, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 40);
  const edge = new THREE.MeshBasicMaterial({ color: 0x745b3c });
  const prints = images.flatMap((image, index) => {
    if (loaded[index].status !== "fulfilled") return [];
    const shot = SHOTS[index];
    const texture = printTexture(image);
    const face = new THREE.MeshBasicMaterial({ map: texture });
    const reverse = new THREE.MeshBasicMaterial({ map: texture, color: 0x6e6457 });
    const geometry = new THREE.BoxGeometry(shot.width, shot.width * 548 / 896, .055);
    const mesh = new THREE.Mesh(geometry, [edge, edge, edge, edge, face, reverse]);
    scene.add(mesh);
    return [{ mesh, geometry, face, reverse, texture, shot, index }];
  });

  let request = 0;
  let observer;
  let lastWidth = 0;
  let lastHeight = 0;

  function enableReplay() {
    replay.hidden = false;
  }

  function finish() {
    cancelAnimationFrame(request);
    request = 0;
    canvas.remove();
    collage.style.removeProperty("--collage-reveal");
    delete collage.dataset.reelIntro;
    host.dataset.reelMotion = "complete";
    enableReplay();
  }

  function stop() {
    observer?.disconnect();
    finish();
    replay.hidden = true;
  }

  function contextLost() {
    stop();
    replay.removeEventListener("click", play);
  }

  function play() {
    if (request || !host.isConnected) return;
    observer?.disconnect();
    const started = performance.now();
    const fadeStart = 2.1;
    const duration = 2.9;
    const intro = collage.dataset.reelIntro === "pending";
    if (intro) collage.dataset.reelIntro = "playing";
    // Keep keyboard focus on Replay when the sequence is triggered manually.
    host.dataset.reelMotion = "playing";
    canvas.style.opacity = "0";
    host.appendChild(canvas);

    const draw = (now) => {
      const seconds = (now - started) / 1000;
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height || seconds >= duration) {
        finish();
        return;
      }

      const aspect = width / height;
      if (width !== lastWidth || height !== lastHeight) {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
        lastWidth = width;
        lastHeight = height;
      }
      const dolly = THREE.MathUtils.smoothstep(seconds, 0, 1.7);
      camera.position.set(-2.1 * (1 - dolly) + .75 * Math.sin(dolly * Math.PI),
                          .72 * (1 - dolly), Math.max(9.4, 12.25 / aspect) + (1 - dolly) * 1.65);
      camera.lookAt(0, 0, 0);

      for (const { mesh, shot, index } of prints) {
        const progress = THREE.MathUtils.smoothstep(seconds, index * .13, 1.65 + index * .13);
        const mix = (from, to, axis) => THREE.MathUtils.lerp(from[axis], to[axis], progress);
        const settle = THREE.MathUtils.smoothstep(seconds, 1.85, 2.55);

        mesh.position.set(mix(shot.from, shot.to, 0), mix(shot.from, shot.to, 1),
                          mix(shot.from, shot.to, 2) + Math.sin(progress * Math.PI) * 1.18);
        mesh.rotation.set(mix(shot.angle, shot.end, 0), mix(shot.angle, shot.end, 1),
                          mix(shot.angle, shot.end, 2));
        if (index === 0) {
          mesh.position.z += settle * 1.1;
          mesh.scale.setScalar(1 + settle * .19);
        }
      }

      const reveal = THREE.MathUtils.smoothstep(seconds, fadeStart, duration);
      canvas.style.opacity = String(Math.min(seconds * 7, 1) * (1 - reveal));
      if (seconds >= fadeStart) {
        if (host.dataset.reelMotion !== "revealing") {
          host.dataset.reelMotion = "revealing";
          if (intro) collage.dataset.reelIntro = "revealing";
        }
        collage.style.setProperty("--collage-reveal", String(reveal));
      }
      renderer.render(scene, camera);
      request = requestAnimationFrame(draw);
    };
    request = requestAnimationFrame(draw);
  }

  replay.addEventListener("click", play);
  return {
    enableReplay,
    stop,
    startWhenVisible(canStart) {
      observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        if (canStart()) play();
        else {
          observer.disconnect();
          delete collage.dataset.reelIntro;
          enableReplay();
        }
      }, { threshold: .35 });
      observer.observe(host);
    },
    destroy() {
      stop();
      replay.removeEventListener("click", play);
      canvas.removeEventListener("webglcontextlost", contextLost);
      for (const { geometry, face, reverse, texture } of prints) {
        geometry.dispose();
        face.dispose();
        reverse.dispose();
        texture.dispose();
      }
      edge.dispose();
      renderer.dispose();
    },
  };
}

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { ProductContainer } from "@/data/productContainers";
import { buildContainerModel, type ContainerModel } from "@/lib/containerModel";

export const containerViews = {
  front: { azimuth: 0, polar: 82 },
  back: { azimuth: 180, polar: 82 },
  left: { azimuth: -90, polar: 82 },
  right: { azimuth: 90, polar: 82 },
  top: { azimuth: 0, polar: 8 },
} as const;
export type ContainerView = keyof typeof containerViews;
export const initialContainerView = { azimuth: -24, polar: 76 };

export interface ContainerSceneController {
  setAutoRotate(on: boolean): void;
  /** Turn by degrees: positive azimuth turns the container to the right, positive polar looks from lower down. */
  turn(azimuth: number, polar: number): void;
  goTo(view: { azimuth: number; polar: number }): void;
  dispose(): void;
}

const degrees = THREE.MathUtils.DEG2RAD;

/** Serve label artwork from Cloudinary at a texture-friendly size. */
function labelUrl(src: string) {
  return src.includes("res.cloudinary.com") && src.includes("/upload/") && !src.includes("/upload/c_limit")
    ? src.replace("/upload/", "/upload/c_limit,w_2048,q_auto,f_auto/")
    : src;
}

/**
 * A photo studio for reflections: grey walls with soft boxes front left and
 * overhead, a strip light behind, and dark flags at the sides so glass edges
 * pick up the crisp dark outlines seen in product photos.
 */
function studioEnvironment() {
  const studio = new THREE.Scene();
  const walls = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.MeshBasicMaterial({ color: "#9aa0a8", side: THREE.BackSide }));
  studio.add(walls);
  const panel = (width: number, height: number, brightness: number, position: [number, number, number]) => {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.color.setScalar(brightness);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  };
  panel(70, 90, 2.6, [-55, 30, 60]);
  panel(90, 90, 1.8, [0, 85, 10]);
  panel(16, 110, 2.2, [70, 20, -55]);
  panel(40, 140, 0.04, [-90, 10, -10]);
  panel(40, 140, 0.04, [90, 10, 25]);
  return studio;
}

export function createContainerScene(
  host: HTMLElement,
  container: ProductContainer,
  options: { autoRotate: boolean; onUserTurn?: () => void; onLabelError?: () => void; onReady?: () => void }
): ContainerSceneController {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral tone mapping keeps label colours and whites true.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = studioEnvironment();
  const environment = pmrem.fromScene(room, 0.02).texture;
  scene.environment = environment;
  // Soft key from the upper left and a cool rim from behind for glass edges.
  const key = new THREE.DirectionalLight("#ffffff", 0.75);
  key.position.set(-50, 70, 90);
  const rim = new THREE.DirectionalLight("#e6edff", 0.6);
  rim.position.set(60, 40, -80);
  scene.add(key, rim, new THREE.HemisphereLight("#ffffff", "#c3c8d2", 0.55));

  const camera = new THREE.PerspectiveCamera(28, 1.24, 1, 2000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.rotateSpeed = 0.8;
  controls.autoRotateSpeed = -3.3; // about one turn every 18 seconds, like the carton
  controls.autoRotate = options.autoRotate;
  controls.minPolarAngle = 4 * degrees;
  controls.maxPolarAngle = 176 * degrees;
  controls.addEventListener("start", () => options.onUserTurn?.());

  let model: ContainerModel | null = null;
  let label: THREE.Texture | null = null;
  let disposed = false;
  let distance = 100;
  let tween: { from: THREE.Spherical; to: THREE.Spherical; start: number } | null = null;

  function place(view: { azimuth: number; polar: number }) {
    camera.position.setFromSpherical(new THREE.Spherical(distance, view.polar * degrees, view.azimuth * degrees)).add(controls.target);
    camera.lookAt(controls.target);
  }

  function fit() {
    if (!model) return;
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Fit the full height, and the width on narrow stages, with some margin.
    const halfFov = (camera.fov / 2) * degrees;
    const byHeight = (model.height * 0.62) / Math.tan(halfFov);
    const byWidth = (model.radius * 2.4) / (Math.tan(halfFov) * camera.aspect);
    const next = Math.max(byHeight, byWidth) + model.radius;
    const offset = camera.position.clone().sub(controls.target);
    distance = next;
    camera.position.copy(controls.target).add(offset.setLength(distance));
    camera.updateProjectionMatrix();
  }

  function show(texture: THREE.Texture | null) {
    if (disposed) return;
    model = buildContainerModel(container, texture);
    scene.add(model.group);
    scene.background = model.background;
    controls.target.set(0, model.height * 0.48, 0);
    place(initialContainerView);
    fit();
    controls.update();
    options.onReady?.();
  }

  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin("anonymous");
  loader.load(
    labelUrl(container.label),
    texture => {
      if (disposed) return texture.dispose();
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      label = texture;
      show(texture);
    },
    undefined,
    () => {
      options.onLabelError?.();
      show(null);
    }
  );

  const resize = new ResizeObserver(fit);
  resize.observe(host);

  let visible = true;
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    renderer.setAnimationLoop(visible ? frame : null);
  });
  visibility.observe(host);

  function frame(time: number) {
    if (tween) {
      const t = Math.min(1, (time - tween.start) / 450);
      const ease = 1 - Math.pow(1 - t, 3);
      const spherical = new THREE.Spherical(
        distance,
        THREE.MathUtils.lerp(tween.from.phi, tween.to.phi, ease),
        THREE.MathUtils.lerp(tween.from.theta, tween.to.theta, ease)
      );
      camera.position.setFromSpherical(spherical).add(controls.target);
      if (t === 1) tween = null;
    }
    controls.update();
    renderer.render(scene, camera);
  }

  function current() {
    return new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  }

  function animateTo(to: THREE.Spherical) {
    const from = current();
    // Take the short way round.
    let theta = to.theta;
    while (theta - from.theta > Math.PI) theta -= Math.PI * 2;
    while (theta - from.theta < -Math.PI) theta += Math.PI * 2;
    to.theta = theta;
    to.phi = THREE.MathUtils.clamp(to.phi, controls.minPolarAngle, controls.maxPolarAngle);
    tween = { from, to, start: performance.now() };
  }

  return {
    setAutoRotate(on) {
      controls.autoRotate = on;
    },
    turn(azimuth, polar) {
      controls.autoRotate = false;
      const now = tween?.to ?? current();
      // Turning the container right means moving the camera left round it.
      animateTo(new THREE.Spherical(distance, now.phi + polar * degrees, now.theta - azimuth * degrees));
    },
    goTo(view) {
      controls.autoRotate = false;
      animateTo(new THREE.Spherical(distance, view.polar * degrees, view.azimuth * degrees));
    },
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      resize.disconnect();
      visibility.disconnect();
      controls.dispose();
      model?.dispose();
      label?.dispose();
      environment.dispose();
      room.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          (object.material as THREE.Material).dispose();
        }
      });
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

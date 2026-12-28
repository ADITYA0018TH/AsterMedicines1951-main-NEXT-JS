import * as THREE from "three";
import type { ProductContainer } from "@/data/productContainers";
import { buildContainerModel, type ContainerModel } from "@/lib/containerModel";
import { backdropFragment, connectBackdrop, createBackdropState } from "@/lib/stageBackdrop";

/**
 * Orientations of the container itself, in degrees: azimuth turns it round its
 * axis (positive turns the front to the right), polar tips its top towards the
 * viewer (negative tips it away). The camera stays put, so gravity stays down
 * and the contents flow when the container is tipped.
 */
export const containerViews = {
  front: { azimuth: 0, polar: 0 },
  back: { azimuth: 180, polar: 0 },
  left: { azimuth: 90, polar: 0 },
  right: { azimuth: -90, polar: 0 },
  top: { azimuth: 0, polar: 90 },
} as const;
export type ContainerView = keyof typeof containerViews;
export const initialContainerView = { azimuth: 20, polar: 0 };

export interface ContainerSceneController {
  setAutoRotate(on: boolean): void;
  setBackdropPlaying(on: boolean): void;
  /** Turn by degrees: positive azimuth turns the container to the right, positive polar tips its top towards the viewer. */
  turn(azimuth: number, polar: number): void;
  goTo(view: { azimuth: number; polar: number }): void;
  dispose(): void;
}

const degrees = THREE.MathUtils.DEG2RAD;

/** Serve label artwork from Cloudinary at a texture-friendly size. */
export function labelUrl(src: string) {
  return src.includes("res.cloudinary.com") && src.includes("/upload/") && !src.includes("/upload/c_limit")
    ? src.replace("/upload/", "/upload/c_limit,w_2048,q_auto,f_auto/")
    : src;
}

/**
 * A photo studio for reflections: grey walls with soft boxes front left and
 * overhead, a strip light behind, and dark flags at the sides so glass edges
 * pick up the crisp dark outlines seen in product photos.
 */
export function studioEnvironment() {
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

/**
 * What glass reflects: a grey studio with a soft strip light beside the camera
 * and a small one overhead for highlights. The walls' shade sets how dark the
 * glass edges look: light for vials, so their wide shoulders stay clean, and a
 * mid grey for the slim ampoule, whose glass otherwise vanishes into the page.
 */
export function glassEnvironment(walls = "#9ea3ab") {
  const studio = new THREE.Scene();
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.MeshBasicMaterial({ color: walls, side: THREE.BackSide })));
  const strip = (width: number, height: number, brightness: number, position: [number, number, number]) => {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.color.setScalar(brightness);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  };
  // Lights only in front: lights behind or at the sides trace bright lines
  // round the shoulder.
  strip(14, 150, 2.2, [-48, 5, 55]);
  strip(40, 20, 1.6, [0, 90, 20]);
  return studio;
}

/**
 * The live background, drawn to a texture the scene uses as its background, so
 * the glass refracts the moving liquid behind it.
 */
function liveBackdrop(renderer: THREE.WebGLRenderer, host: HTMLElement) {
  const state = createBackdropState();
  const disconnect = connectBackdrop(host, state);
  // The target stores sRGB and encodes on write, so the shader hands it linear light.
  const target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace });
  const uniforms = {
    uResolution: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uDark: { value: 0 },
    uDrops: { value: state.drops },
    uRipples: { value: state.ripples },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: backdropFragment,
    defines: { LINEAR_OUTPUT: "" },
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const camera = new THREE.Camera();
  return {
    texture: target.texture,
    resize(width: number, height: number) {
      const ratio = Math.min(window.devicePixelRatio, 1.5);
      target.setSize(Math.round(width * ratio), Math.round(height * ratio));
      uniforms.uResolution.value.set(target.width, target.height);
    },
    render(seconds: number) {
      state.advance(seconds);
      uniforms.uTime.value = state.time;
      uniforms.uDark.value = state.dark;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
    },
    dispose() {
      disconnect();
      quad.geometry.dispose();
      material.dispose();
      target.dispose();
    },
  };
}

export function createContainerScene(
  host: HTMLElement,
  container: ProductContainer,
  options: { autoRotate: boolean; backdropPlaying: boolean; onUserTurn?: () => void; onLabelError?: () => void; onReady?: () => void }
): ContainerSceneController {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral tone mapping keeps label colours and whites true.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  const canvas = renderer.domElement;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.touchAction = "none";
  host.appendChild(canvas);

  const backdrop = liveBackdrop(renderer, host);
  let backdropPlaying = options.backdropPlaying;
  const scene = new THREE.Scene();
  scene.background = backdrop.texture;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = studioEnvironment();
  const environment = pmrem.fromScene(room, 0.02).texture;
  scene.environment = environment;
  const glassRoom = glassEnvironment(container.kind === "ampoule" ? "#2a2d31" : "#9ea3ab");
  const glassReflections = pmrem.fromScene(glassRoom, 0.01).texture;
  const key = new THREE.DirectionalLight("#ffffff", 0.75);
  key.position.set(-50, 70, 90);
  const rim = new THREE.DirectionalLight("#e6edff", 0.6);
  rim.position.set(60, 40, -80);
  scene.add(key, rim, new THREE.HemisphereLight("#ffffff", "#c3c8d2", 0.55));

  const camera = new THREE.PerspectiveCamera(28, 1.24, 1, 4000);
  // The container turns inside this pivot, about its middle.
  const pivot = new THREE.Group();
  scene.add(pivot);

  let model: ContainerModel | null = null;
  let label: THREE.Texture | null = null;
  let shadow: THREE.Mesh | null = null;
  let disposed = false;
  let autoRotate = options.autoRotate;
  let tween: { from: THREE.Quaternion; to: THREE.Quaternion; start: number } | null = null;
  const spinSpeed = (Math.PI * 2) / 18; // one turn every 18 seconds, like the carton
  const angular = new THREE.Vector3(); // world angular velocity, rad/s
  const previous = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3(1, 0, 0);

  function orientation(view: { azimuth: number; polar: number }) {
    return new THREE.Quaternion().setFromAxisAngle(right, view.polar * degrees)
      .multiply(new THREE.Quaternion().setFromAxisAngle(up, view.azimuth * degrees));
  }

  function rotate(axis: THREE.Vector3, angle: number) {
    pivot.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, angle));
  }

  function fit() {
    if (!model) return;
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    backdrop.resize(width, height);
    camera.aspect = width / height;
    // Fit the whole container at any angle.
    const extent = Math.hypot(model.height / 2, model.radius);
    const halfFov = (camera.fov / 2) * degrees;
    const halfFovX = Math.atan(Math.tan(halfFov) * camera.aspect);
    const distance = (extent * 1.12) / Math.sin(Math.min(halfFov, halfFovX));
    const elevation = 6 * degrees;
    camera.position.set(0, Math.sin(elevation) * distance, Math.cos(elevation) * distance);
    camera.lookAt(0, -model.height * 0.02, 0);
    camera.updateProjectionMatrix();
  }

  function show(texture: THREE.Texture | null) {
    if (disposed) return;
    model = buildContainerModel(container, texture);
    model.glass.envMap = glassReflections;
    model.group.position.y = -model.height / 2;
    pivot.add(model.group);
    pivot.quaternion.copy(orientation(initialContainerView));
    previous.copy(pivot.quaternion);
    shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: model.shadow, transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = -1;
    scene.add(shadow);
    fit();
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

  // Drag to turn the container; it keeps a little momentum when let go.
  let drag: { id: number; x: number; y: number; time: number } | null = null;
  function pointerDown(event: PointerEvent) {
    if (event.button !== 0 || !event.isPrimary) return;
    options.onUserTurn?.();
    autoRotate = false;
    tween = null;
    angular.set(0, 0, 0);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
    canvas.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return;
    const now = performance.now();
    const speed = (Math.PI * 1.6) / Math.max(200, canvas.clientWidth);
    const yaw = (event.clientX - drag.x) * speed;
    const tilt = (event.clientY - drag.y) * speed;
    rotate(up, yaw);
    rotate(right, tilt);
    const dt = Math.max(8, now - drag.time) / 1000;
    angular.set(tilt / dt, yaw / dt, 0).multiplyScalar(0.6);
    drag = { id: drag.id, x: event.clientX, y: event.clientY, time: now };
  }
  function pointerUp(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    if (performance.now() - drag.time > 80) angular.set(0, 0, 0);
    drag = null;
  }
  canvas.addEventListener("pointerdown", pointerDown);
  canvas.addEventListener("pointermove", pointerMove);
  canvas.addEventListener("pointerup", pointerUp);
  canvas.addEventListener("pointercancel", pointerUp);

  const resize = new ResizeObserver(fit);
  resize.observe(host);

  let visible = true;
  let last = 0;
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    renderer.setAnimationLoop(visible ? frame : null);
  });
  visibility.observe(host);

  const inverse = new THREE.Quaternion();
  const delta = new THREE.Quaternion();
  const upLocal = new THREE.Vector3();
  const eyeLocal = new THREE.Vector3();
  const axisWorld = new THREE.Vector3();
  const turnAxis = new THREE.Vector3();

  function frame(time: number) {
    const dt = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60;
    last = time;
    if (tween) {
      const t = Math.min(1, (time - tween.start) / 550);
      const ease = 1 - Math.pow(1 - t, 3);
      pivot.quaternion.slerpQuaternions(tween.from, tween.to, ease);
      if (t === 1) tween = null;
    } else if (!drag) {
      if (autoRotate) rotate(up, spinSpeed * dt);
      if (angular.lengthSq() > 1e-4) {
        rotate(right, angular.x * dt);
        rotate(up, angular.y * dt);
        angular.multiplyScalar(Math.exp(-3.5 * dt));
      }
    }

    if (model) {
      // How the container moved this frame, to drive the contents.
      delta.copy(pivot.quaternion).multiply(inverse.copy(previous).invert());
      const angle = 2 * Math.acos(THREE.MathUtils.clamp(delta.w, -1, 1));
      turnAxis.set(delta.x, delta.y, delta.z);
      if (turnAxis.lengthSq() > 1e-10) turnAxis.normalize();
      axisWorld.set(0, 1, 0).applyQuaternion(pivot.quaternion);
      const spin = angle > 1e-6 ? (turnAxis.dot(axisWorld) * angle) / dt : 0;
      previous.copy(pivot.quaternion);
      upLocal.set(0, 1, 0).applyQuaternion(inverse.copy(pivot.quaternion).invert());
      model.fluid?.update(dt, upLocal, spin, model.group.worldToLocal(eyeLocal.copy(camera.position)));

      if (shadow) {
        // Keep the soft shadow under the lowest point, sized to the footprint.
        const lean = Math.acos(THREE.MathUtils.clamp(Math.abs(axisWorld.y), 0, 1));
        const lowest = (model.height / 2) * Math.cos(lean) + model.radius * Math.sin(lean);
        const footprint = (model.radius + (model.height / 2) * Math.sin(lean)) * 4.4;
        shadow.position.y = -lowest - 0.05;
        shadow.scale.setScalar(footprint);
      }
    }
    backdrop.render(backdropPlaying ? dt : 0);
    renderer.render(scene, camera);
  }

  function animateTo(to: THREE.Quaternion) {
    autoRotate = false;
    angular.set(0, 0, 0);
    tween = { from: pivot.quaternion.clone(), to, start: performance.now() };
  }

  return {
    setAutoRotate(on) {
      autoRotate = on;
      if (on) tween = null;
    },
    setBackdropPlaying(on) {
      backdropPlaying = on;
    },
    turn(azimuth, polar) {
      const from = tween?.to ?? pivot.quaternion;
      const to = from.clone()
        .premultiply(new THREE.Quaternion().setFromAxisAngle(up, azimuth * degrees))
        .premultiply(new THREE.Quaternion().setFromAxisAngle(right, polar * degrees));
      animateTo(to);
    },
    goTo(view) {
      animateTo(orientation(view));
    },
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      resize.disconnect();
      visibility.disconnect();
      canvas.removeEventListener("pointerdown", pointerDown);
      canvas.removeEventListener("pointermove", pointerMove);
      canvas.removeEventListener("pointerup", pointerUp);
      canvas.removeEventListener("pointercancel", pointerUp);
      model?.dispose();
      backdrop.dispose();
      if (shadow) {
        shadow.geometry.dispose();
        (shadow.material as THREE.Material).dispose();
      }
      label?.dispose();
      environment.dispose();
      glassReflections.dispose();
      for (const studio of [room, glassRoom]) {
        studio.traverse(object => {
          if (object instanceof THREE.Mesh) {
            object.geometry.dispose();
            (object.material as THREE.Material).dispose();
          }
        });
      }
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

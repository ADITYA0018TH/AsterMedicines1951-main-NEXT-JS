import * as THREE from "three";
import { USDZExporter } from "three/examples/jsm/exporters/USDZExporter.js";
import type { ProductContainer } from "@/data/productContainers";
import { buildContainerModel } from "@/lib/containerModel";
import { labelUrl, studioEnvironment } from "@/lib/containerScene";

/**
 * "AR view": place the ampoule or vial, at its real size, on a table through
 * the phone's camera. iPhones and iPads open it in AR Quick Look from a USDZ
 * file built on the spot; Android phones with ARCore use a WebXR session.
 */
export type ARMode = "quick-look" | "webxr";

let detected: Promise<ARMode | null> | undefined;
export function detectAR(): Promise<ARMode | null> {
  detected ??= (async () => {
    if (typeof document === "undefined") return null;
    const anchor = document.createElement("a");
    if (anchor.relList?.supports?.("ar")) return "quick-look";
    try {
      if (navigator.xr && await navigator.xr.isSessionSupported("immersive-ar")) return "webxr";
    } catch {
      // Blocked by a permissions policy, or no AR runtime.
    }
    return null;
  })();
  return detected;
}

/**
 * The model for AR, in metres with its base at the origin. Custom shaders and
 * transmission don't survive export, so glass becomes a thin tinted
 * transparent shell and the contents a plain mesh at the upright fill line.
 */
export async function buildARModel(container: ProductContainer) {
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin("anonymous");
  const label = await loader.loadAsync(labelUrl(container.label)).catch(() => null);
  if (label) label.colorSpace = THREE.SRGBColorSpace;
  // Lighter meshes keep the USDZ file to a few megabytes.
  const model = buildContainerModel(container, label, { segments: 48, profileStep: 3 });
  const amber = container.glass === "amber";
  const extras: { dispose(): void }[] = [];
  const glass = new THREE.MeshPhysicalMaterial({
    color: amber ? "#8a4310" : "#eef5f3",
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: amber ? 0.55 : 0.18,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    depthWrite: false,
  });
  extras.push(glass);

  const meshes: THREE.Mesh[] = [];
  model.group.traverse(object => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  for (const mesh of meshes) {
    const material = mesh.material as THREE.Material;
    if (model.fluid && mesh === model.fluid.mesh) {
      const contents = model.fluid.staticMesh();
      contents.renderOrder = mesh.renderOrder;
      mesh.parent?.add(contents);
      mesh.removeFromParent();
      extras.push(contents.geometry, contents.material as THREE.Material);
    } else if (material instanceof THREE.MeshPhysicalMaterial && material.transmission > 0) {
      mesh.material = glass;
    } else if (material.side === THREE.BackSide) {
      // The label's paper side: USDZ has no back-face materials, so turn the
      // surface inside out instead.
      const geometry = mesh.geometry.clone();
      geometry.scale(-1, 1, 1);
      const normals = geometry.getAttribute("normal");
      for (let i = 0; i < normals.count; i++) normals.setXYZ(i, -normals.getX(i), -normals.getY(i), -normals.getZ(i));
      const paper = (material as THREE.MeshStandardMaterial).clone();
      paper.side = THREE.FrontSide;
      mesh.geometry = geometry;
      mesh.material = paper;
      extras.push(geometry, paper);
    }
  }

  const root = new THREE.Group();
  root.name = "container";
  model.group.scale.setScalar(0.001);
  root.add(model.group);
  return {
    root,
    model,
    dispose() {
      model.dispose();
      label?.dispose();
      extras.forEach(item => item.dispose());
    },
  };
}

async function openQuickLook(container: ProductContainer) {
  const { root, dispose } = await buildARModel(container);
  try {
    const data = await new USDZExporter().parseAsync(root, {
      quickLookCompatible: true,
      maxTextureSize: 2048,
      ar: { anchoring: { type: "plane" }, planeAnchoring: { alignment: "horizontal" } },
    });
    const url = URL.createObjectURL(new Blob([data], { type: "model/vnd.usdz+zip" }));
    const anchor = document.createElement("a");
    anchor.rel = "ar";
    anchor.href = url;
    // Quick Look only opens a link that wraps an image.
    anchor.appendChild(document.createElement("img"));
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } finally {
    dispose();
  }
}

async function openWebXR(container: ProductContainer, onEnd: () => void) {
  const xr = navigator.xr;
  if (!xr) throw new Error("WebXR is not available");

  const overlay = document.createElement("div");
  overlay.style.cssText = "position:fixed;inset:0;pointer-events:none;font:500 15px/1.4 system-ui,sans-serif;color:#fff;";
  const hint = document.createElement("p");
  hint.style.cssText = "position:absolute;left:50%;bottom:calc(32px + env(safe-area-inset-bottom));transform:translateX(-50%);margin:0;padding:8px 14px;border-radius:999px;background:rgba(0,0,0,.55);white-space:nowrap;";
  hint.textContent = "Point at a table, then tap to place";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Close";
  close.style.cssText = "position:absolute;top:calc(16px + env(safe-area-inset-top));right:16px;pointer-events:auto;border:0;border-radius:999px;padding:8px 16px;background:rgba(0,0,0,.6);color:#fff;font:inherit;";
  // A tap on the overlay's button must not also place the container.
  close.addEventListener("beforexrselect", event => event.preventDefault());
  overlay.append(hint, close);
  document.body.appendChild(overlay);

  let session: XRSession;
  try {
    session = await xr.requestSession("immersive-ar", {
      requiredFeatures: ["hit-test"],
      optionalFeatures: ["dom-overlay"],
      domOverlay: { root: overlay },
    });
  } catch (error) {
    overlay.remove();
    throw error;
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local");

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(studioEnvironment(), 0.02).texture;
  scene.environment = environment;
  const key = new THREE.DirectionalLight("#ffffff", 0.75);
  key.position.set(-0.5, 1, 0.8);
  scene.add(key, new THREE.HemisphereLight("#ffffff", "#bfc4cc", 0.7));
  const camera = new THREE.PerspectiveCamera();

  const built = await buildARModel(container);
  const { root, model } = built;
  root.visible = false;
  // Soft contact shadow, so it sits on the table instead of floating.
  const shadowSize = model.radius * 0.001 * 5;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowSize, shadowSize).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: model.shadow, transparent: true, depthWrite: false })
  );
  shadow.position.y = 0.0002;
  shadow.renderOrder = -1;
  root.add(shadow);
  scene.add(root);

  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.018, 0.024, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9 })
  );
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);

  await renderer.xr.setSession(session);
  const viewer = await session.requestReferenceSpace("viewer");
  const hitSource = await session.requestHitTestSource?.({ space: viewer });

  const facing = new THREE.Vector3();
  session.addEventListener("select", () => {
    if (!reticle.visible) return;
    root.position.setFromMatrixPosition(reticle.matrix);
    // Turn the label's front towards the person.
    renderer.xr.getCamera().getWorldPosition(facing);
    root.rotation.y = Math.atan2(facing.x - root.position.x, facing.z - root.position.z);
    root.visible = true;
    hint.textContent = "Tap somewhere else to move it";
  });

  renderer.setAnimationLoop((_time, frame) => {
    const space = renderer.xr.getReferenceSpace();
    if (frame && hitSource && space) {
      const pose = frame.getHitTestResults(hitSource)[0]?.getPose(space);
      reticle.visible = Boolean(pose);
      if (pose) reticle.matrix.fromArray(pose.transform.matrix);
    }
    renderer.render(scene, camera);
  });

  close.addEventListener("click", () => {
    session.end().catch(() => {});
  });
  session.addEventListener("end", () => {
    hitSource?.cancel();
    renderer.setAnimationLoop(null);
    built.dispose();
    shadow.geometry.dispose();
    (shadow.material as THREE.Material).dispose();
    reticle.geometry.dispose();
    (reticle.material as THREE.Material).dispose();
    environment.dispose();
    pmrem.dispose();
    renderer.dispose();
    overlay.remove();
    onEnd();
  });
}

/** Opens the container in AR. Resolves once AR has opened; onEnd runs when a WebXR session closes. */
export async function launchAR(container: ProductContainer, mode: ARMode, onEnd: () => void = () => {}) {
  if (mode === "quick-look") {
    await openQuickLook(container);
    onEnd();
  } else {
    await openWebXR(container, onEnd);
  }
}

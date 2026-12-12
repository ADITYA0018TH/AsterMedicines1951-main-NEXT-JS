import * as THREE from "three";
import { containerSize, defaultAccentColor, type ProductContainer } from "@/data/productContainers";

/**
 * Builds a 3D ampoule or vial in millimetres, standing on y = 0, with the
 * label texture wrapped around the body. The flat label's aspect ratio sets
 * how far it wraps: a label as wide as the circumference wraps all the way.
 */

type Profile = THREE.Vector2[];
const segments = 96;

function smooth(points: [number, number][], samples = 220): Profile {
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  return curve.getSpacedPoints(samples).map(point => new THREE.Vector2(Math.max(0, point.x), point.y));
}

/** The part of a profile between two heights, pushed out a little, for paint and bands. */
function band(profile: Profile, from: number, to: number, offset: number): Profile {
  return profile.filter(point => point.y >= from && point.y <= to).map(point => new THREE.Vector2(point.x + offset, point.y));
}

/** The inside of the glass, from the floor up to the fill line. */
function fillProfile(profile: Profile, wall: number, fillTo: number): Profile {
  const inside = profile
    .filter(point => point.y > wall && point.y < fillTo)
    .map(point => new THREE.Vector2(Math.max(0, point.x - wall), point.y));
  if (!inside.length) return [];
  const last = inside[inside.length - 1];
  return [new THREE.Vector2(0, wall), ...inside, new THREE.Vector2(last.x, fillTo), new THREE.Vector2(0, fillTo)];
}

function ampouleProfile(radius: number, height: number) {
  const r = radius;
  const h = height;
  const profile = smooth([
    [0, 0], [r * 0.72, 0], [r * 0.95, h * 0.004], [r, h * 0.022], [r, h * 0.3], [r, h * 0.55],
    [r * 0.97, h * 0.575], [r * 0.78, h * 0.61], [r * 0.5, h * 0.645], [r * 0.42, h * 0.66],
    [r * 0.5, h * 0.685], [r * 0.6, h * 0.72], [r * 0.6, h * 0.745], [r * 0.5, h * 0.77],
    [r * 0.37, h * 0.79], [r * 0.4, h * 0.81], [r * 0.38, h * 0.87], [r * 0.3, h * 0.94],
    [r * 0.17, h * 0.985], [0, h],
  ]);
  return {
    kind: "ampoule" as const,
    profile,
    labelFrom: h * 0.04,
    labelTo: h * 0.54,
    fillTo: h * 0.6,
    neck: h * 0.66,
    top: h,
  };
}

function vialProfile(radius: number, height: number) {
  const r = radius;
  const h = height;
  // Crimp finishes: 13 mm on small vials, 20 mm on 22 mm and wider.
  const lip = r * 2 >= 21 ? 10 : 6.5;
  const neck = lip * 0.86;
  const lipBottom = h - (lip >= 10 ? 3.8 : 3.1);
  const neckBottom = lipBottom - (lip >= 10 ? 2.6 : 2);
  const shoulder = Math.max(3, (r - neck) * 1.15);
  const bodyTop = neckBottom - shoulder;
  const profile = smooth([
    [0, 0], [r * 0.86, 0], [r - 0.45, 0.35], [r, 1.5], [r, bodyTop * 0.5], [r, bodyTop],
    [r - (r - neck) * 0.12, bodyTop + shoulder * 0.3], [neck + (r - neck) * 0.25, bodyTop + shoulder * 0.78],
    [neck, neckBottom], [neck, lipBottom - 0.35], [lip - 0.35, lipBottom], [lip, lipBottom + 0.8],
    [lip, h - 0.6], [lip - 0.5, h], [neck - 1.2, h],
  ]);
  return {
    kind: "vial" as const,
    profile,
    lip,
    neck,
    lipBottom,
    neckBottom,
    labelFrom: 2,
    labelTo: bodyTop - 0.6,
    fillTo: bodyTop * 0.72,
    top: h,
  };
}

function glassMaterials(amber: boolean) {
  const color = new THREE.Color(amber ? "#8a4310" : "#eef5f8");
  const make = (side: THREE.Side, opacity: number) => {
    const material = new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0,
      roughness: 0.03,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.6,
      transparent: true,
      opacity,
      depthWrite: false,
      side,
    });
    // Glass is clearer face on and brighter at grazing angles.
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
        float facing = abs(dot(normalize(normal), normalize(vViewPosition)));
        gl_FragColor.a = clamp(gl_FragColor.a + pow(1.0 - facing, 2.2) * 0.6, 0.0, 1.0);`
      );
    };
    return material;
  };
  return { back: make(THREE.BackSide, amber ? 0.4 : 0.1), front: make(THREE.FrontSide, amber ? 0.5 : 0.14) };
}

function shadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(24,32,52,0.42)");
  gradient.addColorStop(0.45, "rgba(24,32,52,0.16)");
  gradient.addColorStop(1, "rgba(24,32,52,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export interface ContainerModel {
  group: THREE.Group;
  /** Overall height including the cap, in millimetres. */
  height: number;
  radius: number;
  /** Height of the label's centre, where the camera looks. */
  labelCentre: number;
  dispose(): void;
}

export function buildContainerModel(container: ProductContainer, label: THREE.Texture | null): ContainerModel {
  const { diameterMm, heightMm } = containerSize(container);
  const radius = diameterMm / 2;
  const amber = container.glass === "amber";
  const accent = new THREE.Color(container.accentColor || defaultAccentColor[container.kind]);
  const group = new THREE.Group();
  const disposables: { dispose(): void }[] = [];
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, order = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    group.add(mesh);
    disposables.push(geometry, material);
    return mesh;
  };
  const lathe = (profile: Profile) => new THREE.LatheGeometry(profile, segments);

  const shape = container.kind === "ampoule" ? ampouleProfile(radius, heightMm) : vialProfile(radius, heightMm);
  const wall = Math.max(0.45, radius * 0.07);
  let height = shape.top;

  // Contents: clear liquid, a white powder cake for dry-powder vials, or nothing.
  const fill = container.fill ?? "liquid";
  const powderTop = shape.labelFrom + (shape.labelTo - shape.labelFrom) * 0.3;
  const contents = fill === "empty" ? [] : fillProfile(shape.profile, wall, fill === "powder" ? powderTop : shape.fillTo);
  if (contents.length && fill === "powder") {
    add(lathe(contents), new THREE.MeshStandardMaterial({ color: "#f6f3ea", roughness: 1 }), 1);
  } else if (contents.length) {
    add(lathe(contents), new THREE.MeshPhysicalMaterial({
      color: amber ? "#c9772b" : "#dcefff",
      roughness: 0.1,
      transparent: true,
      opacity: amber ? 0.35 : 0.2,
      depthWrite: false,
      envMapIntensity: 1.2,
    }), 2);
  }

  if (shape.kind === "vial") {
    const { lip, neck, lipBottom, neckBottom } = shape;
    const top = shape.top;
    // Grey rubber stopper plug seen through the neck.
    add(new THREE.CylinderGeometry(neck - wall, neck - wall, top - neckBottom + 0.6, 48), new THREE.MeshStandardMaterial({
      color: "#5d6168", roughness: 0.85,
    }), 1).position.y = (top + neckBottom) / 2 + 0.3;
    // Aluminium crimp seal folded under the lip.
    const sealTop = top + 0.7;
    const seal = lathe([
      new THREE.Vector2(neck + 0.3, lipBottom - 1.4), new THREE.Vector2(neck + 0.5, lipBottom - 0.4),
      new THREE.Vector2(lip + 0.3, lipBottom + 0.3), new THREE.Vector2(lip + 0.35, lipBottom + 1),
      new THREE.Vector2(lip + 0.35, top + 0.2), new THREE.Vector2(lip + 0.1, sealTop),
      new THREE.Vector2(lip * 0.55, sealTop), new THREE.Vector2(0, sealTop),
    ]);
    add(seal, new THREE.MeshStandardMaterial({ color: "#d4d8de", metalness: 1, roughness: 0.32 }), 1);
    // Plastic flip-off cap.
    const capRadius = lip + 0.55;
    const capHeight = lip >= 10 ? 3.4 : 2.6;
    const capTop = sealTop + capHeight;
    const cap = lathe([
      new THREE.Vector2(capRadius - 0.4, sealTop), new THREE.Vector2(capRadius, sealTop + 0.35),
      new THREE.Vector2(capRadius, capTop - 0.6), new THREE.Vector2(capRadius - 0.6, capTop),
      new THREE.Vector2(capRadius * 0.7, capTop + 0.05), new THREE.Vector2(0, capTop + 0.05),
    ]);
    add(cap, new THREE.MeshPhysicalMaterial({ color: accent, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.4 }), 1);
    height = capTop;
  }

  if (shape.kind === "ampoule") {
    // Colour band painted round the break point.
    const bandWidth = Math.max(0.9, heightMm * 0.014);
    const ring = band(shape.profile, shape.neck - bandWidth / 2, shape.neck + bandWidth / 2, 0.05);
    if (ring.length > 1) add(lathe(ring), new THREE.MeshStandardMaterial({ color: accent, roughness: 0.45, side: THREE.DoubleSide }), 1);
  }

  // Glass: back faces, then front faces, so it layers over the contents.
  const glass = glassMaterials(amber);
  const glassGeometry = lathe(shape.profile);
  add(glassGeometry, glass.back, 3);
  const front = new THREE.Mesh(glassGeometry, glass.front);
  front.renderOrder = 4;
  group.add(front);
  disposables.push(glass.front);

  // Label wrapped round the body, centred to face the camera.
  const room = shape.labelTo - shape.labelFrom;
  const labelCentre = shape.labelFrom + room / 2;
  if (label?.image) {
    const image = label.image as { width: number; height: number };
    const aspect = image.width / image.height || 1;
    const circumference = 2 * Math.PI * radius;
    const labelHeight = Math.min(room, (circumference * 0.985) / aspect);
    const arc = Math.min(Math.PI * 2 * 0.985, (labelHeight * aspect) / radius);
    const labelGeometry = new THREE.CylinderGeometry(radius + 0.06, radius + 0.06, labelHeight, segments * 2, 1, true, -arc / 2, arc);
    const labelMesh = add(labelGeometry, new THREE.MeshPhysicalMaterial({
      map: label,
      roughness: 0.5,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    }));
    // The paper side, seen through the glass from above or behind.
    const paper = new THREE.MeshStandardMaterial({ color: "#f3f1ec", roughness: 0.9, side: THREE.BackSide });
    labelMesh.add(new THREE.Mesh(labelGeometry, paper));
    disposables.push(paper);
    labelMesh.position.y = labelCentre;
  }

  // Soft contact shadow on the floor.
  const shadowMap = shadowTexture();
  const shadow = add(new THREE.PlaneGeometry(radius * 5, radius * 5), new THREE.MeshBasicMaterial({
    map: shadowMap, transparent: true, depthWrite: false,
  }), -1);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.02;
  disposables.push(shadowMap);

  return {
    group,
    height,
    radius,
    labelCentre,
    dispose: () => disposables.forEach(item => item.dispose()),
  };
}

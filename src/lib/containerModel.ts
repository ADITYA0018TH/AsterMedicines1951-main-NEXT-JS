import * as THREE from "three";
import { containerSize, defaultAccentColor, type ProductContainer } from "@/data/productContainers";

/**
 * Builds a 3D ampoule or vial in millimetres, standing on y = 0, with the
 * label texture wrapped around the body. The flat label's aspect ratio sets
 * how far it wraps: a label as wide as the circumference wraps all the way.
 *
 * Proportions follow ISO 8362-1 tubular vials (20 mm or 13 mm crimp finish)
 * and ISO 9187-1 one-point-cut ampoules.
 */

type Profile = THREE.Vector2[];
const segments = 128;
const v = (r: number, y: number) => new THREE.Vector2(Math.max(0, r), y);

function smooth(points: [number, number][], samples = 260): Profile {
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  return curve.getSpacedPoints(samples).map(point => v(point.x, point.y));
}

/** Glass with thickness: the outside going up, then the inside coming back down. */
function solidGlass(outside: Profile, inside: Profile): Profile {
  return [...outside, ...[...inside].reverse()];
}

/** The inside surface: the outside pushed in by the wall, over a thicker base. */
function insideOf(outside: Profile, wall: number, base: number, maxRadius = Infinity, from = base, to = Infinity): Profile {
  const inside = outside
    .filter(point => point.y >= from && point.y <= to)
    .map(point => v(Math.min(point.x - wall, maxRadius), point.y))
    .filter(point => point.x > 0.05);
  return [v(0, base), v((inside[0]?.x ?? 0) * 0.85, base), ...inside];
}

/** Liquid filling the inside up to a level, with a meniscus climbing the wall. */
function liquidProfile(inside: Profile, level: number): Profile {
  const below = inside.filter(point => point.y < level);
  if (below.length < 2) return [];
  const edge = below[below.length - 1].x - 0.03;
  const climb = Math.min(0.9, edge * 0.12);
  return [
    ...below.map(point => v(point.x - 0.03, point.y)),
    v(edge, level + climb),
    v(edge - climb * 0.6, level + climb * 0.35),
    v(edge - climb * 1.6, level + climb * 0.08),
    v(0, level),
  ];
}

function ampouleShape(radius: number, height: number) {
  const r = radius;
  const h = height;
  // Wide body for most of the height, short shoulder, break ring, then a
  // short round-topped head, like a real one-point-cut ampoule.
  const outside = smooth([
    [0, 0], [r * 0.7, 0], [r * 0.93, h * 0.004], [r, h * 0.022], [r, h * 0.3], [r, h * 0.575],
    [r * 0.97, h * 0.6], [r * 0.78, h * 0.632], [r * 0.6, h * 0.66], [r * 0.52, h * 0.685],
    [r * 0.58, h * 0.71], [r * 0.64, h * 0.75], [r * 0.63, h * 0.8], [r * 0.58, h * 0.87],
    [r * 0.5, h * 0.935], [r * 0.32, h * 0.98], [0, h],
  ], 300);
  const wall = Math.max(0.42, r * 0.07);
  const inside = insideOf(outside, wall, 0.7, Infinity, 0.7, h - 0.9);
  return {
    kind: "ampoule" as const,
    outside,
    inside,
    labelFrom: h * 0.05,
    labelTo: h * 0.56,
    level: h * 0.6,
    neck: h * 0.685,
    top: h,
  };
}

function vialShape(radius: number, height: number) {
  const r = radius;
  const h = height;
  // 20 mm crimp finish on 22 mm and wider vials, 13 mm on small ones.
  const big = r * 2 >= 21;
  const lip = big ? 10 : 6.5;
  const lipHeight = big ? 3.6 : 3;
  const neck = big ? 8.4 : 5.4;
  const lipBottom = h - lipHeight;
  const neckBottom = lipBottom - (big ? 2.2 : 1.8);
  const shoulder = (r - neck) * 1.55 + 1.2;
  const bodyTop = neckBottom - shoulder;

  const path = new THREE.Path();
  path.moveTo(0, 0);
  path.lineTo(r - 1.1, 0.05);
  path.quadraticCurveTo(r, 0.15, r, 1.3);
  path.lineTo(r, bodyTop);
  // Soft S-shaped shoulder into the neck.
  path.bezierCurveTo(r, bodyTop + shoulder * 0.55, neck, bodyTop + shoulder * 0.5, neck, neckBottom);
  path.lineTo(neck, lipBottom - 0.5);
  // Rounded crown (lip) the cap is crimped over.
  path.quadraticCurveTo(neck + 0.1, lipBottom, lip - 0.6, lipBottom + 0.05);
  path.quadraticCurveTo(lip, lipBottom + 0.15, lip, lipBottom + 1);
  path.lineTo(lip, h - 0.9);
  path.quadraticCurveTo(lip, h, lip - 0.9, h);
  const bore = neck - (big ? 2.2 : 1.6);
  path.lineTo(bore + 0.3, h);
  const outside = path.getSpacedPoints(300).map(point => v(point.x, point.y));
  // Glass meets the bore at the top; the inside runs down from there.
  const inside = insideOf(outside, 1, 1.6, bore, 1.6, h - 0.05);
  inside.push(v(bore, h - 0.05));

  return {
    kind: "vial" as const,
    outside,
    inside,
    lip,
    neck,
    bore,
    lipBottom,
    neckBottom,
    labelFrom: 2.4,
    labelTo: bodyTop - 2.2,
    bodyTop,
    level: bodyTop - 1,
    top: h,
  };
}

function backdrop() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 412;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(246, 148, 20, 246, 180, 420);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.55, "#f1f3f6");
  gradient.addColorStop(1, "#dfe3ea");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 512, 412);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function shadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, "rgba(20,28,45,0.55)");
  gradient.addColorStop(0.22, "rgba(20,28,45,0.32)");
  gradient.addColorStop(0.5, "rgba(20,28,45,0.1)");
  gradient.addColorStop(1, "rgba(20,28,45,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

/** Fine machining rings on the aluminium seal and grain on the flip-off cap. */
function bumpTexture(lines: number, strength: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 8;
  canvas.height = 256;
  const context = canvas.getContext("2d")!;
  for (let y = 0; y < 256; y++) {
    const shade = 128 + Math.sin((y / 256) * Math.PI * 2 * lines) * strength + (Math.random() - 0.5) * strength;
    context.fillStyle = `rgb(${shade},${shade},${shade})`;
    context.fillRect(0, y, 8, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export interface ContainerModel {
  group: THREE.Group;
  /** Overall height including the cap, in millimetres. */
  height: number;
  radius: number;
  /** Height of the label's centre. */
  labelCentre: number;
  /** Studio backdrop, so the glass refracts what is behind it. */
  background: THREE.Texture;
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

  const shape = container.kind === "ampoule" ? ampouleShape(radius, heightMm) : vialShape(radius, heightMm);
  let height = shape.top;

  // Real glass: refracts and tints what is behind it, with a thick base and walls.
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    metalness: 0,
    roughness: container.kind === "vial" ? 0.03 : 0,
    transmission: 1,
    thickness: container.kind === "vial" ? 1.2 : 1,
    ior: 1.5,
    attenuationColor: amber ? new THREE.Color("#9a4a0c") : new THREE.Color("#c6ddd8"),
    // Edges, where light crosses more glass, read slightly green-grey like real borosilicate.
    attenuationDistance: amber ? 3 : 14,
    specularIntensity: 0.8,
    envMapIntensity: 1,
    clearcoat: container.kind === "vial" ? 0.5 : 0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
  });
  add(lathe(solidGlass(shape.outside, shape.inside)), glass, 2);

  // Contents.
  const fill = container.fill ?? "liquid";
  if (fill === "powder") {
    const cakeTop = shape.labelFrom + (shape.labelTo - shape.labelFrom) * 0.32;
    const cake = shape.inside.filter(point => point.y <= cakeTop).map(point => v(point.x - 0.05, point.y));
    if (cake.length > 1) {
      const edge = cake[cake.length - 1].x;
      cake.push(v(edge * 0.9, cakeTop + 0.25), v(0, cakeTop + 0.35));
      add(lathe(cake), new THREE.MeshStandardMaterial({ color: "#f7f4ec", roughness: 0.95 }), 1);
    }
  } else if (fill === "liquid") {
    const liquid = liquidProfile(shape.inside, shape.level);
    if (liquid.length) {
      add(lathe(liquid), new THREE.MeshPhysicalMaterial({
        color: amber ? "#b8743a" : "#f4fbff",
        roughness: 0.02,
        transparent: true,
        opacity: amber ? 0.1 : 0.1,
        ior: 1.33,
        specularIntensity: 1,
        envMapIntensity: 1.4,
        depthWrite: false,
        side: THREE.DoubleSide,
      }), 3);
    }
  }

  if (shape.kind === "vial") {
    const { lip, bore, lipBottom, neckBottom } = shape;
    const top = shape.top;
    const big = lip >= 10;
    // Grey bromobutyl stopper: plug in the bore, flange on the lip.
    add(lathe([
      v(0, neckBottom + 0.4), v(bore - 0.15, neckBottom + 0.4), v(bore - 0.05, neckBottom + 1),
      v(bore - 0.05, top), v(lip - 0.3, top), v(lip - 0.3, top + 1.3), v(0, top + 1.3),
    ]), new THREE.MeshStandardMaterial({ color: "#4f545b", roughness: 0.75 }), 1);

    // Aluminium crimp seal: rolled under the lip, rounded over the top.
    const skirt = lip + 0.22;
    const sealTop = top + 1.55;
    const hole = big ? 5.6 : 3.6;
    const sealPath = new THREE.Path();
    sealPath.moveTo(shape.neck + 0.12, lipBottom - 0.7);
    sealPath.quadraticCurveTo(shape.neck + 0.2, lipBottom - 0.05, lip - 0.5, lipBottom + 0.05);
    sealPath.quadraticCurveTo(skirt, lipBottom, skirt, lipBottom + 0.9);
    sealPath.lineTo(skirt, sealTop - 0.75);
    sealPath.quadraticCurveTo(skirt, sealTop, skirt - 0.75, sealTop);
    sealPath.lineTo(hole, sealTop);
    sealPath.lineTo(hole, sealTop - 0.25);
    const rings = bumpTexture(70, 6);
    add(lathe(sealPath.getSpacedPoints(120).map(point => v(point.x, point.y))), new THREE.MeshStandardMaterial({
      color: "#d9dce1", metalness: 1, roughness: 0.3, bumpMap: rings, bumpScale: 0.06, side: THREE.DoubleSide,
    }), 1);
    disposables.push(rings);

    // Plastic flip-off button: a little narrower than the seal, gently domed, matte.
    const capRadius = skirt - 0.45;
    const capBottom = sealTop + 0.12;
    const capTop = capBottom + (big ? 2.5 : 2.1);
    const capPath = new THREE.Path();
    capPath.moveTo(hole + 0.4, capBottom);
    capPath.lineTo(capRadius - 0.35, capBottom);
    capPath.quadraticCurveTo(capRadius, capBottom, capRadius, capBottom + 0.35);
    capPath.lineTo(capRadius, capTop - 0.55);
    capPath.quadraticCurveTo(capRadius, capTop - 0.05, capRadius - 0.6, capTop);
    capPath.quadraticCurveTo(capRadius * 0.45, capTop + 0.32, 0, capTop + 0.34);
    const grain = bumpTexture(90, 5);
    add(lathe(capPath.getSpacedPoints(100).map(point => v(point.x, point.y))), new THREE.MeshPhysicalMaterial({
      color: accent, roughness: 0.55, sheen: 0.3, sheenRoughness: 0.6, bumpMap: grain, bumpScale: 0.05,
    }), 1);
    disposables.push(grain);
    height = capTop + 0.34;
  }

  if (shape.kind === "ampoule") {
    // Ceramic colour band printed round the break point.
    const bandWidth = Math.max(0.9, heightMm * 0.013);
    const ring = shape.outside
      .filter(point => Math.abs(point.y - shape.neck) <= bandWidth / 2)
      .map(point => v(point.x + 0.03, point.y));
    if (ring.length > 1) add(lathe(ring), new THREE.MeshStandardMaterial({ color: accent, roughness: 0.4 }), 1);
  }

  // Label wrapped round the body, centred to face the camera.
  const room = shape.labelTo - shape.labelFrom;
  const labelCentre = shape.labelFrom + room / 2;
  if (label?.image) {
    const image = label.image as { width: number; height: number };
    const aspect = image.width / image.height || 1;
    const circumference = 2 * Math.PI * radius;
    // Labels cover most of the body. A label too wide to wrap at that height is
    // allowed to shrink to three quarters of it, then squeezed to fit round once.
    const fullWrap = Math.PI * 2 * 0.97;
    const labelHeight = Math.max(room * 0.75, Math.min(room, (circumference * 0.97) / aspect));
    const arc = Math.min(fullWrap, (labelHeight * aspect) / radius);
    const labelGeometry = new THREE.CylinderGeometry(radius + 0.05, radius + 0.05, labelHeight, segments * 2, 1, true, -arc / 2, arc);
    // Matte printed paper, so the print reads clearly at every angle.
    const labelMesh = add(labelGeometry, new THREE.MeshStandardMaterial({
      map: label,
      roughness: 0.92,
      metalness: 0,
      envMapIntensity: 0.55,
    }));
    labelMesh.position.y = labelCentre;
    // The paper side, seen through the glass from behind.
    const paper = new THREE.MeshStandardMaterial({ color: "#efede7", roughness: 0.9, side: THREE.BackSide });
    labelMesh.add(new THREE.Mesh(labelGeometry, paper));
    disposables.push(paper);
  }

  // Soft contact shadow on the floor.
  const shadowMap = shadowTexture();
  const shadow = add(new THREE.PlaneGeometry(radius * 4.6, radius * 4.6), new THREE.MeshBasicMaterial({
    map: shadowMap, transparent: true, depthWrite: false,
  }), -1);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.02;
  disposables.push(shadowMap);

  const background = backdrop();
  disposables.push(background);

  return {
    group,
    height,
    radius,
    labelCentre,
    background,
    dispose: () => disposables.forEach(item => item.dispose()),
  };
}

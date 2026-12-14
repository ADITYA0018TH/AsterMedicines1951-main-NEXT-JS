import * as THREE from "three";
import { containerSize, defaultAccentColor, type ProductContainer } from "@/data/productContainers";
import { createFluid, type Fluid } from "@/lib/containerFluid";

/**
 * Builds a 3D ampoule or vial in millimetres, standing on y = 0, with the
 * label texture wrapped around the body. The flat label's aspect ratio sets
 * how far it wraps: a label as wide as the circumference wraps all the way.
 * When the real printed size is known, that is used instead.
 *
 * Proportions follow ISO 8362-1 tubular vials (20 mm or 13 mm crimp finish)
 * and ISO 9187-1 one-point-cut ampoules.
 */

type Profile = THREE.Vector2[];
const defaultSegments = 128;
const v = (r: number, y: number) => new THREE.Vector2(Math.max(0, r), y);

function smooth(points: [number, number][], samples = 260): Profile {
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  return curve.getSpacedPoints(samples).map(point => v(point.x, point.y));
}

/** The inside surface: the outside pushed in by the wall, over a thicker base. */
function insideOf(outside: Profile, wall: number, base: number, maxRadius = Infinity, from = base, to = Infinity): Profile {
  const inside = outside
    .filter(point => point.y >= from && point.y <= to)
    .map(point => v(Math.min(point.x - wall, maxRadius), point.y))
    .filter(point => point.x > 0.05);
  return [v(0, base), v((inside[0]?.x ?? 0) * 0.85, base), ...inside];
}

function ampouleShape(radius: number, height: number) {
  const r = radius;
  const h = height;
  // One-point-cut ampoule with a short, wide head: a straight body, a soft
  // rounded shoulder into a slight waist, the break ring, then a bullet-shaped
  // head about two thirds the body's width that tapers gently to a round tip.
  // The head and shoulder are sized from the body's width, as on real
  // ampoules, so a taller ampoule gets a longer body, not a longer head.
  const neckY = h - r * 2.5;
  const waistY = neckY - r * 0.32;
  const bodyTop = waistY - r * 0.9;
  const neckR = r * 0.6;
  const rise = waistY - bodyTop;
  const at = (fraction: number) => neckY + (h - neckY) * fraction;
  const shoulder = new THREE.CubicBezierCurve(
    v(r, bodyTop), v(r, bodyTop + rise * 0.55), v(r * 0.55, waistY - rise * 0.5), v(r * 0.55, waistY)
  ).getPoints(14).map(point => [point.x, point.y] as [number, number]);
  const outside = smooth([
    [0, 0], [r * 0.7, 0], [r * 0.93, h * 0.004], [r, h * 0.022], [r, bodyTop * 0.5], [r, bodyTop - r * 0.3],
    ...shoulder,
    [r * 0.56, waistY + r * 0.12], [neckR, neckY - r * 0.04], [r * 0.67, at(0.06)], [r * 0.65, at(0.25)], [r * 0.61, at(0.5)],
    [r * 0.56, at(0.72)], [r * 0.47, at(0.88)], [r * 0.28, at(0.975)], [0, h],
  ], 420);
  const wall = Math.max(0.42, r * 0.07);
  const inside = insideOf(outside, wall, 0.7, Infinity, 0.7, h - 0.9);
  return {
    kind: "ampoule" as const,
    outside,
    inside,
    labelFrom: h * 0.05,
    labelTo: bodyTop - r * 0.15,
    level: bodyTop + rise * 0.2,
    floor: 0.7,
    ceiling: h - 0.9,
    neck: neckY,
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
  // Inside: 1 mm walls over a thicker base, narrowing to the bore through the neck.
  const inside = insideOf(outside, 1, 1.6, Infinity, 1.6, neckBottom - 0.5)
    .map(point => (point.y > bodyTop ? v(Math.max(point.x, bore), point.y) : point));
  inside.push(v(bore, neckBottom), v(bore, h - 0.05));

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
    level: bodyTop + shoulder * 0.25,
    floor: 1.6,
    ceiling: neckBottom + 0.4,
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

/**
 * Height map for the top of a flip-off cap: "FLIP OFF" moulded along the far
 * edge and a ring in the middle, raised in the same plastic.
 */
function capTopTexture() {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#000";
  context.fillRect(0, 0, size, size);
  const centre = size / 2;
  // Soft edges, like moulded plastic (shadowBlur works in every browser).
  context.shadowColor = "#fff";
  context.shadowBlur = size * 0.006;
  context.fillStyle = "#fff";
  context.strokeStyle = "#fff";
  context.lineWidth = size * 0.022;
  context.beginPath();
  context.arc(centre, centre, size * 0.16, 0, Math.PI * 2);
  context.stroke();
  const text = "FLIP OFF";
  const radius = size * 0.325;
  const spread = 1.95; // radians the lettering spans
  context.font = `700 ${Math.round(size * 0.125)}px Arial, Helvetica, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  [...text].forEach((letter, index) => {
    const angle = -Math.PI / 2 - spread / 2 + (spread * (index + 0.5)) / text.length;
    context.save();
    context.translate(centre + Math.cos(angle) * radius, centre + Math.sin(angle) * radius);
    context.rotate(angle + Math.PI / 2);
    context.fillText(letter, 0, 0);
    context.restore();
  });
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
  /** Soft contact shadow texture for the floor under the container. */
  shadow: THREE.Texture;
  fluid: Fluid | null;
  /** The glass, which the scene gives its own reflections. */
  glass: THREE.MeshPhysicalMaterial;
  dispose(): void;
}

/**
 * detail lowers the mesh density for export (AR): segments round the axis, and
 * profileStep keeps every nth point of each profile.
 */
export function buildContainerModel(
  container: ProductContainer,
  label: THREE.Texture | null,
  detail: { segments?: number; profileStep?: number } = {}
): ContainerModel {
  const segments = detail.segments ?? defaultSegments;
  const step = Math.max(1, Math.round(detail.profileStep ?? 1));
  const size = containerSize(container);
  const { diameterMm } = size;
  // Real ampoules can be over six times as tall as they are wide, which looks
  // like a thin stick on screen; draw them no taller than the stout product
  // photos customers know. The caption still shows the real size.
  const heightMm = container.kind === "ampoule" ? Math.min(size.heightMm, diameterMm * 4.7) : size.heightMm;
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
  const lathe = (profile: Profile) => new THREE.LatheGeometry(
    step === 1 ? profile : profile.filter((_, i) => i % step === 0 || i === profile.length - 1),
    segments
  );

  const shape = container.kind === "ampoule" ? ampouleShape(radius, heightMm) : vialShape(radius, heightMm);
  let height = shape.top;

  // Real glass: refracts and tints what is behind it, with a thick base and walls.
  const glass = new THREE.MeshPhysicalMaterial({
    // Clear ampoule glass seen against a white page reads as a faint cool grey,
    // as in product photos; untinted it disappears into the background.
    color: container.kind === "ampoule" && !amber ? "#eceef2" : "#ffffff",
    metalness: 0,
    roughness: 0,
    transmission: 1,
    thickness: container.kind === "vial" ? 1.2 : 0.8,
    ior: 1.5,
    attenuationColor: amber ? new THREE.Color("#a4560f") : new THREE.Color("#dcebe6"),
    attenuationDistance: amber ? 1.4 : 30,
    specularIntensity: 1,
    envMapIntensity: 1,
    clearcoat: container.kind === "vial" ? 0.5 : 0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
  });
  // What shows through glass is already the finished picture, so tone mapping
  // it again would grey the white background seen through it, like frosting.
  glass.toneMapped = false;
  if (shape.kind === "ampoule") {
    // Thin ampoule glass looks clear face-on and greyer where it turns away,
    // which outlines the head and neck the way photographed ampoules look.
    glass.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `float edgeFacing = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
        outgoingLight *= mix(1.0, 0.72, smoothstep(0.25, 0.95, edgeFacing));
        #include <opaque_fragment>`
      );
    };
  }
  // A vial shows only its outer surface: its inside wall, seen through the
  // front, reads as a second bottle. An ampoule's thin walls show as the fine
  // double lines along its edges that make it read as glass.
  add(lathe(shape.kind === "ampoule" ? [...shape.outside, ...[...shape.inside].reverse()] : shape.outside), glass, 2);

  // Contents that stay level with gravity and slosh when the container turns.
  const fill = container.fill ?? "liquid";
  let fluid: Fluid | null = null;
  if (fill !== "empty") {
    fluid = createFluid({
      inside: shape.inside,
      floor: shape.floor,
      ceiling: shape.ceiling,
      level: fill === "powder" ? shape.labelFrom + (shape.labelTo - shape.labelFrom) * 0.3 : shape.level,
      powder: fill === "powder",
      amber,
      segments,
    });
    group.add(fluid.mesh);
    disposables.push(fluid);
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

    // Plastic flip-off button: wider than the aluminium seal so it overhangs
    // it slightly all round, as on real vials. Flat top inside a raised,
    // rounded rim, with "FLIP OFF" and a centre ring moulded in.
    const capRadius = skirt + (big ? 0.9 : 0.6);
    const capBottom = sealTop + 0.03;
    const capTop = capBottom + (big ? 2.9 : 2.4);
    const rim = big ? 0.9 : 0.65;
    const recess = 0.12;
    const capPath = new THREE.Path();
    capPath.moveTo(hole + 0.4, capBottom);
    capPath.lineTo(capRadius - 0.35, capBottom);
    capPath.quadraticCurveTo(capRadius, capBottom, capRadius, capBottom + 0.35);
    capPath.lineTo(capRadius, capTop - 0.45);
    capPath.quadraticCurveTo(capRadius, capTop, capRadius - 0.45, capTop);
    capPath.quadraticCurveTo(capRadius - rim + 0.1, capTop, capRadius - rim, capTop - recess);
    const plastic = { color: accent, roughness: 0.5, sheen: 0.3, sheenRoughness: 0.6 };
    const grain = bumpTexture(90, 5);
    add(lathe(capPath.getSpacedPoints(100).map(point => v(point.x, point.y))), new THREE.MeshPhysicalMaterial({
      ...plastic, bumpMap: grain, bumpScale: 0.05,
    }), 1);
    const moulding = capTopTexture();
    const capFace = add(new THREE.CircleGeometry(capRadius - rim + 0.02, segments), new THREE.MeshPhysicalMaterial({
      ...plastic, bumpMap: moulding, bumpScale: big ? 4 : 3,
    }), 1);
    capFace.rotation.x = -Math.PI / 2;
    capFace.position.y = capTop - recess;
    disposables.push(grain, moulding);
    height = capTop;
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
    const circumference = 2 * Math.PI * (radius + 0.05);
    const fullWrap = Math.PI * 2;
    let labelHeight: number;
    let arc: number;
    const printedWidth = container.labelWidthMm ?? (container.labelHeightMm ? container.labelHeightMm * aspect : undefined);
    const printedHeight = container.labelHeightMm ?? (container.labelWidthMm ? container.labelWidthMm / aspect : undefined);
    if (printedWidth && printedHeight) {
      // The real printed size: wrap exactly that far round and that tall. Any
      // part that would overlap itself or run off the body is cut off evenly,
      // so the artwork keeps its true scale.
      labelHeight = Math.min(printedHeight, room);
      arc = Math.min(fullWrap, printedWidth / (radius + 0.05));
      label.repeat.set(Math.min(1, circumference / printedWidth), labelHeight / printedHeight);
      label.offset.set((1 - label.repeat.x) / 2, (1 - label.repeat.y) / 2);
    } else {
      // No printed size: labels cover most of the body. A label too wide to wrap
      // at that height may shrink to three quarters of it, then is squeezed to
      // fit round once.
      labelHeight = Math.max(room * 0.75, Math.min(room, circumference / aspect));
      const wanted = (labelHeight * aspect) / radius;
      // Close a small gap rather than show a strip of bare glass at the seam.
      arc = wanted >= fullWrap * 0.8 ? fullWrap : Math.min(fullWrap, wanted);
    }
    const labelGeometry = new THREE.CylinderGeometry(radius + 0.05, radius + 0.05, labelHeight, segments * 2, 1, true, -arc / 2, arc);
    // Matte printed paper, so the print reads clearly at every angle.
    const labelMesh = add(labelGeometry, new THREE.MeshStandardMaterial({
      map: label,
      roughness: 0.92,
      metalness: 0,
      envMapIntensity: 0.55,
      // A little of the print's own colour, so the sides turning away from
      // the lights don't fall into grey shadow.
      emissive: "#ffffff",
      emissiveMap: label,
      emissiveIntensity: 0.3,
    }));
    labelMesh.position.y = labelCentre;
    // The paper side, seen through the glass from behind.
    const paper = new THREE.MeshStandardMaterial({ color: "#f8f7f3", roughness: 0.9, side: THREE.BackSide });
    labelMesh.add(new THREE.Mesh(labelGeometry, paper));
    disposables.push(paper);
  }

  const background = backdrop();
  const shadow = shadowTexture();
  disposables.push(background, shadow);

  return {
    group,
    height,
    radius,
    labelCentre,
    background,
    shadow,
    fluid,
    glass,
    dispose: () => disposables.forEach(item => item.dispose()),
  };
}

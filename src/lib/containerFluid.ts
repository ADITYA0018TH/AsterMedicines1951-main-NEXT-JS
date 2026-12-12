import * as THREE from "three";

/**
 * Liquid or loose powder inside an ampoule or vial that stays level with
 * gravity as the container turns. The contents fill the cavity and a shader
 * cuts them off at a plane; the plane's height keeps the volume constant at any
 * tilt, and its normal follows gravity on a damped spring, so the surface lags,
 * wobbles and settles like a real fill.
 */

type Profile = THREE.Vector2[];

export interface Fluid {
  mesh: THREE.Mesh;
  /** upLocal: world up in the container's own frame. spin: turning speed round the container's axis, rad/s. */
  update(dt: number, upLocal: THREE.Vector3, spin: number): void;
  /** A plain mesh of the contents standing upright, for export to AR, where custom shaders don't carry over. */
  staticMesh(): THREE.Mesh;
  dispose(): void;
}

function radiusAt(profile: Profile, y: number) {
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1];
    const b = profile[i];
    if ((y >= a.y && y <= b.y) || (y <= a.y && y >= b.y)) {
      const t = b.y === a.y ? 0 : (y - a.y) / (b.y - a.y);
      return a.x + (b.x - a.x) * t;
    }
  }
  return 0;
}

/**
 * For tilts from 0° to 180°, the plane offset along the up direction that
 * leaves the given fraction of the cavity below it.
 */
function levelTable(cavity: Profile, floor: number, ceiling: number, fraction: number) {
  const cells: { y: number; r: number; phi: number; weight: number }[] = [];
  const slices = 72;
  const rings = 10;
  const sectors = 24;
  const dy = (ceiling - floor) / slices;
  for (let i = 0; i < slices; i++) {
    const y = floor + (i + 0.5) * dy;
    const outer = radiusAt(cavity, y);
    if (outer <= 0) continue;
    for (let j = 0; j < rings; j++) {
      const r0 = (outer * j) / rings;
      const r1 = (outer * (j + 1)) / rings;
      const area = (Math.PI * (r1 * r1 - r0 * r0)) / sectors;
      for (let k = 0; k < sectors; k++) {
        cells.push({ y, r: (r0 + r1) / 2, phi: ((k + 0.5) / sectors) * Math.PI * 2, weight: area * dy });
      }
    }
  }
  const total = cells.reduce((sum, cell) => sum + cell.weight, 0);
  const table: number[] = [];
  for (let degree = 0; degree <= 180; degree += 2) {
    const theta = THREE.MathUtils.degToRad(degree);
    const up = new THREE.Vector3(Math.sin(theta), Math.cos(theta), 0);
    const heights = cells
      .map(cell => ({ h: cell.r * Math.cos(cell.phi) * up.x + cell.y * up.y, w: cell.weight }))
      .sort((a, b) => a.h - b.h);
    let filled = 0;
    let offset = heights[heights.length - 1]?.h ?? 0;
    for (const cell of heights) {
      filled += cell.w;
      if (filled >= total * fraction) {
        offset = cell.h;
        break;
      }
    }
    table.push(offset);
  }
  return { table, total };
}

export function volumeBelow(cavity: Profile, floor: number, level: number) {
  let volume = 0;
  const steps = 200;
  const dy = (level - floor) / steps;
  for (let i = 0; i < steps; i++) {
    const r = radiusAt(cavity, floor + (i + 0.5) * dy);
    volume += Math.PI * r * r * dy;
  }
  return volume;
}

export function createFluid(options: {
  /** Inside surface of the glass, bottom to top. */
  inside: Profile;
  floor: number;
  /** Where the cavity ends: the stopper on a vial, the tip on an ampoule. */
  ceiling: number;
  /** Fill line when the container stands upright. */
  level: number;
  powder: boolean;
  amber: boolean;
  segments: number;
}): Fluid {
  const { inside, floor, ceiling, level, powder, amber } = options;
  const cavity = inside
    .filter(point => point.y >= floor && point.y <= ceiling)
    .map(point => new THREE.Vector2(Math.max(0, point.x - 0.04), point.y));
  const last = cavity[cavity.length - 1];
  const profile = [new THREE.Vector2(0, floor), ...cavity, new THREE.Vector2(last ? last.x * 0.6 : 0, ceiling), new THREE.Vector2(0, ceiling)];
  const fraction = Math.min(0.97, volumeBelow(profile, floor, level) / volumeBelow(profile, floor, ceiling));
  const { table } = levelTable(profile, floor, ceiling, fraction);

  const geometry = new THREE.LatheGeometry(profile, options.segments);
  const uniforms = {
    uPlaneNormal: { value: new THREE.Vector3(0, 1, 0) },
    uPlaneOffset: { value: level },
    uSurface: { value: new THREE.Color(powder ? "#e9e4d6" : amber ? "#e0a466" : "#eaf6ff") },
    uSurfaceAlpha: { value: powder ? 1 : amber ? 0.6 : 0.55 },
    // A soft bright meniscus where the surface meets the glass, as light catches it.
    uLine: { value: new THREE.Color(amber ? "#f6d2a2" : "#ffffff") },
    uLineAlpha: { value: powder ? 0 : 0.35 },
  };
  const material = powder
    ? new THREE.MeshStandardMaterial({ color: "#f6f2e8", roughness: 0.95, side: THREE.DoubleSide })
    : new THREE.MeshPhysicalMaterial({
      color: amber ? "#c98645" : "#bfe0f4",
      roughness: 0.05,
      transparent: true,
      opacity: amber ? 0.34 : 0.32,
      specularIntensity: 1,
      envMapIntensity: 1.5,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFluidLocal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFluidLocal = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vFluidLocal;
        uniform vec3 uPlaneNormal;
        uniform float uPlaneOffset;
        uniform vec3 uSurface;
        uniform float uSurfaceAlpha;
        uniform vec3 uLine;
        uniform float uLineAlpha;`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        if (dot(vFluidLocal, uPlaneNormal) > uPlaneOffset) discard;`)
      // Inside faces seen through the cut are drawn as the flat top surface.
      .replace("#include <color_fragment>", `#include <color_fragment>
        if (!gl_FrontFacing) diffuseColor = vec4(uSurface, uSurfaceAlpha);
        else if (uLineAlpha > 0.0) {
          float meniscus = 1.0 - smoothstep(0.0, 0.3, uPlaneOffset - dot(vFluidLocal, uPlaneNormal));
          diffuseColor = mix(diffuseColor, vec4(uLine, diffuseColor.a + uLineAlpha), meniscus * uLineAlpha);
        }`);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 3;

  // Spring state: the surface normal and how fast it is swinging.
  const normal = new THREE.Vector3(0, 1, 0);
  const velocity = new THREE.Vector3();
  const stiffness = powder ? 30 : 60;
  const damping = powder ? 14 : 4.2;
  const target = new THREE.Vector3();
  const swirl = new THREE.Vector3();
  const axis = new THREE.Vector3(0, 1, 0);

  return {
    mesh,
    update(dt, upLocal, spin) {
      const step = Math.min(dt, 1 / 30);
      target.copy(upLocal).normalize();
      // Spinning round the axis throws the liquid outward a little.
      if (!powder && Math.abs(spin) > 0.01) {
        swirl.crossVectors(axis, target).normalize();
        if (swirl.lengthSq() < 1e-4) swirl.set(1, 0, 0);
        velocity.addScaledVector(swirl, spin * step * 0.9);
      }
      velocity.addScaledVector(target.clone().sub(normal), stiffness * step);
      velocity.multiplyScalar(Math.exp(-damping * step));
      normal.addScaledVector(velocity, step).normalize();

      const tilt = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(normal.y, -1, 1)));
      const index = tilt / 2;
      const low = Math.floor(index);
      const high = Math.min(table.length - 1, low + 1);
      const offset = THREE.MathUtils.lerp(table[low], table[high], index - low);
      uniforms.uPlaneNormal.value.copy(normal);
      uniforms.uPlaneOffset.value = offset;
    },
    staticMesh() {
      const top = table[0] ?? level;
      const cut: THREE.Vector2[] = [];
      for (let i = 0; i < profile.length; i++) {
        const point = profile[i];
        if (point.y <= top) {
          cut.push(point.clone());
          continue;
        }
        const below = profile[i - 1];
        if (below) cut.push(new THREE.Vector2(below.x + ((point.x - below.x) * (top - below.y)) / (point.y - below.y), top));
        break;
      }
      cut.push(new THREE.Vector2(0, top));
      return new THREE.Mesh(
        new THREE.LatheGeometry(cut, options.segments),
        new THREE.MeshStandardMaterial(powder
          ? { color: "#f1ece0", roughness: 0.95 }
          : { color: amber ? "#d39352" : "#cfe8f7", roughness: 0.05, transparent: true, opacity: 0.4, depthWrite: false })
      );
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

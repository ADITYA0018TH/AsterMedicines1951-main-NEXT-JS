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
  /**
   * upLocal: world up in the container's own frame. spin: turning speed round
   * the container's axis, rad/s. eyeLocal: the camera in the container's frame.
   */
  update(dt: number, upLocal: THREE.Vector3, spin: number, eyeLocal?: THREE.Vector3): void;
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

  // The cavity's radius up its height, so the shader can tell where the cut
  // surface lies inside the glass.
  const samples = 256;
  const maxRadius = Math.max(...profile.map(point => point.x)) || 1;
  const radii = new Uint8Array(samples * 4);
  for (let i = 0; i < samples; i++) {
    const y = floor + ((i + 0.5) / samples) * (ceiling - floor);
    radii[i * 4] = Math.round((radiusAt(cavity, y) / maxRadius) * 255);
    radii[i * 4 + 3] = 255;
  }
  const radiusTexture = new THREE.DataTexture(radii, samples, 1);
  radiusTexture.magFilter = THREE.LinearFilter;
  radiusTexture.minFilter = THREE.LinearFilter;
  radiusTexture.needsUpdate = true;

  const uniforms = {
    uPlaneNormal: { value: new THREE.Vector3(0, 1, 0) },
    uPlaneOffset: { value: level },
    uEye: { value: new THREE.Vector3(0, level + 200, 1000) },
    uRadius: { value: radiusTexture },
    uRadiusScale: { value: maxRadius },
    uSpan: { value: new THREE.Vector2(floor, ceiling) },
    // The free surface, seen from above: it mirrors the bright studio.
    uSurface: { value: new THREE.Color(powder ? "#ece7da" : amber ? "#f0b26a" : "#f7fbfd") },
    uSurfaceAlpha: { value: powder ? 1 : amber ? 0.75 : 0.5 },
    // The meniscus: liquid creeping up the glass shows as a thin darker line.
    uLine: { value: new THREE.Color(amber ? "#7a3d08" : "#8d9aa3") },
    uLineAlpha: { value: powder ? 0 : 0.55 },
    // Through a liquid-filled tube the edges look darker, like a lens.
    uEdge: { value: new THREE.Color(amber ? "#6b3006" : "#55636c") },
    uEdgeStrength: { value: powder ? 0 : amber ? 0.75 : 0.7 },
  };
  const material = powder
    ? new THREE.MeshStandardMaterial({ color: "#f6f2e8", roughness: 0.95, side: THREE.DoubleSide })
    : new THREE.MeshPhysicalMaterial({
      color: amber ? "#d0892f" : "#d9e6ec",
      roughness: 0.04,
      transparent: true,
      opacity: amber ? 0.5 : 0.18,
      specularIntensity: 0.6,
      envMapIntensity: 0.6,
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
        uniform vec3 uEye;
        uniform sampler2D uRadius;
        uniform float uRadiusScale;
        uniform vec2 uSpan;
        uniform vec3 uSurface;
        uniform float uSurfaceAlpha;
        uniform vec3 uLine;
        uniform float uLineAlpha;
        uniform vec3 uEdge;
        uniform float uEdgeStrength;
        float cavityRadius(float y) {
          float t = (y - uSpan.x) / (uSpan.y - uSpan.x);
          if (t <= 0.0 || t >= 1.0) return 0.0;
          return texture2D(uRadius, vec2(t, 0.5)).r * uRadiusScale;
        }`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        float height = dot(vFluidLocal, uPlaneNormal);
        if (height > uPlaneOffset) discard;
        bool throughSurface = false;
        float rimDistance = 1e3;
        if (!gl_FrontFacing) {
          // An inside face is only seen as the top surface when the line of
          // sight reaches it through the cut; otherwise the front of the
          // liquid already covers it.
          vec3 toEye = normalize(uEye - vFluidLocal);
          float rise = dot(toEye, uPlaneNormal);
          if (rise > 1e-4) {
            vec3 hit = vFluidLocal + toEye * ((uPlaneOffset - height) / rise);
            float edge = cavityRadius(hit.y) - length(hit.xz);
            throughSurface = edge > 0.0;
            rimDistance = edge;
          }
          if (!throughSurface) discard;
        }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        if (throughSurface) {
          diffuseColor = vec4(uSurface, uSurfaceAlpha);
          // The meniscus: a thin line round the rim of the surface.
          float line = 1.0 - smoothstep(0.0, 0.35, rimDistance);
          diffuseColor = mix(diffuseColor, vec4(uLine, max(diffuseColor.a, uLineAlpha)), line * uLineAlpha);
        } else if (uLineAlpha > 0.0) {
          // Where the surface meets the glass, seen from the side.
          float line = 1.0 - smoothstep(0.0, 0.25, uPlaneOffset - height);
          diffuseColor = mix(diffuseColor, vec4(uLine, uLineAlpha), line * uLineAlpha);
        }`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        if (!throughSurface && uEdgeStrength > 0.0) {
          float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
          float edge = pow(1.0 - facing, 2.0);
          gl_FragColor = mix(gl_FragColor, vec4(uEdge, 1.0), edge * uEdgeStrength);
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
    update(dt, upLocal, spin, eyeLocal) {
      if (eyeLocal) uniforms.uEye.value.copy(eyeLocal);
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
      radiusTexture.dispose();
    },
  };
}

/**
 * The live background behind the 3D product viewers: a studio with a pool of
 * rippling liquid, and drops that rise out of it and drift behind the product.
 *
 * Everything is traced in one fragment shader, so the carton viewer can draw it
 * on a small WebGL canvas without loading three.js, while the ampoule viewer
 * draws the same picture inside its own scene for the glass to refract.
 */

const dropCount = 9;
const rippleCount = 5;
const dropLifeS = 26;
const surfacedAt = 0.12;

type Uniform = "uResolution" | "uTime" | "uDark" | "uDrops" | "uRipples";
export const backdropUniforms: Uniform[] = ["uResolution", "uTime", "uDark", "uDrops", "uRipples"];

export const backdropFragment = /* glsl */ `
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform float uDark;
uniform vec4 uDrops[${dropCount}];   // centre, radius
uniform vec4 uRipples[${rippleCount}]; // x, z, age in seconds, strength

const vec3 eye = vec3(0.0, 1.55, 7.0);
const vec3 poolCentre = vec3(0.0, 0.0, 0.6);

// Studio light around the product: brightest straight behind it.
vec3 studio(vec3 d) {
  float up = d.y;
  float centre = exp(-dot(d.xy * vec2(1.7, 2.1), d.xy * vec2(1.7, 2.1)) * 2.2);
  float drift = sin(d.x * 5.0 + uTime * 0.23 + sin(d.y * 6.0 - uTime * 0.17) * 1.3);
  float veil = smoothstep(-0.2, 1.0, drift) * smoothstep(-0.05, 0.35, up);
  vec3 day = mix(vec3(0.70, 0.84, 0.94), vec3(0.56, 0.72, 0.91), smoothstep(0.0, 0.6, up));
  day = mix(day, vec3(0.66, 0.90, 0.91), veil * 0.6);
  day = mix(day, vec3(0.985, 0.995, 1.0), centre * 0.92);
  vec3 night = mix(vec3(0.07, 0.13, 0.42), vec3(0.025, 0.035, 0.18), smoothstep(0.0, 0.5, up));
  night = mix(night, vec3(0.05, 0.32, 0.46), veil * 0.5);
  night = mix(night, vec3(0.32, 0.48, 0.82), centre * 0.75);
  return mix(day, night, uDark);
}

float surface(vec2 p) {
  float h = 0.010 * sin(p.x * 1.7 + p.y * 1.1 + uTime * 0.8);
  h += 0.008 * sin(p.x * -1.2 + p.y * 2.3 + uTime * 0.6);
  // Slow rings that keep spreading from under the product.
  float d = length((p - poolCentre.xz) * vec2(1.0, 1.15));
  h += 0.020 * sin(d * 5.5 - uTime * 1.9) * exp(-d * 0.42) * smoothstep(0.0, 0.9, d);
  for (int i = 0; i < ${rippleCount}; i++) {
    vec4 r = uRipples[i];
    float away = length(p - r.xy) - r.z * 1.5;
    h += r.w * 0.05 * sin(away * 9.0) * exp(-away * away * 3.5) * exp(-r.z * 0.9);
  }
  return h;
}

vec3 tint(int i) {
  if (i == 1 || i == 6) return vec3(0.996, 0.776, 0.0);
  if (i == 3) return mix(vec3(0.10, 0.13, 0.62), vec3(0.36, 0.46, 1.0), uDark);
  return mix(vec3(0.42, 0.80, 0.86), vec3(0.36, 0.78, 0.90), uDark);
}

// Paints the drops a ray meets over what lies behind them. Edges soften with
// distance from the product, like a photo with a shallow depth of field.
vec3 drops(vec3 from, vec3 d, float reach, vec3 behind, float haze) {
  vec3 colour = behind;
  for (int i = 0; i < ${dropCount}; i++) {
    vec4 drop = uDrops[i];
    if (drop.w < 0.001) continue;
    vec3 to = drop.xyz - from;
    float along = dot(to, d);
    if (along < 0.0 || along > reach) continue;
    float off = length(to - d * along);
    float blur = 0.012 + 0.030 * abs(drop.z - 0.6) + haze * drop.w;
    float cover = 1.0 - smoothstep(drop.w - blur, drop.w + blur, off);
    if (cover <= 0.0) continue;
    float q = min(off / drop.w, 1.0);
    float bulge = sqrt(max(0.0, 1.0 - q * q));
    vec3 n = normalize((to - d * along) / -drop.w - d * bulge);
    vec3 body = tint(i);
    // A drop is a tiny lens: it shows the studio upside down.
    vec3 through = studio(normalize(vec3(-n.x * 0.9, -n.y * 0.9, -1.0)));
    vec3 glass = through * mix(vec3(1.0), body, 0.62) + body * uDark * 0.22;
    glass = mix(glass, body * mix(0.55, 0.9, uDark), pow(q, 3.0) * 0.55);
    float glow = pow(max(dot(n, normalize(vec3(0.35, -0.85, 0.25))), 0.0), 2.0);
    glass += body * glow * 0.35;
    float glint = smoothstep(0.93, 0.985, dot(n, normalize(vec3(-0.5, 0.62, 0.6))));
    glass += glint * 0.85 * (1.0 - haze * 2.5);
    colour = mix(colour, glass, cover * (0.94 - haze));
  }
  return colour;
}

vec3 backdrop() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
  vec3 d = normalize(vec3(p.x * 0.36, p.y * 0.36 - 0.075, -1.0));
  vec3 sky = studio(d);
  if (d.y > -0.004) return drops(eye, d, 1000.0, sky, 0.0);

  float reach = -eye.y / d.y;
  vec3 at = eye + d * reach;
  float e = 0.02 + reach * 0.003;
  float h = surface(at.xz);
  vec3 n = normalize(vec3(h - surface(at.xz + vec2(e, 0.0)), e, h - surface(at.xz + vec2(0.0, e))));
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), smoothstep(8.0, 26.0, reach)));
  vec3 bounce = reflect(d, n);
  bounce.y = abs(bounce.y);
  // Mirrored drops use a calmer surface, or the ripples tear them into shards.
  vec3 calm = reflect(d, normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.22)));
  vec3 mirrored = drops(at, calm, 1000.0, studio(bounce), 0.4);
  float fresnel = 0.22 + 0.78 * pow(1.0 - max(dot(-d, n), 0.0), 3.0);
  vec3 deep = mix(vec3(0.33, 0.62, 0.80), vec3(0.015, 0.04, 0.22), uDark);
  vec3 lit = mix(vec3(0.64, 0.86, 0.92), vec3(0.04, 0.24, 0.42), uDark);
  float slope = n.x * 0.6 - n.z;
  vec3 water = mix(deep, lit, clamp(0.55 + slope * 3.2, 0.0, 1.0));
  vec3 colour = mix(water, mirrored, fresnel);
  float shine = pow(max(dot(bounce, normalize(vec3(-0.25, 0.42, -1.0))), 0.0), 90.0);
  colour += shine * mix(0.30, 0.45, uDark);
  colour = mix(colour, sky, smoothstep(12.0, 60.0, reach));
  return drops(eye, d, reach, colour, 0.0);
}

void main() {
  vec3 colour = clamp(backdrop(), 0.0, 1.0);
  // A little grain stops the soft gradients from banding.
  colour += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
#ifdef LINEAR_OUTPUT
  colour = pow(max(colour, 0.0), vec3(2.2));
#endif
  gl_FragColor = vec4(colour, 1.0);
}
`;

/** Where each drop surfaces, how big it is, and how far into its life it starts. */
const dropPaths = [
  { x: -2.5, z: -0.6, radius: 0.3, start: 0.42 },
  { x: 2.45, z: -0.9, radius: 0.24, start: 0.3 },
  { x: 1.9, z: 1.2, radius: 0.13, start: 0.62 },
  { x: -1.75, z: -2.6, radius: 0.3, start: 0.74 },
  { x: 3.3, z: -3.4, radius: 0.46, start: 0.6 },
  { x: -3.9, z: -4.2, radius: 0.5, start: 0.16 },
  { x: -1.5, z: 1.4, radius: 0.1, start: 0.26 },
  { x: 0.7, z: -4.6, radius: 0.34, start: 0.88 },
  { x: 2.0, z: -1.8, radius: 0.17, start: 0.05 },
];

export interface BackdropState {
  readonly drops: Float32Array;
  readonly ripples: Float32Array;
  readonly time: number;
  readonly dark: number;
  advance(seconds: number): void;
  setDark(dark: boolean): void;
  ripple(x: number, z: number, strength: number): void;
}

/** The moving parts of the backdrop, kept apart from how they are drawn. */
export function createBackdropState(): BackdropState {
  const drops = new Float32Array(dropCount * 4);
  const ripples = new Float32Array(rippleCount * 4);
  let time = 0;
  let dark = 0;
  let nextRipple = 0;
  const lives = dropPaths.map(path => path.start);

  function placeDrops() {
    dropPaths.forEach(({ x, z, radius }, i) => {
      const life = lives[i];
      const grow = Math.min(1, life / 0.08);
      const fade = Math.min(1, (1 - life) / 0.08);
      const sway = time * 0.35 + i * 2.1;
      drops[i * 4] = x + Math.sin(sway) * 0.16;
      drops[i * 4 + 1] = -radius + (life / surfacedAt) * radius * 1.6 + Math.max(0, life - surfacedAt) * 3.9;
      drops[i * 4 + 2] = z + Math.cos(sway * 0.8) * 0.12;
      drops[i * 4 + 3] = radius * grow * fade;
    });
  }

  function ripple(x: number, z: number, strength: number) {
    ripples.set([x, z, 0, strength], nextRipple * 4);
    nextRipple = (nextRipple + 1) % rippleCount;
  }

  placeDrops();
  return {
    drops,
    ripples,
    get time() { return time; },
    get dark() { return dark; },
    advance(seconds) {
      time += seconds;
      for (let i = 0; i < rippleCount; i++) ripples[i * 4 + 2] += seconds;
      dropPaths.forEach(({ x, z }, i) => {
        const before = lives[i];
        const after = before + seconds / dropLifeS;
        if (before < surfacedAt && after >= surfacedAt) ripple(x, z, 0.6);
        lives[i] = after % 1;
      });
      placeDrops();
    },
    setDark(on) {
      dark = on ? 1 : 0;
    },
    ripple,
  };
}

/** Follows the site theme and turns drags over the stage into ripples. */
export function connectBackdrop(host: HTMLElement, state: BackdropState, onThemeChange?: () => void) {
  const root = document.documentElement;
  const isDark = () => root.classList.contains("dark");
  state.setDark(isDark());
  const theme = new MutationObserver(() => {
    state.setDark(isDark());
    onThemeChange?.();
  });
  theme.observe(root, { attributes: true, attributeFilter: ["class"] });

  let last = 0;
  function stir(event: PointerEvent) {
    if (event.type === "pointermove" && !event.buttons) return;
    if (event.timeStamp - last < 260) return;
    last = event.timeStamp;
    const box = host.getBoundingClientRect();
    state.ripple(((event.clientX - box.left) / box.width - 0.5) * 4.2, 0.9, 1);
  }
  host.addEventListener("pointerdown", stir);
  host.addEventListener("pointermove", stir);
  return () => {
    theme.disconnect();
    host.removeEventListener("pointerdown", stir);
    host.removeEventListener("pointermove", stir);
  };
}

export interface BackdropController {
  setPlaying(playing: boolean): void;
  dispose(): void;
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** Draws the backdrop on its own canvas. Returns null when the browser can't. */
export function drawBackdrop(
  canvas: HTMLCanvasElement,
  host: HTMLElement,
  options: { playing: boolean; onReady: () => void; onLost: () => void }
): BackdropController | null {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }");
  const fragment = compile(gl, gl.FRAGMENT_SHADER, backdropFragment);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(backdropUniforms.map(name => [name, gl.getUniformLocation(program, name)])) as Record<Uniform, WebGLUniformLocation | null>;

  const state = createBackdropState();
  let playing = options.playing;
  let onScreen = false;
  let request = 0;
  let last = 0;
  let lost = false;

  function draw() {
    if (lost || !gl || !canvas.width) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at.uResolution, canvas.width, canvas.height);
    gl.uniform1f(at.uTime, state.time);
    gl.uniform1f(at.uDark, state.dark);
    gl.uniform4fv(at.uDrops, state.drops);
    gl.uniform4fv(at.uRipples, state.ripples);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now: number) {
    state.advance(last ? Math.min(0.05, (now - last) / 1000) : 0);
    last = now;
    draw();
    request = requestAnimationFrame(frame);
  }
  function sync() {
    const run = playing && onScreen && !lost;
    if (run && !request) {
      last = 0;
      request = requestAnimationFrame(frame);
    } else if (!run && request) {
      cancelAnimationFrame(request);
      request = 0;
    }
  }
  function fit() {
    const ratio = Math.min(window.devicePixelRatio, 1.5);
    canvas.width = Math.round(host.clientWidth * ratio);
    canvas.height = Math.round(host.clientHeight * ratio);
    draw();
  }

  const disconnect = connectBackdrop(host, state, () => {
    if (!request) draw();
  });
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  });
  visibility.observe(host);
  function handleLost() {
    lost = true;
    sync();
    options.onLost();
  }
  canvas.addEventListener("webglcontextlost", handleLost);
  fit();
  options.onReady();

  return {
    setPlaying(next) {
      playing = next;
      sync();
    },
    dispose() {
      cancelAnimationFrame(request);
      disconnect();
      resize.disconnect();
      visibility.disconnect();
      canvas.removeEventListener("webglcontextlost", handleLost);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    },
  };
}

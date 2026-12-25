export const containerKinds = ["ampoule", "vial"] as const;
export type ContainerKind = typeof containerKinds[number];

export const containerFills = ["liquid", "powder", "empty"] as const;
export type ContainerFill = typeof containerFills[number];

export const containerGlasses = ["clear", "amber"] as const;
export type ContainerGlass = typeof containerGlasses[number];

/** A glass ampoule or vial drawn in 3D with its flat label wrapped around the body. */
export interface ProductContainer {
  kind: ContainerKind;
  /** Nominal fill volume, e.g. 2 for a 2 mL ampoule. Picks standard glass dimensions. */
  sizeMl: number;
  /** Outside diameter of the glass body. Leave out to use the standard size. */
  diameterMm?: number;
  /** Glass height, from base to tip (ampoule) or to the top of the lip (vial). */
  heightMm?: number;
  glass?: ContainerGlass;
  /** What shows through the glass: a clear solution (default), dry powder, or nothing. */
  fill?: ContainerFill;
  /** Flip-off cap colour on a vial, or the colour band on an ampoule neck. */
  accentColor?: string;
  /** Flat label artwork. Its width is wrapped around the body, its height runs up the body. */
  label: string;
  /** The label's real printed size. When set, the label wraps exactly this far round and this tall. */
  labelWidthMm?: number;
  labelHeightMm?: number;
  packLabel?: string;
}

/** Common tubular glass sizes (ISO 9187 ampoules, ISO 8362 vials): [mL, diameter mm, height mm]. */
const ampouleSizes: [number, number, number][] = [
  [1, 10.75, 67], [2, 11.5, 75], [3, 13, 80], [5, 14.75, 90], [10, 17.75, 107], [20, 22.5, 120],
];
const vialSizes: [number, number, number][] = [
  [2, 16, 35], [4, 16, 45], [6, 22, 40], [8, 22, 45], [10, 24, 45], [15, 24, 60],
  [20, 30, 55], [25, 30, 65], [30, 30, 75], [50, 40, 73], [100, 47, 95],
];

export function standardContainerSize(kind: ContainerKind, sizeMl: number) {
  const sizes = kind === "ampoule" ? ampouleSizes : vialSizes;
  const [, diameterMm, heightMm] = sizes.find(([ml]) => ml >= sizeMl) ?? sizes[sizes.length - 1];
  return { diameterMm, heightMm };
}

export function containerSize(container: Pick<ProductContainer, "kind" | "sizeMl" | "diameterMm" | "heightMm">) {
  const standard = standardContainerSize(container.kind, container.sizeMl || 1);
  return {
    diameterMm: container.diameterMm || standard.diameterMm,
    heightMm: container.heightMm || standard.heightMm,
  };
}

export const defaultAccentColor: Record<ContainerKind, string> = {
  ampoule: "#d62828",
  vial: "#1f6fd1",
};

export const accentSwatches = [
  { name: "Red", value: "#d62828" },
  { name: "Blue", value: "#1f6fd1" },
  { name: "Green", value: "#2a9d4b" },
  { name: "Yellow", value: "#f2c230" },
  { name: "Orange", value: "#ef7d22" },
  { name: "Purple", value: "#7b3fb8" },
  { name: "Grey", value: "#8a9099" },
  { name: "White", value: "#f4f4f2" },
];

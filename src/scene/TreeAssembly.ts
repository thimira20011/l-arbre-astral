import * as THREE from 'three';
import gsap from 'gsap';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { GiftId, PaletteConfig } from '../types';

export interface TierSpec {
  index: number;
  name: string;
  baseY: number;
  height: number;
  rMax: number;
  rTrough: number;
  rTopLobe: number;
  rTopTrough: number;
  lobes: number;
  phase0: number;
  twist: number;
  ornStep: number;
  ornScale: number;
  openOffsetY: number;
  openScaleY: number;
  openScaleXZ: number;
  rotDir: number;
}

/**
 * Exact geometric parameters transcribed from sculta/tree_tiers.sculta, paired with
 * mathematically calibrated Clockwork Bloom choreography offsets that cleanly reveal:
 *   - Lower meshing gears (Y = 0.980m, 28:14)
 *   - Mid meshing gears (Y = 1.460m, 24:16)
 *   - Astrolabe meridian cradle, dual gimbal rings & crystal heart (Y = 1.72..2.58m)
 *   - Upper crown gear (Y = 2.989m, 26 teeth)
 * without clipping the plinth, cradle, gears, ribbons, or ornaments.
 */
export const TIER_SPECS: readonly TierSpec[] = [
  {
    index: 0,
    name: 'tier_1',
    baseY: 0.52,
    height: 0.72,
    rMax: 1.62,
    rTrough: 1.3,
    rTopLobe: 0.75,
    rTopTrough: 0.67,
    lobes: 14,
    phase0: 0.0,
    twist: 0.17,
    ornStep: 1,
    ornScale: 0.92,
    openOffsetY: -0.02, // [0.500 .. 0.874] -> cleanly below lower gear bridge (0.935)
    openScaleY: 0.52,
    openScaleXZ: 1.04,
    rotDir: 1,
  },
  {
    index: 1,
    name: 'tier_2',
    baseY: 1.06,
    height: 0.72,
    rMax: 1.42,
    rTrough: 1.15,
    rTopLobe: 0.64,
    rTopTrough: 0.57,
    lobes: 14,
    phase0: 0.224,
    twist: -0.17,
    ornStep: 1,
    ornScale: 0.86,
    openOffsetY: 1.56, // [2.620 .. 2.944] -> cleanly above cradle (2.595) & below crown gear (2.960)
    openScaleY: 0.45,
    openScaleXZ: 1.04,
    rotDir: -1,
  },
  {
    index: 2,
    name: 'tier_3',
    baseY: 1.6,
    height: 0.7,
    rMax: 1.22,
    rTrough: 0.99,
    rTopLobe: 0.52,
    rTopTrough: 0.46,
    lobes: 12,
    phase0: 0.13,
    twist: 0.19,
    ornStep: 1,
    ornScale: 0.8,
    openOffsetY: 1.66, // [3.260 .. 3.708] -> 0.316m open horology showcase for crown gear!
    openScaleY: 0.64,
    openScaleXZ: 1.03,
    rotDir: 1,
  },
  {
    index: 3,
    name: 'tier_4',
    baseY: 2.12,
    height: 0.7,
    rMax: 1.02,
    rTrough: 0.83,
    rTopLobe: 0.41,
    rTopTrough: 0.36,
    lobes: 12,
    phase0: 0.392,
    twist: -0.19,
    ornStep: 1,
    ornScale: 0.74,
    openOffsetY: 1.72, // [3.840 .. 4.316]
    openScaleY: 0.68,
    openScaleXZ: 1.02,
    rotDir: -1,
  },
  {
    index: 4,
    name: 'tier_5',
    baseY: 2.64,
    height: 0.68,
    rMax: 0.82,
    rTrough: 0.67,
    rTopLobe: 0.29,
    rTopTrough: 0.25,
    lobes: 10,
    phase0: 0.08,
    twist: 0.21,
    ornStep: 1,
    ornScale: 0.68,
    openOffsetY: 1.8, // [4.440 .. 4.943]
    openScaleY: 0.74,
    openScaleXZ: 1.01,
    rotDir: 1,
  },
  {
    index: 5,
    name: 'tier_6',
    baseY: 3.14,
    height: 0.66,
    rMax: 0.6,
    rTrough: 0.49,
    rTopLobe: 0.16,
    rTopTrough: 0.13,
    lobes: 10,
    phase0: 0.394,
    twist: -0.21,
    ornStep: 1,
    ornScale: 0.62,
    openOffsetY: 1.9, // [5.040 .. 5.581]
    openScaleY: 0.82,
    openScaleXZ: 1.0,
    rotDir: -1,
  },
  {
    index: 6,
    name: 'tier_7',
    baseY: 3.65,
    height: 0.7,
    rMax: 0.37,
    rTrough: 0.308,
    rTopLobe: 0.056,
    rTopTrough: 0.052,
    lobes: 10,
    phase0: 0.12,
    twist: 0.29,
    ornStep: 2, // 5 symmetric alternating crown-spire ornaments -> 77 total baubles
    ornScale: 0.56,
    openOffsetY: 2.01, // [5.660 .. 6.276] -> crowns cleanly into elevated star_topper at 6.276!
    openScaleY: 0.88,
    openScaleXZ: 1.0,
    rotDir: 1,
  },
];

interface GiftFootprintSpec {
  id: GiftId;
  index: number;
  label: string;
  x: number;
  z: number;
  rotYDeg: number;
  shape: 'rect' | 'circle';
  halfW: number;
  halfD: number;
  bowTopY: number;
}

/** Exact floor footprints & bow heights verified from sculptor #27. */
const GIFT_SPECS: readonly GiftFootprintSpec[] = [
  {
    id: 'gift_1',
    index: 0,
    label: 'Unwrap Ruby Gift · Horology Secret',
    x: 0.9,
    z: 1.7,
    rotYDeg: 18,
    shape: 'rect',
    halfW: 0.261,
    halfD: 0.261,
    bowTopY: 0.539,
  },
  {
    id: 'gift_2',
    index: 1,
    label: 'Unwrap Sapphire Tower · Atelier Note',
    x: -0.92,
    z: 1.73,
    rotYDeg: -24,
    shape: 'rect',
    halfW: 0.191,
    halfD: 0.191,
    bowTopY: 0.708,
  },
  {
    id: 'gift_3',
    index: 2,
    label: 'Unwrap Parisian Hatbox · Hidden Edition',
    x: 0.07,
    z: 2.08,
    rotYDeg: 12,
    shape: 'circle',
    halfW: 0.294,
    halfD: 0.294,
    bowTopY: 0.477,
  },
  {
    id: 'gift_4',
    index: 3,
    label: 'Unwrap Couture Box · Spun-Crystal Finish',
    x: -1.88,
    z: 0.86,
    rotYDeg: 32,
    shape: 'rect',
    halfW: 0.321,
    halfD: 0.231,
    bowTopY: 0.355,
  },
  {
    id: 'gift_5',
    index: 4,
    label: 'Unwrap Jewel Coffret · Gala Encore',
    x: 1.12,
    z: -1.6,
    rotYDeg: -34,
    shape: 'rect',
    halfW: 0.221,
    halfD: 0.201,
    bowTopY: 0.469,
  },
];

const STAR_TOPPER_CLOSED_Y = 4.35;
const STAR_TOPPER_OPEN_Y = 6.276;
const RATCHET_NOTCH_RAD = THREE.MathUtils.degToRad(22);
const WIND_DECAY_PER_SEC = 1 / 9.0; // Smooth ~9s mainspring unwind

const PENDULUM_STIFFNESS = 38.0;
const PENDULUM_DAMPING = 3.2;
const PENDULUM_MAX_ANGLE = 0.52;

/**
 * Evaluates the exact scalloped bough outer contour of any tier in Three.js local coordinates
 * (Sculta Z-up `(x_s, y_s, z_s)` -> Three.js Y-up `(x_s, z_s, -y_s)`).
 */
export function evaluateTierSurfacePoint(
  spec: TierSpec,
  tHeight: number,
  thetaSculta: number,
  radialOffset = 0,
): { radius: number; x: number; y: number; z: number } {
  const t = THREE.MathUtils.clamp(tHeight, 0, 1);

  const stations =
    spec.index === 6
      ? [0.0, 0.043, 0.1, 0.2, 0.343, 0.514, 0.686, 0.843, 1.0]
      : [0.0, 0.035, 0.085, 0.16, 0.3, 0.48, 0.68, 0.84, 1.0];
  const lobeMult =
    spec.index === 6
      ? [0.352, 0.366, 0.37, 0.336, 0.278, 0.21, 0.146, 0.09, 0.056]
      : [
          spec.rMax * 0.945,
          spec.rMax * 0.988,
          spec.rMax * 1.0,
          spec.rMax * 0.95,
          spec.rMax * 0.85,
          spec.rMax * 0.725,
          spec.rTopLobe + (spec.rMax * 0.725 - spec.rTopLobe) * 0.46,
          spec.rTopLobe + (spec.rMax * 0.725 - spec.rTopLobe) * 0.18,
          spec.rTopLobe,
        ];
  const troughMult =
    spec.index === 6
      ? [0.296, 0.304, 0.308, 0.282, 0.236, 0.18, 0.126, 0.08, 0.052]
      : [
          spec.rTrough * 0.955,
          spec.rTrough * 0.985,
          spec.rTrough * 0.992,
          spec.rTrough * 0.95,
          spec.rTrough * 0.865,
          spec.rTrough * 0.76,
          spec.rTopTrough + (spec.rTrough * 0.76 - spec.rTopTrough) * 0.46,
          spec.rTopTrough + (spec.rTrough * 0.76 - spec.rTopTrough) * 0.18,
          spec.rTopTrough,
        ];
  const twistFrac =
    spec.index === 6
      ? [0.0, 0.052, 0.121, 0.241, 0.414, 0.603, 0.776, 0.914, 1.0]
      : [0.0, 0.04, 0.1, 0.19, 0.35, 0.55, 0.74, 0.89, 1.0];

  let seg = 0;
  for (let i = 0; i < stations.length - 1; i++) {
    if (t >= stations[i] && t <= stations[i + 1]) {
      seg = i;
      break;
    }
  }
  const f = (t - stations[seg]) / Math.max(stations[seg + 1] - stations[seg], 1e-5);
  const rLobe = THREE.MathUtils.lerp(lobeMult[seg], lobeMult[seg + 1], f);
  const rTr = THREE.MathUtils.lerp(troughMult[seg], troughMult[seg + 1], f);
  const phase =
    spec.phase0 + spec.twist * THREE.MathUtils.lerp(twistFrac[seg], twistFrac[seg + 1], f);

  const alpha = thetaSculta - phase;
  const wave =
    0.5 +
    0.5 * Math.cos(spec.lobes * alpha) +
    0.09 * (Math.cos(2 * spec.lobes * alpha) - 1.0) * 0.5;
  const radius = rTr + (rLobe - rTr) * wave + radialOffset;

  return {
    radius,
    x: radius * Math.cos(thetaSculta),
    y: t * spec.height,
    z: -radius * Math.sin(thetaSculta),
  };
}

/**
 * Generates seamless cylindrical-conical UVs on a tier geometry (fixing seam-crossing
 * triangles cleanly on non-indexed vertices) so procedural velvet pine micro-needle
 * normal & roughness maps wrap 360° with zero seam or stretching.
 */
function buildSeamlessTierGeometry(
  sourceGeo: THREE.BufferGeometry,
  height: number,
  rMax: number,
): THREE.BufferGeometry {
  const geo = sourceGeo.index ? sourceGeo.toNonIndexed() : sourceGeo.clone();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const uvs = new Float32Array(count * 2);
  const circumRepeat = Math.max(2, Math.round(rMax * 4.5));
  const vRepeat = 2.4;

  for (let i = 0; i < count; i += 3) {
    const us = [0, 0, 0];
    const vs = [0, 0, 0];

    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      const x = pos.getX(idx);
      const y = pos.getY(idx);
      const z = pos.getZ(idx);
      us[k] = Math.atan2(z, x) / (Math.PI * 2) + 0.5;
      vs[k] = (y / Math.max(height, 0.01)) * vRepeat;
    }

    const uMin = Math.min(us[0], us[1], us[2]);
    const uMax = Math.max(us[0], us[1], us[2]);
    if (uMax - uMin > 0.5) {
      for (let k = 0; k < 3; k++) {
        if (us[k] < 0.5) us[k] += 1.0;
      }
    }

    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      uvs[idx * 2] = us[k] * circumRepeat;
      uvs[idx * 2 + 1] = vs[k];
    }
  }

  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Synthesizes a tileable 256×256 frosted velvet pine micro-needle tangent normalMap
 * and matching frosted roughnessMap for tactile botanical velvet bough lighting.
 */
function createVelvetPineTextures(): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const heightField = new Float32Array(size * size);

  // Seeded deterministic PRNG for crisp tileable evergreen needle micro-fibers
  let seed = 20261225;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Base subtle organic grain
  for (let i = 0; i < size * size; i++) {
    heightField[i] = 0.42 + (rand() - 0.5) * 0.08;
  }

  // Stamp 1,650 fine chevron-angled pine needle ridges wrapping cleanly modulo `size`
  for (let n = 0; n < 1650; n++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const len = 7 + rand() * 14;
    const side = n % 2 === 0 ? 1 : -1;
    const angle = Math.PI * 0.5 + side * (0.28 + rand() * 0.42);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const amp = 0.14 + rand() * 0.22;

    const steps = Math.ceil(len * 1.4);
    for (let s = 0; s <= steps; s++) {
      const frac = s / steps;
      const profile = Math.sin(frac * Math.PI);
      const px = ((Math.round(cx + dx * frac * len) % size) + size) % size;
      const py = ((Math.round(cy + dy * frac * len) % size) + size) % size;
      const idx = py * size + px;
      heightField[idx] = Math.min(1.0, heightField[idx] + amp * profile);
      // Soft shoulder to adjacent pixel for clean anti-aliased normals
      const px2 = (px + 1) % size;
      heightField[py * size + px2] = Math.min(
        1.0,
        heightField[py * size + px2] + amp * profile * 0.42,
      );
    }
  }

  // Convert heightfield -> tangent-space Normal Map + Frosted Roughness Map
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const hL = heightField[y * size + xm];
      const hR = heightField[y * size + xp];
      const hD = heightField[ym * size + x];
      const hU = heightField[yp * size + x];
      const hC = heightField[y * size + x];

      const gx = (hL - hR) * strength;
      const gy = (hD - hU) * strength;
      const gz = 1.0;
      const invLen = 1.0 / Math.hypot(gx, gy, gz);

      const p = (y * size + x) * 4;
      nImg.data[p] = Math.round((gx * invLen * 0.5 + 0.5) * 255);
      nImg.data[p + 1] = Math.round((gy * invLen * 0.5 + 0.5) * 255);
      nImg.data[p + 2] = Math.round((gz * invLen * 0.5 + 0.5) * 255);
      nImg.data[p + 3] = 255;

      // Frosted tip roughness: raised needle tips catch crisper frost sheen (lower roughness)
      const roughVal = Math.round(THREE.MathUtils.clamp(0.76 - hC * 0.28, 0.44, 0.82) * 255);
      rImg.data[p] = roughVal;
      rImg.data[p + 1] = roughVal;
      rImg.data[p + 2] = roughVal;
      rImg.data[p + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(2, 2);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  return { normalMap, roughnessMap };
}

/** Creates a procedural soft ambient-occlusion contact shadow decal texture. */
function createContactShadowTexture(shape: 'rect' | 'circle'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1; // -1..1
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;

      let alpha = 0;
      if (shape === 'circle') {
        const d = Math.hypot(nx, ny);
        // Tight dark core under base (d <= 0.62), smooth soft falloff strictly to 0 before edge (0.96)
        const core = 1 - THREE.MathUtils.smoothstep(d, 0.62, 0.96);
        const tight = 1 - THREE.MathUtils.smoothstep(d, 0.45, 0.82);
        alpha = Math.min(0.86, core * 0.44 + tight * 0.44);
      } else {
        // Signed distance to a rounded rectangle matching box footprint (inner 0.62 box; border sdf >= 0.38)
        const bx = 0.62;
        const by = 0.62;
        const r = 0.1;
        const qx = Math.abs(nx) - bx + r;
        const qy = Math.abs(ny) - by + r;
        const sdf =
          Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
        const tight = 1 - THREE.MathUtils.smoothstep(sdf, -0.04, 0.16);
        const soft = 1 - THREE.MathUtils.smoothstep(sdf, -0.02, 0.34);
        const borderGuard =
          1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(nx), Math.abs(ny)), 0.94, 0.99);
        alpha = Math.min(0.88, (tight * 0.52 + soft * 0.38) * borderGuard);
      }

      const idx = (y * size + x) * 4;
      img.data[idx] = 2;
      img.data[idx + 1] = 4;
      img.data[idx + 2] = 9;
      img.data[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface TierRig {
  spec: TierSpec;
  pivotGroup: THREE.Group;
  mesh: THREE.Mesh;
  ornamentGroup: THREE.Group;
  fairyGroup: THREE.Group;
  wishGroup: THREE.Group;
  scaleState: { y: number; xz: number };
}

export interface InteractiveOrnament {
  index: number;
  pendulumPivot: THREE.Group;
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  tierIndex: number;
  colorSlot: number;
  prototypeIndex: number;
  isFaceted: boolean;
  tipAttachRest: THREE.Vector3;
  baseScale: number;
  hoverScale: number;
  bounceScale: number;
  waveBoost: number;
  hoverEmissive: number;
  baseEmissive: number;
  glintBoost: number;
  angleX: number;
  angleZ: number;
  velX: number;
  velZ: number;
  swayPhase: number;
  restRotY: number;
}

export interface GiftRig {
  id: GiftId;
  spec: GiftFootprintSpec;
  group: THREE.Object3D;
  boxMesh: THREE.Mesh | null;
  ribbonMesh: THREE.Mesh | null;
  boxMat: THREE.MeshPhysicalMaterial;
  ribbonMat: THREE.MeshPhysicalMaterial;
  restY: number;
  hoverLift: number;
  bounceY: number;
  bounceScaleY: number;
  hoverEmissive: number;
  burstEmissive: number;
}

export interface WishPerchSlot {
  tierIndex: number;
  restLocalPos: THREE.Vector3;
  outwardYaw: number;
  occupied: boolean;
}

export interface WindEventListeners {
  onWindUpPulse?: (tension: number, delta: number, keyholePos: THREE.Vector3) => void;
  onWindTensionChange?: (tension: number) => void;
}

const BAUBLE_PROTOTYPE_NAMES = [
  'orn_faceted_gem',
  'orn_faberge_drop',
  'orn_fluted_sphere',
  'orn_diamond_prism',
] as const;

export class TreeAssembly {
  public readonly root = new THREE.Group();
  public readonly tiers: TierRig[] = [];
  public readonly ornaments: InteractiveOrnament[] = [];
  public readonly ornamentMeshes: THREE.Mesh[] = [];
  public readonly gifts: GiftRig[] = [];
  public readonly giftMeshes: THREE.Mesh[] = [];
  public readonly wishSlots: WishPerchSlot[] = [];

  public windupKeyMesh: THREE.Mesh | null = null;
  public starCharmGeometry: THREE.BufferGeometry | null = null;

  private readonly plinthGroup = new THREE.Group();
  private readonly clockworkGroup = new THREE.Group();
  private readonly ribbonsGroup = new THREE.Group();
  private readonly giftsGroup = new THREE.Group();
  private readonly contactShadowsGroup = new THREE.Group();
  private readonly telescopingRodGroup = new THREE.Group();

  // Animated horology references
  private gearLowerMain: THREE.Object3D | null = null;
  private gearLowerPinion: THREE.Object3D | null = null;
  private gearMidMain: THREE.Object3D | null = null;
  private gearMidPinion: THREE.Object3D | null = null;
  private gearUpperCrown: THREE.Object3D | null = null;
  private astrolabeOuter: THREE.Object3D | null = null;
  private astrolabeInner: THREE.Object3D | null = null;
  private crystalHeart: THREE.Mesh | null = null;
  private ribbonA: THREE.Mesh | null = null;
  private ribbonB: THREE.Mesh | null = null;
  private starTopper: THREE.Mesh | null = null;
  private topperCoreJewel: THREE.Mesh | null = null;

  // Materials for live palette morphing, crystal finish & bloom glow
  private foliageMaterial: THREE.MeshPhysicalMaterial | null = null;
  private ribbonAMaterial: THREE.MeshPhysicalMaterial | null = null;
  private ribbonBMaterial: THREE.MeshPhysicalMaterial | null = null;
  private crystalMaterial: THREE.MeshPhysicalMaterial | null = null;
  private topperMaterial: THREE.MeshPhysicalMaterial | null = null;
  private topperCoreMaterial: THREE.MeshPhysicalMaterial | null = null;
  private windupKeyMaterial: THREE.MeshPhysicalMaterial | null = null;
  private readonly gearBrassMaterials: THREE.MeshPhysicalMaterial[] = [];

  private readonly disposableGeometries: THREE.BufferGeometry[] = [];
  private readonly disposableMaterials: THREE.Material[] = [];
  private readonly disposableTextures: THREE.Texture[] = [];

  private currentPalette: PaletteConfig | null = null;
  private bloomOpen = false;
  private crystalFinishEnabled = false;

  // Wind-up mainspring state
  private windTension = 0;
  private lastReportedTension = 0;
  private ratchetAccumRad = 0;
  private windDragging = false;
  private windListeners: WindEventListeners = {};
  private windClickTween: gsap.core.Tween | null = null;
  private readonly tempKeyholePos = new THREE.Vector3(1.48, 0.285, 0);
  private readonly tempQuatInv = new THREE.Quaternion();
  private readonly tempLocalVec = new THREE.Vector3();
  private readonly diamondCrystalTint = new THREE.Color(0xf2f8ff);

  private readonly animState = {
    bloomProgress: 0,
    gearSpeedMul: 1.0,
    crystalEmissive: 0.65,
    gearEmissive: 0.02,
    topperEmissive: 0.14,
    topperCoreEmissive: 1.45,
    topperBaseY: STAR_TOPPER_CLOSED_Y,
    topperPulse: 0,
    windupHoverEmissive: 0,
    crystalFinishFactor: 0,
  };

  private bloomTimeline: gsap.core.Timeline | null = null;
  private paletteTimeline: gsap.core.Timeline | null = null;
  private crystalTimeline: gsap.core.Timeline | null = null;
  private onTierScaleChange: (() => void) | null = null;
  private disposed = false;

  constructor() {
    this.root.name = 'l_arbre_astral_root';
    this.plinthGroup.name = 'plinth_group';
    this.clockworkGroup.name = 'clockwork_group';
    this.ribbonsGroup.name = 'ribbons_group';
    this.giftsGroup.name = 'gifts_group';
    this.contactShadowsGroup.name = 'contact_shadows_group';
    this.telescopingRodGroup.name = 'telescoping_astral_rod';

    this.root.add(
      this.contactShadowsGroup,
      this.plinthGroup,
      this.clockworkGroup,
      this.telescopingRodGroup,
      this.ribbonsGroup,
      this.giftsGroup,
    );
  }

  public setTierScaleChangeListener(fn: () => void): void {
    this.onTierScaleChange = fn;
  }

  public setWindEventListeners(listeners: WindEventListeners): void {
    this.windListeners = listeners;
  }

  public getBloomOpen(): boolean {
    return this.bloomOpen;
  }

  public getBloomProgress(): number {
    return this.animState.bloomProgress;
  }

  public getWindTension(): number {
    return this.windTension;
  }

  public getCrownHeight(): number {
    return this.animState.topperBaseY;
  }

  public getKeyholeWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    if (this.windupKeyMesh) {
      this.windupKeyMesh.getWorldPosition(target);
      target.x += 0.16;
      return target;
    }
    return target.set(1.45, 0.285, 0);
  }

  public async load(
    palette: PaletteConfig,
    onProgress?: (ratio: number, label: string) => void,
  ): Promise<void> {
    this.currentPalette = palette;
    const loader = new GLTFLoader();

    const manifest: Array<{ key: string; url: string; label: string }> = [
      { key: 'plinth', url: '/models/plinth.glb', label: 'Setting obsidian plinth & wind-up key…' },
      { key: 'tiers', url: '/models/tree_tiers.glb', label: 'Sculpting velvet evergreen boughs…' },
      { key: 'clockwork', url: '/models/clockwork_core.glb', label: 'Calibrating Fabergé clockwork core…' },
      { key: 'ornaments', url: '/models/ornaments.glb', label: 'Hand-polishing jewel ornaments…' },
      { key: 'ribbons', url: '/models/ribbons_topper.glb', label: 'Draping champagne couture ribbons…' },
      { key: 'gifts', url: '/models/gifts.glb', label: 'Arranging velvet salon gifts…' },
    ];

    onProgress?.(0.04, 'Preparing Maison Astrale salon…');

    const loaded = new Map<string, GLTF>();
    let completed = 0;

    await Promise.all(
      manifest.map(async (item) => {
        const gltf = await loader.loadAsync(item.url);
        loaded.set(item.key, gltf);
        completed += 1;
        const ratio = 0.08 + (completed / manifest.length) * 0.78;
        onProgress?.(ratio, item.label);
      }),
    );

    if (this.disposed) return;

    onProgress?.(0.9, 'Upgrading haute-joaillerie materials…');

    this.setupContactShadows();
    this.setupPlinth(loaded.get('plinth')!);
    this.setupClockwork(loaded.get('clockwork')!, palette);
    this.setupTelescopingSpireRod();
    this.setupTiers(loaded.get('tiers')!, palette);
    this.setupOrnamentsAndWishSlots(loaded.get('ornaments')!, palette);
    this.setupRibbonsAndTopper(loaded.get('ribbons')!, palette);
    this.setupGifts(loaded.get('gifts')!, palette);

    onProgress?.(0.96, 'Tuning starlight reflections…');
  }

  /**
   * Places tight procedural ambient-occlusion contact shadow decals cleanly beneath
   * the marble plinth and all 5 couture gift boxes at Y = 0.0032m so every floor piece
   * locks physically onto the dark reflective obsidian floor.
   */
  private setupContactShadows(): void {
    const circleTex = createContactShadowTexture('circle');
    const rectTex = createContactShadowTexture('rect');
    this.disposableTextures.push(circleTex, rectTex);

    const makeDecalMat = (tex: THREE.CanvasTexture, opacity: number): THREE.MeshBasicMaterial => {
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      this.disposableMaterials.push(mat);
      return mat;
    };

    // 1. Plinth grounding AO shadow (plinth base r = 1.45m -> soft decal outer r = 1.72m)
    const plinthDecalGeo = new THREE.PlaneGeometry(3.48, 3.48);
    const plinthDecalMat = makeDecalMat(circleTex, 0.86);
    const plinthDecal = new THREE.Mesh(plinthDecalGeo, plinthDecalMat);
    plinthDecal.rotation.x = -Math.PI / 2;
    plinthDecal.position.set(0, 0.0032, 0);
    plinthDecal.renderOrder = 4;
    this.contactShadowsGroup.add(plinthDecal);
    this.disposableGeometries.push(plinthDecalGeo);

    // 2. Tight contact shadow decals oriented cleanly beneath each of the 5 gifts
    const rectDecalMat = makeDecalMat(rectTex, 0.9);
    const hatboxDecalMat = makeDecalMat(circleTex, 0.88);

    for (const g of GIFT_SPECS) {
      const pad = g.shape === 'circle' ? 1.42 : 1.44;
      const geo = new THREE.PlaneGeometry(g.halfW * 2 * pad, g.halfD * 2 * pad);
      const mesh = new THREE.Mesh(geo, g.shape === 'circle' ? hatboxDecalMat : rectDecalMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 4;

      const wrapper = new THREE.Group();
      wrapper.position.set(g.x, 0.0033, g.z);
      wrapper.rotation.y = THREE.MathUtils.degToRad(g.rotYDeg);
      wrapper.add(mesh);

      this.contactShadowsGroup.add(wrapper);
      this.disposableGeometries.push(geo);
    }
  }

  private setupPlinth(gltf: GLTF): void {
    const obsidianMat = new THREE.MeshPhysicalMaterial({
      color: 0x090c15,
      metalness: 0.12,
      roughness: 0.24,
      clearcoat: 0.62,
      clearcoatRoughness: 0.16,
      reflectivity: 0.85,
      envMapIntensity: 0.72,
    });
    const drumMarbleMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b151a,
      metalness: 0.14,
      roughness: 0.26,
      clearcoat: 0.58,
      clearcoatRoughness: 0.18,
      reflectivity: 0.85,
      envMapIntensity: 0.74,
    });
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6be5c,
      metalness: 0.94,
      roughness: 0.19,
      clearcoat: 0.22,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.18,
    });
    this.windupKeyMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xf2cc6e,
      metalness: 0.95,
      roughness: 0.16,
      clearcoat: 0.28,
      clearcoatRoughness: 0.14,
      emissive: new THREE.Color(0xffc65c),
      emissiveIntensity: 0.02,
      envMapIntensity: 1.25,
    });

    this.disposableMaterials.push(obsidianMat, drumMarbleMat, brassMat, this.windupKeyMaterial);

    gltf.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      this.disposeOriginalMaterial(obj.material);

      const n = obj.name;
      if (n === 'windup_key') {
        obj.material = this.windupKeyMaterial!;
        this.windupKeyMesh = obj;
      } else if (n === 'plinth_drum') {
        obj.material = drumMarbleMat;
      } else if (n === 'plinth_base' || n === 'plinth_top_deck') {
        obj.material = obsidianMat;
      } else {
        obj.material = brassMat;
      }
      this.disposableGeometries.push(obj.geometry);
    });

    this.plinthGroup.add(gltf.scene);
  }

  private setupClockwork(gltf: GLTF, palette: PaletteConfig): void {
    const spindleGold = new THREE.MeshPhysicalMaterial({
      color: 0xdcb44e,
      metalness: 0.95,
      roughness: 0.2,
      emissive: new THREE.Color(0xffb444),
      emissiveIntensity: 0.02,
      envMapIntensity: 1.2,
    });
    const gearGold = new THREE.MeshPhysicalMaterial({
      color: 0xedc65e,
      metalness: 0.96,
      roughness: 0.17,
      clearcoat: 0.18,
      emissive: new THREE.Color(0xffbc4c),
      emissiveIntensity: 0.02,
      envMapIntensity: 1.28,
    });
    const roseBrass = new THREE.MeshPhysicalMaterial({
      color: 0xe29a68,
      metalness: 0.95,
      roughness: 0.18,
      clearcoat: 0.18,
      emissive: new THREE.Color(0xff985c),
      emissiveIntensity: 0.02,
      envMapIntensity: 1.26,
    });
    const astrolabeGold = new THREE.MeshPhysicalMaterial({
      color: 0xf6d676,
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 0.24,
      emissive: new THREE.Color(0xffce66),
      emissiveIntensity: 0.03,
      envMapIntensity: 1.32,
    });

    this.crystalMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette.crystalColor),
      emissive: new THREE.Color(palette.coreLightColor),
      emissiveIntensity: this.animState.crystalEmissive,
      metalness: 0.1,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 1.0,
      iridescenceIOR: 1.45,
      iridescenceThicknessMinimum: 180,
      iridescenceThicknessMaximum: 560,
      flatShading: true,
      envMapIntensity: 1.45,
    });

    this.gearBrassMaterials.push(spindleGold, gearGold, roseBrass, astrolabeGold);
    this.disposableMaterials.push(
      spindleGold,
      gearGold,
      roseBrass,
      astrolabeGold,
      this.crystalMaterial,
    );

    gltf.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      this.disposeOriginalMaterial(obj.material);
      this.disposableGeometries.push(obj.geometry);

      switch (obj.name) {
        case 'gear_lower_main':
          obj.material = gearGold;
          this.gearLowerMain = obj;
          break;
        case 'gear_lower_pinion':
          obj.material = roseBrass;
          this.gearLowerPinion = obj;
          break;
        case 'gear_mid_main':
          obj.material = gearGold;
          this.gearMidMain = obj;
          break;
        case 'gear_mid_pinion':
          obj.material = roseBrass;
          this.gearMidPinion = obj;
          break;
        case 'gear_upper_crown':
          obj.material = astrolabeGold;
          this.gearUpperCrown = obj;
          break;
        case 'astrolabe_outer':
          obj.material = astrolabeGold;
          this.astrolabeOuter = obj;
          break;
        case 'astrolabe_inner':
          obj.material = roseBrass;
          this.astrolabeInner = obj;
          break;
        case 'crystal_heart':
          obj.material = this.crystalMaterial!;
          obj.castShadow = false;
          this.crystalHeart = obj;
          break;
        default:
          obj.material = spindleGold;
          break;
      }
    });

    this.clockworkGroup.add(gltf.scene);
  }

  private setupTelescopingSpireRod(): void {
    const rodMat = this.gearBrassMaterials[0];
    const rodGeo = new THREE.CylinderGeometry(0.015, 0.019, 2.02, 24);
    const rodMesh = new THREE.Mesh(rodGeo, rodMat);
    rodMesh.position.y = 3.34;
    rodMesh.castShadow = true;
    this.telescopingRodGroup.add(rodMesh);
    this.disposableGeometries.push(rodGeo);

    const collarGeo = new THREE.TorusGeometry(0.028, 0.008, 12, 28);
    collarGeo.rotateX(Math.PI / 2);
    this.disposableGeometries.push(collarGeo);

    for (const y of [2.95, 3.55, 4.12]) {
      const collar = new THREE.Mesh(collarGeo, rodMat);
      collar.position.y = y;
      this.telescopingRodGroup.add(collar);
    }

    this.telescopingRodGroup.position.y = 0;
  }

  private setupTiers(gltf: GLTF, palette: PaletteConfig): void {
    // Procedural tileable 256×256 frosted velvet pine micro-needle grain
    const { normalMap, roughnessMap } = createVelvetPineTextures();
    this.disposableTextures.push(normalMap, roughnessMap);

    this.foliageMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette.foliageColor),
      roughness: 0.72,
      roughnessMap,
      normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      metalness: 0.04,
      sheen: 0.56,
      sheenRoughness: 0.44,
      sheenColor: new THREE.Color(palette.foliageSheenColor),
      clearcoat: 0.06,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.48,
    });
    this.disposableMaterials.push(this.foliageMaterial);

    for (const spec of TIER_SPECS) {
      const found = gltf.scene.getObjectByName(spec.name);
      if (!(found instanceof THREE.Mesh)) continue;

      this.disposeOriginalMaterial(found.material);

      // Attach seamless cylindrical-conical UVs so micro-needle normal grain wraps 360°
      const oldGeo = found.geometry;
      const uvGeo = buildSeamlessTierGeometry(oldGeo, spec.height, spec.rMax);
      oldGeo.dispose();
      found.geometry = uvGeo;
      this.disposableGeometries.push(uvGeo);

      found.material = this.foliageMaterial;
      found.castShadow = true;
      found.receiveShadow = true;

      const pivotGroup = new THREE.Group();
      pivotGroup.name = `${spec.name}_pivot`;
      pivotGroup.position.set(0, spec.baseY, 0);

      found.position.set(0, 0, 0);
      pivotGroup.add(found);

      const ornamentGroup = new THREE.Group();
      ornamentGroup.name = `${spec.name}_ornaments`;
      const fairyGroup = new THREE.Group();
      fairyGroup.name = `${spec.name}_fairy_lights`;
      const wishGroup = new THREE.Group();
      wishGroup.name = `${spec.name}_wish_charms`;

      pivotGroup.add(ornamentGroup, fairyGroup, wishGroup);
      this.root.add(pivotGroup);

      this.tiers.push({
        spec,
        pivotGroup,
        mesh: found,
        ornamentGroup,
        fairyGroup,
        wishGroup,
        scaleState: { y: 1, xz: 1 },
      });
    }
  }

  private setupOrnamentsAndWishSlots(gltf: GLTF, palette: PaletteConfig): void {
    const baubleGeos: THREE.BufferGeometry[] = [];
    for (const name of BAUBLE_PROTOTYPE_NAMES) {
      const obj = gltf.scene.getObjectByName(name);
      if (obj instanceof THREE.Mesh) {
        const cloned = obj.geometry.clone();
        baubleGeos.push(cloned);
        this.disposableGeometries.push(cloned);
        obj.geometry.dispose();
        this.disposeOriginalMaterial(obj.material);
      }
    }

    const starObj = gltf.scene.getObjectByName('orn_star_charm');
    if (starObj instanceof THREE.Mesh) {
      const starGeo = starObj.geometry.clone();
      this.starCharmGeometry = starGeo;
      this.disposableGeometries.push(starGeo);
      starObj.geometry.dispose();
      this.disposeOriginalMaterial(starObj.material);
    }

    if (baubleGeos.length === 0) return;

    let ornamentIndex = 0;
    const paletteLen = palette.ornamentColors.length;

    for (const tier of this.tiers) {
      const { spec } = tier;

      // 1. Hang each couture ornament from a top-loop pendulum pivot beneath its scalloped bough tip
      for (let k = 0; k < spec.lobes; k += spec.ornStep) {
        const protoIdx = (ornamentIndex + tier.spec.index) % baubleGeos.length;
        const colorSlot = (ornamentIndex * 5 + tier.spec.index * 2) % paletteLen;
        const hex = palette.ornamentColors[colorSlot];

        const phaseAtTip = spec.phase0 + spec.twist * 0.095;
        const thetaS = (2 * Math.PI * k) / spec.lobes + phaseAtTip;
        const tipPt = evaluateTierSurfacePoint(spec, 0.08, thetaS, -0.025);

        const scaleJitter = 0.94 + ((ornamentIndex * 37) % 13) * 0.01;
        const baseScale = spec.ornScale * scaleJitter;
        const tipAttachRest = new THREE.Vector3(tipPt.x, tipPt.y, tipPt.z);

        const isFaceted = protoIdx === 0 || protoIdx === 3;
        const mat = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(hex),
          emissive: new THREE.Color(hex),
          emissiveIntensity: 0.075,
          metalness: isFaceted ? 0.24 : 0.48,
          roughness: isFaceted ? 0.1 : 0.14,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          iridescence: 0.55,
          iridescenceIOR: 1.38,
          iridescenceThicknessMinimum: 160,
          iridescenceThicknessMaximum: 440,
          flatShading: isFaceted,
          envMapIntensity: 1.25,
        });
        this.disposableMaterials.push(mat);

        // Top-loop pendulum pivot positioned at the bough tip attachment point
        const pendulumPivot = new THREE.Group();
        pendulumPivot.name = `ornament_pivot_${ornamentIndex}`;
        pendulumPivot.position.copy(tipAttachRest);

        const mesh = new THREE.Mesh(baubleGeos[protoIdx], mat);
        mesh.name = `ornament_${ornamentIndex}`;
        mesh.position.set(0, -0.118 * baseScale, 0);
        mesh.scale.setScalar(baseScale);
        const restRotY = thetaS + Math.PI * 0.5;
        mesh.rotation.y = restRotY;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.ornamentIndex = ornamentIndex;

        pendulumPivot.add(mesh);
        tier.ornamentGroup.add(pendulumPivot);

        this.ornaments.push({
          index: ornamentIndex,
          pendulumPivot,
          mesh,
          material: mat,
          tierIndex: spec.index,
          colorSlot,
          prototypeIndex: protoIdx,
          isFaceted,
          tipAttachRest,
          baseScale,
          hoverScale: 1,
          bounceScale: 1,
          waveBoost: 0,
          hoverEmissive: 0,
          baseEmissive: 0.075,
          glintBoost: 0,
          angleX: 0,
          angleZ: 0,
          velX: 0,
          velZ: 0,
          swayPhase: ornamentIndex * 1.17 + spec.index * 0.8,
          restRotY,
        });
        this.ornamentMeshes.push(mesh);
        ornamentIndex += 1;
      }

      // 2. Non-overlapping Wish Star perch slots nestled in scalloped valleys on upper bough shoulders
      if (spec.index <= 5) {
        const slotCount = Math.min(spec.lobes, 7);
        const stride = spec.lobes / slotCount;
        for (let s = 0; s < slotCount; s++) {
          const lobeIdx = Math.floor(s * stride);
          const tSlot = 0.26 + ((s + spec.index) % 3) * 0.055;
          const phaseAtSlot = spec.phase0 + spec.twist * (tSlot * 1.1);
          const thetaS = ((lobeIdx + 0.5) * 2 * Math.PI) / spec.lobes + phaseAtSlot;
          const surfacePt = evaluateTierSurfacePoint(spec, tSlot, thetaS, 0.058);

          const outwardYaw = Math.atan2(surfacePt.x, surfacePt.z);
          this.wishSlots.push({
            tierIndex: spec.index,
            restLocalPos: new THREE.Vector3(surfacePt.x, surfacePt.y, surfacePt.z),
            outwardYaw,
            occupied: false,
          });
        }
      }
    }

    this.wishSlots.sort((a, b) => {
      const aFront = Math.cos(a.outwardYaw);
      const bFront = Math.cos(b.outwardYaw);
      const aMidBias = 1 - Math.abs(a.tierIndex - 2.6) * 0.22;
      const bMidBias = 1 - Math.abs(b.tierIndex - 2.6) * 0.22;
      return bFront * 0.55 + bMidBias * 0.45 - (aFront * 0.55 + aMidBias * 0.45);
    });
  }

  private setupRibbonsAndTopper(gltf: GLTF, palette: PaletteConfig): void {
    const baseRibbon = new THREE.Color(palette.ribbonColor);
    const warmComplement = baseRibbon.clone().offsetHSL(-0.025, 0.04, -0.03);

    this.ribbonAMaterial = new THREE.MeshPhysicalMaterial({
      color: baseRibbon,
      metalness: 0.88,
      roughness: 0.22,
      clearcoat: 0.28,
      clearcoatRoughness: 0.22,
      sheen: 0.22,
      sheenColor: new THREE.Color(0xfff0c8),
      envMapIntensity: 1.05,
    });
    this.ribbonBMaterial = new THREE.MeshPhysicalMaterial({
      color: warmComplement,
      metalness: 0.86,
      roughness: 0.24,
      clearcoat: 0.28,
      clearcoatRoughness: 0.24,
      sheen: 0.22,
      sheenColor: new THREE.Color(0xffe4cc),
      envMapIntensity: 1.02,
    });
    this.topperMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xf6cf65,
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 0.35,
      clearcoatRoughness: 0.12,
      emissive: new THREE.Color(palette.coreLightColor),
      emissiveIntensity: this.animState.topperEmissive,
      envMapIntensity: 1.35,
    });

    this.disposableMaterials.push(
      this.ribbonAMaterial,
      this.ribbonBMaterial,
      this.topperMaterial,
    );

    gltf.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      this.disposeOriginalMaterial(obj.material);
      this.disposableGeometries.push(obj.geometry);

      if (obj.name === 'ribbon_a') {
        obj.material = this.ribbonAMaterial!;
        this.ribbonA = obj;
      } else if (obj.name === 'ribbon_b') {
        obj.material = this.ribbonBMaterial!;
        this.ribbonB = obj;
      } else if (obj.name === 'star_topper') {
        obj.material = this.topperMaterial!;
        this.starTopper = obj;
      }
    });

    if (this.starTopper) {
      const jewelGeo = new THREE.OctahedronGeometry(0.056, 0);
      this.topperCoreMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xfff8e6,
        emissive: new THREE.Color(palette.coreLightColor),
        emissiveIntensity: this.animState.topperCoreEmissive,
        roughness: 0.05,
        metalness: 0.1,
        flatShading: true,
      });
      this.topperCoreJewel = new THREE.Mesh(jewelGeo, this.topperCoreMaterial);
      this.topperCoreJewel.position.set(0, 0.43, 0);
      this.starTopper.add(this.topperCoreJewel);
      this.disposableGeometries.push(jewelGeo);
      this.disposableMaterials.push(this.topperCoreMaterial);
    }

    this.ribbonsGroup.add(gltf.scene);
  }

  /**
   * Styles the split `gift_k_box` (matte velvet paper tinted by `palette.giftWrapColors`)
   * and `gift_k_ribbon` (contrasting metallic satin gold tinted by `palette.giftRibbonColor`)
   * and wires all 5 gifts for interactive hover/click reveals.
   */
  private setupGifts(gltf: GLTF, palette: PaletteConfig): void {
    const ribbonColor = new THREE.Color(palette.giftRibbonColor);

    for (const spec of GIFT_SPECS) {
      const groupObj = gltf.scene.getObjectByName(spec.id);
      if (!groupObj) continue;

      const wrapColor = new THREE.Color(palette.giftWrapColors[spec.index]);
      const sheenColor = wrapColor.clone().offsetHSL(0, 0.06, 0.2);

      const boxMat = new THREE.MeshPhysicalMaterial({
        color: wrapColor,
        metalness: 0.04,
        roughness: 0.62,
        clearcoat: 0.08,
        clearcoatRoughness: 0.48,
        sheen: 0.72,
        sheenRoughness: 0.46,
        sheenColor,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
        envMapIntensity: 0.42,
      });

      const ribbonMat = new THREE.MeshPhysicalMaterial({
        color: ribbonColor.clone(),
        metalness: 0.92,
        roughness: 0.19,
        clearcoat: 0.35,
        clearcoatRoughness: 0.15,
        emissive: ribbonColor.clone(),
        emissiveIntensity: 0.03,
        envMapIntensity: 1.32,
      });

      this.disposableMaterials.push(boxMat, ribbonMat);

      let boxMesh: THREE.Mesh | null = null;
      let ribbonMesh: THREE.Mesh | null = null;

      groupObj.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        child.castShadow = true;
        child.receiveShadow = true;
        this.disposeOriginalMaterial(child.material);
        this.disposableGeometries.push(child.geometry);
        child.userData.giftId = spec.id;

        if (child.name.endsWith('_ribbon')) {
          child.material = ribbonMat;
          ribbonMesh = child;
        } else {
          child.material = boxMat;
          boxMesh = child;
        }
        this.giftMeshes.push(child);
      });

      this.gifts.push({
        id: spec.id,
        spec,
        group: groupObj,
        boxMesh,
        ribbonMesh,
        boxMat,
        ribbonMat,
        restY: groupObj.position.y,
        hoverLift: 0,
        bounceY: 0,
        bounceScaleY: 1,
        hoverEmissive: 0,
        burstEmissive: 0,
      });
    }

    this.giftsGroup.add(gltf.scene);
  }

  private getTargetOrnamentColor(palette: PaletteConfig, colorSlot: number, crystalFactor: number): THREE.Color {
    const base = new THREE.Color(palette.ornamentColors[colorSlot % palette.ornamentColors.length]);
    if (crystalFactor > 0.001) {
      base.lerp(this.diamondCrystalTint, crystalFactor * 0.58);
    }
    return base;
  }

  private syncTierChildAnchors(): void {
    for (const tier of this.tiers) {
      tier.mesh.scale.set(tier.scaleState.xz, tier.scaleState.y, tier.scaleState.xz);
    }

    for (const orn of this.ornaments) {
      const tier = this.tiers[orn.tierIndex];
      if (!tier) continue;
      const sXZ = tier.scaleState.xz;
      const sY = tier.scaleState.y;
      orn.pendulumPivot.position.set(
        orn.tipAttachRest.x * sXZ,
        orn.tipAttachRest.y * sY,
        orn.tipAttachRest.z * sXZ,
      );
    }

    for (const tier of this.tiers) {
      const sXZ = tier.scaleState.xz;
      const sY = tier.scaleState.y;
      for (const child of tier.wishGroup.children) {
        const rest = child.userData.restLocalPos as THREE.Vector3 | undefined;
        if (rest) {
          child.position.set(rest.x * sXZ, rest.y * sY, rest.z * sXZ);
        }
      }
    }

    this.onTierScaleChange?.();
  }

  public setBloom(open: boolean): void {
    this.bloomOpen = open;

    if (this.bloomTimeline) {
      this.bloomTimeline.kill();
      this.bloomTimeline = null;
    }

    const duration = 1.75;
    const tl = gsap.timeline({
      defaults: { duration, ease: 'power3.inOut' },
      onUpdate: () => {
        this.syncTierChildAnchors();
        if (this.crystalMaterial) {
          this.crystalMaterial.emissiveIntensity = this.animState.crystalEmissive;
        }
        for (const m of this.gearBrassMaterials) {
          m.emissiveIntensity = this.animState.gearEmissive;
        }
        if (this.topperMaterial) {
          this.topperMaterial.emissiveIntensity =
            this.animState.topperEmissive + this.animState.topperPulse * 0.35;
        }
      },
    });

    if (this.windupKeyMesh) {
      const targetKeyRot = open
        ? this.windupKeyMesh.rotation.x + Math.PI * 4
        : this.windupKeyMesh.rotation.x - Math.PI * 4;
      tl.to(
        this.windupKeyMesh.rotation,
        { x: targetKeyRot, duration: duration * 0.82, ease: 'power2.inOut' },
        0,
      );
    }

    tl.to(
      this.animState,
      {
        bloomProgress: open ? 1.0 : 0.0,
        gearSpeedMul: open ? 3.2 : 1.0,
        crystalEmissive: open ? 1.38 : 0.65,
        gearEmissive: open ? 0.06 : 0.02,
        topperEmissive: open ? 0.26 : 0.14,
        topperCoreEmissive: open ? 1.82 : 1.45,
        topperBaseY: open ? STAR_TOPPER_OPEN_Y : STAR_TOPPER_CLOSED_Y,
      },
      0,
    );

    const staggerBase = 0.032;
    for (let i = 0; i < this.tiers.length; i++) {
      const tier = this.tiers[i];
      const { spec } = tier;
      const delay = open ? i * staggerBase : (this.tiers.length - 1 - i) * staggerBase;
      const tierDur = duration - (this.tiers.length - 1) * staggerBase;

      tl.to(
        tier.pivotGroup.position,
        {
          y: open ? spec.baseY + spec.openOffsetY : spec.baseY,
          duration: tierDur,
        },
        delay,
      ).to(
        tier.scaleState,
        {
          y: open ? spec.openScaleY : 1.0,
          xz: open ? spec.openScaleXZ : 1.0,
          duration: tierDur,
        },
        delay,
      );

      if (!open) {
        const currY = tier.pivotGroup.rotation.y;
        const nearestRest = Math.round(currY / (Math.PI * 2)) * (Math.PI * 2);
        tl.to(
          tier.pivotGroup.rotation,
          { y: nearestRest, duration: tierDur, ease: 'power3.inOut' },
          delay,
        );
      }
    }

    tl.to(
      this.telescopingRodGroup.position,
      { y: open ? STAR_TOPPER_OPEN_Y - STAR_TOPPER_CLOSED_Y : 0 },
      0.04,
    );

    const ribbons = [this.ribbonA, this.ribbonB];
    for (const rib of ribbons) {
      if (!rib) continue;
      tl.to(
        rib.scale,
        {
          x: open ? 1.42 : 1.0,
          y: open ? 1.46 : 1.0,
          z: open ? 1.42 : 1.0,
        },
        0.03,
      ).to(rib.position, { y: open ? -0.28 : 0.0 }, 0.03);

      if (!open) {
        const currRot = rib.rotation.y;
        const nearestRest = Math.round(currRot / (Math.PI * 2)) * (Math.PI * 2);
        tl.to(rib.rotation, { y: nearestRest, ease: 'power3.inOut' }, 0.03);
      }
    }

    this.bloomTimeline = tl;
  }

  public applyPalette(palette: PaletteConfig, animate = true): void {
    this.currentPalette = palette;

    if (this.paletteTimeline) {
      this.paletteTimeline.kill();
      this.paletteTimeline = null;
    }

    const targetFoliage = new THREE.Color(palette.foliageColor);
    const targetSheen = new THREE.Color(palette.foliageSheenColor);
    const targetRibbonA = new THREE.Color(palette.ribbonColor);
    const targetRibbonB = targetRibbonA.clone().offsetHSL(-0.025, 0.04, -0.03);
    const targetCrystal = new THREE.Color(palette.crystalColor);
    const targetCore = new THREE.Color(palette.coreLightColor);
    const targetGiftRibbon = new THREE.Color(palette.giftRibbonColor);
    const cf = this.crystalFinishEnabled ? 1 : 0;

    if (!animate) {
      if (this.foliageMaterial) {
        this.foliageMaterial.color.copy(targetFoliage);
        this.foliageMaterial.sheenColor.copy(targetSheen);
      }
      this.ribbonAMaterial?.color.copy(targetRibbonA);
      this.ribbonBMaterial?.color.copy(targetRibbonB);
      if (this.crystalMaterial) {
        this.crystalMaterial.color.copy(targetCrystal);
        this.crystalMaterial.emissive.copy(targetCore);
      }
      this.topperMaterial?.emissive.copy(targetCore);
      this.topperCoreMaterial?.emissive.copy(targetCore);

      for (const orn of this.ornaments) {
        const c = this.getTargetOrnamentColor(palette, orn.colorSlot, cf);
        orn.material.color.copy(c);
        orn.material.emissive.copy(c);
      }

      for (const gift of this.gifts) {
        const wc = new THREE.Color(palette.giftWrapColors[gift.spec.index]);
        const sc = wc.clone().offsetHSL(0, 0.06, 0.2);
        gift.boxMat.color.copy(wc);
        gift.boxMat.sheenColor.copy(sc);
        gift.ribbonMat.color.copy(targetGiftRibbon);
        gift.ribbonMat.emissive.copy(targetGiftRibbon);
      }
      return;
    }

    const tl = gsap.timeline({
      defaults: { duration: 0.9, ease: 'power2.inOut' },
    });

    if (this.foliageMaterial) {
      tl.to(this.foliageMaterial.color, { r: targetFoliage.r, g: targetFoliage.g, b: targetFoliage.b }, 0)
        .to(this.foliageMaterial.sheenColor, { r: targetSheen.r, g: targetSheen.g, b: targetSheen.b }, 0);
    }
    if (this.ribbonAMaterial) {
      tl.to(this.ribbonAMaterial.color, { r: targetRibbonA.r, g: targetRibbonA.g, b: targetRibbonA.b }, 0);
    }
    if (this.ribbonBMaterial) {
      tl.to(this.ribbonBMaterial.color, { r: targetRibbonB.r, g: targetRibbonB.g, b: targetRibbonB.b }, 0);
    }
    if (this.crystalMaterial) {
      tl.to(this.crystalMaterial.color, { r: targetCrystal.r, g: targetCrystal.g, b: targetCrystal.b }, 0)
        .to(this.crystalMaterial.emissive, { r: targetCore.r, g: targetCore.g, b: targetCore.b }, 0);
    }
    if (this.topperMaterial) {
      tl.to(this.topperMaterial.emissive, { r: targetCore.r, g: targetCore.g, b: targetCore.b }, 0);
    }
    if (this.topperCoreMaterial) {
      tl.to(this.topperCoreMaterial.emissive, { r: targetCore.r, g: targetCore.g, b: targetCore.b }, 0);
    }

    for (const orn of this.ornaments) {
      const c = this.getTargetOrnamentColor(palette, orn.colorSlot, cf);
      tl.to(orn.material.color, { r: c.r, g: c.g, b: c.b }, 0)
        .to(orn.material.emissive, { r: c.r, g: c.g, b: c.b }, 0);
    }

    for (const gift of this.gifts) {
      const wc = new THREE.Color(palette.giftWrapColors[gift.spec.index]);
      const sc = wc.clone().offsetHSL(0, 0.06, 0.2);
      tl.to(gift.boxMat.color, { r: wc.r, g: wc.g, b: wc.b }, 0)
        .to(gift.boxMat.sheenColor, { r: sc.r, g: sc.g, b: sc.b }, 0)
        .to(gift.ribbonMat.color, { r: targetGiftRibbon.r, g: targetGiftRibbon.g, b: targetGiftRibbon.b }, 0)
        .to(gift.ribbonMat.emissive, { r: targetGiftRibbon.r, g: targetGiftRibbon.g, b: targetGiftRibbon.b }, 0);
    }

    this.paletteTimeline = tl;
  }

  /**
   * Morphs all 77 ornaments smoothly between classic jewel lacquer and
   * ultra-luminous Spun-Crystal Glass (high iridescence + diamond brilliance).
   */
  public setCrystalFinish(enabled: boolean): void {
    this.crystalFinishEnabled = enabled;
    if (this.crystalTimeline) {
      this.crystalTimeline.kill();
      this.crystalTimeline = null;
    }

    const palette = this.currentPalette;
    const cf = enabled ? 1 : 0;

    const tl = gsap.timeline({
      defaults: { duration: 0.9, ease: 'power2.inOut' },
    });
    tl.to(this.animState, { crystalFinishFactor: cf }, 0);

    for (const orn of this.ornaments) {
      const targetRough = enabled ? 0.04 : orn.isFaceted ? 0.1 : 0.14;
      const targetMetal = enabled ? 0.14 : orn.isFaceted ? 0.24 : 0.48;
      const targetIrid = enabled ? 1.0 : 0.55;
      const targetIor = enabled ? 1.62 : 1.38;
      const targetEnv = enabled ? 1.92 : 1.25;
      const targetBaseEm = enabled ? 0.155 : 0.075;

      tl.to(
        orn.material,
        {
          roughness: targetRough,
          metalness: targetMetal,
          iridescence: targetIrid,
          iridescenceIOR: targetIor,
          envMapIntensity: targetEnv,
        },
        0,
      ).to(orn, { baseEmissive: targetBaseEm }, 0);

      if (palette) {
        const c = this.getTargetOrnamentColor(palette, orn.colorSlot, cf);
        tl.to(orn.material.color, { r: c.r, g: c.g, b: c.b }, 0)
          .to(orn.material.emissive, { r: c.r, g: c.g, b: c.b }, 0);
      }
    }

    this.crystalTimeline = tl;
  }

  public setWindDragging(dragging: boolean): void {
    this.windDragging = dragging;
  }

  /** Applies incremental drag rotation to the 3D brass wind-up key & raises mainspring tension. */
  public applyWindKeyDelta(deltaRad: number, emitPulse = true): void {
    if (!Number.isFinite(deltaRad) || Math.abs(deltaRad) < 1e-5) return;

    if (this.windupKeyMesh) {
      this.windupKeyMesh.rotation.x += deltaRad;
    }

    // Winding adds positive mainspring tension (both directions tighten the spring gracefully on touch/drag)
    const deltaTension = Math.abs(deltaRad) / (Math.PI * 2.8);
    this.windTension = Math.min(1, this.windTension + deltaTension);

    if (emitPulse) {
      this.ratchetAccumRad += Math.abs(deltaRad);
      while (this.ratchetAccumRad >= RATCHET_NOTCH_RAD) {
        this.ratchetAccumRad -= RATCHET_NOTCH_RAD;
        this.getKeyholeWorldPosition(this.tempKeyholePos);
        this.windListeners.onWindUpPulse?.(this.windTension, deltaTension, this.tempKeyholePos);
      }
    }

    if (Math.abs(this.windTension - this.lastReportedTension) > 0.008) {
      this.lastReportedTension = this.windTension;
      this.windListeners.onWindTensionChange?.(this.windTension);
    }
  }

  /** Programmatic/click horological wind-up impulse: smoothly spins key & fires ratchet ticks. */
  public windKey(impulse = 0.28): void {
    const safeImpulse = THREE.MathUtils.clamp(impulse, 0.08, 0.85);
    const totalRad = safeImpulse * Math.PI * 2.75;

    if (this.windClickTween) {
      this.windClickTween.kill();
      this.windClickTween = null;
    }

    const driver = { prev: 0 };
    this.windClickTween = gsap.to(driver, {
      prev: totalRad,
      duration: 0.42,
      ease: 'power2.out',
      onUpdate: () => {
        // Compute incremental turn each frame for realistic rapid Swiss ratchet ticks
        const now = driver.prev;
        const last = (driver as { last?: number }).last ?? 0;
        (driver as { last?: number }).last = now;
        const step = now - last;
        if (step > 0) {
          this.applyWindKeyDelta(step, true);
        }
      },
      onComplete: () => {
        this.windClickTween = null;
      },
    });
  }

  /** Imparts a 2D damped pendulum spring impulse (in world-space push vector) to an ornament. */
  public impulseOrnamentPendulum(
    orn: InteractiveOrnament,
    worldPush: THREE.Vector3,
    strength = 1.0,
    triggerGlint = false,
  ): void {
    const tier = this.tiers[orn.tierIndex];
    if (!tier) return;

    // Transform world push direction into the tier's local space
    tier.ornamentGroup.getWorldQuaternion(this.tempQuatInv).invert();
    this.tempLocalVec.copy(worldPush).applyQuaternion(this.tempQuatInv);

    // Pushing toward +X swings the hanging bob toward +X => rotation around +Z is +angleZ
    // Pushing toward +Z swings the hanging bob toward +Z => rotation around -X is -angleX
    orn.velZ = THREE.MathUtils.clamp(orn.velZ + this.tempLocalVec.x * strength, -6.5, 6.5);
    orn.velX = THREE.MathUtils.clamp(orn.velX - this.tempLocalVec.z * strength, -6.5, 6.5);

    if (triggerGlint) {
      gsap.killTweensOf(orn, 'glintBoost');
      orn.glintBoost = 1.25;
      gsap.to(orn, {
        glintBoost: 0,
        duration: 0.68,
        ease: 'power2.out',
      });
    }
  }

  public getGiftById(id: GiftId): GiftRig | null {
    return this.gifts.find((g) => g.id === id) ?? null;
  }

  public setGiftHover(gift: GiftRig, hovering: boolean): void {
    gsap.killTweensOf(gift, 'hoverLift,hoverEmissive');
    gsap.to(gift, {
      hoverLift: hovering ? 0.024 : 0,
      hoverEmissive: hovering ? 0.3 : 0,
      duration: hovering ? 0.24 : 0.3,
      ease: 'power2.out',
    });
  }

  /** Joyful spring lid-hop bounce & ribbon gleam when clicking one of the 5 couture gifts. */
  public triggerGiftBounce(gift: GiftRig): void {
    gsap.killTweensOf(gift, 'bounceY,bounceScaleY,burstEmissive');

    const tl = gsap.timeline();
    tl.to(gift, { bounceY: 0.11, bounceScaleY: 1.12, burstEmissive: 0.85, duration: 0.16, ease: 'power2.out' }, 0)
      .to(gift, { bounceY: 0, bounceScaleY: 0.92, duration: 0.16, ease: 'power2.in' })
      .to(gift, { bounceScaleY: 1.0, burstEmissive: 0, duration: 0.56, ease: 'elastic.out(1.2, 0.35)' });
  }

  public setWindupKeyHover(hovering: boolean): void {
    gsap.killTweensOf(this.animState, 'windupHoverEmissive');
    gsap.to(this.animState, {
      windupHoverEmissive: hovering ? 0.58 : 0.0,
      duration: 0.25,
      ease: 'power2.out',
    });
  }

  public pulseTopper(boost = 0.55): void {
    gsap.killTweensOf(this.animState, 'topperPulse');
    this.animState.topperPulse = Math.max(this.animState.topperPulse, Math.min(boost, 0.85));
    gsap.to(this.animState, {
      topperPulse: 0,
      duration: 0.95,
      ease: 'power2.out',
    });
  }

  public update(dt: number, elapsed: number): void {
    if (this.disposed) return;

    // 0. Smoothly unwind mainspring tension over ~9s while gently reversing brass windup_key
    if (this.windTension > 0 && !this.windClickTween && !this.windDragging) {
      const prev = this.windTension;
      this.windTension = Math.max(0, this.windTension - WIND_DECAY_PER_SEC * dt);
      if (this.windupKeyMesh && !this.bloomTimeline?.isActive()) {
        this.windupKeyMesh.rotation.x -= (prev - this.windTension) * Math.PI * 2.4;
      }
      if (
        Math.abs(this.windTension - this.lastReportedTension) > 0.012 ||
        (this.windTension === 0 && this.lastReportedTension !== 0)
      ) {
        this.lastReportedTension = this.windTension;
        this.windListeners.onWindTensionChange?.(this.windTension);
      }
    }

    const wt = this.windTension;

    // 1. Exact Continuous Meshing Clockwork Animation (accelerated 1x -> 4.2x by windTension!)
    const windSpeedMul = 1.0 + wt * 3.2;
    const omega = 0.28 * this.animState.gearSpeedMul * windSpeedMul;
    if (this.gearLowerMain) {
      this.gearLowerMain.rotation.y += omega * dt;
    }
    if (this.gearLowerPinion) {
      // Exact 28:14 = -2.0x meshing ratio
      this.gearLowerPinion.rotation.y -= 2.0 * omega * dt;
    }
    if (this.gearMidMain) {
      this.gearMidMain.rotation.y -= 0.85 * omega * dt;
    }
    if (this.gearMidPinion) {
      // Exact -24:16 = -1.5x relative to mid main -> +1.275 * omega
      this.gearMidPinion.rotation.y += 1.275 * omega * dt;
    }
    if (this.gearUpperCrown) {
      this.gearUpperCrown.rotation.y += 1.25 * omega * dt;
    }

    // 2. Dual-Axis Astrolabe Gimbal Precession around Crystal Heart
    const astSpeed = 0.32 * (0.55 + 0.75 * this.animState.bloomProgress) * (1.0 + wt * 2.4);
    if (this.astrolabeOuter) {
      this.astrolabeOuter.rotation.y += astSpeed * dt;
      this.astrolabeOuter.rotation.x = Math.sin(elapsed * (0.55 + wt * 0.45)) * 0.36;
      this.astrolabeOuter.rotation.z = Math.cos(elapsed * (0.42 + wt * 0.35)) * 0.18;
    }
    if (this.astrolabeInner) {
      this.astrolabeInner.rotation.y -= astSpeed * 1.48 * dt;
      this.astrolabeInner.rotation.x = Math.cos(elapsed * (0.78 + wt * 0.55)) * 0.52;
      this.astrolabeInner.rotation.z = Math.sin(elapsed * (0.64 + wt * 0.45)) * 0.32;
    }

    // 3. Levitating Faceted Crystal Heart spin & living prismatic pulse
    if (this.crystalHeart && this.crystalMaterial) {
      this.crystalHeart.rotation.y +=
        (0.5 + 0.85 * this.animState.bloomProgress) * (1.0 + wt * 1.9) * dt;
      this.crystalHeart.position.y =
        2.15 + Math.sin(elapsed * 2.1) * (0.012 + 0.016 * this.animState.bloomProgress);
      const heartBreath = Math.sin(elapsed * 2.4) * (0.08 + 0.18 * this.animState.bloomProgress);
      this.crystalMaterial.emissiveIntensity = Math.max(
        0.25,
        this.animState.crystalEmissive + heartBreath + wt * 0.52,
      );
    }

    // 4. Starburst Topper ceremonial spin, ethereal float & shimmer
    if (this.starTopper) {
      this.starTopper.rotation.y +=
        (0.28 + 0.22 * this.animState.bloomProgress) * (1.0 + wt * 1.35) * dt;
      this.starTopper.position.y = this.animState.topperBaseY + Math.sin(elapsed * 1.6) * 0.014;
      if (this.topperMaterial) {
        const starBreath = Math.sin(elapsed * 2.8) * 0.04;
        this.topperMaterial.emissiveIntensity =
          this.animState.topperEmissive + starBreath + this.animState.topperPulse * 0.35 + wt * 0.12;
      }
      if (this.topperCoreMaterial) {
        this.topperCoreMaterial.emissiveIntensity =
          this.animState.topperCoreEmissive +
          Math.sin(elapsed * 3.4) * 0.18 +
          this.animState.topperPulse * 0.9 +
          wt * 0.35;
      }
    }

    // 5. Wind-up key hover + tension glow
    if (this.windupKeyMaterial) {
      this.windupKeyMaterial.emissiveIntensity =
        0.02 + this.animState.windupHoverEmissive * 0.65 + this.animState.bloomProgress * 0.05 + wt * 0.22;
    }

    // 6. Open-state alternating counter-rotation on floating tiers & sweeping ribbons
    const bp = this.animState.bloomProgress;
    if (this.bloomOpen && bp > 0.02) {
      const driftBoost = 1.0 + wt * 1.8;
      for (const tier of this.tiers) {
        tier.pivotGroup.rotation.y += tier.spec.rotDir * 0.085 * bp * driftBoost * dt;
      }
      if (this.ribbonA) this.ribbonA.rotation.y += 0.105 * bp * driftBoost * dt;
      if (this.ribbonB) this.ribbonB.rotation.y -= 0.075 * bp * driftBoost * dt;
    }

    // 7. Damped 2D pendulum spring physics + hover/bounce + glint on all 77 ornaments
    const subDt = Math.min(dt, 0.033);
    for (const orn of this.ornaments) {
      const targetScale =
        orn.baseScale * orn.hoverScale * orn.bounceScale * (1 + orn.waveBoost * 0.09);
      const currScale = orn.mesh.scale.x;
      const nextScale = currScale + (targetScale - currScale) * Math.min(1, dt * 16);
      orn.mesh.scale.setScalar(nextScale);

      // Keep top hanging loop kissing the pivot even as ornament scales on hover/bounce
      orn.mesh.position.y = -0.118 * nextScale;

      // Damped harmonic pendulum spring with gentle salon breeze target
      const breezeX = Math.sin(elapsed * 1.15 + orn.swayPhase) * (0.015 + wt * 0.015);
      const breezeZ = Math.cos(elapsed * 1.38 + orn.swayPhase * 1.27) * (0.018 + wt * 0.015);
      const accX = -PENDULUM_STIFFNESS * (orn.angleX - breezeX) - PENDULUM_DAMPING * orn.velX;
      const accZ = -PENDULUM_STIFFNESS * (orn.angleZ - breezeZ) - PENDULUM_DAMPING * orn.velZ;
      orn.velX += accX * subDt;
      orn.velZ += accZ * subDt;
      orn.angleX = THREE.MathUtils.clamp(orn.angleX + orn.velX * subDt, -PENDULUM_MAX_ANGLE, PENDULUM_MAX_ANGLE);
      orn.angleZ = THREE.MathUtils.clamp(orn.angleZ + orn.velZ * subDt, -PENDULUM_MAX_ANGLE, PENDULUM_MAX_ANGLE);

      orn.pendulumPivot.rotation.x = orn.angleX;
      orn.pendulumPivot.rotation.z = orn.angleZ;
      orn.mesh.rotation.y = orn.restRotY + Math.sin(elapsed * 0.85 + orn.swayPhase) * 0.05;

      const shimmer = 0.018 * Math.sin(elapsed * 2.6 + orn.swayPhase * 1.7);
      orn.material.emissiveIntensity =
        orn.baseEmissive +
        shimmer +
        orn.hoverEmissive * 0.58 +
        orn.waveBoost * 0.85 +
        orn.glintBoost * 0.92;
    }

    // 8. Interactive Couture Gifts hover lift, bounce & metallic ribbon shimmer
    for (const gift of this.gifts) {
      gift.group.position.y = gift.restY + gift.hoverLift + gift.bounceY;
      gift.group.scale.set(
        1 / Math.sqrt(Math.max(gift.bounceScaleY, 0.5)),
        gift.bounceScaleY,
        1 / Math.sqrt(Math.max(gift.bounceScaleY, 0.5)),
      );
      gift.ribbonMat.emissiveIntensity = 0.03 + gift.hoverEmissive + gift.burstEmissive;
    }
  }

  private disposeOriginalMaterial(mat: THREE.Material | THREE.Material[]): void {
    if (Array.isArray(mat)) {
      for (const m of mat) m.dispose();
    } else {
      mat.dispose();
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.bloomTimeline?.kill();
    this.paletteTimeline?.kill();
    this.crystalTimeline?.kill();
    this.windClickTween?.kill();
    gsap.killTweensOf(this.animState);

    for (const orn of this.ornaments) {
      gsap.killTweensOf(orn);
    }
    for (const gift of this.gifts) {
      gsap.killTweensOf(gift);
    }
    for (const tex of this.disposableTextures) {
      tex.dispose();
    }
    for (const geo of this.disposableGeometries) {
      geo.dispose();
    }
    for (const mat of this.disposableMaterials) {
      mat.dispose();
    }
  }
}

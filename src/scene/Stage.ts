import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { CameraPresetId, PaletteConfig } from '../types';

export interface StageOptions {
  container: HTMLElement;
  initialPalette: PaletteConfig;
}

interface CameraFraming {
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS_CLOSED: Record<CameraPresetId, CameraFraming> = {
  hero: { position: [0.5, 2.65, 8.75], target: [0, 2.15, 0] },
  clockwork: { position: [2.1, 2.02, 3.2], target: [0, 1.82, 0] },
  crown: { position: [1.35, 4.98, 2.95], target: [0, 4.62, 0] },
  gifts: { position: [2.75, 1.18, 3.3], target: [0.15, 0.45, 0.55] },
};

const CAMERA_PRESETS_OPEN: Record<CameraPresetId, CameraFraming> = {
  hero: { position: [0.6, 3.42, 11.2], target: [0, 2.88, 0] },
  clockwork: { position: [2.15, 1.98, 3.28], target: [0, 1.75, 0] },
  crown: { position: [1.38, 6.86, 3.05], target: [0, 6.5, 0] },
  gifts: { position: [2.75, 1.18, 3.3], target: [0.15, 0.45, 0.55] },
};

const BLOOM_STRENGTH_SCALE = 0.48;
const BLOOM_OPEN_BOOST = 0.06;
const BASE_AUTO_ROTATE_SPEED = 0.48;
const FOG_DENSITY = 0.036;

/**
 * Builds a high-contrast dark-salon haute-joaillerie studio scene for PMREM reflections:
 * deep obsidian backdrop with crisp warm champagne & cool moonlit softbox strips so
 * brass gears, blown-glass jewels, and marble bevels catch Cartier specular highlights
 * without washing out dark shadows or turning obsidian surfaces chalky.
 */
function createDarkSalonEnvironmentScene(): THREE.Scene {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x020308);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const addPanel = (
    w: number,
    h: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
    r: number,
    g: number,
    b: number,
  ): void => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(r, g, b),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    geometries.push(geo);
    materials.push(mat);
  };

  // Warm champagne key softbox (upper front-right)
  addPanel(4.2, 6.0, [7.5, 7.2, 6.5], [0, 2.0, 0], 4.2, 3.45, 2.25);
  // Cool moonlit sapphire rim strip (upper back-left)
  addPanel(3.4, 6.5, [-7.8, 6.0, -6.0], [0, 2.2, 0], 1.75, 2.45, 3.9);
  // Tall vertical pearl jewelry strip light (left catchlight on baubles)
  addPanel(1.3, 8.2, [-8.5, 3.2, 2.6], [0, 2.4, 0], 2.15, 1.98, 1.82);
  // Tall vertical amber-gold strip light (right-rear catchlight on brass gears & flutes)
  addPanel(1.4, 7.6, [8.2, 3.6, -3.4], [0, 2.2, 0], 2.75, 2.05, 1.15);
  // Subtle warm zenith gallery ring panel
  addPanel(4.0, 4.0, [0.4, 10.5, 0.6], [0, 2.0, 0], 1.35, 1.28, 1.18);
  // Subtle deep midnight-gold low bounce strip (keeps brass gear undersides readable)
  addPanel(5.5, 1.4, [0, 0.8, 9.0], [0, 1.5, 0], 0.45, 0.36, 0.24);

  envScene.userData.disposeEnv = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return envScene;
}

/**
 * 100% seamless spherical 3D-direction sky dome shader.
 * Evaluated purely from continuous normalized 3D `vec3 d = normalize(vWorldDir)`
 * (no 2D UV wrap, no atan() seam, no polar pinch, no rectangular masks).
 */
const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uSkyTop;
  uniform vec3 uSkyBottom;
  uniform vec3 uFogColor;
  uniform vec3 uAuroraPrimary;
  uniform vec3 uAuroraSecondary;
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.04 + vec3(7.3, 11.1, 5.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vWorldDir);
    float h = clamp(d.y, 0.0, 1.0);

    // Rich midnight zenith-to-horizon twilight gradient melting seamlessly into FogExp2
    float grad = pow(h, 0.56);
    vec3 col = mix(uSkyBottom, uSkyTop, grad);

    // Horizon atmospheric veil matching distant floor fog to the exact bit (zero horizon seam!)
    float horizonFogMix = smoothstep(0.16, 0.0, d.y);
    col = mix(col, uFogColor, horizonFogMix);

    // Silky continuous 3D-noise Aurora Borealis curtains (zero atan seam!)
    float altMask = smoothstep(0.03, 0.24, d.y) * smoothstep(0.88, 0.30, d.y);
    if (altMask > 0.001) {
      float t = uTime * 0.055;
      // Continuous horizontal spherical projection warped by slow 3D FBM
      vec3 pBase = vec3(d.x * 2.4 + t * 0.7, d.y * 0.85 - t * 0.25, d.z * 2.4 - t * 0.5);
      float warp = fbm3(pBase);

      // Primary undulating aurora ribbon sheet
      vec3 pSheet1 = vec3(d.x * 3.6 + warp * 1.45, d.y * 1.35, d.z * 3.6 - warp * 1.25);
      float n1 = fbm3(pSheet1 + vec3(0.0, -t * 0.35, 0.0));
      float ribbon1 = smoothstep(0.46, 0.76, n1);

      // Vertical pleated drapery shimmer evaluated continuously in 3D XZ
      float pleats = 0.55 + 0.45 * noise3(vec3(d.x * 9.5 + warp * 2.2, d.y * 0.65, d.z * 9.5 - warp * 2.2) + vec3(t * 1.1, 0.0, -t * 0.8));

      // Secondary wispy upper aurora veil
      vec3 pSheet2 = vec3(d.x * 2.8 - warp * 1.1, d.y * 1.8 + t * 0.22, d.z * 2.8 + warp * 1.3);
      float n2 = fbm3(pSheet2 + vec3(4.2, 1.7, 9.1));
      float ribbon2 = smoothstep(0.50, 0.80, n2);

      vec3 auroraCol = mix(uAuroraPrimary, uAuroraSecondary, clamp(n2 * 0.95 + (1.0 - h) * 0.25, 0.0, 1.0));
      float energy = (ribbon1 * pleats * 0.19 + ribbon2 * 0.11) * altMask;
      col += auroraCol * energy;
    }

    // Seamless 3D-cell-hashed starfield (zero polar pinch or UV seam)
    float starMask = smoothstep(0.02, 0.22, d.y);
    if (starMask > 0.001) {
      // Layer 1: crisp distant pinpoint stars
      vec3 g1 = d * 138.0;
      vec3 id1 = floor(g1);
      vec3 lv1 = fract(g1) - 0.5;
      float r1 = hash31(id1);
      if (r1 > 0.968) {
        vec3 jitter = vec3(hash31(id1 + 11.7), hash31(id1 + 27.3), hash31(id1 + 43.1)) - 0.5;
        float dist = length(lv1 - jitter * 0.52);
        float core = smoothstep(0.15, 0.015, dist);
        float twinkle = 0.56 + 0.44 * sin(uTime * (1.8 + r1 * 3.4) + r1 * 90.0);
        vec3 starTint = mix(vec3(0.86, 0.92, 1.0), vec3(1.0, 0.91, 0.72), fract(r1 * 41.3));
        col += starTint * core * twinkle * starMask * 0.78;
      }

      // Layer 2: rarer luminous jewel stars
      vec3 g2 = d * 70.0;
      vec3 id2 = floor(g2);
      vec3 lv2 = fract(g2) - 0.5;
      float r2 = hash31(id2 + 19.4);
      if (r2 > 0.986) {
        vec3 jitter = vec3(hash31(id2 + 5.1), hash31(id2 + 13.7), hash31(id2 + 31.9)) - 0.5;
        float dist = length(lv2 - jitter * 0.44);
        float core = smoothstep(0.12, 0.01, dist);
        float halo = exp(-dist * 13.0) * 0.30;
        float twinkle = 0.65 + 0.35 * sin(uTime * (2.2 + r2 * 3.8) + r2 * 130.0);
        vec3 starTint = mix(vec3(1.0, 0.95, 0.84), uAuroraPrimary + vec3(0.45), 0.22);
        col += starTint * (core + halo) * twinkle * starMask * 1.02;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Custom linear-HDR dark obsidian Reflector shader:
 * - Soft 5-tap micro-blur for polished stone feel (never harsh bathroom mirror)
 * - Radial distance fade so reflection blooms cleanly beneath plinth, gifts & lower skirt
 * - Exact Exp2 distance fog melting invisibly into the midnight horizon
 * - No internal tonemapping/colorspace pass (handled once cleanly by EffectComposer OutputPass)
 */
const OBSIDIAN_REFLECTOR_SHADER = {
  name: 'ObsidianReflectorShader',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uFogColor: { value: new THREE.Color(0x0b1228) },
    uFogDensity: { value: FOG_DENSITY },
    uFloorBase: { value: new THREE.Color(0x04060d) },
    uReflectStrength: { value: 0.72 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorldPos;
    varying float vFogDepth;

    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vec4 mvPos = viewMatrix * wp;
      vFogDepth = -mvPos.z;
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    uniform vec3 uFloorBase;
    uniform float uReflectStrength;

    varying vec4 vUv;
    varying vec3 vWorldPos;
    varying float vFogDepth;

    void main() {
      // Soft 5-tap stone micro-blur in projected reflection UV space
      vec2 projUv = clamp(vUv.xy / max(vUv.w, 0.0001), vec2(0.004), vec2(0.996));
      vec2 texel = vec2(0.0024, 0.0024);
      vec3 refl = texture2D(tDiffuse, projUv).rgb * 0.36;
      refl += texture2D(tDiffuse, projUv + vec2(texel.x, 0.0)).rgb * 0.16;
      refl += texture2D(tDiffuse, projUv - vec2(texel.x, 0.0)).rgb * 0.16;
      refl += texture2D(tDiffuse, projUv + vec2(0.0, texel.y)).rgb * 0.16;
      refl += texture2D(tDiffuse, projUv - vec2(0.0, texel.y)).rgb * 0.16;

      // Clamp extreme specular spikes in reflection so obsidian floor stays sleek & dark
      refl = min(refl, vec3(2.2));

      float r = length(vWorldPos.xz);
      float radialFade = smoothstep(11.5, 2.2, r);
      vec3 litObsidian = uFloorBase + refl * color * uReflectStrength * radialFade;

      // Match Three.js FogExp2 exactly so outer radius melts invisibly into horizon
      float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
      vec3 finalCol = mix(litObsidian, uFogColor, clamp(fogFactor, 0.0, 1.0));

      gl_FragColor = vec4(finalCol, 1.0);
    }
  `,
};

const FLOOR_HALO_VERTEX_SHADER = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLOOR_HALO_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uRingColor;
  uniform float uBloomFactor;
  uniform float uTime;
  varying vec2 vPos;

  void main() {
    float r = length(vPos);
    float ang = atan(vPos.y, vPos.x);

    // Subtle glowing salon aura radiating beneath the obsidian plinth
    float innerHalo = exp(-pow(max(r - 1.38, 0.0) / 1.35, 1.55)) * smoothstep(0.95, 1.48, r);
    float outerWash = exp(-pow(r / 4.2, 2.0)) * 0.24;
    float pulse = 0.92 + 0.08 * sin(uTime * 1.65);

    // Delicate engraved horological compass ticks & golden concentric hairline rings
    float ring1 = smoothstep(0.018, 0.002, abs(r - 1.56));
    float ring2 = smoothstep(0.014, 0.002, abs(r - 2.38));
    float ring3 = smoothstep(0.016, 0.002, abs(r - 3.35));
    float ring4 = smoothstep(0.012, 0.002, abs(r - 4.45));

    // 72 fine astrolabe degree ticks between r=2.38 and r=2.50
    float tickBand = smoothstep(2.37, 2.39, r) * smoothstep(2.53, 2.50, r);
    float ticks = pow(max(0.0, cos(ang * 36.0)), 28.0) * tickBand;

    // 12 cardinal ray notches at r=3.35..3.52
    float cardBand = smoothstep(3.33, 3.36, r) * smoothstep(3.56, 3.52, r);
    float cardinals = pow(max(0.0, cos(ang * 6.0)), 44.0) * cardBand;

    float metalLines = (ring1 * 0.62 + ring2 * 0.40 + ring3 * 0.32 + ring4 * 0.18 + ticks * 0.36 + cardinals * 0.46);
    float haloEnergy = (innerHalo * (0.10 + 0.34 * uBloomFactor) + outerWash * (0.06 + 0.22 * uBloomFactor)) * pulse;

    vec3 col = uCoreColor * haloEnergy * 0.56 + uRingColor * metalLines * (0.34 + 0.26 * uBloomFactor);
    float alpha = clamp(haloEnergy * 0.52 + metalLines * 0.46, 0.0, 0.62) * smoothstep(6.2, 4.5, r);

    gl_FragColor = vec4(col, alpha);
  }
`;

export class Stage {
  public readonly container: HTMLElement;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly composer: EffectComposer;
  public readonly bloomPass: UnrealBloomPass;
  public readonly controls: OrbitControls;

  public readonly coreLight: THREE.PointLight;
  public readonly crownLight: THREE.PointLight;

  private readonly renderTarget: THREE.WebGLRenderTarget;
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly fog: THREE.FogExp2;
  private readonly skyMesh: THREE.Mesh;
  private readonly skyUniforms: {
    uSkyTop: { value: THREE.Color };
    uSkyBottom: { value: THREE.Color };
    uFogColor: { value: THREE.Color };
    uAuroraPrimary: { value: THREE.Color };
    uAuroraSecondary: { value: THREE.Color };
    uTime: { value: number };
  };
  private readonly floorGroup: THREE.Group;
  private readonly floorReflector: Reflector;
  private readonly reflectorFogUniform: { value: THREE.Color };
  private readonly floorHaloUniforms: {
    uCoreColor: { value: THREE.Color };
    uRingColor: { value: THREE.Color };
    uBloomFactor: { value: number };
    uTime: { value: number };
  };

  private readonly keySpot: THREE.SpotLight;
  private readonly rimDir: THREE.DirectionalLight;
  private readonly fillLight: THREE.PointLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly brassFloorRings: THREE.Mesh[] = [];
  private readonly disposableGeometries: THREE.BufferGeometry[] = [];
  private readonly disposableMaterials: THREE.Material[] = [];

  private readonly bloomState = {
    factor: 0,
    baseBloomStrength: 0.3,
    bloomBoost: 0,
    coreBaseIntensity: 0.35,
    pulseBoost: 0,
    windTensionBoost: 0,
  };

  private currentPreset: CameraPresetId = 'hero';
  private userMovedCamera = false;
  private cameraTween: gsap.core.Timeline | null = null;
  private paletteTween: gsap.core.Timeline | null = null;
  private bloomTween: gsap.core.Timeline | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private readonly onWindowResizeBound: () => void;
  private readonly onControlStartBound: () => void;
  private disposed = false;

  constructor(options: StageOptions) {
    this.container = options.container;
    const palette = options.initialPalette;
    this.bloomState.baseBloomStrength = palette.bloomStrength * BLOOM_STRENGTH_SCALE;

    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);

    // 1. Scene & Atmospheric Exponential Fog (melts floor invisibly into midnight horizon)
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(palette.fogColor, FOG_DENSITY);
    this.scene.fog = this.fog;

    // 2. Camera
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 160);
    const hero = CAMERA_PRESETS_CLOSED.hero;
    this.camera.position.set(hero.position[0], hero.position[1], hero.position[2]);

    // 3. Renderer (Cinema ACES Filmic + Soft 2048px PCF Shadows)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.outline = 'none';
    this.container.appendChild(this.renderer.domElement);

    // 4. Procedural Dark-Salon Haute-Joaillerie PMREM Reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const darkSalonEnv = createDarkSalonEnvironmentScene();
    this.envRT = pmrem.fromScene(darkSalonEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.88;
    (darkSalonEnv.userData.disposeEnv as (() => void) | undefined)?.();
    pmrem.dispose();

    // 5. Post-Processing Pipeline (MSAA HDR RenderTarget -> RenderPass -> Selective UnrealBloomPass -> OutputPass)
    const maxSamples = this.renderer.capabilities.maxSamples ?? 0;
    const sampleCount = maxSamples >= 4 ? 4 : maxSamples;
    this.renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(width * dpr)),
      Math.max(1, Math.floor(height * dpr)),
      {
        type: THREE.HalfFloatType,
        samples: sampleCount,
      },
    );
    this.composer = new EffectComposer(this.renderer, this.renderTarget);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      this.bloomState.baseBloomStrength,
      0.45,
      1.12,
    );
    this.composer.addPass(this.bloomPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    // 6. Seamless 3D Spherical Aurora Night Sky Dome (zero rectangular/atan seams!)
    this.skyUniforms = {
      uSkyTop: { value: new THREE.Color(palette.skyTop) },
      uSkyBottom: { value: new THREE.Color(palette.skyBottom) },
      uFogColor: { value: new THREE.Color(palette.fogColor) },
      uAuroraPrimary: { value: new THREE.Color(palette.auroraPrimary) },
      uAuroraSecondary: { value: new THREE.Color(palette.auroraSecondary) },
      uTime: { value: 0 },
    };
    const skyGeo = new THREE.SphereGeometry(95, 64, 48);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.name = 'velvet_sky_dome';
    this.scene.add(this.skyMesh);
    this.disposableGeometries.push(skyGeo);
    this.disposableMaterials.push(skyMat);

    // 7. Luxury Liquid-Obsidian Salon Floor (Real-time Reflector + Shadow Glaze + Brass Rings)
    this.floorGroup = new THREE.Group();
    this.floorGroup.name = 'obsidian_salon_floor';

    const reflectorGeo = new THREE.CircleGeometry(62, 128);
    this.floorReflector = new Reflector(reflectorGeo, {
      color: 0xd0d9ec,
      textureWidth: 512,
      textureHeight: 512,
      clipBias: 0.003,
      multisample: maxSamples >= 2 ? 2 : 0,
      shader: OBSIDIAN_REFLECTOR_SHADER,
    });
    this.floorReflector.rotation.x = -Math.PI / 2;
    this.floorReflector.position.y = 0;
    this.floorReflector.renderOrder = 0;
    this.floorReflector.name = 'obsidian_floor_reflector';
    const reflMat = this.floorReflector.material as THREE.ShaderMaterial;
    this.reflectorFogUniform = reflMat.uniforms.uFogColor as { value: THREE.Color };
    this.reflectorFogUniform.value.setHex(palette.fogColor);
    this.floorGroup.add(this.floorReflector);
    this.disposableGeometries.push(reflectorGeo);

    // Semi-transparent smoked-obsidian mirror glaze (receives crisp PCF shadows while letting
    // subtle liquid-obsidian floor reflections shimmer through!)
    const floorGlazeGeo = new THREE.CircleGeometry(62, 128);
    const floorGlazeMat = new THREE.MeshPhysicalMaterial({
      color: 0x05070e,
      roughness: 0.3,
      metalness: 0.14,
      clearcoat: 0.36,
      clearcoatRoughness: 0.24,
      reflectivity: 0.65,
      envMapIntensity: 0.28,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    });
    const floorGlazeMesh = new THREE.Mesh(floorGlazeGeo, floorGlazeMat);
    floorGlazeMesh.rotation.x = -Math.PI / 2;
    floorGlazeMesh.position.y = 0.0014;
    floorGlazeMesh.renderOrder = 1;
    floorGlazeMesh.receiveShadow = true;
    this.floorGroup.add(floorGlazeMesh);
    this.disposableGeometries.push(floorGlazeGeo);
    this.disposableMaterials.push(floorGlazeMat);

    // Delicate physical inlaid brass salon rings
    const ringMat = new THREE.MeshPhysicalMaterial({
      color: 0xc8a148,
      metalness: 0.92,
      roughness: 0.24,
      clearcoat: 0.24,
      envMapIntensity: 0.85,
    });
    this.disposableMaterials.push(ringMat);

    const ringSpecs: Array<[number, number]> = [
      [1.54, 1.575],
      [2.365, 2.392],
      [3.34, 3.368],
      [4.44, 4.462],
    ];
    for (const [rIn, rOut] of ringSpecs) {
      const rGeo = new THREE.RingGeometry(rIn, rOut, 96);
      const rMesh = new THREE.Mesh(rGeo, ringMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.y = 0.0022;
      rMesh.renderOrder = 2;
      rMesh.receiveShadow = true;
      this.floorGroup.add(rMesh);
      this.brassFloorRings.push(rMesh);
      this.disposableGeometries.push(rGeo);
    }

    // Custom GLSL Under-Plinth Glow Halo & Horological Compass Filigree
    this.floorHaloUniforms = {
      uCoreColor: { value: new THREE.Color(palette.coreLightColor) },
      uRingColor: { value: new THREE.Color(palette.ribbonColor) },
      uBloomFactor: { value: 0.0 },
      uTime: { value: 0 },
    };
    const haloGeo = new THREE.PlaneGeometry(13.2, 13.2);
    const haloMat = new THREE.ShaderMaterial({
      uniforms: this.floorHaloUniforms,
      vertexShader: FLOOR_HALO_VERTEX_SHADER,
      fragmentShader: FLOOR_HALO_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.y = 0.0026;
    haloMesh.renderOrder = 3;
    this.floorGroup.add(haloMesh);
    this.disposableGeometries.push(haloGeo);
    this.disposableMaterials.push(haloMat);

    this.scene.add(this.floorGroup);

    // 8. Multi-Point Haute-Couture Chiaroscuro Winter Salon Lighting (physical decay = 2)
    this.hemiLight = new THREE.HemisphereLight(0x6b84b8, 0x050812, 0.28);
    this.scene.add(this.hemiLight);

    // Warm Champagne Key SpotLight (2048px soft PCF shadows)
    this.keySpot = new THREE.SpotLight(0xffe4bc, 98, 30, Math.PI / 4.2, 0.65, 2);
    this.keySpot.position.set(5.4, 8.8, 6.4);
    this.keySpot.target.position.set(0, 2.1, 0);
    this.keySpot.castShadow = true;
    this.keySpot.shadow.mapSize.set(2048, 2048);
    this.keySpot.shadow.camera.near = 2.0;
    this.keySpot.shadow.camera.far = 24.0;
    this.keySpot.shadow.bias = -0.0004;
    this.keySpot.shadow.normalBias = 0.024;
    this.scene.add(this.keySpot);
    this.scene.add(this.keySpot.target);

    // Cool Moonlit Rim DirectionalLight (carves scalloped evergreen bough edges)
    this.rimDir = new THREE.DirectionalLight(0x8ec2ff, 1.15);
    this.rimDir.position.set(-5.8, 6.2, -5.4);
    this.scene.add(this.rimDir);

    // Subtle Warm Salon Fill Light (lifts front-left jewel gifts without flattening shadows)
    this.fillLight = new THREE.PointLight(0xffd7a8, 12, 16, 2);
    this.fillLight.position.set(-3.9, 2.3, 4.4);
    this.scene.add(this.fillLight);

    // Dynamic Core Crystal PointLight at (0, 2.15, 0) — illuminates gears & astrolabe richly
    this.coreLight = new THREE.PointLight(palette.coreLightColor, 0.35, 8.5, 2);
    this.coreLight.position.set(0, 2.15, 0);
    this.scene.add(this.coreLight);

    // Subtle Celestial Crown Accent Light tracking the Starburst Topper
    this.crownLight = new THREE.PointLight(palette.coreLightColor, 0.6, 5.5, 2);
    this.crownLight.position.set(0, 4.92, 0.48);
    this.scene.add(this.crownLight);

    // 9. OrbitControls with Silky Damping
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(hero.target[0], hero.target[1], hero.target[2]);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 14.0;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.482;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = BASE_AUTO_ROTATE_SPEED;
    this.controls.update();

    this.onControlStartBound = () => {
      this.userMovedCamera = true;
      if (this.cameraTween) {
        this.cameraTween.kill();
        this.cameraTween = null;
      }
    };
    this.controls.addEventListener('start', this.onControlStartBound);

    // 10. Responsive Resize Handling
    this.onWindowResizeBound = () => this.handleResize();
    window.addEventListener('resize', this.onWindowResizeBound);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  public handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);

    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
  }

  public setAutoRotate(enabled: boolean): void {
    this.controls.autoRotate = enabled;
  }

  public setControlsEnabled(enabled: boolean): void {
    this.controls.enabled = enabled;
  }

  public setWindTensionBoost(tension: number): void {
    const t = THREE.MathUtils.clamp(tension, 0, 1);
    this.bloomState.windTensionBoost = t;
    this.controls.autoRotateSpeed = BASE_AUTO_ROTATE_SPEED * (1.0 + t * 2.0);
  }

  public setCameraPreset(id: CameraPresetId, bloomOpen: boolean): void {
    this.currentPreset = id;
    this.userMovedCamera = false;
    const table = bloomOpen ? CAMERA_PRESETS_OPEN : CAMERA_PRESETS_CLOSED;
    const framing = table[id];
    this.animateCameraTo(framing, 1.25);
  }

  private animateCameraTo(framing: CameraFraming, duration: number): void {
    if (this.cameraTween) {
      this.cameraTween.kill();
      this.cameraTween = null;
    }
    const tl = gsap.timeline({
      defaults: { duration, ease: 'power3.inOut' },
      onComplete: () => {
        if (this.cameraTween === tl) {
          this.cameraTween = null;
        }
      },
    });
    tl.to(
      this.camera.position,
      {
        x: framing.position[0],
        y: framing.position[1],
        z: framing.position[2],
      },
      0,
    ).to(
      this.controls.target,
      {
        x: framing.target[0],
        y: framing.target[1],
        z: framing.target[2],
      },
      0,
    );
    this.cameraTween = tl;
  }

  public setBloomVisuals(open: boolean, duration = 1.75): void {
    if (this.bloomTween) {
      this.bloomTween.kill();
      this.bloomTween = null;
    }

    const tl = gsap.timeline({
      defaults: { duration, ease: 'power3.inOut' },
      onUpdate: () => {
        this.floorHaloUniforms.uBloomFactor.value = this.bloomState.factor;
        this.bloomPass.strength =
          this.bloomState.baseBloomStrength + this.bloomState.bloomBoost;
      },
    });

    tl.to(
      this.bloomState,
      {
        factor: open ? 1.0 : 0.0,
        bloomBoost: open ? BLOOM_OPEN_BOOST : 0.0,
        coreBaseIntensity: open ? 2.45 : 0.35,
      },
      0,
    )
      .to(
        this.crownLight.position,
        {
          y: open ? 6.84 : 4.92,
        },
        0,
      )
      .to(
        this.crownLight,
        {
          intensity: open ? 1.2 : 0.6,
        },
        0,
      )
      .to(
        this.scene,
        {
          environmentIntensity: open ? 1.06 : 0.88,
        },
        0,
      );

    this.bloomTween = tl;

    // Gracefully adapt camera framing for hero & crown presets when user hasn't dragged away
    if (
      !this.userMovedCamera &&
      (this.currentPreset === 'hero' || this.currentPreset === 'crown')
    ) {
      const table = open ? CAMERA_PRESETS_OPEN : CAMERA_PRESETS_CLOSED;
      this.animateCameraTo(table[this.currentPreset], Math.max(duration * 0.94, 1.2));
    }
  }

  public applyPalette(palette: PaletteConfig, animate = true): void {
    if (this.paletteTween) {
      this.paletteTween.kill();
      this.paletteTween = null;
    }

    const targetSkyTop = new THREE.Color(palette.skyTop);
    const targetSkyBottom = new THREE.Color(palette.skyBottom);
    const targetFog = new THREE.Color(palette.fogColor);
    const targetCore = new THREE.Color(palette.coreLightColor);
    const targetRibbon = new THREE.Color(palette.ribbonColor);
    const targetAuroraPrimary = new THREE.Color(palette.auroraPrimary);
    const targetAuroraSecondary = new THREE.Color(palette.auroraSecondary);

    const scaledBloom = palette.bloomStrength * BLOOM_STRENGTH_SCALE;

    if (!animate) {
      this.skyUniforms.uSkyTop.value.copy(targetSkyTop);
      this.skyUniforms.uSkyBottom.value.copy(targetSkyBottom);
      this.skyUniforms.uFogColor.value.copy(targetFog);
      this.skyUniforms.uAuroraPrimary.value.copy(targetAuroraPrimary);
      this.skyUniforms.uAuroraSecondary.value.copy(targetAuroraSecondary);
      this.fog.color.copy(targetFog);
      this.reflectorFogUniform.value.copy(targetFog);
      this.coreLight.color.copy(targetCore);
      this.crownLight.color.copy(targetCore);
      this.floorHaloUniforms.uCoreColor.value.copy(targetCore);
      this.floorHaloUniforms.uRingColor.value.copy(targetRibbon);
      this.bloomState.baseBloomStrength = scaledBloom;
      this.bloomPass.strength =
        this.bloomState.baseBloomStrength + this.bloomState.bloomBoost;
      return;
    }

    const tl = gsap.timeline({
      defaults: { duration: 0.9, ease: 'power2.inOut' },
      onUpdate: () => {
        this.bloomPass.strength =
          this.bloomState.baseBloomStrength + this.bloomState.bloomBoost;
      },
    });

    tl.to(this.skyUniforms.uSkyTop.value, { r: targetSkyTop.r, g: targetSkyTop.g, b: targetSkyTop.b }, 0)
      .to(this.skyUniforms.uSkyBottom.value, { r: targetSkyBottom.r, g: targetSkyBottom.g, b: targetSkyBottom.b }, 0)
      .to(this.skyUniforms.uFogColor.value, { r: targetFog.r, g: targetFog.g, b: targetFog.b }, 0)
      .to(this.skyUniforms.uAuroraPrimary.value, { r: targetAuroraPrimary.r, g: targetAuroraPrimary.g, b: targetAuroraPrimary.b }, 0)
      .to(this.skyUniforms.uAuroraSecondary.value, { r: targetAuroraSecondary.r, g: targetAuroraSecondary.g, b: targetAuroraSecondary.b }, 0)
      .to(this.fog.color, { r: targetFog.r, g: targetFog.g, b: targetFog.b }, 0)
      .to(this.reflectorFogUniform.value, { r: targetFog.r, g: targetFog.g, b: targetFog.b }, 0)
      .to(this.coreLight.color, { r: targetCore.r, g: targetCore.g, b: targetCore.b }, 0)
      .to(this.crownLight.color, { r: targetCore.r, g: targetCore.g, b: targetCore.b }, 0)
      .to(this.floorHaloUniforms.uCoreColor.value, { r: targetCore.r, g: targetCore.g, b: targetCore.b }, 0)
      .to(this.floorHaloUniforms.uRingColor.value, { r: targetRibbon.r, g: targetRibbon.g, b: targetRibbon.b }, 0)
      .to(this.bloomState, { baseBloomStrength: scaledBloom }, 0);

    this.paletteTween = tl;
  }

  public pulseCoreLight(boost = 0.85): void {
    const capped = Math.min(boost, 0.95);
    gsap.killTweensOf(this.bloomState, 'pulseBoost');
    this.bloomState.pulseBoost = Math.max(this.bloomState.pulseBoost, capped);
    gsap.to(this.bloomState, {
      pulseBoost: 0,
      duration: 1.0,
      ease: 'power2.out',
    });
  }

  /** Synchronously renders the current frame via EffectComposer (safe before toDataURL). */
  public renderNow(): void {
    if (this.disposed) return;
    this.controls.update();
    this.composer.render();
  }

  public update(_dt: number, elapsed: number): void {
    if (this.disposed) return;

    this.skyUniforms.uTime.value = elapsed;
    this.floorHaloUniforms.uTime.value = elapsed;

    // Living crystal heartbeat modulation + wind-up tension glow on core point light
    const breath =
      this.bloomState.factor > 0.02
        ? Math.sin(elapsed * 2.4) * 0.22 * this.bloomState.factor
        : Math.sin(elapsed * 1.4) * 0.05;
    const windGlow = this.bloomState.windTensionBoost * 0.85;
    this.coreLight.intensity =
      this.bloomState.coreBaseIntensity + breath + this.bloomState.pulseBoost + windGlow;

    this.controls.update();
    this.composer.render();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.cameraTween?.kill();
    this.paletteTween?.kill();
    this.bloomTween?.kill();
    gsap.killTweensOf(this.bloomState);

    window.removeEventListener('resize', this.onWindowResizeBound);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.controls.removeEventListener('start', this.onControlStartBound);
    this.controls.dispose();

    this.floorReflector.dispose();

    for (const geo of this.disposableGeometries) {
      geo.dispose();
    }
    for (const mat of this.disposableMaterials) {
      mat.dispose();
    }

    this.envRT.dispose();
    this.renderTarget.dispose();
    this.composer.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

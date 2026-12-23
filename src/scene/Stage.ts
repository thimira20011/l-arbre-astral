import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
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

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uSkyTop;
  uniform vec3 uSkyBottom;
  uniform vec3 uAuroraColor;
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, 0.0, 1.0);

    // Rich velvet night gradient with soft luminous horizon band
    float grad = pow(h, 0.58);
    vec3 col = mix(uSkyBottom, uSkyTop, grad);
    float horizonGlow = exp(-abs(dir.y - 0.03) * 8.5) * 0.22;
    col += mix(uSkyBottom, uAuroraColor, 0.28) * horizonGlow;

    // Ethereal high-altitude aurora silk shimmer
    if (dir.y > 0.02) {
      float az = atan(dir.z, dir.x);
      vec2 aUv = vec2(az * 1.45 + uTime * 0.025, dir.y * 3.8 - uTime * 0.018);
      float w1 = noise2(aUv * 1.6);
      float w2 = noise2(aUv * 3.1 + vec2(4.2, -uTime * 0.04));
      float ribbon = smoothstep(0.46, 0.88, w1 * 0.65 + w2 * 0.35);
      float altMask = smoothstep(0.04, 0.26, dir.y) * smoothstep(0.86, 0.34, dir.y);
      float curtain = 0.5 + 0.5 * sin(az * 3.0 + w1 * 5.0 + uTime * 0.14);
      col += uAuroraColor * ribbon * altMask * (0.11 + 0.08 * curtain);
    }

    // Crisp multi-layer twinkling celestial starfield
    if (dir.y > 0.01) {
      // Layer 1: delicate distant star dust
      vec3 g1 = dir * 135.0;
      vec3 id1 = floor(g1);
      vec3 lv1 = fract(g1) - 0.5;
      float r1 = hash31(id1);
      if (r1 > 0.968) {
        vec3 jitter = vec3(hash31(id1 + 11.7), hash31(id1 + 27.3), hash31(id1 + 43.1)) - 0.5;
        float d = length(lv1 - jitter * 0.55);
        float core = smoothstep(0.16, 0.015, d);
        float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + r1 * 3.5) + r1 * 90.0);
        vec3 starTint = mix(vec3(0.86, 0.92, 1.0), vec3(1.0, 0.91, 0.72), fract(r1 * 41.3));
        col += starTint * core * twinkle * smoothstep(0.01, 0.18, dir.y) * 0.85;
      }

      // Layer 2: rarer brighter jewel stars
      vec3 g2 = dir * 68.0;
      vec3 id2 = floor(g2);
      vec3 lv2 = fract(g2) - 0.5;
      float r2 = hash31(id2 + 19.4);
      if (r2 > 0.986) {
        vec3 jitter = vec3(hash31(id2 + 5.1), hash31(id2 + 13.7), hash31(id2 + 31.9)) - 0.5;
        float d = length(lv2 - jitter * 0.45);
        float core = smoothstep(0.13, 0.01, d);
        float halo = exp(-d * 13.0) * 0.35;
        float twinkle = 0.65 + 0.35 * sin(uTime * (2.2 + r2 * 4.0) + r2 * 130.0);
        vec3 starTint = mix(vec3(1.0, 0.95, 0.82), uAuroraColor + vec3(0.55), 0.25);
        col += starTint * (core + halo) * twinkle * smoothstep(0.04, 0.22, dir.y) * 1.15;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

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
    float outerWash = exp(-pow(r / 4.2, 2.0)) * 0.28;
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

    float metalLines = (ring1 * 0.65 + ring2 * 0.42 + ring3 * 0.34 + ring4 * 0.20 + ticks * 0.38 + cardinals * 0.48);
    float haloEnergy = (innerHalo * (0.11 + 0.36 * uBloomFactor) + outerWash * (0.07 + 0.24 * uBloomFactor)) * pulse;

    vec3 col = uCoreColor * haloEnergy * 0.58 + uRingColor * metalLines * (0.34 + 0.26 * uBloomFactor);
    float alpha = clamp(haloEnergy * 0.55 + metalLines * 0.48, 0.0, 0.64) * smoothstep(6.4, 4.6, r);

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
    uAuroraColor: { value: THREE.Color };
    uTime: { value: number };
  };
  private readonly floorGroup: THREE.Group;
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

    // 1. Scene & Atmospheric Exponential Fog (melts obsidian floor smoothly into starry night)
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(palette.fogColor, 0.038);
    this.scene.fog = this.fog;

    // 2. Camera
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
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

    // 6. Custom GLSL Velvet Night Sky Dome
    this.skyUniforms = {
      uSkyTop: { value: new THREE.Color(palette.skyTop) },
      uSkyBottom: { value: new THREE.Color(palette.skyBottom) },
      uAuroraColor: { value: new THREE.Color(palette.coreLightColor) },
      uTime: { value: 0 },
    };
    const skyGeo = new THREE.SphereGeometry(54, 48, 32);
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

    // 7. Luxury Obsidian Salon Floor & Inlaid Golden Rings
    this.floorGroup = new THREE.Group();
    this.floorGroup.name = 'obsidian_salon_floor';

    const floorGeo = new THREE.CircleGeometry(46, 96);
    const floorMat = new THREE.MeshPhysicalMaterial({
      color: 0x05070e,
      roughness: 0.28,
      metalness: 0.14,
      clearcoat: 0.42,
      clearcoatRoughness: 0.22,
      reflectivity: 0.72,
      envMapIntensity: 0.34,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    this.floorGroup.add(floorMesh);
    this.disposableGeometries.push(floorGeo);
    this.disposableMaterials.push(floorMat);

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
      rMesh.position.y = 0.002;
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
    haloMesh.position.y = 0.0035;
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
    this.controls.autoRotateSpeed = 0.48;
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
    const targetAurora = new THREE.Color(palette.coreLightColor).lerp(
      new THREE.Color(palette.foliageSheenColor),
      0.42,
    );

    const scaledBloom = palette.bloomStrength * BLOOM_STRENGTH_SCALE;

    if (!animate) {
      this.skyUniforms.uSkyTop.value.copy(targetSkyTop);
      this.skyUniforms.uSkyBottom.value.copy(targetSkyBottom);
      this.skyUniforms.uAuroraColor.value.copy(targetAurora);
      this.fog.color.copy(targetFog);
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
      .to(this.skyUniforms.uAuroraColor.value, { r: targetAurora.r, g: targetAurora.g, b: targetAurora.b }, 0)
      .to(this.fog.color, { r: targetFog.r, g: targetFog.g, b: targetFog.b }, 0)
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

  public update(_dt: number, elapsed: number): void {
    if (this.disposed) return;

    this.skyUniforms.uTime.value = elapsed;
    this.floorHaloUniforms.uTime.value = elapsed;

    // Living crystal heartbeat modulation on the core point light
    const breath =
      this.bloomState.factor > 0.02
        ? Math.sin(elapsed * 2.4) * 0.22 * this.bloomState.factor
        : Math.sin(elapsed * 1.4) * 0.05;
    this.coreLight.intensity =
      this.bloomState.coreBaseIntensity + breath + this.bloomState.pulseBoost;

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

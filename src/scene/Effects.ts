import * as THREE from 'three';
import gsap from 'gsap';
import type { PaletteConfig, SnowLevel } from '../types';
import { evaluateTierSurfacePoint, type TreeAssembly } from './TreeAssembly';

const TIER_BULB_COUNTS = [54, 48, 42, 38, 32, 26, 24] as const; // Total: 264 helical fairy bulbs

const SNOW_COUNT = 2400;
const MOTE_COUNT = 160;
const BURST_POOL_SIZE = 384;

const SNOW_MAX_H = 11.8;
const SNOW_MIN_H = 0.05;

/**
 * Creamy optical Gaussian lens bokeh snowfall shader:
 * - Luminous translucent core tapering smoothly to 0.0 at edge (zero hard gray donut ring!)
 * - Supports live per-particle CPU snow-globe vortex wake positions & smooth density culling.
 */
const SNOW_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aRank;

  uniform float uDensity;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying float vSoftness;

  void main() {
    float rankMask = smoothstep(uDensity + 0.04, uDensity - 0.04, aRank);

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPos.z, 0.65);

    // Gentle optical depth-of-field bokeh expansion for foreground snowflakes
    float nearFactor = smoothstep(5.4, 1.4, dist);
    float dofBoost = 1.0 + nearFactor * 1.45;
    gl_PointSize = clamp(aSize * dofBoost * uPixelRatio * (175.0 / dist), 1.5, 52.0);

    // Smooth floor & ceiling fade + gentle opacity reduction on huge near-lens bokeh
    float edgeFade = smoothstep(0.05, 0.95, position.y) * smoothstep(11.8, 10.2, position.y);
    float dofAlpha = mix(0.84, 0.24, nearFactor);
    vAlpha = rankMask * edgeFade * dofAlpha * smoothstep(0.0, 0.08, uDensity);
    vSoftness = nearFactor;

    gl_Position = projectionMatrix * mvPos;
  }
`;

const SNOW_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uSnowTint;
  varying float vAlpha;
  varying float vSoftness;

  void main() {
    if (vAlpha <= 0.004) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    // Creamy Gaussian optical lens bokeh falloff (no hard outer ring or flat disc edge!)
    float gaussianCore = exp(-d * d * mix(16.0, 7.8, vSoftness));
    float smoothFeather = pow(smoothstep(0.5, 0.0, d), mix(2.2, 1.55, vSoftness));
    float shape = gaussianCore * 0.68 + smoothFeather * 0.36;

    vec3 col = mix(vec3(0.96, 0.98, 1.0), uSnowTint, 0.16);
    gl_FragColor = vec4(col, clamp(shape, 0.0, 1.0) * vAlpha);
  }
`;

const MOTE_VERTEX_SHADER = /* glsl */ `
  attribute float aPhase;
  attribute float aSize;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uBloomBoost;

  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    float t = uTime * 0.24 + aPhase;
    vec3 pos = position;
    pos.x += sin(t * 1.1 + aPhase * 3.1) * 0.28;
    pos.z += cos(t * 0.95 + aPhase * 2.7) * 0.28;
    pos.y = mod(pos.y + uTime * 0.095, 6.4) + 0.35;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mvPos.z, 0.8);

    float twinkle = 0.45 + 0.55 * sin(uTime * (2.1 + fract(aPhase) * 2.6) + aPhase * 19.0);
    vTwinkle = twinkle;
    float edgeFade = smoothstep(0.35, 1.1, pos.y) * smoothstep(6.75, 5.4, pos.y);
    vAlpha = edgeFade * twinkle * (0.45 + 0.38 * uBloomBoost);

    gl_PointSize = clamp(aSize * (0.85 + 0.3 * twinkle) * uPixelRatio * (135.0 / dist), 1.5, 28.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const MOTE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uMoteColor;
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = exp(-d * 7.2) + smoothstep(0.18, 0.0, d) * 0.55;
    vec3 col = mix(uMoteColor, vec3(1.0, 0.97, 0.88), vTwinkle * 0.35) * 1.12;
    gl_FragColor = vec4(col, glow * vAlpha * 0.82);
  }
`;

const BURST_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;

  uniform float uPixelRatio;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPos.z, 0.5);
    gl_PointSize = clamp(aSize * uPixelRatio * (185.0 / dist), 0.0, 48.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BURST_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    if (vAlpha <= 0.004) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    // 4-point celestial star glint + warm glowing core
    float core = exp(-d * 8.5);
    float crossX = exp(-abs(uv.y) * 26.0) * smoothstep(0.46, 0.0, abs(uv.x));
    float crossY = exp(-abs(uv.x) * 26.0) * smoothstep(0.46, 0.0, abs(uv.y));
    float sparkle = core + (crossX + crossY) * 0.42;

    gl_FragColor = vec4(vColor * 1.85, clamp(sparkle, 0.0, 1.0) * vAlpha);
  }
`;

interface FairyBulbMeta {
  restLocalPos: THREE.Vector3;
  baseScale: number;
  colorIndex: number;
  twinklePhase: number;
  twinkleSpeed: number;
}

interface TierFairyRig {
  tierIndex: number;
  instancedMesh: THREE.InstancedMesh;
  bulbs: FairyBulbMeta[];
}

interface ActiveSparkleWave {
  y: number;
  maxY: number;
  speed: number;
  triggeredCrown: boolean;
}

interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  size: number;
  r: number;
  g: number;
  b: number;
}

export class Effects {
  private readonly scene: THREE.Scene;
  private readonly tree: TreeAssembly;
  private readonly onSparkleCrownHit?: () => void;

  // Fairy lights
  private readonly fairyRigs: TierFairyRig[] = [];
  private readonly bulbGeometry: THREE.BufferGeometry;
  private readonly bulbMaterial: THREE.MeshBasicMaterial;
  private readonly currentLightColors: THREE.Color[] = [];
  private readonly targetLightColors: THREE.Color[] = [];
  private readonly tempColor = new THREE.Color();
  private readonly diamondWhite = new THREE.Color(0xfff8e8);
  private readonly tempMatrix = new THREE.Matrix4();
  private readonly tempPos = new THREE.Vector3();
  private readonly tempScale = new THREE.Vector3();
  private readonly tempQuat = new THREE.Quaternion();
  private readonly activeWaves: ActiveSparkleWave[] = [];

  // Creamy Bokeh Snowfall + Inertial Snow Globe Cursor Wake
  private readonly snowPoints: THREE.Points;
  private readonly snowGeo: THREE.BufferGeometry;
  private readonly snowMat: THREE.ShaderMaterial;
  private readonly snowPositions: Float32Array;
  private readonly snowWakeVel: Float32Array;
  private readonly snowPhases: Float32Array;
  private readonly snowSpeeds: Float32Array;
  private readonly snowState = {
    density: 0.375, // Gentle (~900 flakes)
    fallMul: 1.0,
    swirlMul: 0.35,
  };
  private readonly snowUniforms: {
    uDensity: { value: number };
    uPixelRatio: { value: number };
    uSnowTint: { value: THREE.Color };
  };
  private readonly wakePos = new THREE.Vector3(0, -100, 0);
  private readonly wakeVel = new THREE.Vector3(0, 0, 0);
  private wakeEnergy = 0;

  // Warm Golden Ambient Salon Motes
  private readonly motePoints: THREE.Points;
  private readonly moteGeo: THREE.BufferGeometry;
  private readonly moteMat: THREE.ShaderMaterial;
  private readonly moteUniforms: {
    uTime: { value: number };
    uPixelRatio: { value: number };
    uBloomBoost: { value: number };
    uMoteColor: { value: THREE.Color };
  };

  // Pooled Stardust Bursts
  private readonly burstPoints: THREE.Points;
  private readonly burstGeo: THREE.BufferGeometry;
  private readonly burstMat: THREE.ShaderMaterial;
  private readonly burstPool: BurstParticle[] = [];
  private readonly burstPositions: Float32Array;
  private readonly burstSizes: Float32Array;
  private readonly burstAlphas: Float32Array;
  private readonly burstColors: Float32Array;
  private burstCursor = 0;

  private snowTween: gsap.core.Timeline | null = null;
  private paletteTween: gsap.core.Timeline | null = null;
  private disposed = false;

  constructor(
    scene: THREE.Scene,
    tree: TreeAssembly,
    initialPalette: PaletteConfig,
    onSparkleCrownHit?: () => void,
  ) {
    this.scene = scene;
    this.tree = tree;
    this.onSparkleCrownHit = onSparkleCrownHit;

    for (let i = 0; i < 6; i++) {
      const hex = initialPalette.lightColors[i % initialPalette.lightColors.length];
      this.currentLightColors.push(new THREE.Color(hex));
      this.targetLightColors.push(new THREE.Color(hex));
    }

    // 1. Helical Fairy Lights (~264 HDR Instanced Micro-Bulbs parented to each tier)
    this.bulbGeometry = new THREE.SphereGeometry(1, 10, 8);
    this.bulbMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });
    this.buildFairyLights();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // 2. Creamy Optical Bokeh Snowfall + Inertial Cursor Wake Buffers
    this.snowPositions = new Float32Array(SNOW_COUNT * 3);
    this.snowWakeVel = new Float32Array(SNOW_COUNT * 3);
    this.snowPhases = new Float32Array(SNOW_COUNT);
    this.snowSpeeds = new Float32Array(SNOW_COUNT);

    this.snowUniforms = {
      uDensity: { value: this.snowState.density },
      uPixelRatio: { value: dpr },
      uSnowTint: { value: new THREE.Color(initialPalette.coreLightColor) },
    };
    this.snowGeo = this.createSnowGeometry();
    this.snowMat = new THREE.ShaderMaterial({
      uniforms: this.snowUniforms,
      vertexShader: SNOW_VERTEX_SHADER,
      fragmentShader: SNOW_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.snowPoints = new THREE.Points(this.snowGeo, this.snowMat);
    this.snowPoints.name = 'bokeh_snowfall';
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);

    // 3. Warm Golden Ambient Salon Motes
    this.moteUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: dpr },
      uBloomBoost: { value: 0 },
      uMoteColor: { value: new THREE.Color(initialPalette.coreLightColor) },
    };
    this.moteGeo = this.createMoteGeometry();
    this.moteMat = new THREE.ShaderMaterial({
      uniforms: this.moteUniforms,
      vertexShader: MOTE_VERTEX_SHADER,
      fragmentShader: MOTE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.motePoints = new THREE.Points(this.moteGeo, this.moteMat);
    this.motePoints.name = 'golden_salon_motes';
    this.motePoints.frustumCulled = false;
    this.scene.add(this.motePoints);

    // 4. Pooled Stardust Click & Wish Landing Bursts
    this.burstPositions = new Float32Array(BURST_POOL_SIZE * 3);
    this.burstSizes = new Float32Array(BURST_POOL_SIZE);
    this.burstAlphas = new Float32Array(BURST_POOL_SIZE);
    this.burstColors = new Float32Array(BURST_POOL_SIZE * 3);

    for (let i = 0; i < BURST_POOL_SIZE; i++) {
      this.burstPool.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 1,
        size: 0,
        r: 1,
        g: 0.85,
        b: 0.45,
      });
      this.burstPositions[i * 3 + 1] = -100;
    }

    this.burstGeo = new THREE.BufferGeometry();
    this.burstGeo.setAttribute('position', new THREE.BufferAttribute(this.burstPositions, 3));
    this.burstGeo.setAttribute('aSize', new THREE.BufferAttribute(this.burstSizes, 1));
    this.burstGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.burstAlphas, 1));
    this.burstGeo.setAttribute('aColor', new THREE.BufferAttribute(this.burstColors, 3));

    this.burstMat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: dpr },
      },
      vertexShader: BURST_VERTEX_SHADER,
      fragmentShader: BURST_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.burstPoints = new THREE.Points(this.burstGeo, this.burstMat);
    this.burstPoints.name = 'stardust_burst_pool';
    this.burstPoints.frustumCulled = false;
    this.scene.add(this.burstPoints);

    this.tree.setTierScaleChangeListener(() => this.syncTierScales());
  }

  private buildFairyLights(): void {
    let globalBulbIdx = 0;

    for (let tIdx = 0; tIdx < this.tree.tiers.length; tIdx++) {
      const tier = this.tree.tiers[tIdx];
      const { spec } = tier;
      const count = TIER_BULB_COUNTS[tIdx] ?? 24;
      const instancedMesh = new THREE.InstancedMesh(this.bulbGeometry, this.bulbMaterial, count);
      instancedMesh.name = `fairy_lights_${spec.name}`;
      instancedMesh.frustumCulled = false;

      const bulbs: FairyBulbMeta[] = [];

      const turns = tIdx === 6 ? 1.85 : 1.55;
      for (let i = 0; i < count; i++) {
        const strand = i % 2;
        const u = Math.floor(i / 2) / Math.max(1, Math.floor(count / 2) - 1);
        const tHeight = 0.09 + u * 0.66;
        const thetaS =
          u * Math.PI * 2 * turns + strand * Math.PI + spec.phase0 + tIdx * 0.72;
        const pt = evaluateTierSurfacePoint(spec, tHeight, thetaS, 0.022);

        const baseScale =
          THREE.MathUtils.lerp(0.0195, 0.0135, tIdx / 6) * (0.9 + ((i * 19) % 5) * 0.05);
        const restLocalPos = new THREE.Vector3(pt.x, pt.y, pt.z);
        const colorIndex = (globalBulbIdx * 5 + strand * 2 + tIdx) % 6;

        bulbs.push({
          restLocalPos,
          baseScale,
          colorIndex,
          twinklePhase: globalBulbIdx * 1.618 + strand * 2.1,
          twinkleSpeed: 2.2 + ((globalBulbIdx * 29) % 11) * 0.24,
        });

        this.tempPos.copy(restLocalPos);
        this.tempScale.setScalar(baseScale);
        this.tempMatrix.compose(this.tempPos, this.tempQuat, this.tempScale);
        instancedMesh.setMatrixAt(i, this.tempMatrix);
        instancedMesh.setColorAt(i, this.currentLightColors[colorIndex]);

        globalBulbIdx += 1;
      }

      instancedMesh.instanceMatrix.needsUpdate = true;
      if (instancedMesh.instanceColor) {
        instancedMesh.instanceColor.needsUpdate = true;
      }

      tier.fairyGroup.add(instancedMesh);
      this.fairyRigs.push({
        tierIndex: tIdx,
        instancedMesh,
        bulbs,
      });
    }
  }

  private createSnowGeometry(): THREE.BufferGeometry {
    const sizes = new Float32Array(SNOW_COUNT);
    const ranks = new Float32Array(SNOW_COUNT);

    for (let i = 0; i < SNOW_COUNT; i++) {
      const r = 1.0 + Math.sqrt(Math.random()) * 11.4;
      const theta = Math.random() * Math.PI * 2;
      this.snowPositions[i * 3] = r * Math.cos(theta);
      this.snowPositions[i * 3 + 1] = SNOW_MIN_H + Math.random() * (SNOW_MAX_H - SNOW_MIN_H);
      this.snowPositions[i * 3 + 2] = r * Math.sin(theta);

      this.snowPhases[i] = Math.random() * Math.PI * 2;
      const bigBokeh = Math.random() > 0.88 ? 1.65 : 1.0;
      sizes[i] = (0.042 + Math.random() * 0.062) * bigBokeh;
      this.snowSpeeds[i] = 0.28 + Math.random() * 0.42;
      ranks[i] = i / SNOW_COUNT;
    }

    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.snowPositions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aRank', new THREE.BufferAttribute(ranks, 1));
    return geo;
  }

  private createMoteGeometry(): THREE.BufferGeometry {
    const positions = new Float32Array(MOTE_COUNT * 3);
    const phases = new Float32Array(MOTE_COUNT);
    const sizes = new Float32Array(MOTE_COUNT);

    for (let i = 0; i < MOTE_COUNT; i++) {
      const r = 0.75 + Math.random() * 4.4;
      const theta = Math.random() * Math.PI * 2;
      positions[i * 3] = r * Math.cos(theta);
      positions[i * 3 + 1] = Math.random() * 6.4;
      positions[i * 3 + 2] = r * Math.sin(theta);
      phases[i] = Math.random() * 50.0;
      sizes[i] = 0.032 + Math.random() * 0.042;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    return geo;
  }

  /**
   * Injects a smooth snow-globe cursor wake force in 3D salon coordinates so sweeping
   * or dragging the pointer swirls nearby snowflakes like a luxury glass snow globe.
   */
  public applyCursorWake(worldPos: THREE.Vector3, worldVel: THREE.Vector3): void {
    this.wakePos.lerp(worldPos, 0.55);
    this.wakeVel.lerp(worldVel, 0.5);
    const speed = worldVel.length();
    if (speed > 0.05) {
      this.wakeEnergy = Math.min(1.0, this.wakeEnergy + Math.min(speed * 0.14, 0.45));
    }
  }

  public syncTierScales(): void {
    for (const rig of this.fairyRigs) {
      const tier = this.tree.tiers[rig.tierIndex];
      if (!tier) continue;
      const sXZ = tier.scaleState.xz;
      const sY = tier.scaleState.y;

      for (let i = 0; i < rig.bulbs.length; i++) {
        const b = rig.bulbs[i];
        this.tempPos.set(
          b.restLocalPos.x * sXZ,
          b.restLocalPos.y * sY,
          b.restLocalPos.z * sXZ,
        );
        this.tempScale.setScalar(b.baseScale);
        this.tempMatrix.compose(this.tempPos, this.tempQuat, this.tempScale);
        rig.instancedMesh.setMatrixAt(i, this.tempMatrix);
      }
      rig.instancedMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public setSnowLevel(level: SnowLevel): void {
    if (this.snowTween) {
      this.snowTween.kill();
      this.snowTween = null;
    }

    const config: Record<SnowLevel, { density: number; fallMul: number; swirlMul: number }> = {
      off: { density: 0.0, fallMul: 0.7, swirlMul: 0.1 },
      gentle: { density: 0.375, fallMul: 1.0, swirlMul: 0.35 },
      blizzard: { density: 1.0, fallMul: 2.35, swirlMul: 1.45 },
    };
    const target = config[level];

    this.snowTween = gsap
      .timeline({
        defaults: { duration: 1.1, ease: 'power2.inOut' },
        onUpdate: () => {
          this.snowUniforms.uDensity.value = this.snowState.density;
        },
      })
      .to(this.snowState, { density: target.density, fallMul: target.fallMul, swirlMul: target.swirlMul }, 0);
  }

  public applyPalette(palette: PaletteConfig, animate = true): void {
    if (this.paletteTween) {
      this.paletteTween.kill();
      this.paletteTween = null;
    }

    const targetCore = new THREE.Color(palette.coreLightColor);
    for (let i = 0; i < 6; i++) {
      this.targetLightColors[i].setHex(
        palette.lightColors[i % palette.lightColors.length],
      );
    }

    if (!animate) {
      for (let i = 0; i < 6; i++) {
        this.currentLightColors[i].copy(this.targetLightColors[i]);
      }
      this.moteUniforms.uMoteColor.value.copy(targetCore);
      this.snowUniforms.uSnowTint.value.copy(targetCore);
      return;
    }

    const tl = gsap.timeline({ defaults: { duration: 0.9, ease: 'power2.inOut' } });
    for (let i = 0; i < 6; i++) {
      const curr = this.currentLightColors[i];
      const targ = this.targetLightColors[i];
      tl.to(curr, { r: targ.r, g: targ.g, b: targ.b }, 0);
    }
    tl.to(this.moteUniforms.uMoteColor.value, { r: targetCore.r, g: targetCore.g, b: targetCore.b }, 0)
      .to(this.snowUniforms.uSnowTint.value, { r: targetCore.r, g: targetCore.g, b: targetCore.b }, 0);

    this.paletteTween = tl;
  }

  public triggerSparkleWave(): void {
    const crownY = this.tree.getCrownHeight() + 0.65;
    this.activeWaves.push({
      y: 0.35,
      maxY: crownY + 0.9,
      speed: (crownY + 0.55) / 1.45,
      triggeredCrown: false,
    });
    if (this.activeWaves.length > 4) {
      this.activeWaves.shift();
    }
  }

  public spawnBurst(
    worldPos: THREE.Vector3,
    colorHex = 0xffdd7a,
    count = 42,
    speed = 1.6,
  ): void {
    const baseCol = this.tempColor.setHex(colorHex);
    const actualCount = Math.min(count, BURST_POOL_SIZE);

    for (let i = 0; i < actualCount; i++) {
      const p = this.burstPool[this.burstCursor];
      this.burstCursor = (this.burstCursor + 1) % BURST_POOL_SIZE;

      const u = Math.random() * 2 - 1;
      const phi = Math.random() * Math.PI * 2;
      const sinTheta = Math.sqrt(Math.max(0, 1 - u * u));
      const spd = speed * (0.35 + Math.random() * 0.9);

      p.active = true;
      p.x = worldPos.x + (Math.random() - 0.5) * 0.04;
      p.y = worldPos.y + (Math.random() - 0.5) * 0.04;
      p.z = worldPos.z + (Math.random() - 0.5) * 0.04;
      p.vx = sinTheta * Math.cos(phi) * spd;
      p.vy = u * spd + 0.42;
      p.vz = sinTheta * Math.sin(phi) * spd;
      p.age = 0;
      p.maxAge = 0.65 + Math.random() * 0.65;
      p.size = 0.055 + Math.random() * 0.075;

      const glint = Math.random() * 0.55;
      p.r = THREE.MathUtils.lerp(baseCol.r, 1.0, glint);
      p.g = THREE.MathUtils.lerp(baseCol.g, 0.96, glint);
      p.b = THREE.MathUtils.lerp(baseCol.b, 0.82, glint);
    }
  }

  public update(dt: number, elapsed: number): void {
    if (this.disposed) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const windTension = this.tree.getWindTension();

    this.snowUniforms.uPixelRatio.value = dpr;
    this.moteUniforms.uTime.value = elapsed;
    this.moteUniforms.uPixelRatio.value = dpr;
    this.moteUniforms.uBloomBoost.value = Math.min(
      1.35,
      this.tree.getBloomProgress() + windTension * 0.45,
    );
    this.burstMat.uniforms.uPixelRatio.value = dpr;

    // 1. Update Snowfall + Inertial Snow Globe Cursor Wake Vortex
    if (this.snowState.density > 0.005) {
      const activeCount = Math.min(
        SNOW_COUNT,
        Math.ceil((this.snowState.density + 0.05) * SNOW_COUNT),
      );
      const fallMul = this.snowState.fallMul;
      const swirlMul = this.snowState.swirlMul;
      const wakeDrag = Math.exp(-dt * 1.65);
      const hasWake = this.wakeEnergy > 0.015;
      const wpx = this.wakePos.x;
      const wpy = this.wakePos.y;
      const wpz = this.wakePos.z;
      const wvx = this.wakeVel.x;
      const wvy = this.wakeVel.y;
      const wvz = this.wakeVel.z;
      const wE = this.wakeEnergy;
      const spanH = SNOW_MAX_H - SNOW_MIN_H;

      for (let i = 0; i < activeCount; i++) {
        const i3 = i * 3;
        let x = this.snowPositions[i3];
        let y = this.snowPositions[i3 + 1];
        let z = this.snowPositions[i3 + 2];

        let wx = this.snowWakeVel[i3];
        let wy = this.snowWakeVel[i3 + 1];
        let wz = this.snowWakeVel[i3 + 2];

        // Snow Globe Cursor Wake: soft tangential vortex + directional push near pointer
        if (hasWake) {
          const dx = x - wpx;
          const dy = y - wpy;
          const dz = z - wpz;
          const distSq = dx * dx + dy * dy + dz * dz;
          if (distSq < 8.5) {
            const falloff = Math.exp(-distSq * 0.42) * wE;
            // Swirl perpendicular around vertical axis + follow cursor drift
            const swirlX = -dz * 1.15;
            const swirlZ = dx * 1.15;
            wx += (wvx * 0.72 + swirlX * 0.55) * falloff * dt * 8.0;
            wy += (wvy * 0.58 + 0.55) * falloff * dt * 7.5;
            wz += (wvz * 0.72 + swirlZ * 0.55) * falloff * dt * 8.0;
          }
        }

        // Ambient spiral salon breeze + vertical snowfall
        const ph = this.snowPhases[i];
        const spd = this.snowSpeeds[i];
        const breezeX = Math.sin(elapsed * (0.55 + spd * 0.35) + ph) * (0.14 + 0.45 * swirlMul);
        const breezeZ = Math.cos(elapsed * (0.48 + spd * 0.32) + ph * 1.3) * (0.14 + 0.45 * swirlMul);

        // Gentle circular blizzard drift around tree center
        const swirlRate = (0.04 + 0.18 * swirlMul) * dt;
        const rotX = -z * swirlRate;
        const rotZ = x * swirlRate;

        x += (breezeX + wx) * dt + rotX;
        y += (-spd * fallMul + wy) * dt;
        z += (breezeZ + wz) * dt + rotZ;

        // Cylindrical wrapping inside the winter salon
        if (y < SNOW_MIN_H) {
          y += spanH;
        } else if (y > SNOW_MAX_H) {
          y -= spanH;
        }

        const rSq = x * x + z * z;
        if (rSq > 164.0) {
          const inv = 11.2 / Math.sqrt(rSq);
          x *= -inv * 0.85;
          z *= -inv * 0.85;
        }

        this.snowPositions[i3] = x;
        this.snowPositions[i3 + 1] = y;
        this.snowPositions[i3 + 2] = z;

        this.snowWakeVel[i3] = wx * wakeDrag;
        this.snowWakeVel[i3 + 1] = wy * wakeDrag;
        this.snowWakeVel[i3 + 2] = wz * wakeDrag;
      }

      this.wakeEnergy *= Math.exp(-dt * 4.5);
      this.wakeVel.multiplyScalar(Math.exp(-dt * 5.0));

      (this.snowGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // 2. Advance active upward Sparkle Waves
    const crownY = this.tree.getCrownHeight();
    for (let i = this.activeWaves.length - 1; i >= 0; i--) {
      const w = this.activeWaves[i];
      w.y += w.speed * dt;
      if (!w.triggeredCrown && w.y >= crownY) {
        w.triggeredCrown = true;
        this.tree.pulseTopper(0.6);
        this.onSparkleCrownHit?.();
      }
      if (w.y > w.maxY) {
        this.activeWaves.splice(i, 1);
      }
    }

    // 3. Update HDR twinkle & ascending sparkle wave across all 264 helical fairy lights
    const bloomLift = 1.0 + this.tree.getBloomProgress() * 0.28 + windTension * 0.42;
    const twinkleTimeMul = 1.0 + windTension * 0.85;
    const hasWaves = this.activeWaves.length > 0;

    for (const rig of this.fairyRigs) {
      const tier = this.tree.tiers[rig.tierIndex];
      if (!tier) continue;
      const tierBaseY = tier.pivotGroup.position.y;
      const tierScaleY = tier.scaleState.y;

      for (let i = 0; i < rig.bulbs.length; i++) {
        const b = rig.bulbs[i];
        const baseColor = this.currentLightColors[b.colorIndex];

        const osc =
          0.5 +
          0.35 * Math.sin(elapsed * b.twinkleSpeed * twinkleTimeMul + b.twinklePhase) +
          0.15 * Math.sin(elapsed * b.twinkleSpeed * 1.9 * twinkleTimeMul + b.twinklePhase * 1.4);

        let waveGlow = 0;
        if (hasWaves) {
          const worldY = tierBaseY + b.restLocalPos.y * tierScaleY;
          for (const w of this.activeWaves) {
            const dy = worldY - w.y;
            const band = Math.exp(-(dy * dy) / 0.28);
            if (band > waveGlow) waveGlow = band;
          }
        }

        const intensity = (1.18 + osc * 1.05) * bloomLift + waveGlow * 1.75;
        this.tempColor.copy(baseColor);
        if (waveGlow > 0.01) {
          this.tempColor.lerp(this.diamondWhite, waveGlow * 0.42);
        }
        this.tempColor.multiplyScalar(intensity);
        rig.instancedMesh.setColorAt(i, this.tempColor);
      }

      if (rig.instancedMesh.instanceColor) {
        rig.instancedMesh.instanceColor.needsUpdate = true;
      }
    }

    // 4. Ripple ascending sparkle wave shimmer across all 77 ornaments
    for (const orn of this.tree.ornaments) {
      let targetWave = 0;
      if (hasWaves) {
        const tier = this.tree.tiers[orn.tierIndex];
        if (tier) {
          const worldY = tier.pivotGroup.position.y + orn.pendulumPivot.position.y;
          for (const w of this.activeWaves) {
            const dy = worldY - w.y;
            const band = Math.exp(-(dy * dy) / 0.34);
            if (band > targetWave) targetWave = band;
          }
        }
      }
      orn.waveBoost += (targetWave - orn.waveBoost) * Math.min(1, dt * 14);
    }

    // 5. Advance pooled golden stardust burst particles
    let anyBurstDirty = false;
    const drag = Math.exp(-dt * 2.4);

    for (let i = 0; i < BURST_POOL_SIZE; i++) {
      const p = this.burstPool[i];
      if (!p.active) continue;

      anyBurstDirty = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.burstAlphas[i] = 0;
        this.burstSizes[i] = 0;
        this.burstPositions[i * 3 + 1] = -100;
        continue;
      }

      p.vx *= drag;
      p.vy = p.vy * drag - 1.35 * dt;
      p.vz *= drag;
      p.x += p.vx * dt;
      p.y = Math.max(0.02, p.y + p.vy * dt);
      p.z += p.vz * dt;

      const t = p.age / p.maxAge;
      const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 22.0 + i * 3.7);
      const fade = Math.pow(1.0 - t, 1.45) * twinkle;

      this.burstPositions[i * 3] = p.x;
      this.burstPositions[i * 3 + 1] = p.y;
      this.burstPositions[i * 3 + 2] = p.z;
      this.burstSizes[i] = p.size * (1.0 - t * 0.45);
      this.burstAlphas[i] = fade;
      this.burstColors[i * 3] = p.r;
      this.burstColors[i * 3 + 1] = p.g;
      this.burstColors[i * 3 + 2] = p.b;
    }

    if (anyBurstDirty) {
      (this.burstGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.burstGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
      (this.burstGeo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
      (this.burstGeo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.snowTween?.kill();
    this.paletteTween?.kill();

    for (const rig of this.fairyRigs) {
      rig.instancedMesh.removeFromParent();
      rig.instancedMesh.dispose();
    }
    this.bulbGeometry.dispose();
    this.bulbMaterial.dispose();

    this.snowPoints.removeFromParent();
    this.snowGeo.dispose();
    this.snowMat.dispose();

    this.motePoints.removeFromParent();
    this.moteGeo.dispose();
    this.moteMat.dispose();

    this.burstPoints.removeFromParent();
    this.burstGeo.dispose();
    this.burstMat.dispose();
  }
}

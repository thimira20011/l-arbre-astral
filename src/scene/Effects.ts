import * as THREE from 'three';
import gsap from 'gsap';
import type { PaletteConfig, SnowLevel } from '../types';
import { evaluateTierSurfacePoint, type TreeAssembly } from './TreeAssembly';

const TIER_BULB_COUNTS = [54, 48, 42, 38, 32, 26, 24] as const; // Total: 264 helical fairy bulbs

const SNOW_COUNT = 2400;
const MOTE_COUNT = 160;
const BURST_POOL_SIZE = 384;

const SNOW_VERTEX_SHADER = /* glsl */ `
  attribute float aPhase;
  attribute float aSize;
  attribute float aSpeed;
  attribute float aRank;

  uniform float uTime;
  uniform float uDensity;
  uniform float uFallMul;
  uniform float uSwirlMul;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying float vBokehSoft;

  void main() {
    // Smoothly cull particles above active snow density threshold
    float rankMask = smoothstep(uDensity + 0.04, uDensity - 0.04, aRank);

    // Continuous vertical wrap in [0.05 .. 11.8]
    float maxH = 11.8;
    float fallDist = uTime * aSpeed * uFallMul;
    float y = mod(position.y - fallDist, maxH) + 0.05;

    // Gentle sinusoidal breeze + blizzard swirl around salon axis
    float swirlAngle = uTime * (0.06 + 0.18 * uSwirlMul) * (0.6 + 0.4 * sin(aPhase)) + aPhase;
    float baseR = length(position.xz);
    float baseAng = atan(position.z, position.x);
    float ang = baseAng + swirlAngle * 0.14;
    float wobble = sin(uTime * (0.7 + aSpeed * 0.45) + aPhase * 6.283) * (0.22 + 0.45 * uSwirlMul);

    vec3 pos = vec3(
      (baseR + wobble) * cos(ang),
      y,
      (baseR + wobble) * sin(ang)
    );

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mvPos.z, 0.6);

    // Depth-of-field bokeh size grows softly for near-camera flakes
    float dofBoost = 1.0 + smoothstep(5.5, 1.4, dist) * 1.65;
    gl_PointSize = clamp(aSize * dofBoost * uPixelRatio * (185.0 / dist), 1.5, 58.0);

    // Soft top/floor fade + optical DOF alpha reduction for huge foreground bokeh
    float edgeFade = smoothstep(0.05, 0.9, y) * smoothstep(maxH, maxH - 1.5, y);
    float dofFade = mix(0.85, 0.34, smoothstep(4.5, 1.4, dist));
    vAlpha = rankMask * edgeFade * dofFade * smoothstep(0.0, 0.08, uDensity);
    vBokehSoft = smoothstep(5.2, 1.6, dist);

    gl_Position = projectionMatrix * mvPos;
  }
`;

const SNOW_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uSnowTint;
  varying float vAlpha;
  varying float vBokehSoft;

  void main() {
    if (vAlpha <= 0.004) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    // Optical bokeh disk: creamy center + subtle luminous outer aperture ring when out-of-focus
    float softCore = smoothstep(0.5, 0.08, d);
    float apertureRing = smoothstep(0.5, 0.38, d) * smoothstep(0.24, 0.40, d) * 0.42 * vBokehSoft;
    float shape = mix(pow(softCore, 1.55), softCore * 0.72 + apertureRing, vBokehSoft);

    vec3 col = mix(vec3(0.95, 0.97, 1.0), uSnowTint, 0.18);
    gl_FragColor = vec4(col, shape * vAlpha);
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
    vAlpha = edgeFade * twinkle * (0.48 + 0.36 * uBloomBoost);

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

  // Bokeh Snowfall & Ambient Motes
  private readonly snowPoints: THREE.Points;
  private readonly snowGeo: THREE.BufferGeometry;
  private readonly snowMat: THREE.ShaderMaterial;
  private readonly snowUniforms: {
    uTime: { value: number };
    uDensity: { value: number };
    uFallMul: { value: number };
    uSwirlMul: { value: number };
    uPixelRatio: { value: number };
    uSnowTint: { value: THREE.Color };
  };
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

    // Seed palette color bank (6 slots normalized)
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

    // 2. Depth-of-Field Bokeh Snowfall
    this.snowUniforms = {
      uTime: { value: 0 },
      uDensity: { value: 0.375 }, // Gentle (~900 flakes)
      uFallMul: { value: 1.0 },
      uSwirlMul: { value: 0.35 },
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

    // Keep fairy lights seamlessly locked to tier surfaces during Clockwork Bloom unfurling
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

      // Distribute bulbs along a lush double-helix garland hugging the sculpted scalloped boughs
      const turns = tIdx === 6 ? 1.85 : 1.55;
      for (let i = 0; i < count; i++) {
        const strand = i % 2;
        const u = Math.floor(i / 2) / Math.max(1, Math.floor(count / 2) - 1);
        const tHeight = 0.09 + u * 0.66;
        const thetaS =
          u * Math.PI * 2 * turns + strand * Math.PI + spec.phase0 + tIdx * 0.72;
        const pt = evaluateTierSurfacePoint(spec, tHeight, thetaS, 0.022);

        const baseScale = THREE.MathUtils.lerp(0.0195, 0.0135, tIdx / 6) * (0.9 + ((i * 19) % 5) * 0.05);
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
    const positions = new Float32Array(SNOW_COUNT * 3);
    const phases = new Float32Array(SNOW_COUNT);
    const sizes = new Float32Array(SNOW_COUNT);
    const speeds = new Float32Array(SNOW_COUNT);
    const ranks = new Float32Array(SNOW_COUNT);

    for (let i = 0; i < SNOW_COUNT; i++) {
      // Deterministic-ish well-spread cylindrical distribution around salon
      const r = 1.1 + Math.sqrt(Math.random()) * 11.4;
      const theta = Math.random() * Math.PI * 2;
      positions[i * 3] = r * Math.cos(theta);
      positions[i * 3 + 1] = Math.random() * 11.8;
      positions[i * 3 + 2] = r * Math.sin(theta);

      phases[i] = Math.random() * 100.0;
      // Varied sizes: delicate snow specks + occasional velvety large bokeh discs
      const bigBokeh = Math.random() > 0.86 ? 1.85 : 1.0;
      sizes[i] = (0.045 + Math.random() * 0.068) * bigBokeh;
      speeds[i] = 0.28 + Math.random() * 0.42;
      ranks[i] = i / SNOW_COUNT;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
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
      .timeline({ defaults: { duration: 1.1, ease: 'power2.inOut' } })
      .to(this.snowUniforms.uDensity, { value: target.density }, 0)
      .to(this.snowUniforms.uFallMul, { value: target.fallMul }, 0)
      .to(this.snowUniforms.uSwirlMul, { value: target.swirlMul }, 0);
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
    // Keep wave queue lean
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

      // Spherical starburst direction with gentle upward festive buoyancy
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

      // Mix between requested jewel/gold hue and warm diamond-white glint
      const glint = Math.random() * 0.55;
      p.r = THREE.MathUtils.lerp(baseCol.r, 1.0, glint);
      p.g = THREE.MathUtils.lerp(baseCol.g, 0.96, glint);
      p.b = THREE.MathUtils.lerp(baseCol.b, 0.82, glint);
    }
  }

  public update(dt: number, elapsed: number): void {
    if (this.disposed) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.snowUniforms.uTime.value = elapsed;
    this.snowUniforms.uPixelRatio.value = dpr;
    this.moteUniforms.uTime.value = elapsed;
    this.moteUniforms.uPixelRatio.value = dpr;
    this.moteUniforms.uBloomBoost.value = this.tree.getBloomProgress();
    this.burstMat.uniforms.uPixelRatio.value = dpr;

    // 1. Advance active upward Sparkle Waves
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

    // 2. Update HDR twinkle & ascending sparkle wave across all 264 helical fairy lights
    const bloomLift = 1.0 + this.tree.getBloomProgress() * 0.28;
    const hasWaves = this.activeWaves.length > 0;

    for (const rig of this.fairyRigs) {
      const tier = this.tree.tiers[rig.tierIndex];
      if (!tier) continue;
      const tierBaseY = tier.pivotGroup.position.y;
      const tierScaleY = tier.scaleState.y;

      for (let i = 0; i < rig.bulbs.length; i++) {
        const b = rig.bulbs[i];
        const baseColor = this.currentLightColors[b.colorIndex];

        // Multi-harmonic organic twinkle
        const osc =
          0.5 +
          0.35 * Math.sin(elapsed * b.twinkleSpeed + b.twinklePhase) +
          0.15 * Math.sin(elapsed * b.twinkleSpeed * 1.9 + b.twinklePhase * 1.4);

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

    // 3. Ripple ascending sparkle wave shimmer across all 77 ornaments
    for (const orn of this.tree.ornaments) {
      let targetWave = 0;
      if (hasWaves) {
        const tier = this.tree.tiers[orn.tierIndex];
        if (tier) {
          const worldY = tier.pivotGroup.position.y + orn.mesh.position.y;
          for (const w of this.activeWaves) {
            const dy = worldY - w.y;
            const band = Math.exp(-(dy * dy) / 0.34);
            if (band > targetWave) targetWave = band;
          }
        }
      }
      orn.waveBoost += (targetWave - orn.waveBoost) * Math.min(1, dt * 14);
    }

    // 4. Advance pooled golden stardust burst particles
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
      p.vy = p.vy * drag - 1.35 * dt; // Gentle gravity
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

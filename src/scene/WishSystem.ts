import * as THREE from 'three';
import gsap from 'gsap';
import type { SceneCallbacks, WishItem } from '../types';
import type { Effects } from './Effects';
import type { Stage } from './Stage';
import type { InteractiveOrnament, TreeAssembly, WishPerchSlot } from './TreeAssembly';

const CLICK_DRAG_THRESHOLD_PX = 6;
const COMET_FLIGHT_DURATION = 2.1;
const TRAIL_POINTS = 72;

const TRAIL_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying float vHead;

  void main() {
    vAlpha = aAlpha;
    vHead = aAlpha;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPos.z, 0.5);
    gl_PointSize = clamp(aSize * uPixelRatio * (195.0 / dist), 1.0, 56.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const TRAIL_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTrailColor;
  varying float vAlpha;
  varying float vHead;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * 7.5);
    float crossX = exp(-abs(uv.y) * 22.0) * smoothstep(0.45, 0.0, abs(uv.x));
    float crossY = exp(-abs(uv.x) * 22.0) * smoothstep(0.45, 0.0, abs(uv.y));
    float shape = core + (crossX + crossY) * 0.32 * vHead;

    vec3 col = mix(uTrailColor, vec3(1.0, 0.98, 0.88), vHead * 0.65) * 2.1;
    gl_FragColor = vec4(col, clamp(shape, 0.0, 1.0) * vAlpha);
  }
`;

interface LandedCharm {
  wish: WishItem;
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  slot: WishPerchSlot;
  twinklePhase: number;
  baseScale: number;
  hoverScale: number;
  bounceScale: number;
}

interface ActiveComet {
  wish: WishItem;
  slot: WishPerchSlot;
  elapsed: number;
  duration: number;
  startAngle: number;
  startRadius: number;
  startY: number;
  spinTurns: number;
  sparkAccum: number;
  headMesh: THREE.Mesh;
  headMat: THREE.MeshPhysicalMaterial;
  haloSprite: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  light: THREE.PointLight;
  trailPoints: THREE.Points;
  trailGeo: THREE.BufferGeometry;
  trailMat: THREE.ShaderMaterial;
  trailPositions: Float32Array;
  trailSizes: Float32Array;
  trailAlphas: Float32Array;
  history: THREE.Vector3[];
}

export class WishSystem {
  private readonly stage: Stage;
  private readonly tree: TreeAssembly;
  private readonly effects: Effects;
  private readonly callbacks: SceneCallbacks;
  private readonly onToggleBloom: () => void;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2(-99, -99);
  private readonly downClient = { x: 0, y: 0 };
  private pointerDown = false;
  private pointerInside = false;

  private hoveredOrnament: InteractiveOrnament | null = null;
  private hoveredCharm: LandedCharm | null = null;
  private hoveredWindupKey = false;
  private lastHoverState = false;

  private readonly landedCharms: LandedCharm[] = [];
  private readonly landedCharmMeshes: THREE.Mesh[] = [];
  private readonly activeComets: ActiveComet[] = [];
  private readonly fallbackStarGeo: THREE.BufferGeometry;
  private readonly haloTexture: THREE.CanvasTexture;
  private slotCursor = 0;

  private readonly tempVecA = new THREE.Vector3();
  private readonly tempVecB = new THREE.Vector3();

  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: (e: PointerEvent) => void;
  private readonly onPointerLeaveBound: () => void;

  private disposed = false;

  constructor(
    stage: Stage,
    tree: TreeAssembly,
    effects: Effects,
    callbacks: SceneCallbacks,
    onToggleBloom: () => void,
  ) {
    this.stage = stage;
    this.tree = tree;
    this.effects = effects;
    this.callbacks = callbacks;
    this.onToggleBloom = onToggleBloom;

    this.fallbackStarGeo = new THREE.OctahedronGeometry(0.08, 0);
    this.haloTexture = this.createHaloTexture();

    const dom = this.stage.renderer.domElement;
    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onPointerUpBound = (e) => this.handlePointerUp(e);
    this.onPointerLeaveBound = () => this.handlePointerLeave();

    dom.addEventListener('pointerdown', this.onPointerDownBound);
    dom.addEventListener('pointermove', this.onPointerMoveBound);
    dom.addEventListener('pointerup', this.onPointerUpBound);
    dom.addEventListener('pointerleave', this.onPointerLeaveBound);
  }

  private createHaloTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const half = size / 2;
      const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0.0, 'rgba(255, 252, 232, 1.0)');
      grad.addColorStop(0.22, 'rgba(255, 224, 130, 0.85)');
      grad.addColorStop(0.55, 'rgba(255, 196, 78, 0.25)');
      grad.addColorStop(1.0, 'rgba(255, 180, 60, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.stage.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown(e: PointerEvent): void {
    if (e.button !== 0) return;
    this.pointerDown = true;
    this.downClient.x = e.clientX;
    this.downClient.y = e.clientY;
    this.updatePointerNdc(e);
  }

  private handlePointerMove(e: PointerEvent): void {
    this.pointerInside = true;
    this.updatePointerNdc(e);
    this.evaluateHover();
  }

  private handlePointerLeave(): void {
    this.pointerInside = false;
    this.pointerDown = false;
    this.clearHover();
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.pointerDown || e.button !== 0) return;
    this.pointerDown = false;

    const dx = e.clientX - this.downClient.x;
    const dy = e.clientY - this.downClient.y;
    const dist = Math.hypot(dx, dy);

    // Strictly distinguish orbit drag from intentional click (< 6px)
    if (dist >= CLICK_DRAG_THRESHOLD_PX) return;

    this.updatePointerNdc(e);
    const hit = this.raycastInteractive();
    if (!hit) return;

    if (hit.kind === 'ornament') {
      this.triggerOrnamentClick(hit.ornament);
    } else if (hit.kind === 'charm') {
      this.triggerCharmClick(hit.charm);
    } else if (hit.kind === 'windup') {
      this.triggerWindupKeyClick();
    }
  }

  private raycastInteractive():
    | { kind: 'ornament'; ornament: InteractiveOrnament }
    | { kind: 'charm'; charm: LandedCharm }
    | { kind: 'windup' }
    | null {
    this.raycaster.setFromCamera(this.pointerNdc, this.stage.camera);

    const targets: THREE.Object3D[] = [
      ...this.tree.ornamentMeshes,
      ...this.landedCharmMeshes,
    ];
    if (this.tree.windupKeyMesh) {
      targets.push(this.tree.windupKeyMesh);
    }
    if (targets.length === 0) return null;

    const intersects = this.raycaster.intersectObjects(targets, false);
    if (intersects.length === 0) return null;

    const obj = intersects[0].object;
    if (obj === this.tree.windupKeyMesh) {
      return { kind: 'windup' };
    }

    const ornIdx = obj.userData.ornamentIndex as number | undefined;
    if (typeof ornIdx === 'number') {
      const orn = this.tree.ornaments[ornIdx];
      if (orn) return { kind: 'ornament', ornament: orn };
    }

    const charm = obj.userData.landedCharm as LandedCharm | undefined;
    if (charm) {
      return { kind: 'charm', charm };
    }

    return null;
  }

  private evaluateHover(): void {
    if (!this.pointerInside) {
      this.clearHover();
      return;
    }

    const hit = this.raycastInteractive();

    const nextOrn = hit?.kind === 'ornament' ? hit.ornament : null;
    const nextCharm = hit?.kind === 'charm' ? hit.charm : null;
    const nextWindup = hit?.kind === 'windup';

    if (this.hoveredOrnament && this.hoveredOrnament !== nextOrn) {
      this.animateOrnamentHover(this.hoveredOrnament, false);
    }
    if (nextOrn && nextOrn !== this.hoveredOrnament) {
      this.animateOrnamentHover(nextOrn, true);
    }
    this.hoveredOrnament = nextOrn;

    if (this.hoveredCharm && this.hoveredCharm !== nextCharm) {
      this.animateCharmHover(this.hoveredCharm, false);
    }
    if (nextCharm && nextCharm !== this.hoveredCharm) {
      this.animateCharmHover(nextCharm, true);
    }
    this.hoveredCharm = nextCharm;

    if (nextWindup !== this.hoveredWindupKey) {
      this.hoveredWindupKey = nextWindup;
      this.tree.setWindupKeyHover(nextWindup);
    }

    const isHovering = Boolean(nextOrn || nextCharm || nextWindup);
    if (isHovering !== this.lastHoverState) {
      this.lastHoverState = isHovering;
      this.stage.renderer.domElement.style.cursor = isHovering ? 'pointer' : '';
      this.callbacks.onOrnamentHover?.(isHovering);
    }
  }

  private clearHover(): void {
    if (this.hoveredOrnament) {
      this.animateOrnamentHover(this.hoveredOrnament, false);
      this.hoveredOrnament = null;
    }
    if (this.hoveredCharm) {
      this.animateCharmHover(this.hoveredCharm, false);
      this.hoveredCharm = null;
    }
    if (this.hoveredWindupKey) {
      this.hoveredWindupKey = false;
      this.tree.setWindupKeyHover(false);
    }
    if (this.lastHoverState) {
      this.lastHoverState = false;
      this.stage.renderer.domElement.style.cursor = '';
      this.callbacks.onOrnamentHover?.(false);
    }
  }

  private animateOrnamentHover(orn: InteractiveOrnament, entering: boolean): void {
    gsap.killTweensOf(orn, 'hoverScale,hoverEmissive');
    gsap.to(orn, {
      hoverScale: entering ? 1.18 : 1.0,
      hoverEmissive: entering ? 0.85 : 0.0,
      duration: entering ? 0.24 : 0.3,
      ease: entering ? 'back.out(2.0)' : 'power2.out',
    });
  }

  private animateCharmHover(charm: LandedCharm, entering: boolean): void {
    gsap.killTweensOf(charm, 'hoverScale');
    gsap.to(charm, {
      hoverScale: entering ? 1.22 : 1.0,
      duration: 0.24,
      ease: entering ? 'back.out(2.0)' : 'power2.out',
    });
  }

  private triggerOrnamentClick(orn: InteractiveOrnament): void {
    // Snappy GSAP elastic bounce + momentary luminous jewel surge
    gsap.killTweensOf(orn, 'bounceScale');
    orn.bounceScale = 1.36;
    gsap.to(orn, {
      bounceScale: 1.0,
      duration: 0.78,
      ease: 'elastic.out(1.15, 0.36)',
    });

    orn.waveBoost = Math.max(orn.waveBoost, 1.0);

    orn.mesh.getWorldPosition(this.tempVecA);
    const jewelHex = orn.material.color.getHex();
    this.effects.spawnBurst(this.tempVecA, jewelHex, 34, 1.45);
    this.effects.spawnBurst(this.tempVecA, 0xffe284, 18, 1.75);
    this.effects.triggerSparkleWave();
    this.callbacks.onOrnamentClick?.(orn.index);
  }

  private triggerCharmClick(charm: LandedCharm): void {
    gsap.killTweensOf(charm, 'bounceScale');
    charm.bounceScale = 1.42;
    gsap.to(charm, {
      bounceScale: 1.0,
      duration: 0.8,
      ease: 'elastic.out(1.15, 0.35)',
    });

    charm.mesh.getWorldPosition(this.tempVecA);
    this.effects.spawnBurst(this.tempVecA, 0xffdf78, 42, 1.75);
    this.effects.triggerSparkleWave();
    this.callbacks.onOrnamentClick?.(100 + this.landedCharms.indexOf(charm));
  }

  private triggerWindupKeyClick(): void {
    if (this.tree.windupKeyMesh) {
      this.tree.windupKeyMesh.getWorldPosition(this.tempVecA);
      this.effects.spawnBurst(this.tempVecA, 0xffd870, 38, 1.55);
    }
    this.onToggleBloom();
  }

  private allocateWishSlot(): WishPerchSlot {
    const slots = this.tree.wishSlots;
    if (slots.length === 0) {
      return {
        tierIndex: 2,
        restLocalPos: new THREE.Vector3(0.95, 0.22, 0.45),
        outwardYaw: Math.atan2(0.95, 0.45),
        occupied: true,
      };
    }

    for (const slot of slots) {
      if (!slot.occupied) {
        slot.occupied = true;
        return slot;
      }
    }

    // All slots filled: recycle gracefully with slight angular offset
    const reused = slots[this.slotCursor % slots.length];
    this.slotCursor += 1;
    return reused;
  }

  private getSlotWorldPosition(slot: WishPerchSlot, target: THREE.Vector3): THREE.Vector3 {
    const tier = this.tree.tiers[slot.tierIndex];
    if (!tier) return target.copy(slot.restLocalPos);

    tier.wishGroup.updateWorldMatrix(true, false);
    target.set(
      slot.restLocalPos.x * tier.scaleState.xz,
      slot.restLocalPos.y * tier.scaleState.y,
      slot.restLocalPos.z * tier.scaleState.xz,
    );
    return tier.wishGroup.localToWorld(target);
  }

  private mountPermanentStarCharm(
    wish: WishItem,
    slot: WishPerchSlot,
    animatePopIn: boolean,
  ): LandedCharm | null {
    const tier = this.tree.tiers[slot.tierIndex];
    if (!tier) return null;

    const geo = this.tree.starCharmGeometry ?? this.fallbackStarGeo;
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xf6d268,
      emissive: new THREE.Color(0xffc248),
      emissiveIntensity: 0.45,
      metalness: 0.94,
      roughness: 0.14,
      clearcoat: 0.5,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.35,
    });

    const baseScale = THREE.MathUtils.lerp(1.08, 0.84, slot.tierIndex / 6);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `wish_star_${wish.id}`;
    mesh.position.set(
      slot.restLocalPos.x * tier.scaleState.xz,
      slot.restLocalPos.y * tier.scaleState.y,
      slot.restLocalPos.z * tier.scaleState.xz,
    );
    mesh.rotation.y = slot.outwardYaw;
    mesh.scale.setScalar(animatePopIn ? 0.001 : baseScale);
    mesh.castShadow = true;
    mesh.userData.restLocalPos = slot.restLocalPos.clone();

    const charm: LandedCharm = {
      wish,
      mesh,
      material: mat,
      slot,
      twinklePhase: Math.random() * Math.PI * 2,
      baseScale,
      hoverScale: 1,
      bounceScale: animatePopIn ? 0.001 : 1,
    };
    mesh.userData.landedCharm = charm;

    tier.wishGroup.add(mesh);
    this.landedCharms.push(charm);
    this.landedCharmMeshes.push(mesh);

    if (animatePopIn) {
      gsap.to(charm, {
        bounceScale: 1.0,
        duration: 0.65,
        ease: 'back.out(2.4)',
      });
    }

    return charm;
  }

  /** Silently places persisted wishes on startup without launch animations or callbacks. */
  public seedInitialWishes(wishes: readonly WishItem[]): void {
    for (const wish of wishes) {
      if (!wish || !wish.id) continue;
      const slot = this.allocateWishSlot();
      this.mountPermanentStarCharm(wish, slot, false);
    }
  }

  /** Launches a radiant HDR golden comet spiraling up the tree and landing as a permanent star charm. */
  public launchWish(text: string): WishItem {
    const cleanText = text.trim() || 'Starlight & Joy';
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `wish-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    const wish: WishItem = {
      id,
      text: cleanText,
      createdAt: Date.now(),
    };

    const slot = this.allocateWishSlot();
    const targetWorld = this.getSlotWorldPosition(slot, this.tempVecA);
    const targetAngle = Math.atan2(targetWorld.z, targetWorld.x);
    const spinTurns = 1.35;
    const startAngle = targetAngle - Math.PI * 2 * spinTurns;
    const startRadius = 2.15;
    const startY = 0.58;

    const geo = this.tree.starCharmGeometry ?? this.fallbackStarGeo;
    const headMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff0b0,
      emissive: new THREE.Color(0xffcc54),
      emissiveIntensity: 2.0,
      metalness: 0.9,
      roughness: 0.1,
    });
    const headMesh = new THREE.Mesh(geo, headMat);
    headMesh.scale.setScalar(1.25);

    const haloMat = new THREE.SpriteMaterial({
      map: this.haloTexture,
      color: 0xffe28a,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(0.58, 0.58, 1);

    const light = new THREE.PointLight(0xffd472, 2.4, 4.8, 2);

    const startPos = new THREE.Vector3(
      Math.cos(startAngle) * startRadius,
      startY,
      Math.sin(startAngle) * startRadius,
    );
    headMesh.position.copy(startPos);
    haloSprite.position.copy(startPos);
    light.position.copy(startPos);

    // Curving Stardust Ribbon Trail
    const trailPositions = new Float32Array(TRAIL_POINTS * 3);
    const trailSizes = new Float32Array(TRAIL_POINTS);
    const trailAlphas = new Float32Array(TRAIL_POINTS);
    const history: THREE.Vector3[] = [];
    for (let i = 0; i < TRAIL_POINTS; i++) {
      history.push(startPos.clone());
      trailPositions[i * 3] = startPos.x;
      trailPositions[i * 3 + 1] = startPos.y;
      trailPositions[i * 3 + 2] = startPos.z;
      const frac = 1 - i / (TRAIL_POINTS - 1);
      trailSizes[i] = 0.03 + frac * 0.14;
      trailAlphas[i] = Math.pow(frac, 1.75) * 0.95;
    }

    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trailGeo.setAttribute('aSize', new THREE.BufferAttribute(trailSizes, 1));
    trailGeo.setAttribute('aAlpha', new THREE.BufferAttribute(trailAlphas, 1));

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const trailMat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: dpr },
        uTrailColor: { value: new THREE.Color(0xffc95c) },
      },
      vertexShader: TRAIL_VERTEX_SHADER,
      fragmentShader: TRAIL_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const trailPoints = new THREE.Points(trailGeo, trailMat);
    trailPoints.frustumCulled = false;

    this.stage.scene.add(headMesh, haloSprite, light, trailPoints);
    this.effects.spawnBurst(startPos, 0xffe084, 24, 1.25);

    this.activeComets.push({
      wish,
      slot,
      elapsed: 0,
      duration: COMET_FLIGHT_DURATION,
      startAngle,
      startRadius,
      startY,
      spinTurns,
      sparkAccum: 0,
      headMesh,
      headMat,
      haloSprite,
      haloMat,
      light,
      trailPoints,
      trailGeo,
      trailMat,
      trailPositions,
      trailSizes,
      trailAlphas,
      history,
    });

    return wish;
  }

  private disposeComet(comet: ActiveComet): void {
    comet.headMesh.removeFromParent();
    comet.headMat.dispose();
    comet.haloSprite.removeFromParent();
    comet.haloMat.dispose();
    comet.light.removeFromParent();
    comet.trailPoints.removeFromParent();
    comet.trailGeo.dispose();
    comet.trailMat.dispose();
  }

  public update(dt: number, elapsed: number): void {
    if (this.disposed) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // 1. Update permanent landed Wish Star charms (gentle twinkle + hover/bounce scale)
    for (const charm of this.landedCharms) {
      const targetScale = charm.baseScale * charm.hoverScale * charm.bounceScale;
      const nextScale =
        charm.mesh.scale.x + (targetScale - charm.mesh.scale.x) * Math.min(1, dt * 16);
      charm.mesh.scale.setScalar(nextScale);

      const twinkle = 0.14 * Math.sin(elapsed * 3.1 + charm.twinklePhase);
      charm.material.emissiveIntensity = 0.45 + twinkle + (charm.hoverScale > 1.05 ? 0.55 : 0);
      charm.mesh.rotation.z = Math.sin(elapsed * 1.9 + charm.twinklePhase) * 0.08;
    }

    // 2. Advance active Wish Comets along curving helical ascent toward live perch slots
    for (let i = this.activeComets.length - 1; i >= 0; i--) {
      const c = this.activeComets[i];
      c.elapsed += dt;
      const rawT = THREE.MathUtils.clamp(c.elapsed / c.duration, 0, 1);
      // Smooth couture ease-in-out quintic curve
      const t =
        rawT < 0.5
          ? 4 * rawT * rawT * rawT
          : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

      // Re-sample live world position of target slot so landing stays pinpoint even mid-bloom!
      const targetWorld = this.getSlotWorldPosition(c.slot, this.tempVecB);
      const targetRadius = Math.hypot(targetWorld.x, targetWorld.z);
      const targetAngle = Math.atan2(targetWorld.z, targetWorld.x);

      // Compute graceful spiral trajectory converging seamlessly onto targetWorld at t=1
      const totalSweep = Math.PI * 2 * c.spinTurns;
      const angleDiff = targetAngle - c.startAngle;
      const alignedTurns = Math.round((totalSweep - angleDiff) / (Math.PI * 2));
      const endAngle = targetAngle + alignedTurns * Math.PI * 2;

      const angle = THREE.MathUtils.lerp(c.startAngle, endAngle, t);
      const bulge = Math.sin(t * Math.PI) * 0.68;
      const radius = THREE.MathUtils.lerp(c.startRadius, targetRadius, t) + bulge;
      const y = THREE.MathUtils.lerp(c.startY, targetWorld.y, t) + Math.sin(t * Math.PI) * 0.35;

      const spiralX = Math.cos(angle) * radius;
      const spiralZ = Math.sin(angle) * radius;

      // Final blend into exact targetWorld during last 18% for crisp magnetic lock-in
      const lock = THREE.MathUtils.smoothstep(t, 0.82, 1.0);
      const px = THREE.MathUtils.lerp(spiralX, targetWorld.x, lock);
      const py = THREE.MathUtils.lerp(y, targetWorld.y, lock);
      const pz = THREE.MathUtils.lerp(spiralZ, targetWorld.z, lock);

      c.headMesh.position.set(px, py, pz);
      c.headMesh.rotation.y += dt * 7.5;
      c.headMesh.rotation.z += dt * 4.2;
      c.haloSprite.position.set(px, py, pz);
      const haloPulse = 0.64 + 0.16 * Math.sin(elapsed * 18.0);
      c.haloSprite.scale.set(haloPulse, haloPulse, 1);
      c.light.position.set(px, py, pz);
      c.trailMat.uniforms.uPixelRatio.value = dpr;

      // Shift trail ribbon history and write fresh head point
      for (let k = TRAIL_POINTS - 1; k > 0; k--) {
        c.history[k].copy(c.history[k - 1]);
      }
      c.history[0].set(px, py, pz);

      for (let k = 0; k < TRAIL_POINTS; k++) {
        const pt = c.history[k];
        const scatter = (k / TRAIL_POINTS) * 0.04;
        c.trailPositions[k * 3] = pt.x + Math.sin(elapsed * 11 + k * 1.7) * scatter;
        c.trailPositions[k * 3 + 1] = pt.y + Math.cos(elapsed * 9 + k * 1.3) * scatter;
        c.trailPositions[k * 3 + 2] = pt.z + Math.sin(elapsed * 13 + k * 2.1) * scatter;
      }
      (c.trailGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

      // Shed delicate stardust sparks along flight path
      c.sparkAccum += dt;
      if (c.sparkAccum >= 0.085 && rawT < 0.92) {
        c.sparkAccum = 0;
        this.tempVecA.set(px, py, pz);
        this.effects.spawnBurst(this.tempVecA, 0xffe288, 5, 0.55);
      }

      // Comet Arrival!
      if (rawT >= 1) {
        this.mountPermanentStarCharm(c.wish, c.slot, true);
        this.effects.spawnBurst(targetWorld, 0xffe484, 52, 2.05);
        this.effects.triggerSparkleWave();
        this.stage.pulseCoreLight(0.85);

        const landedWish = c.wish;
        this.disposeComet(c);
        this.activeComets.splice(i, 1);
        this.callbacks.onWishLanded?.(landedWish);
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    const dom = this.stage.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    dom.removeEventListener('pointermove', this.onPointerMoveBound);
    dom.removeEventListener('pointerup', this.onPointerUpBound);
    dom.removeEventListener('pointerleave', this.onPointerLeaveBound);
    dom.style.cursor = '';

    for (const comet of this.activeComets) {
      this.disposeComet(comet);
    }
    this.activeComets.length = 0;

    for (const charm of this.landedCharms) {
      gsap.killTweensOf(charm);
      charm.mesh.removeFromParent();
      charm.material.dispose();
    }
    this.landedCharms.length = 0;
    this.landedCharmMeshes.length = 0;

    this.fallbackStarGeo.dispose();
    this.haloTexture.dispose();
  }
}

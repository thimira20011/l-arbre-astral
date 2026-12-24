import * as THREE from 'three';
import gsap from 'gsap';
import type { GiftId, SceneCallbacks, SharedCardPayload, WishItem } from '../types';
import type { Effects } from './Effects';
import type { Stage } from './Stage';
import type {
  GiftRig,
  InteractiveOrnament,
  TreeAssembly,
  WishPerchSlot,
} from './TreeAssembly';

const CLICK_DRAG_THRESHOLD_PX = 6;
const COMET_FLIGHT_DURATION = 2.1;
const SHARED_ORB_DURATION = 2.3;
const TRAIL_POINTS = 72;
const SHARED_TRAIL_POINTS = 96;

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
  kind: 'wish' | 'shared-orb';
  wish: WishItem;
  sharedPayload?: SharedCardPayload;
  slot: WishPerchSlot;
  elapsed: number;
  duration: number;
  startAngle: number;
  startRadius: number;
  startY: number;
  spinTurns: number;
  sparkAccum: number;
  trailLen: number;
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

type HoverKind = 'ornament' | 'windup' | 'gift' | null;

export class WishSystem {
  private readonly stage: Stage;
  private readonly tree: TreeAssembly;
  private readonly effects: Effects;
  private readonly callbacks: SceneCallbacks;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2(-99, -99);
  private readonly downClient = { x: 0, y: 0 };
  private readonly prevClient = { x: 0, y: 0, valid: false };
  private readonly prevWakeWorld = new THREE.Vector3();
  private hasPrevWakeWorld = false;

  private pointerDown = false;
  private pointerInside = false;
  private draggingWindupKey = false;
  private windDragMovedPx = 0;

  private hoveredOrnament: InteractiveOrnament | null = null;
  private hoveredCharm: LandedCharm | null = null;
  private hoveredGift: GiftRig | null = null;
  private hoveredWindupKey = false;
  private lastHoverKind: HoverKind = null;
  private lastHoverLabel: string | undefined;

  private readonly landedCharms: LandedCharm[] = [];
  private readonly landedCharmMeshes: THREE.Mesh[] = [];
  private readonly activeComets: ActiveComet[] = [];
  private readonly fallbackStarGeo: THREE.BufferGeometry;
  private readonly sharedOrbGeo: THREE.BufferGeometry;
  private readonly haloTexture: THREE.CanvasTexture;
  private slotCursor = 0;

  private readonly tempVecA = new THREE.Vector3();
  private readonly tempVecB = new THREE.Vector3();
  private readonly tempCamForward = new THREE.Vector3();
  private readonly tempCamRight = new THREE.Vector3();
  private readonly tempCamUp = new THREE.Vector3();
  private readonly tempPlane = new THREE.Plane();
  private readonly tempWakeHit = new THREE.Vector3();
  private readonly tempWakeVel = new THREE.Vector3();
  private readonly tempBrushPush = new THREE.Vector3();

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
  ) {
    this.stage = stage;
    this.tree = tree;
    this.effects = effects;
    this.callbacks = callbacks;

    this.fallbackStarGeo = new THREE.OctahedronGeometry(0.08, 0);
    this.sharedOrbGeo = new THREE.IcosahedronGeometry(0.115, 2);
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

  private feedSnowGlobeWake(): void {
    this.raycaster.setFromCamera(this.pointerNdc, this.stage.camera);
    this.stage.camera.getWorldDirection(this.tempCamForward);
    // Vertical interaction plane through the tree axis facing the camera
    this.tempPlane.setFromNormalAndCoplanarPoint(
      this.tempCamForward,
      this.stage.controls.target,
    );
    const hit = this.raycaster.ray.intersectPlane(this.tempPlane, this.tempWakeHit);
    if (!hit) return;

    if (this.hasPrevWakeWorld) {
      this.tempWakeVel.subVectors(this.tempWakeHit, this.prevWakeWorld).multiplyScalar(22.0);
      const speed = this.tempWakeVel.length();
      if (speed > 8.5) {
        this.tempWakeVel.multiplyScalar(8.5 / speed);
      }
      this.effects.applyCursorWake(this.tempWakeHit, this.tempWakeVel);
    }
    this.prevWakeWorld.copy(this.tempWakeHit);
    this.hasPrevWakeWorld = true;
  }

  private handlePointerDown(e: PointerEvent): void {
    if (e.button !== 0) return;
    this.pointerDown = true;
    this.downClient.x = e.clientX;
    this.downClient.y = e.clientY;
    this.prevClient.x = e.clientX;
    this.prevClient.y = e.clientY;
    this.prevClient.valid = true;
    this.updatePointerNdc(e);

    // Check if user grabbed the 3D brass wind-up key to drag-turn it!
    const hit = this.raycastInteractive();
    if (hit?.kind === 'windup') {
      this.draggingWindupKey = true;
      this.windDragMovedPx = 0;
      this.tree.setWindDragging(true);
      this.stage.setControlsEnabled(false);
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    this.pointerInside = true;
    const dx = this.prevClient.valid ? e.clientX - this.prevClient.x : 0;
    const dy = this.prevClient.valid ? e.clientY - this.prevClient.y : 0;
    this.prevClient.x = e.clientX;
    this.prevClient.y = e.clientY;
    this.prevClient.valid = true;

    this.updatePointerNdc(e);

    // 1. If drag-turning the 3D brass wind-up key, turn it 1:1 with pointer motion!
    if (this.draggingWindupKey) {
      const stepDist = Math.hypot(dx, dy);
      this.windDragMovedPx += stepDist;
      if (stepDist > 0.25) {
        const deltaRad = -dy * 0.02 + dx * 0.009;
        this.tree.applyWindKeyDelta(deltaRad, true);
      }
      return;
    }

    // 2. Feed Snow Globe Cursor Wake so sweeping/dragging swirls snow organically
    this.feedSnowGlobeWake();

    // 3. Evaluate hover & brush momentum across ornaments, wind-up key, and gifts
    this.evaluateHover(dx, dy);
  }

  private handlePointerLeave(): void {
    this.pointerInside = false;
    this.pointerDown = false;
    this.prevClient.valid = false;
    this.hasPrevWakeWorld = false;
    if (this.draggingWindupKey) {
      this.draggingWindupKey = false;
      this.tree.setWindDragging(false);
      this.stage.setControlsEnabled(true);
    }
    this.clearHover();
  }

  private handlePointerUp(e: PointerEvent): void {
    if (e.button !== 0) return;

    if (this.draggingWindupKey) {
      this.draggingWindupKey = false;
      this.tree.setWindDragging(false);
      this.stage.setControlsEnabled(true);
      this.pointerDown = false;
      // A crisp click (< 6px) on the brass wind-up key delivers a tactile horological wind impulse!
      if (this.windDragMovedPx < CLICK_DRAG_THRESHOLD_PX) {
        this.tree.windKey(0.28);
      }
      return;
    }

    if (!this.pointerDown) return;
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
      this.tree.windKey(0.28);
    } else if (hit.kind === 'gift') {
      this.triggerGiftClick(hit.gift);
    }
  }

  private raycastInteractive():
    | { kind: 'ornament'; ornament: InteractiveOrnament }
    | { kind: 'charm'; charm: LandedCharm }
    | { kind: 'windup' }
    | { kind: 'gift'; gift: GiftRig }
    | null {
    this.raycaster.setFromCamera(this.pointerNdc, this.stage.camera);

    const targets: THREE.Object3D[] = [
      ...this.tree.ornamentMeshes,
      ...this.landedCharmMeshes,
      ...this.tree.giftMeshes,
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

    const giftId = obj.userData.giftId as GiftId | undefined;
    if (giftId) {
      const gift = this.tree.getGiftById(giftId);
      if (gift) return { kind: 'gift', gift };
    }

    const charm = obj.userData.landedCharm as LandedCharm | undefined;
    if (charm) {
      return { kind: 'charm', charm };
    }

    return null;
  }

  private emitHoverState(kind: HoverKind, label?: string): void {
    const isHovering = kind !== null;
    const prevHovering = this.lastHoverKind !== null;

    if (kind !== this.lastHoverKind || label !== this.lastHoverLabel) {
      this.lastHoverKind = kind;
      this.lastHoverLabel = label;

      const dom = this.stage.renderer.domElement;
      if (kind === 'windup') {
        dom.style.cursor = 'ew-resize';
      } else if (isHovering) {
        dom.style.cursor = 'pointer';
      } else {
        dom.style.cursor = '';
      }

      this.callbacks.onInteractiveHover?.(kind, label);
    }

    if (isHovering !== prevHovering) {
      this.callbacks.onOrnamentHover?.(isHovering);
    }
  }

  private evaluateHover(dx = 0, dy = 0): void {
    if (!this.pointerInside) {
      this.clearHover();
      return;
    }

    const hit = this.raycastInteractive();

    const nextOrn = hit?.kind === 'ornament' ? hit.ornament : null;
    const nextCharm = hit?.kind === 'charm' ? hit.charm : null;
    const nextGift = hit?.kind === 'gift' ? hit.gift : null;
    const nextWindup = hit?.kind === 'windup';

    if (this.hoveredOrnament && this.hoveredOrnament !== nextOrn) {
      this.animateOrnamentHover(this.hoveredOrnament, false);
    }
    if (nextOrn && nextOrn !== this.hoveredOrnament) {
      this.animateOrnamentHover(nextOrn, true);
    }
    this.hoveredOrnament = nextOrn;

    // Gentle cursor-brush pendulum momentum when gliding across an ornament!
    const moveMag = Math.hypot(dx, dy);
    if (nextOrn && moveMag > 2.2) {
      this.stage.camera.matrixWorld.extractBasis(
        this.tempCamRight,
        this.tempCamUp,
        this.tempCamForward,
      );
      const clampedDx = THREE.MathUtils.clamp(dx, -26, 26);
      const clampedDy = THREE.MathUtils.clamp(dy, -26, 26);
      this.tempBrushPush
        .copy(this.tempCamRight)
        .multiplyScalar(clampedDx * 0.085)
        .addScaledVector(this.tempCamUp, -clampedDy * 0.045);
      this.tree.impulseOrnamentPendulum(nextOrn, this.tempBrushPush, 1.0, false);
    }

    if (this.hoveredCharm && this.hoveredCharm !== nextCharm) {
      this.animateCharmHover(this.hoveredCharm, false);
    }
    if (nextCharm && nextCharm !== this.hoveredCharm) {
      this.animateCharmHover(nextCharm, true);
    }
    this.hoveredCharm = nextCharm;

    if (this.hoveredGift && this.hoveredGift !== nextGift) {
      this.tree.setGiftHover(this.hoveredGift, false);
    }
    if (nextGift && nextGift !== this.hoveredGift) {
      this.tree.setGiftHover(nextGift, true);
    }
    this.hoveredGift = nextGift;

    if (nextWindup !== this.hoveredWindupKey) {
      this.hoveredWindupKey = nextWindup;
      this.tree.setWindupKeyHover(nextWindup);
    }

    if (nextWindup) {
      this.emitHoverState('windup', 'Drag or click to wind clockwork');
    } else if (nextGift) {
      this.emitHoverState('gift', nextGift.spec.label);
    } else if (nextOrn || nextCharm) {
      this.emitHoverState('ornament');
    } else {
      this.emitHoverState(null);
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
    if (this.hoveredGift) {
      this.tree.setGiftHover(this.hoveredGift, false);
      this.hoveredGift = null;
    }
    if (this.hoveredWindupKey) {
      this.hoveredWindupKey = false;
      this.tree.setWindupKeyHover(false);
    }
    this.emitHoverState(null);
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
    // 1. Snappy GSAP elastic bounce
    gsap.killTweensOf(orn, 'bounceScale');
    orn.bounceScale = 1.34;
    gsap.to(orn, {
      bounceScale: 1.0,
      duration: 0.78,
      ease: 'elastic.out(1.15, 0.36)',
    });

    // 2. Strong weighted pendulum swing + traveling specular glint flash!
    orn.mesh.getWorldPosition(this.tempVecA);
    this.stage.camera.matrixWorld.extractBasis(
      this.tempCamRight,
      this.tempCamUp,
      this.tempCamForward,
    );
    const tangentSign = orn.index % 2 === 0 ? 1 : -1;
    this.tempBrushPush
      .copy(this.tempCamRight)
      .multiplyScalar(tangentSign * 0.85)
      .addScaledVector(this.tempCamForward, -0.55)
      .normalize();
    this.tree.impulseOrnamentPendulum(orn, this.tempBrushPush, 4.1, true);

    orn.waveBoost = Math.max(orn.waveBoost, 1.0);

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

  private triggerGiftClick(gift: GiftRig): void {
    this.tree.triggerGiftBounce(gift);

    // Spawn celebratory ribbon-gold + velvet-jewel burst right above the sculpted bow!
    this.tempVecA.set(gift.spec.x, gift.spec.bowTopY + 0.06, gift.spec.z);
    const ribbonHex = gift.ribbonMat.color.getHex();
    const wrapHex = gift.boxMat.color.getHex();
    this.effects.spawnBurst(this.tempVecA, ribbonHex, 36, 1.65);
    this.effects.spawnBurst(this.tempVecA, wrapHex, 18, 1.25);

    this.callbacks.onGiftClick?.(gift.id);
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

  private createWishItem(text: string, from?: string): WishItem {
    const cleanText = text.trim() || 'Starlight & Joy';
    const cleanFrom = from?.trim() || undefined;
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `wish-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    const item: WishItem = {
      id,
      text: cleanText,
      createdAt: Date.now(),
    };
    if (cleanFrom) {
      item.from = cleanFrom;
    }
    return item;
  }

  private spawnCometEntity(opts: {
    kind: 'wish' | 'shared-orb';
    wish: WishItem;
    sharedPayload?: SharedCardPayload;
    slot: WishPerchSlot;
    startAngle: number;
    startRadius: number;
    startY: number;
    spinTurns: number;
    duration: number;
  }): void {
    const isOrb = opts.kind === 'shared-orb';
    const trailLen = isOrb ? SHARED_TRAIL_POINTS : TRAIL_POINTS;
    const geo = isOrb
      ? this.sharedOrbGeo
      : (this.tree.starCharmGeometry ?? this.fallbackStarGeo);

    const headMat = new THREE.MeshPhysicalMaterial({
      color: isOrb ? 0xfff7d4 : 0xfff0b0,
      emissive: new THREE.Color(isOrb ? 0xffd768 : 0xffcc54),
      emissiveIntensity: isOrb ? 2.65 : 2.0,
      metalness: isOrb ? 0.35 : 0.9,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const headMesh = new THREE.Mesh(geo, headMat);
    headMesh.scale.setScalar(isOrb ? 1.15 : 1.25);

    const haloMat = new THREE.SpriteMaterial({
      map: this.haloTexture,
      color: 0xffe48c,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    const baseHalo = isOrb ? 0.95 : 0.58;
    haloSprite.scale.set(baseHalo, baseHalo, 1);

    const light = new THREE.PointLight(0xffd676, isOrb ? 3.2 : 2.4, isOrb ? 6.0 : 4.8, 2);

    const startPos = new THREE.Vector3(
      Math.cos(opts.startAngle) * opts.startRadius,
      opts.startY,
      Math.sin(opts.startAngle) * opts.startRadius,
    );
    headMesh.position.copy(startPos);
    haloSprite.position.copy(startPos);
    light.position.copy(startPos);

    const trailPositions = new Float32Array(trailLen * 3);
    const trailSizes = new Float32Array(trailLen);
    const trailAlphas = new Float32Array(trailLen);
    const history: THREE.Vector3[] = [];
    for (let i = 0; i < trailLen; i++) {
      history.push(startPos.clone());
      trailPositions[i * 3] = startPos.x;
      trailPositions[i * 3 + 1] = startPos.y;
      trailPositions[i * 3 + 2] = startPos.z;
      const frac = 1 - i / (trailLen - 1);
      trailSizes[i] = (isOrb ? 0.045 : 0.03) + frac * (isOrb ? 0.18 : 0.14);
      trailAlphas[i] = Math.pow(frac, 1.65) * 0.95;
    }

    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trailGeo.setAttribute('aSize', new THREE.BufferAttribute(trailSizes, 1));
    trailGeo.setAttribute('aAlpha', new THREE.BufferAttribute(trailAlphas, 1));

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const trailMat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: dpr },
        uTrailColor: { value: new THREE.Color(0xffcd5e) },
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
    this.effects.spawnBurst(startPos, 0xffe288, isOrb ? 36 : 24, isOrb ? 1.55 : 1.25);

    this.activeComets.push({
      kind: opts.kind,
      wish: opts.wish,
      sharedPayload: opts.sharedPayload,
      slot: opts.slot,
      elapsed: 0,
      duration: opts.duration,
      startAngle: opts.startAngle,
      startRadius: opts.startRadius,
      startY: opts.startY,
      spinTurns: opts.spinTurns,
      sparkAccum: 0,
      trailLen,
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
  }

  /** Launches a radiant HDR golden comet spiraling up the tree and landing as a permanent star charm. */
  public launchWish(text: string, from?: string): WishItem {
    const wish = this.createWishItem(text, from);
    const slot = this.allocateWishSlot();
    const targetWorld = this.getSlotWorldPosition(slot, this.tempVecA);
    const targetAngle = Math.atan2(targetWorld.z, targetWorld.x);
    const spinTurns = 1.35;

    this.spawnCometEntity({
      kind: 'wish',
      wish,
      slot,
      startAngle: targetAngle - Math.PI * 2 * spinTurns,
      startRadius: 2.15,
      startY: 0.58,
      spinTurns,
      duration: COMET_FLIGHT_DURATION,
    });

    return wish;
  }

  /**
   * Plays the grand Shared Holiday Card arrival: launches a radiant golden Wish Orb
   * from the plinth (Y=0.58) spiraling straight up into the Starburst Crown (~Y=4.95/6.85)
   * over ~2.3s, detonating into a golden supernova + canopy sparkle wave, perching a permanent
   * star-charm, and firing `callbacks.onSharedWishArrived(payload)`.
   */
  public playSharedWishArrival(payload: SharedCardPayload): void {
    const wish = this.createWishItem(payload.wish, payload.from);
    const slot = this.allocateWishSlot();

    this.spawnCometEntity({
      kind: 'shared-orb',
      wish,
      sharedPayload: payload,
      slot,
      startAngle: Math.PI * 0.45,
      startRadius: 1.95,
      startY: 0.58,
      spinTurns: 1.75,
      duration: SHARED_ORB_DURATION,
    });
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

    // 1. Update permanent landed Wish Star charms
    for (const charm of this.landedCharms) {
      const targetScale = charm.baseScale * charm.hoverScale * charm.bounceScale;
      const nextScale =
        charm.mesh.scale.x + (targetScale - charm.mesh.scale.x) * Math.min(1, dt * 16);
      charm.mesh.scale.setScalar(nextScale);

      const twinkle = 0.14 * Math.sin(elapsed * 3.1 + charm.twinklePhase);
      charm.material.emissiveIntensity =
        0.45 + twinkle + (charm.hoverScale > 1.05 ? 0.55 : 0);
      charm.mesh.rotation.z = Math.sin(elapsed * 1.9 + charm.twinklePhase) * 0.08;
    }

    // 2. Advance active Wish Comets & Shared Holiday Wish Orbs
    for (let i = this.activeComets.length - 1; i >= 0; i--) {
      const c = this.activeComets[i];
      c.elapsed += dt;
      const rawT = THREE.MathUtils.clamp(c.elapsed / c.duration, 0, 1);
      const t =
        rawT < 0.5
          ? 4 * rawT * rawT * rawT
          : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

      let px = 0;
      let py = 0;
      let pz = 0;

      if (c.kind === 'shared-orb') {
        // Grand helical ascent from plinth (Y=0.58) straight into the Starburst Crown!
        const crownY = this.tree.getCrownHeight() + 0.52;
        const endAngle = c.startAngle + Math.PI * 2 * c.spinTurns;
        const angle = THREE.MathUtils.lerp(c.startAngle, endAngle, t);
        const radius =
          THREE.MathUtils.lerp(c.startRadius, 0.0, Math.pow(t, 0.88)) +
          Math.sin(t * Math.PI) * 0.52;
        py = THREE.MathUtils.lerp(c.startY, crownY, t) + Math.sin(t * Math.PI) * 0.24;
        const lock = THREE.MathUtils.smoothstep(t, 0.85, 1.0);
        px = THREE.MathUtils.lerp(Math.cos(angle) * radius, 0, lock);
        pz = THREE.MathUtils.lerp(Math.sin(angle) * radius, 0, lock);
        this.tempVecB.set(0, crownY, 0);
      } else {
        const targetWorld = this.getSlotWorldPosition(c.slot, this.tempVecB);
        const targetRadius = Math.hypot(targetWorld.x, targetWorld.z);
        const targetAngle = Math.atan2(targetWorld.z, targetWorld.x);

        const totalSweep = Math.PI * 2 * c.spinTurns;
        const angleDiff = targetAngle - c.startAngle;
        const alignedTurns = Math.round((totalSweep - angleDiff) / (Math.PI * 2));
        const endAngle = targetAngle + alignedTurns * Math.PI * 2;

        const angle = THREE.MathUtils.lerp(c.startAngle, endAngle, t);
        const bulge = Math.sin(t * Math.PI) * 0.68;
        const radius = THREE.MathUtils.lerp(c.startRadius, targetRadius, t) + bulge;
        const y = THREE.MathUtils.lerp(c.startY, targetWorld.y, t) + Math.sin(t * Math.PI) * 0.35;

        const lock = THREE.MathUtils.smoothstep(t, 0.82, 1.0);
        px = THREE.MathUtils.lerp(Math.cos(angle) * radius, targetWorld.x, lock);
        py = THREE.MathUtils.lerp(y, targetWorld.y, lock);
        pz = THREE.MathUtils.lerp(Math.sin(angle) * radius, targetWorld.z, lock);
      }

      c.headMesh.position.set(px, py, pz);
      c.headMesh.rotation.y += dt * 7.5;
      c.headMesh.rotation.z += dt * 4.2;
      c.haloSprite.position.set(px, py, pz);
      const baseHalo = c.kind === 'shared-orb' ? 0.92 : 0.62;
      const haloPulse = baseHalo + 0.18 * Math.sin(elapsed * 18.0);
      c.haloSprite.scale.set(haloPulse, haloPulse, 1);
      c.light.position.set(px, py, pz);
      c.trailMat.uniforms.uPixelRatio.value = dpr;

      for (let k = c.trailLen - 1; k > 0; k--) {
        c.history[k].copy(c.history[k - 1]);
      }
      c.history[0].set(px, py, pz);

      for (let k = 0; k < c.trailLen; k++) {
        const pt = c.history[k];
        const scatter = (k / c.trailLen) * 0.045;
        c.trailPositions[k * 3] = pt.x + Math.sin(elapsed * 11 + k * 1.7) * scatter;
        c.trailPositions[k * 3 + 1] = pt.y + Math.cos(elapsed * 9 + k * 1.3) * scatter;
        c.trailPositions[k * 3 + 2] = pt.z + Math.sin(elapsed * 13 + k * 2.1) * scatter;
      }
      (c.trailGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

      c.sparkAccum += dt;
      if (c.sparkAccum >= (c.kind === 'shared-orb' ? 0.055 : 0.085) && rawT < 0.94) {
        c.sparkAccum = 0;
        this.tempVecA.set(px, py, pz);
        this.effects.spawnBurst(this.tempVecA, 0xffe288, c.kind === 'shared-orb' ? 8 : 5, 0.65);
      }

      // Arrival Climax!
      if (rawT >= 1) {
        this.mountPermanentStarCharm(c.wish, c.slot, true);

        if (c.kind === 'shared-orb') {
          // Golden Supernova at the Starburst Crown!
          this.effects.spawnBurst(this.tempVecB, 0xfff2ba, 72, 2.8);
          this.effects.spawnBurst(this.tempVecB, 0xffcc52, 48, 2.0);
          this.effects.spawnBurst(this.tempVecB, 0xffffff, 28, 3.4);
          this.tree.pulseTopper(0.85);
          this.stage.pulseCoreLight(0.95);
          this.effects.triggerSparkleWave();

          const payload = c.sharedPayload;
          this.disposeComet(c);
          this.activeComets.splice(i, 1);
          if (payload) {
            this.callbacks.onSharedWishArrived?.(payload);
          }
        } else {
          this.effects.spawnBurst(this.tempVecB, 0xffe484, 52, 2.05);
          this.effects.triggerSparkleWave();
          this.stage.pulseCoreLight(0.85);

          const landedWish = c.wish;
          this.disposeComet(c);
          this.activeComets.splice(i, 1);
          this.callbacks.onWishLanded?.(landedWish);
        }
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

    if (this.draggingWindupKey) {
      this.draggingWindupKey = false;
      this.tree.setWindDragging(false);
      this.stage.setControlsEnabled(true);
    }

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
    this.sharedOrbGeo.dispose();
    this.haloTexture.dispose();
  }
}

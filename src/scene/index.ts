import { DEFAULT_PALETTE_ID, PALETTES } from '../palettes';
import type {
  CameraPresetId,
  PaletteId,
  SceneCallbacks,
  SharedCardPayload,
  SnowLevel,
  TreeSceneController,
  WishItem,
} from '../types';
import { Effects } from './Effects';
import { Stage } from './Stage';
import { TreeAssembly } from './TreeAssembly';
import { WishSystem } from './WishSystem';

/**
 * Creates, loads, and starts the full 3D WebGL scene for "L'Arbre Astral" (Holiday 2026).
 */
export async function createTreeScene(
  container: HTMLElement,
  initialPalette: PaletteId,
  callbacks?: SceneCallbacks,
  initialWishes?: WishItem[],
): Promise<TreeSceneController> {
  const safeCallbacks: SceneCallbacks = callbacks ?? {};
  const paletteConfig = PALETTES[initialPalette] ?? PALETTES[DEFAULT_PALETTE_ID];

  // 1. Initialize WebGL stage, dark-salon PMREM, seamless 3D aurora sky, Reflector & lighting
  const stage = new Stage({
    container,
    initialPalette: paletteConfig,
  });

  // 2. Load sculpted Sculta GLB modules, velvet pine micro-grain, split gifts & 77 pendulum ornaments
  const tree = new TreeAssembly();
  stage.scene.add(tree.root);
  await tree.load(paletteConfig, safeCallbacks.onLoadProgress);

  // 3. Build 264 helical HDR fairy lights, creamy DOF bokeh snowfall + cursor wake & stardust pool
  const effects = new Effects(stage.scene, tree, paletteConfig, () => {
    stage.pulseCoreLight(0.85);
  });

  let disposed = false;

  // 4. Wire horological wind-up key mainspring events to keyhole sparks, stage speed & callbacks
  tree.setWindEventListeners({
    onWindUpPulse(tension, delta, keyholePos) {
      if (disposed) return;
      effects.spawnBurst(keyholePos, 0xffd870, 9, 0.85);
      safeCallbacks.onWindUpPulse?.(tension, delta);
    },
    onWindTensionChange(tension) {
      if (disposed) return;
      stage.setWindTensionBoost(tension);
      safeCallbacks.onWindTensionChange?.(tension);
    },
  });

  const setBloom = (open: boolean): void => {
    if (disposed) return;
    if (tree.getBloomOpen() === open) return;
    tree.setBloom(open);
    stage.setBloomVisuals(open, 1.75);
    if (open) {
      effects.triggerSparkleWave();
    }
    safeCallbacks.onBloomChange?.(open);
  };

  const toggleBloom = (): boolean => {
    const next = !tree.getBloomOpen();
    setBloom(next);
    return next;
  };

  const setPalette = (id: PaletteId): void => {
    if (disposed) return;
    const nextPalette = PALETTES[id];
    if (!nextPalette) return;
    stage.applyPalette(nextPalette, true);
    tree.applyPalette(nextPalette, true);
    effects.applyPalette(nextPalette, true);
  };

  // 5. Wire interactive ornaments (pendulum physics), drag/click wind-up key, gifts & Wish Comets
  const wishSystem = new WishSystem(stage, tree, effects, safeCallbacks);

  if (initialWishes && initialWishes.length > 0) {
    wishSystem.seedInitialWishes(initialWishes);
  }

  // 6. Start smooth 60fps animation loop (clamped dt <= 0.05s for clean tab-switch recovery)
  let lastTimeMs = performance.now();
  let elapsedSeconds = 0;

  stage.renderer.setAnimationLoop((nowMs: number) => {
    if (disposed) return;
    const rawDt = (nowMs - lastTimeMs) * 0.001;
    lastTimeMs = nowMs;
    const dt = rawDt > 0 ? Math.min(rawDt, 0.05) : 0.016;
    elapsedSeconds += dt;

    tree.update(dt, elapsedSeconds);
    effects.update(dt, elapsedSeconds);
    wishSystem.update(dt, elapsedSeconds);
    stage.update(dt, elapsedSeconds);
  });

  safeCallbacks.onLoadProgress?.(1, 'Salon ready');
  safeCallbacks.onReady?.();

  return {
    setBloom,
    toggleBloom,
    setPalette,
    setCameraPreset(id: CameraPresetId): void {
      if (disposed) return;
      stage.setCameraPreset(id, tree.getBloomOpen());
    },
    setSnowLevel(level: SnowLevel): void {
      if (disposed) return;
      effects.setSnowLevel(level);
    },
    setAutoRotate(enabled: boolean): void {
      if (disposed) return;
      stage.setAutoRotate(enabled);
    },
    launchWish(text: string, from?: string): WishItem {
      return wishSystem.launchWish(text, from);
    },
    triggerSparkleWave(): void {
      if (disposed) return;
      effects.triggerSparkleWave();
    },
    windKey(impulse = 0.28): void {
      if (disposed) return;
      tree.windKey(impulse);
    },
    setCrystalFinish(enabled: boolean): void {
      if (disposed) return;
      tree.setCrystalFinish(enabled);
    },
    playSharedWishArrival(payload: SharedCardPayload): void {
      if (disposed) return;
      if (payload.palette && PALETTES[payload.palette]) {
        setPalette(payload.palette);
      }
      if (payload.bloom === true && !tree.getBloomOpen()) {
        setBloom(true);
      }
      wishSystem.playSharedWishArrival(payload);
    },
    captureSnapshot(): string {
      if (disposed) return '';
      // Synchronously render via composer immediately before reading canvas pixels
      stage.renderNow();
      return stage.renderer.domElement.toDataURL('image/png');
    },
    getBloomOpen(): boolean {
      return tree.getBloomOpen();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      stage.renderer.setAnimationLoop(null);
      wishSystem.dispose();
      effects.dispose();
      tree.dispose();
      stage.dispose();
    },
  };
}

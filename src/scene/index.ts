import { DEFAULT_PALETTE_ID, PALETTES } from '../palettes';
import type {
  CameraPresetId,
  PaletteId,
  SceneCallbacks,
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

  // 1. Initialize WebGL stage, studio reflections, post-processing, sky dome & lighting
  const stage = new Stage({
    container,
    initialPalette: paletteConfig,
  });

  // 2. Load sculpted Sculta GLB modules, upgrade cinema PBR materials & dress 77 ornaments
  const tree = new TreeAssembly();
  stage.scene.add(tree.root);
  await tree.load(paletteConfig, safeCallbacks.onLoadProgress);

  // 3. Build 264 helical HDR fairy lights, DOF bokeh snowfall, motes & stardust burst pool
  const effects = new Effects(stage.scene, tree, paletteConfig, () => {
    stage.pulseCoreLight(1.7);
  });

  // 4. Unified bloom setter so UI clicks & direct 3D wind-up key clicks stay 100% synced
  let disposed = false;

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

  // 5. Wire interactive ornament/windup-key raycasting & Wish Comet ascent system
  const wishSystem = new WishSystem(stage, tree, effects, safeCallbacks, () => {
    toggleBloom();
  });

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

  // Perform an immediate initial frame & report ready
  safeCallbacks.onLoadProgress?.(1, 'Salon ready');
  safeCallbacks.onReady?.();

  return {
    setBloom,
    toggleBloom,
    setPalette(id: PaletteId): void {
      if (disposed) return;
      const nextPalette = PALETTES[id];
      if (!nextPalette) return;
      stage.applyPalette(nextPalette, true);
      tree.applyPalette(nextPalette, true);
      effects.applyPalette(nextPalette, true);
    },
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
    launchWish(text: string): WishItem {
      return wishSystem.launchWish(text);
    },
    triggerSparkleWave(): void {
      if (disposed) return;
      effects.triggerSparkleWave();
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

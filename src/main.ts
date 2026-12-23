import { createAudioController } from './audio/celesta';
import { DEFAULT_PALETTE_ID, PALETTES } from './palettes';
import { createTreeScene } from './scene';
import type {
  AppState,
  AudioController,
  CameraPresetId,
  PaletteId,
  SnowLevel,
  TreeSceneController,
  WishItem,
} from './types';
import { createLuxuryHUD, type LuxuryHUDController } from './ui/hud';

const WISHES_STORAGE_KEY = 'arbre_astral_wishes_v1';
const MAX_SAVED_WISHES = 40;
const WISH_MAX_LENGTH = 60;

const SNOW_CYCLE: Record<SnowLevel, SnowLevel> = {
  gentle: 'blizzard',
  blizzard: 'off',
  off: 'gentle',
};

const SNOW_TOAST_LABELS: Record<SnowLevel, string> = {
  gentle: 'Snowfall · Gentle flurries',
  blizzard: 'Snowfall · Winter blizzard',
  off: 'Snowfall · Clear midnight sky',
};

/**
 * Safely restores persisted holiday wishes from localStorage.
 * Handles disabled storage, malformed JSON, and schema mismatches without throwing.
 */
function loadSavedWishes(): WishItem[] {
  try {
    const raw = window.localStorage.getItem(WISHES_STORAGE_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const seen = new Set<string>();
    const valid: WishItem[] = [];

    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const candidate = entry as Partial<WishItem>;

      const id = typeof candidate.id === 'string' ? candidate.id.trim() : '';
      const text =
        typeof candidate.text === 'string'
          ? candidate.text.trim().slice(0, WISH_MAX_LENGTH)
          : '';
      const createdAt =
        typeof candidate.createdAt === 'number' && Number.isFinite(candidate.createdAt)
          ? candidate.createdAt
          : Date.now();

      if (!id || !text || seen.has(id)) continue;
      seen.add(id);
      valid.push({ id, text, createdAt });
    }

    valid.sort((a, b) => b.createdAt - a.createdAt);
    return valid.slice(0, MAX_SAVED_WISHES);
  } catch {
    return [];
  }
}

/**
 * Safely persists visitor wishes to localStorage.
 */
function saveWishes(wishes: readonly WishItem[]): void {
  try {
    const trimmed = wishes.slice(0, MAX_SAVED_WISHES);
    window.localStorage.setItem(WISHES_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota or private-mode access errors.
  }
}

/**
 * Renders a refined obsidian/gold fallback card if WebGL or 3D assets fail to load,
 * ensuring the loading curtain never hangs silently.
 */
function renderLoadErrorFallback(container: HTMLElement, detail: string): void {
  container.replaceChildren();

  const card = document.createElement('div');
  card.setAttribute('role', 'alert');
  Object.assign(card.style, {
    position: 'fixed',
    inset: '0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px',
    textAlign: 'center',
    background:
      'radial-gradient(circle at 50% 35%, rgba(22, 31, 61, 0.92), #05070e 72%)',
    color: '#f4efe6',
    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
  });

  const title = document.createElement('h2');
  title.textContent = "L'Arbre Astral";
  Object.assign(title.style, {
    margin: '0 0 10px',
    fontFamily: "'Cormorant Garamond', Georgia, serif",
    fontSize: 'clamp(28px, 4vw, 40px)',
    fontWeight: '500',
    fontStyle: 'italic',
    color: '#e5c158',
    letterSpacing: '0.02em',
  });

  const msg = document.createElement('p');
  msg.textContent = detail;
  Object.assign(msg.style, {
    margin: '0 0 22px',
    maxWidth: '440px',
    fontSize: '14px',
    lineHeight: '1.6',
    color: 'rgba(244, 239, 230, 0.8)',
  });

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.textContent = 'Reload Salon';
  Object.assign(retryBtn.style, {
    padding: '10px 22px',
    borderRadius: '999px',
    border: '1px solid rgba(229, 193, 88, 0.55)',
    background: 'rgba(229, 193, 88, 0.14)',
    color: '#f6e7bd',
    fontSize: '13px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    cursor: 'pointer',
  });
  retryBtn.addEventListener('click', () => window.location.reload());

  card.append(title, msg, retryBtn);
  container.append(card);
}

/**
 * Bootstraps "L'Arbre Astral" (Holiday 2026): wires WebGL scene, luxury HUD,
 * celesta Web Audio synthesizer, and localStorage wish persistence.
 */
async function bootstrap(): Promise<void> {
  const canvasContainer = document.getElementById('canvas-container');
  const hudRoot = document.getElementById('hud-root');

  if (!canvasContainer || !hudRoot) {
    console.error("[L'Arbre Astral] Missing #canvas-container or #hud-root mount points.");
    return;
  }

  const savedWishes = loadSavedWishes();

  const state: AppState = {
    bloomOpen: false,
    palette: DEFAULT_PALETTE_ID,
    cameraPreset: 'hero',
    snowLevel: 'gentle',
    autoRotate: true,
    musicPlaying: false,
    muted: false,
    wishes: [...savedWishes],
  };

  const audio: AudioController = createAudioController();
  let scene: TreeSceneController | null = null;
  let loaderHideTimer: number | null = null;
  let disposed = false;

  // Lazily unlock Web Audio on the first user gesture anywhere in the window
  const unlockOnFirstGesture = (): void => {
    audio.unlock();
    window.removeEventListener('pointerdown', unlockOnFirstGesture);
    window.removeEventListener('keydown', unlockOnFirstGesture);
    window.removeEventListener('touchstart', unlockOnFirstGesture);
  };
  window.addEventListener('pointerdown', unlockOnFirstGesture, { passive: true });
  window.addEventListener('keydown', unlockOnFirstGesture, { passive: true });
  window.addEventListener('touchstart', unlockOnFirstGesture, { passive: true });

  // Mount the Luxury HUD immediately so the Astrolabe loader displays live progress
  const hud: LuxuryHUDController = createLuxuryHUD(hudRoot, {
    initialState: {
      ...state,
      wishes: [...state.wishes],
    },

    onToggleBloom(): void {
      audio.unlock();
      // Audio, HUD sync, and toast run inside SceneCallbacks.onBloomChange so direct
      // 3D clicks on the brass windup_key stay 100% synchronized with zero double-firing.
      scene?.toggleBloom();
    },

    onSelectPalette(id: PaletteId): void {
      audio.unlock();
      const paletteConfig = PALETTES[id];
      if (!paletteConfig || state.palette === id) return;

      state.palette = id;
      scene?.setPalette(id);
      audio.playPaletteShift();
      hud.syncState({ palette: id });
      hud.showToast(`Palette · ${paletteConfig.name}`);
    },

    onSelectCamera(id: CameraPresetId): void {
      audio.unlock();
      state.cameraPreset = id;
      hud.syncState({ cameraPreset: id });

      if (!scene) return;

      // Delight touch: selecting 02 Clockwork automatically unfolds the canopy first
      // so the framing always showcases the spinning gears & glowing crystal heart.
      if (id === 'clockwork' && !scene.getBloomOpen()) {
        scene.setBloom(true);
      }
      scene.setCameraPreset(id);
    },

    onCycleSnow(): void {
      audio.unlock();
      const nextSnow = SNOW_CYCLE[state.snowLevel];
      state.snowLevel = nextSnow;
      scene?.setSnowLevel(nextSnow);
      hud.syncState({ snowLevel: nextSnow });
      hud.showToast(SNOW_TOAST_LABELS[nextSnow]);
    },

    onToggleAutoRotate(): void {
      state.autoRotate = !state.autoRotate;
      scene?.setAutoRotate(state.autoRotate);
      hud.syncState({ autoRotate: state.autoRotate });
    },

    onToggleMusic(): void {
      audio.unlock();
      const nextPlaying = !state.musicPlaying;
      state.musicPlaying = nextPlaying;

      // If the user explicitly starts the music box while muted, gently unmute so they hear it
      if (nextPlaying && state.muted) {
        state.muted = false;
        audio.setMuted(false);
      }

      audio.setMusicBoxPlaying(nextPlaying);
      hud.syncState({
        musicPlaying: state.musicPlaying,
        muted: state.muted,
      });
      hud.showToast(nextPlaying ? 'Celesta waltz playing' : 'Celesta waltz paused');
    },

    onToggleMute(): void {
      audio.unlock();
      const nextMuted = !state.muted;
      state.muted = nextMuted;
      audio.setMuted(nextMuted);
      hud.syncState({ muted: nextMuted });
      hud.showToast(nextMuted ? 'Audio muted' : 'Audio restored');
    },

    onLaunchWish(text: string): void {
      audio.unlock();
      const cleaned = text.trim().slice(0, WISH_MAX_LENGTH);
      if (!cleaned || !scene) return;

      audio.playWishLaunch();
      scene.launchWish(cleaned);
      hud.showToast(`Releasing comet: “${cleaned}”`);
    },

    onSparkleWave(): void {
      audio.unlock();
      if (!scene) return;
      scene.triggerSparkleWave();
      audio.playOrnamentChime();
    },
  });

  const disposeAll = (): void => {
    if (disposed) return;
    disposed = true;
    if (loaderHideTimer !== null) {
      window.clearTimeout(loaderHideTimer);
      loaderHideTimer = null;
    }
    window.removeEventListener('pointerdown', unlockOnFirstGesture);
    window.removeEventListener('keydown', unlockOnFirstGesture);
    window.removeEventListener('touchstart', unlockOnFirstGesture);
    scene?.dispose();
    scene = null;
    hud.dispose();
    audio.dispose();
  };

  window.addEventListener('beforeunload', disposeAll, { once: true });

  // Initialize the 3D WebGL salon and sculpted GLB tree assembly
  try {
    hud.setLoadProgress(0.04, 'Illuminating winter salon…');

    scene = await createTreeScene(
      canvasContainer,
      state.palette,
      {
        onLoadProgress(ratio: number, label: string): void {
          hud.setLoadProgress(ratio, label);
        },

        onReady(): void {
          hud.setLoadProgress(1, 'Salon illuminated');
          loaderHideTimer = window.setTimeout(() => {
            loaderHideTimer = null;
            if (!disposed) {
              hud.hideLoader();
            }
          }, 140);
        },

        onOrnamentHover(hovering: boolean): void {
          hud.setOrnamentHover(hovering);
        },

        onOrnamentClick(ornamentIndex: number): void {
          audio.unlock();
          audio.playOrnamentChime(ornamentIndex);
        },

        onBloomChange(open: boolean): void {
          state.bloomOpen = open;
          hud.syncState({ bloomOpen: open });
          audio.playBloomTransition(open);
          hud.showToast(
            open ? 'Clockwork heart unfolded' : 'Gala canopy restored',
          );
        },

        onWishLanded(wish: WishItem): void {
          audio.playWishLand();

          if (!state.wishes.some((existing) => existing.id === wish.id)) {
            state.wishes = [wish, ...state.wishes].slice(0, MAX_SAVED_WISHES);
            saveWishes(state.wishes);
          }

          hud.addWishToFeed(wish);
          hud.showToast(`Wish star nestled: “${wish.text}”`);
        },
      },
      savedWishes,
    );

    if (disposed) {
      scene.dispose();
      scene = null;
      return;
    }

    // Apply any state toggles the user may have clicked right as assets finished loading
    scene.setSnowLevel(state.snowLevel);
    scene.setAutoRotate(state.autoRotate);
    if (state.palette !== DEFAULT_PALETTE_ID) {
      scene.setPalette(state.palette);
    }
  } catch (error) {
    console.error("[L'Arbre Astral] Failed to initialize 3D scene:", error);
    const reason =
      error instanceof Error && error.message
        ? `Could not initialize the 3D WebGL salon (${error.message}). Please ensure WebGL is enabled and try reloading.`
        : 'Could not initialize the 3D WebGL salon. Please ensure WebGL is enabled and try reloading.';

    hud.setLoadProgress(1, '3D salon unavailable');
    hud.hideLoader();
    hud.showToast('Unable to initialize 3D salon');
    renderLoadErrorFallback(canvasContainer, reason);
  }
}

void bootstrap();

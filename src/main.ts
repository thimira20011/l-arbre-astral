import { createAudioController } from './audio/celesta';
import { DEFAULT_PALETTE_ID, PALETTES } from './palettes';
import { createTreeScene } from './scene';
import type {
  AppState,
  AudioController,
  CameraPresetId,
  GiftId,
  GiftRevealData,
  PaletteId,
  SharedCardPayload,
  SnowLevel,
  TreeSceneController,
  WishItem,
} from './types';
import { createLuxuryHUD, type LuxuryHUDController } from './ui/hud';
import { composeKeepsakeCard } from './ui/keepsake';

const WISHES_STORAGE_KEY = 'arbre_astral_wishes_v1';
const SECRET_PALETTE_STORAGE_KEY = 'arbre_astral_secret_v1';
const MAX_SAVED_WISHES = 40;
const WISH_MAX_LENGTH = 64;
const FROM_MAX_LENGTH = 28;
const DEFAULT_SHARE_WISH = 'Wishing you starlight & joy!';
const KEEPSAKE_FILENAME = 'L-Arbre-Astral-Noel-2026.png';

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

interface ParsedShareUrl {
  sharedCard: SharedCardPayload | null;
  palette?: PaletteId;
  bloom?: boolean;
}

function isValidPaletteId(value: string | null): value is PaletteId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(PALETTES, value)
  );
}

/**
 * Safely parses shareable holiday card parameters from URL query string:
 * `?w=<wish>&f=<from>&p=<palette>&b=1`
 */
function parseShareUrlParams(): ParsedShareUrl {
  try {
    const params = new URLSearchParams(window.location.search);
    const rawWish = params.get('w')?.trim().slice(0, WISH_MAX_LENGTH) ?? '';
    const rawFrom = params.get('f')?.trim().slice(0, FROM_MAX_LENGTH) ?? '';
    const rawPalette = params.get('p');
    const rawBloom = params.get('b');

    const palette = isValidPaletteId(rawPalette) ? rawPalette : undefined;
    const bloom = rawBloom === '1' ? true : undefined;

    if (rawWish) {
      const sharedCard: SharedCardPayload = {
        wish: rawWish,
        ...(rawFrom ? { from: rawFrom } : {}),
        ...(palette ? { palette } : {}),
        ...(bloom ? { bloom } : {}),
      };
      return { sharedCard, palette, bloom };
    }

    return { sharedCard: null, palette, bloom };
  } catch {
    return { sharedCard: null };
  }
}

/**
 * Safely restores persisted holiday wishes from localStorage.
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
      const from =
        typeof candidate.from === 'string'
          ? candidate.from.trim().slice(0, FROM_MAX_LENGTH) || undefined
          : undefined;
      const createdAt =
        typeof candidate.createdAt === 'number' && Number.isFinite(candidate.createdAt)
          ? candidate.createdAt
          : Date.now();

      if (!id || !text || seen.has(id)) continue;
      seen.add(id);
      valid.push(from ? { id, text, from, createdAt } : { id, text, createdAt });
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
 * Restores whether the secret 5th couture palette ('noir-champagne') was unlocked.
 */
function loadSecretPaletteUnlocked(): boolean {
  try {
    return window.localStorage.getItem(SECRET_PALETTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Persists secret 5th couture palette unlock status.
 */
function saveSecretPaletteUnlocked(): void {
  try {
    window.localStorage.setItem(SECRET_PALETTE_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota or private-mode access errors.
  }
}

/**
 * Copies text to clipboard with an offscreen textarea fallback for restricted contexts.
 */
async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy fallback.
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    Object.assign(textarea.style, {
      position: 'fixed',
      top: '-9999px',
      left: '-9999px',
      opacity: '0',
    });
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

/**
 * Triggers a clean browser file download from a data URL.
 */
function triggerDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/**
 * Generates a deterministic ID for incoming shared-URL wishes so page reloads
 * never create duplicate entries in localStorage or the wish feed.
 */
function createSharedWishId(payload: SharedCardPayload): string {
  const key = `${payload.wish}|${payload.from ?? ''}`;
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `shared-${(hash >>> 0).toString(36)}`;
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
 * celesta Web Audio synthesizer, URL shareable holiday cards, gift surprises,
 * editorial keepsake snapshots, and localStorage persistence.
 */
async function bootstrap(): Promise<void> {
  const canvasContainer = document.getElementById('canvas-container');
  const hudRoot = document.getElementById('hud-root');

  if (!canvasContainer || !hudRoot) {
    console.error("[L'Arbre Astral] Missing #canvas-container or #hud-root mount points.");
    return;
  }

  const parsedUrl = parseShareUrlParams();
  const savedWishes = loadSavedWishes();

  // Shared Noir & Champagne links automatically unlock the secret 5th palette
  const initialSecretUnlocked =
    loadSecretPaletteUnlocked() || parsedUrl.palette === 'noir-champagne';
  if (parsedUrl.palette === 'noir-champagne') {
    saveSecretPaletteUnlocked();
  }

  const initialPalette: PaletteId = parsedUrl.palette ?? DEFAULT_PALETTE_ID;

  // Retained for the duration of the session so gift_2 can echo incoming shared wishes
  const sessionSharedCard: SharedCardPayload | null = parsedUrl.sharedCard;

  const state: AppState = {
    bloomOpen: false,
    palette: initialPalette,
    cameraPreset: 'hero',
    snowLevel: 'gentle',
    autoRotate: true,
    musicPlaying: false,
    muted: false,
    wishes: [...savedWishes],
    secretPaletteUnlocked: initialSecretUnlocked,
    crystalFinish: false,
    windTension: 0,
    activeGiftReveal: null,
    sharedCard: null,
  };

  const audio: AudioController = createAudioController();
  let scene: TreeSceneController | null = null;
  let loaderHideTimer: number | null = null;
  let sharedArrivalTimer: number | null = null;
  let savingCard = false;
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

  /** Constructs the editorial Atelier reveal card for one of the 5 wrapped gifts. */
  const buildGiftReveal = (giftId: GiftId): GiftRevealData => {
    switch (giftId) {
      case 'gift_1':
        return {
          id: 'gift_1',
          eyebrow: 'Atelier Horology · 28:14 & 24:16',
          title: 'The Hidden Gear Train',
          body: 'Inside the sculpted emerald tiers turns a precision Sculta brass escapement — meshing 28:14 lower and 24:16 mid spur gears orbiting a dual-axis astrolabe heart.',
          ctaLabel: 'Inspect Clockwork Core',
          kind: 'horology',
        };

      case 'gift_2':
        if (sessionSharedCard) {
          const senderTag = sessionSharedCard.from
            ? `From ${sessionSharedCard.from}`
            : 'Shared Celestial Wish';
          return {
            id: 'gift_2',
            eyebrow: `Maison Astrale · ${senderTag}`,
            title: 'A Keepsake Carried by Starlight',
            body: `“${sessionSharedCard.wish}” — Preserved among the gilded boughs of L'Arbre Astral for Holiday 2026.`,
            ctaLabel: 'Write a Wish Card',
            kind: 'note',
          };
        }
        return {
          id: 'gift_2',
          eyebrow: 'Maison Astrale · Christmas Eve 2026',
          title: 'Season of Wonder & Light',
          body: 'May your winter nights shimmer with quiet warmth, curious craft, and constellations that guide every wish home into 2027.',
          ctaLabel: 'Write a Wish Card',
          kind: 'note',
        };

      case 'gift_3':
        return {
          id: 'gift_3',
          eyebrow: 'Édition Secrète Unlocked',
          title: 'Noir & Champagne Gold',
          body: 'You discovered the secret Parisian black-tie collection: obsidian velvet pine dusted with 24k spun champagne gold, smoked topaz, and diamond starlight.',
          ctaLabel: 'Admire Noir & Gold',
          kind: 'secret-palette',
        };

      case 'gift_4':
        return {
          id: 'gift_4',
          eyebrow: 'Spun-Crystal Atelier',
          title: state.crystalFinish
            ? 'Spun-Crystal Glass Engaged'
            : 'Classic Jewel Lacquer Restored',
          body: state.crystalFinish
            ? 'All 77 hand-hung ornaments now gleam in prismatic diamond-frosted glass, refracting every helical fairy bulb like cut crystal.'
            : 'All 77 ornaments return to rich high-gloss couture jewel lacquer with luminous clearcoat reflections.',
          ctaLabel: state.crystalFinish
            ? 'Switch to Jewel Lacquer'
            : 'Enable Spun Crystal',
          kind: 'crystal-finish',
        };

      case 'gift_5':
      default:
        return {
          id: 'gift_5',
          eyebrow: 'Celesta Music-Box Encore',
          title: 'The Midnight Waltz Winds Up',
          body: 'The brass mainspring surges to life — accelerating the horological gear train and ringing our 16-bar celesta waltz beneath a golden canopy shimmer.',
          ctaLabel: 'Play Encore Again',
          kind: 'encore',
        };
    }
  };

  /** Starts the celesta music box (gently unmuting if muted), winds the key, and triggers shimmer. */
  const triggerEncorePerformance = (): void => {
    state.musicPlaying = true;
    if (state.muted) {
      state.muted = false;
      audio.setMuted(false);
    }
    audio.setMusicBoxPlaying(true);
    scene?.windKey(0.55);
    scene?.triggerSparkleWave();
  };

  /** Adds a wish to state, localStorage, and HUD feed if not already present. */
  const persistWishIfNew = (wish: WishItem): void => {
    const duplicate = state.wishes.some(
      (existing) =>
        existing.id === wish.id ||
        (wish.id.startsWith('shared-') &&
          existing.text === wish.text &&
          (existing.from ?? '') === (wish.from ?? '')),
    );
    if (!duplicate) {
      state.wishes = [wish, ...state.wishes].slice(0, MAX_SAVED_WISHES);
      saveWishes(state.wishes);
      hud.addWishToFeed(wish);
    }
  };

  // Mount the Luxury HUD immediately so the Astrolabe loader displays live progress
  const hud: LuxuryHUDController = createLuxuryHUD(hudRoot, {
    initialState: {
      ...state,
      wishes: [...state.wishes],
    },

    onToggleBloom(): void {
      audio.unlock();
      // Audio, HUD sync, and toast run inside SceneCallbacks.onBloomChange so
      // bloom transitions always stay 100% synchronized with zero double-firing.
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

      // Selecting 02 Clockwork automatically unfolds the canopy first so the
      // framing always showcases the spinning brass gears & glowing crystal heart.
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

    onLaunchWish(text: string, from?: string): void {
      audio.unlock();
      const cleanedText = text.trim().slice(0, WISH_MAX_LENGTH);
      const cleanedFrom = from?.trim().slice(0, FROM_MAX_LENGTH) || undefined;
      if (!cleanedText || !scene) return;

      audio.playWishLaunch();
      scene.launchWish(cleanedText, cleanedFrom);
      hud.showToast(`Releasing comet: “${cleanedText}”`);
    },

    onCopyShareLink(text: string, from?: string): void {
      audio.unlock();
      const latestWish = state.wishes[0];
      const cleanedWish =
        text.trim().slice(0, WISH_MAX_LENGTH) ||
        latestWish?.text ||
        DEFAULT_SHARE_WISH;
      const cleanedFrom = from?.trim().slice(0, FROM_MAX_LENGTH) || '';

      const params = new URLSearchParams();
      params.set('w', cleanedWish);
      if (cleanedFrom) {
        params.set('f', cleanedFrom);
      }
      params.set('p', state.palette);
      if (state.bloomOpen) {
        params.set('b', '1');
      }

      const shareUrl = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
      audio.playPaletteShift();

      void copyTextToClipboard(shareUrl).then((copied) => {
        if (disposed) return;
        hud.showToast(
          copied
            ? 'Shareable holiday card link copied'
            : 'Shareable link ready to copy',
        );
      });
    },

    onSaveCard(): void {
      if (!scene || savingCard || disposed) return;
      savingCard = true;

      audio.unlock();
      audio.playShutterClick();
      hud.triggerShutterFlash();

      const rawPng = scene.captureSnapshot();
      if (!rawPng) {
        savingCard = false;
        hud.showToast('Unable to capture keepsake frame');
        return;
      }

      const paletteName =
        PALETTES[state.palette]?.name ?? PALETTES[DEFAULT_PALETTE_ID].name;
      const latestWish = state.wishes[0];
      const activeWishText = state.sharedCard?.wish ?? latestWish?.text;
      const activeWishFrom = state.sharedCard?.from ?? latestWish?.from;

      void composeKeepsakeCard(rawPng, {
        paletteName,
        wish: activeWishText,
        from: activeWishFrom,
      })
        .then((cardDataUrl) => {
          if (disposed) return;
          triggerDownload(cardDataUrl, KEEPSAKE_FILENAME);
          hud.showToast('Keepsake card saved');
        })
        .catch((err) => {
          console.error("[L'Arbre Astral] Keepsake card composition failed:", err);
          if (!disposed) {
            hud.showToast('Could not save keepsake card');
          }
        })
        .finally(() => {
          savingCard = false;
        });
    },

    onDismissGiftReveal(): void {
      if (state.activeGiftReveal === null) return;
      state.activeGiftReveal = null;
      hud.syncState({ activeGiftReveal: null });
    },

    onGiftCta(reveal: GiftRevealData): void {
      audio.unlock();

      switch (reveal.kind) {
        case 'horology': {
          state.activeGiftReveal = null;
          state.cameraPreset = 'clockwork';
          hud.syncState({
            activeGiftReveal: null,
            cameraPreset: 'clockwork',
          });
          if (scene) {
            if (!scene.getBloomOpen()) {
              scene.setBloom(true);
            }
            scene.setCameraPreset('clockwork');
          }
          break;
        }

        case 'note': {
          state.activeGiftReveal = null;
          hud.syncState({ activeGiftReveal: null });
          scene?.triggerSparkleWave();
          audio.playPaletteShift();
          // Open the Wish drawer directly so the visitor can compose their own card
          const wishTrigger = hudRoot.querySelector<HTMLButtonElement>('.wish-trigger-btn');
          if (wishTrigger && wishTrigger.getAttribute('aria-expanded') !== 'true') {
            wishTrigger.click();
          }
          break;
        }

        case 'secret-palette': {
          state.activeGiftReveal = null;
          if (state.palette !== 'noir-champagne') {
            state.palette = 'noir-champagne';
            scene?.setPalette('noir-champagne');
          }
          scene?.triggerSparkleWave();
          audio.playPaletteShift();
          hud.syncState({
            activeGiftReveal: null,
            palette: state.palette,
          });
          break;
        }

        case 'crystal-finish': {
          state.crystalFinish = !state.crystalFinish;
          scene?.setCrystalFinish(state.crystalFinish);
          audio.playGiftUnwrap('crystal-finish');
          const updatedReveal = buildGiftReveal('gift_4');
          state.activeGiftReveal = updatedReveal;
          hud.syncState({
            crystalFinish: state.crystalFinish,
            activeGiftReveal: updatedReveal,
          });
          hud.showToast(
            state.crystalFinish
              ? 'Spun-Crystal Glass enabled'
              : 'Classic Jewel Lacquer restored',
          );
          break;
        }

        case 'encore': {
          audio.playGiftUnwrap('encore');
          triggerEncorePerformance();
          hud.syncState({
            musicPlaying: state.musicPlaying,
            muted: state.muted,
          });
          hud.showToast('Celesta music-box encore playing');
          break;
        }
      }
    },

    onDismissSharedCard(): void {
      if (state.sharedCard === null) return;
      state.sharedCard = null;
      hud.syncState({ sharedCard: null });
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
    if (sharedArrivalTimer !== null) {
      window.clearTimeout(sharedArrivalTimer);
      sharedArrivalTimer = null;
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

          // Stage incoming shared holiday card arrival orb ~500ms after scene is ready
          if (parsedUrl.sharedCard) {
            const payload = parsedUrl.sharedCard;
            sharedArrivalTimer = window.setTimeout(() => {
              sharedArrivalTimer = null;
              if (disposed || !scene) return;
              audio.playWishLaunch();
              scene.playSharedWishArrival(payload);
            }, 520);
          } else if (parsedUrl.bloom === true) {
            // Standalone `?b=1` bookmark unfolds Clockwork Bloom smoothly after curtain lifts
            sharedArrivalTimer = window.setTimeout(() => {
              sharedArrivalTimer = null;
              if (disposed || !scene) return;
              scene.setBloom(true);
            }, 460);
          }
        },

        onInteractiveHover(kind, label): void {
          hud.setInteractiveHover(kind, label);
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

        onWindUpPulse(tension: number): void {
          audio.unlock();
          audio.playWindUpClick(tension);
        },

        onWindTensionChange(tension: number): void {
          state.windTension = tension;
          audio.setTempoMultiplier(1 + tension * 0.72);
          hud.syncState({ windTension: tension });
        },

        onGiftClick(giftId: GiftId): void {
          audio.unlock();

          const wasSecretUnlocked = state.secretPaletteUnlocked;

          if (giftId === 'gift_3') {
            state.secretPaletteUnlocked = true;
            saveSecretPaletteUnlocked();
            if (state.palette !== 'noir-champagne') {
              state.palette = 'noir-champagne';
              scene?.setPalette('noir-champagne');
            }
          } else if (giftId === 'gift_4') {
            state.crystalFinish = !state.crystalFinish;
            scene?.setCrystalFinish(state.crystalFinish);
          } else if (giftId === 'gift_5') {
            triggerEncorePerformance();
          }

          const reveal = buildGiftReveal(giftId);
          state.activeGiftReveal = reveal;
          audio.playGiftUnwrap(reveal.kind);

          hud.syncState({
            activeGiftReveal: reveal,
            secretPaletteUnlocked: state.secretPaletteUnlocked,
            palette: state.palette,
            crystalFinish: state.crystalFinish,
            musicPlaying: state.musicPlaying,
            muted: state.muted,
          });

          if (giftId === 'gift_3') {
            hud.showToast(
              wasSecretUnlocked
                ? 'Palette · Noir & Champagne Gold'
                : 'Édition Secrète unlocked · Noir & Champagne Gold',
            );
          } else if (giftId === 'gift_4') {
            hud.showToast(
              state.crystalFinish
                ? 'Spun-Crystal Glass enabled'
                : 'Classic Jewel Lacquer restored',
            );
          } else if (giftId === 'gift_5') {
            hud.showToast('Celesta music-box encore playing');
          }
        },

        onWishLanded(wish: WishItem): void {
          audio.playWishLand();
          persistWishIfNew(wish);
          hud.showToast(`Wish star nestled: “${wish.text}”`);
        },

        onSharedWishArrived(payload: SharedCardPayload): void {
          audio.playWishLand();

          if (payload.palette && PALETTES[payload.palette]) {
            state.palette = payload.palette;
          }
          if (payload.bloom === true) {
            state.bloomOpen = true;
          }
          state.sharedCard = payload;

          const sharedWishItem: WishItem = {
            id: createSharedWishId(payload),
            text: payload.wish,
            ...(payload.from ? { from: payload.from } : {}),
            createdAt: Date.now(),
          };
          persistWishIfNew(sharedWishItem);

          hud.syncState({
            sharedCard: payload,
            palette: state.palette,
            bloomOpen: state.bloomOpen,
          });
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
    if (state.palette !== initialPalette) {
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

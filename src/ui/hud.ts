import '../styles/hud.css';
import { PALETTES, PALETTE_LIST } from '../palettes';
import type {
  AppState,
  CameraPresetId,
  GiftRevealData,
  PaletteId,
  SnowLevel,
  WishItem,
} from '../types';
import {
  ASTROLABE_LOADER_SVG,
  CAMERA_CARD_SVG,
  CHECK_STAR_SVG,
  CLOSE_SVG,
  CRYSTAL_BADGE_SVG,
  GIFT_EMBLEM_SVG,
  MUSIC_BOX_SVG,
  ORBIT_SVG,
  SEND_COMET_SVG,
  SHARE_LINK_SVG,
  SNOW_BLIZZARD_SVG,
  SNOW_GENTLE_SVG,
  SNOW_OFF_SVG,
  SPARKLE_WAVE_SVG,
  SWATCH_BEZEL_SVG,
  TOAST_STAR_SVG,
  VOLUME_MUTED_SVG,
  VOLUME_ON_SVG,
  WINDUP_KEY_SVG,
  WISH_PILL_STAR_SVG,
  WISH_STAR_SVG,
  ZEN_HIDE_SVG,
  ZEN_SHOW_SVG,
} from './icons';

export type InteractiveHoverKind = 'ornament' | 'windup' | 'gift' | null;

export interface HUDOptions {
  initialState: AppState;
  onToggleBloom: () => void;
  onSelectPalette: (id: PaletteId) => void;
  onSelectCamera: (id: CameraPresetId) => void;
  onCycleSnow: () => void;
  onToggleAutoRotate: () => void;
  onToggleMusic: () => void;
  onToggleMute: () => void;
  onLaunchWish: (text: string, from?: string) => void;
  onCopyShareLink: (text: string, from?: string) => void;
  onSaveCard: () => void;
  onDismissGiftReveal: () => void;
  onGiftCta: (reveal: GiftRevealData) => void;
  onDismissSharedCard: () => void;
  onSparkleWave: () => void;
}

export interface LuxuryHUDController {
  setLoadProgress(ratio: number, label: string): void;
  hideLoader(): void;
  syncState(partial: Partial<AppState>): void;
  showToast(message: string): void;
  addWishToFeed(wish: WishItem): void;
  setOrnamentHover(hovering: boolean): void;
  setInteractiveHover(kind: InteractiveHoverKind, label?: string): void;
  triggerShutterFlash(): void;
  dispose(): void;
}

interface CameraPresetMeta {
  id: CameraPresetId;
  num: string;
  label: string;
  shortcut: string;
}

const CAMERA_PRESETS: readonly CameraPresetMeta[] = [
  { id: 'hero', num: '01', label: 'Salon', shortcut: '1' },
  { id: 'clockwork', num: '02', label: 'Clockwork', shortcut: '2' },
  { id: 'crown', num: '03', label: 'Crown', shortcut: '3' },
  { id: 'gifts', num: '04', label: 'Gifts', shortcut: '4' },
];

const WISH_PRESETS: readonly string[] = [
  'Starlight & Joy',
  'Golden 2027',
  'Peace on Earth',
];

const SNOW_META: Record<
  SnowLevel,
  { label: string; tooltip: string; icon: string; active: boolean }
> = {
  gentle: {
    label: 'Gentle',
    tooltip: 'Snowfall: Gentle (S)',
    icon: SNOW_GENTLE_SVG,
    active: true,
  },
  blizzard: {
    label: 'Blizzard',
    tooltip: 'Snowfall: Blizzard (S)',
    icon: SNOW_BLIZZARD_SVG,
    active: true,
  },
  off: {
    label: 'Clear',
    tooltip: 'Snowfall: Clear (S)',
    icon: SNOW_OFF_SVG,
    active: false,
  },
};

const DEFAULT_HOVER_CUES: Record<'windup' | 'gift', string> = {
  windup: 'Drag or click key to wind clockwork',
  gift: 'Click gift to unwrap atelier surprise',
};

const WISH_MAX_LENGTH = 64;
const FROM_MAX_LENGTH = 28;
const TOAST_DURATION_MS = 3400;
const WHISPER_DURATION_MS = 10000;
const SHARE_COPIED_DURATION_MS = 2400;
const WIND_TENSION_THRESHOLD = 0.08;

function hexToRgbTriplet(hex: string): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `${r}, ${g}, ${b}`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `${r}, ${g}, ${b}`;
    }
  }
  return '229, 193, 88';
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return target.isContentEditable;
}

function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  return el;
}

function blurIfInside(container: HTMLElement): void {
  const active = document.activeElement;
  if (active instanceof HTMLElement && container.contains(active)) {
    active.blur();
  }
}

function dedupeWishes(wishes: readonly WishItem[]): WishItem[] {
  const seen = new Set<string>();
  const ordered: WishItem[] = [];
  for (const wish of wishes) {
    if (!wish || !wish.id || seen.has(wish.id)) {
      continue;
    }
    seen.add(wish.id);
    ordered.push(wish);
  }
  ordered.sort((a, b) => b.createdAt - a.createdAt);
  return ordered;
}

export function createLuxuryHUD(
  root: HTMLElement,
  options: HUDOptions,
): LuxuryHUDController {
  let disposed = false;
  let state: AppState = {
    ...options.initialState,
    wishes: dedupeWishes(options.initialState.wishes),
  };

  let zenMode = false;
  let wishDrawerOpen = false;
  let loaderHidden = false;
  let whisperDismissed = false;

  const cleanups: Array<() => void> = [];
  let toastTimer: number | null = null;
  let whisperTimer: number | null = null;
  let bloomPulseTimer: number | null = null;
  let shimmerTimer: number | null = null;
  let badgePopTimer: number | null = null;
  let shakeTimer: number | null = null;
  let focusTimer: number | null = null;
  let shareCopiedTimer: number | null = null;
  let shutterTimer: number | null = null;
  let secretUnlockTimer: number | null = null;

  const listen = <T extends EventTarget>(
    target: T,
    type: string,
    handler: EventListenerOrEventListenerObject,
    opts?: AddEventListenerOptions | boolean,
  ): void => {
    target.addEventListener(type, handler, opts);
    cleanups.push(() => target.removeEventListener(type, handler, opts));
  };

  root.replaceChildren();
  root.classList.add('hud-root');
  root.classList.remove(
    'is-zen',
    'is-wish-open',
    'is-reveal-open',
    'is-hover-cue',
  );

  // ---------------------------------------------------------------------------
  // 0. Seamless Edge Vignette & Keepsake Shutter Flash Layer
  // ---------------------------------------------------------------------------
  const atmosphereEl = createEl('div', 'hud-atmosphere');
  atmosphereEl.setAttribute('aria-hidden', 'true');

  const shutterFlashEl = createEl('div', 'hud-shutter-flash');
  shutterFlashEl.setAttribute('aria-hidden', 'true');

  // ---------------------------------------------------------------------------
  // 1. Luxury Astrolabe Loading Curtain
  // ---------------------------------------------------------------------------
  const loaderEl = createEl('div', 'hud-loader');
  loaderEl.setAttribute('role', 'status');
  loaderEl.setAttribute('aria-live', 'polite');

  const loaderInner = createEl('div', 'hud-loader-inner');

  const loaderEmblem = createEl('div', 'hud-loader-emblem');
  loaderEmblem.innerHTML = ASTROLABE_LOADER_SVG;

  const loaderEyebrow = createEl('p', 'hud-loader-eyebrow');
  loaderEyebrow.textContent = 'MAISON ASTRALE · NOËL 2026';

  const loaderTitle = createEl('h1', 'hud-loader-title');
  loaderTitle.textContent = "L'Arbre Astral";

  const loaderTrack = createEl('div', 'hud-loader-track');
  loaderTrack.setAttribute('role', 'progressbar');
  loaderTrack.setAttribute('aria-valuemin', '0');
  loaderTrack.setAttribute('aria-valuemax', '100');
  loaderTrack.setAttribute('aria-valuenow', '0');

  const loaderFill = createEl('div', 'hud-loader-fill');
  loaderTrack.append(loaderFill);

  const loaderMeta = createEl('div', 'hud-loader-meta');
  const loaderLabel = createEl('span', 'hud-loader-label');
  loaderLabel.textContent = 'Calibrating celestial clockwork…';
  const loaderPct = createEl('span', 'hud-loader-pct');
  loaderPct.textContent = '0%';
  loaderMeta.append(loaderLabel, loaderPct);

  loaderInner.append(
    loaderEmblem,
    loaderEyebrow,
    loaderTitle,
    loaderTrack,
    loaderMeta,
  );
  loaderEl.append(loaderInner);

  // ---------------------------------------------------------------------------
  // 2. Main HUD Shell
  // ---------------------------------------------------------------------------
  const shellEl = createEl('div', 'hud-shell');

  // --- Top-Left Editorial Masthead ---
  const mastheadEl = createEl('header', 'hud-masthead');

  const eyebrowEl = createEl('span', 'hud-eyebrow');
  eyebrowEl.textContent = 'MAISON ASTRALE · NOËL 2026';

  const titleEl = createEl('h1', 'hud-title');
  titleEl.textContent = "L'Arbre Astral";

  const mastheadPillsEl = createEl('div', 'hud-masthead-pills');

  const modePillEl = createEl('div', 'hud-mode-pill');
  modePillEl.setAttribute('role', 'status');
  modePillEl.setAttribute('aria-live', 'polite');
  const modeDotEl = createEl('span', 'hud-mode-dot');
  const modeTextEl = createEl('span', 'hud-mode-text');
  modePillEl.append(modeDotEl, modeTextEl);

  const crystalPillEl = createEl('div', 'hud-crystal-pill');
  crystalPillEl.setAttribute('aria-hidden', 'true');
  const crystalIconSlot = createEl('span', 'icon-slot');
  crystalIconSlot.innerHTML = CRYSTAL_BADGE_SVG;
  const crystalTextEl = createEl('span');
  crystalTextEl.textContent = 'Spun Crystal';
  crystalPillEl.append(crystalIconSlot, crystalTextEl);

  mastheadPillsEl.append(modePillEl, crystalPillEl);
  mastheadEl.append(eyebrowEl, titleEl, mastheadPillsEl);

  // --- Top-Right Discreet Salon Controls ---
  const salonEl = createEl('nav', 'hud-salon-controls hud-glass');
  salonEl.setAttribute('aria-label', 'Salon ambiance controls');

  const musicBtn = createEl('button', 'salon-btn salon-btn-music');
  musicBtn.type = 'button';
  musicBtn.innerHTML = MUSIC_BOX_SVG;
  musicBtn.setAttribute('aria-label', 'Toggle celesta music box');

  const muteBtn = createEl('button', 'salon-btn salon-btn-mute');
  muteBtn.type = 'button';
  muteBtn.setAttribute('aria-label', 'Toggle sound mute');

  const salonDivider1 = createEl('span', 'hud-salon-divider');
  salonDivider1.setAttribute('aria-hidden', 'true');

  const snowBtn = createEl('button', 'salon-btn salon-btn-snow');
  snowBtn.type = 'button';
  const snowIconSlot = createEl('span', 'icon-slot');
  const snowLabelEl = createEl('span', 'salon-snow-label');
  snowBtn.append(snowIconSlot, snowLabelEl);
  snowBtn.setAttribute('aria-label', 'Cycle snowfall intensity');

  const orbitBtn = createEl('button', 'salon-btn salon-btn-orbit');
  orbitBtn.type = 'button';
  orbitBtn.innerHTML = ORBIT_SVG;
  orbitBtn.setAttribute('aria-label', 'Toggle orbital auto-rotation');

  const salonDivider2 = createEl('span', 'hud-salon-divider');
  salonDivider2.setAttribute('aria-hidden', 'true');

  const saveCardBtn = createEl('button', 'salon-btn salon-btn-save');
  saveCardBtn.type = 'button';
  saveCardBtn.innerHTML = CAMERA_CARD_SVG;
  saveCardBtn.dataset.tooltip = 'Save Card';
  saveCardBtn.setAttribute('aria-label', 'Save editorial keepsake card');

  const zenBtn = createEl('button', 'salon-btn salon-btn-zen');
  zenBtn.type = 'button';
  zenBtn.innerHTML = ZEN_HIDE_SVG;
  zenBtn.dataset.tooltip = 'Zen View (H)';
  zenBtn.setAttribute('aria-label', 'Hide interface for unobstructed viewing');

  salonEl.append(
    musicBtn,
    muteBtn,
    salonDivider1,
    snowBtn,
    orbitBtn,
    salonDivider2,
    saveCardBtn,
    zenBtn,
  );

  // --- Minimal Zen Mode Floating Bar (Save Card + Restore Salon) ---
  const zenBarEl = createEl('div', 'hud-zen-bar');

  const zenSaveBtn = createEl('button', 'hud-zen-pill');
  zenSaveBtn.type = 'button';
  zenSaveBtn.setAttribute('aria-label', 'Save editorial keepsake card');
  const zenSaveIcon = createEl('span', 'icon-slot');
  zenSaveIcon.innerHTML = CAMERA_CARD_SVG;
  const zenSaveText = createEl('span');
  zenSaveText.textContent = 'Save Card';
  zenSaveBtn.append(zenSaveIcon, zenSaveText);

  const zenRestoreBtn = createEl('button', 'hud-zen-pill');
  zenRestoreBtn.type = 'button';
  zenRestoreBtn.setAttribute('aria-label', 'Restore salon controls');
  const zenRestoreIcon = createEl('span', 'icon-slot');
  zenRestoreIcon.innerHTML = ZEN_SHOW_SVG;
  const zenRestoreText = createEl('span');
  zenRestoreText.textContent = 'Salon';
  const zenRestoreKbd = createEl('kbd', 'hud-kbd');
  zenRestoreKbd.textContent = 'H';
  zenRestoreBtn.append(zenRestoreIcon, zenRestoreText, zenRestoreKbd);

  zenBarEl.append(zenSaveBtn, zenRestoreBtn);

  // --- Top-Center Floating Editorial Toast ---
  const toastEl = createEl('div', 'hud-toast');
  toastEl.setAttribute('role', 'status');
  toastEl.setAttribute('aria-live', 'polite');
  const toastStarWrap = createEl('span', 'icon-slot');
  toastStarWrap.innerHTML = TOAST_STAR_SVG;
  const toastMsgEl = createEl('span', 'hud-toast-message');
  toastEl.append(toastStarWrap, toastMsgEl);

  // --- Whisper Hint & Delicate Interactive Hover Cue ---
  const whisperEl = createEl('div', 'hud-whisper');
  whisperEl.textContent =
    'Click ornaments to chime · Drag to orbit · Space to unfold';

  const hoverCueEl = createEl('div', 'hud-hover-cue');
  hoverCueEl.setAttribute('aria-hidden', 'true');

  // --- Friend Greeting Reveal Card (state.sharedCard) ---
  const sharedCardEl = createEl('aside', 'hud-reveal-card hud-shared-card hud-glass');
  sharedCardEl.setAttribute('role', 'dialog');
  sharedCardEl.setAttribute('aria-label', 'Shared holiday wish card');
  sharedCardEl.setAttribute('aria-hidden', 'true');

  const sharedCloseBtn = createEl('button', 'reveal-card-close');
  sharedCloseBtn.type = 'button';
  sharedCloseBtn.innerHTML = CLOSE_SVG;
  sharedCloseBtn.setAttribute('aria-label', 'Dismiss holiday wish card');

  const sharedEyebrowEl = createEl('p', 'reveal-eyebrow');
  const sharedQuoteEl = createEl('blockquote', 'reveal-quote');
  const sharedRuleEl = createEl('div', 'reveal-hairline');
  sharedRuleEl.setAttribute('aria-hidden', 'true');

  const sharedActionsEl = createEl('div', 'reveal-actions');
  const sharedUnfoldBtn = createEl('button', 'reveal-btn-primary');
  sharedUnfoldBtn.type = 'button';
  sharedUnfoldBtn.textContent = 'Unfold the Clockwork';

  const sharedSendBtn = createEl('button', 'reveal-btn-secondary');
  sharedSendBtn.type = 'button';
  sharedSendBtn.textContent = 'Send Your Own Wish';

  sharedActionsEl.append(sharedUnfoldBtn, sharedSendBtn);
  sharedCardEl.append(
    sharedCloseBtn,
    sharedEyebrowEl,
    sharedQuoteEl,
    sharedRuleEl,
    sharedActionsEl,
  );

  // --- Atelier Gift Unwrapping Surprise Modal (state.activeGiftReveal) ---
  const giftCardEl = createEl('aside', 'hud-reveal-card hud-gift-card hud-glass');
  giftCardEl.setAttribute('role', 'dialog');
  giftCardEl.setAttribute('aria-label', 'Atelier gift surprise');
  giftCardEl.setAttribute('aria-hidden', 'true');

  const giftCloseBtn = createEl('button', 'reveal-card-close');
  giftCloseBtn.type = 'button';
  giftCloseBtn.innerHTML = CLOSE_SVG;
  giftCloseBtn.setAttribute('aria-label', 'Close gift reveal');

  const giftEmblemEl = createEl('div', 'reveal-emblem');
  giftEmblemEl.innerHTML = GIFT_EMBLEM_SVG;

  const giftEyebrowEl = createEl('p', 'reveal-eyebrow');
  const giftTitleEl = createEl('h2', 'reveal-title');
  const giftBodyEl = createEl('p', 'reveal-body');

  const giftActionsEl = createEl('div', 'reveal-actions');
  const giftCtaBtn = createEl('button', 'reveal-btn-primary');
  giftCtaBtn.type = 'button';
  giftActionsEl.append(giftCtaBtn);

  giftCardEl.append(
    giftCloseBtn,
    giftEmblemEl,
    giftEyebrowEl,
    giftTitleEl,
    giftBodyEl,
    giftActionsEl,
  );

  // --- Bottom-Center Floating Horology Dock + Wish Drawer ---
  const dockWrapEl = createEl('div', 'hud-dock-wrap');

  // Floating Wish Comet Drawer
  const wishDrawerEl = createEl('section', 'wish-drawer hud-glass');
  wishDrawerEl.setAttribute('aria-label', 'Celestial Wish Comet');
  wishDrawerEl.setAttribute('aria-hidden', 'true');

  const wishHeadEl = createEl('div', 'wish-drawer-head');
  const wishTitleWrap = createEl('div');
  const wishTitleEl = createEl('h2', 'wish-drawer-title');
  wishTitleEl.textContent = 'Cast a Celestial Wish';
  const wishSubEl = createEl('p', 'wish-drawer-sub');
  wishSubEl.textContent = 'Release a comet into the canopy or send a holiday card link';
  wishTitleWrap.append(wishTitleEl, wishSubEl);

  const wishCloseBtn = createEl('button', 'wish-close-btn');
  wishCloseBtn.type = 'button';
  wishCloseBtn.innerHTML = CLOSE_SVG;
  wishCloseBtn.setAttribute('aria-label', 'Close wish drawer');

  wishHeadEl.append(wishTitleWrap, wishCloseBtn);

  const wishFormEl = createEl('form', 'wish-form');

  const wishInputWrap = createEl('div', 'wish-input-wrap');
  const wishInputEl = createEl('input', 'wish-input');
  wishInputEl.type = 'text';
  wishInputEl.maxLength = WISH_MAX_LENGTH;
  wishInputEl.autocomplete = 'off';
  wishInputEl.spellcheck = false;
  wishInputEl.placeholder = 'Whisper a wish for 2027…';
  wishInputEl.setAttribute('aria-label', 'Your holiday wish');

  const wishCharCountEl = createEl('span', 'wish-char-count');
  wishCharCountEl.textContent = `0/${WISH_MAX_LENGTH}`;
  wishInputWrap.append(wishInputEl, wishCharCountEl);

  const fromInputEl = createEl('input', 'wish-input wish-input-from');
  fromInputEl.type = 'text';
  fromInputEl.maxLength = FROM_MAX_LENGTH;
  fromInputEl.autocomplete = 'off';
  fromInputEl.spellcheck = false;
  fromInputEl.placeholder = 'From (optional)';
  fromInputEl.setAttribute('aria-label', 'Sender name (optional)');

  const wishFormActions = createEl('div', 'wish-form-actions');

  const wishSubmitBtn = createEl('button', 'wish-submit-btn');
  wishSubmitBtn.type = 'submit';
  const wishSubmitIcon = createEl('span', 'icon-slot');
  wishSubmitIcon.innerHTML = SEND_COMET_SVG;
  const wishSubmitText = createEl('span');
  wishSubmitText.textContent = 'Release Comet';
  wishSubmitBtn.append(wishSubmitIcon, wishSubmitText);

  const wishShareBtn = createEl('button', 'wish-share-btn');
  wishShareBtn.type = 'button';
  const wishShareIcon = createEl('span', 'icon-slot');
  wishShareIcon.innerHTML = SHARE_LINK_SVG;
  const wishShareText = createEl('span');
  wishShareText.textContent = 'Copy Shareable Card Link';
  wishShareBtn.append(wishShareIcon, wishShareText);

  wishFormActions.append(wishSubmitBtn, wishShareBtn);
  wishFormEl.append(wishInputWrap, fromInputEl, wishFormActions);

  const wishPresetsEl = createEl('div', 'wish-presets');
  for (const presetText of WISH_PRESETS) {
    const chip = createEl('button', 'wish-chip');
    chip.type = 'button';
    chip.textContent = presetText;
    listen(chip, 'click', () => {
      const from = fromInputEl.value.trim() || undefined;
      options.onLaunchWish(presetText, from);
    });
    wishPresetsEl.append(chip);
  }

  const wishFeedHeader = createEl('div', 'wish-feed-header');
  const wishFeedLabel = createEl('span', 'wish-feed-label');
  wishFeedLabel.textContent = 'Released Comets';
  const wishFeedCountLabel = createEl('span', 'wish-feed-label');
  wishFeedHeader.append(wishFeedLabel, wishFeedCountLabel);

  const wishFeedListEl = createEl('div', 'wish-feed-list');
  wishFeedListEl.setAttribute('role', 'list');

  wishDrawerEl.append(
    wishHeadEl,
    wishFormEl,
    wishPresetsEl,
    wishFeedHeader,
    wishFeedListEl,
  );

  // Floating Horology Dock Bar
  const dockEl = createEl('div', 'hud-dock hud-glass');
  dockEl.setAttribute('role', 'toolbar');
  dockEl.setAttribute('aria-label', "L'Arbre Astral primary controls");

  // Signature Brass Wind-Up Key Button
  const windupBtn = createEl('button', 'windup-btn');
  windupBtn.type = 'button';
  const windupKeyWrap = createEl('span', 'windup-key-wrap');
  windupKeyWrap.innerHTML = WINDUP_KEY_SVG;
  const windupLabelEl = createEl('span', 'windup-label');
  const windupKbdEl = createEl('kbd', 'hud-kbd windup-kbd');
  windupKbdEl.textContent = 'Space';
  windupBtn.append(windupKeyWrap, windupLabelEl, windupKbdEl);

  const dockDivider1 = createEl('span', 'hud-dock-divider');
  dockDivider1.setAttribute('aria-hidden', 'true');

  // Jewel-Cut Palette Swatches (4 core + 5th secret couture unlockable)
  const paletteGroupEl = createEl('div', 'palette-group');
  paletteGroupEl.setAttribute('role', 'radiogroup');
  paletteGroupEl.setAttribute('aria-label', 'Color palettes');

  const swatchButtons = new Map<PaletteId, HTMLButtonElement>();
  const secretSwatchSlots: HTMLDivElement[] = [];

  for (const palette of PALETTE_LIST) {
    const slot = createEl(
      'div',
      palette.secret ? 'swatch-slot is-secret' : 'swatch-slot',
    );

    const btn = createEl('button', 'swatch-btn');
    btn.type = 'button';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-label', `${palette.name} — ${palette.subtitle}`);
    btn.style.setProperty('--swatch-c1', palette.swatchColors[0]);
    btn.style.setProperty('--swatch-c2', palette.swatchColors[1]);
    btn.style.setProperty('--swatch-c3', palette.swatchColors[2]);

    const bezel = createEl('span', 'icon-slot');
    bezel.innerHTML = SWATCH_BEZEL_SVG;
    const gem = createEl('span', 'swatch-gem');
    btn.append(bezel, gem);

    const tooltip = createEl('div', 'swatch-tooltip');
    tooltip.setAttribute('aria-hidden', 'true');
    if (palette.secret) {
      const tipEyebrow = createEl('span', 'swatch-tooltip-eyebrow');
      tipEyebrow.textContent = 'Édition Secrète';
      tooltip.append(tipEyebrow);
    }
    const tipName = createEl('span', 'swatch-tooltip-name');
    tipName.textContent = palette.name;
    const tipSub = createEl('span', 'swatch-tooltip-sub');
    tipSub.textContent = palette.subtitle;
    tooltip.append(tipName, tipSub);

    listen(btn, 'click', () => {
      options.onSelectPalette(palette.id);
    });

    slot.append(btn, tooltip);
    paletteGroupEl.append(slot);
    swatchButtons.set(palette.id, btn);
    if (palette.secret) {
      secretSwatchSlots.push(slot);
    }
  }

  const dockDivider2 = createEl('span', 'hud-dock-divider');
  dockDivider2.setAttribute('aria-hidden', 'true');

  // Wish Trigger & Shimmer Wave Micro-Button
  const dockActionsEl = createEl('div', 'dock-action-group');

  const wishTriggerBtn = createEl('button', 'wish-trigger-btn');
  wishTriggerBtn.type = 'button';
  wishTriggerBtn.setAttribute('aria-expanded', 'false');
  wishTriggerBtn.setAttribute('aria-label', 'Open celestial wish drawer');
  const wishIconWrap = createEl('span', 'icon-slot');
  wishIconWrap.innerHTML = WISH_STAR_SVG;
  const wishTriggerLabel = createEl('span', 'wish-trigger-label');
  wishTriggerLabel.textContent = 'Make a Wish';
  const wishBadgeEl = createEl('span', 'wish-count-badge');
  wishTriggerBtn.append(wishIconWrap, wishTriggerLabel, wishBadgeEl);

  const shimmerBtn = createEl('button', 'shimmer-btn');
  shimmerBtn.type = 'button';
  shimmerBtn.innerHTML = SPARKLE_WAVE_SVG;
  shimmerBtn.dataset.tooltip = 'Shimmer Wave';
  shimmerBtn.setAttribute('aria-label', 'Trigger ascending sparkle shimmer wave');

  dockActionsEl.append(wishTriggerBtn, shimmerBtn);

  dockEl.append(
    windupBtn,
    dockDivider1,
    paletteGroupEl,
    dockDivider2,
    dockActionsEl,
  );
  dockWrapEl.append(wishDrawerEl, dockEl);

  // --- Bottom-Right Compact Camera Presets ---
  const camerasEl = createEl('nav', 'hud-cameras hud-glass');
  camerasEl.setAttribute('aria-label', 'Camera vantage presets');

  const cameraButtons = new Map<CameraPresetId, HTMLButtonElement>();
  for (const preset of CAMERA_PRESETS) {
    const btn = createEl('button', 'camera-btn');
    btn.type = 'button';
    btn.setAttribute(
      'aria-label',
      `Camera ${preset.num} ${preset.label} (Key ${preset.shortcut})`,
    );

    const numEl = createEl('span', 'camera-num');
    numEl.textContent = preset.num;

    const nameEl = createEl('span', 'camera-name');
    nameEl.textContent = preset.label;

    btn.append(numEl, nameEl);

    listen(btn, 'click', () => {
      options.onSelectCamera(preset.id);
    });

    camerasEl.append(btn);
    cameraButtons.set(preset.id, btn);
  }

  shellEl.append(
    mastheadEl,
    salonEl,
    toastEl,
    whisperEl,
    hoverCueEl,
    sharedCardEl,
    giftCardEl,
    dockWrapEl,
    camerasEl,
  );

  root.append(atmosphereEl, shellEl, zenBarEl, loaderEl, shutterFlashEl);

  // ---------------------------------------------------------------------------
  // Render Helpers
  // ---------------------------------------------------------------------------

  const syncRevealBodyClass = (): void => {
    const hasReveal =
      state.activeGiftReveal !== null || state.sharedCard !== null;
    root.classList.toggle('is-reveal-open', hasReveal);
  };

  const applyPaletteTheme = (paletteId: PaletteId): void => {
    const config = PALETTES[paletteId];
    if (!config) {
      return;
    }
    const rgb = hexToRgbTriplet(config.accentHex);
    root.style.setProperty('--palette-accent', config.accentHex);
    root.style.setProperty('--palette-accent-rgb', rgb);

    for (const [id, btn] of swatchButtons) {
      const active = id === paletteId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    }
  };

  const renderSecretPaletteVisibility = (justUnlocked: boolean): void => {
    for (const slot of secretSwatchSlots) {
      slot.classList.toggle('is-unlocked', state.secretPaletteUnlocked);
      if (justUnlocked && state.secretPaletteUnlocked) {
        slot.classList.remove('is-just-unlocked');
        void slot.offsetWidth;
        slot.classList.add('is-just-unlocked');
      }
    }
    if (justUnlocked && state.secretPaletteUnlocked) {
      if (secretUnlockTimer !== null) {
        window.clearTimeout(secretUnlockTimer);
      }
      secretUnlockTimer = window.setTimeout(() => {
        for (const slot of secretSwatchSlots) {
          slot.classList.remove('is-just-unlocked');
        }
        secretUnlockTimer = null;
      }, 820);
    }
  };

  const renderModePill = (): void => {
    const open = state.bloomOpen;
    const tension = Number.isFinite(state.windTension)
      ? Math.max(0, Math.min(1, state.windTension))
      : 0;
    const isWound = tension > WIND_TENSION_THRESHOLD;

    modePillEl.style.setProperty('--wind-tension', tension.toFixed(3));
    modePillEl.classList.toggle('is-bloom', open);
    modePillEl.classList.toggle('is-wound', isWound);

    if (isWound) {
      modeTextEl.textContent = 'WOUND · CLOCKWORK';
    } else {
      modeTextEl.textContent = open ? 'CLOCKWORK BLOOM' : 'GALA SILHOUETTE';
    }
  };

  const renderCrystalFinish = (): void => {
    crystalPillEl.classList.toggle('is-active', state.crystalFinish);
    crystalPillEl.setAttribute('aria-hidden', String(!state.crystalFinish));
  };

  const syncSharedCardPrimaryCta = (): void => {
    sharedUnfoldBtn.textContent = state.bloomOpen
      ? 'Admire the Clockwork'
      : 'Unfold the Clockwork';
  };

  const renderBloom = (animatePulse = false): void => {
    const open = state.bloomOpen;
    windupBtn.classList.toggle('is-bloom', open);
    windupBtn.setAttribute('aria-pressed', String(open));
    windupLabelEl.textContent = open ? 'Close Canopy' : 'Unfold Clockwork';

    renderModePill();
    syncSharedCardPrimaryCta();

    if (animatePulse) {
      windupBtn.classList.remove('is-pulsing');
      void windupBtn.offsetWidth;
      windupBtn.classList.add('is-pulsing');
      if (bloomPulseTimer !== null) {
        window.clearTimeout(bloomPulseTimer);
      }
      bloomPulseTimer = window.setTimeout(() => {
        windupBtn.classList.remove('is-pulsing');
        bloomPulseTimer = null;
      }, 660);
    }
  };

  const renderCamera = (): void => {
    for (const [id, btn] of cameraButtons) {
      const active = id === state.cameraPreset;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  };

  const renderAudioControls = (): void => {
    const activeWave = state.musicPlaying && !state.muted;
    musicBtn.classList.toggle('is-active', state.musicPlaying);
    musicBtn.classList.toggle('is-playing', activeWave);
    musicBtn.setAttribute('aria-pressed', String(state.musicPlaying));
    musicBtn.dataset.tooltip = state.musicPlaying
      ? 'Pause Music Box (M)'
      : 'Play Music Box (M)';

    muteBtn.innerHTML = state.muted ? VOLUME_MUTED_SVG : VOLUME_ON_SVG;
    muteBtn.classList.toggle('is-muted', state.muted);
    muteBtn.classList.toggle('is-active', !state.muted);
    muteBtn.setAttribute('aria-pressed', String(state.muted));
    muteBtn.dataset.tooltip = state.muted ? 'Unmute Sound' : 'Mute Sound';
  };

  const renderSnowControl = (): void => {
    const meta = SNOW_META[state.snowLevel];
    snowIconSlot.innerHTML = meta.icon;
    snowLabelEl.textContent = meta.label;
    snowBtn.classList.toggle('is-active', meta.active);
    snowBtn.dataset.tooltip = meta.tooltip;
    snowBtn.setAttribute('aria-label', meta.tooltip);
  };

  const renderOrbitControl = (): void => {
    orbitBtn.classList.toggle('is-active', state.autoRotate);
    orbitBtn.setAttribute('aria-pressed', String(state.autoRotate));
    orbitBtn.dataset.tooltip = state.autoRotate
      ? 'Auto-Orbit: On'
      : 'Auto-Orbit: Paused';
  };

  const renderSharedCard = (): void => {
    const payload = state.sharedCard;
    const isOpen = payload !== null;
    if (payload) {
      const fromClean = payload.from?.trim();
      sharedEyebrowEl.textContent = fromClean
        ? `A HOLIDAY WISH FROM ${fromClean}`
        : 'A HOLIDAY WISH FOR YOU';
      sharedQuoteEl.textContent = `“${payload.wish.trim()}”`;
      syncSharedCardPrimaryCta();
    } else {
      blurIfInside(sharedCardEl);
    }
    sharedCardEl.classList.toggle('is-open', isOpen);
    sharedCardEl.setAttribute('aria-hidden', String(!isOpen));
    if (isOpen && wishDrawerOpen) {
      setWishDrawerOpen(false);
    }
    syncRevealBodyClass();
  };

  const renderGiftReveal = (): void => {
    const reveal = state.activeGiftReveal;
    const isOpen = reveal !== null;
    if (reveal) {
      giftCardEl.dataset.giftKind = reveal.kind;
      giftEyebrowEl.textContent = reveal.eyebrow;
      giftTitleEl.textContent = reveal.title;
      giftBodyEl.textContent = reveal.body;
      if (reveal.ctaLabel) {
        giftCtaBtn.textContent = reveal.ctaLabel;
        giftActionsEl.hidden = false;
      } else {
        giftActionsEl.hidden = true;
      }
    } else {
      blurIfInside(giftCardEl);
    }
    giftCardEl.classList.toggle('is-open', isOpen);
    giftCardEl.setAttribute('aria-hidden', String(!isOpen));
    if (isOpen && wishDrawerOpen) {
      setWishDrawerOpen(false);
    }
    syncRevealBodyClass();
  };

  const renderWishes = (popBadge = false): void => {
    const count = state.wishes.length;
    wishBadgeEl.textContent = String(count);
    wishBadgeEl.classList.toggle('is-empty', count === 0);
    wishFeedCountLabel.textContent = `${count} ${count === 1 ? 'star' : 'stars'}`;

    if (popBadge) {
      wishBadgeEl.classList.remove('is-pop');
      void wishBadgeEl.offsetWidth;
      wishBadgeEl.classList.add('is-pop');
      if (badgePopTimer !== null) {
        window.clearTimeout(badgePopTimer);
      }
      badgePopTimer = window.setTimeout(() => {
        wishBadgeEl.classList.remove('is-pop');
        badgePopTimer = null;
      }, 460);
    }

    wishFeedListEl.replaceChildren();
    if (count === 0) {
      const empty = createEl('p', 'wish-empty-state');
      empty.textContent = 'No wish comets released yet…';
      wishFeedListEl.append(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const wish of state.wishes) {
      const pill = createEl('div', 'wish-pill');
      pill.setAttribute('role', 'listitem');
      pill.title = wish.from ? `${wish.text} — ${wish.from}` : wish.text;

      const star = createEl('span', 'icon-slot');
      star.innerHTML = WISH_PILL_STAR_SVG;

      const textSpan = createEl('span', 'wish-pill-text');
      textSpan.textContent = wish.text;
      pill.append(star, textSpan);

      const fromClean = wish.from?.trim();
      if (fromClean) {
        const fromSpan = createEl('span', 'wish-pill-from');
        fromSpan.textContent = `— ${fromClean}`;
        pill.append(fromSpan);
      }

      fragment.append(pill);
    }
    wishFeedListEl.append(fragment);
  };

  const setWishDrawerOpen = (open: boolean): void => {
    wishDrawerOpen = open;
    if (!open) {
      blurIfInside(wishDrawerEl);
    }
    root.classList.toggle('is-wish-open', open);
    wishDrawerEl.classList.toggle('is-open', open);
    wishDrawerEl.setAttribute('aria-hidden', String(!open));
    wishTriggerBtn.classList.toggle('is-open', open);
    wishTriggerBtn.setAttribute('aria-expanded', String(open));
    if (focusTimer !== null) {
      window.clearTimeout(focusTimer);
      focusTimer = null;
    }
    if (open) {
      if (state.activeGiftReveal !== null) {
        options.onDismissGiftReveal();
      }
      if (state.sharedCard !== null) {
        options.onDismissSharedCard();
      }
      dismissWhisper();
      focusTimer = window.setTimeout(() => {
        focusTimer = null;
        if (!disposed && wishDrawerOpen) {
          wishInputEl.focus({ preventScroll: true });
        }
      }, 120);
    }
  };

  const setZenMode = (enabled: boolean): void => {
    zenMode = enabled;
    if (enabled && wishDrawerOpen) {
      setWishDrawerOpen(false);
    }
    root.classList.toggle('is-zen', enabled);
    zenBtn.setAttribute('aria-pressed', String(enabled));
  };

  const dismissWhisper = (): void => {
    if (whisperDismissed) {
      return;
    }
    whisperDismissed = true;
    whisperEl.classList.remove('is-visible');
    whisperEl.classList.add('is-dismissed');
    if (whisperTimer !== null) {
      window.clearTimeout(whisperTimer);
      whisperTimer = null;
    }
  };

  const scheduleWhisperLifecycle = (): void => {
    if (whisperDismissed || disposed) {
      return;
    }
    whisperEl.classList.add('is-visible');
    whisperTimer = window.setTimeout(() => {
      dismissWhisper();
    }, WHISPER_DURATION_MS);

    const onFirstInteraction = (): void => {
      dismissWhisper();
      window.removeEventListener('pointerdown', onFirstInteraction);
      window.removeEventListener('keydown', onFirstInteraction);
    };
    window.addEventListener('pointerdown', onFirstInteraction, { passive: true });
    window.addEventListener('keydown', onFirstInteraction);
    cleanups.push(() => {
      window.removeEventListener('pointerdown', onFirstInteraction);
      window.removeEventListener('keydown', onFirstInteraction);
    });
  };

  const triggerWishInputShake = (): void => {
    wishInputEl.classList.remove('is-shake');
    void wishInputEl.offsetWidth;
    wishInputEl.classList.add('is-shake');
    if (shakeTimer !== null) {
      window.clearTimeout(shakeTimer);
    }
    shakeTimer = window.setTimeout(() => {
      wishInputEl.classList.remove('is-shake');
      shakeTimer = null;
    }, 360);
    wishInputEl.focus();
  };

  const setShareCopiedFeedback = (): void => {
    wishShareBtn.classList.add('is-copied');
    wishShareIcon.innerHTML = CHECK_STAR_SVG;
    wishShareText.textContent = 'Link Copied ✦';
    if (shareCopiedTimer !== null) {
      window.clearTimeout(shareCopiedTimer);
    }
    shareCopiedTimer = window.setTimeout(() => {
      wishShareBtn.classList.remove('is-copied');
      wishShareIcon.innerHTML = SHARE_LINK_SVG;
      wishShareText.textContent = 'Copy Shareable Card Link';
      shareCopiedTimer = null;
    }, SHARE_COPIED_DURATION_MS);
  };

  // ---------------------------------------------------------------------------
  // Wire UI Event Listeners & Design Spells
  // ---------------------------------------------------------------------------

  listen(windupBtn, 'pointermove', (event) => {
    const e = event as PointerEvent;
    const rect = windupBtn.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const xPct = Math.max(
      0,
      Math.min(100, ((e.clientX - rect.left) / rect.width) * 100),
    );
    const yPct = Math.max(
      0,
      Math.min(100, ((e.clientY - rect.top) / rect.height) * 100),
    );
    windupBtn.style.setProperty('--mx', `${xPct.toFixed(1)}%`);
    windupBtn.style.setProperty('--my', `${yPct.toFixed(1)}%`);
  });

  listen(windupBtn, 'pointerleave', () => {
    windupBtn.style.setProperty('--mx', '50%');
    windupBtn.style.setProperty('--my', '50%');
  });

  listen(windupBtn, 'click', () => {
    options.onToggleBloom();
  });

  listen(musicBtn, 'click', () => {
    options.onToggleMusic();
  });

  listen(muteBtn, 'click', () => {
    options.onToggleMute();
  });

  listen(snowBtn, 'click', () => {
    options.onCycleSnow();
  });

  listen(orbitBtn, 'click', () => {
    options.onToggleAutoRotate();
  });

  listen(saveCardBtn, 'click', () => {
    options.onSaveCard();
  });

  listen(zenSaveBtn, 'click', () => {
    options.onSaveCard();
  });

  listen(zenBtn, 'click', () => {
    setZenMode(!zenMode);
  });

  listen(zenRestoreBtn, 'click', () => {
    setZenMode(false);
  });

  listen(wishTriggerBtn, 'click', () => {
    setWishDrawerOpen(!wishDrawerOpen);
  });

  listen(wishCloseBtn, 'click', () => {
    setWishDrawerOpen(false);
  });

  listen(wishInputEl, 'input', () => {
    wishCharCountEl.textContent = `${wishInputEl.value.length}/${WISH_MAX_LENGTH}`;
  });

  listen(wishFormEl, 'submit', (event) => {
    event.preventDefault();
    const text = wishInputEl.value.trim();
    if (!text) {
      triggerWishInputShake();
      return;
    }
    const from = fromInputEl.value.trim() || undefined;
    options.onLaunchWish(text, from);
    wishInputEl.value = '';
    wishCharCountEl.textContent = `0/${WISH_MAX_LENGTH}`;
  });

  listen(wishShareBtn, 'click', () => {
    const typedText = wishInputEl.value.trim();
    const fallbackWish = state.wishes[0];
    const wishText = typedText || fallbackWish?.text || 'Wishing You Wonder & Light';
    const from =
      fromInputEl.value.trim() ||
      (!typedText ? fallbackWish?.from?.trim() : '') ||
      undefined;
    options.onCopyShareLink(wishText, from);
    setShareCopiedFeedback();
  });

  listen(shimmerBtn, 'click', () => {
    shimmerBtn.classList.remove('is-burst');
    void shimmerBtn.offsetWidth;
    shimmerBtn.classList.add('is-burst');
    if (shimmerTimer !== null) {
      window.clearTimeout(shimmerTimer);
    }
    shimmerTimer = window.setTimeout(() => {
      shimmerBtn.classList.remove('is-burst');
      shimmerTimer = null;
    }, 580);
    options.onSparkleWave();
  });

  // Friend Greeting Reveal Card actions
  listen(sharedCloseBtn, 'click', () => {
    options.onDismissSharedCard();
  });

  listen(sharedUnfoldBtn, 'click', () => {
    if (!state.bloomOpen) {
      options.onToggleBloom();
    }
    options.onDismissSharedCard();
  });

  listen(sharedSendBtn, 'click', () => {
    options.onDismissSharedCard();
    setWishDrawerOpen(true);
  });

  // Atelier Gift Surprise Card actions
  listen(giftCloseBtn, 'click', () => {
    options.onDismissGiftReveal();
  });

  listen(giftCtaBtn, 'click', () => {
    if (state.activeGiftReveal) {
      options.onGiftCta(state.activeGiftReveal);
    }
  });

  // Dismiss wish drawer when clicking outside the drawer/trigger area
  listen(document, 'pointerdown', (event) => {
    if (!wishDrawerOpen) {
      return;
    }
    const target = event.target as Node | null;
    if (target && (wishDrawerEl.contains(target) || wishTriggerBtn.contains(target))) {
      return;
    }
    setWishDrawerOpen(false);
  });

  // Global keyboard shortcuts (safely ignored when typing inside inputs)
  listen(window, 'keydown', (event) => {
    const e = event as KeyboardEvent;
    if (e.metaKey || e.ctrlKey || e.altKey) {
      return;
    }

    if (e.key === 'Escape') {
      if (state.activeGiftReveal !== null) {
        e.preventDefault();
        options.onDismissGiftReveal();
      } else if (state.sharedCard !== null) {
        e.preventDefault();
        options.onDismissSharedCard();
      } else if (wishDrawerOpen) {
        e.preventDefault();
        setWishDrawerOpen(false);
      } else if (zenMode) {
        e.preventDefault();
        setZenMode(false);
      }
      return;
    }

    if (!loaderHidden || isEditableTarget(e.target)) {
      return;
    }

    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) {
        options.onToggleBloom();
      }
      return;
    }

    if (e.repeat) {
      return;
    }

    switch (e.key.toLowerCase()) {
      case 'm':
        options.onToggleMusic();
        break;
      case 's':
        options.onCycleSnow();
        break;
      case 'h':
        setZenMode(!zenMode);
        break;
      case '1':
        options.onSelectCamera('hero');
        break;
      case '2':
        options.onSelectCamera('clockwork');
        break;
      case '3':
        options.onSelectCamera('crown');
        break;
      case '4':
        options.onSelectCamera('gifts');
        break;
      default:
        break;
    }
  });

  // Initial synchronized paint
  applyPaletteTheme(state.palette);
  renderSecretPaletteVisibility(false);
  renderBloom(false);
  renderCrystalFinish();
  renderCamera();
  renderAudioControls();
  renderSnowControl();
  renderOrbitControl();
  renderWishes(false);
  renderSharedCard();
  renderGiftReveal();

  // ---------------------------------------------------------------------------
  // Public LuxuryHUDController API
  // ---------------------------------------------------------------------------

  const controller: LuxuryHUDController = {
    setLoadProgress(ratio: number, label: string): void {
      if (disposed) {
        return;
      }
      const clamped = Number.isFinite(ratio)
        ? Math.max(0, Math.min(1, ratio))
        : 0;
      const pct = Math.round(clamped * 100);
      loaderEl.style.setProperty('--load-progress', String(clamped));
      loaderTrack.setAttribute('aria-valuenow', String(pct));
      loaderPct.textContent = `${pct}%`;
      if (label) {
        loaderLabel.textContent = label;
      }
    },

    hideLoader(): void {
      if (disposed || loaderHidden) {
        return;
      }
      loaderHidden = true;
      loaderEl.style.setProperty('--load-progress', '1');
      loaderTrack.setAttribute('aria-valuenow', '100');
      loaderPct.textContent = '100%';
      loaderEl.classList.add('is-hiding');
      blurIfInside(loaderEl);
      loaderEl.setAttribute('aria-hidden', 'true');
      scheduleWhisperLifecycle();
    },

    syncState(partial: Partial<AppState>): void {
      if (disposed) {
        return;
      }
      const prevBloom = state.bloomOpen;
      const prevPalette = state.palette;
      const prevCamera = state.cameraPreset;
      const prevSnow = state.snowLevel;
      const prevOrbit = state.autoRotate;
      const prevMusic = state.musicPlaying;
      const prevMuted = state.muted;
      const prevWishCount = state.wishes.length;
      const prevSecret = state.secretPaletteUnlocked;
      const prevCrystal = state.crystalFinish;
      const prevTension = state.windTension;
      const prevGiftReveal = state.activeGiftReveal;
      const prevSharedCard = state.sharedCard;

      state = {
        ...state,
        ...partial,
        wishes:
          partial.wishes !== undefined
            ? dedupeWishes(partial.wishes)
            : state.wishes,
      };

      if (partial.palette !== undefined && state.palette !== prevPalette) {
        applyPaletteTheme(state.palette);
      }
      if (
        partial.secretPaletteUnlocked !== undefined &&
        state.secretPaletteUnlocked !== prevSecret
      ) {
        renderSecretPaletteVisibility(!prevSecret && state.secretPaletteUnlocked);
      }
      if (partial.bloomOpen !== undefined && state.bloomOpen !== prevBloom) {
        renderBloom(true);
      } else if (
        partial.windTension !== undefined &&
        state.windTension !== prevTension
      ) {
        renderModePill();
      }
      if (
        partial.crystalFinish !== undefined &&
        state.crystalFinish !== prevCrystal
      ) {
        renderCrystalFinish();
      }
      if (
        partial.cameraPreset !== undefined &&
        state.cameraPreset !== prevCamera
      ) {
        renderCamera();
      }
      if (partial.snowLevel !== undefined && state.snowLevel !== prevSnow) {
        renderSnowControl();
      }
      if (partial.autoRotate !== undefined && state.autoRotate !== prevOrbit) {
        renderOrbitControl();
      }
      if (
        (partial.musicPlaying !== undefined && state.musicPlaying !== prevMusic) ||
        (partial.muted !== undefined && state.muted !== prevMuted)
      ) {
        renderAudioControls();
      }
      if (partial.wishes !== undefined) {
        renderWishes(state.wishes.length > prevWishCount);
      }
      if (
        partial.sharedCard !== undefined &&
        state.sharedCard !== prevSharedCard
      ) {
        renderSharedCard();
      }
      if (
        partial.activeGiftReveal !== undefined &&
        state.activeGiftReveal !== prevGiftReveal
      ) {
        renderGiftReveal();
      }
    },

    showToast(message: string): void {
      if (disposed || !message) {
        return;
      }
      toastMsgEl.textContent = message;
      toastEl.classList.add('is-visible');
      if (toastTimer !== null) {
        window.clearTimeout(toastTimer);
      }
      toastTimer = window.setTimeout(() => {
        toastEl.classList.remove('is-visible');
        toastTimer = null;
      }, TOAST_DURATION_MS);
    },

    addWishToFeed(wish: WishItem): void {
      if (disposed || !wish || !wish.id) {
        return;
      }
      const alreadyExists = state.wishes.some((item) => item.id === wish.id);
      if (alreadyExists) {
        return;
      }
      state = {
        ...state,
        wishes: dedupeWishes([wish, ...state.wishes]),
      };
      renderWishes(true);
    },

    setOrnamentHover(hovering: boolean): void {
      if (disposed) {
        return;
      }
      const canvasContainer = document.getElementById('canvas-container');
      if (canvasContainer) {
        canvasContainer.classList.toggle('ornament-hover', hovering);
        if (hovering) {
          canvasContainer.classList.remove('windup-hover');
        }
      }
    },

    setInteractiveHover(kind: InteractiveHoverKind, label?: string): void {
      if (disposed) {
        return;
      }
      const canvasContainer = document.getElementById('canvas-container');
      if (canvasContainer) {
        canvasContainer.classList.toggle(
          'ornament-hover',
          kind === 'ornament' || kind === 'gift',
        );
        canvasContainer.classList.toggle('windup-hover', kind === 'windup');
      }

      if (kind === 'windup' || kind === 'gift') {
        hoverCueEl.textContent = label?.trim() || DEFAULT_HOVER_CUES[kind];
        hoverCueEl.classList.add('is-visible');
        hoverCueEl.setAttribute('aria-hidden', 'false');
        root.classList.add('is-hover-cue');
      } else {
        hoverCueEl.classList.remove('is-visible');
        hoverCueEl.setAttribute('aria-hidden', 'true');
        root.classList.remove('is-hover-cue');
      }
    },

    triggerShutterFlash(): void {
      if (disposed) {
        return;
      }
      shutterFlashEl.classList.remove('is-flashing');
      void shutterFlashEl.offsetWidth;
      shutterFlashEl.classList.add('is-flashing');
      if (shutterTimer !== null) {
        window.clearTimeout(shutterTimer);
      }
      shutterTimer = window.setTimeout(() => {
        shutterFlashEl.classList.remove('is-flashing');
        shutterTimer = null;
      }, 240);
    },

    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;

      for (const cleanup of cleanups) {
        cleanup();
      }
      cleanups.length = 0;

      const timers = [
        toastTimer,
        whisperTimer,
        bloomPulseTimer,
        shimmerTimer,
        badgePopTimer,
        shakeTimer,
        focusTimer,
        shareCopiedTimer,
        shutterTimer,
        secretUnlockTimer,
      ];
      for (const timer of timers) {
        if (timer !== null) {
          window.clearTimeout(timer);
        }
      }

      const canvasContainer = document.getElementById('canvas-container');
      if (canvasContainer) {
        canvasContainer.classList.remove('ornament-hover', 'windup-hover');
      }

      root.classList.remove(
        'hud-root',
        'is-zen',
        'is-wish-open',
        'is-reveal-open',
        'is-hover-cue',
      );
      root.style.removeProperty('--palette-accent');
      root.style.removeProperty('--palette-accent-rgb');
      root.replaceChildren();
    },
  };

  return controller;
}

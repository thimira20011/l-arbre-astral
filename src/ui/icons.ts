/**
 * Custom horological & celestial inline SVG emblems for "L'Arbre Astral".
 * Pure vector strings using currentColor and geometric precision.
 */

export const ASTROLABE_LOADER_SVG = `
<svg class="astrolabe-svg" viewBox="0 0 180 180" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <radialGradient id="astral-core-glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="currentColor" stop-opacity="0.45" />
      <stop offset="60%" stop-color="currentColor" stop-opacity="0.08" />
      <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
    </radialGradient>
  </defs>
  <circle cx="90" cy="90" r="68" fill="url(#astral-core-glow)" />

  <!-- Outer engraved degree bezel -->
  <g class="astrolabe-ring-outer">
    <circle cx="90" cy="90" r="82" stroke="currentColor" stroke-opacity="0.34" stroke-width="0.85" />
    <circle cx="90" cy="90" r="76" stroke="currentColor" stroke-opacity="0.18" stroke-width="0.7" stroke-dasharray="2 5.5" />
    <polygon points="90,4 93,8 90,12 87,8" fill="currentColor" fill-opacity="0.85" />
    <polygon points="90,168 93,172 90,176 87,172" fill="currentColor" fill-opacity="0.85" />
    <polygon points="4,90 8,87 12,90 8,93" fill="currentColor" fill-opacity="0.85" />
    <polygon points="168,90 172,87 176,90 172,93" fill="currentColor" fill-opacity="0.85" />
    <line x1="33" y1="33" x2="38" y2="38" stroke="currentColor" stroke-opacity="0.48" stroke-width="0.9" />
    <line x1="147" y1="33" x2="142" y2="38" stroke="currentColor" stroke-opacity="0.48" stroke-width="0.9" />
    <line x1="33" y1="147" x2="38" y2="142" stroke="currentColor" stroke-opacity="0.48" stroke-width="0.9" />
    <line x1="147" y1="147" x2="142" y2="142" stroke="currentColor" stroke-opacity="0.48" stroke-width="0.9" />
  </g>

  <!-- Counter-rotating ecliptic gimbal ring -->
  <g class="astrolabe-ring-mid">
    <circle cx="90" cy="90" r="61" stroke="currentColor" stroke-opacity="0.52" stroke-width="0.95" />
    <ellipse cx="90" cy="90" rx="61" ry="26" transform="rotate(-28 90 90)" stroke="currentColor" stroke-opacity="0.38" stroke-width="0.8" />
    <ellipse cx="90" cy="90" rx="61" ry="26" transform="rotate(28 90 90)" stroke="currentColor" stroke-opacity="0.24" stroke-width="0.75" />
    <circle cx="151" cy="90" r="2.6" fill="currentColor" />
    <circle cx="29" cy="90" r="1.8" fill="currentColor" fill-opacity="0.65" />
  </g>

  <!-- Inner horological escapement ring -->
  <g class="astrolabe-ring-inner">
    <circle cx="90" cy="90" r="38" stroke="currentColor" stroke-opacity="0.4" stroke-width="0.85" stroke-dasharray="12 6 3 6" />
    <polygon points="90,54 126,90 90,126 54,90" stroke="currentColor" stroke-opacity="0.28" stroke-width="0.75" />
  </g>

  <!-- Central 8-point astral compass starburst -->
  <g class="astrolabe-star">
    <path d="M90 61 L94.2 85.8 L119 90 L94.2 94.2 L90 119 L85.8 94.2 L61 90 L85.8 85.8 Z" fill="currentColor" fill-opacity="0.92" />
    <path d="M90 73 L92.4 87.6 L107 90 L92.4 92.4 L90 107 L87.6 92.4 L73 90 L87.6 87.6 Z" transform="rotate(45 90 90)" fill="currentColor" fill-opacity="0.45" />
    <circle cx="90" cy="90" r="3.4" fill="#fff9eb" />
  </g>
</svg>
`;

/** Ornate Fabergé butterfly-bow clockwork winding key + precision gear collar. */
export const WINDUP_KEY_SVG = `
<svg class="icon-svg icon-windup-key" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path
    d="M12 10.2C10.5 7.4 7.7 5.2 5.4 5.8C3.5 6.3 2.9 8.6 4.1 10.2C5.2 11.7 8.4 11.7 12 11.2C15.6 11.7 18.8 11.7 19.9 10.2C21.1 8.6 20.5 6.3 18.6 5.8C16.3 5.2 13.5 7.4 12 10.2Z"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linejoin="round"
  />
  <circle cx="12" cy="10.8" r="1.65" fill="currentColor" />
  <path d="M12 12.5V20.5" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" />
  <path d="M9.4 15.2H14.6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
  <path d="M12 17.9H15.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
  <path d="M12 20.2H14.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
  <circle cx="12" cy="4.2" r="1.15" fill="currentColor" />
</svg>
`;

/** Razor-sharp 1.5px chamfered octagonal bezel ring framing each jewel swatch. */
export const SWATCH_BEZEL_SVG = `
<svg class="swatch-bezel-svg" viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <polygon
    class="swatch-bezel-stroke"
    points="10.8,1.4 23.2,1.4 32.6,10.8 32.6,23.2 23.2,32.6 10.8,32.6 1.4,23.2 1.4,10.8"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linejoin="miter"
  />
</svg>
`;

/** Music box icon: celesta note paired with a delicate 3-bar animated EQ wave. */
export const MUSIC_BOX_SVG = `
<svg class="icon-svg icon-music" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g class="music-note-glyph">
    <path d="M9 15.2V5.6L16.8 4.2V13.4" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" />
    <ellipse cx="6.9" cy="15.6" rx="2.3" ry="1.8" transform="rotate(-14 6.9 15.6)" stroke="currentColor" stroke-width="1.4" />
    <ellipse cx="14.7" cy="13.9" rx="2.3" ry="1.8" transform="rotate(-14 14.7 13.9)" stroke="currentColor" stroke-width="1.4" />
  </g>
  <g class="music-eq-bars">
    <rect class="eq-bar eq-bar-1" x="4.5" y="6.5" width="2.2" height="10" rx="1.1" fill="currentColor" />
    <rect class="eq-bar eq-bar-2" x="9.9" y="4.5" width="2.2" height="12" rx="1.1" fill="currentColor" />
    <rect class="eq-bar eq-bar-3" x="15.3" y="7.5" width="2.2" height="9" rx="1.1" fill="currentColor" />
  </g>
</svg>
`;

export const VOLUME_ON_SVG = `
<svg class="icon-svg" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M4.2 8.7H7.2L11.2 5.4V16.6L7.2 13.3H4.2C3.65 13.3 3.2 12.85 3.2 12.3V9.7C3.2 9.15 3.65 8.7 4.2 8.7Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
  <path d="M14.3 8.3C15.35 9.35 15.35 12.65 14.3 13.7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
  <path d="M16.7 6.2C18.8 8.3 18.8 13.7 16.7 15.8" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-opacity="0.72" />
</svg>
`;

export const VOLUME_MUTED_SVG = `
<svg class="icon-svg" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M4.2 8.7H7.2L11.2 5.4V16.6L7.2 13.3H4.2C3.65 13.3 3.2 12.85 3.2 12.3V9.7C3.2 9.15 3.65 8.7 4.2 8.7Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
  <path d="M14.6 8.8L18.6 12.8M18.6 8.8L14.6 12.8" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" />
</svg>
`;

export const SNOW_GENTLE_SVG = `
<svg class="icon-svg" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M11 3.4V18.6M4.4 7.2L17.6 14.8M17.6 7.2L4.4 14.8" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
  <path d="M9.3 5.2L11 6.7L12.7 5.2M9.3 16.8L11 15.3L12.7 16.8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" />
  <circle cx="11" cy="11" r="1.5" fill="currentColor" />
</svg>
`;

export const SNOW_BLIZZARD_SVG = `
<svg class="icon-svg" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M11 3V19M4.1 7L17.9 15M17.9 7L4.1 15" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
  <path d="M9.1 4.9L11 6.6L12.9 4.9M9.1 17.1L11 15.4L12.9 17.1M5.6 9.5L7.4 8.9L6.7 7M16.4 12.5L14.6 13.1L15.3 15" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" />
  <circle cx="4.5" cy="4.8" r="1.1" fill="currentColor" />
  <circle cx="17.8" cy="17.3" r="1.1" fill="currentColor" />
  <circle cx="17.6" cy="4.6" r="0.9" fill="currentColor" fill-opacity="0.75" />
</svg>
`;

export const SNOW_OFF_SVG = `
<svg class="icon-svg" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M11 4.2V17.8M5.1 7.6L16.9 14.4M16.9 7.6L5.1 14.4" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-opacity="0.45" />
  <path d="M4.2 17.8L17.8 4.2" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" />
</svg>
`;

export const ORBIT_SVG = `
<svg class="icon-svg icon-orbit" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <ellipse cx="11" cy="11" rx="7.6" ry="3.8" transform="rotate(-24 11 11)" stroke="currentColor" stroke-width="1.35" />
  <circle cx="11" cy="11" r="2.2" stroke="currentColor" stroke-width="1.3" />
  <circle class="orbit-satellite" cx="17.6" cy="8.1" r="1.5" fill="currentColor" />
</svg>
`;

/** Editorial keepsake camera & gilt frame icon. */
export const CAMERA_CARD_SVG = `
<svg class="icon-svg" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M4.2 7.5H7.2L8.4 5.5H13.6L14.8 7.5H17.8C18.57 7.5 19.2 8.13 19.2 8.9V16.1C19.2 16.87 18.57 17.5 17.8 17.5H4.2C3.43 17.5 2.8 16.87 2.8 16.1V8.9C2.8 8.13 3.43 7.5 4.2 7.5Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" />
  <circle cx="11" cy="12.3" r="3" stroke="currentColor" stroke-width="1.35" />
  <path d="M16.2 9.7L16.55 10.65L17.5 11L16.55 11.35L16.2 12.3L15.85 11.35L14.9 11L15.85 10.65Z" fill="currentColor" />
</svg>
`;

export const ZEN_HIDE_SVG = `
<svg class="icon-svg" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M3.4 11C5.2 7.6 7.9 6 11 6C14.1 6 16.8 7.6 18.6 11C16.8 14.4 14.1 16 11 16C7.9 16 5.2 14.4 3.4 11Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" />
  <circle cx="11" cy="11" r="2.2" stroke="currentColor" stroke-width="1.35" />
</svg>
`;

export const ZEN_SHOW_SVG = `
<svg class="icon-svg" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M4.2 7.5V4.8C4.2 4.47 4.47 4.2 4.8 4.2H7.5M14.5 4.2H17.2C17.53 4.2 17.8 4.47 17.8 4.8V7.5M17.8 14.5V17.2C17.8 17.53 17.53 17.8 17.2 17.8H14.5M7.5 17.8H4.8C4.47 17.8 4.2 17.53 4.2 17.2V14.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
  <path d="M11 7.6L11.8 10.2L14.4 11L11.8 11.8L11 14.4L10.2 11.8L7.6 11L10.2 10.2Z" fill="currentColor" />
</svg>
`;

export const WISH_STAR_SVG = `
<svg class="icon-svg icon-wish-star" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M13.5 3.2L14.8 7.9L19.5 9.2L14.8 10.5L13.5 15.2L12.2 10.5L7.5 9.2L12.2 7.9Z" fill="currentColor" />
  <path d="M9.2 12.6L4.2 17.6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-opacity="0.82" />
  <path d="M6.4 12.2L3.6 15" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.48" />
  <circle cx="17.8" cy="15.2" r="1.05" fill="currentColor" fill-opacity="0.72" />
</svg>
`;

export const SPARKLE_WAVE_SVG = `
<svg class="icon-svg icon-sparkle" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M10.4 3.4L11.7 8.4L16.7 9.7L11.7 11L10.4 16L9.1 11L4.1 9.7L9.1 8.4Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" fill="currentColor" fill-opacity="0.18" />
  <path d="M16.8 13.2L17.4 15.2L19.4 15.8L17.4 16.4L16.8 18.4L16.2 16.4L14.2 15.8L16.2 15.2Z" fill="currentColor" />
  <path d="M5.5 4.2L5.9 5.5L7.2 5.9L5.9 6.3L5.5 7.6L5.1 6.3L3.8 5.9L5.1 5.5Z" fill="currentColor" fill-opacity="0.8" />
</svg>
`;

export const CLOSE_SVG = `
<svg class="icon-svg" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M4.5 4.5L13.5 13.5M13.5 4.5L4.5 13.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
</svg>
`;

export const SEND_COMET_SVG = `
<svg class="icon-svg" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M11.8 2.4L12.7 5.8L16.1 6.7L12.7 7.6L11.8 11L10.9 7.6L7.5 6.7L10.9 5.8Z" fill="currentColor" />
  <path d="M8.5 9.8L2.8 15.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
  <path d="M5.6 9.5L2.6 12.5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-opacity="0.58" />
</svg>
`;

export const SHARE_LINK_SVG = `
<svg class="icon-svg" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M7.6 10.4L10.4 7.6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
  <path d="M9.6 11.8L8.1 13.3C6.9 14.5 4.95 14.5 3.75 13.3C2.55 12.1 2.55 10.15 3.75 8.95L5.25 7.45" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
  <path d="M8.4 6.2L9.9 4.7C11.1 3.5 13.05 3.5 14.25 4.7C15.45 5.9 15.45 7.85 14.25 9.05L12.75 10.55" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
</svg>
`;

export const CHECK_STAR_SVG = `
<svg class="icon-svg" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M4.2 9.4L7.4 12.6L13.8 5.6" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" />
</svg>
`;

/** Parisian golden ribbon-bow & celestial star emblem for the Atelier Gift Card. */
export const GIFT_EMBLEM_SVG = `
<svg class="gift-emblem-svg" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <circle cx="22" cy="22" r="20.5" stroke="currentColor" stroke-opacity="0.34" stroke-width="0.9" />
  <circle cx="22" cy="22" r="16.5" stroke="currentColor" stroke-opacity="0.18" stroke-width="0.75" stroke-dasharray="2 3.5" />
  <path
    d="M22 17.5C19.8 13.5 15.8 11.4 13.3 12.8C11.3 13.9 11.2 16.8 13.2 18.2C15.2 19.6 18.9 19 22 18.2C25.1 19 28.8 19.6 30.8 18.2C32.8 16.8 32.7 13.9 30.7 12.8C28.2 11.4 24.2 13.5 22 17.5Z"
    stroke="currentColor"
    stroke-width="1.35"
    stroke-linejoin="round"
  />
  <path d="M22 19.2L23.4 25.1L29.3 26.5L23.4 27.9L22 33.8L20.6 27.9L14.7 26.5L20.6 25.1Z" fill="currentColor" fill-opacity="0.92" />
  <circle cx="22" cy="18.2" r="1.6" fill="#fff9eb" />
</svg>
`;

export const CRYSTAL_BADGE_SVG = `
<svg class="crystal-badge-svg" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <polygon points="7,1 12.5,7 7,13 1.5,7" stroke="currentColor" stroke-width="1.1" fill="currentColor" fill-opacity="0.22" />
  <line x1="7" y1="1.6" x2="7" y2="12.4" stroke="currentColor" stroke-opacity="0.55" stroke-width="0.8" />
</svg>
`;

export const TOAST_STAR_SVG = `
<svg class="icon-svg toast-star-svg" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M8 1.5L9.3 6.7L14.5 8L9.3 9.3L8 14.5L6.7 9.3L1.5 8L6.7 6.7Z" fill="currentColor" />
</svg>
`;

export const WISH_PILL_STAR_SVG = `
<svg class="wish-pill-star" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M6 0.8L6.9 5.1L11.2 6L6.9 6.9L6 11.2L5.1 6.9L0.8 6L5.1 5.1Z" fill="currentColor" />
</svg>
`;

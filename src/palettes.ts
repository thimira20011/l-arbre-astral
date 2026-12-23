import type { PaletteConfig, PaletteId } from './types';

/** Default startup palette for L'Arbre Astral. */
export const DEFAULT_PALETTE_ID: PaletteId = 'royal-jewel';

/**
 * Four curated haute-joaillerie holiday palettes tuned for ACES Filmic tone mapping
 * and selective UnrealBloom glow.
 */
export const PALETTES: Record<PaletteId, PaletteConfig> = {
  'royal-jewel': {
    id: 'royal-jewel',
    name: 'Royal Jewel Gala',
    subtitle: 'Velvet emerald pine, crown jewels & imperial champagne gold',
    swatchColors: ['#0f523a', '#c81d45', '#e5c158'],
    accentHex: '#e5c158',
    foliageColor: 0x0d3b2b,
    foliageSheenColor: 0x2f7d5f,
    ornamentColors: [
      0xc81d45, // Pigeon-blood ruby
      0x1948b8, // Royal sapphire
      0x0f7a53, // Colombian emerald
      0x7b2cbf, // Imperial amethyst
      0xe8b948, // Golden citrine
      0xf3dca0, // Champagne gold
    ],
    ribbonColor: 0xdcb55c,
    lightColors: [
      0xffe3a3, // Warm champagne candlelight
      0xffc864, // Imperial amber gold
      0xfff5dc, // Diamond starlight
      0xff5c82, // Ruby glint
      0x76a9ff, // Sapphire spark
    ],
    crystalColor: 0xffdfa0,
    coreLightColor: 0xffc966,
    skyTop: '#040714',
    skyBottom: '#101b38',
    fogColor: 0x0b1228,
    bloomStrength: 0.62,
  },

  'champagne-rose': {
    id: 'champagne-rose',
    name: 'Champagne & Rose Velvet',
    subtitle: 'Frosted spruce, rose quartz, satin pearl & burgundy couture',
    swatchColors: ['#e8a0ab', '#f3dbb8', '#801a36'],
    accentHex: '#e9b7b0',
    foliageColor: 0x163331,
    foliageSheenColor: 0x7c9e99,
    ornamentColors: [
      0xe8a0ab, // Rose quartz
      0xf3dbb8, // Vintage champagne
      0xf7efe8, // Satin pearl
      0x801a36, // Burgundy velvet
      0xd8968a, // Brushed rose gold
      0xc9a063, // Antique bronze gold
    ],
    ribbonColor: 0xe3a8a0,
    lightColors: [
      0xffe6c7, // Warm couture candlelight
      0xffd1ba, // Rose-gold blush
      0xfff4e8, // Ivory silk spark
      0xffb3c1, // Petal quartz glow
      0xf8c882, // Champagne fizz
    ],
    crystalColor: 0xffd2dc,
    coreLightColor: 0xffb8a8,
    skyTop: '#0c0612',
    skyBottom: '#241129',
    fogColor: 0x190c20,
    bloomStrength: 0.65,
  },

  'aurora-prism': {
    id: 'aurora-prism',
    name: 'Aurora Prism',
    subtitle: 'Silver-frosted midnight spruce, arctic cyan & northern amethyst',
    swatchColors: ['#36e2d5', '#9b5de5', '#dbe9f6'],
    accentHex: '#5ef2df',
    foliageColor: 0x10283d,
    foliageSheenColor: 0x8ecae6,
    ornamentColors: [
      0x36e2d5, // Iridescent cyan
      0x9b5de5, // Northern amethyst
      0xdbe9f6, // Glacial silver
      0xe040fb, // Aurora magenta
      0x4cc9f0, // Glacier sapphire
      0x7efce0, // Mint prism
    ],
    ribbonColor: 0xb8e3f5,
    lightColors: [
      0x64ffea, // Aurora teal
      0xb88cff, // Astral violet
      0xe8f7ff, // Ice diamond
      0xff70e0, // Polar rose
      0x62c4ff, // Arctic cerulean
    ],
    crystalColor: 0x7af7f0,
    coreLightColor: 0x68f0e2,
    skyTop: '#030916',
    skyBottom: '#0b2436',
    fogColor: 0x081929,
    bloomStrength: 0.72,
  },

  'candy-couture': {
    id: 'candy-couture',
    name: 'Candy Couture',
    subtitle: 'Peppermint crimson, turquoise lacquer & gilded gala sparkle',
    swatchColors: ['#e6294f', '#1ac8c2', '#f7b733'],
    accentHex: '#ff6b8b',
    foliageColor: 0x10422e,
    foliageSheenColor: 0x368c64,
    ornamentColors: [
      0xf24162, // Coral ruby
      0xd91438, // Peppermint red
      0x1ac8c2, // Turquoise enamel
      0xf7a828, // Gilded marigold
      0xf0ca5b, // Festive gold
      0xfff3f0, // Spun sugar ivory
    ],
    ribbonColor: 0xe3244b,
    lightColors: [
      0xffe08a, // Golden gala bulb
      0xff5478, // Peppermint coral
      0x48f0e4, // Turquoise shimmer
      0xffb84d, // Marigold glow
      0xfff6e5, // Sugar-crystal white
      0xc77dff, // Festive orchid
    ],
    crystalColor: 0xffc470,
    coreLightColor: 0xffae52,
    skyTop: '#08061a',
    skyBottom: '#1e143b',
    fogColor: 0x140e2b,
    bloomStrength: 0.68,
  },
};

/** Ordered array of all palettes for HUD rendering and iteration. */
export const PALETTE_LIST: PaletteConfig[] = [
  PALETTES['royal-jewel'],
  PALETTES['champagne-rose'],
  PALETTES['aurora-prism'],
  PALETTES['candy-couture'],
];

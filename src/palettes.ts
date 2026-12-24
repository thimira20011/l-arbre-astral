import type { PaletteConfig, PaletteId } from './types';

/** Default startup palette for L'Arbre Astral. */
export const DEFAULT_PALETTE_ID: PaletteId = 'royal-jewel';

/**
 * Five curated haute-joaillerie holiday palettes (including 1 unlockable secret couture
 * edition) tuned for ACES Filmic tone mapping, dark-salon PMREM reflections, and selective
 * HDR UnrealBloom glow.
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
    giftWrapColors: [
      0x9e1634, // gift_1: Pigeon-blood ruby velvet
      0x143580, // gift_2: Royal midnight sapphire velvet
      0x231b38, // gift_3: Imperial plum-obsidian hatbox
      0x0d4f38, // gift_4: Deep Colombian emerald velvet
      0x591c7d, // gift_5: Imperial amethyst velvet
    ],
    giftRibbonColor: 0xf2cf78,
    skyTop: '#040714',
    skyBottom: '#101b38',
    auroraPrimary: '#d9a84e',
    auroraSecondary: '#2c58a8',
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
    giftWrapColors: [
      0x7a1c38, // gift_1: Couture burgundy velvet
      0xb56d7b, // gift_2: Dusty rose-quartz velvet
      0x2d1b28, // gift_3: Velvet plum-noir hatbox
      0x94485c, // gift_4: Mulberry rose velvet
      0x633b4d, // gift_5: Smoked mauve velvet
    ],
    giftRibbonColor: 0xf7e2c4,
    skyTop: '#0c0612',
    skyBottom: '#241129',
    auroraPrimary: '#f0a8b8',
    auroraSecondary: '#7a3568',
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
    giftWrapColors: [
      0x114f66, // gift_1: Arctic glacier teal velvet
      0x3a1f73, // gift_2: Northern amethyst velvet
      0x132440, // gift_3: Midnight fjord sapphire hatbox
      0x14635c, // gift_4: Borealis pine-teal velvet
      0x6e1f78, // gift_5: Aurora magenta-violet velvet
    ],
    giftRibbonColor: 0xe3f2ff,
    skyTop: '#030916',
    skyBottom: '#0b2436',
    auroraPrimary: '#36f0d8',
    auroraSecondary: '#9b5de5',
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
    giftWrapColors: [
      0xb81438, // gift_1: Peppermint crimson velvet
      0x0e7c7b, // gift_2: Turquoise lacquer velvet
      0x2b1a4d, // gift_3: Twilight plum-indigo hatbox
      0xc93055, // gift_4: Coral-berry velvet
      0x9c4e10, // gift_5: Burnished marigold-caramel velvet
    ],
    giftRibbonColor: 0xffe092,
    skyTop: '#08061a',
    skyBottom: '#1e143b',
    auroraPrimary: '#ff6b8b',
    auroraSecondary: '#28d9ce',
    fogColor: 0x140e2b,
    bloomStrength: 0.68,
  },

  'noir-champagne': {
    id: 'noir-champagne',
    name: 'Noir & Champagne Gold',
    subtitle: 'Obsidian Velvet, Spun Gold & Diamond',
    secret: true,
    swatchColors: ['#141620', '#e8c982', '#fff4d6'],
    accentHex: '#e8c982',
    foliageColor: 0x11131d,
    foliageSheenColor: 0xdcb968,
    ornamentColors: [
      0xf0d182, // 24k spun champagne gold
      0xe8edf5, // Mirror platinum diamond
      0xfff4d6, // Luminous warm pearl
      0x8c6838, // Smoked imperial topaz
      0x222638, // Lacquered obsidian noir
      0xd9b05c, // Brushed antique gold
    ],
    ribbonColor: 0xf3d485,
    lightColors: [
      0xfff6e0, // Brilliant diamond white
      0xffe094, // Warm spun champagne
      0xfffaf0, // Starlight ivory
      0xf5c86b, // Candlelight gold
      0xe6eefc, // Cool platinum glint
    ],
    crystalColor: 0xfff2cf,
    coreLightColor: 0xffdfa0,
    giftWrapColors: [
      0x141620, // gift_1: Matte obsidian noir velvet
      0x1f1c24, // gift_2: Smoked charcoal-onyx velvet
      0x10121a, // gift_3: Black-tie lacquer noir hatbox
      0x2c241b, // gift_4: Espresso-bronze velvet
      0x1a1d2b, // gift_5: Midnight slate-noir velvet
    ],
    giftRibbonColor: 0xf7db8e,
    skyTop: '#030408',
    skyBottom: '#14121b',
    auroraPrimary: '#edd08c',
    auroraSecondary: '#6d6580',
    fogColor: 0x0a0a10,
    bloomStrength: 0.66,
  },
};

/**
 * Ordered array of all 5 palettes (HUD hides `secret: true` entries until
 * `secretPaletteUnlocked` is true).
 */
export const PALETTE_LIST: PaletteConfig[] = [
  PALETTES['royal-jewel'],
  PALETTES['champagne-rose'],
  PALETTES['aurora-prism'],
  PALETTES['candy-couture'],
  PALETTES['noir-champagne'],
];

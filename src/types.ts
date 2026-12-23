/**
 * Shared TypeScript contracts for "L'Arbre Astral" (Holiday 2026).
 * Consumed by the 3D scene engine, luxury HUD, celesta audio synthesizer, and entry wiring.
 */

/** Available curated luxury holiday color palettes. */
export type PaletteId =
  | 'royal-jewel'
  | 'champagne-rose'
  | 'aurora-prism'
  | 'candy-couture';

/** Predefined cinematic camera framing presets. */
export type CameraPresetId = 'hero' | 'clockwork' | 'crown' | 'gifts';

/** Atmospheric snowfall intensity levels. */
export type SnowLevel = 'off' | 'gentle' | 'blizzard';

/** Complete visual and lighting specification for a single luxury tree palette. */
export interface PaletteConfig {
  /** Stable identifier matching PaletteId. */
  id: PaletteId;
  /** Editorial display title shown in the HUD. */
  name: string;
  /** Concise poetic subtitle describing the mood and materials. */
  subtitle: string;
  /** Three CSS hex colors rendered as the palette preview swatch trio. */
  swatchColors: [string, string, string];
  /** Primary CSS hex accent color for active HUD highlights and rings. */
  accentHex: string;
  /** Base Three.js hex color for evergreen pine/spruce foliage. */
  foliageColor: number;
  /** Specular/velvet sheen or frost-tip tint for foliage materials. */
  foliageSheenColor: number;
  /** Curated array of Three.js hex colors distributed across glass & metallic ornaments. */
  ornamentColors: number[];
  /** Three.js hex color for the spiraling couture garland ribbon. */
  ribbonColor: number;
  /** Three.js hex color array for twinkling warm/jewel fairy lights. */
  lightColors: number[];
  /** Three.js hex color for the internal astral crystal heart revealed on bloom. */
  crystalColor: number;
  /** Three.js hex color for the inner core point/emissive light. */
  coreLightColor: number;
  /** Upper zenith CSS hex color for the midnight sky gradient. */
  skyTop: string;
  /** Lower horizon CSS hex color for the midnight sky gradient. */
  skyBottom: string;
  /** Three.js hex color for atmospheric distance fog. */
  fogColor: number;
  /** UnrealBloomPass strength tuned specifically for this palette's luminance. */
  bloomStrength: number;
}

/** A visitor wish launched into the tree's astral canopy. */
export interface WishItem {
  /** Unique identifier for persistence and deduplication. */
  id: string;
  /** The user's wish message text. */
  text: string;
  /** Unix epoch timestamp (ms) when the wish was created. */
  createdAt: number;
}

/** Authoritative application state synchronized between HUD, 3D scene, and audio. */
export interface AppState {
  /** Whether the tree's clockwork & crystal interior is bloomed open. */
  bloomOpen: boolean;
  /** Active luxury visual palette. */
  palette: PaletteId;
  /** Currently selected cinematic camera vantage point. */
  cameraPreset: CameraPresetId;
  /** Current snowfall intensity. */
  snowLevel: SnowLevel;
  /** Whether gentle turntable auto-rotation is enabled. */
  autoRotate: boolean;
  /** Whether the looping celesta holiday music box is playing. */
  musicPlaying: boolean;
  /** Global master audio mute toggle. */
  muted: boolean;
  /** Persisted list of visitor wishes orbiting or nested in the tree. */
  wishes: WishItem[];
}

/** Event hooks emitted by the 3D scene engine back to the application coordinator. */
export interface SceneCallbacks {
  /** Reports asset/model loading progress from 0 to 1 with a descriptive status label. */
  onLoadProgress?: (ratio: number, label: string) => void;
  /** Fires once the scene, sculpted models, and initial shaders are ready for display. */
  onReady?: () => void;
  /** Fires when the pointer enters or leaves an interactive ornament. */
  onOrnamentHover?: (hovering: boolean) => void;
  /** Fires when the user clicks an interactive ornament, passing its stable index. */
  onOrnamentClick?: (ornamentIndex: number) => void;
  /** Fires when the tree's bloom state changes (either via UI or direct 3D interaction). */
  onBloomChange?: (open: boolean) => void;
  /** Fires when a launched wish star finishes ascending and settles onto the tree. */
  onWishLanded?: (wish: WishItem) => void;
}

/** Imperative control handle exposed by the Three.js scene controller. */
export interface TreeSceneController {
  /** Smoothly animates the tree open (clockwork & astral core revealed) or closed. */
  setBloom(open: boolean): void;
  /** Toggles the current bloom state and returns the new target boolean state. */
  toggleBloom(): boolean;
  /** Smoothly transitions foliage, ornaments, lights, sky, fog, and bloom to a palette. */
  setPalette(id: PaletteId): void;
  /** Smoothly glides the camera and orbit target to a curated preset framing. */
  setCameraPreset(id: CameraPresetId): void;
  /** Adjusts atmospheric snowfall density and velocity. */
  setSnowLevel(level: SnowLevel): void;
  /** Enables or pauses smooth orbital turntable rotation. */
  setAutoRotate(enabled: boolean): void;
  /** Spawns a shooting-star wish ribbon that ascends and nests in the canopy. */
  launchWish(text: string): WishItem;
  /** Triggers an ascending celebratory shimmer wave across ornaments and fairy lights. */
  triggerSparkleWave(): void;
  /** Returns whether the tree is currently bloomed open. */
  getBloomOpen(): boolean;
  /** Tears down animation loops, event listeners, GPU geometries, and WebGL resources. */
  dispose(): void;
}

/** Imperative handle for the pure Web Audio celesta & music-box synthesizer. */
export interface AudioController {
  /** Lazily initializes and resumes the Web Audio context after a user gesture. */
  unlock(): void;
  /** Plays a crystalline celesta chime mapped to an ornament index. */
  playOrnamentChime(index?: number): void;
  /** Plays the horological clockwork & harp-celesta transition when blooming open or closed. */
  playBloomTransition(opening: boolean): void;
  /** Plays an ascending crystalline starlight glissando when a wish launches. */
  playWishLaunch(): void;
  /** Plays a warm major-9th crystal bell chord when a wish settles onto the tree. */
  playWishLand(): void;
  /** Plays a subtle 3-note crystal shimmer chord when switching color palettes. */
  playPaletteShift(): void;
  /** Starts or stops the serene looping holiday celesta music-box waltz. */
  setMusicBoxPlaying(playing: boolean): void;
  /** Returns whether the looping music box is currently active. */
  isMusicBoxPlaying(): boolean;
  /** Smoothly mutes or unmutes all synthesized audio without pops. */
  setMuted(muted: boolean): void;
  /** Returns whether global audio output is muted. */
  isMuted(): boolean;
  /** Stops all scheduling and closes the underlying Web Audio context. */
  dispose(): void;
}

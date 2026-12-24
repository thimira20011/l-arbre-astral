import type { AudioController, GiftRevealKind } from '../types';

/**
 * Pure Web Audio glassy celesta & crystal music-box synthesizer for "L'Arbre Astral".
 * Zero external audio assets; lazily unlocks on user interaction with master limiting,
 * algorithmic shimmer reverb, stereo ping-pong echo, live horology wind-up tempo control,
 * mechanical ratchet/shutter acoustics, gift-unwrap fanfares, and a looping holiday waltz.
 */

interface NoteOptions {
  /** Start time in AudioContext seconds. */
  time: number;
  /** Peak velocity from 0 to 1. */
  velocity: number;
  /** Decay duration in seconds. */
  duration?: number;
  /** Stereo pan from -1 (left) to +1 (right). */
  pan?: number;
  /** Multiplier for metallic/crystal bell overtones (default 1). */
  brightness?: number;
  /** Target bus ('sfx' | 'music'). */
  bus?: 'sfx' | 'music';
}

interface WaltzStep {
  /** Eighth-note offset inside the 96-step (16-bar 3/4) loop. */
  step: number;
  /** MIDI note numbers struck on this step. */
  notes: number[];
  /** Relative velocity per note or single velocity for all notes on this step. */
  velocity: number | number[];
  /** Optional custom decay duration in seconds. */
  duration?: number;
}

/** Converts a MIDI note number (69 = A4 = 440Hz) to frequency in Hz. */
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Lush festive D-major pentatonic / Lydian sparkle scale (D5 -> E7).
 * Harmonically consonant with the D-major celesta music-box waltz at every bar.
 */
const ORNAMENT_SCALE_MIDI: readonly number[] = [
  74, // D5
  76, // E5
  78, // F#5
  81, // A5
  83, // B5
  86, // D6
  88, // E6
  90, // F#6
  93, // A6
  95, // B6
  98, // D7
  100, // E7
];

/**
 * Original 16-bar holiday celesta music-box waltz in D major (3/4 time, 96 BPM base).
 * Grid resolution: 1 step = 1 eighth note (6 steps per bar, 96 steps total ≈ 30s loop).
 */
const WALTZ_TOTAL_STEPS = 96;
const WALTZ_BPM = 96;
const STEP_SECONDS = 60 / WALTZ_BPM / 2; // 0.3125s per eighth note at 1.0x tempo
const MIN_TEMPO_MULTIPLIER = 1.0;
const MAX_TEMPO_MULTIPLIER = 1.75;

const WALTZ_SCORE: readonly WaltzStep[] = [
  // --- Phrase A (Bars 1-4): Dmaj7 -> Bm9 -> Gmaj7 -> A7sus4 -> A7 ---
  // Bar 1 (0-5): Dmaj7
  { step: 0, notes: [62, 78], velocity: [0.32, 0.56], duration: 2.2 }, // D4 + F#5
  { step: 2, notes: [69, 74], velocity: [0.24, 0.3], duration: 1.5 }, // A4 + D5
  { step: 3, notes: [81], velocity: 0.44, duration: 1.4 }, // A5
  { step: 4, notes: [73, 83], velocity: [0.22, 0.48], duration: 1.7 }, // C#5 + B5

  // Bar 2 (6-11): Bm9
  { step: 6, notes: [59, 81], velocity: [0.3, 0.54], duration: 2.2 }, // B3 + A5
  { step: 8, notes: [66, 74], velocity: [0.22, 0.28], duration: 1.5 }, // F#4 + D5
  { step: 10, notes: [73, 78], velocity: [0.24, 0.45], duration: 1.6 }, // C#5 + F#5

  // Bar 3 (12-17): Gmaj7
  { step: 12, notes: [55, 76], velocity: [0.32, 0.52], duration: 2.2 }, // G3 + E5
  { step: 14, notes: [62, 71], velocity: [0.22, 0.28], duration: 1.4 }, // D4 + B4
  { step: 15, notes: [74], velocity: 0.42, duration: 1.3 }, // D5
  { step: 16, notes: [66, 78], velocity: [0.22, 0.48], duration: 1.7 }, // F#4 + F#5

  // Bar 4 (18-23): A7sus4 -> A7
  { step: 18, notes: [57, 76], velocity: [0.3, 0.5], duration: 2.1 }, // A3 + E5
  { step: 20, notes: [64, 74], velocity: [0.22, 0.28], duration: 1.4 }, // E4 + D5
  { step: 22, notes: [67, 73], velocity: [0.22, 0.38], duration: 1.6 }, // G4 + C#5
  { step: 23, notes: [76], velocity: 0.36, duration: 1.1 }, // E5 pickup

  // --- Phrase B (Bars 5-8): F#m7 -> Bm7 -> Em9 -> A13 ---
  // Bar 5 (24-29): F#m7
  { step: 24, notes: [54, 81], velocity: [0.3, 0.55], duration: 2.2 }, // F#3 + A5
  { step: 26, notes: [64, 69], velocity: [0.22, 0.28], duration: 1.4 }, // E4 + A4
  { step: 27, notes: [83], velocity: 0.46, duration: 1.3 }, // B5
  { step: 28, notes: [73, 85], velocity: [0.22, 0.5], duration: 1.7 }, // C#5 + C#6

  // Bar 6 (30-35): Bm7
  { step: 30, notes: [59, 86], velocity: [0.32, 0.58], duration: 2.3 }, // B3 + D6
  { step: 32, notes: [66, 74], velocity: [0.23, 0.29], duration: 1.4 }, // F#4 + D5
  { step: 34, notes: [71, 81], velocity: [0.22, 0.46], duration: 1.6 }, // B4 + A5

  // Bar 7 (36-41): Em9
  { step: 36, notes: [52, 78], velocity: [0.32, 0.52], duration: 2.2 }, // E3 + F#5
  { step: 38, notes: [59, 67], velocity: [0.22, 0.28], duration: 1.4 }, // B3 + G4
  { step: 39, notes: [76], velocity: 0.42, duration: 1.3 }, // E5
  { step: 40, notes: [71, 74], velocity: [0.24, 0.44], duration: 1.6 }, // B4 + D5

  // Bar 8 (42-47): A13 (glittering turnaround)
  { step: 42, notes: [57, 76], velocity: [0.3, 0.48], duration: 2.0 }, // A3 + E5
  { step: 44, notes: [67, 73], velocity: [0.22, 0.28], duration: 1.4 }, // G4 + C#5
  { step: 45, notes: [78], velocity: 0.4, duration: 1.2 }, // F#5
  { step: 46, notes: [81], velocity: 0.44, duration: 1.3 }, // A5
  { step: 47, notes: [83], velocity: 0.42, duration: 1.2 }, // B5

  // --- Phrase C (Bars 9-12): Gmaj7(#11) -> D/F# -> Em9 -> A7 -> Dmaj9 (Astral Lift) ---
  // Bar 9 (48-53): Gmaj7(#11)
  { step: 48, notes: [55, 86], velocity: [0.34, 0.6], duration: 2.4 }, // G3 + D6
  { step: 50, notes: [62, 71], velocity: [0.23, 0.29], duration: 1.5 }, // D4 + B4
  { step: 51, notes: [85], velocity: 0.46, duration: 1.4 }, // C#6 (Lydian shimmer)
  { step: 52, notes: [66, 83], velocity: [0.22, 0.5], duration: 1.7 }, // F#4 + B5

  // Bar 10 (54-59): D/F#
  { step: 54, notes: [54, 81], velocity: [0.32, 0.54], duration: 2.2 }, // F#3 + A5
  { step: 56, notes: [62, 69], velocity: [0.22, 0.28], duration: 1.5 }, // D4 + A4
  { step: 57, notes: [86], velocity: 0.48, duration: 1.3 }, // D6
  { step: 58, notes: [74, 90], velocity: [0.24, 0.52], duration: 1.8 }, // D5 + F#6 (star twinkle)

  // Bar 11 (60-65): Em9 -> A7
  { step: 60, notes: [52, 88], velocity: [0.32, 0.55], duration: 2.2 }, // E3 + E6
  { step: 62, notes: [62, 67], velocity: [0.22, 0.28], duration: 1.4 }, // D4 + G4
  { step: 63, notes: [86], velocity: 0.46, duration: 1.3 }, // D6
  { step: 64, notes: [57, 85], velocity: [0.28, 0.48], duration: 1.7 }, // A3 + C#6

  // Bar 12 (66-71): Dmaj9
  { step: 66, notes: [62, 86], velocity: [0.32, 0.54], duration: 2.4 }, // D4 + D6
  { step: 68, notes: [69, 76], velocity: [0.22, 0.3], duration: 1.6 }, // A4 + E5
  { step: 70, notes: [78, 81], velocity: [0.24, 0.38], duration: 1.6 }, // F#5 + A5

  // --- Phrase D (Bars 13-16): Bm9 -> Gmaj7 -> Em7 - A9sus4 -> Dmaj9 (Serene Cadence) ---
  // Bar 13 (72-77): Bm9
  { step: 72, notes: [59, 83], velocity: [0.3, 0.52], duration: 2.2 }, // B3 + B5
  { step: 74, notes: [66, 73], velocity: [0.21, 0.27], duration: 1.5 }, // F#4 + C#5
  { step: 75, notes: [81], velocity: 0.44, duration: 1.4 }, // A5
  { step: 76, notes: [74, 78], velocity: [0.22, 0.46], duration: 1.7 }, // D5 + F#5

  // Bar 14 (78-83): Gmaj7
  { step: 78, notes: [55, 76], velocity: [0.3, 0.5], duration: 2.1 }, // G3 + E5
  { step: 80, notes: [62, 71], velocity: [0.21, 0.27], duration: 1.4 }, // D4 + B4
  { step: 82, notes: [66, 74], velocity: [0.22, 0.44], duration: 1.7 }, // F#4 + D5

  // Bar 15 (84-89): Em7 -> A9sus4
  { step: 84, notes: [52, 76], velocity: [0.29, 0.46], duration: 1.9 }, // E3 + E5
  { step: 86, notes: [62, 67], velocity: [0.2, 0.25], duration: 1.4 }, // D4 + G4
  { step: 88, notes: [57, 73, 76], velocity: [0.27, 0.32, 0.42], duration: 1.8 }, // A3 + C#5 + E5

  // Bar 16 (90-95): Dmaj9 peaceful rest
  { step: 90, notes: [50, 62, 74], velocity: [0.28, 0.3, 0.5], duration: 2.7 }, // D3 + D4 + D5
  { step: 92, notes: [69, 76], velocity: [0.2, 0.28], duration: 2.2 }, // A4 + E5
  { step: 94, notes: [78, 86], velocity: [0.22, 0.34], duration: 2.2 }, // F#5 + D6 shimmer tail
];

const WALTZ_BY_STEP = new Map<number, WaltzStep>();
for (const entry of WALTZ_SCORE) {
  WALTZ_BY_STEP.set(entry.step, entry);
}

/** Creates an algorithmic stereo hall impulse response for crystalline shimmer reverb. */
function createCrystalReverbImpulse(
  ctx: AudioContext,
  durationSec = 1.9,
  decay = 2.6,
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let lpState = 0;
    const damp = ch === 0 ? 0.24 : 0.22; // Slightly asymmetrical stereo tail

    for (let i = 0; i < length; i += 1) {
      const t = i / length;
      // Smooth onset over first 18ms so reverb blooms behind the attack
      const onset = Math.min(1, i / (sampleRate * 0.018));
      const envelope = onset * Math.pow(1 - t, decay);
      const white = Math.random() * 2 - 1;
      // Gentle one-pole lowpass so the tail stays velvety, never hissy
      lpState = lpState + damp * (white - lpState);
      data[i] = lpState * envelope;
    }
  }

  return buffer;
}

/** Creates a short white-noise buffer reused for horology ticks, ratchet clicks & shimmer sweeps. */
function createNoiseBuffer(ctx: AudioContext, durationSec = 0.8): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Instantiates the pure Web Audio celesta & holiday music-box controller.
 */
export function createAudioController(): AudioController {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let sfxBus: GainNode | null = null;
  let musicBus: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;

  let muted = false;
  let musicPlaying = false;
  let userUnlocked = false;
  let disposed = false;

  // Music-box lookahead scheduler state & live horology tempo smoothing
  let schedulerTimer: number | null = null;
  let nextStepIndex = 0;
  let nextStepTime = 0;
  let targetTempoMultiplier = 1.0;
  let currentTempoMultiplier = 1.0;

  // Fallback counter when ornament chime is invoked without an explicit index
  let autoChimeCursor = 0;

  function ensureContext(): AudioContext | null {
    if (disposed) return null;
    if (ctx) return ctx;
    if (typeof window === 'undefined') return null;

    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioCtxCtor) return null;

    try {
      ctx = new AudioCtxCtor();

      // Master dynamics protection so dense arpeggios + chords never clip
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.004, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(muted ? 0 : 0.88, ctx.currentTime);

      sfxBus = ctx.createGain();
      sfxBus.gain.setValueAtTime(0.9, ctx.currentTime);

      musicBus = ctx.createGain();
      musicBus.gain.setValueAtTime(0.62, ctx.currentTime);

      // Dry path
      const dryGain = ctx.createGain();
      dryGain.gain.setValueAtTime(0.84, ctx.currentTime);
      sfxBus.connect(dryGain);
      musicBus.connect(dryGain);
      dryGain.connect(compressor);

      // Lush stereo shimmer reverb send
      const convolver = ctx.createConvolver();
      convolver.buffer = createCrystalReverbImpulse(ctx, 1.95, 2.5);
      const reverbFilter = ctx.createBiquadFilter();
      reverbFilter.type = 'lowpass';
      reverbFilter.frequency.setValueAtTime(5200, ctx.currentTime);
      const reverbGain = ctx.createGain();
      reverbGain.gain.setValueAtTime(0.32, ctx.currentTime);

      sfxBus.connect(convolver);
      musicBus.connect(convolver);
      convolver.connect(reverbFilter);
      reverbFilter.connect(reverbGain);
      reverbGain.connect(compressor);

      // Subtle stereo ping-pong crystal delay
      const delayLeft = ctx.createDelay(1.0);
      delayLeft.delayTime.setValueAtTime(0.215, ctx.currentTime);
      const delayRight = ctx.createDelay(1.0);
      delayRight.delayTime.setValueAtTime(0.32, ctx.currentTime);

      const delayFilterL = ctx.createBiquadFilter();
      delayFilterL.type = 'lowpass';
      delayFilterL.frequency.setValueAtTime(3400, ctx.currentTime);

      const delayFilterR = ctx.createBiquadFilter();
      delayFilterR.type = 'lowpass';
      delayFilterR.frequency.setValueAtTime(3100, ctx.currentTime);

      const fbL = ctx.createGain();
      fbL.gain.setValueAtTime(0.24, ctx.currentTime);
      const fbR = ctx.createGain();
      fbR.gain.setValueAtTime(0.22, ctx.currentTime);

      const panL = ctx.createStereoPanner();
      panL.pan.setValueAtTime(-0.58, ctx.currentTime);
      const panR = ctx.createStereoPanner();
      panR.pan.setValueAtTime(0.58, ctx.currentTime);

      const delayReturn = ctx.createGain();
      delayReturn.gain.setValueAtTime(0.18, ctx.currentTime);

      sfxBus.connect(delayLeft);
      musicBus.connect(delayRight);

      delayLeft.connect(delayFilterL);
      delayFilterL.connect(panL);
      panL.connect(delayReturn);
      delayFilterL.connect(fbL);
      fbL.connect(delayRight);

      delayRight.connect(delayFilterR);
      delayFilterR.connect(panR);
      panR.connect(delayReturn);
      delayFilterR.connect(fbR);
      fbR.connect(delayLeft);

      delayReturn.connect(compressor);

      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      noiseBuffer = createNoiseBuffer(ctx, 0.8);
    } catch {
      ctx = null;
      return null;
    }

    return ctx;
  }

  function resumeIfNeeded(audioCtx: AudioContext): void {
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {
        // Autoplay restriction until next user interaction; safely ignored.
      });
    }
  }

  /**
   * Returns a resumed AudioContext only after an explicit user-gesture `unlock()`,
   * preventing browser autoplay console warnings during programmatic startup sequences.
   */
  function getPlayableContext(): AudioContext | null {
    if (!userUnlocked || muted || disposed) return null;
    const audioCtx = ensureContext();
    if (!audioCtx) return null;
    resumeIfNeeded(audioCtx);
    return audioCtx;
  }

  /**
   * Triggers a single glassy celesta / crystal music-box note with:
   * - pure sine fundamental
   * - warm 2nd harmonic
   * - struck-bar / crystal bell overtone ratios (2.756x & 5.404x)
   * - delicate mallet tine onset transient
   */
  function triggerCelestaNote(midi: number, opts: NoteOptions): void {
    const audioCtx = ensureContext();
    if (!audioCtx || !sfxBus || !musicBus) return;

    const targetBus = opts.bus === 'music' ? musicBus : sfxBus;
    const freq = midiToFreq(midi);
    const t0 = Math.max(opts.time, audioCtx.currentTime + 0.002);
    const vel = Math.max(0.01, Math.min(1, opts.velocity));
    const brightness = opts.brightness ?? 1;

    // Higher notes decay naturally faster like physical celesta steel plates
    const pitchScale = Math.max(0.55, Math.min(1.35, 1.15 - (midi - 68) * 0.016));
    const decay = (opts.duration ?? 1.65) * pitchScale;
    const stopTime = t0 + decay + 0.08;

    const voiceGain = audioCtx.createGain();
    voiceGain.gain.setValueAtTime(1, t0);

    const panner = audioCtx.createStereoPanner();
    const defaultPan = Math.max(-0.55, Math.min(0.55, (midi - 74) * 0.025));
    panner.pan.setValueAtTime(opts.pan ?? defaultPan, t0);

    voiceGain.connect(panner);
    panner.connect(targetBus);

    // 1. Fundamental sine (warm singing celesta core)
    const osc1 = audioCtx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t0);
    // Tiny micro-shimmer detune for organic warmth
    osc1.detune.setValueAtTime((Math.random() - 0.5) * 4, t0);

    const g1 = audioCtx.createGain();
    g1.gain.setValueAtTime(0.0001, t0);
    g1.gain.linearRampToValueAtTime(vel * 0.24, t0 + 0.004);
    g1.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);

    osc1.connect(g1);
    g1.connect(voiceGain);
    osc1.start(t0);
    osc1.stop(stopTime);

    // 2. 2nd harmonic (velvety body)
    const osc2 = audioCtx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, t0);

    const g2 = audioCtx.createGain();
    g2.gain.setValueAtTime(0.0001, t0);
    g2.gain.linearRampToValueAtTime(vel * 0.068 * brightness, t0 + 0.003);
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + decay * 0.55);

    osc2.connect(g2);
    g2.connect(voiceGain);
    osc2.start(t0);
    osc2.stop(t0 + decay * 0.6 + 0.04);

    // 3. Bell/bar overtone (2.756x — signature celesta & glass-harp ping)
    if (freq * 2.756 < 16000) {
      const osc3 = audioCtx.createOscillator();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(freq * 2.756, t0);

      const g3 = audioCtx.createGain();
      g3.gain.setValueAtTime(0.0001, t0);
      g3.gain.linearRampToValueAtTime(vel * 0.032 * brightness, t0 + 0.0025);
      g3.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.42, decay * 0.28));

      osc3.connect(g3);
      g3.connect(voiceGain);
      osc3.start(t0);
      osc3.stop(t0 + Math.min(0.46, decay * 0.32));
    }

    // 4. Crystal sparkle harmonic (5.404x — faint airy glass glint on attack)
    if (freq * 5.404 < 17500) {
      const osc4 = audioCtx.createOscillator();
      osc4.type = 'sine';
      osc4.frequency.setValueAtTime(freq * 5.404, t0);

      const g4 = audioCtx.createGain();
      g4.gain.setValueAtTime(0.0001, t0);
      g4.gain.linearRampToValueAtTime(vel * 0.014 * brightness, t0 + 0.002);
      g4.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);

      osc4.connect(g4);
      g4.connect(voiceGain);
      osc4.start(t0);
      osc4.stop(t0 + 0.16);
    }

    // 5. Delicate mallet / tine transient (triangle ping at 4x)
    if (freq * 4 < 16500) {
      const transientOsc = audioCtx.createOscillator();
      transientOsc.type = 'triangle';
      transientOsc.frequency.setValueAtTime(freq * 4, t0);

      const gT = audioCtx.createGain();
      gT.gain.setValueAtTime(0.0001, t0);
      gT.gain.linearRampToValueAtTime(vel * 0.018 * brightness, t0 + 0.0015);
      gT.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.032);

      transientOsc.connect(gT);
      gT.connect(voiceGain);
      transientOsc.start(t0);
      transientOsc.stop(t0 + 0.04);
    }

    osc1.onended = () => {
      voiceGain.disconnect();
      panner.disconnect();
    };
  }

  /** Synthesizes a refined horological watch-escapement micro-tick. */
  function triggerClockworkTick(time: number, freqHz: number, gainPeak: number, pan: number): void {
    const audioCtx = ensureContext();
    if (!audioCtx || !sfxBus || !noiseBuffer) return;

    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;

    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freqHz, time);
    bp.Q.setValueAtTime(7.5, time);

    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gainPeak, time + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.022);

    const panner = audioCtx.createStereoPanner();
    panner.pan.setValueAtTime(pan, time);

    src.connect(bp);
    bp.connect(g);
    g.connect(panner);
    panner.connect(sfxBus);

    src.start(time, Math.random() * 0.3, 0.03);
    src.onended = () => {
      src.disconnect();
      bp.disconnect();
      g.disconnect();
      panner.disconnect();
    };
  }

  /** Synthesizes a soft airy shimmer sweep used for wish launches, bloom swells & satin unwrapping. */
  function triggerAiryShimmer(
    time: number,
    startFreq: number,
    endFreq: number,
    duration: number,
    gainPeak: number,
  ): void {
    const audioCtx = ensureContext();
    if (!audioCtx || !sfxBus || !noiseBuffer) return;

    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(3.2, time);
    bp.frequency.setValueAtTime(startFreq, time);
    bp.frequency.exponentialRampToValueAtTime(endFreq, time + duration);

    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gainPeak, time + duration * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    src.connect(bp);
    bp.connect(g);
    g.connect(sfxBus);

    src.start(time);
    src.stop(time + duration + 0.02);
    src.onended = () => {
      src.disconnect();
      bp.disconnect();
      g.disconnect();
    };
  }

  /** Synthesizes a single mechanical leaf-shutter blade transient (click + subtle damped body). */
  function triggerShutterBlade(
    time: number,
    noiseFreqHz: number,
    bodyStartHz: number,
    bodyEndHz: number,
    gainScale: number,
    pan: number,
  ): void {
    const audioCtx = ensureContext();
    if (!audioCtx || !sfxBus || !noiseBuffer) return;

    const panner = audioCtx.createStereoPanner();
    panner.pan.setValueAtTime(pan, time);
    panner.connect(sfxBus);

    // 1. Crisp metallic blade snap
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;

    const hp = audioCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1800, time);

    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(noiseFreqHz, time);
    bp.Q.setValueAtTime(2.6, time);

    const noiseGain = audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, time);
    noiseGain.gain.linearRampToValueAtTime(0.095 * gainScale, time + 0.0012);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.015);

    noise.connect(hp);
    hp.connect(bp);
    bp.connect(noiseGain);
    noiseGain.connect(panner);
    noise.start(time, Math.random() * 0.25, 0.022);

    // 2. Refined brass-body damped mechanical thump
    const bodyOsc = audioCtx.createOscillator();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(bodyStartHz, time);
    bodyOsc.frequency.exponentialRampToValueAtTime(bodyEndHz, time + 0.016);

    const bodyGain = audioCtx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, time);
    bodyGain.gain.linearRampToValueAtTime(0.055 * gainScale, time + 0.0015);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.019);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(panner);
    bodyOsc.start(time);
    bodyOsc.stop(time + 0.025);

    bodyOsc.onended = () => {
      noise.disconnect();
      hp.disconnect();
      bp.disconnect();
      noiseGain.disconnect();
      bodyOsc.disconnect();
      bodyGain.disconnect();
      panner.disconnect();
    };
  }

  function scheduleMusicBoxAhead(): void {
    if (!musicPlaying || !ctx || ctx.state !== 'running') return;

    // Catch up smoothly if audio resumed after a background tab pause
    if (nextStepTime < ctx.currentTime - 0.15) {
      nextStepTime = ctx.currentTime + 0.04;
    }

    const lookaheadSec = 0.2;
    while (nextStepTime < ctx.currentTime + lookaheadSec) {
      // Smoothly slew tempo multiplier toward target so winding feels mechanical & organic
      currentTempoMultiplier += (targetTempoMultiplier - currentTempoMultiplier) * 0.28;
      if (Math.abs(targetTempoMultiplier - currentTempoMultiplier) < 0.003) {
        currentTempoMultiplier = targetTempoMultiplier;
      }

      const entry = WALTZ_BY_STEP.get(nextStepIndex);
      if (entry) {
        const beatInBar = nextStepIndex % 6;
        // Subtle natural waltz phrasing (warm beat 1, tender beats 2 & 3)
        const phraseScale = beatInBar === 0 ? 1.0 : beatInBar === 2 || beatInBar === 4 ? 0.92 : 0.88;
        const durationScale = 1 / Math.sqrt(currentTempoMultiplier);

        entry.notes.forEach((midi, idx) => {
          const baseVel = Array.isArray(entry.velocity)
            ? (entry.velocity[idx] ?? 0.35)
            : entry.velocity;
          // Gentle organic velocity & micro-timing nuance
          const humanVel = baseVel * phraseScale * (0.94 + Math.random() * 0.12);
          const microRubato = (Math.random() - 0.5) * 0.01 + idx * 0.008;

          triggerCelestaNote(midi, {
            time: nextStepTime + microRubato,
            velocity: humanVel,
            duration: (entry.duration ?? 1.75) * durationScale,
            brightness: midi >= 78 ? 1.05 : 0.85,
            bus: 'music',
          });
        });
      }

      nextStepTime += STEP_SECONDS / currentTempoMultiplier;
      nextStepIndex = (nextStepIndex + 1) % WALTZ_TOTAL_STEPS;
    }
  }

  function startScheduler(): void {
    if (schedulerTimer !== null || !ctx) return;
    nextStepTime = ctx.currentTime + 0.06;
    scheduleMusicBoxAhead();
    schedulerTimer = window.setInterval(scheduleMusicBoxAhead, 60);
  }

  function stopScheduler(): void {
    if (schedulerTimer !== null) {
      window.clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
  }

  const controller: AudioController = {
    unlock(): void {
      if (disposed) return;
      userUnlocked = true;
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      resumeIfNeeded(audioCtx);

      if (musicPlaying && schedulerTimer === null) {
        if (audioCtx.state === 'running') {
          startScheduler();
        } else {
          const onStateChange = () => {
            if (musicPlaying && !disposed && audioCtx.state === 'running') {
              startScheduler();
              audioCtx.removeEventListener('statechange', onStateChange);
            }
          };
          audioCtx.addEventListener('statechange', onStateChange);
        }
      }
    },

    playOrnamentChime(index?: number): void {
      const audioCtx = getPlayableContext();
      if (!audioCtx) return;

      const idx =
        typeof index === 'number' && Number.isFinite(index)
          ? Math.abs(Math.floor(index)) % ORNAMENT_SCALE_MIDI.length
          : autoChimeCursor++ % ORNAMENT_SCALE_MIDI.length;

      const baseMidi = ORNAMENT_SCALE_MIDI[idx];
      const now = audioCtx.currentTime + 0.005;
      const pan = ((idx / (ORNAMENT_SCALE_MIDI.length - 1)) * 2 - 1) * 0.45;

      // Primary sparkling glass celesta chime
      triggerCelestaNote(baseMidi, {
        time: now,
        velocity: 0.72,
        duration: 1.9,
        pan,
        brightness: 1.18,
      });

      // Delicate harmonic overtone grace sparkle (+12 or +7 semitones)
      const sparkleMidi = baseMidi <= 88 ? baseMidi + 12 : baseMidi + 7;
      triggerCelestaNote(sparkleMidi, {
        time: now + 0.065,
        velocity: 0.28,
        duration: 1.35,
        pan: -pan * 0.6,
        brightness: 1.3,
      });
    },

    playBloomTransition(opening: boolean): void {
      const audioCtx = getPlayableContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime + 0.01;

      if (opening) {
        // Refined Swiss watch-winding escapement clicks accelerating into bloom
        const tickCount = 9;
        let offset = 0;
        for (let i = 0; i < tickCount; i += 1) {
          const progress = i / (tickCount - 1);
          const freq = 2600 + progress * 2200;
          const pan = -0.35 + progress * 0.7;
          triggerClockworkTick(now + offset, freq, 0.045 + progress * 0.025, pan);
          offset += 0.056 - progress * 0.024;
        }

        // Soft luminous crystalline air swell
        triggerAiryShimmer(now + 0.06, 680, 3400, 0.95, 0.028);

        // Ascending golden harp-celesta arpeggio across Dmaj9(#11)
        const openNotes = [62, 69, 76, 78, 81, 85, 88, 90, 93, 98];
        openNotes.forEach((midi, i) => {
          const progress = i / (openNotes.length - 1);
          triggerCelestaNote(midi, {
            time: now + 0.09 + i * 0.072,
            velocity: 0.42 + progress * 0.24,
            duration: 2.35,
            pan: -0.55 + progress * 1.1,
            brightness: 1.05 + progress * 0.25,
          });
        });
      } else {
        // Gentle settling escapement clicks
        triggerClockworkTick(now, 3800, 0.04, 0.2);
        triggerClockworkTick(now + 0.07, 3100, 0.036, 0.0);
        triggerClockworkTick(now + 0.16, 2400, 0.032, -0.2);

        // Warm descending music-box cadence resolving home to D major
        const closeNotes = [86, 83, 81, 78, 76, 74];
        closeNotes.forEach((midi, i) => {
          const progress = i / (closeNotes.length - 1);
          triggerCelestaNote(midi, {
            time: now + 0.05 + i * 0.088,
            velocity: 0.5 - progress * 0.1,
            duration: 1.9,
            pan: 0.45 - progress * 0.9,
            brightness: 0.95,
          });
        });

        // Peaceful resolving chord (D4 + A4 + F#5)
        const resolveTime = now + 0.05 + closeNotes.length * 0.088 + 0.04;
        [62, 69, 78].forEach((midi, idx) => {
          triggerCelestaNote(midi, {
            time: resolveTime + idx * 0.022,
            velocity: 0.34,
            duration: 2.4,
            pan: (idx - 1) * 0.22,
            brightness: 0.85,
          });
        });
      }
    },

    playWishLaunch(): void {
      const audioCtx = getPlayableContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime + 0.008;

      // Subtle ascending starlight breath
      triggerAiryShimmer(now, 900, 4600, 0.6, 0.032);

      // Shimmering upward crystalline glissando
      const glissNotes = [78, 81, 83, 86, 88, 90, 93, 95, 98, 102];
      glissNotes.forEach((midi, i) => {
        const progress = i / (glissNotes.length - 1);
        triggerCelestaNote(midi, {
          time: now + i * 0.038,
          velocity: 0.34 + progress * 0.28,
          duration: 1.55,
          pan: -0.4 + progress * 0.8,
          brightness: 1.25,
        });
      });
    },

    playWishLand(): void {
      const audioCtx = getPlayableContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime + 0.008;

      // Glowing D major-9th crystal bell chord (D5, F#5, A5, C#6, E6, A6)
      const chordNotes = [74, 78, 81, 85, 88, 93];
      chordNotes.forEach((midi, i) => {
        const spread = i / (chordNotes.length - 1);
        triggerCelestaNote(midi, {
          time: now + i * 0.024,
          velocity: i === 0 ? 0.56 : 0.44 - spread * 0.08,
          duration: 2.75,
          pan: -0.45 + spread * 0.9,
          brightness: 1.18,
        });
      });

      // Delayed starlight crowning twinkle (D7)
      triggerCelestaNote(98, {
        time: now + 0.16,
        velocity: 0.36,
        duration: 2.1,
        pan: 0.15,
        brightness: 1.35,
      });
    },

    playPaletteShift(): void {
      const audioCtx = getPlayableContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime + 0.006;
      const shimmerTriad = [78, 81, 88]; // F#5, A5, E6 airy crystal shimmer

      shimmerTriad.forEach((midi, i) => {
        triggerCelestaNote(midi, {
          time: now + i * 0.052,
          velocity: 0.38 - i * 0.03,
          duration: 1.65,
          pan: (i - 1) * 0.34,
          brightness: 1.15,
        });
      });
    },

    playWindUpClick(tension = 0): void {
      const audioCtx = getPlayableContext();
      if (!audioCtx || !sfxBus || !noiseBuffer) return;

      const t = Math.max(0, Math.min(1, Number.isFinite(tension) ? tension : 0));
      const now = audioCtx.currentTime + 0.002;
      const pan = 0.22 + (Math.random() - 0.5) * 0.08;

      const panner = audioCtx.createStereoPanner();
      panner.pan.setValueAtTime(pan, now);
      panner.connect(sfxBus);

      // 1. Crisp Swiss steel ratchet pawl burst (high-passed short metallic noise)
      const noise = audioCtx.createBufferSource();
      noise.buffer = noiseBuffer;

      const hp = audioCtx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2600 + t * 1400, now);

      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(4200 + t * 1700, now);
      bp.Q.setValueAtTime(3.6, now);

      const noiseGain = audioCtx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(0.085 + t * 0.04, now + 0.0012);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);

      noise.connect(hp);
      hp.connect(bp);
      bp.connect(noiseGain);
      noiseGain.connect(panner);
      noise.start(now, Math.random() * 0.35, 0.022);

      // 2. Tight pitched escapement ping (2.4kHz -> 3.8kHz scaling cleanly with tension)
      const pingFreq = 2400 + t * 1400;
      const pingOsc = audioCtx.createOscillator();
      pingOsc.type = 'triangle';
      pingOsc.frequency.setValueAtTime(pingFreq, now);
      pingOsc.frequency.exponentialRampToValueAtTime(pingFreq * 0.92, now + 0.026);

      const pingGain = audioCtx.createGain();
      pingGain.gain.setValueAtTime(0.0001, now);
      pingGain.gain.linearRampToValueAtTime(0.048 + t * 0.028, now + 0.0012);
      pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

      // Subtle metallic crown overtone at 1.48x
      const overtoneOsc = audioCtx.createOscillator();
      overtoneOsc.type = 'sine';
      overtoneOsc.frequency.setValueAtTime(pingFreq * 1.48, now);

      const overtoneGain = audioCtx.createGain();
      overtoneGain.gain.setValueAtTime(0.0001, now);
      overtoneGain.gain.linearRampToValueAtTime(0.022 + t * 0.014, now + 0.001);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

      pingOsc.connect(pingGain);
      pingGain.connect(panner);
      overtoneOsc.connect(overtoneGain);
      overtoneGain.connect(panner);

      pingOsc.start(now);
      pingOsc.stop(now + 0.032);
      overtoneOsc.start(now);
      overtoneOsc.stop(now + 0.024);

      pingOsc.onended = () => {
        noise.disconnect();
        hp.disconnect();
        bp.disconnect();
        noiseGain.disconnect();
        pingOsc.disconnect();
        pingGain.disconnect();
        overtoneOsc.disconnect();
        overtoneGain.disconnect();
        panner.disconnect();
      };
    },

    setTempoMultiplier(multiplier: number): void {
      const safe = Number.isFinite(multiplier) ? multiplier : 1.0;
      targetTempoMultiplier = Math.max(
        MIN_TEMPO_MULTIPLIER,
        Math.min(MAX_TEMPO_MULTIPLIER, safe),
      );

      // Respond snappily when winding speeds up a currently playing waltz
      if (musicPlaying && ctx && ctx.state === 'running') {
        const maxWait = STEP_SECONDS / targetTempoMultiplier;
        if (nextStepTime > ctx.currentTime + maxWait) {
          nextStepTime = ctx.currentTime + maxWait * 0.5;
        }
      }
    },

    playGiftUnwrap(kind: GiftRevealKind): void {
      const audioCtx = getPlayableContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime + 0.008;

      // Silky satin ribbon pull rustle
      triggerAiryShimmer(now, 1800, 5200, 0.24, 0.026);

      switch (kind) {
        case 'secret-palette': {
          // Grand imperial golden fanfare chord across Dmaj9(#11)
          const fanfare = [62, 69, 78, 81, 85, 88, 92, 93, 98];
          fanfare.forEach((midi, i) => {
            const p = i / (fanfare.length - 1);
            triggerCelestaNote(midi, {
              time: now + 0.06 + i * 0.048,
              velocity: 0.44 + p * 0.22,
              duration: 2.8,
              pan: -0.58 + p * 1.16,
              brightness: 1.18 + p * 0.22,
            });
          });
          // Crowning diamond shimmer chord
          [74, 81, 88, 98].forEach((midi, idx) => {
            triggerCelestaNote(midi, {
              time: now + 0.56 + idx * 0.018,
              velocity: 0.46 - idx * 0.04,
              duration: 3.0,
              pan: (idx - 1.5) * 0.26,
              brightness: 1.32,
            });
          });
          break;
        }

        case 'crystal-finish': {
          // Crystalline diamond-frost sparkle arpeggio
          const crystalNotes = [81, 85, 88, 90, 93, 95, 98, 102];
          crystalNotes.forEach((midi, i) => {
            const p = i / (crystalNotes.length - 1);
            triggerCelestaNote(midi, {
              time: now + 0.05 + i * 0.046,
              velocity: 0.42 + (1 - Math.abs(p - 0.6)) * 0.2,
              duration: 2.1,
              pan: (i % 2 === 0 ? -1 : 1) * (0.2 + p * 0.35),
              brightness: 1.42,
            });
          });
          break;
        }

        case 'encore': {
          // Playful celebratory music-box waltz flourish
          const encoreSteps: Array<{ midi: number; at: number; vel: number }> = [
            { midi: 81, at: 0.06, vel: 0.52 }, // A5
            { midi: 83, at: 0.14, vel: 0.48 }, // B5
            { midi: 86, at: 0.22, vel: 0.58 }, // D6
            { midi: 90, at: 0.31, vel: 0.62 }, // F#6
            { midi: 88, at: 0.41, vel: 0.5 }, // E6
            { midi: 86, at: 0.5, vel: 0.54 }, // D6
            { midi: 93, at: 0.61, vel: 0.64 }, // A6 sparkle finale
            { midi: 74, at: 0.61, vel: 0.42 }, // D5 warm anchor
          ];
          encoreSteps.forEach((n, i) => {
            triggerCelestaNote(n.midi, {
              time: now + n.at,
              velocity: n.vel,
              duration: i >= 6 ? 2.4 : 1.45,
              pan: -0.35 + (i / (encoreSteps.length - 1)) * 0.7,
              brightness: 1.24,
            });
          });
          break;
        }

        case 'horology': {
          // Precision watch-chime escapement ticks + resonant horological bell triad
          triggerClockworkTick(now + 0.03, 3000, 0.045, -0.22);
          triggerClockworkTick(now + 0.085, 3600, 0.05, 0.0);
          triggerClockworkTick(now + 0.14, 4200, 0.045, 0.22);

          const horologyChord = [62, 74, 81, 90]; // D4, D5, A5, F#6
          horologyChord.forEach((midi, i) => {
            triggerCelestaNote(midi, {
              time: now + 0.18 + i * 0.045,
              velocity: 0.48 - i * 0.03,
              duration: 2.5,
              pan: (i - 1.5) * 0.24,
              brightness: 1.15,
            });
          });
          break;
        }

        case 'note':
        default: {
          // Warm intimate rolled major-7th bell triad
          const noteChord = [74, 78, 85, 88]; // D5, F#5, C#6, E6
          noteChord.forEach((midi, i) => {
            triggerCelestaNote(midi, {
              time: now + 0.07 + i * 0.06,
              velocity: 0.46 - i * 0.03,
              duration: 2.4,
              pan: -0.3 + i * 0.2,
              brightness: 1.08,
            });
          });
          break;
        }
      }
    },

    playShutterClick(): void {
      const audioCtx = getPlayableContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime + 0.004;

      // Leica-style two-curtain mechanical leaf shutter click
      triggerShutterBlade(now, 3200, 230, 96, 1.0, -0.1);
      triggerShutterBlade(now + 0.048, 4300, 310, 140, 0.72, 0.1);

      // Whisper-quiet starlight confirmation glint
      triggerCelestaNote(98, {
        time: now + 0.075,
        velocity: 0.14,
        duration: 0.7,
        pan: 0,
        brightness: 1.25,
      });
    },

    setMusicBoxPlaying(playing: boolean): void {
      musicPlaying = playing;
      if (disposed) return;

      if (playing) {
        if (!userUnlocked) return;
        const audioCtx = ensureContext();
        if (!audioCtx) return;
        resumeIfNeeded(audioCtx);

        if (audioCtx.state === 'running') {
          startScheduler();
        } else {
          // Automatically begin scheduling the moment the browser unlocks audio
          const onStateChange = () => {
            if (musicPlaying && !disposed && audioCtx.state === 'running') {
              startScheduler();
              audioCtx.removeEventListener('statechange', onStateChange);
            }
          };
          audioCtx.addEventListener('statechange', onStateChange);
        }
      } else {
        stopScheduler();
      }
    },

    isMusicBoxPlaying(): boolean {
      return musicPlaying;
    },

    setMuted(nextMuted: boolean): void {
      muted = nextMuted;
      if (ctx && masterGain) {
        const target = muted ? 0 : 0.88;
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.035);
      }
    },

    isMuted(): boolean {
      return muted;
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      musicPlaying = false;
      stopScheduler();

      if (ctx) {
        const closing = ctx;
        ctx = null;
        masterGain = null;
        sfxBus = null;
        musicBus = null;
        noiseBuffer = null;
        void closing.close().catch(() => {
          // Ignore close errors if context was already closed.
        });
      }
    },
  };

  return controller;
}

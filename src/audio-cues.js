// The "recipe" for each sound: layered from audio-synth.js's tone (oscillator) and noise.
// A recipe only decides how to make the sound; when to play it, how loud, and how much to randomize the pitch is decided by audio.js when it hears an event.

import { lookRandom } from './util.js';
import { tone, noise } from './audio-synth.js';

// All computed from the data the event carries: strength is the force (0-1.2), size is the fruit size.
// Goal: every sound has at least half its energy above 250 Hz (small speaker test): a bass-only thump is silent on laptops and phones,
// so the low note always gets a higher "click" or a short burst of noise.

// hit: a lower thump + a higher pop + a short burst of noise. The bigger the strength, the louder.
export function hit(strength, p) {
  const v = Math.min(1, strength);
  tone('sine', 170 * p, 48, 0.11, 0.07 * v); // the low note is only the "base" (shipped: .42); measurements showed 92% of its energy was below 250 Hz, which small speakers barely play
  tone('triangle', 600 * p, 220, 0.07, 0.32 * v);
  noise(0.05, 0.5 * Math.min(1.2, strength), 'bandpass', 1900 * p, 900, 1.2, 0, lookRandom(0, 1));
}

// crit: two high square waves
export function crit() {
  tone('square', 1320, 1760, 0.07, 0.2);
  tone('square', 1980, 2640, 0.09, 0.14, 0.02);
}

// the smash "pop": a clean little note at pitch freq (audio.js decides what freq is)
export function pop(freq) {
  tone('triangle', freq, freq * 1.5, 0.09, 0.32);
  tone('sine', freq * 2, freq * 2, 0.05, 0.12);
}

// juice splatter: a burst of noise sweeping downward; big fruit (the boss) get an extra low thud
export function splat(size) {
  noise(0.14 + size * 0.05, 0.3 + Math.min(0.3, size * 0.08), 'lowpass', 3500, 500, 2, 0, lookRandom(0, 1));
  if (size > 1.8) {
    tone('sine', 110, 40, 0.25, 0.1); // turned down the same way (shipped: .36)
    tone('triangle', 480, 160, 0.14, 0.3);
  }
}

// ball ignites: a "whoosh" rushing upward
export function ignite() {
  noise(0.35, 0.3, 'bandpass', 700, 5000, 1.5, 0, lookRandom(0, 1));
  tone('triangle', 400, 1200, 0.25, 0.2);
}

// the dull thud of hitting a wall
export function wall() {
  tone('sine', 130, 60, 0.09, 0.08);
  tone('triangle', 420, 240, 0.07, 0.3);
  noise(0.05, 0.4, 'bandpass', 1400, 700);
}

// bitten: a falling sawtooth + low-pass noise, so you hear the "pain" right away
export function hurt() {
  tone('sawtooth', 420, 70, 0.35, 0.4);
  noise(0.25, 0.4, 'lowpass', 1800, 200);
}

// gem pickup (XP): one short high note; audio.js decides its pitch
export function pick(freq) {
  tone('triangle', freq, freq, 0.06, 0.2);
}

// heart pickup: two gentle sine waves
export function heart() {
  tone('sine', 660, 660, 0.12, 0.28);
  tone('sine', 990, 990, 0.2, 0.28, 0.1);
}

// level up: five notes climbing, ending with a sprinkle of bright noise
export function level() {
  [523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, 0.22, 0.3, i * 0.07));
  noise(0.5, 0.1, 'highpass', 5000, 9000, 1, 0.1);
}

// explosion: a low boom + a short mid-range pop + a falling sine. size is the scale (cherry 1, boss down 1.6)
export function boom(size) {
  noise(0.5 * size, 0.7, 'lowpass', 3000, 250, 0.7, 0, lookRandom(0, 1));
  noise(0.12, 0.5, 'bandpass', 1400, 600, 0.8);
  tone('sawtooth', 520, 260, 0.25 * size, 0.2); // the mid-range "boom": so small speakers still get an explosion
  tone('sine', 120, 32, 0.45 * size, 0.14); // the low note is turned down (shipped: .55), same as hit
}

// landing: big is the boss landing (long and heavy), the small one is an ordinary fruit dropping into the arena
export function land(big) {
  tone('sine', big ? 90 : 150, big ? 30 : 70, big ? 0.4 : 0.08, big ? 0.06 : 0.03); // the low note is turned down (shipped: .65 / .12)
  tone('triangle', big ? 300 : 400, big ? 120 : 200, big ? 0.25 : 0.06, big ? 0.45 : 0.15);
  noise(big ? 0.4 : 0.04, big ? 0.6 : 0.3, 'bandpass', big ? 1400 : 1500, big ? 400 : 600, 0.8);
}

// boss entrance alarm: three pairs of high-low sawtooth waves
export function bossWarning() {
  for (let i = 0; i < 3; i++) {
    tone('sawtooth', 300, 440, 0.24, 0.26, i * 0.42);
    tone('sawtooth', 440, 300, 0.18, 0.26, i * 0.42 + 0.22);
  }
}

// boss down victory fanfare: seven square-wave notes in a scale
export function victory() {
  [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone('square', f, f, 0.16, 0.15, i * 0.09));
}

// new wave starts: three rising notes
export function waveStart() {
  tone('triangle', 392, 392, 0.12, 0.24);
  tone('triangle', 523, 523, 0.12, 0.24, 0.1);
  tone('triangle', 784, 784, 0.25, 0.24, 0.2);
}

// death: four falling sawtooth notes + a long stretch of low-frequency noise
export function gameOver() {
  [392, 330, 262, 196].forEach((f, i) => tone('sawtooth', f, f * 0.97, 0.4, 0.2, i * 0.16));
  noise(0.8, 0.3, 'lowpass', 2500, 100);
}

// Lesson 7 homework solution: the "high crackle" layer of the explosion, stacked on top of boom (the low thump).
// A string of short high-frequency noise bursts (crackle) spread over 0.35 seconds, getting quieter toward the end; plus a few glass-breaking high notes.
// The two layers use different frequencies, so stacked together they don't mask each other: the low one gives "weight", the high one gives "shatter", and small speakers can play the high one.
export function crackle(count = 7) {
  for (let i = 0; i < count; i++) {
    const delay = lookRandom(0, 0.35);
    noise(0.03, 0.25 * (1 - delay), 'highpass', lookRandom(3000, 6000), 9000, 1, delay, lookRandom(0, 1));
  }
  [2400, 3100, 3900].forEach((f, i) => tone('square', f * lookRandom(0.95, 1.05), f * 0.7, 0.06, 0.04, 0.02 + i * 0.05));
}

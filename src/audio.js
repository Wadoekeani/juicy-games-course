// Sound effects: whatever happens in the game, listen for the event and synthesize a sound on the spot.
//
// Sound is "feedback in the world": like the visuals, it only reads game state and never changes any gameplay value.
// The low level (oscillators, noise, master mix) is in audio-synth.js; this file decides which event plays which sound.
// Randomness only uses lookRandom (the cosmetic-only generator), never the gameplay one: whether sound is on or off, the game plays out the same run.

import { juice } from './juice.js';
import { engine, useAudio, tone } from './audio-synth.js';

export { useAudio }; // the recording tool swaps the AudioContext and the clock from here

// The browser requires a user click before it allows sound. Called when "Start" is pressed on the title screen
export function startAudio() {
  if (!juice.sound) return;
  if (!engine.context) useAudio();
  if (!engine.custom && engine.context.state === 'suspended') engine.context.resume();
}

// the "ding" when Start is pressed
export function playStart() {
  if (juice.sound && engine.context) tone('triangle', 700, 940, 0.07, 0.24);
}

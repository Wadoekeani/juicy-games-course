// Sound effects: whatever happens in the game, listen for the event and synthesize a sound on the spot.
//
// Sound is "feedback in the world": like the visuals, it only reads game state and never changes any gameplay value.
// The low level (oscillators, noise, master mix) is in audio-synth.js; this file decides which event plays which sound.
// Randomness only uses lookRandom (the cosmetic-only generator), never the gameplay one: whether sound is on or off, the game plays out the same run.

import { on } from './events.js';
import { juice } from './juice.js';
import { clamp, lookRandom } from './util.js';
import { engine, useAudio, tone } from './audio-synth.js';
import * as cue from './audio-cues.js';

export { useAudio }; // the recording tool swaps the AudioContext and the clock from here

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const SOUND = {
  pitch: [0.9, 1.12], // random pitch: each sound's pitch is multiplied by a random number in this range, so the same "pop" differs a little every time (shipped: .9-1.12)
  hitFullDamage: 14, // at this much hit damage the hit sound plays at full volume; lower damage scales down (the tutorial edition uses damage directly, the shipped game uses strength)
  hitQuietest: 0.25, // even the lightest hit is at least this loud (fraction of full volume)
  bumpVolume: 0.35, // the hit sound for fruit bumping fruit is this fraction of the ball-hit volume (shipped: .35)
  splatSize: 15, // fruit radius / this number = "size": the bigger the fruit, the longer the splat sound (strawberry 1, boss 5.5)
};

// The browser requires a user click before it allows sound. Called when "Start" is pressed on the title screen
export function startAudio() {
  if (!juice.sound) return;
  if (!engine.context) useAudio();
  if (!engine.custom && engine.context.state === 'suspended') engine.context.resume();
}

// random pitch multiplier
const pitch = () => lookRandom(...SOUND.pitch);

// the "ding" when Start is pressed
export function playStart() {
  if (juice.sound && engine.context) tone('triangle', 700, 940, 0.07, 0.24);
}

// -- Listening for events --
// First line of every handler: if the toggle is off, or useAudio hasn't been called, do nothing (don't even draw a random number).
const ready = () => juice.sound && engine.context;

on('hit', (fruit, damage, info) => {
  if (!ready()) return;
  if (info.cause === 'wall') return cue.wall();
  if (info.cause === 'blast') return; // an explosion has its own sound
  const strength = clamp(damage / SOUND.hitFullDamage, SOUND.hitQuietest, 1.2);
  cue.hit(info.cause === 'bump' ? SOUND.bumpVolume : strength, pitch());
  if (info.critical) cue.crit();
});

on('kill', (fruit) => {
  if (!ready()) return;
  cue.pop(660 * pitch());
  cue.splat(fruit.radius / SOUND.splatSize);
});

on('ignite', () => ready() && cue.ignite());
on('explode', () => ready() && cue.boom(1));
on('hurt', () => ready() && cue.hurt());
on('death', () => ready() && cue.gameOver());
on('pickup', (gem) => {
  if (!ready()) return;
  if (gem.kind === 'xp') cue.pick(880 * pitch());
  else cue.heart();
});
on('levelUp', () => ready() && cue.level());
on('bossEnter', () => ready() && cue.bossWarning());
on('bossSlam', () => ready() && cue.land(true));
on('bossDown', () => {
  if (!ready()) return;
  cue.boom(1.6);
  cue.victory();
});
on('land', (fruit) => ready() && cue.land(fruit.type.boss));
on('waveStart', () => ready() && cue.waveStart());

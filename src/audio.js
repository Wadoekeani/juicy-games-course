// Sound effects: whatever happens in the game, listen for the event and synthesize a sound on the spot.
//
// Sound is "feedback in the world": like the visuals, it only reads game state and never changes any gameplay value.
// The low level (oscillators, noise, master mix) is in audio-synth.js; this file decides which event plays which sound.
// Randomness only uses lookRandom (the cosmetic-only generator), never the gameplay one: whether sound is on or off, the game plays out the same run.

import { on } from './events.js';
import { juice } from './juice.js';
import { score } from './score.js';
import { clamp, lookRandom } from './util.js';
import { engine, useAudio, tone, setWhoosh } from './audio-synth.js';
import * as cue from './audio-cues.js';

export { useAudio }; // the recording tool swaps the AudioContext and the clock from here

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const SOUND = {
  pitch: [0.9, 1.12], // random pitch: the hit sound's pitch is multiplied by a random number in this range, so the same hit differs a little every time; smashes and pickups follow the combo scale (shipped: .9-1.12)
  hitFullDamage: 14, // at this much hit damage the hit sound plays at full volume; lower damage scales down (the tutorial edition uses damage directly, the shipped game uses strength)
  hitQuietest: 0.25, // even the lightest hit is at least this loud (fraction of full volume)
  bumpVolume: 0.35, // the hit sound for fruit bumping fruit is this fraction of the ball-hit volume (shipped: .35)
  scale: [0, 2, 4, 7, 9], // pentatonic scale: semitones above the root (do re mi sol la of the major scale, it never sounds bad however you hit it)
  octave: 12, // after a full round of five notes, go this many semitones higher (12 = one octave up; 0 = always back to the same note)
  stepsMax: 15, // stop climbing at this step (shipped: 15), then loop within the top octave
  popRoot: 330, // smash: frequency of the first note in Hz, E4 (shipped: 330)
  pickRoot: 660, // gem pickup: frequency of the first note in Hz, E5 (shipped: 660)
  pickWindow: 0.4, // gem pickup: if you pick up another within this many seconds, the note climbs one more step (shipped: .4)
  whooshFrom: 250, // the whoosh only starts above this ball speed; slower is silent (shipped: 250)
  whooshRange: 1700, // how much more speed it takes to go from the first whoosh to the "loudest" (shipped: 1700, so the whoosh is loudest at ball speed 1950)
  whooshVolume: 0.2, // volume at the loudest (shipped: .2)
  whooshLow: 260, // lowest frequency of the whoosh filter in Hz (shipped: 260): slow ball, muffled whoosh
  whooshHigh: 1500, // how many Hz to add on top when the ball is at top speed (shipped: 1500): fast ball, shrill whoosh
  maxVoices: 8, // max sounds playing at once; when full, new ones don't play (the shipped game has no cap, the tutorial edition adds one; Infinity = no limit)
  neverDrop: ['hurt', 'death', 'levelUp', 'bossWarning', 'bossDown'], // these sounds are too important, they play even when the voices are full: bitten, death, level up, boss
  // minimum seconds before the same sound can play again. One swing can hit ten fruit at once; without this limit they pile up into a hum (same as shipped; ignite was added in the tutorial edition)
  gap: { hit: 0.03, pop: 0.028, splat: 0.04, crit: 0.06, boom: 0.06, land: 0.05, pick: 0.03, wall: 0.07, ignite: 0.25, crackle: 0.06 },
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


// -- Combo scale (the focus of this lesson) --
// How many Hz is note number step? Climb the pentatonic scale: do re mi sol la, then do re mi... one octave higher.
// At stepsMax it loops within the top octave. Players can't help wanting to finish the scale, and that is the "sound version" of the combo.
function scaleFreq(root, step) {
  const length = SOUND.scale.length;
  const top = SOUND.stepsMax;
  const i = step < top ? step : top - length + (step % length);
  const semitones = SOUND.scale[i % length] + SOUND.octave * Math.floor(i / length);
  return root * 2 ** (semitones / 12);
}

// Gem pickup climbs the scale too: picking up in a row (each less than pickWindow seconds apart) gets higher every time, and stopping starts over from the bottom
let pickStep = 0;
let lastPickTime = -Infinity;

function nextPickFreq() {
  const now = engine.now();
  pickStep = now - lastPickTime < SOUND.pickWindow ? pickStep + 1 : 0;
  lastPickTime = now;
  return scaleFreq(SOUND.pickRoot, pickStep);
}

// -- Whoosh: continuous feedback --
// Sound without having to hit anything, just by swinging. The faster the ball: the louder (squared, so almost silent when slow) and the higher the frequency
export function whooshFor(speed) {
  const k = clamp((speed - SOUND.whooshFrom) / SOUND.whooshRange, 0, 1); // 0 = too slow, 1 = fastest
  return { volume: k * k * SOUND.whooshVolume, frequency: SOUND.whooshLow + k * SOUND.whooshHigh };
}

// Called every frame by the main loop; speed is the speed of the fastest ball right now; pass 0 when not playing, and the whoosh fades out within a fraction of a second
export function updateWhoosh(speed) {
  if (!engine.context) return;
  const { volume, frequency } = whooshFor(juice.sound ? speed : 0);
  setWhoosh(volume, frequency);
}

// -- Limiting simultaneous sounds --
// Can this sound play right now? Two gates:
//   1. the same sound plays only once within gap seconds
//   2. no more than maxVoices sounds playing at once (the important neverDrop sounds are exempt)
// Time always comes from engine.now(), so this works when recording too (where the clock is the video frame's time in seconds).
function allowed(name, duration) {
  const now = engine.now();
  engine.voices = engine.voices.filter((end) => end > now); // sounds that have finished don't count
  if (now - (engine.last[name] ?? -Infinity) < (SOUND.gap[name] ?? 0)) return false;
  if (engine.voices.length >= SOUND.maxVoices && !SOUND.neverDrop.includes(name)) return false;
  engine.last[name] = now;
  engine.voices.push(now + duration);
  return true;
}

// Play a sound: name is its name (to look up gap), duration is roughly how many seconds it rings, and make is the function that really synthesizes it.
// If the toggle is off, useAudio hasn't been called, or the limits block it, do nothing: make isn't called, and no random number is drawn
function play(name, duration, make) {
  if (juice.sound && engine.context && allowed(name, duration)) make();
}

// -- Listening for events --
on('hit', (fruit, damage, info) => {
  if (info.cause === 'wall') return play('wall', 0.09, cue.wall);
  if (info.cause === 'blast') return; // an explosion has its own sound
  const strength = info.cause === 'bump' ? SOUND.bumpVolume : clamp(damage / SOUND.hitFullDamage, SOUND.hitQuietest, 1.2);
  play('hit', 0.11, () => cue.hit(strength, pitch()));
  if (info.critical) play('crit', 0.09, cue.crit);
});

on('kill', (fruit) => {
  // kill is announced before scoring: score.combo is still the combo count from "before this one", so the first one is exactly 0
  play('pop', 0.09, () => cue.pop(scaleFreq(SOUND.popRoot, score.combo)));
  play('splat', 0.2, () => cue.splat(fruit.radius / SOUND.splatSize));
});

on('ignite', () => play('ignite', 0.35, cue.ignite));
// Homework solution: the cherry explosion layers two sounds. The low boom gives weight, the high crackle gives detail, played together
on('explode', () => {
  play('boom', 0.5, () => cue.boom(1));
  play('crackle', 0.4, cue.crackle);
});
on('hurt', () => play('hurt', 0.35, cue.hurt));
on('death', () => play('death', 0.8, cue.gameOver));
on('pickup', (gem) => {
  if (gem.kind === 'xp') play('pick', 0.06, () => cue.pick(nextPickFreq()));
  else play('heart', 0.3, cue.heart);
});
on('levelUp', () => play('levelUp', 0.5, cue.level));
on('bossEnter', () => play('bossWarning', 1.2, cue.bossWarning));
on('bossSlam', () => play('land', 0.4, () => cue.land(true)));
on('bossDown', () => {
  play('bossDown', 0.8, () => {
    cue.boom(1.6);
    cue.victory();
  });
});
on('land', (fruit) => play('land', fruit.type.boss ? 0.4 : 0.08, () => cue.land(fruit.type.boss)));
on('waveStart', () => play('waveStart', 0.45, cue.waveStart));

// the "ding" when Start is pressed
export function playStart() {
  play('start', 0.07, () => tone('triangle', 700, 940, 0.07, 0.24));
}

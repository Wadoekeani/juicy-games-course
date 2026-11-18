// Hit stop and white flash: make every hit feel like it landed.
//
// Two things, and they run on different clocks:
//   · Hit stop, slow motion and screen flash are effects on "time itself": they count down in real elapsed time,
//     then produce a "time scale". main.js multiplies elapsed by it before feeding the simulation.
//     Scale 0 = the simulation doesn't advance at all (hit stop); scale 0.3 = slow motion.
//     step(dt) knows nothing about this, so test tools that call step directly aren't affected.
//   · The white flash is "a thing in the world": it counts down in simulation time. During hit stop that white frame freezes too, which is what we want.
//
// This whole module uses no randomness and changes no gameplay values.

import { fruits } from './fruits.js';
import { on } from './events.js';
import { juice } from './juice.js';
import { clamp } from './util.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const HITSTOP = {
  whiteTime: 0.09, // seconds a hit fruit stays fully white, about 5 frames (shipped: .09)

  // Hit stop: the higher the damage, the longer the stop, clamped between stopBase and stopMax. Only "heavy hits" from the ball stop: on fire, crit, hitting the boss
  stopBase: 0.02, // a heavy hit's stop starts here and damage adds to it (shipped: .02; syllabus: 20 ms); a cooldown can still cut it to 30%
  stopPerDamage: 0.0025, // extra seconds of stop per point of damage (shipped: .012 × strength × fruit radius / 16; the tutorial edition uses damage directly, so it reads more easily)
  stopMax: 0.07, // longest stop a hit can get (shipped: .07; syllabus: 70 ms); bites and the boss have their own, longer ones
  lightStop: 0, // seconds an ordinary hit stops: 0 = no stop (the shipped game doesn't stop; the over preset uses it to show "stop on every hit")

  // Cooldown: one swing can smash ten fruit at once, and stopping for each one turns the game into a slideshow
  cooldown: 0.14, // for this many seconds from the start of the latest stop (frozen time counts too), another stop only lasts cooldownScale times as long (shipped: .14); 0 = no cooldown
  cooldownScale: 0.3, // a stop during cooldown lasts only this fraction of the normal one (shipped: .3)

  // Other triggers
  killRadius: 18, // smashing a fruit this big counts as a "big kill" (shipped: 24; in the tutorial edition only the boss is that big, so 18 lets apples count too). 0 = every fruit counts
  killStop: 0.04, // seconds of stop for a big kill (shipped: .04)
  explodeStop: 0.06, // cherry explosion (shipped: .06)
  bossSlamStop: 0.05, // boss slams down after a jump (shipped: .05)

  slowRecover: 9, // how fast the scale returns to 1 after slow motion ends (shipped: 9)
};

// Time state (everything counts down in real time). Test tools read it from here too
export const hitstop = { freeze: 0, cooldown: 0, slow: 1, slowTarget: 1, slowHold: 0 };

export function resetHitstop() {
  Object.assign(hitstop, { freeze: 0, cooldown: 0, slow: 1, slowTarget: 1, slowHold: 0 });
}

// Stop for the given number of seconds. During cooldown, stop only 30% as long; if already stopped, keep the longer one instead of adding
export function stop(seconds, ignoreCooldown = false) {
  if (seconds <= 0) return;
  if (hitstop.cooldown > 0 && !ignoreCooldown) seconds *= HITSTOP.cooldownScale;
  hitstop.freeze = Math.max(hitstop.freeze, seconds);
  hitstop.cooldown = HITSTOP.cooldown;
}

// Slow motion: the scale switches right away and only eases back to 1 after hold seconds
export function slowmo(scale, hold) {
  hitstop.slow = scale;
  hitstop.slowTarget = scale;
  hitstop.slowHold = hold;
}

// Called once per frame, elapsed is the real seconds passed. Returns "how many times the normal time the simulation advances this frame":
// 0 to 1. If only the first half of the frame is stopped, the scale is 0.5, so a stop lasts exactly as long as it says and isn't rounded to whole frames
export function updateHitstop(elapsed) {
  hitstop.cooldown -= elapsed;
  if (!juice.hitstop) return 1;

  const frozen = Math.min(hitstop.freeze, elapsed);
  hitstop.freeze -= frozen;

  if (hitstop.slowHold > 0) hitstop.slowHold -= elapsed;
  else hitstop.slowTarget = 1;
  hitstop.slow += (hitstop.slowTarget - hitstop.slow) * (1 - Math.exp(-HITSTOP.slowRecover * elapsed));

  return ((elapsed - frozen) / elapsed) * hitstop.slow || 0;
}

// Called every simulation step: the white of a hit fruit counts down in simulation time, so it freezes during hit stop
export function updateHitFlash(dt) {
  if (!juice.hitstop) return;
  for (const fruit of fruits) fruit.flash = Math.max(0, fruit.flash - dt);
}

// -- Listening for events --
// The first line of every handler checks juice.hitstop and does nothing if it's off.

// Any hit turns the fruit white first (not just the ball); then only a heavy ball hit stops the game
on('hit', (fruit, damage, info) => {
  if (!juice.hitstop) return;
  fruit.flash = HITSTOP.whiteTime;
  const heavy = info.cause === 'ball' && (info.onFire || info.critical || fruit.type.boss);
  if (!heavy) return stop(HITSTOP.lightStop);
  stop(clamp(HITSTOP.stopBase + damage * HITSTOP.stopPerDamage, HITSTOP.stopBase, HITSTOP.stopMax)); // the higher the damage, the longer the stop
});

on('kill', (fruit) => {
  if (juice.hitstop && fruit.radius >= HITSTOP.killRadius) stop(HITSTOP.killStop);
});

on('explode', () => {
  if (juice.hitstop) stop(HITSTOP.explodeStop);
});

on('bossSlam', () => {
  if (juice.hitstop) stop(HITSTOP.bossSlamStop);
});

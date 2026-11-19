// Damage numbers: when a fruit is hit, a number pops out above its head, floats up, shrinks and fades.
// Crit: bigger text, yellow, with a "!" added after it. If the same fruit is hit repeatedly within 0.2 seconds, the numbers merge into one (added up).
// The numbers are "things in the world": they shake with the camera and are drawn above the particles. The animation uses real time (still floats during hit stop), merging uses simulation time.

import { on } from './events.js';
import { juice } from './juice.js';
import { easeOutBack } from './ease.js';
import { drawText, PAPER } from './art.js';
import { lookRandom } from './util.js';
import { uiClock } from './ui-clock.js';
import { damageNumbersEnabled } from './settings.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const DAMAGE_TEXT = {
  popTime: 0.14, // seconds for the pop (easeOutBack) (shipped: .14)
  normalSize: 20, // base font size of a normal number, in world units (shipped: 13; the tutorial edition uses 20: measured at 1920×1080, 13 is only 20 pixels tall and gets lost in the juice)
  normalPerDamage: 0.15, // how much bigger per point of damage (shipped: .12)
  normalMaxGrow: 12, // max growth (shipped: 9)
  normalLife: 0.55, // seconds a normal number lives (shipped: .55)
  normalRise: 70, // starting upward speed, units/second (shipped: 70)
  critSize: 32, // base font size of a crit number (shipped: 24, enlarged for the same reason)
  critPerDamage: 0.1, // how much bigger a crit grows per point of damage (shipped: .08)
  critMaxGrow: 18, // max crit growth (shipped: 14)
  critLife: 0.8, // seconds a crit lives (shipped: .8)
  critRise: 95, // upward speed of a crit (shipped: 95)
  critColor: '#ffe23f', // color of a crit (shipped: #ffe23f)
  riseDrag: 3, // the upward speed decays per second, computed with a power of e (shipped: 3)
  tilt: 0.2, // tilt angle of the number ± radians (shipped: .2)
  jitter: 8, // random side-to-side spawn offset ± units (shipped: 8)
  fadeFrom: 0.7, // what fraction of its life has passed when it starts shrinking and fading (shipped: starts fading at .7; the tutorial edition also shrinks it)
  shrinkTo: 0.6, // how many times its size it shrinks to when the fade ends (added in the tutorial edition, the syllabus's "shrink and vanish")
  mergeWindow: 0.2, // if the same fruit is hit again within this many seconds, the numbers merge (syllabus: 0.2 seconds, simulation time)
  maxNormal: 60, // once more than this many numbers (of any kind) are on screen, new normal numbers are skipped; crits still get in (shipped: 60)
  maxAll: 80, // max count including crits, beyond this the oldest is pushed out (shipped: 80)
};

const texts = [];
export const damageTexts = texts; // the test tools need to count it
const byFruit = new WeakMap(); // fruit -> the number above its head right now (for merging)

export function resetDamageTexts() {
  texts.length = 0;
}

// Ball hit, wall hit, explosion... any time a fruit takes damage, a number pops up
on('hit', (fruit, damage, info) => {
  if (!juice.ui) return;
  const old = byFruit.get(fruit);
  if (old && texts.includes(old) && uiClock.sim - old.simAt <= DAMAGE_TEXT.mergeWindow) {
    mergeInto(old, damage, info.critical); // within 0.2 seconds: add into the same number, and pop once more
    return;
  }
  if (!info.critical && texts.length > DAMAGE_TEXT.maxNormal) return;
  if (texts.length >= DAMAGE_TEXT.maxAll) texts.shift();
  const text = { fruit, damage, critical: Boolean(info.critical), simAt: uiClock.sim, age: 0 };
  place(text, fruit);
  text.vy = -(text.critical ? DAMAGE_TEXT.critRise : DAMAGE_TEXT.normalRise);
  text.tilt = lookRandom(-DAMAGE_TEXT.tilt, DAMAGE_TEXT.tilt);
  texts.push(text);
  byFruit.set(fruit, text);
});

function place(text, fruit) {
  text.x = fruit.x + lookRandom(-DAMAGE_TEXT.jitter, DAMAGE_TEXT.jitter);
  text.y = fruit.y - fruit.radius - 4;
}

function mergeInto(text, damage, critical) {
  text.damage += damage;
  text.critical = text.critical || Boolean(critical);
  text.simAt = uiClock.sim;
  text.age = Math.min(text.age, DAMAGE_TEXT.popTime * 0.3); // rewind to early in the pop, so it bumps again and you can see "hit again"; this also restarts its life
  text.vy = -(text.critical ? DAMAGE_TEXT.critRise : DAMAGE_TEXT.normalRise);
}

// elapsed is the real seconds passed
export function updateDamageTexts(elapsed) {
  for (let i = texts.length - 1; i >= 0; i--) {
    const text = texts[i];
    text.age += elapsed;
    text.y += text.vy * elapsed;
    text.vy *= Math.exp(-DAMAGE_TEXT.riseDrag * elapsed);
    if (text.age >= (text.critical ? DAMAGE_TEXT.critLife : DAMAGE_TEXT.normalLife)) texts.splice(i, 1);
  }
}

export function drawDamageTexts(ctx) {
  if (!damageNumbersEnabled()) return; // the player can turn the numbers off in the settings panel
  for (const text of texts) {
    const crit = text.critical;
    const value = Math.max(1, Math.round(text.damage));
    const grow = Math.min(crit ? DAMAGE_TEXT.critMaxGrow : DAMAGE_TEXT.normalMaxGrow, value * (crit ? DAMAGE_TEXT.critPerDamage : DAMAGE_TEXT.normalPerDamage));
    const size = (crit ? DAMAGE_TEXT.critSize : DAMAGE_TEXT.normalSize) + grow;
    const progress = text.age / (crit ? DAMAGE_TEXT.critLife : DAMAGE_TEXT.normalLife);
    const leave = Math.max(0, (progress - DAMAGE_TEXT.fadeFrom) / (1 - DAMAGE_TEXT.fadeFrom)); // 0 -> 1: fade-out progress
    const pop = easeOutBack(Math.min(1, text.age / DAMAGE_TEXT.popTime)); // 0 -> overshoot -> 1

    ctx.save();
    ctx.translate(text.x, text.y);
    ctx.rotate(text.tilt);
    ctx.scale(pop * (1 - leave * (1 - DAMAGE_TEXT.shrinkTo)), pop * (1 - leave * (1 - DAMAGE_TEXT.shrinkTo)));
    ctx.globalAlpha = 1 - leave;
    drawText(ctx, crit ? `${value}!` : String(value), 0, 0, size, crit ? DAMAGE_TEXT.critColor : PAPER);
    ctx.restore();
  }
}

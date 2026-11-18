// HUD motion: the score rolls up, numbers bump when updated, the XP bar eases, glows and pulses past 80%, flashes white on level up, and the heart breaks when you get hurt.
// hud.js only draws "the current value"; whether to animate and by how much is all decided by this file. With juice.ui off, every function returns the "no animation" answer,
// so the HUD goes back to how it looked in Lesson 7 (numbers show the current value directly).
// Screen layer: uses real time (keeps bumping during hit stop).

import { on } from './events.js';
import { juice } from './juice.js';
import { blender } from './blender.js';
import { score } from './score.js';
import { INK, BERRY, heartPath } from './art.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const HUDFX = {
  bumpDecay: 5, // how much a "bump" drops per second, 1 -> 0 takes about 0.2 s (shipped: 5)
  scoreBump: 0.18, // how much bigger the score gets when updated (shipped: .18)
  scorePerKill: 0.35, // how much each smash adds to the score "bump", max 1 (shipped: .35)
  comboBump: 0.3, // how much bigger the combo number gets when it bumps (shipped: .3)
  heartBump: 0.5, // how much bigger the last heart gets when hurt or healed (shipped: .5)
  gainBump: 0.25, // how much the XP bar "swells" for each XP gem picked up (shipped: .25)
  barGrow: 0.22, // how much the XP bar swells at most from picking up gems (shipped: .22)
  scoreFollow: 10, // the score chases the real score, closing "the gap × this number" per second (shipped: 10)
  xpFollow: 12, // the XP bar chases the real progress (shipped: 12)
  hotFrom: 0.8, // how full the XP bar must be before it starts to glow and pulse (shipped: .8)
  hotPulse: [9, 7], // pulse speed = 9 + progress × 7, in radians per second, about 2.3 to 2.5 pulses a second while it glows (shipped: 9 + k × 7)
  flashDecay: 2.5, // how much the white flash at level up drops per second (picked for the tutorial edition)
  wobble: 0.03, // angle the combo number wobbles, in radians (shipped: .03)
  wobbleSpeed: 9, // wobble speed (shipped: 9)
  breakTime: 0.6, // seconds the heart break animation lasts (added in the tutorial edition)
  breakSpread: 16, // distance the two heart halves fly apart, in units (added in the tutorial edition)
  breakFall: 80, // distance the two heart halves fall down (added in the tutorial edition)
  breakSpin: 1.2, // angle the two heart halves rotate, in radians (added in the tutorial edition)
};

const view = { shown: 0, xp: 0, flash: 0, time: 0, lastHp: 0, broken: null, bump: { score: 0, heart: 0, combo: 0, gain: 0 } };

export function resetHudFx() {
  Object.assign(view, { shown: 0, xp: 0, flash: 0, time: 0, lastHp: blender.hp, broken: null });
  Object.assign(view.bump, { score: 0, heart: 0, combo: 0, gain: 0 });
}

// -- Listening for events --
on('kill', () => {
  if (!juice.ui) return;
  view.bump.score = Math.min(1, view.bump.score + HUDFX.scorePerKill);
  view.bump.combo = 1;
});
on('pickup', () => {
  if (juice.ui) view.bump.gain = Math.min(1, view.bump.gain + HUDFX.gainBump);
});
on('hurt', () => {
  if (!juice.ui) return;
  view.bump.heart = 1;
  view.broken = { index: blender.hp, age: 0 }; // after getting hurt hp is already 1 lower: heart number hp (counting from 0) is the one that broke
});
on('levelUp', () => {
  if (!juice.ui) return;
  view.xp = 1; // fill the bar first, so the white flash shows "full", and only then it drops to the new progress
  view.flash = 1;
  view.bump.gain = 1;
});

// elapsed is the real seconds passed, called once per frame
export function updateHudFx(elapsed) {
  const progress = Math.min(1, blender.xp / blender.xpNeeded);
  if (!juice.ui) {
    Object.assign(view, { shown: score.points, xp: progress, lastHp: blender.hp, broken: null }); // keep up even while off, so turning it on doesn't roll from 0
    return;
  }
  view.time += elapsed;
  for (const key of Object.keys(view.bump)) view.bump[key] = Math.max(0, view.bump[key] - HUDFX.bumpDecay * elapsed);
  view.flash = Math.max(0, view.flash - HUDFX.flashDecay * elapsed);
  view.shown = Math.abs(score.points - view.shown) < 1 ? score.points : follow(view.shown, score.points, HUDFX.scoreFollow, elapsed);
  view.xp = follow(view.xp, progress, HUDFX.xpFollow, elapsed);
  if (blender.hp > view.lastHp) view.bump.heart = 1; // healed
  view.lastHp = blender.hp;
  if (view.broken && (view.broken.age += elapsed) >= HUDFX.breakTime) view.broken = null;
}

// Close "the gap × rate" per second: the farther away, the faster it chases; the closer, the slower; it never overshoots (same trick as the blender chasing the cursor in Lesson 2)
function follow(value, target, rate, elapsed) {
  return value + (target - value) * (1 - Math.exp(-rate * elapsed));
}

// -- For hud.js to ask --
export function shownScore() {
  return juice.ui ? Math.round(view.shown) : score.points;
}

// name: 'score', 'heart', 'combo'. Returns 0 (not bumping) to 1 (just bumped)
export function bumpOf(name) {
  return juice.ui ? view.bump[name] : 0;
}

export function comboWobble() {
  return juice.ui ? Math.sin(view.time * HUDFX.wobbleSpeed) * HUDFX.wobble * Math.min(3, score.combo / 25) : 0;
}

// Color for 100+ combo: cycles through orange, yellow, green, blue and purple (avoiding red); when off, uses BERRY as before
export function comboRainbow(fallback) {
  return juice.ui ? `hsl(${30 + ((view.time * 120) % 270)}, 90%, 60%)` : fallback;
}

// How the XP bar should be drawn right now: progress, whether it glows, how strong the white flash is, how much the whole bar swells, how much the small cards and the badge scale up
export function xpView() {
  const progress = Math.min(1, blender.xp / blender.xpNeeded);
  if (!juice.ui) return { progress, hot: false, pulse: 0, flash: 0, barScale: 1, iconScale: 1, badgeScale: 1, time: 0 };
  const hot = view.xp >= HUDFX.hotFrom;
  const pulse = hot ? 0.5 + 0.5 * Math.sin(view.time * (HUDFX.hotPulse[0] + view.xp * HUDFX.hotPulse[1])) : 0;
  return {
    progress: view.xp,
    hot,
    pulse,
    flash: view.flash,
    barScale: 1 + view.bump.gain * HUDFX.barGrow + pulse * 0.06,
    iconScale: 1 + pulse * 0.14 + view.flash * 0.5,
    badgeScale: 1 + view.bump.gain * 0.25 + view.flash * 0.3,
    time: view.time,
  };
}

// The light on the XP bar: past 80% a yellow outline pulses bright and dim, at level up the whole bar flashes white, and the badge sends out a white ring
export function drawXpGlow(ctx, bar, xp) {
  const white = Math.max(0.3 * xp.pulse, xp.flash);
  if (white > 0) {
    ctx.beginPath();
    ctx.roundRect(bar.x, bar.top, bar.width, bar.height, bar.height / 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.85, white)})`;
    ctx.fill();
  }
  if (xp.hot) {
    ctx.beginPath();
    ctx.roundRect(bar.x - 2, bar.top - 2, bar.width + 4, bar.height + 4, bar.height / 2 + 2);
    ctx.globalAlpha = 0.4 + 0.5 * xp.pulse;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffe23f';
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

export function drawBadgeRing(ctx, x, y, radius, xp) {
  if (xp.flash <= 0) return;
  ctx.beginPath();
  ctx.arc(x, y, radius + (1 - xp.flash) * radius * 1.2, 0, Math.PI * 2);
  ctx.globalAlpha = xp.flash;
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// The heart that breaks when you get hurt: returns true if heart number index is breaking (hud.js uses it to decide whether to draw the pieces on top)
export function isBreaking(index) {
  return juice.ui && view.broken !== null && view.broken.index === index;
}

// The two halves fly apart, spin away, fall down and fade out. Red means "hurt", which is danger, so red is fine here
export function drawBrokenHeart(ctx, x, y, size) {
  const k = view.broken.age / HUDFX.breakTime;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x + side * HUDFX.breakSpread * k, y + HUDFX.breakFall * k * k);
    ctx.rotate(side * HUDFX.breakSpin * k);
    ctx.beginPath();
    ctx.rect(side < 0 ? -size * 2 : 0, -size * 2, size * 2, size * 4); // keep only the left or right half
    ctx.clip();
    ctx.globalAlpha = 1 - k;
    ctx.beginPath();
    heartPath(ctx, 0, 0, size);
    ctx.fillStyle = BERRY;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }
}

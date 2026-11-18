// The blender: the player. Follows the mouse, gets bitten, picks up gems to level up.

import { target, moveTargetWithKeyboard } from './input.js';
import { WIDTH, HEIGHT, keepInArena } from './arena.js';
import { juice } from './juice.js';
import { EASE } from './ease.js';
import { stats } from './upgrades.js';
import { breakCombo } from './score.js';
import { knockFruitsAway } from './fruits.js';
import { INK, PURPLE, CITRUS } from './art.js';
import { TAU } from './util.js';
import { emit } from './events.js';
import { leanBlender, drawLiquid } from './stretch.js';
import { blenderPupilOffset } from './face.js';
import { HITSTOP, isBlinking } from './hitstop.js';

export const blender = {};

const INVINCIBLE_TIME = 1.5; // after being bitten, you can't be bitten again for this long

// XP needed to reach the next level
function xpToNextLevel(level) {
  return Math.round(12 + 7 * level + 2.2 * level * level);
}

export function resetBlender() {
  blender.x = WIDTH / 2;
  blender.y = HEIGHT / 2;
  blender.vx = 0;
  blender.vy = 0;
  blender.lean = 0; // lean angle (for drawing)
  blender.clock = 0; // clock for drawing: the bob while running and the liquid waves both read it (advances with the simulation step)
  blender.radius = 12;
  blender.hp = stats.maxHp;
  blender.invincible = 0;
  blender.dead = false;
  blender.xp = 0;
  blender.level = 1;
  blender.xpNeeded = xpToNextLevel(1);
  blender.pendingLevelUps = 0;
  target.x = blender.x;
  target.y = blender.y;
}

export function updateBlender(dt) {
  moveTargetWithKeyboard(dt);

  const oldX = blender.x;
  const oldY = blender.y;
  if (juice.ease) {
    followTarget(dt);
  } else {
    // stick straight to the target point
    blender.x = target.x;
    blender.y = target.y;
  }
  blender.vx = (blender.x - oldX) / dt;
  blender.vy = (blender.y - oldY) / dt;

  if (blender.invincible > 0) blender.invincible -= dt;
}

// Chase the target point: the farther away, the faster it runs, and it slows down when close.
// distance × gain = speed at this moment, so no "slow down" code is needed; it eases onto the target by itself.
function followTarget(dt) {
  let vx = (target.x - blender.x) * EASE.follow;
  let vy = (target.y - blender.y) * EASE.follow;
  const speed = Math.hypot(vx, vy);
  if (speed > EASE.maxSpeed) {
    // when the cursor is flung far away, speed shouldn't be unlimited: scale it back to the cap
    vx *= EASE.maxSpeed / speed;
    vy *= EASE.maxSpeed / speed;
  }
  blender.x += vx * dt;
  blender.y += vy * dt;
  keepInArena(blender, blender.radius);
}

// source is who hurt you: a biting fruit, or the position of an explosion { x, y }
export function hurtBlender(source) {
  if (blender.invincible > 0 || blender.dead) return;
  blender.hp -= 1;
  emit('hurt', source);
  blender.invincible = INVINCIBLE_TIME;
  breakCombo();
  knockFruitsAway(blender.x, blender.y); // the moment you're bitten, all the fruit around you get knocked away
  if (blender.hp <= 0) {
    blender.dead = true;
    emit('death'); // dead: the visual effects listen for this (white flash)
  }
}

export function heal(amount) {
  blender.hp = Math.min(stats.maxHp, blender.hp + amount);
}

export function gainXp(amount) {
  blender.xp += amount;
  while (blender.xp >= blender.xpNeeded) {
    blender.xp -= blender.xpNeeded;
    blender.level += 1;
    emit('levelUp', blender.level);
    blender.xpNeeded = xpToNextLevel(blender.level);
    blender.pendingLevelUps += 1;
  }
}

// The cup's outline: wide at the top, narrow at the bottom, two rounded corners at the base
function traceCup(ctx) {
  ctx.beginPath();
  ctx.moveTo(-14, -24);
  ctx.lineTo(14, -24);
  ctx.lineTo(10.64, 3);
  ctx.quadraticCurveTo(10.08, 6, 8.4, 6);
  ctx.lineTo(-8.4, 6);
  ctx.quadraticCurveTo(-10.08, 6, -10.64, 3);
  ctx.closePath();
}

export function drawBlender(ctx) {
  ctx.save();
  ctx.translate(blender.x, blender.y);

  // the yellow ring under its feet: find yourself at a glance
  ctx.beginPath();
  ctx.ellipse(0, 22, 23, 9, 0, 0, TAU);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = CITRUS;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 22, 17, 6, 0, 0, TAU);
  ctx.fillStyle = 'rgba(42, 20, 56, 0.2)';
  ctx.fill();

  if (isBlinking(blender)) ctx.globalAlpha = HITSTOP.invincibleAlpha; // invincibility blink: the ring under its feet is already drawn, keep it solid
  if (juice.squash) leanBlender(ctx); // the ring under its feet doesn't tilt; from here on the whole blender leans together

  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;

  // base
  ctx.beginPath();
  ctx.roundRect(-15, 7, 30, 15, 5);
  ctx.fillStyle = PURPLE;
  ctx.fill();
  ctx.stroke();

  // the little face on the base
  ctx.beginPath();
  ctx.arc(-7, 14, 3.5, 0, TAU);
  ctx.moveTo(5.5, 14);
  ctx.arc(2, 14, 3.5, 0, TAU);
  ctx.fillStyle = '#fff';
  ctx.fill();
  const [lookX, lookY] = blenderPupilOffset(blender); // pupils look where it's heading
  ctx.beginPath();
  ctx.arc(-7 + lookX, 14 + lookY, 1.8, 0, TAU);
  ctx.moveTo(3.8 + lookX, 14 + lookY);
  ctx.arc(2 + lookX, 14 + lookY, 1.8, 0, TAU);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(10, 14.5, 2.6, 0, TAU);
  ctx.fillStyle = CITRUS;
  ctx.fill();

  // cup body
  traceCup(ctx);
  ctx.fillStyle = 'rgba(234, 246, 255, 0.85)';
  ctx.fill();
  if (juice.squash) drawLiquid(ctx, traceCup); // the juice is drawn on the cup's base color, under the outline
  traceCup(ctx);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillRect(-9, -20, 3, 14);

  // lid and lid knob
  ctx.fillStyle = PURPLE;
  ctx.beginPath();
  ctx.roundRect(-15, -30, 30, 6.5, 2.5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-4.5, -35, 9, 5.5, 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

// Stretch and lean: the flail's ball gets longer the faster it swings, the blender leans the way it runs and bobs while running, and the juice in the cup sloshes along.
//
// Same idea as squash: volume preserved. The ball stretches st times along its direction of travel, and the perpendicular side shrinks to 1/st.
// All of it is only how it is drawn; the collision ball.radius and blender.radius don't change at all.

import { blender } from './blender.js';
import { balls } from './flail.js';
import { juice } from './juice.js';
import { clamp } from './util.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const STRETCH = {
  ballStretch: 0.00011, // Each 1 of ball speed stretches it this much more (shipped: .00011, at ball speed 1500 that is 16% longer)
  ballStretchMax: 0.28, // Stretches to at most 1.28 times (shipped: .28)
  ballSpin: 0.6, // Ball spin: left-right distance moved per step / ball radius, times this number (shipped: .6)
  lean: 0.0005, // For each 1 unit/s of sideways speed, the blender leans this many radians (shipped: .0005)
  leanMax: 0.32, // Leans at most this many radians, about 18 degrees (shipped: .32)
  leanFollow: 13, // How fast the lean catches up to the target angle, per second (shipped: catches up 20% each frame, about 13 at 60 Hz)
  bobRate: 18, // Speed of the running bob, radians/s (shipped: 18)
  bobPerSpeed: 0.004, // For each 1 unit/s of speed, how high it bobs (shipped: .004)
  bobMax: 2, // Bobs at most 2 units (shipped: 2)
  sloshRate: 7, // Speed of the liquid surface sloshing in the cup, radians/s (shipped: 7)
  sloshHeight: 0.03, // Height of the liquid waves, as a fraction of the cup height (shipped: .03)
};

const LIQUID_COLOR = '#ffb52e'; // Juice in the cup. Added in the tutorial edition: the juice level follows the XP bar; the shipped game stacks colors by flavor ratio

// Every simulation step: advance the ball spin and the blender's lean and clock one step
export function updateStretch(dt) {
  if (!juice.squash) return;
  for (const ball of balls) {
    ball.spin += ((ball.x - ball.previousX) / ball.radius) * STRETCH.ballSpin;
  }
  const goal = clamp(blender.vx * STRETCH.lean, -STRETCH.leanMax, STRETCH.leanMax);
  blender.lean += (goal - blender.lean) * (1 - Math.exp(-STRETCH.leanFollow * dt)); // Slowly catches up to the target, doesn't snap over
  blender.clock += dt;
}

// Before drawing the ball: the origin is already at the ball's center. Stretch along the direction of travel, then let the ball spin
export function stretchBall(ctx, ball) {
  const direction = Math.atan2(ball.y - ball.previousY, ball.x - ball.previousX);
  const stretch = 1 + Math.min(STRETCH.ballStretchMax, ball.speed * STRETCH.ballStretch);
  ctx.rotate(direction); // Rotate to the direction of travel, so scale's x is the direction of travel
  ctx.scale(stretch, 1 / stretch); // Stretch along the travel direction, shrink across it
  ctx.rotate(-direction + ball.spin); // Rotate back, then add the spin, otherwise even the pattern gets dragged around
}

// Before drawing the blender body: the origin is at the blender's center. Lean toward the move direction, bob while running
export function leanBlender(ctx) {
  ctx.rotate(blender.lean);
  const speed = Math.hypot(blender.vx, blender.vy);
  ctx.translate(0, Math.sin(blender.clock * STRETCH.bobRate) * Math.min(STRETCH.bobMax, speed * STRETCH.bobPerSpeed));
}

// Juice in the cup: height = XP bar, with a wavy white line on top. traceCup is the function that traces the cup outline, used for clipping
export function drawLiquid(ctx, traceCup) {
  const level = blender.xp / blender.xpNeeded;
  if (level <= 0) return;
  const x = -16;
  const y = -24;
  const w = 32;
  const h = 30;
  const top = y + h * (1 - level);

  ctx.save();
  traceCup(ctx);
  ctx.clip(); // Juice can only appear inside the cup
  ctx.fillStyle = LIQUID_COLOR;
  ctx.fillRect(x, top, w, h);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'; // Liquid surface: 8 segments left to right, each segment's height sloshes on its own (phase offset 1.3)
  ctx.beginPath();
  ctx.moveTo(x, top);
  for (let i = 0; i <= 8; i++) {
    ctx.lineTo(x + (w * i) / 8, top + Math.sin(blender.clock * STRETCH.sloshRate + i * 1.3) * h * STRETCH.sloshHeight);
  }
  ctx.lineTo(x + w, top + h * 0.07);
  ctx.lineTo(x, top + h * 0.07);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Ball trail and fire: the ball leaves a fading trail where it swings; swing at ignition speed and the trail turns orange, the ball gets a glow and throws sparks.
//
// The trail remembers the last 9 positions, one every 1/60 s of simulation time, so it is a thing in the world: during hit stop the trail freezes too.
// The ignition threshold is gameplay (FIRE_SPEED in flail.js); here we only read ball.onFire.

import { balls } from './flail.js';
import { addSpark } from './particles.js';
import { on } from './events.js';
import { juice } from './juice.js';
import { lookRandom, clamp } from './util.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const TRAIL = {
  points: 9, // How many recent positions to remember (shipped: 9)
  interval: 1 / 60, // Seconds between recorded points (the shipped game records one per simulation step at 60 steps a second; the tutorial edition runs 120 steps a second, so it uses a fixed interval)
  alpha: 0.34, // Trail opacity normally, fading to 0 at the end (shipped: .34)
  hotAlpha: 0.6, // When on fire (shipped: .6)
  width: 1.8, // How many ball radii the trail is at its thickest, thinner toward the back (shipped: 1.8)
  color: '#dfe4ff', // Normal color (shipped: the iron skin's #dfe4ff)
  hotColor: '#ff9420', // Orange when on fire (shipped: #ff9420)
  heatRate: 13, // How fast heat catches up with the fire state, per second: the glow fades in and out within about a quarter of a second (shipped: catches up 20% per frame, about 13)
  glowAlpha: 0.3, // Glow opacity, multiplied by heat (shipped: .3)
  glowRadius: 1.9, // Glow radius in ball radii (shipped: 1.9)
  sparkRate: 42, // Sparks per second while on fire (shipped: 70% chance per frame, about 42)
  sparkColors: ['#ff9420', '#ffe23f'], // Spark colors, picked at random (shipped: orange or yellow)
  sparkSpeed: 120, // Speed sparks drift off in random directions (shipped: ±60; sparks are only two or three pixels long and can't be seen in the video, so the tutorial edition raises it; the shipped value goes in the weak preset)
  sparkLife: [0.15, 0.32], // How many seconds a spark lives (shipped: .15-.32)
  sparkRadius: [3, 6], // Spark thickness (shipped: 2-4.5; made bigger in the tutorial edition for the same reason)
  igniteSparks: 14, // How many sparks burst out the moment the ball ignites (added in the tutorial edition, to make it obvious the ball just caught fire)
  igniteSpeed: 320, // Speed of those sparks
};

const states = new WeakMap(); // One per ball: { points: [{x, y}], clock, heat }

function stateOf(ball) {
  if (!states.has(ball)) states.set(ball, { points: [], clock: 0, heat: 0 });
  return states.get(ball);
}

function emitSpark(ball, speed) {
  const color = TRAIL.sparkColors[Math.floor(lookRandom(0, TRAIL.sparkColors.length))];
  addSpark(ball.x + lookRandom(-ball.radius, ball.radius) * 0.6, ball.y + lookRandom(-ball.radius, ball.radius) * 0.6,
    lookRandom(-speed, speed), lookRandom(-speed, speed), color, lookRandom(...TRAIL.sparkLife), lookRandom(...TRAIL.sparkRadius));
}

export function updateTrail(dt) {
  if (!juice.particles) return;
  for (const ball of balls) {
    const state = stateOf(ball);
    state.clock += dt;
    while (state.clock >= TRAIL.interval) {
      state.clock -= TRAIL.interval;
      state.points.push({ x: ball.x, y: ball.y });
      if (state.points.length > TRAIL.points) state.points.shift();
    }
    state.heat += ((ball.onFire ? 1 : 0) - state.heat) * (1 - Math.exp(-TRAIL.heatRate * dt));
    if (state.heat > 0.5 && lookRandom(0, 1) < TRAIL.sparkRate * dt) emitSpark(ball, TRAIL.sparkSpeed);
  }
}

// Drawn under the ball (main.js calls it before drawFlail): the further back the trail, the thinner and fainter; on fire the trail turns orange and an orange glow appears behind the ball
export function drawTrail(ctx) {
  if (!juice.particles) return;
  for (const ball of balls) {
    const { points, heat } = stateOf(ball);
    const hot = heat > 0.5;
    ctx.strokeStyle = hot ? TRAIL.hotColor : TRAIL.color;
    for (let i = 1; i < points.length; i++) {
      const k = i / points.length; // 0 is the far end of the trail, close to 1 is the ball
      ctx.globalAlpha = k * (hot ? TRAIL.hotAlpha : TRAIL.alpha);
      ctx.lineWidth = ball.radius * TRAIL.width * k;
      ctx.beginPath();
      ctx.moveTo(points[i - 1].x, points[i - 1].y);
      ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();
    }
    if (heat > 0.3) {
      ctx.globalAlpha = TRAIL.glowAlpha * clamp(heat, 0, 1);
      ctx.fillStyle = TRAIL.hotColor;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius * TRAIL.glowRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// Ball just passed the ignition speed: a burst of sparks in every direction
on('ignite', (ball) => {
  if (!juice.particles) return;
  for (let i = 0; i < TRAIL.igniteSparks; i++) emitSpark(ball, TRAIL.igniteSpeed);
});

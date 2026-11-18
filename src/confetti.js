// Confetti: drops from the top on level up and on a new best.
// Confetti is a screen-layer thing (it doesn't shake with the camera). It updates with real time, so it still floats during hit stop.

import { on } from './events.js';
import { juice } from './juice.js';
import { WIDTH, HEIGHT } from './arena.js';
import { TAU, lookRandom } from './util.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const CONFETTI = {
  levelUpCount: 26, // how many pieces drop on level up (shipped: 26)
  recordCount: 50, // how many pieces drop on a new best on the results screen (shipped: also 50 for a new best)
  max: 400, // max pieces on screen; past this, no more are dropped
  // The shipped game has #ff3d5e; the tutorial edition removes it: red is only for danger, and a level-up is good news
  colors: ['#ff9420', '#ffc41f', '#3fd96b', '#4f7bff', '#9a5cf0', '#fff7ea'],
  speedX: 80, // starting sideways drift speed ±, units/second (shipped: 80)
  fallSpeed: [120, 420], // falling speed, units/second (shipped: 120-420)
  spin: 9, // spin speed ±, radians/second (shipped: 9)
  sway: 40, // strength of the side-to-side sway (shipped: 40)
  width: [7, 13], // piece width (shipped: 7-13)
  height: [4, 8], // piece height (shipped: 4-8)
  life: [1.6, 2.8], // lifetime in seconds (shipped: 1.6-2.8)
};

const pieces = [];
export const confettiPieces = pieces; // the test tools need to count it

export function resetConfetti() {
  pieces.length = 0;
}

// Drop count pieces from the top edge of the screen
export function burstConfetti(count) {
  for (let i = 0; i < count && pieces.length < CONFETTI.max; i++) {
    pieces.push({
      x: lookRandom(0, WIDTH),
      y: lookRandom(-HEIGHT * 0.3, 0),
      vx: lookRandom(-CONFETTI.speedX, CONFETTI.speedX),
      vy: lookRandom(...CONFETTI.fallSpeed),
      rotation: lookRandom(0, TAU),
      spin: lookRandom(-CONFETTI.spin, CONFETTI.spin),
      width: lookRandom(...CONFETTI.width),
      height: lookRandom(...CONFETTI.height),
      color: CONFETTI.colors[Math.floor(lookRandom(0, CONFETTI.colors.length))],
      age: 0,
      life: lookRandom(...CONFETTI.life),
    });
  }
}

export function updateConfetti(elapsed) {
  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    p.age += elapsed;
    p.x += p.vx * elapsed;
    p.y += p.vy * elapsed;
    p.rotation += p.spin * elapsed;
    p.vx += Math.sin(p.age * 5 + p.rotation) * CONFETTI.sway * elapsed; // drift side to side, don't fall straight down
    if (p.age >= p.life || p.y > HEIGHT + 20) pieces.splice(i, 1);
  }
}

export function drawConfetti(ctx) {
  for (const p of pieces) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.globalAlpha = Math.min(1, (p.life - p.age) * 2); // fade out over the last half second
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
    ctx.restore();
  }
}

// Lesson 8 homework solution: throw confetti on a new best. The moment the results screen appears, if result.newBest is true, throw it
on('gameOver', (result) => {
  if (juice.ui && result.newBest) burstConfetti(CONFETTI.recordCount);
});

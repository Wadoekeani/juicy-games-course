// Flail: a chain pulling an iron ball. The faster you swing, the harder it hits, and fast enough it catches fire.
//
// The ball uses Verlet integration: it doesn't store velocity, only "this frame's position" and "last frame's position",
// and their difference is the velocity. The benefit is that when the chain pulls straight, you just pull the position back, and the velocity changes with it automatically.

import { blender } from './blender.js';
import { fruits, hurtFruit, igniteCherry, shockwave } from './fruits.js';
import { stats } from './upgrades.js';
import { score } from './score.js';
import { clamp, random01, distanceToSegmentSquared } from './util.js';
import { emit } from './events.js';
import { juice } from './juice.js';
import { stretchBall } from './stretch.js';
import { INK, makeSprite, drawSprite, roundBody, circlePath, starPath, inked, gloss, outlineWidth } from './art.js';

const DRAG = 0.5; // air drag: fraction of speed lost per second
const SLACK_PULL = 70; // how hard the ball is slowly pushed back to full length when the chain isn't taut
const MIN_HIT_SPEED = 150; // slower than this only pushes the fruit gently away
const FIRE_SPEED = 1500; // faster than this catches fire, damage is fixed at double
const BASE_DAMAGE = 10;
const CHAIN_SCALES = [1, 0.66, 1.32]; // with twin flails, the chain length multiplier of each ball

export const balls = [];
let shockCooldown = 0;

export function resetFlail() {
  balls.length = 0;
  shockCooldown = 0;
  syncBalls();
}

// Call after a level up: the ball count, size and chain length follow stats.
export function syncBalls() {
  while (balls.length < stats.ballCount) {
    const angle = balls.length * 2.1;
    const x = blender.x + Math.cos(angle) * 40;
    const y = blender.y + Math.sin(angle) * 40;
    balls.push({ x, y, previousX: x, previousY: y, speed: 0, onFire: false, scale: CHAIN_SCALES[balls.length], spin: 0 });
  }
  for (const ball of balls) {
    ball.radius = stats.ballRadius;
    ball.chainLength = stats.chainLength * ball.scale;
  }
}

export function updateFlail(dt) {
  shockCooldown -= dt;
  for (const ball of balls) {
    moveBall(ball, dt);
    ball.speed = Math.hypot(ball.x - ball.previousX, ball.y - ball.previousY) / dt;
    if (ball.speed >= FIRE_SPEED && !ball.onFire) emit('ignite', ball); // only emit the first time it goes over the threshold
    ball.onFire = ball.speed >= FIRE_SPEED;

    for (const fruit of fruits) {
      if (fruit.dead || fruit.fallTime > 0 || fruit.air || fruit.hitCooldown > 0) continue;
      const reach = ball.radius + fruit.radius;
      if (Math.abs(fruit.x - ball.x) > reach + 60 || Math.abs(fruit.y - ball.y) > reach + 60) continue;
      const d2 = distanceToSegmentSquared(fruit.x, fruit.y, ball.previousX, ball.previousY, ball.x, ball.y);
      if (d2 < reach * reach) hitFruit(ball, fruit, dt);
    }

    sweepChain(ball, dt);
  }
}

function moveBall(ball, dt) {
  const damping = Math.exp(-DRAG * dt);
  const stepX = (ball.x - ball.previousX) * damping;
  const stepY = (ball.y - ball.previousY) * damping;
  ball.previousX = ball.x;
  ball.previousY = ball.y;
  ball.x += stepX;
  ball.y += stepY;

  // Chain: too long pulls it back, too short slowly pushes it out
  const dx = ball.x - blender.x;
  const dy = ball.y - blender.y;
  const distance = Math.hypot(dx, dy) || 0.01;
  if (distance > ball.chainLength) {
    ball.x = blender.x + (dx / distance) * ball.chainLength;
    ball.y = blender.y + (dy / distance) * ball.chainLength;
  } else {
    const push = SLACK_PULL * (ball.chainLength - distance) * dt * dt;
    ball.x += (dx / distance) * push;
    ball.y += (dy / distance) * push;
  }
}

function hitFruit(ball, fruit, dt) {
  const vx = (ball.x - ball.previousX) / dt;
  const vy = (ball.y - ball.previousY) / dt;
  const speed = Math.hypot(vx, vy);

  // Direction from ball to fruit
  let nx = fruit.x - ball.x;
  let ny = fruit.y - ball.y;
  const nLength = Math.hypot(nx, ny) || 1;
  nx /= nLength;
  ny /= nLength;

  if (speed < MIN_HIT_SPEED) {
    const nudge = 70 / Math.sqrt(fruit.mass);
    fruit.vx += nx * nudge;
    fruit.vy += ny * nudge;
    fruit.hitCooldown = 0.08;
    return;
  }

  const onFire = speed >= FIRE_SPEED;

  // Direction the fruit flies off: 70% follows the ball's direction, 30% follows "outward from the ball's center"
  let kx = (vx / speed) * 0.7 + nx * 0.3;
  let ky = (vy / speed) * 0.7 + ny * 0.3;
  const kLength = Math.hypot(kx, ky) || 1;
  kx /= kLength;
  ky /= kLength;

  fruit.hitCooldown = 0.17;

  if (fruit.type.bomb) {
    igniteCherry(fruit, kx, ky, speed);
    return;
  }

  const speedFactor = onFire ? 2 : clamp(speed / 1000, 0.25, 1.45);
  let damage = BASE_DAMAGE * stats.damage * speedFactor;
  if (stats.frenzyLevel > 0) {
    damage *= 1 + 0.02 * stats.frenzyLevel * Math.min(20, Math.floor(score.combo / 10));
  }
  const critical = random01() < stats.critChance;
  if (critical) damage *= 2.5;

  // Knockback: the heavier the fruit, the shorter it flies
  const knockback = clamp(speed * 0.85, 220, 1700) / Math.pow(fruit.mass, 0.7);
  if (fruit.type.boss) {
    // The boss is too heavy: it's only pushed a little and doesn't fly off
    fruit.vx += kx * knockback;
    fruit.vy += ky * knockback;
  } else {
    fruit.vx = kx * knockback;
    fruit.vy = ky * knockback;
    fruit.flyTime = 0.9;
    fruit.impact = damage * 0.6; // damage when it flies out and crashes into others
  }

  const smashed = hurtFruit(fruit, damage, { cause: 'ball', critical, onFire, dirX: kx, dirY: ky });

  // The ball passes through but slows down a bit: the heavier the fruit, the more it slows; when on fire or when it smashes, it slows less
  const slowdown = clamp(0.04 * fruit.mass * (19 / ball.radius), 0, 0.3) * (onFire ? 0.7 : 1) * (smashed ? 0.6 : 1);
  const keep = 1 - slowdown;
  ball.previousX = ball.x - (ball.x - ball.previousX) * keep;
  ball.previousY = ball.y - (ball.y - ball.previousY) * keep;

  if (onFire && stats.shockLevel > 0 && shockCooldown <= 0) {
    shockCooldown = 0.3;
    const level = stats.shockLevel;
    shockwave(ball.x, ball.y, 70 + 16 * level, (5 + 4 * level) * stats.damage, fruit, 300);
  }
}

// The chain itself deals no damage, but when it spins fast enough, it sweeps away fruit that stand in the way.
function sweepChain(ball, dt) {
  const cx = ball.x - blender.x;
  const cy = ball.y - blender.y;
  const length = Math.hypot(cx, cy);
  if (length < 30) return;
  const ux = cx / length;
  const uy = cy / length;

  // Speed of the ball circling the blender (minus the blender's own walking speed)
  const relativeVx = (ball.x - ball.previousX) / dt - blender.vx;
  const relativeVy = (ball.y - ball.previousY) / dt - blender.vy;
  const spin = relativeVx * -uy + relativeVy * ux;
  if (Math.abs(spin) < 260) return;
  const side = spin > 0 ? 1 : -1;

  for (const fruit of fruits) {
    if (fruit.dead || fruit.fallTime > 0 || fruit.sweepCooldown > 0 || fruit.type.boss) continue; // the chain can't move the boss
    const ex = fruit.x - blender.x;
    const ey = fruit.y - blender.y;
    const along = ex * ux + ey * uy; // distance along the chain
    if (along < 14 || along > length - ball.radius - fruit.radius * 0.5) continue;
    const off = ex * -uy + ey * ux; // distance away from the chain
    if (Math.abs(off) > fruit.radius + 5) continue;

    const lightness = 1 / Math.pow(fruit.mass, 0.6);
    const sideways = clamp(Math.abs((spin * along) / length) * 0.75, 120, 900) * lightness;
    fruit.vx = -uy * side * sideways + ux * 460 * lightness;
    fruit.vy = ux * side * sideways + uy * 460 * lightness;
    fruit.sweepCooldown = 0.22;
    if (fruit.mass < 3.5) {
      fruit.impact = Math.max(fruit.impact, 0.6);
      fruit.flyTime = 0.34;
    }
  }
}

let cachedBallSprite = null;

export function ballSprite() {
  if (cachedBallSprite) return cachedBallSprite;
  const r = 19;
  cachedBallSprite = makeSprite(r * 3.2, r * 3.2, (ctx) => {
    // A ring of spikes
    ctx.beginPath();
    starPath(ctx, 0, 0, 8, 1.42 * r, 0.88 * r, 0.2);
    inked(ctx, '#aab0c9', outlineWidth(r));
    // The iron ball itself
    roundBody(ctx, r, () => circlePath(ctx, r), '#6c7391');
    gloss(ctx, -0.4 * r, -0.42 * r, 0.26 * r, 0.13 * r);
    ctx.fillStyle = '#454a66';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(Math.cos(i * 2.1 + 1) * 0.45 * r, Math.sin(i * 2.1 + 1) * 0.45 * r, 0.09 * r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return cachedBallSprite;
}

export function drawFlail(ctx) {
  // Draw all the chains first, then the balls, so the balls cover the chain
  for (const ball of balls) {
    ctx.beginPath();
    ctx.moveTo(blender.x, blender.y);
    ctx.lineTo(ball.x, ball.y);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7.5;
    ctx.stroke();
    ctx.setLineDash([7, 6]); // a dashed line over a dark thick line looks like a row of chain links
    ctx.strokeStyle = '#c9cfe6';
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const ball of balls) {
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 0.95 * ball.radius, 0.9 * ball.radius, 0.32 * ball.radius, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(42, 20, 56, 0.2)';
    ctx.fill();
    ctx.save();
    ctx.translate(ball.x, ball.y); // the ball stretches and spins around its own center, so that's the origin
    if (juice.squash) stretchBall(ctx, ball);
    drawSprite(ctx, ballSprite(), 0, 0, ball.radius / 19);
    ctx.restore();
  }
}

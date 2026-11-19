// Gem: drops when a fruit is smashed; picking it up gives XP. Now and then the drop is a heart, which heals a little when picked up.
// The dry version: the gem drops in place, you pick it up by walking into it.
// The easing version (juice.ease): the gem pops out and lands, shrinks a bit when you get close, then accelerates toward the blender.

import { blender, gainXp, heal } from './blender.js';
import { ARENA } from './arena.js';
import { INK, BERRY, heartPath } from './art.js';
import { emit } from './events.js';
import { juice } from './juice.js';
import { EASE, easeOutCubic, easeInOutQuad } from './ease.js';
import { fxRandom, clamp, TAU } from './util.js';
import { friendlyColor } from './warn-look.js';

export const gems = [];

const PICKUP_DISTANCE = 22; // the blender's center must be this close to the gem to pick it up
const MAX_ON_FLOOR = 240; // too many on the floor are counted as picked up right away, so the screen doesn't fill up

export function dropGem(x, y, value, color) {
  if (gems.length > MAX_ON_FLOOR) {
    gainXp(value);
    return;
  }
  gems.push(newGem('xp', x, y, value, color));
}

export function dropHeart(x, y) {
  gems.push(newGem('heart', x, y, 1, BERRY));
}

// The pop direction and strength are drawn with fxRandom (why not random? see util.js)
function newGem(kind, x, y, value, color) {
  const angle = fxRandom(0, TAU);
  const speed = fxRandom(...EASE.gemPopSpeed);
  return {
    kind, x, y, value, color,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    z: 6, // height off the ground (only the on-screen height, not gameplay)
    vz: fxRandom(...EASE.gemPopUp), // upward speed
    age: 0, // how long since it dropped
    pull: null, // seconds since it started being pulled; null means not pulled yet
    speed: 0, // how fast it flies when pulled
    callAt: Infinity, // the time "vacuum everything" calls it: it starts flying when its age reaches this number (Infinity means nobody called it)
  };
}

export function updateGems(dt) {
  for (let i = gems.length - 1; i >= 0; i--) {
    const gem = gems[i];
    if (juice.ease) {
      moveGem(gem, dt);
      if (gem.pull === null) continue; // still bouncing on the ground: can't be picked up, wait until it's pulled over
    }
    if (Math.hypot(blender.x - gem.x, blender.y - gem.y) > PICKUP_DISTANCE) continue;
    gems.splice(i, 1);
    emit('pickup', gem);
    if (gem.kind === 'xp') gainXp(gem.value);
    else heal(gem.value);
  }
}

// Homework solution: vacuum everything. All gems on screen leave earlier the closer they are to the blender, flying over one after another.
// How: no separate flight code, we just schedule "start being pulled in N seconds" for each gem, and moveGem does the rest.
export function vacuumGems() {
  const distance = (gem) => Math.hypot(blender.x - gem.x, blender.y - gem.y);
  const nearestFirst = [...gems].sort((a, b) => distance(a) - distance(b));
  nearestFirst.forEach((gem, rank) => {
    gem.callAt = gem.age + rank * EASE.vacuumGap;
  });
}

// One frame of movement: bounce -> decide whether to start the pull -> slide or fly
function moveGem(gem, dt) {
  gem.age += dt;
  bounce(gem, dt);

  const dx = blender.x - gem.x;
  const dy = blender.y - gem.y;
  const distance = Math.hypot(dx, dy) || 1;
  const near = distance < EASE.magnetRange;
  if (gem.pull === null && gem.age > EASE.firstPull && (near || gem.age > EASE.autoPull || gem.age >= gem.callAt)) gem.pull = 0;

  if (gem.pull === null) {
    const friction = Math.exp(-EASE.gemFriction * dt); // slides on the ground, slower and slower
    gem.vx *= friction;
    gem.vy *= friction;
  } else {
    gem.pull += dt;
    if (gem.pull < EASE.windup) {
      // Windup: first back off a little in the opposite direction
      gem.vx = (-dx / distance) * EASE.windupBack;
      gem.vy = (-dy / distance) * EASE.windupBack;
    } else {
      // Flight: speed grows every second, so it flies over by accelerating, not by dashing over instantly
      gem.speed = Math.min(EASE.gemMaxSpeed, gem.speed + EASE.gemAccel * dt);
      gem.vx = (dx / distance) * gem.speed;
      gem.vy = (dy / distance) * gem.speed;
    }
  }
  gem.x = clamp(gem.x + gem.vx * dt, ARENA.left + 6, ARENA.right - 6);
  gem.y = clamp(gem.y + gem.vy * dt, ARENA.top + 6, ARENA.bottom - 6);
}

// Bounce: z is the height, vz is the upward speed, and gravity pulls vz down every second
function bounce(gem, dt) {
  if (gem.z <= 0 && gem.vz <= 0) return;
  gem.z += gem.vz * dt;
  gem.vz -= EASE.gemGravity * dt;
  if (gem.z < 0) {
    gem.z = 0;
    gem.vz = gem.vz < -80 ? -gem.vz * EASE.gemBounce : 0; // a bounce that's too small just stops
  }
}

// Windup size: shrinks first, then springs back to 1
function gemScale(gem) {
  if (gem.pull === null) return 1;
  const small = EASE.windupScale;
  if (gem.pull < EASE.windup) return 1 - (1 - small) * easeInOutQuad(gem.pull / EASE.windup);
  return small + (1 - small) * easeOutCubic(Math.min(1, (gem.pull - EASE.windup) / EASE.release));
}

export function drawGems(ctx) {
  ctx.lineJoin = 'round';
  for (const gem of gems) {
    const lift = juice.ease ? gem.z : 0;
    const scale = juice.ease ? gemScale(gem) : 1;
    if (juice.ease) drawShadow(ctx, gem);
    ctx.save();
    ctx.translate(gem.x, gem.y - lift);
    ctx.scale(scale, scale);
    if (gem.kind === 'heart') drawHeart(ctx);
    else drawDiamond(ctx, friendlyColor(gem.color)); // Lesson 9: the red gems of strawberries, cherries and melon slices change to orange, red is only for danger
    ctx.restore();
  }
}

// The shadow stays on the ground, so you can tell how high the gem has bounced
function drawShadow(ctx, gem) {
  ctx.beginPath();
  ctx.ellipse(gem.x, gem.y + 8, 7, 2.6, 0, 0, TAU);
  ctx.fillStyle = 'rgba(42, 20, 56, 0.2)';
  ctx.fill();
}

function drawHeart(ctx) {
  ctx.beginPath();
  heartPath(ctx, 0, 0, 9);
  ctx.fillStyle = BERRY;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

// Diamond gem, the same color as the fruit that dropped it
function drawDiamond(ctx, color) {
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5.5, 0);
  ctx.lineTo(0, 7);
  ctx.lineTo(-5.5, 0);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1.5, -3.5);
  ctx.lineTo(0.5, -1);
  ctx.lineTo(-2.2, 0);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fill();
}

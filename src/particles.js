// Particles: when a fruit is smashed it sprays juice and pulp chunks, and when the boss lands it kicks up a cloud of dust.
//
// Particles are "things in the world": they update inside the simulation step and use the simulation dt, so during hit stop they hang in mid-air, which is what we want.
// Kinds of particles: drop, chunk, dust and spark, each with its own mover in MOVERS; drawing is at the bottom.
// This whole module only reads game state and listens for events; randomness always uses lookRandom (it only affects looks, never gameplay).

import { on } from './events.js';
import { juice } from './juice.js';
import { stain, splatFruit } from './stains.js';
import { drawParticle } from './particle-art.js';
import { lookRandom, TAU } from './util.js';
import { effectScale, standardDrops } from './budget.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const PARTICLES = {
  max: 650, // cap on particles in the scene, once full no new ones spawn (shipped: 650, and it drops the oldest 30 instead; the syllabus says "stop spawning past the cap", and the tutorial edition follows the syllabus)

  // "Size" = fruit radius ÷ 15: strawberry 1, apple 1.27, boss 5.5. The bigger, the more it sprays and the farther it goes
  dropBase: 6, // juice splash: minimum number of drops (shipped: 6)
  dropPerSize: 5, // extra drops per size step (shipped: 5)
  dropMax: 26, // maximum number of drops (shipped: 26)
  dropSpeed: 260, // splash starting speed (shipped: 260, plus size × dropSpeedPerSize)
  dropSpeedPerSize: 50, // extra starting speed per size step (shipped: 50)
  dropSpread: [0.25, 1], // multiplier on each drop's starting speed: a wide range, some fly far and some just fall at the feet (shipped: .25-1)
  dropBias: [0.2, 0.9], // how much each drop is carried along the "knockback direction" (shipped: .2-.9)
  dropDrag: 5, // drag rate: speed decays like e^(-drag × seconds), so at 5 a drop keeps about 37% of its speed after 0.2 s (shipped: 5)
  dropRadius: [2.2, 5.5], // radius of each drop (shipped: 2.2-5.5)
  dropLife: [0.22, 0.5], // seconds each drop lives, shrinking slowly during that time (shipped: .22-.5)

  chunkBase: 2, // pulp chunks: minimum number of chunks (shipped: 2)
  chunkPerSize: 2, // extra chunks per size step (shipped: 2)
  chunkMax: 10, // maximum number of chunks (shipped: 10)
  chunkSpeed: 170, // chunk horizontal starting speed (shipped: 170)
  chunkSpeedPerSize: 30, // extra speed per size step (shipped: 30)
  chunkSize: 4.5, // chunk size, then multiplied by a random .5 to 1 (shipped: 3; in a 1920×1080 video that's only a few pixels and you can't tell it's a chunk, so the tutorial edition makes it bigger; the shipped value goes in the weak preset)
  chunkSizePerSize: 1.6, // extra size per size step (shipped: 1.6)
  chunkUp: [160, 380], // starting speed of chunks bouncing up (shipped: 160-380)
  chunkLife: [0.7, 1.2], // seconds chunks live, fading out over the last 25% (shipped: .7-1.2)
  gravity: 950, // gravity on chunks (shipped: 950)
  bounce: 0.42, // fraction of speed a chunk keeps when it bounces off the ground, a minus sign means the direction flips (shipped: -.42)
  groundFriction: 0.55, // how much horizontal speed a chunk keeps after each bounce (shipped: .55)

  dustCount: 14, // boss lands: how many puffs of dust it kicks up (shipped: about 14)
  dustSpeed: [20, 90], // speed the dust drifts outward (shipped: 20-90)
  dustRadius: [5, 11], // dust radius, which later swells 2.4 times (shipped: 5-11)
  dustLife: [0.3, 0.55], // seconds the dust lives (shipped: .3-.55)
  dustAlpha: 0.4, // opacity of the dust when it first appears, then it fades out (shipped: .4)
};

// Juice color for each kind of fruit (shipped: j in 05_enemies.js). The boss is a watermelon
const JUICE_COLORS = {
  strawberry: ['#ff3d5e', '#ff5c79', '#e8284c'],
  blueberry: ['#4f6dff', '#6a5cff', '#3a52e0'],
  apple: ['#8be04a', '#a5ea5f', '#6fce33'],
  cherry: ['#e8173f', '#c40d35', '#ff3d5e'],
  slice: ['#ff5d7e', '#ff7d97', '#35c765'],
  bossMelon: ['#ff5d7e', '#ff7d97', '#35c765'],
};

export const particles = [];

export function resetParticles() {
  particles.length = 0;
}

const range = ([min, max]) => lookRandom(min, max);
const pick = (list) => list[Math.floor(lookRandom(0, list.length))];

// Every particle enters through here: once full, nothing more is accepted
function add(particle) {
  if (particles.length < PARTICLES.max) particles.push({ t: 0, ...particle });
}

// Sparks: the trail (trail.js) needs them
export const addSpark = (x, y, vx, vy, color, life, radius) => add({ kind: 'spark', x, y, vx, vy, color, life, radius });

// Which direction this fruit was knocked away in: the hit event fires first and the kill event after, so we note it at hit and use it at kill
const lastDirection = new WeakMap();

function killDirection(fruit) {
  const dir = lastDirection.get(fruit);
  if (dir) return dir;
  const angle = lookRandom(0, TAU); // no hit direction on record (a cherry you knocked away, the minions that burst when the boss goes down): any direction
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

// How many drops this fruit sprays. Lesson 9: the more fruit on the field, the fewer drops (budget.js); with it off, it's the original formula
function dropCount(size) {
  const base = PARTICLES.dropBase + size * PARTICLES.dropPerSize;
  if (!juice.readable) return Math.min(PARTICLES.dropMax, Math.floor(base));
  const bySize = base / (PARTICLES.dropBase + PARTICLES.dropPerSize); // strawberry 1, bigger fruit a bit more
  return Math.min(PARTICLES.dropMax, Math.max(1, Math.round(standardDrops() * bySize)));
}

// Chunks shrink too: keep at least 1, otherwise big scenes show no chunks at all
function chunkCount(size) {
  const count = Math.min(PARTICLES.chunkMax, Math.floor(PARTICLES.chunkBase + size * PARTICLES.chunkPerSize));
  return juice.readable ? Math.max(1, Math.round(count * effectScale())) : count;
}

function sprayDrops(x, y, colors, size, dir) {
  const count = dropCount(size);
  const speed = PARTICLES.dropSpeed + size * PARTICLES.dropSpeedPerSize;
  for (let i = 0; i < count; i++) {
    const angle = lookRandom(0, TAU);
    const s = speed * range(PARTICLES.dropSpread);
    const bias = speed * range(PARTICLES.dropBias); // add a share of speed along the knockback direction
    add({
      kind: 'drop', x, y,
      vx: Math.cos(angle) * s + dir.x * bias,
      vy: Math.sin(angle) * s + dir.y * bias,
      radius: range(PARTICLES.dropRadius), color: pick(colors), life: range(PARTICLES.dropLife),
    });
  }
}

function sprayChunks(x, y, colors, size, dir) {
  const count = chunkCount(size);
  const speed = PARTICLES.chunkSpeed + size * PARTICLES.chunkSpeedPerSize;
  for (let i = 0; i < count; i++) {
    const angle = lookRandom(0, TAU);
    const s = speed * lookRandom(0.3, 1);
    add({
      kind: 'chunk', x, y, z: lookRandom(4, 14), vz: range(PARTICLES.chunkUp), // z is the height off the ground, chunks bounce up and then fall back down
      vx: Math.cos(angle) * s + dir.x * speed * 0.6,
      vy: Math.sin(angle) * s + dir.y * speed * 0.6,
      rotation: lookRandom(0, TAU), spin: lookRandom(-12, 12), bounced: false,
      radius: (PARTICLES.chunkSize + size * PARTICLES.chunkSizePerSize) * lookRandom(0.5, 1),
      color: pick(colors), life: range(PARTICLES.chunkLife),
    });
  }
}

function puffDust(x, y, spread) {
  for (let i = 0; i < PARTICLES.dustCount; i++) {
    const angle = lookRandom(0, TAU);
    const s = range(PARTICLES.dustSpeed);
    add({
      kind: 'dust', x: x + Math.cos(angle) * lookRandom(0, spread), y: y + Math.sin(angle) * lookRandom(0, spread),
      vx: Math.cos(angle) * s, vy: Math.sin(angle) * s,
      radius: range(PARTICLES.dustRadius), life: range(PARTICLES.dustLife), alpha: PARTICLES.dustAlpha,
    });
  }
}

// -- Every simulation step: each kind of particle moves its own way --
function moveDrop(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const drag = Math.exp(-PARTICLES.dropDrag * dt); // high drag: they slow down fast after spraying out
  p.vx *= drag;
  p.vy *= drag;
}

function moveChunk(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.z += p.vz * dt;
  p.vz -= PARTICLES.gravity * dt;
  p.rotation += p.spin * dt;
  if (p.z >= 0) return;
  p.z = 0; // landed: bounce back up with part of its speed (every landing, until it expires); horizontal speed and spin take a cut
  if (!p.bounced) stain(p.x, p.y, p.color, p.radius * 0.9); // the first landing leaves a small mark
  p.vz *= -PARTICLES.bounce;
  p.vx *= PARTICLES.groundFriction;
  p.vy *= PARTICLES.groundFriction;
  p.spin *= 0.5;
  p.bounced = true;
}

// Dust has no forces on it, it just drifts
const moveDust = (p, dt) => { p.x += p.vx * dt; p.y += p.vy * dt; };
const moveSpark = (p, dt) => { moveDrop(p, dt); }; // sparks move like juice drops: sprayed out, slowed by drag
const MOVERS = { drop: moveDrop, chunk: moveChunk, dust: moveDust, spark: moveSpark };

export function updateParticles(dt) {
  if (!juice.particles) return;
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.t += dt;
    MOVERS[p.kind](p, dt);
    if (p.t >= p.life) {
      if (p.kind === 'drop') stain(p.x, p.y, p.color, p.radius * 1.25); // a juice drop lands: a bit more on the ground
      particles[i] = particles[particles.length - 1]; // swap with the last one, then remove it, faster than splice
      particles.pop();
    }
  }
}

export function drawParticles(ctx) {
  if (!juice.particles) return;
  for (const p of particles) drawParticle(ctx, p);
  ctx.globalAlpha = 1;
}

// -- Listening for events --
on('hit', (fruit, damage, info) => {
  if (juice.particles && info.dirX !== undefined) lastDirection.set(fruit, { x: info.dirX, y: info.dirY });
});

on('kill', (fruit) => {
  if (!juice.particles) return;
  const colors = JUICE_COLORS[fruit.type.name];
  const size = fruit.radius / 15;
  const dir = killDirection(fruit);
  splatFruit(fruit, colors, dir);
  sprayDrops(fruit.x, fruit.y, colors, size, dir);
  sprayChunks(fruit.x, fruit.y, colors, size, dir);
});

on('bossSlam', (boss) => {
  if (juice.particles) puffDust(boss.x, boss.y, boss.radius);
});

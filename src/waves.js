// Spawning: one wave is 24 seconds, each wave drops more fruit, and faster.
// Fruit don't walk in from off screen, they drop into the arena from the sky.
// Every 5th wave is a boss wave: no timer, the wave only changes when the boss goes down.

import { emit } from './events.js';
import { fruits, spawnFruit } from './fruits.js';
import { blender, heal } from './blender.js';
import { stats } from './upgrades.js';
import { addPoints } from './score.js';
import { ARENA, WIDTH, HEIGHT } from './arena.js';
import { spawnBoss } from './boss.js';
import { random, random01, TAU } from './util.js';

export const WAVE_LENGTH = 24; // seconds
const BREATHER = 3.5; // The last few seconds of each wave drop almost no fruit, giving you a breather
export const BOSS_EVERY = 5; // One boss every 5 waves
const BOSS_ENTRANCE = 1.1; // How long after a boss wave starts the boss drops from the sky
const BOSS_CLEAR_TIME = 3.2; // How long after the boss goes down until the wave changes

// [fruit, spawn probability weight, first wave it appears in]
const MIX = [
  ['strawberry', 10, 1],
  ['blueberry', 3, 2],
  ['apple', 4.5, 3],
  ['cherry', 2, 4],
];

export const waves = {};

export function resetWaves() {
  waves.number = 1;
  waves.time = 0;
  waves.spawnBudget = 0; // Builds up to 1, then spawn fruit once
  waves.eventsDone = 0;
  waves.boss = null; // The boss on the field (null if there is none)
  waves.bossSpawned = false; // Has this wave's boss appeared?
  waves.bossDown = false; // Has this wave's boss gone down?
  waves.bossKills = 0;
}

export function updateWaves(dt) {
  waves.time += dt;
  const w = waves.number;
  const bossWave = w % BOSS_EVERY === 0;
  if (bossWave) {
    if (!waves.bossSpawned && waves.time > BOSS_ENTRANCE) {
      waves.bossSpawned = true;
      spawnBoss(w);
    } else if (waves.bossDown && waves.time > BOSS_CLEAR_TIME) {
      nextWave();
      return;
    }
  } else if (waves.time >= WAVE_LENGTH) {
    nextWave(); // On the frame the wave changes, only change the wave; the next frame starts spawning the new one
    return;
  }

  let rate = Math.min(1.5 + 0.5 * w, 10.5); // Spawns per second
  if (bossWave) rate *= waves.bossDown ? 0 : 0.28; // Boss waves have far fewer minions, and once the boss is down, none at all
  else if (waves.time > WAVE_LENGTH - BREATHER) rate *= 0.1;
  if (w === 1 && waves.time < 1.2) rate = 11; // Opening: pour out a handful first
  const cap = Math.min(22 + 12 * w, 200); // Max fruit on the field

  let alive = 0;
  for (const fruit of fruits) if (!fruit.dead) alive += 1;

  waves.spawnBudget += rate * dt;
  while (waves.spawnBudget >= 1) {
    waves.spawnBudget -= 1;
    if (alive < cap) {
      spawnMix(w);
      alive += 1;
    }
  }

  // From wave 3 on, a raid hits 8 s into each wave; from wave 7 on, another at 17 s (boss waves have no raids)
  if (bossWave) return;
  if (w >= 3 && waves.eventsDone === 0 && waves.time > 8) {
    waves.eventsDone = 1;
    startEvent(w);
  }
  if (w >= 7 && waves.eventsDone === 1 && waves.time > 17) {
    waves.eventsDone = 2;
    startEvent(w);
  }
}

function nextWave() {
  waves.number += 1;
  emit('waveStart', waves.number); // A new wave starts, with the wave number: the sound listens for this
  waves.time = 0;
  waves.eventsDone = 0;
  waves.bossSpawned = false;
  waves.bossDown = false;
  addPoints(100 * waves.number);
  if (blender.hp < stats.maxHp && waves.number <= 12) heal(1);
}

function weightOf([, weight, firstWave], w) {
  if (w < firstWave) return 0;
  let result = weight;
  if (w === firstWave) result *= 1.8; // In the wave where a new fruit debuts, spawn it more often
  if (firstWave >= 4 && w > 10) result *= 1 + (w - 10) * 0.07;
  return result;
}

function pickFruit(w) {
  let total = 0;
  for (const entry of MIX) total += weightOf(entry, w);
  let roll = random01() * total;
  for (const entry of MIX) {
    roll -= weightOf(entry, w);
    if (roll < 0) return entry[0];
  }
  return 'strawberry';
}

function spawnMix(w) {
  const type = pickFruit(w);
  const point = findSpawnPoint(Math.max(215, 330 - 10 * w));
  if (type === 'blueberry') {
    // Blueberries come five at a time
    for (let i = 0; i < 5; i++) {
      const x = point.x + random(-40, 40);
      const y = point.y + random(-40, 40);
      spawnFruit('blueberry', x, y, w, { fallTime: 0.55 + random(0, 0.25) });
    }
  } else {
    spawnFruit(type, point.x, point.y, w);
  }
}

// Find a landing spot far enough from the blender. If 14 tries all fail, use the last one.
function findSpawnPoint(minDistance) {
  const left = ARENA.left + 30;
  const right = ARENA.right - 30;
  const top = ARENA.top + 30;
  const bottom = ARENA.bottom - 30;
  let x = 0;
  let y = 0;
  for (let attempt = 0; attempt < 14; attempt++) {
    if (random01() < 0.6) {
      // Hugging the wall
      const side = Math.floor(random(0, 4));
      const margin = random(30, 110);
      if (side === 0) { x = random(left, right); y = ARENA.top + margin; }
      if (side === 1) { x = random(left, right); y = ARENA.bottom - margin; }
      if (side === 2) { x = ARENA.left + margin; y = random(top, bottom); }
      if (side === 3) { x = ARENA.right - margin; y = random(top, bottom); }
    } else {
      x = random(left, right);
      y = random(top, bottom);
    }
    if (Math.hypot(x - blender.x, y - blender.y) >= minDistance) break;
  }
  return { x, y };
}

function startEvent(w) {
  if (random01() < 0.5) {
    // Surround: a ring of fruit drops around you at once
    const count = Math.round(12 + w);
    const radius = Math.min(WIDTH, HEIGHT) * 0.36;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU;
      const type = i % 3 === 0 ? 'apple' : 'strawberry';
      spawnFruit(type, blender.x + Math.cos(angle) * radius, blender.y + Math.sin(angle) * radius, w, { fallTime: 0.95 });
    }
  } else {
    // Blueberry rain
    const count = Math.round(18 + 2 * w);
    for (let i = 0; i < count; i++) {
      const point = findSpawnPoint(160);
      spawnFruit('blueberry', point.x, point.y, w, { fallTime: 0.5 + random(0, 1) });
    }
  }
}

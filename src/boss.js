// The boss: Mega Melon. Appears every 5 waves, can't be knocked away by the ball, and has to be beaten to death.
// It is a fruit in fruits (so the ball, fruit-on-fruit bumps and explosions all work on it as usual),
// only "how it wants to move" is taken over by this file: chase you -> stand still and telegraph -> jump over -> catch its breath after landing, four states in turn.

import { fruits, spawnFruit, smashFruit } from './fruits.js';
import { blender, hurtBlender } from './blender.js';
import { waves } from './waves.js';
import { dropHeart } from './gems.js';
import { ARENA, WIDTH, HEIGHT } from './arena.js';
import { clamp, random, TAU } from './util.js';
import { emit } from './events.js';

export const BOSS_NAME = 'Mega Melon';

const SLAM_RADIUS = 150; // impact range of the landing
const JUMP_TIME = 0.5; // how long from takeoff to landing
const RAGE_HP = 0.5; // below half health it goes into a rage: every action gets faster

// four states
const CHASE = 0; // chase you
export const WARN = 1; // stand still, and remember where you are standing now
const JUMP = 2; // slide in a straight line to the spot just remembered, takes no damage in the air
const REST = 3; // catch its breath after landing

// Waves 5, 10, 15... the boss shows up. k is which boss this is
export function spawnBoss(wave) {
  const k = wave / 5;
  // the original game has three bosses taking turns, and each round adds 110% health. The dry version has only the melon, but the formula stays
  const lap = Math.floor((k - 1) / 3);
  const boss = spawnFruit('bossMelon', WIDTH / 2, Math.max(ARENA.top + 140, HEIGHT * 0.28), wave, {
    fallTime: 1.5,
    hpMultiplier: (1 + 1.1 * lap) * (1 + 0.15 * (k - 1)),
  });
  boss.phase = CHASE;
  boss.phaseTime = 1.2; // the first chase lasts only 1.2 seconds
  boss.landX = 0; // landing spot remembered during the telegraph
  boss.landY = 0;
  boss.jumpX = 0; // takeoff position
  boss.jumpY = 0;
  boss.air = false;
  waves.boss = boss;
  emit('bossEnter', boss); // the boss starts falling from the sky: the visual effects listen for this (camera zooms out)
  return boss;
}

// Every frame: returns the speed the boss "wants". While jumping, the position is set directly, not through speed.
export function bossThink(boss, dt) {
  const rage = boss.hp < boss.maxHp * RAGE_HP;
  boss.phaseTime -= dt;

  if (boss.phase === CHASE) {
    const dx = blender.x - boss.x;
    const dy = blender.y - boss.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (boss.phaseTime <= 0) {
      boss.phase = WARN;
      boss.phaseTime = rage ? 0.6 : 0.85;
      boss.landX = clamp(blender.x, ARENA.left + boss.radius, ARENA.right - boss.radius);
      boss.landY = clamp(blender.y, ARENA.top + boss.radius, ARENA.bottom - boss.radius);
    }
    return { x: (dx / distance) * boss.speed, y: (dy / distance) * boss.speed };
  }

  if (boss.phase === WARN) {
    if (boss.phaseTime <= 0) {
      boss.phase = JUMP;
      boss.phaseTime = JUMP_TIME;
      boss.jumpX = boss.x;
      boss.jumpY = boss.y;
      boss.air = true;
    }
  } else if (boss.phase === JUMP) {
    const t = 1 - Math.max(0, boss.phaseTime) / JUMP_TIME;
    boss.jump = t; // how far along the jump is (only used by drawing to work out the height, see fall.js)
    boss.x = boss.jumpX + (boss.landX - boss.jumpX) * t;
    boss.y = boss.jumpY + (boss.landY - boss.jumpY) * t;
    boss.vx = 0;
    boss.vy = 0;
    if (boss.phaseTime <= 0) {
      boss.air = false;
      boss.jump = 0;
      boss.phase = REST;
      boss.phaseTime = rage ? 0.8 : 1.3;
      slam(boss);
    }
  } else if (boss.phaseTime <= 0) {
    boss.phase = CHASE;
    boss.phaseTime = rage ? 1.5 : 2.6;
  }
  return { x: 0, y: 0 }; // telegraph, jump and rest all stand still
}

// Landing: hurts you, pushes nearby fruit away, sprays three melon slices
function slam(boss) {
  emit('bossSlam', boss); // carries the boss itself: the visual effects listen for this (squash, the shake after, dust)
  if (Math.hypot(blender.x - boss.x, blender.y - boss.y) < SLAM_RADIUS + blender.radius - 12) hurtBlender(boss);

  for (const fruit of fruits) {
    if (fruit === boss || fruit.dead || fruit.fallTime > 0) continue;
    const dx = fruit.x - boss.x;
    const dy = fruit.y - boss.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance >= SLAM_RADIUS + 60) continue;
    const push = 500 / Math.sqrt(fruit.mass) / distance;
    fruit.vx += dx * push;
    fruit.vy += dy * push;
  }

  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * TAU + random(0, 1);
    const x = boss.x + Math.cos(angle) * boss.radius;
    const y = boss.y + Math.sin(angle) * boss.radius;
    spawnFruit('slice', x, y, waves.number, { fallTime: 0, grace: 1.1, vx: Math.cos(angle) * 400, vy: Math.sin(angle) * 400 });
  }
}

// The boss is smashed (called by smashFruit, which has already handled score, XP and the kill event):
// clear the field, drop a heart, one more level-up card pick, and go to the next wave after 3.2 seconds.
export function bossDown(boss) {
  emit('bossDown', boss); // the boss goes down, carries the boss itself: the visual effects listen for this (camera shake)
  waves.boss = null;
  waves.bossDown = true;
  waves.bossKills += 1;
  waves.time = 0; // count 3.2 seconds from now

  for (const fruit of fruits) {
    if (fruit.dead || fruit.fallTime > 0) continue;
    smashFruit(fruit, 'boss'); // all the minions on the field burst together, scored as usual, dropping gems
  }
  dropHeart(boss.x, boss.y);
  blender.pendingLevelUps += 1;
}

// Fruit: rush at you, bite when they touch you, and get smashed when their health runs out.

import { blender, hurtBlender } from './blender.js';
import { ARENA, keepInArena } from './arena.js';
import { countSmash } from './score.js';
import { dropGem, dropHeart } from './gems.js';
import { stats } from './upgrades.js';
import { random, random01, lookRandom, TAU } from './util.js';
import { drawFruit, drawFruitShadow } from './fruit-art.js';
import { bossThink, bossDown } from './boss.js';
import { emit } from './events.js';
import { juice } from './juice.js';
import { fruitLift, shadowScale, drawLandingRing } from './fall.js';
import { squashScale } from './squash.js';
import { tiltOf } from './wobble.js';
import { pulseScale } from './cherry.js';
import { applyBiteTransform } from './warn-look.js';

export const FRUIT_TYPES = {
  strawberry: { radius: 15, hp: 8, speed: 86, mass: 1, xp: 1, points: 10, gemColor: '#ff3d5e' },
  blueberry: { radius: 9.5, hp: 3, speed: 128, mass: 0.4, xp: 1, points: 8, gemColor: '#4f7bff' },
  apple: { radius: 19, hp: 24, speed: 66, mass: 1.9, xp: 2, points: 20, gemColor: '#3fd96b' },
  cherry: { radius: 15, hp: 10, speed: 150, mass: 0.9, xp: 3, points: 35, gemColor: '#ff3d5e', bomb: true },
  // Watermelon slice: pieces the boss sprays out when it lands; never spawned on their own (see boss.js)
  slice: { radius: 14, hp: 9, speed: 150, mass: 0.8, xp: 1, points: 12, gemColor: '#ff5d7e' },
  // Boss: Mega Melon. Mass 70, can't be bumped or knocked away; its whole behavior is written in boss.js
  bossMelon: { radius: 82, hp: 580, speed: 44, mass: 70, xp: 40, points: 2000, gemColor: '#3fd96b', boss: true, biteWindup: 0.6 },
};
for (const [name, type] of Object.entries(FRUIT_TYPES)) type.name = name;

const STEER = 7; // how much per second a fruit corrects its velocity toward "the direction it wants to go"
const FLY_FRICTION = 2.3; // fraction of speed lost per second when knocked flying
const BITE_WINDUP = 0.45; // after reaching you, how long to wait before biting down
const CHERRY_TRIGGER = 82; // a cherry this close to you ignites its fuse
const CHERRY_FUSE = 0.8;

export const fruits = [];
let stepCount = 0;

// The later the wave, the tougher and faster the fruit
export function spawnFruit(typeName, x, y, wave, options = {}) {
  const type = FRUIT_TYPES[typeName];
  const w = wave - 1;
  let hpScale = 1 + 0.11 * w + 0.01 * w * w;
  if (wave > 15) hpScale *= Math.pow(1.07, wave - 15);
  if (type.boss) hpScale = 1; // the boss's health doesn't grow with the wave, it's set separately by options.hpMultiplier
  const speedScale = 1 + Math.min(0.5, 0.014 * w);
  const hp = type.hp * hpScale * (options.hpMultiplier ?? 1);

  const fruit = {
    type,
    x,
    y,
    vx: options.vx ?? 0,
    vy: options.vy ?? 0,
    radius: type.radius,
    mass: type.mass,
    hp,
    maxHp: hp,
    speed: type.speed * speedScale * random(0.9, 1.1),
    wobble: random(0, TAU), // rhythm of the side-to-side snaking while walking, different for each fruit
    wobbleOffset: random(0, 100),
    fallTime: options.fallTime ?? 0.62, // time falling from the sky, during which it can't be hit and doesn't bite
    fallMax: options.fallTime ?? 0.62, // how long it falls at the start (drawing needs it to compute "how far it has fallen")
    jump: 0, // boss jump progress 0 to 1, 0 means not jumping (for drawing)
    sq: 0, // how squashed it is, positive is flat and wide, negative is stretched, 0 is the original shape (for drawing, gameplay must not read it)
    sqv: 0, // rate of change of sq, like a spring's velocity (for drawing)
    walkPhase: lookRandom(0, TAU), // rhythm of the side-to-side walking sway, different for each fruit (for drawing; don't mix it up with the wobble above that gameplay uses)
    flash: 0, // turns white when hit, seconds remaining (for drawing, counts down in simulation time)
    spin: 0, // angle spun out when knocked flying, goes back to 0 after landing (for drawing)
    pulsePhase: 0, // pulse phase of a cherry about to explode (for drawing)
    grace: options.grace ?? 0, // just landed or just finished a bite: it doesn't bite during this time
    hitCooldown: 0, // after being hit by the ball, how long before it can be hit again
    bumpCooldown: 0, // after being bumped by another fruit, how long before it can be bumped again
    sweepCooldown: 0, // after being swept by the chain, how long before it can be swept again
    flyTime: 0, // > 0 means it's being knocked flying
    impact: 0, // damage dealt when it flies out and crashes into others (only meaningful while flyTime > 0, reset to 0 on landing)
    biteTime: 0, // > 0 means it's getting ready to bite
    fuse: 0, // the cherry's fuse, > 0 means it's ignited
    friendly: false, // a cherry you knocked out: its explosion doesn't hurt you
    dead: false,
  };
  keepInArena(fruit, fruit.radius);
  fruits.push(fruit);
  return fruit;
}

export function updateFruits(dt) {
  for (const fruit of fruits) {
    if (fruit.dead) continue;

    if (fruit.fallTime > 0) {
      fruit.fallTime -= dt;
      if (fruit.fallTime <= 0) {
        fruit.grace = Math.max(fruit.grace, 0.4);
        emit('land', fruit); // landed: the visual effects listen for this (when the boss lands the camera shakes and springs back)
      }
      continue;
    }

    fruit.hitCooldown -= dt;
    fruit.bumpCooldown -= dt;
    fruit.sweepCooldown -= dt;
    fruit.grace -= dt;
    fruit.wobble += dt * 9;

    if (fruit.fuse > 0) {
      fruit.fuse -= dt;
      if (fruit.fuse <= 0) {
        blowUp(fruit);
        continue;
      }
    }

    if (fruit.flyTime > 0) {
      fruit.flyTime -= dt;
      const friction = Math.exp(-FLY_FRICTION * dt);
      fruit.vx *= friction;
      fruit.vy *= friction;
      if (fruit.flyTime <= 0 || fruit.vx * fruit.vx + fruit.vy * fruit.vy < 240 * 240) {
        fruit.flyTime = 0;
        fruit.impact = 0;
      }
    } else if (fruit.biteTime > 0 && !fruit.type.boss) {
      fruit.vx = 0; // stands still while getting ready to bite (except the boss: it keeps chasing during the windup)
      fruit.vy = 0;
    } else {
      const want = think(fruit, dt);
      if (fruit.air) continue; // boss is in the air: its position comes from the jump itself, skip the movement, wall hits and biting below
      const k = Math.min(1, STEER * dt);
      fruit.vx += (want.x - fruit.vx) * k;
      fruit.vy += (want.y - fruit.vy) * k;
    }

    fruit.x += fruit.vx * dt;
    fruit.y += fruit.vy * dt;
    bounceOffWalls(fruit);
    if (!fruit.dead) tryToBite(fruit, dt);
  }

  // Fruit-to-fruit collisions only need to run every two frames
  stepCount += 1;
  if (stepCount % 2 === 1) bumpFruits();

  // Remove smashed fruit from the list
  for (let i = fruits.length - 1; i >= 0; i--) {
    if (fruits[i].dead) fruits.splice(i, 1);
  }
}

// Where a fruit wants to go (returns the velocity it wants)
function think(fruit, dt) {
  if (fruit.type.boss) return bossThink(fruit, dt);

  const dx = blender.x - fruit.x;
  const dy = blender.y - fruit.y;
  const distance = Math.hypot(dx, dy) || 1;
  const ux = dx / distance;
  const uy = dy / distance;

  if (fruit.type.bomb) {
    if (fruit.fuse > 0) return { x: 0, y: 0 };
    if (distance < CHERRY_TRIGGER) {
      fruit.fuse = CHERRY_FUSE;
      fruit.friendly = false;
    }
    return { x: ux * fruit.speed, y: uy * fruit.speed };
  }

  // Walk toward you, with a bit of side-to-side snaking
  const sway = Math.sin(fruit.wobble * 0.6 + fruit.wobbleOffset) * 0.4;
  return { x: (ux - uy * sway) * fruit.speed, y: (uy + ux * sway) * fruit.speed };
}

function bounceOffWalls(fruit) {
  const r = fruit.radius;
  let hit = 0; // speed of the wall hit
  if (fruit.x < ARENA.left + r) {
    fruit.x = ARENA.left + r;
    if (fruit.vx < 0) { hit = Math.max(hit, -fruit.vx); fruit.vx *= -0.55; }
  } else if (fruit.x > ARENA.right - r) {
    fruit.x = ARENA.right - r;
    if (fruit.vx > 0) { hit = Math.max(hit, fruit.vx); fruit.vx *= -0.55; }
  }
  if (fruit.y < ARENA.top + r) {
    fruit.y = ARENA.top + r;
    if (fruit.vy < 0) { hit = Math.max(hit, -fruit.vy); fruit.vy *= -0.55; }
  } else if (fruit.y > ARENA.bottom - r) {
    fruit.y = ARENA.bottom - r;
    if (fruit.vy > 0) { hit = Math.max(hit, fruit.vy); fruit.vy *= -0.55; }
  }

  // Hitting a wall when knocked flying hurts
  if (fruit.flyTime > 0 && hit > 260) {
    if (fruit.fuse > 0) blowUp(fruit);
    else hurtFruit(fruit, fruit.impact * (1 + hit / 900), { cause: 'wall' });
  }
}

function tryToBite(fruit, dt) {
  const reach = fruit.radius * 0.72 + blender.radius;
  const dx = blender.x - fruit.x;
  const dy = blender.y - fruit.y;
  const distanceSquared = dx * dx + dy * dy;

  if (fruit.biteTime > 0) {
    const interrupted = fruit.flyTime > 0 || fruit.hitCooldown > 0 || fruit.fuse > 0;
    const escaped = distanceSquared > (reach + 18) * (reach + 18);
    if (interrupted || escaped) {
      fruit.biteTime = 0;
      return;
    }
    fruit.biteTime -= dt;
    if (fruit.biteTime <= 0) {
      fruit.biteTime = 0;
      fruit.grace = 0.7;
      hurtBlender(fruit);
    }
  } else if (
    !fruit.type.bomb &&
    fruit.flyTime <= 0 &&
    fruit.grace <= 0 &&
    fruit.fuse <= 0 &&
    blender.invincible <= 0 &&
    distanceSquared < reach * reach
  ) {
    fruit.biteTime = fruit.type.biteWindup ?? BITE_WINDUP;
  }
}

// Fruit push each other away; a flying fruit hitting others passes damage and speed along (bowling)
function bumpFruits() {
  for (let i = 0; i < fruits.length; i++) {
    const a = fruits[i];
    if (a.dead || a.fallTime > 0 || a.air) continue;
    for (let j = i + 1; j < fruits.length; j++) {
      if (a.dead) break; // a may get smashed in this loop (or explode), so no need to compare any more
      const b = fruits[j];
      if (b.dead || b.fallTime > 0 || b.air) continue;

      const reach = a.radius + b.radius;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (Math.abs(dx) >= reach || Math.abs(dy) >= reach) continue;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared >= reach * reach) continue;

      // Push apart: the heavy one is pushed less, the light one more
      const distance = Math.sqrt(distanceSquared) || 0.01;
      const nx = dx / distance;
      const ny = dy / distance;
      const overlap = (reach - distance) * 0.6;
      const totalMass = a.mass + b.mass;
      a.x -= nx * overlap * (b.mass / totalMass);
      a.y -= ny * overlap * (b.mass / totalMass);
      b.x += nx * overlap * (a.mass / totalMass);
      b.y += ny * overlap * (a.mass / totalMass);

      if (a.flyTime <= 0 && b.flyTime <= 0) continue;
      const hitter = a.flyTime > 0 ? a : b;
      const other = hitter === a ? b : a;

      if (hitter.fuse > 0 && hitter.friendly) {
        blowUp(hitter);
        continue;
      }
      if (other.bumpCooldown > 0) continue;
      if (Math.hypot(hitter.vx, hitter.vy) <= 280) continue;

      other.bumpCooldown = 0.22;
      const damage = hitter.impact;
      const share = Math.min(1, (0.55 * hitter.mass) / other.mass);
      hitter.impact *= 0.72;
      other.vx += hitter.vx * share;
      other.vy += hitter.vy * share;
      hitter.vx *= 0.75;
      hitter.vy *= 0.75;
      if (other.flyTime <= 0 && other.mass < 3.5 && !other.type.bomb) {
        other.impact = damage * 0.5;
        other.flyTime = 0.5;
      }
      hurtFruit(other, damage, { cause: 'bump', dirX: hitter === a ? nx : -nx, dirY: hitter === a ? ny : -ny });
    }
  }
}

// Deal damage. Returns true if this hit smashed it.
// info.cause is "what hit it": 'ball', 'wall', 'bump', 'blast', 'shove'
export function hurtFruit(fruit, damage, info) {
  if (fruit.air) return false; // boss is in the air, takes no damage
  if (fruit.dead || fruit.fallTime > 0) return false;
  emit('hit', fruit, damage, info);
  fruit.hp -= damage;
  if (fruit.hp <= 0) {
    smashFruit(fruit, info.cause);
    return true;
  }
  return false;
}

export function smashFruit(fruit, cause) {
  if (fruit.dead) return;
  fruit.dead = true; // mark it as smashed; it is removed from the fruits list at the end of this frame
  emit('kill', fruit, cause);
  countSmash(fruit, cause);
  dropGem(fruit.x, fruit.y, fruit.type.xp, fruit.type.gemColor);
  if (blender.hp < stats.maxHp && random01() < 0.008) dropHeart(fruit.x, fruit.y);
  if (fruit.type.boss) bossDown(fruit);
}

// Ball hits a cherry: no damage, it ignites right away and gets knocked flying
export function igniteCherry(cherry, dirX, dirY, speed) {
  const throwSpeed = Math.min(Math.max(speed * 0.9, 320), 1500);
  cherry.fuse = 0.5;
  cherry.friendly = true;
  cherry.vx = dirX * throwSpeed;
  cherry.vy = dirY * throwSpeed;
  cherry.flyTime = 0.9;
  cherry.impact = 1;
}

function blowUp(cherry) {
  if (cherry.friendly) {
    smashFruit(cherry, 'blast'); // a cherry you knocked out counts as yours
    explode(cherry.x, cherry.y, 108, 42 * stats.damage, true);
  } else {
    cherry.dead = true; // a cherry that blows up by itself gives no points
    explode(cherry.x, cherry.y, 100, 30, false);
  }
}

function explode(x, y, radius, damage, friendly) {
  emit('explode', x, y); // cherry explodes, with the explosion center: the visual effects listen for this (camera shake)
  for (const fruit of fruits) {
    if (fruit.dead || fruit.fallTime > 0) continue;
    const dx = fruit.x - x;
    const dy = fruit.y - y;
    const distance = Math.hypot(dx, dy);
    if (distance >= radius + fruit.radius) continue;

    const falloff = 1 - (distance / (radius + fruit.radius)) * 0.5; // only half the damage at the edge
    const push = 520 / Math.sqrt(fruit.mass) / (distance || 1);
    fruit.vx += dx * push;
    fruit.vy += dy * push;
    if (fruit.type.bomb) {
      // a nearby cherry gets ignited: chain explosion
      if (fruit.fuse <= 0) {
        fruit.fuse = 0.5 + random(0, 0.14);
        fruit.friendly = friendly;
      }
    } else {
      hurtFruit(fruit, damage * falloff, { cause: 'blast', dirX: dx / (distance || 1), dirY: dy / (distance || 1) });
    }
  }
  // A cherry you didn't knock out, exploding on you, costs health
  if (!friendly && Math.hypot(blender.x - x, blender.y - y) < radius * 0.8 + blender.radius) hurtBlender({ x, y });
}

// "Shockwave" upgrade: a heavy hit while on fire shoves nearby fruit away and damages them
export function shockwave(x, y, radius, damage, skip, push) {
  for (const fruit of fruits) {
    if (fruit === skip || fruit.dead || fruit.fallTime > 0) continue;
    const dx = fruit.x - x;
    const dy = fruit.y - y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance >= radius + fruit.radius) continue;
    const k = push / Math.sqrt(fruit.mass) / distance;
    fruit.vx += dx * k;
    fruit.vy += dy * k;
    hurtFruit(fruit, damage, { cause: 'blast', dirX: dx / distance, dirY: dy / distance });
  }
}

// When the blender gets bitten: all fruit within 190 are knocked flying, each loses 8 health
export function knockFruitsAway(x, y) {
  for (const fruit of fruits) {
    if (fruit.dead || fruit.fallTime > 0 || fruit.type.boss) continue; // the boss isn't shoved away
    const dx = fruit.x - x;
    const dy = fruit.y - y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance >= 190) continue;
    const k = 720 / Math.sqrt(fruit.mass) / distance;
    fruit.vx = dx * k;
    fruit.vy = dy * k;
    fruit.grace = 0.8;
    if (!fruit.type.bomb) {
      fruit.flyTime = 0.55;
      fruit.impact = 0.01;
      hurtFruit(fruit, 8, { cause: 'shove', dirX: dx / distance, dirY: dy / distance });
    }
  }
}

export function drawFruits(ctx) {
  // The dry version: fruit still in the sky aren't drawn at all, they just appear with a "pop" on landing.
  // The easing version: fruit in the sky are drawn too, just lifted up, with a shadow and a landing ring added.
  const visible = (fruit) => fruit.fallTime <= 0 || juice.ease;

  // Draw all the shadows first, so a fruit isn't covered by someone else's shadow
  for (const fruit of fruits) {
    if (visible(fruit)) drawFruitShadow(ctx, fruit, juice.ease ? shadowScale(fruit) : 1);
  }
  if (juice.ease) {
    for (const fruit of fruits) drawLandingRing(ctx, fruit);
  }
  for (const fruit of fruits) {
    if (!visible(fruit)) continue;
    ctx.save();
    if (juice.ease) ctx.translate(0, -fruitLift(fruit));
    if (juice.squash) {
      const [sx, sy] = squashScale(fruit);
      ctx.translate(fruit.x, fruit.y); // transform around the fruit's center, or it would shrink off to the side
      ctx.rotate(tiltOf(fruit)); // tilt first, then squash: the squash direction tilts with the body
      const pulse = pulseScale(fruit); // Homework: the cherry swells and shrinks when about to explode
      ctx.scale(sx * pulse, sy * pulse);
      ctx.translate(-fruit.x, -fruit.y);
    }
    applyBiteTransform(ctx, fruit); // Lesson 9: swells and shakes when getting ready to bite
    drawFruit(ctx, fruit, blender);
    ctx.restore();
  }
}

// Level up: six cards, each with levels. All the levels add up to the numbers in stats.
// Other files only read stats, and don't care which card made a number bigger.

import { random01 } from './util.js';
import { heal } from './blender.js';

export const UPGRADES = [
  { id: 'heavy', name: 'Heavy Ball', description: 'Damage +25%, and a bigger ball.', max: 5, weight: 1.2, plain: false },
  { id: 'chain', name: 'Long Chain', description: 'Reach +14%. Wider swings, harder to control.', max: 4, weight: 1, plain: true },
  { id: 'heart', name: 'Extra Heart', description: 'Max hearts +1, and heals one heart.', max: 3, weight: 0.7, plain: true },
  { id: 'shock', name: 'Shockwave', description: 'Heavy hits while on fire send out a shockwave.', max: 5, weight: 1, plain: false },
  { id: 'twin', name: 'Twin Flails', description: 'A second ball on its own chain.', max: 2, weight: 0.32, plain: false, rare: true },
  { id: 'frenzy', name: 'Combo Frenzy', description: 'Combos last longer. Higher combo, more damage.', max: 4, weight: 0.8, plain: false },
];
// plain: a card that only adds numbers. Half the chance of being drawn, and every hand has at least one card that isn't plain.

export const levels = {}; // For example { heavy: 2, twin: 1 }
export const stats = {};

export function level(id) {
  return levels[id] || 0;
}

function recalculate() {
  stats.damage = 1 + 0.25 * level('heavy');
  stats.ballRadius = 19 * (1 + 0.08 * level('heavy'));
  stats.chainLength = 118 * (1 + 0.14 * level('chain'));
  stats.maxHp = 3 + level('heart');
  stats.ballCount = 1 + level('twin');
  stats.shockLevel = level('shock');
  stats.frenzyLevel = level('frenzy');
  stats.comboTime = 2.2 + 0.45 * level('frenzy');
  stats.critChance = 0.04;
}

export function resetUpgrades() {
  for (const id of Object.keys(levels)) delete levels[id];
  recalculate();
}

export function applyUpgrade(upgrade) {
  levels[upgrade.id] = level(upgrade.id) + 1;
  recalculate();
  if (upgrade.id === 'heart') heal(1);
}

function weightOf(upgrade) {
  return upgrade.weight * (level(upgrade.id) > 0 ? 1.35 : 1) * (upgrade.plain ? 0.5 : 1);
}

// Draw one by weight; the one drawn is removed from the pool.
function drawOne(pool) {
  let total = 0;
  for (const upgrade of pool) total += weightOf(upgrade);
  let roll = random01() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weightOf(pool[i]);
    if (roll <= 0) return pool.splice(i, 1)[0];
  }
  return pool.pop();
}

// The three cards shown to the player for this level up.
export function rollChoices() {
  const pool = UPGRADES.filter((upgrade) => level(upgrade.id) < upgrade.max);
  const hand = [];
  while (hand.length < 3 && pool.length > 0) hand.push(drawOne(pool));

  // Guarantee: if all three are plain, swap the last one for one that isn't plain
  const special = pool.filter((upgrade) => !upgrade.plain);
  if (hand.length > 0 && hand.every((upgrade) => upgrade.plain) && special.length > 0) {
    hand[hand.length - 1] = drawOne(special);
  }
  return hand;
}

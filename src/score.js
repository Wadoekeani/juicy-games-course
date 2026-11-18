// Score and combo.

import { stats } from './upgrades.js';

export const score = {};

const MULTI_SMASH_WINDOW = 0.3; // smashing 4 or more fruit within this short a time counts as one "multi-smash"
const WALL_BONUS = 25; // extra points for knocking a fruit into a wall and smashing it

export function resetScore() {
  score.points = 0;
  score.combo = 0;
  score.comboTimer = 0;
  score.bestCombo = 0;
  score.smashed = 0;
  score.multiSmash = 0;
  score.multiSmashTimer = 0;
  score.wallBonusCooldown = 0;
}

export function addPoints(points) {
  score.points += points;
}

// Called once for every fruit smashed. cause is "how it died": 'ball', 'wall', 'bump', 'blast'...
export function countSmash(fruit, cause) {
  score.smashed += 1;
  score.combo += 1;
  score.comboTimer = stats.comboTime;
  score.bestCombo = Math.max(score.bestCombo, score.combo);
  score.multiSmash += 1;
  score.multiSmashTimer = MULTI_SMASH_WINDOW;
  score.points += Math.round(fruit.type.points * (1 + score.combo * 0.05));

  if (cause === 'wall' && score.wallBonusCooldown <= 0) {
    score.wallBonusCooldown = 0.5;
    score.points += WALL_BONUS;
  }
}

export function breakCombo() {
  score.combo = 0;
  score.comboTimer = 0;
}

export function updateScore(dt) {
  if (score.combo > 0) {
    score.comboTimer -= dt;
    if (score.comboTimer <= 0) score.combo = 0;
  }
  if (score.multiSmashTimer > 0) {
    score.multiSmashTimer -= dt;
    if (score.multiSmashTimer <= 0) {
      if (score.multiSmash >= 4) score.points += score.multiSmash * score.multiSmash * 5;
      score.multiSmash = 0;
    }
  }
  score.wallBonusCooldown -= dt;
}

// The high score is stored in the browser. Private mode may not be able to store it, and if it can't, never mind.
const BEST_KEY = 'juice-riot-course-best';

export function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(points) {
  try {
    localStorage.setItem(BEST_KEY, String(points));
  } catch {
    // Not being able to store it doesn't affect the game
  }
}

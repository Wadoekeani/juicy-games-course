// Gem: drops when a fruit is smashed. Walk into it to pick it up; picking it up gives XP.
// Now and then the drop is a heart, which heals a little when picked up.

import { blender, gainXp, heal } from './blender.js';
import { INK, BERRY, heartPath } from './art.js';
import { emit } from './events.js';

export const gems = [];

const PICKUP_DISTANCE = 22; // the blender's center must be this close to the gem to pick it up
const MAX_ON_FLOOR = 240; // too many on the floor are counted as picked up right away, so the screen doesn't fill up

export function dropGem(x, y, value, color) {
  if (gems.length > MAX_ON_FLOOR) {
    gainXp(value);
    return;
  }
  gems.push({ kind: 'xp', x, y, value, color });
}

export function dropHeart(x, y) {
  gems.push({ kind: 'heart', x, y, value: 1, color: BERRY });
}

export function updateGems() {
  for (let i = gems.length - 1; i >= 0; i--) {
    const gem = gems[i];
    if (Math.hypot(blender.x - gem.x, blender.y - gem.y) > PICKUP_DISTANCE) continue;
    gems.splice(i, 1);
    emit('pickup', gem);
    if (gem.kind === 'xp') gainXp(gem.value);
    else heal(gem.value);
  }
}

export function drawGems(ctx) {
  ctx.lineJoin = 'round';
  for (const gem of gems) {
    if (gem.kind === 'heart') {
      ctx.beginPath();
      heartPath(ctx, gem.x, gem.y, 9);
      ctx.fillStyle = BERRY;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      continue;
    }
    // Diamond gem, the same color as the fruit that dropped it
    ctx.beginPath();
    ctx.moveTo(gem.x, gem.y - 7);
    ctx.lineTo(gem.x + 5.5, gem.y);
    ctx.lineTo(gem.x, gem.y + 7);
    ctx.lineTo(gem.x - 5.5, gem.y);
    ctx.closePath();
    ctx.fillStyle = gem.color;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gem.x - 1.5, gem.y - 3.5);
    ctx.lineTo(gem.x + 0.5, gem.y - 1);
    ctx.lineTo(gem.x - 2.2, gem.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fill();
  }
}

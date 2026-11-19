// UI: XP bar, level, health, score, wave number, combo.
// The dry version: numbers always show the current value directly, with no animation at all.
// UI version (juice.ui): the score rolls, numbers bump, the XP bar eases and glows, hearts break. This file only "draws"; how much to move is all decided by hud-fx.js.

import { blender } from './blender.js';
import { score } from './score.js';
import { waves, WAVE_LENGTH } from './waves.js';
import { stats } from './upgrades.js';
import { BOSS_NAME } from './boss.js';
import { INK, PAPER, BERRY, CITRUS, FONT, drawText, heartPath, starPath } from './art.js';
import { WIDTH } from './arena.js';
import { TAU } from './util.js';
import { friendlyColor } from './warn-look.js';
import { heartbeat, LOWHP } from './lowhp.js';
import { HUDFX, shownScore, bumpOf, comboWobble, comboRainbow, xpView, drawXpGlow, drawBadgeRing, isBreaking, drawBrokenHeart } from './hud-fx.js';

const U = 1.125; // base unit of the UI
const LEFT = 12 * U;
const RIGHT = WIDTH - 12 * U;
const TOP = 12 * U;
const CENTER = WIDTH / 2;
const SCORE_Y = TOP + 53 * U;

export function drawHud(ctx) {
  drawXpBar(ctx);
  drawHearts(ctx);
  drawText(ctx, String(shownScore()), CENTER, SCORE_Y, 36 * U * (1 + bumpOf('score') * HUDFX.scoreBump), PAPER);
  drawText(ctx, `Wave ${waves.number}`, CENTER, SCORE_Y + 30 * U, 15 * U, CITRUS);
  if (waves.number % 5 !== 0) drawWaveProgress(ctx); // boss waves have no timer
  if (waves.boss) drawBossBar(ctx);
  if (score.combo >= 3) drawCombo(ctx);
}

function drawXpBar(ctx) {
  const xp = xpView(); // with juice.ui off this is "the current value, no animation"
  const y = TOP + 22 * U;
  const height = 22 * U;
  const iconSize = 40 * U;
  const x = LEFT + 42 * U;
  const width = RIGHT - iconSize - 6 * U - x;
  const top = y - height / 2;
  const progress = xp.progress;

  ctx.save();
  ctx.translate(0, y);
  ctx.scale(1, xp.barScale); // the whole bar swells a bit when picking up gems or past 80%
  ctx.translate(0, -y);
  ctx.beginPath();
  ctx.roundRect(x, top, width, height, height / 2);
  ctx.fillStyle = 'rgba(42, 20, 56, 0.85)';
  ctx.fill();

  if (progress > 0) {
    ctx.save();
    ctx.clip();
    const gradient = ctx.createLinearGradient(x, 0, x + width, 0);
    gradient.addColorStop(0, '#ffd23f');
    gradient.addColorStop(1, '#ff9420');
    ctx.fillStyle = gradient;
    ctx.fillRect(x, top, width * progress, height);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.fillRect(x, top, width * progress, height * 0.3);
    ctx.restore();
  }

  ctx.beginPath();
  ctx.roundRect(x, top, width, height, height / 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  drawXpGlow(ctx, { x, top, width, height }, xp);
  ctx.restore();
  drawText(ctx, `${Math.floor(blender.xp)}/${blender.xpNeeded}`, x + width / 2, y + U, height * 0.64, PAPER, 'center', width * 0.8);

  drawCardsIcon(ctx, x + width + 6 * U + iconSize / 2, y, (iconSize / 30) * xp.iconScale);
  drawLevelBadge(ctx, LEFT + 22 * U, y, 22 * U * xp.badgeScale);
  drawBadgeRing(ctx, LEFT + 22 * U, y, 22 * U, xp);
}

// The three small cards at the end of the XP bar: a reminder that "when it's full you can draw a card"
function drawCardsIcon(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  for (const [rotation, dx, dy] of [[-0.45, -9, 2], [0.45, 9, 2], [0, 0, 0]]) {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(rotation);
    ctx.beginPath();
    ctx.roundRect(-9, -12, 18, 24, 4);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (rotation === 0) {
      ctx.beginPath();
      starPath(ctx, 0, 1, 5, 6.5, 2.8, -Math.PI / 2);
      ctx.fillStyle = friendlyColor(BERRY); // drawing a level-up card is good news, so no danger red
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawLevelBadge(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fillStyle = CITRUS;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.78, 0, TAU);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(42, 20, 56, 0.35)';
  ctx.stroke();
  ctx.font = `${radius * 1.15}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.fillText(String(blender.level), x, y + radius * 0.06);
}

function drawHearts(ctx) {
  const y = TOP + 58 * U;
  for (let i = 0; i < stats.maxHp; i++) {
    const x = LEFT + 14 * U + i * 28 * U;
    const full = i < blender.hp;
    const last = full && i === blender.hp - 1;
    const jump = last ? 1 + bumpOf('heart') * HUDFX.heartBump : 1; // the last heart bumps when hurt or healed
    const beat = last ? heartbeat() : 0; // Lesson 9: with only the last heart left, it grows and jumps up with the heartbeat
    const size = 11 * U * jump * (1 + LOWHP.heartGrow * beat);
    ctx.beginPath();
    heartPath(ctx, x, y - LOWHP.heartLift * beat * U, size);
    ctx.fillStyle = full ? BERRY : 'rgba(42, 20, 56, 0.35)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (full) {
      ctx.beginPath();
      ctx.arc(x - 0.45 * size, y - 0.4 * size, 0.2 * size, 0, TAU);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fill();
    }
    if (isBreaking(i)) drawBrokenHeart(ctx, x, y, 11 * U); // the heart that just broke: two halves fly apart
  }
}

function drawWaveProgress(ctx) {
  const width = 70 * U;
  const y = SCORE_Y + 42 * U;
  ctx.fillStyle = 'rgba(42, 20, 56, 0.6)';
  ctx.fillRect(CENTER - width / 2, y, width, 4 * U);
  ctx.fillStyle = CITRUS;
  ctx.fillRect(CENTER - width / 2, y, (width * Math.min(waves.time, WAVE_LENGTH)) / WAVE_LENGTH, 4 * U);
}

// Boss health bar: when health changes, the length jumps straight to the new value
function drawBossBar(ctx) {
  const boss = waves.boss;
  const width = Math.min(520 * U, WIDTH * 0.72);
  const height = 16 * U;
  const x = CENTER - width / 2;
  const y = SCORE_Y + 56 * U;
  const ratio = Math.max(0, Math.min(1, boss.hp / boss.maxHp));

  ctx.beginPath();
  ctx.roundRect(x, y, width, height, height / 2);
  ctx.fillStyle = 'rgba(42, 20, 56, 0.8)';
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = ratio < 0.5 ? BERRY : '#ff5d7e'; // after the rage, switch to a deeper red
  ctx.fillRect(x, y, width * ratio, height);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.fillRect(x, y, width * ratio, height * 0.35);
  ctx.restore();

  ctx.beginPath();
  ctx.roundRect(x, y, width, height, height / 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  drawText(ctx, BOSS_NAME, CENTER, y + height + 13 * U, 15 * U, PAPER, 'center', width);
}

function drawCombo(ctx) {
  const combo = score.combo;
  const y = SCORE_Y + (waves.boss ? 140 : 80) * U; // when there is a boss bar, move down to make room
  const size = (26 + Math.min(combo, 120) * 0.2) * U * (1 + bumpOf('combo') * HUDFX.comboBump); // bump on every smash
  let color = PAPER;
  if (combo >= 25) color = CITRUS;
  if (combo >= 50) color = '#ff9420';
  if (combo >= 100) color = comboRainbow(BERRY); // UI version: rainbow color at 100+ combo (avoiding red)

  ctx.save();
  ctx.translate(CENTER, y);
  ctx.rotate(comboWobble()); // the higher the combo, the stronger the wobble
  drawText(ctx, `×${combo}`, 0, 0, size, color);
  ctx.restore();
  drawText(ctx, 'Combo', CENTER, y + size * 0.62 + 4 * U, 12 * U, PAPER);

  // How long until the combo breaks
  const barWidth = 64 * U;
  const barY = y + size * 0.62 + 13 * U;
  ctx.fillStyle = 'rgba(42, 20, 56, 0.6)';
  ctx.fillRect(CENTER - barWidth / 2, barY, barWidth, 4 * U);
  ctx.fillStyle = color;
  ctx.fillRect(CENTER - barWidth / 2, barY, (barWidth * score.comboTimer) / stats.comboTime, 4 * U);
}

// The three screens drawn over the game: start, level-up pick one of three, results.
// The dry version: everything appears and disappears directly, with no entrance animation at all.
// Easing version (juice.ease): the three level-up cards pop up one after another from below.
// UI version (juice.ui): the level-up screen pauses for a moment first, the background slowly dims, the title pops in, and after picking, the chosen card flies to the blender and the others fall off screen.

import { WIDTH, HEIGHT } from './arena.js';
import { INK, PAPER, PURPLE, BERRY, CITRUS, FONT, BODY_FONT, drawText, drawSprite, heartPath } from './art.js';
import { takeClick, takeKey } from './input.js';
import { level } from './upgrades.js';
import { ballSprite } from './flail.js';
import { TAU } from './util.js';
import { juice } from './juice.js';
import { dealPose, easeOutBack } from './ease.js';
import { openPose, levelUpExit, beginExit, exitPose, exitDim } from './levelup-fx.js';
import { burstConfetti, CONFETTI } from './confetti.js';
import { friendlyColor } from './warn-look.js';

const CX = WIDTH / 2;
const CY = HEIGHT / 2;

function dim(ctx, strength = 1) {
  ctx.fillStyle = `rgba(42, 20, 56, ${0.62 * strength})`; // strength: 0 is fully bright, 1 is fully dark (used for the slow dimming of the level-up screen)
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function isInside(point, box) {
  return point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;
}

// Button with a hard shadow
function drawButton(ctx, box, label, fill, textColor) {
  ctx.beginPath();
  ctx.roundRect(box.x, box.y + 9, box.width, box.height, 22);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.width, box.height, 22);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.font = `900 32px ${BODY_FONT}`; // Bagel Fat One has no CJK characters, so use the system bold font for them
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(label, box.x + box.width / 2, box.y + box.height / 2 + 2);
}

// -- Start screen ------------------------------

const START_BUTTON = { x: CX - 110, y: CY + 60, width: 220, height: 64 };

export function drawTitle(ctx) {
  dim(ctx);
  drawText(ctx, 'JUICE RIOT', CX, CY - 90, 96, CITRUS);
  drawText(ctx, 'Tutorial Edition', CX, CY - 20, 26, PAPER);
  drawButton(ctx, START_BUTTON, 'Start', CITRUS, INK);
  drawText(ctx, 'Move the mouse in circles to swing the flail', CX, CY + 180, 20, PAPER);
}

// Start with a click or the space bar
export function titleWantsStart() {
  const click = takeClick();
  const key = takeKey();
  return Boolean(click) || key === 'Space' || key === 'Enter';
}

// -- Level up, pick one of three ----------------------------

const CARD_WIDTH = 214;
const CARD_HEIGHT = 226;
const CARD_GAP = 14;
const CARD_TOP = 250;

function cardBox(index) {
  const totalWidth = CARD_WIDTH * 3 + CARD_GAP * 2;
  return { x: CX - totalWidth / 2 + index * (CARD_WIDTH + CARD_GAP), y: CARD_TOP, width: CARD_WIDTH, height: CARD_HEIGHT };
}

// How long the level-up screen has been open. The screen is drawn on a canvas, so there are no CSS animations to use,
// so we keep the time ourselves: the main loop passes in the elapsed time every frame.
let openTime = 0;

export function openLevelUpScreen() {
  openTime = 0;
  if (juice.ui) burstConfetti(CONFETTI.levelUpCount); // level-up confetti
}

export function updateLevelUpScreen(dt) {
  openTime += dt;
}

export function drawLevelUp(ctx, choices) {
  const open = openPose(openTime);
  dim(ctx, juice.ui ? open.dim : 1);
  drawLevelUpTitle(ctx, open);
  choices.forEach((upgrade, index) => {
    const pose = entrancePose(index, open);
    ctx.save();
    if (pose && placeCard(ctx, cardBox(index), pose)) drawCard(ctx, upgrade, index);
    ctx.restore();
  });
}

// The "Level Up!" title: in the UI version it pops in after the hit stop (easeOutBack), and nothing is drawn before that
function drawLevelUpTitle(ctx, open) {
  if (!juice.ui) return drawText(ctx, 'Level Up!', CX, 190, 58, CITRUS);
  if (open.title < 0) return;
  const pop = easeOutBack(open.title);
  ctx.save();
  ctx.translate(CX, 190);
  ctx.scale(pop, pop);
  drawText(ctx, 'Level Up!', 0, 0, 58, CITRUS);
  ctx.restore();
}

// The pose of card number index right now. Returns null if it's not its turn yet and there's nothing to draw
function entrancePose(index, open) {
  if (juice.ui && open.cardTime < 0) return null;
  if (!juice.ease) return STILL;
  return dealPose(index, juice.ui ? open.cardTime : openTime);
}

const STILL = { y: 0, rotate: 0, scale: 1, alpha: 1 }; // no easing: the cards sit directly at their final position

// Move the canvas to the card's "current position, angle and size": rotate and scale around the card's center. Returns false if it's invisible and there's nothing to draw
function placeCard(ctx, box, pose) {
  if (pose.alpha <= 0) return false;
  ctx.globalAlpha = pose.alpha;
  ctx.translate(box.x + box.width / 2 + (pose.x ?? 0), box.y + box.height / 2 + pose.y);
  ctx.rotate(pose.rotate);
  ctx.scale(pose.scale, pose.scale);
  ctx.translate(-(box.x + box.width / 2), -(box.y + box.height / 2));
  return true;
}

// The exit after picking: the chosen card flies to the blender, the others fall off screen, the background comes back to bright. Drawn over the game that has already resumed
export function startLevelUpExit(choices, picked) {
  if (juice.ui) beginExit(choices, choices.indexOf(picked), openPose(openTime).dim);
}

export function drawLevelUpExit(ctx) {
  const exit = levelUpExit();
  if (!exit) return;
  dim(ctx, exitDim());
  const order = exit.cards.map((_, i) => i).sort((a, b) => (a === exit.chosen) - (b === exit.chosen)); // draw the chosen one last, stacked on top
  for (const index of order) {
    const box = cardBox(index);
    ctx.save();
    if (placeCard(ctx, box, exitPose(index, { x: box.x + box.width / 2, y: box.y + box.height / 2 }))) drawCard(ctx, exit.cards[index], index);
    ctx.restore();
  }
}

function drawCard(ctx, upgrade, index) {
  const box = cardBox(index);
  const middle = box.x + box.width / 2;

  ctx.beginPath();
  ctx.roundRect(box.x, box.y + 8, box.width, box.height, 20);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.width, box.height, 20);
  if (upgrade.rare) {
    const gradient = ctx.createLinearGradient(box.x, box.y, box.x + box.width * 0.4, box.y + box.height);
    gradient.addColorStop(0, '#fff3b0');
    gradient.addColorStop(1, CITRUS);
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = PAPER;
  }
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = '#b9a3cf';
  ctx.fillText(String(index + 1), box.x + 12, box.y + 10); // shortcut key

  drawIcon(ctx, upgrade.id, middle, box.y + 52);

  // Name (a new card gets a "NEW" tag after it, and the two are centered together)
  const isNew = level(upgrade.id) === 0;
  ctx.font = `900 20px ${BODY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  const nameWidth = ctx.measureText(upgrade.name).width;
  const nameX = isNew ? middle - 19 : middle;
  ctx.fillText(upgrade.name, nameX, box.y + 108);
  if (isNew) drawNewTag(ctx, nameX + nameWidth / 2 + 23, box.y + 107);

  drawPips(ctx, upgrade, middle, box.y + 134);

  ctx.font = `700 14px ${BODY_FONT}`;
  ctx.fillStyle = '#5a3d70';
  const lines = wrap(ctx, upgrade.description, box.width - 32);
  lines.forEach((line, i) => ctx.fillText(line, middle, box.y + 162 + i * 19));
}

function drawNewTag(ctx, x, y) {
  ctx.beginPath();
  ctx.roundRect(x - 15, y - 10, 30, 20, 10);
  ctx.fillStyle = friendlyColor(BERRY); // a new card is good news, so no danger red
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.font = `700 12px ${BODY_FONT}`;
  ctx.fillStyle = PAPER;
  ctx.fillText('NEW', x, y + 1);
}

// Level cells: bright green is what you already have, yellow is the one that lights up after you pick
function drawPips(ctx, upgrade, middle, y) {
  const current = level(upgrade.id);
  const width = upgrade.max * 12 + (upgrade.max - 1) * 4;
  for (let i = 0; i < upgrade.max; i++) {
    ctx.beginPath();
    ctx.roundRect(middle - width / 2 + i * 16, y - 4, 12, 8, 4);
    ctx.fillStyle = i < current ? '#3fd96b' : i === current ? CITRUS : '#d9cbe8';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
}

// Break at spaces: measure one word at a time
function wrap(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (ctx.measureText(line + ' ' + word).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = line ? line + ' ' + word : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawIcon(ctx, id, x, y) {
  const ball = ballSprite();
  if (id === 'heavy') drawSprite(ctx, ball, x, y, 1.1);
  if (id === 'twin') {
    drawSprite(ctx, ball, x - 16, y + 6, 0.7);
    drawSprite(ctx, ball, x + 16, y - 6, 0.7);
  }
  if (id === 'chain') {
    ctx.beginPath();
    ctx.moveTo(x - 28, y + 20);
    ctx.lineTo(x + 28, y - 20);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = '#c9cfe6';
    ctx.lineWidth = 4.4;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (id === 'heart') {
    ctx.beginPath();
    heartPath(ctx, x, y + 2, 20);
    ctx.fillStyle = BERRY;
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  if (id === 'shock') {
    for (const radius of [30, 22]) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#7fb0ff';
      ctx.stroke();
    }
    drawSprite(ctx, ball, x, y, 0.55);
  }
  if (id === 'frenzy') drawText(ctx, '×10', x, y, 34, '#ff9420');
}

// Which card was clicked, or 1 / 2 / 3 pressed. Returns the chosen card, or null if none was chosen.
export function pickCard(choices) {
  if (juice.ui && openPose(openTime).cardTime < 0) {
    takeClick(); // the cards haven't appeared yet: clicks and keys in this time are thrown away, so a stray click in combat doesn't pick a card you can't see
    takeKey();
    return null;
  }
  const click = takeClick();
  if (click) {
    for (let i = 0; i < choices.length; i++) {
      if (isInside(click, cardBox(i))) return choices[i];
    }
  }
  const key = takeKey();
  const index = ['Digit1', 'Digit2', 'Digit3'].indexOf(key);
  return index >= 0 && index < choices.length ? choices[index] : null;
}

// -- Results ----------------------------------

const PANEL = { x: CX - 270, y: CY - 230, width: 540, height: 440 };
const AGAIN_BUTTON = { x: CX - 140, y: PANEL.y + PANEL.height - 96, width: 280, height: 64 };

export function drawGameOver(ctx, result) {
  dim(ctx);
  ctx.beginPath();
  ctx.roundRect(PANEL.x, PANEL.y + 10, PANEL.width, PANEL.height, 26);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height, 26);
  ctx.fillStyle = '#3b1d5a';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();

  drawText(ctx, 'Squeezed Dry!', CX, PANEL.y + 52, 44, CITRUS);
  if (result.newBest) drawText(ctx, 'New Best!', CX + 170, PANEL.y + 98, 20, friendlyColor(BERRY)); // a new best is good news, so no danger red
  drawText(ctx, String(result.points), CX, PANEL.y + 126, 72, PAPER);

  const rows = [
    ['Wave Reached', String(result.wave)],
    ['Fruit Smashed', String(result.smashed)],
    ['Best Combo', `×${result.bestCombo}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = PANEL.y + 186 + i * 46;
    ctx.beginPath();
    ctx.roundRect(PANEL.x + 60, y, PANEL.width - 120, 38, 12);
    ctx.fillStyle = PURPLE;
    ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `700 16px ${BODY_FONT}`;
    ctx.fillStyle = PAPER;
    ctx.fillText(label, PANEL.x + 78, y + 19);
    ctx.textAlign = 'right';
    ctx.font = `20px ${FONT}`;
    ctx.fillText(value, PANEL.x + PANEL.width - 78, y + 20);
  });

  drawButton(ctx, AGAIN_BUTTON, 'Play Again', BERRY, PAPER);
}

export function gameOverWantsRestart() {
  const click = takeClick();
  const key = takeKey();
  return (click && isInside(click, AGAIN_BUTTON)) || key === 'Space' || key === 'Enter';
}

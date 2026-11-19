// How fruit are drawn. The body is drawn once into a texture and stored, the face is drawn separately every frame.

import { INK, LEAF, BERRY, makeSprite, drawSprite, roundBody, circlePath, starPath, inked, gloss, outlineWidth } from './art.js';
import { TAU } from './util.js';
import { juice } from './juice.js';
import { pupilOffset, isKnockedOut, drawKnockedOutEyes } from './face.js';
import { TELEGRAPH, warnClock, biteProgress, fuseIsWhite } from './warn-look.js';
import { flashEnabled } from './settings.js';

function strawberry(ctx, r) {
  const body = () => {
    ctx.moveTo(0, 1.12 * r);
    ctx.bezierCurveTo(-1.3 * r, 0.25 * r, -1.2 * r, -0.98 * r, 0, -0.74 * r);
    ctx.bezierCurveTo(1.2 * r, -0.98 * r, 1.3 * r, 0.25 * r, 0, 1.12 * r);
    ctx.closePath();
  };
  const seeds = () => {
    ctx.fillStyle = '#ffe27a';
    const spots = [[-0.48, -0.2], [0.42, -0.26], [0, 0.08], [-0.36, 0.36], [0.38, 0.3], [0, 0.64], [-0.04, -0.44]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.ellipse(sx * r, sy * r, 0.07 * r, 0.11 * r, 0, 0, TAU);
      ctx.fill();
    }
  };
  roundBody(ctx, r, body, '#ff3d5e', seeds);
  ctx.beginPath();
  starPath(ctx, 0, -0.8 * r, 5, 0.66 * r, 0.24 * r, -Math.PI / 2, 0.62); // leaf crown
  inked(ctx, LEAF, outlineWidth(r) * 0.8);
  gloss(ctx, -0.45 * r, -0.34 * r, 0.2 * r, 0.11 * r);
}

function blueberry(ctx, r) {
  roundBody(ctx, r, () => circlePath(ctx, r), '#4f6dff');
  ctx.beginPath();
  starPath(ctx, 0, -0.42 * r, 5, 0.42 * r, 0.2 * r, -Math.PI / 2); // calyx on top
  ctx.fillStyle = '#232b85';
  ctx.fill();
  gloss(ctx, -0.42 * r, -0.2 * r, 0.22 * r, 0.12 * r);
}

function apple(ctx, r) {
  // Draw the stem and leaves first, the fruit body covers their roots
  ctx.beginPath();
  ctx.moveTo(0, -0.6 * r);
  ctx.quadraticCurveTo(0.02 * r, -0.95 * r, 0.18 * r, -1.2 * r);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.3 * r;
  ctx.stroke();
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 0.14 * r;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0.5 * r, -1.02 * r, 0.36 * r, 0.17 * r, -0.5, 0, TAU);
  inked(ctx, LEAF, outlineWidth(r) * 0.8);

  const body = () => {
    ctx.moveTo(0, -0.62 * r);
    ctx.bezierCurveTo(-0.55 * r, -1.14 * r, -1.28 * r, -0.6 * r, -1.06 * r, 0.12 * r);
    ctx.bezierCurveTo(-0.9 * r, 0.88 * r, -0.3 * r, 1.14 * r, 0, 0.9 * r);
    ctx.bezierCurveTo(0.3 * r, 1.14 * r, 0.9 * r, 0.88 * r, 1.06 * r, 0.12 * r);
    ctx.bezierCurveTo(1.28 * r, -0.6 * r, 0.55 * r, -1.14 * r, 0, -0.62 * r);
    ctx.closePath();
  };
  roundBody(ctx, r, body, '#8be04a');
  gloss(ctx, -0.5 * r, -0.36 * r, 0.22 * r, 0.12 * r);
}

function cherry(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(-0.5 * r, 0.1 * r);
  ctx.quadraticCurveTo(-0.3 * r, -0.8 * r, 0.15 * r, -1.15 * r);
  ctx.moveTo(0.52 * r, 0.2 * r);
  ctx.quadraticCurveTo(0.5 * r, -0.6 * r, 0.15 * r, -1.15 * r);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.3 * r;
  ctx.stroke();
  ctx.strokeStyle = LEAF;
  ctx.lineWidth = 0.13 * r;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0.55 * r, -1.1 * r, 0.38 * r, 0.17 * r, 0.3, 0, TAU);
  inked(ctx, LEAF, outlineWidth(r) * 0.8);

  for (const [cx, cy] of [[-0.52, 0.36], [0.5, 0.46]]) {
    ctx.save();
    ctx.translate(cx * r, cy * r);
    const small = 0.62 * r;
    roundBody(ctx, small, () => circlePath(ctx, small), '#e8173f');
    gloss(ctx, -0.24 * r, -0.24 * r, 0.15 * r, 0.08 * r);
    ctx.restore();
  }
}

// Watermelon slice: a triangle of melon flesh, with a ring of white rind and green rind underneath
function slice(ctx, r) {
  const body = () => {
    ctx.moveTo(0, -1.05 * r);
    ctx.lineTo(1.08 * r, 0.34 * r);
    ctx.quadraticCurveTo(0, 1.3 * r, -1.08 * r, 0.34 * r);
    ctx.closePath();
  };
  const rind = () => {
    ctx.beginPath();
    ctx.moveTo(1.08 * r, 0.34 * r);
    ctx.quadraticCurveTo(0, 1.3 * r, -1.08 * r, 0.34 * r);
    ctx.lineWidth = 0.66 * r;
    ctx.strokeStyle = '#effbe8';
    ctx.stroke();
    ctx.lineWidth = 0.38 * r;
    ctx.strokeStyle = '#35c765';
    ctx.stroke();
    ctx.fillStyle = INK;
    for (const [sx, sy] of [[0, -0.35], [-0.3, 0.1], [0.3, 0.1]]) {
      ctx.beginPath();
      ctx.ellipse(sx * r, sy * r, 0.07 * r, 0.12 * r, 0, 0, TAU);
      ctx.fill();
    }
  };
  roundBody(ctx, r, body, '#ff5d7e', rind);
}

// Boss: Mega Melon. Five times bigger than a normal fruit, wearing a crown.
function bossMelon(ctx, r) {
  const stripes = () => {
    ctx.strokeStyle = '#168a47';
    ctx.lineWidth = 0.13 * r;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, i * 0.31 * r, 1.03 * r, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.stroke();
  };
  roundBody(ctx, r, () => circlePath(ctx, r), '#35c765', stripes);
  gloss(ctx, -0.45 * r, -0.45 * r, 0.24 * r, 0.11 * r);
  crown(ctx, 0, -1.08 * r, 0.8 * r, 0.44 * r);
}

// Crown: three points, with three rubies along the bottom
function crown(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy - h / 2);
  ctx.lineTo(cx - w / 4, cy);
  ctx.lineTo(cx, cy - 0.7 * h);
  ctx.lineTo(cx + w / 4, cy);
  ctx.lineTo(cx + w / 2, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.closePath();
  inked(ctx, '#ffd23f', Math.max(2.5, w * 0.07));
  ctx.fillStyle = BERRY;
  for (const k of [-0.3, 0, 0.3]) {
    ctx.beginPath();
    ctx.arc(cx + k * w, cy + 0.22 * h, 0.06 * w, 0, TAU);
    ctx.fill();
  }
}

// For each kind of fruit: how it's drawn, how big its texture is (in radii), where the eyes are
const LOOKS = {
  strawberry: { draw: strawberry, width: 2.9, height: 3, eyes: [0.34, -0.05] },
  blueberry: { draw: blueberry, width: 2.8, height: 2.8, eyes: [0.34, -0.05] },
  apple: { draw: apple, width: 2.9, height: 3.1, eyes: [0.34, -0.05] },
  cherry: { draw: cherry, width: 3, height: 3.1, eyes: [0.5, 0.42] },
  slice: { draw: slice, width: 3, height: 3, eyes: [0.3, 0.12] },
  bossMelon: { draw: bossMelon, width: 2.6, height: 3.1, eyes: [0.34, -0.05] },
};

const sprites = {};
const whiteSprites = {};

function spriteFor(type) {
  if (!sprites[type.name]) {
    const look = LOOKS[type.name];
    const r = type.radius;
    sprites[type.name] = makeSprite(look.width * r, look.height * r, (ctx) => look.draw(ctx, r));
  }
  return sprites[type.name];
}

// All-white silhouette: draw the original look first, then use source-atop to turn every color white, keeping the shape (the alpha)
function whiteSpriteFor(type) {
  if (!whiteSprites[type.name]) {
    const look = LOOKS[type.name];
    const r = type.radius;
    whiteSprites[type.name] = makeSprite(look.width * r, look.height * r, (ctx) => {
      look.draw(ctx, r);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = '#fff';
      ctx.fillRect(-look.width * r, -look.height * r, look.width * r * 2, look.height * r * 2);
    });
  }
  return whiteSprites[type.name];
}

// All-red silhouette: same as the white silhouette, only the color is the red of danger. Laid over the fruit during the bite windup
const redSprites = {};

function redSpriteFor(type) {
  if (!redSprites[type.name]) {
    const look = LOOKS[type.name];
    const r = type.radius;
    redSprites[type.name] = makeSprite(look.width * r, look.height * r, (ctx) => {
      look.draw(ctx, r);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = '#ff2d4f';
      ctx.fillRect(-look.width * r, -look.height * r, look.width * r * 2, look.height * r * 2);
    });
  }
  return redSprites[type.name];
}

// Bite windup: the closer to biting, the redder it gets, and it flashes (shipped: 08_render.js:146)
function drawBiteRed(ctx, fruit) {
  const k = biteProgress(fruit);
  if (k === 0) return;
  const alpha = Math.min(0.9, TELEGRAPH.redFrom + TELEGRAPH.redGain * k) * (flashEnabled() ? 0.7 + 0.3 * Math.sin(warnClock.time * TELEGRAPH.redPulse) : 0.85);
  ctx.globalAlpha = alpha;
  drawSprite(ctx, redSpriteFor(fruit.type), fruit.x, fruit.y);
  ctx.globalAlpha = 1;
}

// scale: shadow scale (changes when a fruit falls or the boss jumps, normally 1)
export function drawFruitShadow(ctx, fruit, scale = 1) {
  const rx = 0.92 * fruit.radius * scale;
  ctx.beginPath();
  ctx.ellipse(fruit.x, fruit.y + 0.8 * fruit.radius, rx, rx * 0.36, 0, 0, TAU);
  ctx.fillStyle = 'rgba(42, 20, 56, 0.17)';
  ctx.fill();
}

// lookAt: who the pupils stare at (the blender)
export function drawFruit(ctx, fruit, lookAt) {
  const hitWhite = juice.hitstop && fruit.flash > 0 && flashEnabled(); // the player can turn off the white flash in the settings panel
  if (hitWhite || fuseIsWhite(fruit)) {
    drawSprite(ctx, whiteSpriteFor(fruit.type), fruit.x, fruit.y); // the frames when it's hit, or the white frames of the fuse's red-white flashing: the whole fruit is white, no face drawn
    return;
  }
  drawSprite(ctx, spriteFor(fruit.type), fruit.x, fruit.y);
  drawBiteRed(ctx, fruit);
  drawFace(ctx, fruit, lookAt);
}

// Two eyes and a pair of angry brows. Small fruit only get two black dots.
function drawFace(ctx, fruit, lookAt) {
  const r = fruit.radius;
  const [ex, ey] = LOOKS[fruit.type.name].eyes;
  const eyeX = r * ex;
  const eyeY = r * ey;
  ctx.save();
  ctx.translate(fruit.x, fruit.y);

  if (r < 12) {
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, r * 0.17, 0, TAU);
    ctx.moveTo(eyeX + r * 0.17, eyeY);
    ctx.arc(eyeX, eyeY, r * 0.17, 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.restore();
    return;
  }

  const eyeRadius = Math.max(2.2, r * 0.2);
  if (isKnockedOut(fruit)) {
    drawKnockedOutEyes(ctx, r, eyeX, eyeY, eyeRadius); // knocked flying: the whole face turns into ><, no eye whites and no brows
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.arc(-eyeX, eyeY, eyeRadius, 0, TAU);
  ctx.moveTo(eyeX + eyeRadius, eyeY);
  ctx.arc(eyeX, eyeY, eyeRadius, 0, TAU);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.lineWidth = Math.max(1.3, r * 0.07);
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Pupils: the dry version stays in the exact middle, the expression version shifts toward lookAt
  const pupil = eyeRadius * 0.52;
  const [lookX, lookY] = pupilOffset(fruit, lookAt, eyeRadius);
  ctx.beginPath();
  ctx.arc(-eyeX + lookX, eyeY + lookY, pupil, 0, TAU);
  ctx.moveTo(eyeX + lookX + pupil, eyeY + lookY);
  ctx.arc(eyeX + lookX, eyeY + lookY, pupil, 0, TAU);
  ctx.fillStyle = INK;
  ctx.fill();

  // Angry brows: the end toward the middle is lower
  ctx.beginPath();
  ctx.moveTo(-eyeX - 1.1 * eyeRadius, eyeY - 1.55 * eyeRadius);
  ctx.lineTo(-eyeX + 0.9 * eyeRadius, eyeY - 0.8 * eyeRadius);
  ctx.moveTo(eyeX + 1.1 * eyeRadius, eyeY - 1.55 * eyeRadius);
  ctx.lineTo(eyeX - 0.9 * eyeRadius, eyeY - 0.8 * eyeRadius);
  ctx.lineWidth = Math.max(1.8, r * 0.11);
  ctx.stroke();

  // Big ones (the boss) get an extra downturned mouth
  if (r > 60) {
    ctx.beginPath();
    ctx.moveTo(-0.26 * r, 0.46 * r);
    ctx.quadraticCurveTo(0, 0.28 * r, 0.26 * r, 0.46 * r);
    ctx.lineWidth = 0.07 * r;
    ctx.stroke();
  }

  ctx.restore();
}

// Shared drawing helpers: colors, outlines, common shapes.
// Juice Riot's look has only three rules: thick dark purple outlines, saturated flat fills, and a faint shadow on the bottom right.

import { clamp, TAU } from './util.js';

export const INK = '#2a1438'; // every outline uses this dark plum purple
export const PAPER = '#fff7ea';
export const PURPLE = '#52297c';
export const BERRY = '#ff3d5e';
export const CITRUS = '#ffc41f';
export const LEAF = '#3fbf4f';

// Chinese text always uses jf open Huninn (SIL OFL 1.1), not a system font; digits and Latin letters still use Bagel Fat One / Nunito.
export const FONT = '"Bagel Fat One", "jf-openhuninn", sans-serif';
export const BODY_FONT = '"Nunito", "jf-openhuninn", sans-serif';

// Wait for the font to load before the run starts: canvas draws with a fallback font until it arrives, so two recordings would differ.
// Every other module imports this file, so the game loop won't start until it has loaded.
await Promise.all([
  document.fonts.load('20px "Bagel Fat One"'),
  document.fonts.load('900 20px "Nunito"'),
  document.fonts.load('20px "jf-openhuninn"', 'Aa'),
]);

// Outline width scales with size, but has a floor and a ceiling: small fruit don't get outlines too thin to see, and big fruit don't end up looking like cartoon stickers.
export function outlineWidth(radius) {
  return clamp(radius * 0.17, 2.2, 5.5);
}

export function circlePath(ctx, radius) {
  ctx.moveTo(radius, 0);
  ctx.arc(0, 0, radius, 0, TAU);
}

// n-pointed star: outer and inner radius alternate. squashY < 1 flattens it (the strawberry's leaf crown).
export function starPath(ctx, cx, cy, points, outer, inner, rotation = 0, squashY = 1) {
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = rotation + (i * Math.PI) / points;
    ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius * squashY);
  }
  ctx.closePath();
}

export function heartPath(ctx, cx, cy, size) {
  ctx.moveTo(cx, cy + 0.9 * size);
  ctx.bezierCurveTo(cx - 1.5 * size, cy - 0.1 * size, cx - 0.75 * size, cy - 1.25 * size, cx, cy - 0.45 * size);
  ctx.bezierCurveTo(cx + 0.75 * size, cy - 1.25 * size, cx + 1.5 * size, cy - 0.1 * size, cx, cy + 0.9 * size);
  ctx.closePath();
}

// Fill first, then stroke.
export function inked(ctx, fill, lineWidth) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

// The white highlight dot at the top left.
export function gloss(ctx, cx, cy, rx, ry, rotation = -0.6, alpha = 0.5) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.fill();
  ctx.restore();
}

// Everything round (fruit, ball) is drawn in this order:
// fill the base color -> draw the details -> shadow on the bottom right -> outline.
export function roundBody(ctx, radius, tracePath, color, drawDetails) {
  ctx.save();
  ctx.beginPath();
  tracePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.clip();
  if (drawDetails) drawDetails();

  // shadow: one huge square with a circle cut out toward the top left; what's left is a crescent on the bottom right.
  ctx.beginPath();
  ctx.rect(-4 * radius, -4 * radius, 8 * radius, 8 * radius);
  ctx.arc(-0.3 * radius, -0.34 * radius, 1.22 * radius, 0, TAU);
  ctx.fillStyle = 'rgba(70, 10, 80, 0.2)';
  ctx.fill('evenodd');
  ctx.restore();

  ctx.beginPath();
  tracePath();
  ctx.lineWidth = outlineWidth(radius);
  ctx.strokeStyle = INK;
  ctx.stroke();
}

// Draw an image once on a small canvas and keep it, then just stamp it every frame.
// Redrawing Bezier curves for a hundred fruit every frame is too wasteful; stamping a texture is much cheaper.
const SUPERSAMPLE = 3; // draw bigger and scale down, so it isn't blurry on enlarged screens

export function makeSprite(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * SUPERSAMPLE);
  canvas.height = Math.ceil(height * SUPERSAMPLE);
  const ctx = canvas.getContext('2d');
  ctx.scale(SUPERSAMPLE, SUPERSAMPLE);
  ctx.translate(width / 2, height / 2); // put the origin at the center
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx);
  return { image: canvas, width, height };
}

export function drawSprite(ctx, sprite, x, y, scale = 1) {
  const w = sprite.width * scale;
  const h = sprite.height * scale;
  ctx.drawImage(sprite.image, x - w / 2, y - h / 2, w, h);
}

// Outlined text: stroke a dark purple outline first, then fill.
export function drawText(ctx, text, x, y, size, color, align = 'center', maxWidth) {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.26);
  ctx.strokeStyle = INK;
  ctx.strokeText(text, x, y, maxWidth);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y, maxWidth);
}

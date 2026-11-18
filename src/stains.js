// Juice on the floor: where a fruit is smashed, a puddle stays for the whole run.
//
// The key to performance: all splats are drawn on one offscreen canvas, drawn once and kept.
// Each frame we just paste that canvas onto the floor once; whether there are a hundred puddles or ten thousand, the cost is the same.
// Once a splat is drawn it is never updated, so no simulation dt and no list to keep.

import { juice } from './juice.js';
import { WIDTH, HEIGHT, ARENA } from './arena.js';
import { pixelsPerUnit } from './screen.js';
import { lookRandom, TAU } from './util.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const STAINS = {
  floorAlpha: 0.75, // Opacity of the splat layer on the floor (shipped: .93; the shipped game's splats slowly fade, but in the tutorial edition they last the whole run, and by minute 4 the floor is all pink and the fruit are hard to see, so it's toned down)
  splatAlpha: 0.7, // Opacity of one juice puddle (shipped: .84, toned down for the same reason)
  dropAlpha: 0.8, // Small dots left when a particle lands (shipped: .8)
  dropStainChance: 0.2, // Chance that a landing drop or chunk leaves a dot (shipped: 1, every one, and a strawberry throws 15 of them; stains never fade here, so the tutorial edition keeps 1 in 5)
  sizePerRadius: 0.65, // Puddle size = fruit radius × this number (shipped: 1.25, shrunk to keep coverage down over a whole run)
  bossExtra: 3, // Big fruit (radius over 27) splash extra puddles (shipped: 3)
  streakLength: [0.9, 3.6], // Droplets stretched along the knockback direction: distance from the center, in multiples of the size (shipped: .9-3.6)
  streakSpread: 0.38, // Max angle droplets stray from the knockback direction, in radians (shipped: .38)
  glossAlpha: 0.22, // Opacity of the highlight on each puddle (shipped: .22)
  scorchColor: '#2a1438', // Homework: scorch mark color for the cherry explosion, the dark plum purple used for outlines (added in the tutorial edition)
  scorchAlpha: 0.4, // Scorch mark opacity (added in the tutorial edition; at 0.5 scorch marks covered 25% of the floor by minute 4, toned down after measuring)
  scorchBlobs: 9, // How many circles make up a scorch mark, so the edge looks ragged (added in the tutorial edition)
};

let canvas = null;
let brush = null;
let density = 0; // Pixels per world unit on the current canvas

// Canvas size follows the window: a 1920×1080 recording is at 1.5x, and drawing at 1x would be blurry. When the window resizes, paste the old canvas scaled up
function ensureCanvas() {
  const wanted = pixelsPerUnit();
  if (canvas && Math.abs(wanted - density) < 0.01) return;
  const old = canvas;
  canvas = document.createElement('canvas');
  canvas.width = Math.round(WIDTH * wanted);
  canvas.height = Math.round(HEIGHT * wanted);
  density = wanted;
  brush = canvas.getContext('2d');
  if (old) brush.drawImage(old, 0, 0, canvas.width, canvas.height);
  brush.setTransform(wanted, 0, 0, wanted, 0, 0); // Everything drawn after this uses world coordinates
  brush.beginPath();
  brush.rect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
  brush.clip(); // Juice isn't allowed to splash onto the walls
}

// New run: clear the whole canvas
export function resetStains() {
  if (!canvas) return;
  brush.save();
  brush.setTransform(1, 0, 0, 1, 0, 0);
  brush.clearRect(0, 0, canvas.width, canvas.height);
  brush.restore();
}

// One dot. Used when particles land
export function stain(x, y, color, radius) {
  if (!juice.particles || lookRandom(0, 1) >= STAINS.dropStainChance) return;
  ensureCanvas();
  brush.globalAlpha = STAINS.dropAlpha;
  brush.fillStyle = color;
  brush.beginPath();
  brush.arc(x, y, radius, 0, TAU);
  brush.fill();
  brush.globalAlpha = 1;
}

function addCircle(x, y, r) {
  brush.moveTo(x + r, y);
  brush.arc(x, y, r, 0, TAU);
}

// One puddle: a few big dots in the middle, a string of shrinking droplets along the knockback direction, a few small dots scattered around the edge
function splatShape(x, y, size, dir) {
  const blobs = 5 + Math.floor(size / 5);
  for (let i = 0; i < blobs; i++) {
    const angle = lookRandom(0, TAU);
    const distance = size * 0.75 * lookRandom(0, 1) * lookRandom(0.3, 1);
    addCircle(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, size * lookRandom(0.24, 0.6));
  }
  const streaks = 5 + Math.floor(size / 6);
  for (let i = 0; i < streaks; i++) {
    const distance = size * lookRandom(...STAINS.streakLength);
    const tilt = lookRandom(-STAINS.streakSpread, STAINS.streakSpread);
    const radius = Math.max(1.2, size * lookRandom(0.08, 0.3) * (1 - distance / (size * 4.2))); // Smaller the farther away
    const px = x + (dir.x * Math.cos(tilt) - dir.y * Math.sin(tilt)) * distance;
    const py = y + (dir.y * Math.cos(tilt) + dir.x * Math.sin(tilt)) * distance;
    addCircle(px, py, radius);
  }
  for (let i = 0; i < 5; i++) {
    const angle = lookRandom(0, TAU);
    const distance = size * lookRandom(1.1, 2.2);
    addCircle(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, lookRandom(1.2, size * 0.14));
  }
}

export function splat(x, y, color, size, dir) {
  if (!juice.particles) return;
  ensureCanvas();
  brush.globalAlpha = STAINS.splatAlpha;
  brush.fillStyle = color;
  brush.beginPath(); // All dots in one path, filled once: overlaps don't get darker
  splatShape(x, y, size, dir);
  brush.fill();
  brush.globalAlpha = STAINS.glossAlpha; // A white highlight, so it looks wet
  brush.fillStyle = '#fff';
  brush.beginPath();
  brush.arc(x - size * 0.18, y - size * 0.2, size * 0.2, 0, TAU);
  brush.fill();
  brush.globalAlpha = 1;
}

// A fruit is smashed: splash a puddle along the knockback direction, big ones splash several
export function splatFruit(fruit, colors, dir) {
  const size = fruit.radius * STAINS.sizePerRadius;
  const color = () => colors[Math.floor(lookRandom(0, colors.length))];
  splat(fruit.x, fruit.y, color(), size, dir);
  if (fruit.radius <= 27) return;
  for (let i = 0; i < STAINS.bossExtra; i++) {
    splat(fruit.x + lookRandom(-fruit.radius, fruit.radius), fruit.y + lookRandom(-fruit.radius, fruit.radius), color(), size * 0.72, dir);
  }
}

// Homework: scorch mark. A dark mark much bigger than the juice, blacker in the middle, ragged at the edge
export function scorch(x, y, radius) {
  if (!juice.particles) return;
  ensureCanvas();
  brush.fillStyle = STAINS.scorchColor;
  brush.globalAlpha = STAINS.scorchAlpha;
  brush.beginPath();
  for (let i = 0; i < STAINS.scorchBlobs; i++) {
    const angle = lookRandom(0, TAU);
    const distance = radius * lookRandom(0, 0.7);
    addCircle(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, radius * lookRandom(0.25, 0.55)); // irregular circles piled up inside the scorch
  }
  brush.fill();
  brush.globalAlpha = STAINS.scorchAlpha * 0.8;
  brush.beginPath();
  brush.arc(x, y, radius * 0.35, 0, TAU); // One more dark layer right at the center
  brush.fill();
  brush.globalAlpha = 1;
}

// Drawn above the floor, below the fruit
export function drawStains(ctx) {
  if (!juice.particles || !canvas) return;
  ctx.globalAlpha = STAINS.floorAlpha;
  ctx.drawImage(canvas, 0, 0, WIDTH, HEIGHT);
  ctx.globalAlpha = 1;
}

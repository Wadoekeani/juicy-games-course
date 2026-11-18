// The arena: how big the world is, where the walls are, what the floor looks like.
// The world is fixed at 1280 × 720. When the window size differs, the whole world scales together (see screen.js).

import { clamp } from './util.js';
import { INK, PURPLE } from './art.js';

export const WIDTH = 1280;
export const HEIGHT = 720;

const WALL = 18;
export const ARENA = { left: WALL, top: WALL, right: WIDTH - WALL, bottom: HEIGHT - WALL };

// Clamp things back inside the walls. radius is the thing's own radius; the whole thing must stay inside the walls.
export function keepInArena(thing, radius) {
  thing.x = clamp(thing.x, ARENA.left + radius, ARENA.right - radius);
  thing.y = clamp(thing.y, ARENA.top + radius, ARENA.bottom - radius);
}

const TILE = 80;

export function drawArena(ctx) {
  // countertop: light tiles
  ctx.fillStyle = '#eef4f6';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = '#e5edf1';
  for (let i = 0; i * TILE < WIDTH; i++) {
    for (let j = 0; j * TILE < HEIGHT; j++) {
      if ((i + j) % 2 === 1) ctx.fillRect(i * TILE, j * TILE, TILE, TILE);
    }
  }

  ctx.beginPath();
  for (let x = 0; x <= WIDTH; x += TILE) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
  }
  for (let y = 0; y <= HEIGHT; y += TILE) {
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
  }
  ctx.strokeStyle = '#d6e2e9';
  ctx.lineWidth = 2;
  ctx.stroke();

  // a faint shadow around the inside of the walls, so the floor looks sunken
  for (let k = 0; k < 5; k++) {
    ctx.strokeStyle = `rgba(42, 20, 56, ${0.05 - k * 0.008})`;
    ctx.lineWidth = 10 + k * 14;
    ctx.strokeRect(WALL, WALL, WIDTH - WALL * 2, HEIGHT - WALL * 2);
  }

  // purple walls
  ctx.strokeStyle = PURPLE;
  ctx.lineWidth = WALL;
  ctx.strokeRect(WALL / 2, WALL / 2, WIDTH - WALL, HEIGHT - WALL);
  ctx.strokeStyle = '#7a47b0';
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, WIDTH - 10, HEIGHT - 10);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.strokeRect(WALL, WALL, WIDTH - WALL * 2, HEIGHT - WALL * 2);
  ctx.strokeRect(1, 1, WIDTH - 2, HEIGHT - 2);
}

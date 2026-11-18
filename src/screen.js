// Canvas: how big the window is, how much the world has to scale to fit in it.
// The world is always 1280 × 720, and when the window has a different ratio there are margins on the top and bottom or left and right.

import { WIDTH, HEIGHT } from './arena.js';
import { INK } from './art.js';

const canvas = document.getElementById('game');
export const ctx = canvas.getContext('2d');

const view = { scale: 1, offsetX: 0, offsetY: 0, pixelRatio: 1 };

function resize() {
  view.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * view.pixelRatio);
  canvas.height = Math.round(window.innerHeight * view.pixelRatio);
  view.scale = Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);
  view.offsetX = (window.innerWidth - WIDTH * view.scale) / 2;
  view.offsetY = (window.innerHeight - HEIGHT * view.scale) / 2;
}
resize();
window.addEventListener('resize', resize);

export function screenToWorld(clientX, clientY) {
  return {
    x: (clientX - view.offsetX) / view.scale,
    y: (clientY - view.offsetY) / view.scale,
  };
}

// Called before drawing every frame: clears the screen, and all later coordinates are world coordinates.
export function beginFrame() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const s = view.scale * view.pixelRatio;
  ctx.setTransform(s, 0, 0, s, view.offsetX * view.pixelRatio, view.offsetY * view.pixelRatio);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

// Touch drag needs to know "when a finger moves 1 pixel on screen, how many units that is in the world".
export function worldUnitsPerPixel() {
  return 1 / view.scale;
}

// How many pixels on the canvas 1 world unit is. The offscreen canvas must use the same density, otherwise it looks blurry when pasted on
export function pixelsPerUnit() {
  return view.scale * view.pixelRatio;
}

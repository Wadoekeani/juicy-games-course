// Input: mouse, touch and keyboard, all translated into "where the blender wants to go".

import { screenToWorld, worldUnitsPerPixel } from './screen.js';
import { ARENA, WIDTH, HEIGHT } from './arena.js';
import { clamp } from './util.js';

const BLENDER_RADIUS = 12;
const TOUCH_SPEED = 1.35; // drag a finger 1 cm and the blender moves 1.35 cm, so the finger doesn't cover the screen

// Where the blender wants to go (world coordinates)
export const target = { x: WIDTH / 2, y: HEIGHT / 2 };

const clicks = [];
const keysPressed = [];
const keysHeld = new Set();
let lastTouch = null;

function keepTargetInArena() {
  target.x = clamp(target.x, ARENA.left + BLENDER_RADIUS, ARENA.right - BLENDER_RADIUS);
  target.y = clamp(target.y, ARENA.top + BLENDER_RADIUS, ARENA.bottom - BLENDER_RADIUS);
}

document.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') {
    if (!lastTouch) return;
    const k = worldUnitsPerPixel() * TOUCH_SPEED;
    target.x += (event.clientX - lastTouch.x) * k;
    target.y += (event.clientY - lastTouch.y) * k;
    lastTouch = { x: event.clientX, y: event.clientY };
  } else {
    const p = screenToWorld(event.clientX, event.clientY);
    target.x = p.x;
    target.y = p.y;
  }
  keepTargetInArena();
});

document.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'touch') lastTouch = { x: event.clientX, y: event.clientY };
  clicks.push(screenToWorld(event.clientX, event.clientY));
});

document.addEventListener('pointerup', () => {
  lastTouch = null;
});

document.addEventListener('keydown', (event) => {
  if (!event.repeat) keysPressed.push(event.code);
  keysHeld.add(event.code);
});

document.addEventListener('keyup', (event) => {
  keysHeld.delete(event.code);
});

// Was there a click this frame? If so, take it (returns world coordinates), otherwise return null.
export function takeClick() {
  return clicks.shift() ?? null;
}

// Which key was pressed this frame? (for example 'Digit1', 'Space')
export function takeKey() {
  return keysPressed.shift() ?? null;
}

// At the end of every frame, clear any input nobody took, otherwise it leaks into the next frame and gets used by mistake.
export function clearInput() {
  clicks.length = 0;
  keysPressed.length = 0;
}

// WASD or arrow keys: returns a direction of length 1, or null if nothing is pressed.
function keyboardDirection() {
  let x = 0;
  let y = 0;
  if (keysHeld.has('KeyA') || keysHeld.has('ArrowLeft')) x -= 1;
  if (keysHeld.has('KeyD') || keysHeld.has('ArrowRight')) x += 1;
  if (keysHeld.has('KeyW') || keysHeld.has('ArrowUp')) y -= 1;
  if (keysHeld.has('KeyS') || keysHeld.has('ArrowDown')) y += 1;
  if (x === 0 && y === 0) return null;
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}

const KEYBOARD_SPEED = 1700; // units per second

// With the keyboard, the target point walks forward on its own.
export function moveTargetWithKeyboard(dt) {
  const direction = keyboardDirection();
  if (!direction) return;
  target.x += direction.x * KEYBOARD_SPEED * dt;
  target.y += direction.y * KEYBOARD_SPEED * dt;
  keepTargetInArena();
}

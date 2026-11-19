// Settings panel input and drawing. State and saving live in settings.js; this file only handles where the click landed and how it is drawn.

import { juice } from './juice.js';
import { screenToWorld } from './screen.js';
import { WIDTH, HEIGHT } from './arena.js';
import { INK, PAPER, CITRUS, BODY_FONT, drawText } from './art.js';
import { clamp, TAU } from './util.js';
import { settings, panel, where, setShake, toggleRow, openPanel, closePanel } from './settings.js';

// -- Layout (world coordinates 1280 × 720) --
const BOX = { x: WIDTH / 2 - 270, y: HEIGHT / 2 - 190, width: 540, height: 380 };
const ROWS = [0, 1, 2].map((i) => ({ x: BOX.x + 30, y: BOX.y + 90 + i * 70, width: BOX.width - 60, height: 56 }));
const TRACK = { x: BOX.x + 240, width: 180 }; // Track of the shake slider
const CLOSE = { x: WIDTH / 2 - 90, y: BOX.y + BOX.height - 70, width: 180, height: 48 };
const GEAR = { x: WIDTH - 50, y: 50, radius: 26 };

const inside = (p, b) => p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height;

// -- Input: listens to document itself, doesn't compete with input.js --
document.addEventListener('pointerdown', (event) => {
  if (!juice.readable) return;
  const p = screenToWorld(event.clientX, event.clientY);
  if (!panel.open) {
    if (where.screen === 'title' && Math.hypot(p.x - GEAR.x, p.y - GEAR.y) <= GEAR.radius + 8) openPanel();
    return;
  }
  panel.touched = true; // The panel used up this click, so the game can't use it too
  if (inside(p, CLOSE) || !inside(p, BOX)) return closePanel();
  ROWS.forEach((row, i) => {
    if (!inside(p, row)) return;
    panel.row = i;
    if (i === 0 && p.x >= TRACK.x - 20) { // Only counts if the click hits the track; clicking the label does nothing
      panel.dragging = true;
      setShake((p.x - TRACK.x) / TRACK.width);
    } else if (i > 0) toggleRow(i);
  });
});

document.addEventListener('pointermove', (event) => {
  if (panel.open && panel.dragging) setShake((screenToWorld(event.clientX, event.clientY).x - TRACK.x) / TRACK.width);
});

document.addEventListener('pointerup', () => {
  panel.dragging = false;
});

document.addEventListener('keydown', (event) => {
  if (!juice.readable || event.repeat) return;
  const toggle = event.code === 'Escape' || event.code === 'KeyP';
  if (!panel.open) {
    if (toggle && (where.screen === 'playing' || where.screen === 'title')) openPanel();
    return;
  }
  panel.touched = true;
  if (toggle) closePanel();
  else if (event.code === 'ArrowUp') panel.row = (panel.row + 2) % 3;
  else if (event.code === 'ArrowDown') panel.row = (panel.row + 1) % 3;
  else if (panel.row === 0 && event.code === 'ArrowLeft') setShake(settings.shake - 0.1);
  else if (panel.row === 0 && event.code === 'ArrowRight') setShake(settings.shake + 0.1);
  else if (panel.row > 0 && (event.code === 'Space' || event.code === 'Enter')) toggleRow(panel.row);
});


// -- Drawing --
function drawGear(ctx) {
  ctx.save();
  ctx.translate(GEAR.x, GEAR.y);
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const radius = i % 2 === 0 ? GEAR.radius : GEAR.radius * 0.8; // Alternate long and short: the teeth
    const angle = (i / 16) * TAU;
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.arc(0, 0, GEAR.radius * 0.36, 0, TAU, true); // Cut a hole in the middle
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
  drawText(ctx, 'Settings', GEAR.x, GEAR.y + 44, 16, PAPER);
}

function drawSwitch(ctx, row, on) {
  const x = row.x + row.width - 80;
  const y = row.y + row.height / 2;
  ctx.beginPath();
  ctx.roundRect(x, y - 15, 64, 30, 15);
  ctx.fillStyle = on ? '#3fd96b' : '#8a7aa0';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(on ? x + 49 : x + 15, y, 11, 0, TAU);
  ctx.fillStyle = PAPER;
  ctx.fill();
}

function drawSlider(ctx, row) {
  const y = row.y + row.height / 2;
  ctx.beginPath();
  ctx.roundRect(TRACK.x, y - 6, TRACK.width, 12, 6);
  ctx.fillStyle = '#8a7aa0';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(TRACK.x, y - 6, TRACK.width * settings.shake, 12, 6);
  ctx.fillStyle = CITRUS;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(TRACK.x + TRACK.width * settings.shake, y, 13, 0, TAU);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  drawText(ctx, `${Math.round(settings.shake * 100)}%`, TRACK.x + TRACK.width + 52, y, 20, PAPER);
}

function drawPanel(ctx) {
  ctx.fillStyle = 'rgba(42, 20, 56, 0.7)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.beginPath();
  ctx.roundRect(BOX.x, BOX.y, BOX.width, BOX.height, 26);
  ctx.fillStyle = '#3b1d5a';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  drawText(ctx, 'Settings', WIDTH / 2, BOX.y + 44, 40, CITRUS);

  const labels = ['Shake Strength', 'Screen & Hit Flashes', 'Damage Numbers'];
  ROWS.forEach((row, i) => {
    if (i === panel.row) {
      ctx.beginPath();
      ctx.roundRect(row.x - 8, row.y, row.width + 16, row.height, 14);
      ctx.fillStyle = 'rgba(255, 247, 234, 0.12)';
      ctx.fill();
    }
    ctx.font = `900 26px ${BODY_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PAPER;
    ctx.fillText(labels[i], row.x, row.y + row.height / 2);
    if (i === 0) drawSlider(ctx, row);
    else drawSwitch(ctx, row, i === 1 ? settings.flash : settings.damageNumbers);
  });

  ctx.beginPath();
  ctx.roundRect(CLOSE.x, CLOSE.y, CLOSE.width, CLOSE.height, 18);
  ctx.fillStyle = CITRUS;
  ctx.fill();
  ctx.stroke();
  ctx.font = `900 26px ${BODY_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.fillText('Close (Esc)', WIDTH / 2, CLOSE.y + CLOSE.height / 2 + 2);
}

// Called on top of everything each frame: gear on the title screen, a small hint line while playing, the panel when it is open
export function drawSettings(ctx) {
  if (!juice.readable) return;
  if (where.screen === 'title') drawGear(ctx);
  else if (where.screen === 'playing' && !panel.open) drawText(ctx, 'Esc / P: Settings', WIDTH - 16, HEIGHT - 18, 14, PAPER, 'right');
  if (panel.open) drawPanel(ctx);
}

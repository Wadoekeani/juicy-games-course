// Callouts and banners: a line of text pops up in the middle of the screen.
//   callout: one line each at combo 10 / 25 / 50 / 100; a streak of 4 or more smashes, each within 0.3 seconds of the last, calls "×N Multi-smash", and 12 or more "Fruit Salad".
//   banner: new wave, boss entrance, boss down; a dark band across the whole screen.
// Both are on the screen layer: they use real time (they still pop during hit stop). "How many smashed" is a game thing, so every simulation step looks at the number in score once.

import { on } from './events.js';
import { juice } from './juice.js';
import { easeOutBack } from './ease.js';
import { WIDTH, HEIGHT } from './arena.js';
import { score } from './score.js';
import { uiClock } from './ui-clock.js';
import { BOSS_NAME } from './boss.js';
import { BOSS_EVERY } from './waves.js';
import { PAPER, CITRUS, BERRY, drawText } from './art.js';

const U = 1.125; // base UI unit (same as hud.js)

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const CALLOUT = {
  popTime: 0.18, // seconds to pop in (easeOutBack) (shipped: .18)
  life: 1.3, // seconds it stays (shipped: 1.3)
  fadeFrom: 0.75, // fade out starts after this fraction of the life (shipped: .75)
  y: 0.36, // placed at this fraction of the screen height (shipped: .36)
  tilt: -0.05, // tilt angle in radians (shipped: -.05)
  size: 40 * U, // font size (shipped: 40u)
  color: CITRUS, // color of the combo callout
  milestones: [10, 25, 50, 100], // combo counts that trigger a callout (shipped: 10 / 25 / 50 / 100 / 160 / 250; the syllabus stops at 100)
  // once the combo reaches min, use this line. The shipped game has the same four lines in Traditional Chinese
  lines: [[10, 'Juicy!'], [25, 'Sweet!'], [50, 'Puree Machine!'], [100, 'Fruit Destroyer!']],
  multiMin: 4, // how long a streak (score.js: each smash within 0.3 s of the last) must get to count as a "multi-smash" (syllabus: 4 fruit)
  multiText: '×{n} Multi-smash', // {n} is replaced by the count
  multiColor: PAPER,
  saladMin: 12, // this many smashed or more calls "Fruit Salad" instead (syllabus: 12 fruit)
  saladText: 'Fruit Salad ×{n}',
  saladColor: '#3fd96b', // green: good news
  multiGap: 3, // minimum seconds between new multi-smash callouts (simulation time); with lots of fruit a new streak starts soon after the last one ends, and calling out every one would be too noisy (added in the tutorial edition)
  freshAge: 0.5, // if another callout appeared less than this long ago, the multi-smash doesn't cover it yet (added in the tutorial edition, so two lines don't fight for the screen)
};

// banner
export const BANNER = {
  popTime: 0.25, // seconds to pop in (shipped: .25)
  life: 1.9, // seconds an ordinary banner stays (shipped: 1.9)
  bossLife: 2.8, // seconds the boss entrance banner stays (shipped: 2.8)
  downLife: 2.2, // seconds the boss down banner stays (shipped: 2.2)
  fadeFrom: 0.82, // fade out starts after this fraction of the life (shipped: .82)
  y: 0.28, // placed at this fraction of the screen height (shipped: .28)
  tilt: -0.035, // tilt angle (shipped: -.035)
  size: 64 * U, // large text size (shipped: 64u)
  subSize: 20 * U, // small text size (shipped: 20u)
  band: 'rgba(42, 20, 56, 0.55)', // dark band
};

let callout = null; // { text, color, age, multi }
let banner = null; // { text, sub, color, age, life }
let lastCombo = 0;
let lastMulti = 0;
let lastMultiAt = -Infinity; // simulation time in seconds of the last multi-smash callout

export const callouts = {
  get callout() {
    return callout;
  },
  get banner() {
    return banner;
  },
};

export function resetCallouts() {
  callout = null;
  banner = null;
  lastCombo = 0;
  lastMulti = 0;
  lastMultiAt = -Infinity;
  if (juice.ui) showBanner('Wave 1', '', CITRUS, BANNER.life); // show "Wave 1" once as soon as the run starts
}

function showCallout(text, color, multi = false) {
  callout = { text, color, age: 0, multi };
}

function showBanner(text, sub, color, life) {
  banner = { text, sub, color, age: 0, life };
}

// Called once per simulation step (after updateScore): check whether the combo count or multi-smash count crossed a threshold
export function watchScore() {
  if (juice.ui) {
    watchCombo();
    watchMulti();
  }
  lastCombo = score.combo; // keep up even while off, or turning it on would call out all the old ones at once
  lastMulti = score.multiSmash;
}

function watchCombo() {
  let line = null;
  for (const milestone of CALLOUT.milestones) {
    if (milestone > lastCombo && milestone <= score.combo) line = lineFor(milestone);
  }
  if (line) showCallout(line, CALLOUT.color);
}

// Which line to call for combo n: the last line with "min <= n"
function lineFor(n) {
  let text = CALLOUT.lines[0][1];
  for (const [min, line] of CALLOUT.lines) if (n >= min) text = line;
  return text;
}

function watchMulti() {
  const n = score.multiSmash;
  if (n < CALLOUT.multiMin || n <= lastMulti) return;
  const salad = n >= CALLOUT.saladMin;
  const text = (salad ? CALLOUT.saladText : CALLOUT.multiText).replace('{n}', n);
  const color = salad ? CALLOUT.saladColor : CALLOUT.multiColor;
  if (callout?.multi) {
    // a multi-smash line is already up (this streak, or a new one that started before the last line faded): same line, new number. Don't restart the timer, or the line would never disappear while fruit keep dying
    Object.assign(callout, { text, color });
  } else if ((!callout || callout.age > CALLOUT.freshAge) && uiClock.sim - lastMultiAt >= CALLOUT.multiGap) {
    showCallout(text, color, true);
    lastMultiAt = uiClock.sim;
  }
}

// -- Listening for events --
on('waveStart', (number) => {
  if (juice.ui && number % BOSS_EVERY !== 0) showBanner(`Wave ${number}`, '', CITRUS, BANNER.life); // boss waves have their own banner
});
on('bossEnter', () => {
  if (juice.ui) showBanner('Warning!', BOSS_NAME, BERRY, BANNER.bossLife); // the boss is danger: it can be red
});
on('bossDown', () => {
  if (juice.ui) showBanner('Boss Juiced!', '', '#3fd96b', BANNER.downLife);
});

export function updateCallouts(elapsed) {
  if (callout && (callout.age += elapsed) >= CALLOUT.life) callout = null;
  if (banner && (banner.age += elapsed) >= banner.life) banner = null;
}

export function drawCallouts(ctx) {
  if (banner) drawBanner(ctx, banner);
  if (callout) drawCallout(ctx, callout);
}

function drawCallout(ctx, shout) {
  const progress = shout.age / CALLOUT.life;
  const pop = easeOutBack(Math.min(1, shout.age / CALLOUT.popTime));
  ctx.save();
  ctx.translate(WIDTH / 2, HEIGHT * CALLOUT.y);
  ctx.scale(pop, pop);
  ctx.rotate(CALLOUT.tilt);
  ctx.globalAlpha = progress > CALLOUT.fadeFrom ? (1 - progress) / (1 - CALLOUT.fadeFrom) : 1;
  drawText(ctx, shout.text, 0, 0, CALLOUT.size, shout.color, 'center', WIDTH * 0.92);
  ctx.restore();
}

function drawBanner(ctx, shown) {
  const progress = shown.age / shown.life;
  const pop = easeOutBack(Math.min(1, shown.age / BANNER.popTime));
  const out = progress > BANNER.fadeFrom ? (1 - progress) / (1 - BANNER.fadeFrom) : 1; // 1 -> 0: fade out
  ctx.save();
  ctx.translate(WIDTH / 2, HEIGHT * BANNER.y);
  ctx.scale(pop * (1 + (1 - out) * 0.3), pop); // stretch a bit wider while fading out
  ctx.rotate(BANNER.tilt);
  ctx.globalAlpha = out;
  ctx.fillStyle = BANNER.band;
  ctx.fillRect(-WIDTH, -BANNER.size * 0.75, WIDTH * 2, BANNER.size * (shown.sub ? 2.05 : 1.5));
  drawText(ctx, shown.text, 0, 0, BANNER.size, shown.color, 'center', WIDTH * 0.94);
  if (shown.sub) drawText(ctx, shown.sub, 0, BANNER.size * 0.82, BANNER.subSize, PAPER, 'center', WIDTH * 0.92);
  ctx.restore();
}

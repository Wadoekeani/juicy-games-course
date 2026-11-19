// Game loop: every frame updates first, then draws.
//
// Updates use a "fixed step": whether the screen is 60 Hz or 144 Hz, physics always runs 120 steps per second.
// That way the flail feels the same on every computer.

import { ctx, beginFrame } from './screen.js';
import { clearInput, takeKey, target } from './input.js';
import { emit } from './events.js';
import { setSeed } from './util.js';
import { juice } from './juice.js';
import { drawArena } from './arena.js';
import { blender, resetBlender, updateBlender, drawBlender, heal } from './blender.js';
import { balls, resetFlail, syncBalls, updateFlail, drawFlail } from './flail.js';
import { fruits, updateFruits, drawFruits } from './fruits.js';
import { gems, updateGems, drawGems, vacuumGems } from './gems.js';
import { waves, resetWaves, updateWaves } from './waves.js';
import { score, resetScore, updateScore, loadBest, saveBest } from './score.js';
import { resetUpgrades, rollChoices, applyUpgrade } from './upgrades.js';
import { updateSquash } from './squash.js';
import { updateStretch } from './stretch.js';
import { updateWobble } from './wobble.js';
import { updateCherryPulse } from './cherry.js';
import { camera, resetCamera, updateCamera, updateCameraClock, beginCamera, endCamera } from './camera.js';
import { hitstop, resetHitstop, updateHitstop, updateHitFlash, drawScreenFlash, HITSTOP } from './hitstop.js';
import { updateTrail, drawTrail } from './trail.js';
import { resetBlast, updateBlast, drawBlast } from './blast.js';
import { resetStains, drawStains } from './stains.js';
import { resetParticles, updateParticles, drawParticles, particles } from './particles.js';
import { startAudio, playStart, updateWhoosh } from './audio.js';
import { drawHud } from './hud.js';
import { resetReadable, updateReadable, drawReadableGround, drawReadableWorld, drawReadableScreen } from './readable.js';
import { settings, setSettingsContext, settingsHoldsFrame } from './settings.js';
import { drawSettings } from './settings-ui.js';
import { resetUi, stepUi, updateUi, drawUiWorld, drawUiScreen, uiState } from './ui.js';
import { drawTitle, titleWantsStart, openLevelUpScreen, updateLevelUpScreen, drawLevelUp, pickCard, startLevelUpExit, drawGameOver, gameOverWantsRestart } from './screens.js';
import './debug/monitor.js';

const STEP = 1 / 120;
const MAX_STEPS_PER_FRAME = 8; // if the computer stalls for too long, give up catching up, otherwise it falls further and further behind

// Add ?seed=123 to the URL and the fruit in every run is exactly the same
const seedParam = new URLSearchParams(location.search).get('seed');

let state = 'title'; // 'title' | 'playing' | 'levelUp' | 'dying' | 'over'
let choices = [];
let result = null;
let deathClock = 0; // seconds since the death sequence (dying) started

function startRun() {
  if (seedParam !== null) setSeed(Number(seedParam));
  resetUpgrades();
  resetScore();
  resetWaves();
  resetBlender();
  resetFlail();
  resetCamera();
  resetHitstop();
  resetParticles();
  resetStains();
  resetBlast();
  resetUi();
  resetReadable();
  fruits.length = 0;
  gems.length = 0;
  state = 'playing';
}

function step(dt) {
  updateBlender(dt);
  updateFlail(dt);
  updateStretch(dt); // must come after updateBlender and updateFlail: it uses the speed they just worked out this frame
  updateWaves(dt);
  updateFruits(dt);
  updateSquash(dt);
  updateHitFlash(dt); // the white of a hit counts down in simulation time: it freezes during hit stop
  updateWobble(dt);
  updateCherryPulse(dt);
  updateGems(dt);
  updateTrail(dt);
  updateParticles(dt); // particles are things in the world: they use simulation time and hang in mid-air during hit stop
  updateBlast(dt);
  updateScore(dt);
  stepUi(dt); // the UI counts "merge within 0.2 s" and "multi-smash within 0.3 s", so it uses simulation time
  updateCameraClock(dt); // the camera counts "how many smashed within 0.3 s", so it uses simulation time

  if (blender.dead) {
    endRun();
  } else if (blender.pendingLevelUps > 0) {
    openLevelUp();
  }
}

function openLevelUp() {
  blender.pendingLevelUps -= 1;
  choices = rollChoices();
  if (choices.length === 0) {
    heal(1); // all six cards are maxed out, so a level up heals one heart instead
    return;
  }
  openLevelUpScreen();
  state = 'levelUp';
}

function chooseUpgrade(upgrade) {
  applyUpgrade(upgrade);
  syncBalls();
  blender.invincible = Math.max(blender.invincible, 0.7);
  state = 'playing';
}

function endRun() {
  const best = loadBest();
  result = {
    points: score.points,
    wave: waves.number,
    smashed: score.smashed,
    bestCombo: score.bestCombo,
    newBest: score.points > best,
  };
  if (result.newBest) saveBest(score.points);
  // The result numbers are locked in at this moment. During dying the simulation doesn't run (the score can't change), it just lets the white flash finish before the results screen
  deathClock = 0;
  if (juice.hitstop) state = 'dying';
  else showResult();
}

// The moment the results screen appears
function showResult() {
  state = 'over';
  emit('gameOver', result); // carries the result (result.newBest tells whether it's a new best): the homework's new-best confetti listens for this
}

let accumulator = 0;
let lastTime = performance.now();

function frame(now) {
  const elapsed = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  setSettingsContext(state);
  if (settingsHoldsFrame()) {
    // Settings panel open: the whole game pauses (simulation and frame clock both stop), only redraw. The click that closes the panel is also eaten here, so it doesn't start the game by accident
    accumulator = 0;
    draw();
    clearInput();
    requestAnimationFrame(frame);
    return;
  }
  updateReadable(elapsed); // telegraph blinking and red line fading: screen layer, uses real time
  updateUi(elapsed); // the UI is a screen layer: it uses real time and keeps moving during hit stop
  updateCamera(elapsed); // screen layer: it uses real time and keeps draining even while the game is paused (level-up card pick)
  const timeScale = updateHitstop(elapsed); // hit stop 0, slow motion 0.3, normal 1: only the time fed to the simulation gets multiplied by it

  if (state === 'title' && titleWantsStart()) {
    startAudio(); // the browser only allows sound after the user clicks: we turn it on right at this "Start" click
    playStart();
    startRun();
  }
  else if (state === 'levelUp') {
    updateLevelUpScreen(elapsed);
    const picked = pickCard(choices);
    if (picked) {
      startLevelUpExit(choices, picked); // the chosen card flies to the blender and the others fall off screen: the animation plays on top of the game, the game doesn't wait for it and resumes right away
      chooseUpgrade(picked);
    }
  } else if (state === 'dying') {
    deathClock += elapsed;
    if (deathClock >= HITSTOP.deathDelay) showResult();
  } else if (state === 'over' && gameOverWantsRestart()) startRun();

  if (state === 'playing' && takeKey() === 'KeyV') vacuumGems(); // Lesson 2 homework: press V to vacuum everything

  if (state === 'playing') {
    accumulator += elapsed * timeScale; // hit stop = nothing is added to the accumulator during this time, so the simulation doesn't run a single step; step() itself doesn't know
    let steps = 0;
    while (accumulator >= STEP && state === 'playing') {
      step(STEP);
      accumulator -= STEP;
      steps += 1;
      if (steps >= MAX_STEPS_PER_FRAME) {
        accumulator = 0;
        break;
      }
    }
  } else {
    accumulator = 0;
  }

  updateWhoosh(state === 'playing' ? Math.max(0, ...balls.map((ball) => ball.speed)) : 0); // whoosh: follows the ball speed every frame
  draw();
  clearInput();
  requestAnimationFrame(frame);
}

function draw() {
  beginFrame();
  if (state === 'title') {
    drawArena(ctx);
    drawTitle(ctx);
    drawSettings(ctx); // the gear in the top right (draws the panel if it's open)
    return;
  }
  beginCamera(ctx); // only "the world" shakes with the camera, the HUD and screens drawn below don't shake
  drawArena(ctx);
  drawStains(ctx); // juice on the ground: stuck to the floor, below everything
  drawGems(ctx);
  drawReadableGround(ctx, fruits); // Lesson 9: the red circles for bite telegraphs, boss landing spots and cherry fuses, stuck to the ground, below the fruit
  drawFruits(ctx);
  if (state !== 'over') {
    drawTrail(ctx); // the trail goes under the chain and the ball
    drawFlail(ctx);
    drawBlender(ctx);
  }
  drawParticles(ctx);
  drawBlast(ctx); // Homework: the shockwave ring of the cherry explosion
  drawReadableWorld(ctx, fruits); // exclamation marks, red bite lines
  drawUiWorld(ctx); // damage numbers
  endCamera(ctx);
  drawReadableScreen(ctx); // low health red glow: drawn under the HUD
  drawHud(ctx);
  if (state === 'levelUp') drawLevelUp(ctx, choices);
  if (state === 'over') drawGameOver(ctx, result);
  drawUiScreen(ctx); // callouts, banners, confetti: on top of the HUD and the screens
  drawScreenFlash(ctx); // topmost: flashes a color over the whole screen
  drawSettings(ctx); // settings panel: really on top
}

requestAnimationFrame(frame);

// A back door for test and recording tools: from the browser console you can see the whole game state
window.game = {
  get state() {
    return state;
  },
  blender,
  target,
  balls,
  fruits,
  gems,
  waves,
  score,
  juice,
  settings,
  ui: uiState,
  camera,
  hitstop,
  particles,
  get choices() {
    return choices;
  },
  startRun,
  step,
  vacuumGems,
  chooseUpgrade,
};

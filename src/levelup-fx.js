// Level-up screen choreography: hit stop -> background dims -> title pops in -> cards pop in one by one ... pick one -> the chosen one flies to the blender, the others fall off screen.
// This file only works out "what it should look like right now" (pure number crunching); drawing the cards is screens.js's job.
// Everything uses real time (the simulation is already paused while picking a level-up card).
//
// For the exit after picking, the tutorial edition's choice is "the game resumes right away, and the exit animation plays on top of the game":
// the player wants to move right after picking, and delaying the resume would make them wait 0.5 s, stuck behind their own level-up screen;
// the exit is just a layer of animation on screen and doesn't touch gameplay, so the game keeps running (the 0.7 s of invincibility is still on).

import { blender } from './blender.js';

// -- Tuning: one value per line (the shipped game's level-up screen is HTML / CSS; (shipped: X) marks its values, unmarked ones were picked for the tutorial edition) --
export const LEVELUP_FX = {
  freeze: 0.15, // a pause at the moment of level up: for this long no dimming, title or cards are drawn; the XP bar flashes white and the confetti starts falling (added in the tutorial edition)
  dimTime: 0.25, // seconds for the background to go from bright to dim
  titleTime: 0.3, // seconds for the "Level Up!" title to pop in (shipped: .3)
  cardsDelay: 0.1, // how long after the dimming starts the first card sets off
  flyTime: 0.45, // seconds for the chosen card to fly to the blender
  flyShrink: 0.12, // how many times its size it shrinks to when it arrives
  flySpin: 0.5, // how much it rotates while flying, in radians
  dropGravity: 2600, // acceleration of the unchosen cards falling down, units / s²
  dropDrift: 70, // speed the unchosen cards drift left and right, units / s
  dropSpin: 0.9, // how much the unchosen cards rotate per second, in radians
  dropFade: 0.4, // seconds for the unchosen cards to fade out
  dimOut: 0.3, // seconds for the background to come back to bright on exit
};

// The level-up screen has been open for openTime seconds: how dim it is (0 to 1), title progress (0 to 1, -1 if not started), card clock (negative if not set off yet)
export function openPose(openTime) {
  const sinceFreeze = openTime - LEVELUP_FX.freeze;
  return {
    dim: Math.min(1, Math.max(0, sinceFreeze / LEVELUP_FX.dimTime)),
    title: sinceFreeze < 0 ? -1 : Math.min(1, sinceFreeze / LEVELUP_FX.titleTime),
    cardTime: sinceFreeze - LEVELUP_FX.cardsDelay,
  };
}

// -- Exit --
let exit = null; // { cards, chosen, age, dim }: dim is how dark the background was at the moment of picking

export const levelUpExit = () => exit;

export function beginExit(cards, chosen, dim) {
  exit = { cards, chosen, age: 0, dim };
}

export function resetLevelUpExit() {
  exit = null;
}

export function updateLevelUpExit(elapsed) {
  if (!exit) return;
  exit.age += elapsed;
  if (exit.age >= Math.max(LEVELUP_FX.flyTime, LEVELUP_FX.dropFade + 0.3, LEVELUP_FX.dimOut)) exit = null;
}

// How dark the background still is during the exit (0 to 1)
export function exitDim() {
  return exit.dim * Math.max(0, 1 - exit.age / LEVELUP_FX.dimOut);
}

// Where card number index is in its exit: offset from its original position { x, y, rotate, scale, alpha }. center is its original center
export function exitPose(index, center) {
  const age = exit.age;
  if (index === exit.chosen) {
    const progress = Math.min(1, age / LEVELUP_FX.flyTime);
    const toward = progress * progress; // faster and faster (slow start, then rushing into the blender), so use the square
    return {
      x: (blender.x - center.x) * toward,
      y: (blender.y - center.y) * toward,
      rotate: LEVELUP_FX.flySpin * toward,
      scale: 1 - (1 - LEVELUP_FX.flyShrink) * toward,
      alpha: progress < 1 ? 1 : 0,
    };
  }
  const side = index < exit.chosen ? -1 : 1; // cards left of the chosen one fall left, cards right of it fall right
  return {
    x: side * LEVELUP_FX.dropDrift * age,
    y: 0.5 * LEVELUP_FX.dropGravity * age * age,
    rotate: side * LEVELUP_FX.dropSpin * age,
    scale: 1,
    alpha: Math.max(0, 1 - age / LEVELUP_FX.dropFade),
  };
}

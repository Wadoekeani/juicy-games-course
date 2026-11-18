// Game time: only advances when the simulation really moves forward; it stands still during hit stop and while picking a level-up card.
// UI effects use two kinds of time:
//   - Screen-layer animations (number pop-ups, banners, confetti) use real elapsed time, so they keep moving during hit stop;
//   - Decisions about what happened in the game (merge within 0.2 s, multi-smash within 0.3 s) use this simulation time, so hit stop doesn't throw them off.

export const uiClock = { sim: 0 };

export function resetUiClock() {
  uiClock.sim = 0;
}

// Called once per simulation step
export function tickUiClock(dt) {
  uiClock.sim += dt;
}

// Walking sway and the spin when knocked flying: fruit sway left and right as they walk, spin while knocked flying, then slowly turn upright after landing.
//
// Each fruit should sway to a different rhythm (random phase). A hundred fruit swaying the same way at once looks like robots.

import { fruits } from './fruits.js';
import { juice } from './juice.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const WOBBLE = {
  sway: 0.13, // Angle of the left-right walking sway, radians, about 7.4 degrees (shipped: .13)
  swayRate: 9, // Speed of the sway, radians/s (shipped: 9)
  spin: 9, // Spin speed when knocked flying, radians/s, toward the left or right side it flies to (shipped: 9)
  settle: 10, // How fast it turns back upright after landing: each second, e to the power of minus this much of the tilt is left (shipped: 10)
};

// Every simulation step: the sway phase moves forward; it spins while flying and slowly rotates upright when not
export function updateWobble(dt) {
  if (!juice.squash) return;
  for (const fruit of fruits) {
    fruit.walkPhase += dt * WOBBLE.swayRate;
    if (fruit.flyTime > 0) {
      fruit.spin += dt * (fruit.vx > 0 ? WOBBLE.spin : -WOBBLE.spin);
    } else {
      fruit.spin *= Math.exp(-WOBBLE.settle * dt);
    }
  }
}

// Used when drawing: how many degrees the fruit leans now. No sway while knocked flying (only spin), otherwise the sway fights the spin
export function tiltOf(fruit) {
  const sway = fruit.flyTime > 0 ? 0 : Math.sin(fruit.walkPhase) * WOBBLE.sway;
  return fruit.spin + sway;
}

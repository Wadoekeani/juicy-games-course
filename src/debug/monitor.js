// Event monitor: how many times each kind of event happens per second.
// It doesn't make any effect, it only counts.
// The whole file is plugged in from outside: not one line of the fruit or flail code was changed.

import { on } from '../events.js';

const EVENTS = ['hit', 'kill', 'ignite', 'hurt', 'pickup', 'levelUp'];
const counts = {};

// Six events, all wired to the same counter
for (const name of EVENTS) {
  counts[name] = 0;
  on(name, () => {
    counts[name] += 1;
  });
}

// a small block in the bottom-left corner of the screen
const panel = document.createElement('pre');
panel.style.cssText = `
  position: fixed; left: 12px; bottom: 12px; margin: 0; padding: 10px 14px;
  font: 14px/1.5 ui-monospace, Menlo, Consolas, monospace;
  color: #fff7ea; background: rgba(42, 20, 56, 0.85); border-radius: 10px;
  pointer-events: none;
`;
document.body.append(panel);

// Every second: show how many were counted this second, reset to zero, count again
function show() {
  const lines = EVENTS.map((name) => `${name.padEnd(8)}${String(counts[name]).padStart(5)} /s`);
  panel.textContent = lines.join('\n');
  for (const name of EVENTS) counts[name] = 0;
}

show();
setInterval(show, 1000);

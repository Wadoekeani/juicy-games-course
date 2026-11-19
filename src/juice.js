// Master juice switches. One line is added per lesson: true means the effect is on, false goes back to how the previous lesson looked.
// To compare "with juice" and "without", don't delete code, just change true / false here.
// You can also toggle it live from the browser console: game.juice.ease = false

export const juice = {
  ease: true, // Lesson 2 easing
  squash: true, // Lesson 3 squash, stretch and faces
  camera: true, // Lesson 4 screen shake and camera
  hitstop: true, // Lesson 5 hit stop and white flash
  particles: true, // Lesson 6 particles and trails
  sound: true, // Lesson 7 sound
  ui: true, // Lesson 8 UI juice: numbers need impact too
  readable: true, // Lesson 9 restraint and readability: danger must be easy to read (red only for danger), effect budget, settings panel
};

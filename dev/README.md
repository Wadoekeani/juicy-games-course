# dev/: test scripts

**Students can ignore this folder.** These are scripts used while making the course to check that the game isn't broken. They have nothing to do with the game itself.

Start the local server first (see the README one level up), then run (`PORT` defaults to 5810; `PLAYWRIGHT` is the path to the playwright package, not needed if it is installed globally):

```
PORT=5810 PLAYWRIGHT=/path/to/node_modules/playwright node dev/smoke.cjs  <screenshot-dir>   # start -> play -> level up -> results -> play again, then list console errors
PORT=5810 PLAYWRIGHT=/path/to/node_modules/playwright node dev/longrun.cjs <screenshot-dir>  # seed 11 autopilot for 5 minutes, prints wave, score, smashed count, level, boss kills
PORT=5810 PLAYWRIGHT=/path/to/node_modules/playwright node dev/events.cjs  <screenshot-dir>  # times per second for each event (needs src/events.js, so Lesson 1 or later)
```

`longrun` accepts the environment variable `JUICE=off` (turns off every juice toggle; the result must match start bit for bit) and `JUICE=weak` / `good` / `over` (applies the three tuning presets in `dev/presets.js`); without it you get the default (on). `dev/presets.js` holds three sets of numbers for each lesson: too weak / shipped value / overdone (the shipped values aren't copied by hand; a snapshot of the defaults in `src/` is taken at load time). Load it with `page.evaluate(() => import('/dev/presets.js'))`.

`dev/errs.cjs` opens only the home page and prints every console and network error. With the same seed and the same version, the `longrun` numbers are identical bit for bit every time.

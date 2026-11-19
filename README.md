# Juice Riot Tutorial Edition

The main example project for the *Juicy Games* online course. You are a blender. Swing a flail with the mouse and smash the fruit rushing at you.

This is the **dry version**: the rules are identical to the finished game, but there is no juice at all. Each lesson adds one effect back.

## How to run

Browsers won't open ES modules straight from `file://`, so you need a local server:

1. Open this folder in VS Code.
2. Install the **Live Server** extension.
3. Click **Go Live** in the bottom right corner and the browser opens the game for you.

You can also do it without VS Code: run `npx serve` or `python3 -m http.server` in this folder, then open the URL it prints.

## Files

| File | Role |
| --- | --- |
| `src/main.js` | Game loop: update, then draw, every frame; switches between start, level up, and results |
| `src/blender.js` | The blender: follows the mouse, gets bitten, XP and level |
| `src/flail.js` | The flail: chain, ball, hitting fruit, catching fire |
| `src/fruits.js` | Fruit: chases you, bites you, gets knocked flying, collides with other fruit, cherry explosion |
| `src/fruit-art.js` | How the fruit are drawn |
| `src/gems.js` | Gems and hearts: they drop on the ground and you pick them up by touching them |
| `src/waves.js` | Spawning: releases fruit wave by wave; every 5th wave is a boss wave |
| `src/boss.js` | The boss, Mega Melon: chase, telegraph, jump, land; four states in rotation |
| `src/upgrades.js` | Upgrade cards and their numbers |
| `src/score.js` | Score, combo, best score |
| `src/hud.js` | UI: XP bar, health, score, combo |
| `src/screens.js` | Start screen, pick-one-of-three level up, results screen |
| `src/arena.js` | Arena size, walls, floor |
| `src/art.js` | Shared colors and drawing helpers |
| `src/screen.js` | Canvas size and scaling |
| `src/input.js` | Mouse, touch, keyboard |
| `src/util.js` | Math and random numbers |

Add `?seed=123` to the URL and every run will have exactly the same fruit.

## Fonts

Bagel Fat One and Nunito in `fonts/` are both under the SIL Open Font License 1.1; the full license text is in the same folder.
The Chinese font is jf open Huninn 2.1 (`jf-openhuninn-2.1.ttf`, SIL OFL 1.1, the Chinese glyphs derive from Kosugi Maru). The original file is unmodified, and its full license text `OFL-jf-openhuninn.txt` is also in `fonts/`. The game no longer depends on system fonts such as PingFang.

## Progress by lesson

Every chapter ends with a git tag (for example `lesson-1/02`). To jump to any stage, run `git checkout <tag>`.

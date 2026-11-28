# Juice Riot Tutorial Edition

The example project for the *Juicy Games* online course. You are a blender. Swing a flail with the mouse and smash the fruit rushing at you.

The rules never change during the course. Each lesson only adds juice: the feedback that makes the same game feel good to play.

## Branches

| Branch | What it is |
| --- | --- |
| `start` | The dry version: complete rules, no juice at all. Start here. |
| `lesson-1` … `lesson-9` | The project at the end of each lesson, including that lesson's homework solution. |
| `final` | The finished tutorial edition (same as `lesson-9`). |
| `main` | `final` plus this README and the license. |

Download a branch as a zip from GitHub (Code → Download ZIP after switching branch), or clone and check out the branch you need:

```
git clone https://github.com/Wadoekeani/juicy-games-course.git
cd juicy-games-course
git checkout start
```

## How to run

Browsers won't open ES modules straight from `file://`, so you need a local server:

1. Open the folder in VS Code.
2. Install the **Live Server** extension.
3. Click **Go Live** in the bottom right corner and the browser opens the game for you.

You can also do it without VS Code: run `npx serve` or `python3 -m http.server` in the folder, then open the URL it prints.

Add `?seed=123` to the URL and every run will have exactly the same fruit.

## License

The code on every branch is released under the MIT License (see `LICENSE`).
The fonts in `fonts/` are under the SIL Open Font License; their license files are next to them.

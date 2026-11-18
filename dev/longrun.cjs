// Long run: seed 11, autopilot for 5 minutes (never dies), prints wave, score, fruit smashed, level, and boss kills.
// Env var JUICE: off = all juice toggles off (result must match start bit for bit), on or unset = defaults, weak / good / over = apply that preset from dev/presets.js.
// Usage and environment variables: see dev/README.md
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const PORT = process.env.PORT || 5810;
const JUICE = process.env.JUICE || 'on';
const AUDIO = process.env.AUDIO === '1'; // hook up an offline AudioContext so the sounds really run (nothing is rendered, we only check for errors and for changes to gameplay)
const OUT = process.argv[2] || require('os').tmpdir(); // where to save screenshots
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://127.0.0.1:' + PORT + '/?seed=11', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.game && window.game.startRun);
  const report = await page.evaluate(async ({ juiceMode, audioOn }) => {
    const g = window.game;
    // set the toggles before the run starts (presets.js is explained in dev/README.md)
    if (juiceMode === 'off') for (const key of Object.keys(g.juice)) g.juice[key] = false;
    else if (juiceMode !== 'on') (await import('/dev/presets.js')).applyPreset(juiceMode);
    let clock = 0; // audio clock: step number / 120
    let audio = null;
    if (audioOn) {
      audio = await import('/src/audio.js');
      audio.useAudio({ context: new OfflineAudioContext(2, 48000 * 300, 48000), now: () => clock });
    }
    g.startRun();
    const STEP = 1 / 120;
    const out = { samples: [], maxFruits: 0, maxGems: 0, nan: null, levelUps: 0, picked: [], maxSpeed: 0, fireSteps: 0 };
    let a = 0;
    const t0 = performance.now();
    for (let i = 0; i < 120 * 300; i++) {
      // autopilot: circle around a slowly moving center (about 1.4 turns per second)
      a += 0.075;
      const cx = 640 + Math.cos(i / 900) * 380, cy = 360 + Math.sin(i / 1300) * 200;
      g.target.x = cx + Math.cos(a) * 70; g.target.y = cy + Math.sin(a) * 70;
      g.blender.hp = Math.max(g.blender.hp, 1); g.blender.dead = false; // can't die
      clock = i / 120;
      g.step(STEP);
      if (audio && i % 2 === 0) audio.updateWhoosh(Math.max(0, ...g.balls.map((b) => b.speed)));
      if (g.state === 'levelUp') { out.levelUps++; out.picked.push(g.choices[0].id); g.chooseUpgrade(g.choices[0]); }
      if (g.state === 'over') { out.died = i; break; }
      out.maxFruits = Math.max(out.maxFruits, g.fruits.length);
      out.maxGems = Math.max(out.maxGems, g.gems.length);
      for (const b of g.balls) { out.maxSpeed = Math.max(out.maxSpeed, b.speed); if (b.onFire) out.fireSteps++; }
      if (!out.nan) for (const f of g.fruits) if (!Number.isFinite(f.x + f.y + f.vx + f.vy + f.hp)) { out.nan = { i, f: { x: f.x, y: f.y, vx: f.vx, hp: f.hp, type: f.type.name } }; break; }
      if (i % (120 * 30) === 0) out.samples.push({ t: i / 120, wave: g.waves.number, fruits: g.fruits.length, gems: g.gems.length, score: g.score.points, smashed: g.score.smashed, level: g.blender.level });
    }
    out.msPerStep = (performance.now() - t0) / (120 * 300);
    out.final = { wave: g.waves.number, score: g.score.points, smashed: g.score.smashed, level: g.blender.level, bestCombo: g.score.bestCombo, balls: g.balls.length, bossKills: g.waves.bossKills };
    out.maxSpeed = Math.round(out.maxSpeed);
    out.juice = { mode: juiceMode, ...g.juice };
    return out;
  }, { juiceMode: JUICE, audioOn: AUDIO });
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/5-longrun.png' });
  console.log(JSON.stringify({ ...report, picked: report.picked.join(','), errors }, null, 1));
  await browser.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });

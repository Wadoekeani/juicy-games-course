// Event rate: one autopilot run of 5 minutes, count events per second in 4-second windows at 0:30, 2:00 and 4:30, plus the total for the whole run. (events.js only exists from Lesson 1 on)
// Usage and environment variables: see dev/README.md
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const PORT = process.env.PORT || 5810;
const OUT = process.argv[2] || require('os').tmpdir(); // where to save screenshots
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://127.0.0.1:' + PORT + '/?seed=11', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.game && window.game.startRun);
  const report = await page.evaluate(async () => {
    const { on } = await import('/src/events.js');
    const names = ['hit', 'kill', 'ignite', 'hurt', 'pickup', 'levelUp'];
    const total = {}; const win = {};
    for (const n of names) { total[n] = 0; on(n, () => { total[n]++; win[n] = (win[n] || 0) + 1; }); }
    const g = window.game; g.startRun();
    const windows = {}; let a = 0;
    for (let i = 0; i < 120 * 300; i++) {
      a += 0.075;
      const cx = 640 + Math.cos(i / 900) * 380, cy = 360 + Math.sin(i / 1300) * 200;
      g.target.x = cx + Math.cos(a) * 70; g.target.y = cy + Math.sin(a) * 70;
      g.blender.hp = Math.max(g.blender.hp, 1); g.blender.dead = false;
      const t = i / 120;
      for (const start of [30, 120, 270]) if (t === start) for (const n of names) win[n] = 0;
      for (const start of [30, 120, 270]) if (t === start + 4) windows[start] = Object.fromEntries(names.map((n) => [n, +(win[n] / 4).toFixed(1)]));
      g.step(1 / 120);
      if (g.state === 'levelUp') g.chooseUpgrade(g.choices[0]);
    }
    return { total, windows, final: { wave: g.waves.number, score: g.score.points, smashed: g.score.smashed, level: g.blender.level, bossKills: g.waves.bossKills } };
  });
  await page.waitForTimeout(1300);
  const panel = await page.evaluate(() => document.querySelector('pre')?.textContent);
  await page.screenshot({ path: OUT + '/6-monitor.png' });
  console.log(JSON.stringify({ ...report, panel, errors }, null, 1));
  await browser.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });

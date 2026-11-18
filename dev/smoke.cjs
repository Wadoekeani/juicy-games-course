// Smoke test: start, play 8 seconds, level up, results screen, play again, then print the console errors.
// Usage and environment variables: see dev/README.md
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const PORT = process.env.PORT || 5810;
const OUT = process.argv[2] || require('os').tmpdir(); // where to save screenshots
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/?seed=7', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.game && document.fonts.status === 'loaded', null, { timeout: 15000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/1-title.png' });
  await page.mouse.click(640, 400);
  const state1 = await page.evaluate(() => window.game.state);
  // swing in circles for 8 seconds
  const t0 = Date.now(); let a = 0;
  while (Date.now() - t0 < 8000) {
    a += 0.35;
    await page.mouse.move(640 + Math.cos(a) * 60, 360 + Math.sin(a) * 60);
    await page.waitForTimeout(16);
    const s = await page.evaluate(() => window.game.state);
    if (s === 'levelUp') { await page.keyboard.press('Digit1'); }
    if (s === 'over') break;
  }
  const mid = await page.evaluate(() => ({ state: window.game.state, fruits: window.game.fruits.length, gems: window.game.gems.length, score: window.game.score.points, smashed: window.game.score.smashed, wave: window.game.waves.number, hp: window.game.blender.hp, ballSpeed: Math.round(window.game.balls[0].speed) }));
  await page.screenshot({ path: OUT + '/2-play.png' });
  await page.evaluate(() => { window.game.blender.pendingLevelUps = 1; });
  await page.waitForFunction(() => window.game.state === 'levelUp', null, { timeout: 5000 });
  await page.screenshot({ path: OUT + '/3-levelup.png' });
  const choices = await page.evaluate(() => window.game.choices.map((c) => c.id));
  await page.keyboard.press('Digit2');
  await page.waitForTimeout(100);
  const afterPick = await page.evaluate(() => window.game.state);
  await page.evaluate(() => { window.game.blender.dead = true; });
  await page.waitForFunction(() => window.game.state === 'over', null, { timeout: 5000 });
  await page.screenshot({ path: OUT + '/4-over.png' });
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
  const restarted = await page.evaluate(() => ({ state: window.game.state, score: window.game.score.points, fruits: window.game.fruits.length }));
  console.log(JSON.stringify({ state1, mid, choices, afterPick, restarted, errors }, null, 1));
  await browser.close();
})().catch((e) => { console.error('SMOKE FAIL', e); process.exit(1); });

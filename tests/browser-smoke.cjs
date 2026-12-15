const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
fs.mkdirSync('artifacts', { recursive: true });

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']
  });
  const failures = [];
  try {
    assert.ok(fs.existsSync('index.html') && fs.existsSync('main.js'), 'lowercase game entry files should exist');
    const source = fs.readFileSync('main.js', 'utf8');
    assert.match(source, /new T\\.MeshStandardMaterial/, 'world should use physically based materials');
    assert.match(source, /const dist = 3\\.55, sh = \\.18/, 'camera should remain close behind the player at player height');
    const guardLogic = source.slice(source.indexOf('function guardUpdate'), source.indexOf('function thiefUpdate'));
    assert.doesNotMatch(guardLogic, /sendToJail\\(P\\)/, 'AI Guards must not automatically jail the player');

    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    page.on('pageerror', error => failures.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') failures.push(message.text());
    });

    await page.goto('http://127.0.0.1:4173/index.html', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.THREE !== 'undefined');
    const canvas = page.locator('#c');
    await canvas.waitFor({ state: 'visible' });
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'artifacts/mobile-menu.png' });
    const size = await canvas.evaluate(el => ({ width: el.width, height: el.height }));
    assert.ok(size.width > 0 && size.height > 0, '3D canvas should have a non-zero drawing size');

    await page.locator('#play').click();
    await page.locator('#hud').waitFor({ state: 'visible' });
    const initialTimer = await page.locator('#timer').innerText();
    assert.match(initialTimer, /^\d:\d{2}$/, 'match timer should display minutes and seconds');
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'artifacts/mobile-thief-gameplay.png' });
    await page.waitForTimeout(1300);
    assert.notEqual(await page.locator('#timer').innerText(), initialTimer, 'match timer should count down');
    await page.locator('#tomenu').count(); // end screen is intentionally not forced in this smoke test

    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.THREE !== 'undefined');
    await page.locator('#mapMuseum').click();
    await page.locator('#roleGuard').click();
    await page.locator('#play').click();
    await page.locator('#hud').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#bMain').innerText(), 'GRAB BY HAND');
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'artifacts/mobile-guard-gameplay.png' });
    assert.equal(await page.locator('#bAct').evaluate(el => el.classList.contains('hide')), true,
      'thief-only action controls should be hidden for Guard');

    assert.deepEqual(failures, [], 'browser should not report JavaScript or console errors');
    process.stdout.write('PASS: page load, Three.js initialization, Thief match, timer, Guard match, Museum selection.\\n');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

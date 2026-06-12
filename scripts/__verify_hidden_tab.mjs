// Verification experiment: does widget.screenshot() on a HIDDEN tab
// (non-active tab of the window) succeed with stale pixels, fail, or keep updating?
// Mimics capturador.ts: connectOverCDP + locator.screenshot().
import { createHash } from 'node:crypto';
import { chromium } from 'playwright-core';

const CDP_URL = 'http://localhost:9223';

const animadaHTML = `
<!doctype html><title>animada</title>
<div class="sr-lmt-plus" style="width:400px;height:200px;border:2px solid black;font:24px monospace">
  <div id="raf">raf:0</div>
  <div id="timer">timer:0</div>
  <div id="vis">vis:?</div>
</div>
<script>
let r=0, t=0;
function loop(){ r++; document.getElementById('raf').textContent='raf:'+r; requestAnimationFrame(loop); }
requestAnimationFrame(loop);
setInterval(()=>{ t++; document.getElementById('timer').textContent='timer:'+t; }, 100);
document.addEventListener('visibilitychange', ()=>{ document.getElementById('vis').textContent='vis:'+document.visibilityState; });
document.getElementById('vis').textContent='vis:'+document.visibilityState;
</script>`;

const md5 = (b) => createHash('md5').update(b).digest('hex').slice(0, 12);

const browser = await chromium.connectOverCDP(CDP_URL);
const ctx = browser.contexts()[0];

// Tab 1: animated page (the "match")
const page1 = await ctx.newPage();
await page1.goto('data:text/html,' + encodeURIComponent(animadaHTML));
await page1.bringToFront();
const widget = page1.locator('div.sr-lmt-plus').first();
await widget.waitFor({ state: 'visible', timeout: 5000 });

// Baseline: 2 screenshots while VISIBLE
const v1 = await widget.screenshot({ timeout: 10_000 });
await new Promise((r) => setTimeout(r, 1500));
const v2 = await widget.screenshot({ timeout: 10_000 });
console.log('[visible] hash1=%s hash2=%s same=%s', md5(v1), md5(v2), md5(v1) === md5(v2));

// Tab 2: the user "switches tabs" — open and activate another tab in SAME window context
const page2 = await ctx.newPage();
await page2.goto('data:text/html,<title>otra</title><h1>otra pestana</h1>');
await page2.bringToFront();
await new Promise((r) => setTimeout(r, 1000));

const estado = await page1.evaluate(() => ({
  vis: document.visibilityState,
  raf: document.getElementById('raf').textContent,
  timer: document.getElementById('timer').textContent
}));
console.log('[hidden] page1 state after switch:', JSON.stringify(estado));

// Now screenshot the HIDDEN tab repeatedly, like capturador.ts does every 3s
const hashes = [];
for (let i = 0; i < 4; i++) {
  try {
    const buf = await widget.screenshot({ timeout: 10_000 });
    hashes.push(md5(buf));
    console.log('[hidden] shot %d ok, hash=%s', i, md5(buf));
  } catch (err) {
    hashes.push('FAIL');
    console.log('[hidden] shot %d FAILED: %s', i, String(err).split('\n')[0]);
  }
  // did the screenshot itself re-activate the tab?
  const vis = await page1.evaluate(() => document.visibilityState).catch(() => 'eval-failed');
  const raf = await page1.evaluate(() => document.getElementById('raf').textContent).catch(() => '?');
  const timer = await page1.evaluate(() => document.getElementById('timer').textContent).catch(() => '?');
  console.log('         after shot %d: vis=%s %s %s', i, vis, raf, timer);
  await new Promise((r) => setTimeout(r, 3000));
}
console.log('[hidden] all hashes:', hashes.join(' '), '| allSame=', new Set(hashes).size === 1);

// Finally: does a second bringToFront fix it (the suggested self-heal)?
await page1.bringToFront();
await new Promise((r) => setTimeout(r, 1500));
const h1 = await widget.screenshot({ timeout: 10_000 });
await new Promise((r) => setTimeout(r, 1500));
const h2 = await widget.screenshot({ timeout: 10_000 });
console.log('[refronted] hash1=%s hash2=%s same=%s', md5(h1), md5(h2), md5(h1) === md5(h2));

await browser.close();
console.log('DONE');

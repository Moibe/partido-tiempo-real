// Uso: node scripts/sondear-visibilidad.mjs
// ¿La ventana minimizada congela la animación del widget? Restaura la ventana
// vía CDP, reporta visibilityState antes/después y toma una ráfaga de
// screenshots de la cancha para ver si el balón se mueve de verdad.
import { chromium } from 'playwright-core';

const browser = await chromium.connectOverCDP('http://localhost:9222');
const paginas = browser.contexts().flatMap((c) => c.pages());
let page = null;
for (const p of paginas) {
	const n = await p
		.locator('.sr-lmt-plus__comp.srm-isLmt')
		.count()
		.catch(() => 0);
	if (n > 0) {
		page = p;
		break;
	}
}
if (!page) {
	console.error('Ninguna pestaña tiene la cancha.');
	await browser.close();
	process.exit(1);
}
console.log('Página:', page.url());

const visibilidad = () => page.evaluate(() => document.visibilityState);
console.log('visibilityState antes:', await visibilidad());

// Restaurar la ventana (des-minimizar) vía CDP crudo.
const cdp = await page.context().newCDPSession(page);
const { windowId } = await cdp.send('Browser.getWindowForTarget');
await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
await page.bringToFront();
await page.waitForTimeout(1500);
console.log('visibilityState después de restaurar:', await visibilidad());

// Ráfaga: 6 frames de la cancha cada 2 s.
const cancha = page.locator('.sr-lmt-plus__comp.srm-isLmt').first();
for (let i = 0; i < 6; i++) {
	await cancha.screenshot({ path: `shots/_secciones/rafaga-${i}.png`, timeout: 8000 });
	await page.waitForTimeout(2000);
}
console.log('ráfaga lista: shots/_secciones/rafaga-0..5.png');
await browser.close();

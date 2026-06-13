// Uso: node scripts/buscar-vivo.mjs
// Encuentra un partido de soccer en vivo en Cloudbet que tenga el tracker
// (div.sr-lmt-plus con cancha) y deja la pestaña abierta en él. Imprime la URL.
import { chromium } from 'playwright-core';

const browser = await chromium.connectOverCDP('http://localhost:9222');
const contexto = browser.contexts()[0];
let page = contexto.pages().find((p) => p.url().includes('cloudbet')) ?? (await contexto.newPage());
await page.bringToFront();

await page.goto('https://www.cloudbet.com/en/sports/in-play', {
	waitUntil: 'domcontentloaded',
	timeout: 30_000
});
// Deja que el listado en vivo hidrate.
await page.waitForTimeout(6000);

// Links de partidos de soccer: /en/sports/soccer/<liga>/<id>
const enlaces = await page.evaluate(() => {
	const urls = new Set();
	for (const a of document.querySelectorAll('a[href*="/sports/soccer/"]')) {
		const href = a.getAttribute('href') ?? '';
		if (/\/sports\/soccer\/[^/]+\/\d+/.test(href)) urls.add(href.split('?')[0]);
	}
	return [...urls];
});
console.log(`Partidos de soccer en vivo encontrados: ${enlaces.length}`);

for (const ruta of enlaces.slice(0, 6)) {
	const url = new URL(ruta, 'https://www.cloudbet.com').toString();
	console.log(`Probando: ${url}`);
	await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
	try {
		await page
			.locator('.sr-lmt-plus__comp.srm-isLmt')
			.first()
			.waitFor({ state: 'visible', timeout: 15_000 });
		console.log(`CON TRACKER: ${url}`);
		await browser.close();
		process.exit(0);
	} catch {
		console.log('  sin tracker, siguiente…');
	}
}
console.log('Ninguno de los probados tiene tracker.');
await browser.close();
process.exit(1);

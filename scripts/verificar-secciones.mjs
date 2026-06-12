// Uso: node scripts/verificar-secciones.mjs
// Captura una imagen de cada sección candidata del widget para confirmar
// a ojo que los selectores corresponden a marcador / momentum / cancha / stats.
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const SECCIONES = {
	marcador: '.sr-lmt-plus__segment.srm-scoreboard',
	momentum: '.sr-lmt-plus__segment.srm-momentum',
	cancha: '.sr-lmt-plus__comp.srm-isLmt',
	estadisticas: '.sr-lmt-plus__comp.srm-notLmt'
};

const browser = await chromium.connectOverCDP('http://localhost:9222');
const paginas = browser.contexts().flatMap((c) => c.pages());
let page = null;
for (const p of paginas) {
	const n = await p
		.locator('div.sr-lmt-plus')
		.count()
		.catch(() => 0);
	if (n > 0) {
		page = p;
		break;
	}
}
if (!page) {
	console.error('Ninguna pestaña tiene el widget.');
	await browser.close();
	process.exit(1);
}
await page.bringToFront();

await mkdir('shots/_secciones', { recursive: true });
for (const [nombre, sel] of Object.entries(SECCIONES)) {
	try {
		await page.locator(sel).first().screenshot({ path: `shots/_secciones/${nombre}.png`, timeout: 8000 });
		console.log(`ok  ${nombre}  <-  ${sel}`);
	} catch (e) {
		console.log(`FALLO  ${nombre}  <-  ${sel}  (${String(e).split('\n')[0]})`);
	}
}
await browser.close();

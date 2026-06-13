// Uso: node scripts/leer-marcador.mjs [url]
// Lee el marcador del widget Sportradar DIRECTO del DOM (sin OCR ni IA) y lo
// devuelve estructurado: periodo, reloj, goles, equipos y último goleador por
// lado. Prototipo del leer() que irá en el marcadorReader de partido-nucleo.
import { chromium } from 'playwright-core';

const browser = await chromium.connectOverCDP('http://localhost:9222').catch(() => null);
if (!browser) {
	console.error('No conecté al Chrome (9222).');
	process.exit(1);
}

const paginas = browser.contexts().flatMap((c) => c.pages());
let page = null;
for (const p of paginas) {
	const n = await p.locator('div.sr-lmt-plus').count().catch(() => 0);
	if (n > 0) {
		page = p;
		break;
	}
}
const urlPedida = process.argv[2];
if (!page && urlPedida) {
	page = await browser.contexts()[0].newPage();
	await page.goto(urlPedida, { waitUntil: 'domcontentloaded', timeout: 30_000 });
	await page.locator('.sr-lmt-plus__segment.srm-scoreboard').first().waitFor({ state: 'visible', timeout: 20_000 });
}
if (!page) {
	console.error('Ninguna pestaña tiene el widget. Pásame la URL de un partido en vivo.');
	await browser.close();
	process.exit(1);
}

const marcador = page.locator('.sr-lmt-plus__segment.srm-scoreboard').first();
const datos = await marcador.evaluate((raiz) => {
	const txt = (el, sel) => el?.querySelector(sel)?.textContent?.trim() ?? null;
	const lado = (n) => {
		const team = raiz.querySelector(`.sr-lmt-plus-scb__team.srm-team${n}`);
		const scorer = raiz.querySelector(`.sr-lmt-plus-scb__last-scorer.srm-team${n}`);
		const minuto = txt(scorer, '.sr-last-goal-scorer-label__scorer-time');
		const jugador = txt(scorer, '.sr-last-goal-scorer-label__scorer-name');
		return {
			nombre: txt(team, '.sr-lmt-plus-scb__team-name'),
			abrev: txt(team, '.sr-lmt-plus-scb__team-abbr'),
			goles: txt(raiz, `.sr-lmt-plus-scb__result-team.srm-team${n}`),
			ultimoGol: minuto || jugador ? { minuto, jugador } : null
		};
	};
	return {
		periodo: txt(raiz, '.sr-lmt-plus-scb__s-cap'),
		reloj: txt(raiz, '.sr-lmt-plus-scb__clock'),
		local: lado(1),
		visitante: lado(2)
	};
});

console.log('Página:', page.url());
console.log(JSON.stringify(datos, null, 2));

await browser.close();

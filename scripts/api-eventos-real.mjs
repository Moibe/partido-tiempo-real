// Uso: node scripts/api-eventos-real.mjs [urlListado]
// La API /sports-api/v6 rechaza un fetch propio ("restricted endpoint"), pero
// el propio sitio la consume con éxito. Este script NAVEGA a la página de
// in-play y captura la respuesta REAL que descarga el frontend para la lista de
// eventos en vivo: imprime los headers de la request (para saber qué la
// desbloquea) y el cuerpo JSON (para mapear id, competición, equipos, estado).
// También extrae los enlaces de partido del DOM de esa página.
import { chromium } from 'playwright-core';

const LISTADO = process.argv[2] ?? 'https://www.cloudbet.com/en/sports/live';

const browser = await chromium.connectOverCDP('http://localhost:9222').catch(() => null);
if (!browser) {
	console.error('No conecté al Chrome (9222).');
	process.exit(1);
}
const ctx = browser.contexts()[0];
const page = await ctx.newPage();

const respuestas = [];
page.on('response', (resp) => {
	if (/\/sports-api\/v6\/sports\/events(\?|\/)/.test(resp.url())) respuestas.push(resp);
});

await page.goto(LISTADO, { waitUntil: 'domcontentloaded', timeout: 30_000 });
await page.waitForTimeout(8000);

// La lista en vivo: events con query ?...live=true (no events/{id}).
const lista = respuestas.find((r) => /\/events\?/.test(r.url()) && /live=true/.test(r.url()));
const elegida = lista ?? respuestas[0];

if (elegida) {
	console.log('=== Request que SÍ funciona ===');
	console.log('URL:', elegida.url());
	console.log('Status:', elegida.status());
	console.log('Request headers:');
	const h = elegida.request().headers();
	for (const [k, v] of Object.entries(h)) console.log(`  ${k}: ${v}`);
	const body = await elegida.json().catch((e) => ({ _err: String(e) }));
	console.log('\n=== Body (recortado 6000) ===');
	const s = JSON.stringify(body, null, 2);
	console.log(s.length > 6000 ? s.slice(0, 6000) + `\n…(+${s.length - 6000} chars)` : s);
} else {
	console.log('No capturé ninguna respuesta de /sports-api/v6/sports/events en esta página.');
	console.log('Respuestas vistas:', respuestas.map((r) => r.url()).slice(0, 10));
}

// Enlaces de partido en el DOM de la página de in-play.
const enlaces = await page.evaluate(() => {
	const out = [];
	for (const a of document.querySelectorAll('a[href]')) {
		const href = a.getAttribute('href') || '';
		if (/\/sports\/soccer\/[^/]+\/\d+/.test(href)) out.push(href.split('?')[0]);
	}
	return [...new Set(out)];
});
console.log(`\n=== Enlaces de partido (soccer) en el DOM de ${LISTADO} (${enlaces.length}) ===`);
for (const h of enlaces.slice(0, 50)) console.log('  ' + h);

await page.close();
await browser.close();

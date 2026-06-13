// Uso: node scripts/descubrir-partidos.mjs [urlListado]
// Estudia "de dónde viven" las URLs de partido en Cloudbet: abre la sección de
// fútbol en tu Chrome logueado, captura los endpoints JSON/XHR que consulta el
// SPA y extrae del DOM los enlaces de partido (/sports/soccer/<competicion>/<id>).
// Sirve para redescubrir URLs de partidos en vivo sin pegarlas a mano.
import { chromium } from 'playwright-core';

const LISTADO = process.argv[2] ?? 'https://www.cloudbet.com/en/sports/soccer';

const browser = await chromium.connectOverCDP('http://localhost:9222').catch(() => null);
if (!browser) {
	console.error('No conecté al Chrome (9222). ¿Está corriendo el Chrome dedicado?');
	process.exit(1);
}

const ctx = browser.contexts()[0];
if (!ctx) {
	console.error('El Chrome no tiene ninguna ventana abierta.');
	await browser.close();
	process.exit(1);
}
const page = await ctx.newPage();

// Captura metadatos de cada respuesta JSON (deduplicada por host+path).
const apis = new Map();
page.on('response', (resp) => {
	try {
		const u = new URL(resp.url());
		const ct = resp.headers()['content-type'] || '';
		if (!/json/i.test(ct)) return;
		const key = u.host + u.pathname;
		if (apis.has(key)) return;
		apis.set(key, {
			method: resp.request().method(),
			status: resp.status(),
			host: u.host,
			path: u.pathname,
			search: u.search.slice(0, 140)
		});
	} catch {
		/* ignora */
	}
});

await page.goto(LISTADO, { waitUntil: 'domcontentloaded', timeout: 30_000 });
await page.waitForTimeout(7000); // deja que el SPA pida y pinte los eventos

// Enlaces de partido en el DOM (href con patrón /sports/soccer/<comp>/<id>).
const enlaces = await page.evaluate(() => {
	const out = [];
	for (const a of document.querySelectorAll('a[href]')) {
		const h = a.getAttribute('href') || '';
		if (/\/sports\/soccer\/[^/]+\/\d+/.test(h)) out.push(h.split('?')[0]);
	}
	return [...new Set(out)];
});

console.log('Listado abierto:', page.url());
console.log(`\n=== Enlaces de partido en el DOM (${enlaces.length}) ===`);
for (const h of enlaces.slice(0, 50)) console.log('  ' + h);

const interesa = (a) =>
	/sport|event|feed|graphql|market|competition|fixture|live|inplay|trading/i.test(
		a.path + a.search
	);
console.log(`\n=== Endpoints JSON que huelen a datos de eventos ===`);
for (const a of apis.values()) {
	if (interesa(a)) console.log(`  [${a.method} ${a.status}] ${a.host}${a.path}${a.search}`);
}
console.log(`\n--- Otros endpoints JSON (${[...apis.values()].filter((a) => !interesa(a)).length}) ---`);
for (const a of apis.values()) {
	if (!interesa(a)) console.log(`  [${a.method} ${a.status}] ${a.host}${a.path}`);
}

await page.close();
await browser.close();

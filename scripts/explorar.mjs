// Diagnóstico de una sola vez: radiografía de la página para cazar el
// selector del widget. Lista iframes y contenedores candidatos con sus
// tamaños, y guarda un screenshot del viewport para ubicarlos visualmente.
// Uso: node scripts/explorar.mjs [--tab cloudbet]
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

function arg(nombre, porDefecto) {
	const i = process.argv.indexOf(`--${nombre}`);
	return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : porDefecto;
}

const tabFiltro = arg('tab', 'cloudbet');

const browser = await chromium.connectOverCDP('http://localhost:9222');
const pages = browser.contexts().flatMap((c) => c.pages());
const page = pages.find((p) => p.url().includes(tabFiltro));
if (!page) {
	console.error(`❌ Ninguna pestaña con "${tabFiltro}" en la URL.`);
	process.exit(1);
}

console.log(`📄 ${await page.title()}`);
console.log(`   ${page.url()}\n`);

// --- Iframes: los trackers animados suelen venir embebidos de un proveedor. ---
console.log('— IFRAMES —');
const iframes = await page.locator('iframe').all();
if (iframes.length === 0) console.log('  (ninguno)');
for (const f of iframes) {
	const src = (await f.getAttribute('src')) ?? '(sin src)';
	const box = await f.boundingBox();
	const dims = box ? `${Math.round(box.width)}x${Math.round(box.height)} @ (${Math.round(box.x)},${Math.round(box.y)})` : 'no visible';
	console.log(`  - ${dims}  src: ${src.slice(0, 110)}`);
}

// --- Contenedores candidatos por nombre de clase / testid. ---
console.log('\n— CANDIDATOS (class/id/data-testid con pinta de tracker/match/widget) —');
const candidatos = await page.evaluate(() => {
	const sel =
		'[class*="match" i], [class*="tracker" i], [class*="widget" i], [class*="visuali" i], [class*="scoreboard" i], [data-testid*="match" i], [data-testid*="tracker" i], [data-testid*="widget" i]';
	const vistos = [];
	for (const el of document.querySelectorAll(sel)) {
		const r = el.getBoundingClientRect();
		if (r.width < 150 || r.height < 150) continue; // ruido chico fuera
		vistos.push({
			tag: el.tagName.toLowerCase(),
			id: el.id || null,
			testid: el.getAttribute('data-testid'),
			clases: typeof el.className === 'string' ? el.className.slice(0, 90) : null,
			w: Math.round(r.width),
			h: Math.round(r.height),
			x: Math.round(r.x),
			y: Math.round(r.y)
		});
	}
	return vistos.slice(0, 25);
});
if (candidatos.length === 0) console.log('  (ninguno con tamaño relevante)');
for (const c of candidatos) {
	console.log(
		`  - <${c.tag}> ${c.w}x${c.h} @ (${c.x},${c.y})` +
			(c.testid ? `  testid="${c.testid}"` : '') +
			(c.id ? `  id="${c.id}"` : '') +
			(c.clases ? `  class="${c.clases}"` : '')
	);
}

// --- Screenshot del viewport para correlacionar coordenadas. ---
await mkdir('shots/debug', { recursive: true });
await page.screenshot({ path: 'shots/debug/pagina.png' });
console.log('\n🖼️  Viewport guardado en shots/debug/pagina.png');

await browser.close();

// Diagnóstico de una sola vez: sondea el DOM por coordenadas (columna
// derecha, donde vive el widget) y muestra la cadena de ancestros de cada
// punto, con tamaños, para elegir el contenedor correcto.
// Uso: node scripts/sondear.mjs [--tab cloudbet]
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

const sondeo = await page.evaluate(() => {
	const W = window.innerWidth;
	const H = window.innerHeight;
	// Tres alturas dentro de la columna derecha: marcador, animación, scorecard.
	const puntos = [
		{ x: W - 200, y: 150 },
		{ x: W - 200, y: 350 },
		{ x: W - 200, y: 550 }
	];
	const resultado = { viewport: { W, H }, sondas: [] };
	for (const pt of puntos) {
		let el = document.elementFromPoint(pt.x, pt.y);
		const cadena = [];
		while (el && el !== document.body && cadena.length < 12) {
			const r = el.getBoundingClientRect();
			cadena.push({
				tag: el.tagName.toLowerCase(),
				id: el.id || null,
				testid: el.getAttribute?.('data-testid') ?? null,
				clases: typeof el.className === 'string' ? el.className.slice(0, 80) : null,
				w: Math.round(r.width),
				h: Math.round(r.height),
				x: Math.round(r.x),
				y: Math.round(r.y)
			});
			el = el.parentElement;
		}
		resultado.sondas.push({ punto: pt, cadena });
	}
	return resultado;
});

console.log(`Viewport: ${sondeo.viewport.W}x${sondeo.viewport.H}\n`);
for (const s of sondeo.sondas) {
	console.log(`— Sonda en (${s.punto.x},${s.punto.y}) — del más profundo al más alto:`);
	for (const e of s.cadena) {
		console.log(
			`   <${e.tag}> ${e.w}x${e.h} @ (${e.x},${e.y})` +
				(e.testid ? `  testid="${e.testid}"` : '') +
				(e.id ? `  id="${e.id}"` : '') +
				(e.clases ? `  class="${e.clases}"` : '')
		);
	}
	console.log('');
}

await browser.close();

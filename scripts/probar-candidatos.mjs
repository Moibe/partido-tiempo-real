// Diagnóstico de una sola vez: screenshot de cada contenedor candidato
// (el widget de Sportradar y sus ancestros) para elegir el encuadre viendo.
// Uso: node scripts/probar-candidatos.mjs [--tab cloudbet]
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

await mkdir('shots/debug', { recursive: true });

// Candidato base: el widget de Sportradar. Para los ancestros usamos xpath
// relativo (../) — Playwright lo acepta encadenado al CSS.
const candidatos = [
	{ nombre: 'A-sr-lmt-plus', selector: 'div.sr-lmt-plus' },
	{ nombre: 'B-padre-1', selector: 'div.sr-wwrap >> xpath=..' },
	{ nombre: 'C-padre-2', selector: 'div.sr-wwrap >> xpath=../..' },
	{ nombre: 'D-padre-3', selector: 'div.sr-wwrap >> xpath=../../..' }
];

for (const c of candidatos) {
	try {
		const el = page.locator(c.selector).first();
		const box = await el.boundingBox();
		if (!box || box.width < 100 || box.height < 100 || box.width > 900) {
			console.log(`  ${c.nombre}: descartado (${box ? `${Math.round(box.width)}x${Math.round(box.height)}` : 'no visible'})`);
			continue;
		}
		await el.screenshot({ path: `shots/debug/${c.nombre}.png` });
		console.log(`  ${c.nombre}: ${Math.round(box.width)}x${Math.round(box.height)} → shots/debug/${c.nombre}.png`);
	} catch (err) {
		console.log(`  ${c.nombre}: falló (${err.message.split('\n')[0]})`);
	}
}

await browser.close();

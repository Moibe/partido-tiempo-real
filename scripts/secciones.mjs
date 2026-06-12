// Uso: node scripts/secciones.mjs
// Mapea la estructura interna del widget sr-lmt-plus para encontrar los
// selectores de sus secciones (marcador arriba, cancha en medio, stats abajo).
// Imprime el árbol de bloques con tamaño y clases, y guarda un screenshot de
// cada bloque grande en shots/_secciones/ para confirmar visualmente cuál es cuál.
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const CDP = 'http://localhost:9222';
const browser = await chromium.connectOverCDP(CDP).catch(() => null);
if (!browser) {
	console.error('No pude conectarme al Chrome de capturas (9222). ¿Está corriendo?');
	process.exit(1);
}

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
// Si ninguna pestaña tiene el widget pero nos pasaron URL, la abrimos nosotros.
const urlPedida = process.argv[2];
if (!page && urlPedida) {
	const contexto = browser.contexts()[0];
	page = await contexto.newPage();
	await page.goto(urlPedida, { waitUntil: 'domcontentloaded', timeout: 30_000 });
	await page
		.locator('div.sr-lmt-plus')
		.first()
		.waitFor({ state: 'visible', timeout: 20_000 });
}
if (!page) {
	console.error('Ninguna pestaña tiene div.sr-lmt-plus. Abre la página del partido primero.');
	await browser.close();
	process.exit(1);
}
console.log('Widget encontrado en:', page.url());
await page.bringToFront();

const raiz = page.locator('div.sr-lmt-plus').first();

// Árbol de descendientes con caja y clases, 4 niveles.
const arbol = await raiz.evaluate((el) => {
	const ver = (n, prof) => {
		const r = n.getBoundingClientRect();
		return {
			tag: n.tagName.toLowerCase(),
			clases: typeof n.className === 'string' ? n.className.trim() : '',
			w: Math.round(r.width),
			h: Math.round(r.height),
			hijos: prof > 0 ? [...n.children].map((h) => ver(h, prof - 1)) : []
		};
	};
	return ver(el, 4);
});

// Solo imprimimos bloques con altura visible para no ahogarnos en wrappers.
const pintar = (n, sangria, ruta) => {
	if (n.h >= 30) {
		const clases = n.clases.split(/\s+/).filter(Boolean).slice(0, 4).join('.');
		console.log(`${sangria}[${ruta}] ${n.tag}${clases ? '.' + clases : ''}  ${n.w}x${n.h}`);
	}
	n.hijos.forEach((h, i) => pintar(h, sangria + '  ', ruta ? `${ruta}.${i}` : String(i)));
};
pintar(arbol, '', '');

// Screenshot de cada bloque grande y poco profundo para identificarlo a ojo.
await mkdir('shots/_secciones', { recursive: true });
const candidatos = [];
const juntar = (n, ruta, prof) => {
	if (prof <= 2 && n.h >= 80 && n.clases) candidatos.push({ ...n, ruta });
	n.hijos.forEach((h, i) => juntar(h, ruta ? `${ruta}.${i}` : String(i), prof + 1));
};
juntar(arbol, '', 0);

console.log('\nScreenshots de candidatos:');
for (const c of candidatos) {
	const claseTop = c.clases.split(/\s+/)[0];
	const sel = `div.sr-lmt-plus ${c.tag}.${claseTop}`;
	try {
		const loc = page.locator(sel).first();
		const archivo = `shots/_secciones/${c.ruta.replaceAll('.', '-')}-${claseTop.replace(/[^a-z0-9_-]/gi, '_')}.png`;
		await loc.screenshot({ path: archivo, timeout: 5000 });
		console.log(`  ${archivo}  <-  ${sel}  (${c.w}x${c.h})`);
	} catch {
		console.log(`  (no pude capturar ${sel})`);
	}
}

await browser.close();

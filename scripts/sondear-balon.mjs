// Uso: node scripts/sondear-balon.mjs
// ¿El balón del LMT es un elemento del DOM con coordenadas legibles, o un
// canvas opaco? Inspecciona la sección de la cancha buscando svg/canvas y
// elementos cuyo class/id huela a balón, y muestra sus posiciones.
import { chromium } from 'playwright-core';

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
// Si ninguna pestaña tiene el widget pero nos pasaron URL, la abrimos.
const urlPedida = process.argv[2];
if (!page && urlPedida) {
	page = await browser.contexts()[0].newPage();
	await page.goto(urlPedida, { waitUntil: 'domcontentloaded', timeout: 30_000 });
	await page
		.locator('.sr-lmt-plus__comp.srm-isLmt')
		.first()
		.waitFor({ state: 'visible', timeout: 20_000 });
}
if (!page) {
	console.error('Ninguna pestaña tiene el widget.');
	await browser.close();
	process.exit(1);
}
console.log('Página:', page.url());

const cancha = page.locator('.sr-lmt-plus__comp.srm-isLmt').first();
const info = await cancha.evaluate((raiz) => {
	const res = {
		svgs: raiz.querySelectorAll('svg').length,
		canvases: raiz.querySelectorAll('canvas').length,
		sospechosos: []
	};
	// Todo elemento cuyo class/id mencione ball/puck/marker/position.
	for (const el of raiz.querySelectorAll('*')) {
		const clase = (typeof el.className === 'string' ? el.className : el.className?.baseVal) ?? '';
		const id = el.id ?? '';
		if (/ball|puck|marker|position/i.test(clase + ' ' + id)) {
			const r = el.getBoundingClientRect();
			res.sospechosos.push({
				tag: el.tagName.toLowerCase(),
				clase: clase.trim().slice(0, 120),
				id,
				caja: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
				transform: el.getAttribute('transform') ?? el.style?.transform ?? null
			});
		}
	}
	// Y una muestra de la estructura: primeros niveles dentro de la cancha.
	const ver = (n, prof) => {
		if (prof > 3) return null;
		const clase = (typeof n.className === 'string' ? n.className : n.className?.baseVal) ?? '';
		return {
			tag: n.tagName.toLowerCase(),
			clase: clase.trim().slice(0, 80),
			hijos: [...n.children].map((h) => ver(h, prof + 1)).filter(Boolean)
		};
	};
	res.arbol = ver(raiz, 0);
	return res;
});

console.log(`svg: ${info.svgs}  canvas: ${info.canvases}`);
console.log('\nSospechosos de ser el balón:');
for (const s of info.sospechosos) {
	console.log(` <${s.tag} class="${s.clase}" id="${s.id}">  caja=${JSON.stringify(s.caja)}  transform=${s.transform}`);
}
console.log('\nÁrbol (3 niveles):');
const pintar = (n, sangria) => {
	console.log(`${sangria}${n.tag}${n.clase ? '.' + n.clase.split(/\s+/).slice(0, 3).join('.') : ''}`);
	for (const h of n.hijos) pintar(h, sangria + '  ');
};
pintar(info.arbol, '');

await browser.close();

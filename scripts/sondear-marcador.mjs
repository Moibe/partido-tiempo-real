// Uso: node scripts/sondear-marcador.mjs [url]
// Sondea la sección del marcador del LMT (.sr-lmt-plus__segment.srm-scoreboard)
// para descubrir de qué nodos del DOM salen: el tiempo/reloj, el periodo, los
// nombres de los equipos y el marcador. Imprime (1) el árbol completo con clases
// y, en las hojas, su texto visible; (2) los nodos cuyo class/id huele a
// clock/time/score/team/etc.; (3) cada texto visible no vacío con su selector
// aproximado — así mapeamos "03:24", "0", "Northcote" -> selector exacto.
import { chromium } from 'playwright-core';

const browser = await chromium.connectOverCDP('http://localhost:9222').catch(() => null);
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
const urlPedida = process.argv[2];
if (!page && urlPedida) {
	page = await browser.contexts()[0].newPage();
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
console.log('Página:', page.url());
await page.bringToFront();

const SEL = '.sr-lmt-plus__segment.srm-scoreboard';
const marcador = page.locator(SEL).first();
try {
	await marcador.waitFor({ state: 'visible', timeout: 20_000 });
} catch {
	console.error(`No encontré la sección del marcador (${SEL}).`);
	await browser.close();
	process.exit(1);
}

const info = await marcador.evaluate((raiz) => {
	const clasesDe = (el) =>
		(typeof el.className === 'string' ? el.className : el.className?.baseVal) ?? '';

	// (1) Árbol completo: tag + clases + texto si es hoja (sin hijos elemento).
	const ver = (n) => {
		const hijos = [...n.children];
		const texto = hijos.length === 0 ? (n.textContent ?? '').trim() : '';
		return {
			tag: n.tagName.toLowerCase(),
			clase: clasesDe(n).trim(),
			texto: texto.slice(0, 60),
			hijos: hijos.map(ver)
		};
	};

	// (2) Sospechosos por class/id.
	const sospechosos = [];
	const RX = /clock|time|min|period|status|score|result|team|competitor|home|away|player|name|jersey|shirt/i;
	for (const el of raiz.querySelectorAll('*')) {
		const clase = clasesDe(el);
		const id = el.id ?? '';
		if (RX.test(clase + ' ' + id)) {
			const hijos = [...el.children];
			sospechosos.push({
				tag: el.tagName.toLowerCase(),
				clase: clase.trim().slice(0, 140),
				id,
				texto: hijos.length === 0 ? (el.textContent ?? '').trim().slice(0, 60) : ''
			});
		}
	}

	// (3) Hojas con texto visible no vacío + un selector aproximado (cadena de
	//     primera-clase desde la raíz del marcador).
	const textos = [];
	const ruta = (el) => {
		const cadena = [];
		let cur = el;
		while (cur && cur !== raiz.parentElement) {
			const c = clasesDe(cur).trim().split(/\s+/).filter(Boolean)[0];
			cadena.unshift(c ? `${cur.tagName.toLowerCase()}.${c}` : cur.tagName.toLowerCase());
			if (cur === raiz) break;
			cur = cur.parentElement;
		}
		return cadena.join(' > ');
	};
	for (const el of raiz.querySelectorAll('*')) {
		if (el.children.length > 0) continue;
		const t = (el.textContent ?? '').trim();
		if (!t) continue;
		textos.push({ texto: t.slice(0, 60), selector: ruta(el) });
	}

	return { arbol: ver(raiz), sospechosos, textos };
});

console.log(`\n=== Árbol de ${SEL} ===`);
const pintar = (n, sangria) => {
	const cls = n.clase ? '.' + n.clase.split(/\s+/).slice(0, 4).join('.') : '';
	const txt = n.texto ? `   «${n.texto}»` : '';
	console.log(`${sangria}${n.tag}${cls}${txt}`);
	for (const h of n.hijos) pintar(h, sangria + '  ');
};
pintar(info.arbol, '');

console.log('\n=== Sospechosos (class/id huele a dato) ===');
for (const s of info.sospechosos) {
	const txt = s.texto ? `   «${s.texto}»` : '';
	console.log(` <${s.tag} class="${s.clase}"${s.id ? ` id="${s.id}"` : ''}>${txt}`);
}

console.log('\n=== Textos visibles -> selector ===');
for (const t of info.textos) {
	console.log(` «${t.texto}»\n    ${t.selector}`);
}

await browser.close();

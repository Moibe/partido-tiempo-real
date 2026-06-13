// Uso: node scripts/sondear-movimiento.mjs [segundos]
// Detecta empíricamente qué elementos del pitch se mueven: muestrea las cajas
// de todos los descendientes de la cancha cada 500 ms durante la ventana dada
// (15 s por defecto) y reporta los que cambiaron de posición y cuántas veces —
// el balón se delata solo aunque el juego tenga pausas.
import { chromium } from 'playwright-core';

const VENTANA_S = Number(process.argv[2] ?? 15);

const browser = await chromium.connectOverCDP('http://localhost:9222');
const paginas = browser.contexts().flatMap((c) => c.pages());
let page = null;
for (const p of paginas) {
	const n = await p
		.locator('.sr-lmt-plus__comp.srm-isLmt')
		.count()
		.catch(() => 0);
	if (n > 0) {
		page = p;
		break;
	}
}
if (!page) {
	console.error('Ninguna pestaña tiene la cancha del tracker.');
	await browser.close();
	process.exit(1);
}
console.log('Página:', page.url());
console.log(`Observando ${VENTANA_S} s…`);
await page.bringToFront();

const cancha = page.locator('.sr-lmt-plus__comp.srm-isLmt').first();
const resultado = await cancha.evaluate(async (raiz, ventanaMs) => {
	const describir = (el) => {
		const clase = (typeof el.className === 'string' ? el.className : el.className?.baseVal) ?? '';
		const padre = el.parentElement;
		const clasePadre =
			(typeof padre?.className === 'string' ? padre.className : padre?.className?.baseVal) ?? '';
		return {
			tag: el.tagName.toLowerCase(),
			clase: clase.trim().slice(0, 90),
			padre: `${padre?.tagName?.toLowerCase() ?? '?'}.${clasePadre.trim().slice(0, 60)}`
		};
	};

	// Estado por elemento: última caja conocida + estadísticas de movimiento.
	const seguimiento = new Map();
	const registrar = () => {
		for (const el of raiz.querySelectorAll('*')) {
			const r = el.getBoundingClientRect();
			if (r.width === 0 && r.height === 0) continue;
			const visto = seguimiento.get(el);
			if (!visto) {
				seguimiento.set(el, {
					x0: r.x,
					y0: r.y,
					x: r.x,
					y: r.y,
					w: r.width,
					h: r.height,
					movimientos: 0,
					distancia: 0
				});
			} else {
				const dx = r.x - visto.x;
				const dy = r.y - visto.y;
				if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
					visto.movimientos++;
					visto.distancia += Math.hypot(dx, dy);
					visto.x = r.x;
					visto.y = r.y;
				}
			}
		}
	};

	registrar();
	const fin = Date.now() + ventanaMs;
	while (Date.now() < fin) {
		await new Promise((r) => setTimeout(r, 500));
		registrar();
	}

	const movidos = [];
	for (const [el, v] of seguimiento) {
		if (v.movimientos > 0 && el.isConnected) {
			movidos.push({
				...describir(el),
				movimientos: v.movimientos,
				distancia: Math.round(v.distancia),
				de: { x: Math.round(v.x0), y: Math.round(v.y0) },
				a: { x: Math.round(v.x), y: Math.round(v.y) },
				w: Math.round(v.w),
				h: Math.round(v.h)
			});
		}
	}
	movidos.sort((a, b) => b.distancia - a.distancia);
	return { total: seguimiento.size, movidos: movidos.slice(0, 30) };
}, VENTANA_S * 1000);

console.log(`Elementos vistos: ${resultado.total}`);
console.log(`\nSe movieron (top ${resultado.movidos.length} por distancia):`);
for (const m of resultado.movidos) {
	console.log(
		` <${m.tag}${m.clase ? ' class="' + m.clase + '"' : ''}>  ${m.w}x${m.h}  mov=${m.movimientos}  dist=${m.distancia}px  (${m.de.x},${m.de.y})->(${m.a.x},${m.a.y})\n    padre: ${m.padre}`
	);
}
await browser.close();

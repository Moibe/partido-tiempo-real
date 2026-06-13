// Uso: node scripts/registrar-balon.mjs [segundos]
// Prueba de concepto: registra los movimientos del balón leyendo el DOM del
// tracker (sin imágenes, sin IA). Muestrea cada 400 ms; emite un evento cada
// vez que la posición (en % de la cancha) o el estado del juego cambian.
import { chromium } from 'playwright-core';

const VENTANA_S = Number(process.argv[2] ?? 40);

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
	console.error('Ninguna pestaña tiene la cancha.');
	await browser.close();
	process.exit(1);
}
console.log('Página:', page.url());
console.log(`Registrando ${VENTANA_S} s…\n`);
await page.bringToFront();

const cancha = page.locator('.sr-lmt-plus__comp.srm-isLmt').first();
const eventos = await cancha.evaluate(async (raiz, ventanaMs) => {
	const out = [];
	const fin = Date.now() + ventanaMs;
	let previo = null;
	while (Date.now() < fin) {
		const marco = raiz.getBoundingClientRect();
		// El balón: icono bspot__change; si no está (pausas), el anillo de ping.
		const bola =
			raiz.querySelector('.sr-lmt-bspot__change') ?? raiz.querySelector('.sr-lmt-bspot__ping');
		// Estado del juego: la cadena de situación activa (Ball Safe / Attacking / …).
		const estado =
			raiz
				.querySelector('.sr-lmt-sitstr__str.srm-active .sr-lmt-sitstr__text')
				?.textContent?.trim() ?? null;
		if (bola && marco.width > 0) {
			const r = bola.getBoundingClientRect();
			// Posición del centro del balón en % del ancho/alto de la cancha.
			const x = Math.round(((r.x + r.width / 2 - marco.x) / marco.width) * 1000) / 10;
			const y = Math.round(((r.y + r.height / 2 - marco.y) / marco.height) * 1000) / 10;
			const firma = `${x},${y},${estado}`;
			if (firma !== previo) {
				out.push({ t: new Date().toISOString(), x, y, estado });
				previo = firma;
			}
		}
		await new Promise((r) => setTimeout(r, 400));
	}
	return out;
}, VENTANA_S * 1000);

console.log(`Eventos registrados: ${eventos.length}`);
for (const e of eventos) {
	console.log(`${e.t.slice(11, 23)}  x=${String(e.x).padStart(5)}%  y=${String(e.y).padStart(5)}%  ${e.estado ?? ''}`);
}
await browser.close();

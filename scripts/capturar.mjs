// Captura en loop el widget del partido (screenshot del elemento, no de la
// página entera) desde tu Chrome real ya logueado.
//
// Uso:
//   node scripts/capturar.mjs [opciones]
//
// Opciones:
//   --selector   CSS del elemento a capturar
//                (default: "div.sr-lmt-plus", el Live Match Tracker de
//                Sportradar que embebe Cloudbet)
//   --tab        texto que debe contener la URL de la pestaña (default: "cloudbet")
//   --intervalo  milisegundos entre capturas (default: 3000)
//   --carpeta    subcarpeta dentro de shots/ (default: "partido")
//   --max        detenerse tras N capturas (default: sin límite)
//
// Detener: Ctrl+C. Tu Chrome no se cierra, solo se desconecta.
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

// --- Args de línea de comandos, sin dependencias. ---
function arg(nombre, porDefecto) {
	const i = process.argv.indexOf(`--${nombre}`);
	return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : porDefecto;
}

const selector = arg('selector', 'div.sr-lmt-plus');
const tabFiltro = arg('tab', 'cloudbet');
const intervalo = Number(arg('intervalo', '3000'));
const carpeta = `shots/${arg('carpeta', 'partido')}`;
const max = Number(arg('max', 'Infinity'));

// --- Conexión al Chrome de capturas. ---
const browser = await chromium.connectOverCDP('http://localhost:9222');
const pages = browser.contexts().flatMap((c) => c.pages());
const page = pages.find((p) => p.url().includes(tabFiltro));

if (!page) {
	console.error(`❌ Ninguna pestaña contiene "${tabFiltro}" en su URL. Pestañas:`);
	for (const p of pages) console.error(`  - ${p.url()}`);
	await browser.close();
	process.exit(1);
}

console.log(`📄 Pestaña: ${page.url()}`);

const widget = page.locator(selector).first();
try {
	await widget.waitFor({ state: 'visible', timeout: 10_000 });
} catch {
	console.error(`❌ No encontré nada visible con el selector: ${selector}`);
	await browser.close();
	process.exit(1);
}

await mkdir(carpeta, { recursive: true });
console.log(`📸 Capturando cada ${intervalo} ms → ${carpeta}/  (Ctrl+C para parar)\n`);

// --- Salida limpia con Ctrl+C. ---
let corriendo = true;
process.on('SIGINT', () => {
	corriendo = false;
	console.log('\n🛑 Deteniendo…');
});

let n = 0;
let repetidas = 0;
let fallas = 0;
let hashAnterior = null;
while (corriendo && n < max) {
	const inicio = Date.now();
	const ts = new Date().toISOString().replace(/[:.]/g, '-');
	try {
		// Dedupe: en partidos simulados el widget pasa varios segundos
		// estático; solo guardamos frames que de verdad cambiaron.
		const buf = await widget.screenshot();
		const hash = createHash('md5').update(buf).digest('hex');
		if (hash === hashAnterior) {
			repetidas++;
		} else {
			await writeFile(`${carpeta}/${ts}.png`, buf);
			hashAnterior = hash;
			n++;
		}
		fallas = 0;
		process.stdout.write(`\r  ${n} guardadas · ${repetidas} repetidas omitidas   `);
	} catch (err) {
		// Tolerante a fallas pasajeras (re-render, tab cargando); si el
		// elemento desapareció de plano, mejor avisar y salir.
		fallas++;
		console.error(`\n⚠️  Falló la captura (${fallas}/5): ${err.message.split('\n')[0]}`);
		if (fallas >= 5) {
			console.error('❌ 5 fallas seguidas; ¿sigue abierto el partido? Saliendo.');
			break;
		}
	}
	// Respeta el intervalo descontando lo que tardó el screenshot.
	const resto = intervalo - (Date.now() - inicio);
	if (resto > 0) await new Promise((r) => setTimeout(r, resto));
}

await browser.close();
console.log(`\n✅ Listo: ${n} capturas en ${carpeta}/ (${repetidas} repetidas omitidas)`);

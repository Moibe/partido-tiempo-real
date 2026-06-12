// Prueba de conexión: ¿Playwright ve tu Chrome de capturas?
// Uso: node scripts/probar-conexion.mjs
import { chromium } from 'playwright-core';

try {
	const browser = await chromium.connectOverCDP('http://localhost:9222');
	const pages = browser.contexts().flatMap((c) => c.pages());

	if (pages.length === 0) {
		console.log('✅ Conectado al Chrome de capturas, pero no hay pestañas abiertas.');
	} else {
		console.log(`✅ Conectado. Pestañas abiertas (${pages.length}):\n`);
		for (const p of pages) {
			console.log(`  - ${p.url()}`);
		}
	}

	await browser.close(); // solo desconecta; tu Chrome sigue abierto
} catch (err) {
	console.error('❌ No pude conectarme a http://localhost:9222');
	console.error('   ¿Lanzaste Chrome con scripts/chrome-capturas.bat?');
	console.error(`   Detalle: ${err.message}`);
	process.exit(1);
}

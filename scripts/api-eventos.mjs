// Uso: node scripts/api-eventos.mjs [eventId]
// Llama la API de Cloudbet (sports-api/v6) DESDE la página (mismo origen, tus
// cookies) para entender su forma: (1) lista de eventos de fútbol EN VIVO y
// (2) un evento puntual. Imprime claves y una muestra recortada para mapear
// event id, slug de competición, equipos y estado/marcador.
import { chromium } from 'playwright-core';

const EVENT_ID = process.argv[2] ?? '34922823';

const browser = await chromium.connectOverCDP('http://localhost:9222').catch(() => null);
if (!browser) {
	console.error('No conecté al Chrome (9222).');
	process.exit(1);
}
const ctx = browser.contexts()[0];
let page = ctx.pages().find((p) => p.url().includes('cloudbet.com'));
if (!page) {
	page = await ctx.newPage();
	await page.goto('https://www.cloudbet.com/en/sports/soccer', {
		waitUntil: 'domcontentloaded',
		timeout: 30_000
	});
}

const out = await page.evaluate(
	async ({ eventId }) => {
		const get = async (url) => {
			const r = await fetch(url, { headers: { accept: 'application/json' } });
			return { status: r.status, body: await r.json().catch(() => null) };
		};
		const live = await get(
			'/sports-api/v6/sports/events?include-all-event-types=false&include-pretrading=false&limit=30&live=true&locale=en&markets=soccer.match_odds'
		);
		const uno = await get(
			`/sports-api/v6/sports/events/${eventId}?entities=all&locale=en&markets=soccer.match_odds`
		);
		return { live, uno };
	},
	{ eventId: EVENT_ID }
);

const preview = (label, val, max = 5000) => {
	console.log(`\n===== ${label} =====`);
	const s = JSON.stringify(val, null, 2);
	console.log(s.length > max ? s.slice(0, max) + `\n…(+${s.length - max} chars)` : s);
};

console.log('LIVE status:', out.live.status, ' | UNO status:', out.uno.status);
console.log(
	'\nLIVE top-level keys:',
	out.live.body ? Object.keys(out.live.body) : '(sin body)'
);
preview('LIVE body (recortado)', out.live.body, 6000);

console.log(
	'\nUNO top-level keys:',
	out.uno.body ? Object.keys(out.uno.body) : '(sin body)'
);
preview('UNO body (recortado)', out.uno.body, 6000);

await browser.close();

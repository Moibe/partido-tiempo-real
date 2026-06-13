// POST /api/capturas/iniciar — arranca el loop de capturas para una URL.
import { error, json } from '@sveltejs/kit';
import { capturador, carpetaDesdeUrl, sanear } from '@moibe/partido-nucleo';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	const cuerpo = await request.json().catch(() => ({}));
	const url = typeof cuerpo.url === 'string' ? cuerpo.url.trim() : '';

	let parseada: URL;
	try {
		parseada = new URL(url);
		if (!['http:', 'https:'].includes(parseada.protocol)) throw new Error();
	} catch {
		error(400, 'Falta una URL válida (http/https).');
	}

	const carpeta =
		(typeof cuerpo.carpeta === 'string' && sanear(cuerpo.carpeta)) || carpetaDesdeUrl(parseada);

	try {
		return json(await capturador.iniciar(url, carpeta));
	} catch (err) {
		error(409, err instanceof Error ? err.message : 'No se pudo iniciar la captura.');
	}
};

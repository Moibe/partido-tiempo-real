// POST /api/capturas/iniciar — arranca el loop de capturas para una URL.
import { error, json } from '@sveltejs/kit';
import { capturador } from '$lib/server/capturador';
import type { RequestHandler } from './$types';

/** Nombre de carpeta seguro: minúsculas, [a-z0-9-_], sin traversal. */
function sanear(nombre: string): string {
	return nombre
		.toLowerCase()
		.replace(/[^a-z0-9-_]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 60);
}

/** Carpeta default a partir de la URL: fecha + último segmento del path. */
function carpetaDesdeUrl(url: URL): string {
	const segmento = url.pathname.split('/').filter(Boolean).pop() ?? 'partido';
	const fecha = new Date().toISOString().slice(0, 10);
	return sanear(`${fecha}-${segmento}`);
}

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

// GET /api/capturas/ultima.png?seccion=cancha — el frame más reciente de la
// sección pedida (cancha por defecto), directo de memoria.
import { error } from '@sveltejs/kit';
import { capturador, NOMBRES_SECCION, type NombreSeccion } from '$lib/server/capturador';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => {
	const seccion = (url.searchParams.get('seccion') ?? 'cancha') as NombreSeccion;
	if (!NOMBRES_SECCION.includes(seccion)) error(400, 'Sección desconocida.');
	const buf = capturador.ultimaImagen(seccion);
	if (!buf) error(404, 'Aún no hay capturas.');
	return new Response(new Uint8Array(buf), {
		headers: {
			'Content-Type': 'image/png',
			'Cache-Control': 'no-store'
		}
	});
};

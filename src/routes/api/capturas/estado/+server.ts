// GET /api/capturas/estado — snapshot del estado actual (la UI usa el SSE;
// esto queda para consultas puntuales / debugging con curl).
import { json } from '@sveltejs/kit';
import { capturador } from '$lib/server/capturador';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => {
	return json(capturador.estado());
};

// POST /api/capturas/detener — detiene el loop; el Chrome del usuario sigue abierto.
import { json } from '@sveltejs/kit';
import { capturador } from '$lib/server/capturador';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async () => {
	return json(await capturador.detener());
};

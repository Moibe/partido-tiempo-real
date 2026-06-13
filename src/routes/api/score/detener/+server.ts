// POST /api/score/detener — detiene el lector del marcador.
import { json } from '@sveltejs/kit';
import { marcador } from '@moibe/partido-nucleo';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async () => {
	return json(await marcador.detener());
};

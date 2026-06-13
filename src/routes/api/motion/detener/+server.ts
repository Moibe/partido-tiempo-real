// POST /api/motion/detener — detiene el registro de movimientos.
import { json } from '@sveltejs/kit';
import { registrador } from '@moibe/partido-nucleo';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async () => {
	return json(await registrador.detener());
};

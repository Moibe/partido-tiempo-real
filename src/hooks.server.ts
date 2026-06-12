// Guardia same-origin para los endpoints que mutan estado: SvelteKit NO
// aplica su chequeo CSRF bajo `vite dev` (y es el runtime de esta consola),
// y estos endpoints manejan el Chrome real y logueado del usuario — una
// página maliciosa abierta en cualquier navegador podría hacer un POST
// cross-origin "simple" (text/plain, sin preflight) a localhost y navegar
// ese Chrome a una URL arbitraria.
//
// Los navegadores SIEMPRE mandan Origin en un POST cross-origin y el JS no
// puede falsificarlo, así que basta exigir que coincida. Clientes sin Origin
// (curl/scripts locales) pasan: el vector de ataque son los navegadores.
import { error, type Handle } from '@sveltejs/kit';

export const handle: Handle = async ({ event, resolve }) => {
	if (event.request.method === 'POST' && event.url.pathname.startsWith('/api/capturas/')) {
		const origin = event.request.headers.get('origin');
		if (origin && origin !== event.url.origin) {
			error(403, 'Origen no permitido.');
		}
	}
	return resolve(event);
};

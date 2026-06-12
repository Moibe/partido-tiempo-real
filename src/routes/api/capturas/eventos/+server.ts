// GET /api/capturas/eventos — stream SSE: snapshot al conectar y un evento por
// cada tick del capturador (guardada o repetida). La UI vive de esto.
import { capturador } from '$lib/server/capturador';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => {
	const enc = new TextEncoder();
	let desuscribir: (() => void) | undefined;

	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			const enviar = (estado: unknown) => {
				try {
					controller.enqueue(enc.encode(`data: ${JSON.stringify(estado)}\n\n`));
				} catch {
					// El cliente cerró; cancel() se encarga de desuscribir.
				}
			};
			enviar(capturador.estado());
			desuscribir = capturador.suscribir(enviar);
		},
		cancel() {
			desuscribir?.();
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream',
			'Cache-Control': 'no-cache',
			Connection: 'keep-alive'
		}
	});
};

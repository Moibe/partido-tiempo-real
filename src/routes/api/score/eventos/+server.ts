// GET /api/score/eventos — stream SSE: snapshot (estado + cambios) al conectar,
// luego un mensaje por cada gol/cambio de periodo y un heartbeat con el reloj vivo.
import { marcador, type MensajeMarcador } from '@moibe/partido-nucleo';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => {
	const enc = new TextEncoder();
	let desuscribir: (() => void) | undefined;

	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			const enviar = (m: MensajeMarcador) => {
				try {
					controller.enqueue(enc.encode(`data: ${JSON.stringify(m)}\n\n`));
				} catch {
					// El cliente cerró; cancel() se encarga de desuscribir.
				}
			};
			enviar(marcador.snapshot());
			desuscribir = marcador.suscribir(enviar);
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

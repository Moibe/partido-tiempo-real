// GET /api/motion/eventos — stream SSE: snapshot (estado + últimos eventos) al
// conectar, y luego un mensaje por cada movimiento del balón o cambio de estado.
import { registrador, type MensajeMotion } from '@moibe/partido-nucleo';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => {
	const enc = new TextEncoder();
	let desuscribir: (() => void) | undefined;

	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			const enviar = (m: MensajeMotion) => {
				try {
					controller.enqueue(enc.encode(`data: ${JSON.stringify(m)}\n\n`));
				} catch {
					// El cliente cerró; cancel() se encarga de desuscribir.
				}
			};
			enviar(registrador.snapshot());
			desuscribir = registrador.suscribir(enviar);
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

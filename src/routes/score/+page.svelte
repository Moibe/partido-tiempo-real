<script lang="ts">
	import { onMount } from 'svelte';
	import { Play, Square } from '@lucide/svelte';
	import type {
		EstadoMarcador,
		EventoMarcador,
		DatosMarcador,
		MensajeMarcador
	} from '@moibe/partido-nucleo';

	let url = $state('');
	let ocupado = $state(false); // hay un request en vuelo (iniciar/detener)
	let mensaje = $state<string | null>(null);
	let conexionPerdida = $state(false); // el SSE se cayó (¿dev server abajo?)
	let estado = $state<EstadoMarcador>({
		activo: false,
		url: null,
		carpeta: null,
		total: 0,
		ultimo: null,
		error: null
	});
	let eventos = $state<EventoMarcador[]>([]); // el más reciente primero

	const vivo = $derived<DatosMarcador | null>(estado.ultimo);

	onMount(() => {
		const fuente = new EventSource('/api/score/eventos');
		fuente.onerror = () => {
			conexionPerdida = true;
		};
		fuente.onmessage = (ev) => {
			conexionPerdida = false;
			const m: MensajeMarcador = JSON.parse(ev.data);
			if (m.tipo === 'snapshot') {
				estado = m.estado;
				eventos = [...m.eventos].reverse();
				if (estado.error) mensaje = estado.error;
				if (estado.activo && !url) url = estado.url ?? '';
			} else if (m.tipo === 'evento') {
				eventos = [m.evento, ...eventos].slice(0, 100);
				estado.total = m.total;
			} else {
				estado = m.estado;
				if (estado.error) mensaje = estado.error;
			}
		};
		return () => fuente.close();
	});

	async function iniciar(e: SubmitEvent) {
		e.preventDefault();
		mensaje = null;
		ocupado = true;
		try {
			const res = await fetch('/api/score/iniciar', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ url })
			});
			if (!res.ok) {
				const cuerpo = await res.json().catch(() => null);
				mensaje = cuerpo?.message ?? 'No se pudo iniciar el marcador.';
			}
		} catch {
			mensaje = 'No pude hablar con el servidor.';
		} finally {
			ocupado = false;
		}
	}

	async function detener() {
		ocupado = true;
		try {
			await fetch('/api/score/detener', { method: 'POST' });
		} finally {
			ocupado = false;
		}
	}

	function hora(iso: string): string {
		const d = new Date(iso);
		return (
			d.toLocaleTimeString(undefined, { hour12: false }) +
			'.' +
			String(d.getMilliseconds()).padStart(3, '0')
		);
	}

	/** Resumen de una línea para el listado: marcador + lo que cambió. */
	function resumen(m: DatosMarcador): string {
		const l = m.local;
		const v = m.visitante;
		const cabeza = `${l.abrev ?? l.nombre ?? 'Local'} ${l.goles ?? 0}–${v.goles ?? 0} ${v.abrev ?? v.nombre ?? 'Visit.'}`;
		// Si hay goleador reciente en algún lado, lo anotamos.
		const gol = l.ultimoGol ?? v.ultimoGol;
		const quien = gol?.jugador ? ` · ${gol.jugador} ${gol.minuto}` : '';
		return `${cabeza}${quien}`;
	}
</script>

<section class="consola">
	<h1>Score</h1>
	<p class="sub">
		Pega la URL del partido; el marcador se lee del scoreboard del tracker (sin imágenes, sin IA).
		El reloj late en vivo y cada gol o cambio de periodo se anota abajo.
	</p>

	<div class="cols">
		<div class="col-control">
			<form class="panel" onsubmit={iniciar}>
				<label class="campo">
					<span>URL del partido</span>
					<input
						type="url"
						bind:value={url}
						placeholder="https://www.cloudbet.com/en/sports/soccer/…"
						required
						disabled={estado.activo || ocupado}
					/>
				</label>
				{#if estado.activo}
					<button type="button" class="btn btn-detener" onclick={detener} disabled={ocupado}>
						<Square size={15} strokeWidth={2.2} aria-hidden="true" />
						Detener
					</button>
				{:else}
					<button type="submit" class="btn btn-iniciar" disabled={ocupado}>
						<Play size={15} strokeWidth={2.2} aria-hidden="true" />
						{ocupado ? 'Iniciando…' : 'Iniciar marcador'}
					</button>
				{/if}
			</form>

			{#if conexionPerdida}
				<p class="aviso aviso-conexion" role="alert">
					Se perdió la conexión con el servidor — el estado mostrado puede no ser actual.
				</p>
			{/if}

			{#if mensaje}
				<p class="aviso" role="alert">{mensaje}</p>
			{/if}

			<div class="estado">
				{#if estado.activo}
					<span class="chip chip-vivo">
						<span class="dot" aria-hidden="true"></span>
						Leyendo
					</span>
				{:else}
					<span class="chip chip-idle">Inactivo</span>
				{/if}
				<span class="cifra"><strong>{estado.total}</strong> cambios</span>
				{#if estado.carpeta}
					<span class="cifra carpeta-dest">shots/{estado.carpeta}/marcador.jsonl</span>
				{/if}
			</div>

			<!-- Marcador en vivo: período, reloj que late, y el tanteo. -->
			{#if vivo}
				<div class="tablero">
					<div class="periodo">
						<span class="per">{vivo.periodo ?? '—'}</span>
						<span class="reloj">{vivo.reloj ?? '--:--'}</span>
					</div>
					<div class="equipos">
						<div class="equipo">
							<span class="nombre">{vivo.local.nombre ?? vivo.local.abrev ?? 'Local'}</span>
							<span class="goles">{vivo.local.goles ?? 0}</span>
						</div>
						<span class="sep">:</span>
						<div class="equipo equipo-der">
							<span class="goles">{vivo.visitante.goles ?? 0}</span>
							<span class="nombre">{vivo.visitante.nombre ?? vivo.visitante.abrev ?? 'Visitante'}</span>
						</div>
					</div>
				</div>
			{/if}
		</div>

		<div class="col-lista">
			{#if eventos.length > 0}
				<ol class="lista" aria-label="Goles y cambios de periodo, el más reciente primero">
					{#each eventos as e (e.t)}
						<li>
							<span class="t">{hora(e.t)}</span>
							<span class="resumen">{resumen(e.marcador)}</span>
						</li>
					{/each}
				</ol>
			{:else if estado.activo}
				<p class="esperando">Esperando el primer cambio (gol o periodo)…</p>
			{:else}
				<p class="esperando">Inicia un marcador para ver goles y cambios de periodo.</p>
			{/if}
		</div>
	</div>
</section>

<style>
	.consola {
		box-sizing: border-box;
		padding: 1.75rem 2.5rem;
		color: rgba(255, 255, 255, 0.95);
	}

	h1 {
		margin: 0 0 0.4rem;
		font-size: 2rem;
		font-weight: 700;
		letter-spacing: 0.01em;
		text-shadow: 0 0 18px rgba(255, 255, 255, 0.18);
	}

	.sub {
		margin: 0 0 1.5rem;
		font-size: 0.95rem;
		font-weight: 400;
		color: rgba(255, 255, 255, 0.7);
		max-width: 56ch;
	}

	.cols {
		display: flex;
		flex-wrap: wrap;
		gap: 1.25rem;
		align-items: flex-start;
		max-width: 72rem;
	}

	.col-control {
		flex: 1 1 24rem;
		min-width: 0;
	}

	.col-lista {
		flex: 1 1 26rem;
		min-width: 0;
	}

	.panel {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 0.9rem 1.1rem;
		padding: 1rem 1.25rem;
		background: rgba(255, 255, 255, 0.025);
		border: 1px solid rgba(255, 255, 255, 0.12);
		border-radius: 10px;
	}

	.campo {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		flex: 1 1 16rem;
	}

	.campo span {
		font-size: 0.78rem;
		letter-spacing: 0.02em;
		color: rgba(255, 255, 255, 0.65);
	}

	.campo input {
		box-sizing: border-box;
		width: 100%;
		padding: 0.55rem 0.75rem;
		color: rgba(255, 255, 255, 0.95);
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.14);
		border-radius: 10px;
		font: inherit;
		font-size: 0.9rem;
		font-weight: 400;
		transition: border-color 0.18s ease, background 0.18s ease;
	}

	.campo input::placeholder {
		color: rgba(255, 255, 255, 0.35);
	}

	.campo input:focus {
		outline: none;
		background: rgba(255, 255, 255, 0.07);
		border-color: rgba(34, 197, 94, 0.55);
	}

	.campo input:disabled {
		opacity: 0.55;
	}

	.btn {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.55rem 1rem;
		color: rgba(255, 255, 255, 0.92);
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.14);
		border-radius: 10px;
		cursor: pointer;
		font: inherit;
		font-size: 0.9rem;
		transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
		white-space: nowrap;
	}

	.btn:disabled {
		opacity: 0.55;
		cursor: default;
	}

	.btn-iniciar:hover:not(:disabled) {
		background: rgba(34, 197, 94, 0.16);
		border-color: rgba(34, 197, 94, 0.45);
		color: #fff;
	}

	.btn-detener {
		background: rgba(190, 18, 60, 0.18);
		border-color: rgba(190, 18, 60, 0.5);
	}

	.btn-detener:hover:not(:disabled) {
		background: rgba(190, 18, 60, 0.32);
		border-color: rgba(244, 63, 94, 0.65);
		color: #fff;
	}

	.aviso {
		margin: 0.9rem 0 0;
		padding: 0.55rem 0.8rem;
		box-sizing: border-box;
		font-size: 0.85rem;
		font-weight: 400;
		color: #fecdd3;
		background: rgba(190, 18, 60, 0.18);
		border: 1px solid rgba(190, 18, 60, 0.45);
		border-radius: 10px;
	}

	.aviso-conexion {
		color: #fde68a;
		background: rgba(245, 158, 11, 0.14);
		border-color: rgba(245, 158, 11, 0.4);
	}

	.estado {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.1rem;
		margin: 1.1rem 0 0;
	}

	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.3rem 0.7rem;
		font-size: 0.8rem;
		font-weight: 700;
		letter-spacing: 0.02em;
		border-radius: 999px;
	}

	.chip-vivo {
		color: #86efac;
		background: rgba(34, 197, 94, 0.16);
		border: 1px solid rgba(34, 197, 94, 0.45);
	}

	.chip-vivo .dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #22c55e;
		box-shadow: 0 0 8px rgba(34, 197, 94, 0.8);
		animation: pulso 1.6s ease-in-out infinite;
	}

	@keyframes pulso {
		0%,
		100% {
			opacity: 1;
			box-shadow: 0 0 8px rgba(34, 197, 94, 0.8);
		}
		50% {
			opacity: 0.45;
			box-shadow: 0 0 3px rgba(34, 197, 94, 0.4);
		}
	}

	.chip-idle {
		color: rgba(255, 255, 255, 0.6);
		background: rgba(255, 255, 255, 0.06);
		border: 1px solid rgba(255, 255, 255, 0.16);
	}

	.cifra {
		font-size: 0.85rem;
		font-weight: 400;
		color: rgba(255, 255, 255, 0.7);
		font-variant-numeric: tabular-nums;
	}

	.cifra strong {
		color: rgba(255, 255, 255, 0.95);
		font-weight: 700;
	}

	.carpeta-dest {
		color: rgba(255, 255, 255, 0.45);
	}

	/* Tablero del marcador en vivo. */
	.tablero {
		margin: 1.1rem 0 0;
		padding: 1rem 1.25rem;
		background: rgba(255, 255, 255, 0.025);
		border: 1px solid rgba(255, 255, 255, 0.12);
		border-radius: 10px;
	}

	.periodo {
		display: flex;
		align-items: baseline;
		justify-content: center;
		gap: 0.7rem;
		margin-bottom: 0.6rem;
	}

	.per {
		font-size: 0.8rem;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: rgba(255, 255, 255, 0.55);
	}

	.reloj {
		font-size: 1.15rem;
		font-weight: 700;
		color: #86efac;
		font-variant-numeric: tabular-nums;
	}

	.equipos {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1rem;
	}

	.equipo {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		flex: 1;
		justify-content: flex-end;
	}

	.equipo-der {
		justify-content: flex-start;
	}

	.nombre {
		font-size: 0.95rem;
		font-weight: 400;
		color: rgba(255, 255, 255, 0.9);
	}

	.goles {
		font-size: 1.8rem;
		font-weight: 700;
		color: #fff;
		font-variant-numeric: tabular-nums;
		text-shadow: 0 0 14px rgba(255, 255, 255, 0.2);
	}

	.sep {
		font-size: 1.4rem;
		font-weight: 700;
		color: rgba(255, 255, 255, 0.5);
	}

	/* El listado de cambios: tarjeta glass con scroll propio. */
	.lista {
		margin: 0;
		padding: 0.5rem 0;
		list-style: none;
		max-height: 32rem;
		overflow-y: auto;
		background: rgba(255, 255, 255, 0.025);
		border: 1px solid rgba(255, 255, 255, 0.12);
		border-radius: 10px;
	}

	.lista li {
		display: flex;
		align-items: baseline;
		gap: 1rem;
		padding: 0.4rem 1rem;
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
		border-bottom: 1px solid rgba(255, 255, 255, 0.05);
	}

	.lista li:last-child {
		border-bottom: none;
	}

	.lista li:first-child {
		background: rgba(34, 197, 94, 0.08);
	}

	.t {
		color: rgba(255, 255, 255, 0.5);
		font-weight: 400;
		flex: 0 0 7.5rem;
	}

	.resumen {
		color: rgba(255, 255, 255, 0.92);
		flex: 1;
	}

	.esperando {
		margin: 0;
		padding: 1rem 1.25rem;
		font-size: 0.9rem;
		font-weight: 400;
		color: rgba(255, 255, 255, 0.6);
		background: rgba(255, 255, 255, 0.025);
		border: 1px solid rgba(255, 255, 255, 0.12);
		border-radius: 10px;
	}
</style>

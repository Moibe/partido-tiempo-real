<script lang="ts">
  import { Radio, Home, Activity, Goal } from '@lucide/svelte';
  import { page } from '$app/state';

  // Efecto tilt 3D (idéntico a quiniela / estudio-cine): la barra reacciona al
  // mover el mouse con una rotación sutil de ±1.2° en perspectiva.
  let tiltX = $state(0);
  let tiltY = $state(0);

  function handleMove(e: MouseEvent) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    const MAX = 1.2;
    tiltX = -ny * MAX;
    tiltY = nx * MAX;
  }

  function handleLeave() {
    tiltX = 0;
    tiltY = 0;
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions: efecto tilt visual; no es interacción funcional -->
<header
  class="topnav"
  style="transform: perspective(900px) rotateX({tiltX}deg) rotateY({tiltY}deg);"
  onmousemove={handleMove}
  onmouseleave={handleLeave}
>
  <a href="/" class="brand" aria-label="Inicio">
    <Radio size={26} strokeWidth={2} aria-hidden="true" />
    <span class="brand-title">Partido en Tiempo Real</span>
  </a>

  <nav class="topnav-nav">
    <a href="/" class="nav-item" aria-current={page.url.pathname === '/' ? 'page' : undefined}>
      <Home size={16} strokeWidth={2.2} aria-hidden="true" />
      <span>Inicio</span>
    </a>
    <a
      href="/motion"
      class="nav-item"
      aria-current={page.url.pathname === '/motion' ? 'page' : undefined}
    >
      <Activity size={16} strokeWidth={2.2} aria-hidden="true" />
      <span>Motion</span>
    </a>
    <a
      href="/score"
      class="nav-item"
      aria-current={page.url.pathname === '/score' ? 'page' : undefined}
    >
      <Goal size={16} strokeWidth={2.2} aria-hidden="true" />
      <span>Score</span>
    </a>
  </nav>

  <div class="spacer"></div>
</header>

<style>
  .topnav {
    position: fixed;
    top: 1rem;
    left: 1rem;
    right: 1rem;
    height: var(--topnav-height, 64px);
    padding: 0 1.25rem;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    background: rgba(255, 255, 255, 0.012);
    backdrop-filter: blur(8px) saturate(110%);
    -webkit-backdrop-filter: blur(8px) saturate(110%);
    border: 1px solid #fff;
    border-radius: 16px;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.08),
      0 4px 16px rgba(0, 0, 0, 0.12);
    transition: transform 0.18s ease-out;
    will-change: transform;
    user-select: none;
    z-index: 9;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    color: rgba(255, 255, 255, 0.98);
    text-decoration: none;
    border-radius: 8px;
    padding: 0.25rem 0.4rem;
    transition: background 0.18s ease;
  }

  .brand:hover {
    background: rgba(255, 255, 255, 0.05);
  }

  .brand-title {
    font-size: 1.2rem;
    letter-spacing: 0.005em;
    text-shadow:
      0 0 10px rgba(255, 255, 255, 0.28),
      0 0 24px rgba(255, 255, 255, 0.14);
  }

  .spacer {
    flex: 1;
  }

  .topnav-nav {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    margin-left: 1.25rem;
    padding-left: 1.25rem;
    border-left: 1px solid rgba(255, 255, 255, 0.1);
  }

  .nav-item {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.45rem 0.8rem;
    color: rgba(255, 255, 255, 0.88);
    text-decoration: none;
    font-size: 0.9rem;
    border-radius: 8px;
    border: 1px solid transparent;
    text-shadow:
      0 0 8px rgba(255, 255, 255, 0.18),
      0 0 18px rgba(255, 255, 255, 0.08);
    transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
    white-space: nowrap;
  }

  .nav-item:hover {
    background: rgba(255, 255, 255, 0.09);
    border-color: rgba(255, 255, 255, 0.16);
    color: #fff;
  }

  .nav-item[aria-current='page'] {
    color: #fff;
    background: rgba(37, 99, 235, 0.18);
    border-color: rgba(37, 99, 235, 0.45);
    box-shadow: 0 0 0 1px rgba(37, 99, 235, 0.18) inset;
  }

  /* En pantallas chicas: solo íconos (texto oculto) para que no se desborde. */
  @media (max-width: 680px) {
    .topnav-nav {
      margin-left: 0.6rem;
      padding-left: 0.6rem;
      gap: 0.1rem;
    }
    .nav-item {
      padding: 0.45rem 0.55rem;
    }
    .nav-item span {
      display: none;
    }
  }
</style>

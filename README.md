# Partido en Tiempo Real

App SvelteKit (Svelte 5 + TypeScript) con el look and feel del proyecto hermano [quiniela](../quiniela):
gradiente verde (`#15803d → #052e16`), barra superior y panel principal glass (blur + borde blanco,
radio 16px) con efecto tilt 3D al pasar el mouse, tipografía Roboto 700 y scrollbars personalizados.

## Desarrollo

```sh
npm install
npm run dev

# o arrancar y abrir en el navegador
npm run dev -- --open
```

## Build

```sh
npm run build
```

Previsualiza el build de producción con `npm run preview`.

> Usa `@sveltejs/adapter-auto`; para desplegar instala el [adapter](https://svelte.dev/docs/kit/adapters)
> del entorno destino (quiniela usa `adapter-node`).

@echo off
rem Lanza un Chrome dedicado a capturas:
rem  - puerto 9222 abierto para que Playwright se conecte (CDP)
rem  - perfil propio (.chrome-capturas) para no chocar con tu Chrome diario;
rem    el login del sitio queda guardado aqui, solo te logueas la primera vez
rem  - flags anti-throttling para que la animacion no se congele si la
rem    ventana queda tapada por otra
start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" ^
  --remote-debugging-port=9222 ^
  --user-data-dir="%~dp0..\.chrome-capturas" ^
  --disable-backgrounding-occluded-windows ^
  --disable-renderer-backgrounding ^
  --no-first-run ^
  --start-minimized

# PaySecure

Extensión de navegador (Manifest V3) para comprar online con menos rastreo. Bloquea rastreadores, publicidad y herramientas que graban la sesión, pero deja pasar lo que hace falta para pagar: pasarelas, verificación del banco y antifraude de las tiendas.

No envía datos a ningún sitio. El bloqueo lo hace el propio navegador con una lista de reglas (`declarativeNetRequest`).

## Qué hace

- Bloquea rastreadores con una lista propia y con EasyPrivacy. A EasyPrivacy se le quitan antes las reglas que afectan a pagos, antifraude e inicio de sesión.
- Muestra en el icono cuántos rastreadores ha frenado en la pestaña y cuáles (no disponible en Firefox, que no deja contarlos).
- Avisa si una web de pago no usa HTTPS y ofrece terminar la compra en una ventana aparte.
- Opcional: protección de huella digital (Canvas, WebGL, audio, pantalla) y borrado de cookies de rastreo. Ambas piden el permiso de acceso a las webs solo cuando se activan.

## Instalación para probarla

Chrome o Edge:

1. `npm ci && npm run build`
2. Abre `chrome://extensions` (o `edge://extensions`) y activa el modo de desarrollador.
3. Pulsa "Cargar descomprimida" y elige la carpeta `build/`.

Firefox (hace falta el paquete, porque su `manifest.json` es distinto):

1. `node tools/build_packages.js`
2. Abre `about:debugging#/runtime/this-firefox`, pulsa "Cargar complemento temporal" y elige el ZIP de `dist/` (`PaySecure-firefox-X.Y.Z.zip`).

## Desarrollo

El código está en `src/` (TypeScript) y se compila a `build/`, que es lo que carga el navegador.

```bash
npm ci
npm run build      # compila src/ y deja la extensión en build/
npm run typecheck  # solo comprueba los tipos
npm run lint
npm test           # compila y pasa los tests sobre build/
```

### Regenerar las reglas de EasyPrivacy

```bash
node tools/build_lists.js
```

Descarga EasyPrivacy y reescribe `rules/easyprivacy.json`, `rules/easyprivacy_index.json` (nombres para el panel) y `rules/easyprivacy_domains.json` (dominios bloqueados enteros, que usa la limpieza de cookies). Los dominios protegidos salen de `lists.js`; los extra para la limpieza de cookies, de `tools/cookie_domains_extra.json`. Hazlo antes de cada versión nueva. Necesita Node 18 o superior.

La descarga está fijada a un commit de EasyList (`EASYLIST_COMMIT` al principio de `tools/build_lists.js`), no a `master`. Para actualizar, cambia ese commit por uno más reciente y revisa el resultado. El script no escribe nada si la descarga falla o no parece una lista de filtros, y aborta si el número de reglas cambia más de un 20 % respecto a lo versionado; si el cambio es correcto, repite con `--force`.

### Crear los paquetes de las tiendas

```bash
node tools/build_packages.js
```

Crea en `dist/` un ZIP para Firefox (addons.mozilla.org) y otro para Chrome y Edge. Necesita Node 20.15 o superior. El `manifest.json` de Firefox se genera a partir del principal: cambia `background` y añade el identificador de la extensión (`FIREFOX_ID`, que no debe cambiar una vez publicada).

## Licencia

GPLv3, ver [LICENSE](LICENSE). Las listas de EasyPrivacy son GPLv3 o CC BY-SA 3.0, ver [ATRIBUCIONES.md](ATRIBUCIONES.md). Las notas para los revisores de las tiendas están en [NOTAS_REVISORES.md](NOTAS_REVISORES.md).

# PaySecure

PaySecure es una extensión de navegador que he hecho para comprar online con menos rastreo. Bloquea rastreadores, publicidad y herramientas que graban la sesión, pero deja pasar todo lo que hace falta para pagar: pasarelas de pago, la verificación del banco y los sistemas antifraude de las tiendas.

Funciona en Chrome y Edge, y con un script genero también la versión para Firefox. Es software libre con licencia GPLv3.

Todo el código está en la carpeta [`PaySecure-codigo-fuente-10.1.0/`](PaySecure-codigo-fuente-10.1.0). Su [README](PaySecure-codigo-fuente-10.1.0/README.md) explica qué hace cada archivo, cómo actualizar las listas y cómo generar los paquetes para las tiendas.

## Qué hace

- Bloquea rastreadores con una lista propia y con la lista pública EasyPrivacy. Antes de usar EasyPrivacy le quito las reglas que afectan a pagos, antifraude e inicio de sesión.
- Muestra en el icono cuántos rastreadores ha frenado en la pestaña, y en el panel cuáles han sido.
- Enseña qué servicios externos carga cada web.
- Avisa si una web de pago no usa HTTPS.
- Opcional: protege la huella digital metiendo un ruido pequeño en lo que las webs usan para reconocerte (Canvas, WebGL, audio, pantalla...). Se apaga en páginas de pago y de inicio de sesión.
- Opcional: borra las cookies de rastreo en cuanto una web intenta crearlas, sin tocar el carrito ni la sesión.
- Opcional: al llegar al pago, ofrece terminar la compra en una ventana aparte con más protección.

La extensión no envía datos a ningún sitio. El bloqueo lo hace el propio navegador a partir de una lista de reglas.

## Cómo probarla

1. Abre `chrome://extensions` (o `edge://extensions`).
2. Activa el modo de desarrollador.
3. Pulsa "Cargar descomprimida" y elige la carpeta `PaySecure-codigo-fuente-10.1.0`.

Para regenerar las reglas de EasyPrivacy y crear los ZIP de cada tienda hay dos scripts de Python en `tools/`:

```bash
cd PaySecure-codigo-fuente-10.1.0
python tools/build_lists.py      # descarga y convierte EasyPrivacy
python tools/build_packages.py   # crea en dist/ los ZIP para Firefox y para Chrome/Edge
```

## Qué hay en la carpeta

- `manifest.json`: la configuración de la extensión (Manifest V3) y sus permisos.
- `background.js`: el service worker, con el bloqueo, la limpieza de cookies y la ventana de pago.
- `lists.js`: las listas de rastreadores, pasarelas de pago, servicios de login y antifraude.
- `fingerprint.js` y `fingerprint-bridge.js`: la protección de huella.
- `popup.*` y `welcome.*`: el panel del icono y la página de bienvenida.
- `DESCRIPCION_TIENDA.md` y `NOTAS_REVISORES.md`: los textos para la ficha de la tienda y para los revisores de Firefox.
- `ATRIBUCIONES.md` y `LICENSE`: la licencia GPLv3 y los créditos de EasyPrivacy.

## He aprendido

**Que bloquear es fácil y lo difícil es no romper nada.** Si bloqueas todo lo que sale en EasyPrivacy, algunas pasarelas de pago o el sistema antifraude de la tienda dejan de funcionar. Por eso mantengo listas de dominios que nunca se bloquean y pauso la protección de huella en el pago.

**Cómo bloquea una extensión en Manifest V3.** La extensión no ve las peticiones una a una: le da al navegador una lista de reglas (`declarativeNetRequest`) y el navegador las aplica. Por eso convierto EasyPrivacy a ese formato con un script.

**Que Firefox y Chrome no son iguales.** Firefox necesita otro `manifest.json`, no deja contar los bloqueos y sus notificaciones no tienen botones. El script de paquetes genera las dos versiones.

**A pedir solo los permisos que hacen falta.** El permiso para leer todas las webs es opcional: solo lo pido si activas la protección de huella o la limpieza automática, y lo retiro si las apagas.

## Tecnologías

- JavaScript, HTML y CSS, sin frameworks
- API de extensiones de Chrome (Manifest V3)
- Python para los scripts de listas y paquetes

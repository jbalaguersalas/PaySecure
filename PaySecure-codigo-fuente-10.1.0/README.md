# PaySecure

Extensión de Chrome (Manifest V3) que bloquea rastreadores y protege la
huella digital mientras compras online, sin interferir en los pagos.
Software libre bajo licencia GPLv3.

## Estructura

| Archivo | Qué hace |
|---|---|
| `manifest.json` | Configuración y permisos de la extensión |
| `background.js` | Service worker: reglas de bloqueo, limpieza de cookies, ventana de pago segura, huella digital, bienvenida |
| `lists.js` | Todas las listas: rastreadores, pagos, inicio de sesión, antifraude, patrones de cookies |
| `permissions.js` | Permiso opcional `<all_urls>` (compartido por panel y bienvenida) |
| `license.js` | Preparación freemium: `checkProStatus()`, `isFeatureAvailable()` |
| `fingerprint.js` / `fingerprint-bridge.js` | Protección de huella digital (se inyectan en las webs) |
| `popup.html/css/js` | Panel del icono |
| `welcome.html/css/js` | Página de bienvenida (se abre al instalar) |
| `theme.css` | Colores compartidos por panel y bienvenida |
| `rules/` | Reglas de EasyPrivacy convertidas (generadas) |
| `tools/build_lists.py` | Descarga y convierte EasyPrivacy |
| `tools/build_packages.py` | Genera los ZIP para Firefox y para Chrome/Edge |

## Actualizar las listas de rastreadores

```
python tools/build_lists.py
```

Hazlo antes de cada nueva versión.

## Generar los paquetes para las tiendas

```
python tools/build_packages.py
```

Crea en `dist/`:

| Paquete | Tienda |
|---|---|
| `PaySecure-firefox-X.Y.Z.zip` | addons.mozilla.org |
| `PaySecure-chrome-edge-X.Y.Z.zip` | Chrome Web Store y Microsoft Edge Add-ons |

Firefox necesita un `manifest.json` distinto (usa `background.scripts`
y un identificador propio); el script lo genera solo. **No cambies el
identificador de Firefox** (`FIREFOX_ID`) una vez publicada.

Diferencias de Firefox: no permite a las extensiones contar los bloqueos
(ni en el icono ni en el panel). La protección funciona igual y el panel
lo explica. Las notificaciones no tienen botones: al pulsarlas se abre la
ventana de pago segura.

## Antes de publicar

1. Cambia `supportUrl` en `license.js` por tu enlace de donación
   (Buy Me a Coffee, Ko-fi, GitHub Sponsors...). Mientras sea `null`,
   el botón "Invítame a un café" no aparece.
2. Sube `version` en `manifest.json`.
3. Ejecuta `python tools/build_lists.py` y después `python tools/build_packages.py`.
4. Sube cada ZIP de `dist/` a su tienda.
5. En Firefox, pega las notas de `NOTAS_REVISORES.md` en "Notes to Reviewer".

## Monetización (freemium)

Hoy todas las funciones son gratuitas. Para conectar un proveedor:

1. En `license.js`, escribe su adaptador en `LICENSE_PROVIDERS`
   (hay ejemplos comentados de ExtensionPay y Lemon Squeezy).
2. Cambia `LICENSE_CONFIG.provider`.
3. Añade a `PRO_FEATURES` las funciones que quieras reservar.

`background.js` ya comprueba `isFeatureAvailable()` antes de activar
cualquier función, y el panel muestra el estado con `checkProStatus()`.

**Importante:**

- **Verificar una licencia exige conectar con el servidor del proveedor.**
  Eso contradice el lema "nada sale de tu navegador", así que explícalo
  claramente: solo se conecta quien compra Pro, y solo para verificar la
  licencia, nunca para enviar datos de navegación. ExtensionPay, además,
  necesita permiso de acceso a su dominio.
- **Con GPLv3, el código es abierto.** Cualquiera puede quitar una
  restricción Pro y compilar su propia versión. Los modelos que mejor
  encajan con el software libre son:
  - donaciones o patrocinios;
  - funciones Pro que dependen de un servicio (por ejemplo, listas
    actualizadas a diario desde tu servidor, o sincronización entre
    dispositivos);
  - pagar por comodidad: la versión oficial de la tienda, con
    actualizaciones y soporte.

Las listas de EasyPrivacy (GPLv3 / CC BY-SA) deben seguir citándose en
cualquier versión, gratuita o de pago. Ver `ATRIBUCIONES.md`.

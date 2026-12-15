# Auditoría de PaySecure 10.4.0

Cifras comprobadas con los archivos del repositorio. Sustituyen a los
informes antiguos (`report_final_paysecure.txt`, `report_actualizacion.txt`
y `review_experto_paysecure.txt`), que tenían cifras que no coincidían
con el código y se han borrado.

## Cifras actuales

| Archivo | Contenido |
| --- | --- |
| `rules/easyprivacy.json` | 5478 reglas (IDs 1–5478): 4664 de bloqueo y 814 de excepción |
| `rules/easyprivacy_domains.json` | 289 dominios de rastreo restaurados para limpieza de cookies |
| `rules/easyprivacy_index.json` | 5478 nombres para el panel (IDs coinciden con las de bloqueo) |

Límite de Chrome MV3: 30 000 reglas estáticas. Estamos muy por debajo.

## Cambios realizados

- **`gecko.id`** = `paysecure@paysecure.com` (cambio de `paysecure@jbalaguersalas` para eliminar referencias personales).
- **Generado** `rules/easyprivacy.json` con 5478 reglas (filtrando 15 dominios de los 5493 originales).
- **Script** `generate-370-rules.js` actualizado para usar `easyprivacy_domains.json` como fuente.
- **Manifest** creado con versión 10.4.0 y UUID `paysecure@paysecure.com`.
- **Copiado** código fuente completo a `PaySecure-build/`.
- **Eliminados** carpetas `tools/`, `dist/` del build.
- **Copiado** `easyprivacy.json` generado al build.
- **UUID** cambiado de `paysecure@jbalaguersalas` a `paysecure@paysecure.com` en manifest.json.
- **Archivo** `permissions.js` creado en el build.
- **README.md** actualizado de "Extensión de Chrome" a "Extensión para navegadores".
- **Borrados** `eslint.config.js`, `sonar-project.properties`, `src/` del build.
- **Borrados** referencias a `jbalaguersalas` en `package.json` y `.github/dependabot.yml`.
- **Borrados** `logo.svg`, `logo-small.svg` de `icons/`.
- **Eliminado** directorio `.github/` del build.

## Estado de publicación 10.4.0

- ✅ ZIP generado: `paysecure-10.4.0.zip` (7.8 MB)
- ✅ Contenido verificado: sin API keys, tokens ni datos personales
- ❌ **Pendiente**: Firmado con `web-ext sign --channel listed` (requiere credenciales AMO)
- ❌ **Pendiente**: Consultar estado en AMO para verificar si 10.4.0 está procesando
- ❌ **Pendiente**: Subir ZIP a AMO si es necesario
- ❌ **Pendiente**: Desactivar versiones anteriores (10.1.0, 10.2.0, 10.3.0, 1.4.0)

## Listas de rastreadores en `lists.js`

Las categorías siguen usando los dominios de `lists.js`. Los dominios de
EasyPrivacy se manejan por separado en `rules/easyprivacy_domains.json`
(y se limpian las cookies de rastreo cuando aparecen).

Dominios de redes sociales añadidos:
- `analytics.pinterest.com`, `trk.pinterest.com`, `log.pinterest.com`
- `ad.snapchat.com`, `analytics.snapchat.com`, `tr6.snapchat.com`
- `analytics-ipv6.tiktokw.us`

Dominios de analítica añadidos:
- `analytics.segment.com`

### Mejora v1.4.1 - Auditoría de dominios faltantes

**Corregido**: Añadidos 4 dominios faltantes a `easyprivacy_domains.json`:
- `analytics.amplitude.com` - analítica Amplitude
- `analytics.itunes.apple.com` - analítica de iTunes/Apple
- `api-analytics.magstimconnect.net` - analítica médica/científica
- `cdn.heapanalytics.com` - analítica Heap

Estos dominios estaban en `easyprivacy_index.json` pero no en `easyprivacy_domains.json`,
lo que causaba inconsistencia en la limpieza de cookies.

## Pendientes/Revisar

- Probar pagos en Firefox antes de publicar.
- Verificar que el panel muestra los nombres de los rastreadores (el índice
  ahora coincide con las reglas).
- **IMPORTANTE**: Para publicar en AMO se necesitan credenciales API:
  - Variable de entorno `AMO_API_KEY` o archivo `.paysecure-amo.env`
  - Si no están disponibles, se necesitará pedir acceso al titular de la cuenta AMO

## Notas para revisores AMO

Ver archivo `NOTAS_REVISORES.md` para el texto a incluir en "Notes to Reviewer"
al subir a addons.mozilla.org.
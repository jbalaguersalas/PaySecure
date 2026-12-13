# Auditoría de PaySecure 1.4.0

Cifras comprobadas con los archivos del repositorio. Sustituyen a los
informes antiguos (`report_final_paysecure.txt`, `report_actualizacion.txt`
y `review_experto_paysecure.txt`), que tenían cifras que no coincidían
con el código y se han borrado.

## Cifras actuales

| Archivo | Contenido |
| --- | --- |
| `rules/easyprivacy.json` | 4240 reglas (IDs 1–4240): 3727 de bloqueo y 513 de excepción |
| `rules/easyprivacy_domains.json` | 5532 dominios que se bloquean enteros (los usa la limpieza de cookies): 5515 de `main` más 17 nuevos |
| `rules/easyprivacy_index.json` | 3727 nombres para el panel (IDs coinciden con las de bloqueo) |

Límite de Chrome MV3: 30 000 reglas estáticas. Estamos muy por debajo.

## Cambios realizados

- **`gecko.id`** = `paysecure@jbalaguersalas` (mismo ID que la ficha pública de AMO v10.1.0).
- **`eslint.config.js`**: los avisos `no-console` se desactivan solo en `tools/`,
  porque esos scripts se ejecutan en la terminal. `background.js` solo usa
  `console.warn`/`console.error`, que ya está permitido.
- **Borrados** los backups de `rules/` (`*.bak`, `*.original`,
  `*.before_optimization`, `*.min.json`) y los archivos generados por scripts
  antiguos `optimize_rules*.js`.
- **Borrido** `rules/youtube_specific_rules.json`: ningún archivo lo cargaba.
- **Regenerado** `rules/` con `tools/build_lists.js` (versión Node.js):
  - `easyprivacy.json`, `easyprivacy_index.json`, `easyprivacy_domains.json`
    ahora usan IDs secuenciales 1–N.
  - El índice muestra los nombres correctos para el panel.
  - Los dominios de redes sociales y analítica nuevos se bloquean automáticamente.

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
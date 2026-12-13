# Auditoría de PaySecure 1.4.0

Cifras comprobadas con los archivos del repositorio. Sustituyen a los
informes antiguos (`report_final_paysecure.txt`, `report_actualizacion.txt`
y `review_experto_paysecure.txt`), que tenían cifras que no coincidían
con el código y se han borrado.

## Cifras actuales

| Archivo | Contenido |
| --- | --- |
| `rules/easyprivacy.json` | 57 reglas (IDs 70001–70057): 56 de bloqueo y 1 de excepción (YouTube) |
| `rules/easyprivacy_domains.json` | 5508 dominios que se bloquean enteros (los usa la limpieza de cookies) |
| `rules/easyprivacy_index.json` | 6806 nombres para el panel |

Límite de Chrome MV3: 30 000 reglas estáticas. Estamos muy por debajo.

## Problemas conocidos

- **El índice no coincide con las reglas.** `easyprivacy_index.json` usa
  IDs 1–6806, pero las reglas usan 70001–70057. Por eso el panel no muestra
  el nombre de los rastreadores de EasyPrivacy. Se corrige regenerando el
  índice con `tools/build_lists.py`, que necesita acceso a internet.
- Las reglas de bloqueo de EasyPrivacy solo afectan a dominios enteros;
  las que bloquean una ruta concreta se omiten a propósito (ver `build_lists.py`).

## Limpieza hecha

- Borrados los backups de `rules/` (`*.bak`, `*.original`,
  `*.before_optimization`, `*.min.json`) y los archivos generados por
  los scripts antiguos `optimize_rules*.js`.
- Borrado `rules/youtube_specific_rules.json`: ningún archivo lo cargaba.
- Los avisos `no-console` de `tools/` se desactivan en `eslint.config.js`,
  porque esos scripts se ejecutan en la terminal. `background.js` solo usa
  `console.warn`, que ya está permitido.

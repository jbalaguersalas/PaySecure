# Atribuciones y licencias

## PaySecure
Copyright (C) 2026 PaySecure Team.

Este programa es software libre: puedes redistribuirlo y/o modificarlo
bajo los términos de la Licencia Pública General GNU (GPL) versión 3,
publicada por la Free Software Foundation. Consulta el archivo `LICENSE`.

## EasyPrivacy
PaySecure incluye reglas derivadas de **EasyPrivacy**:

- Autores: The EasyList authors
- Web: https://easylist.to
- Código fuente: https://github.com/easylist/easylist
- Licencia: GPLv3 o CC BY-SA 3.0, a elegir. Licencia oficial:
  https://easylist.to/pages/licence.html

**Cambios realizados:** las reglas se han convertido al formato
declarativeNetRequest de Chrome con `tools/build_lists.py`. Se han
eliminado las reglas que afectan a pasarelas de pago, sistemas
antifraude, protección anti-bots y gestores de consentimiento de
cookies, para no interferir en los pagos. Se han omitido las reglas
que no se pueden convertir de forma segura.

Archivos derivados: `rules/easyprivacy.json` y `rules/easyprivacy_index.json`.

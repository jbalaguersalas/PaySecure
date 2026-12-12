"""
PaySecure - tools/build_packages.py
===================================
Genera los paquetes para cada tienda a partir del MISMO código:

    python tools/build_packages.py

Crea en la carpeta dist/:
  - PaySecure-firefox-X.Y.Z.zip      -> addons.mozilla.org
  - PaySecure-chrome-edge-X.Y.Z.zip  -> Chrome Web Store y Edge Add-ons

¿Por qué dos paquetes? Firefox y Chrome no aceptan exactamente el mismo
manifest.json:
  - Firefox usa "background.scripts"; Chrome usa "background.service_worker".
  - Firefox exige un identificador único ("browser_specific_settings").
El resto del código es el mismo y funciona en los dos.
"""

import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"

# Identificador único en Firefox. ¡No lo cambies una vez publicado!
FIREFOX_ID = "paysecure@jbalaguersalas"
# 140 = primera versión que admite "data_collection_permissions",
# obligatorio en addons.mozilla.org (e incluye todo lo demás que usamos).
FIREFOX_MIN_VERSION = "140.0"

# Lo que NO va dentro del paquete (es solo para desarrollo).
EXCLUDE_DIRS = {"tools", "dist", "_metadata", "__pycache__", ".git"}
EXCLUDE_FILES = {"README.md", "DESCRIPCION_TIENDA.md", "NOTAS_REVISORES.md", ".DS_Store"}


def files_to_pack():
    for path in sorted(ROOT.rglob("*")):
        relative = path.relative_to(ROOT)
        if path.is_dir() or relative.parts[0] in EXCLUDE_DIRS:
            continue
        if any(part in EXCLUDE_DIRS for part in relative.parts) or path.name in EXCLUDE_FILES:
            continue
        if relative.name == "manifest.json" and len(relative.parts) == 1:
            continue  # El manifest se escribe aparte, adaptado a cada tienda
        yield path, relative.as_posix()


def firefox_manifest(base):
    manifest = json.loads(json.dumps(base))  # copia
    # Firefox carga los archivos de fondo en este orden (no hay importScripts).
    manifest["background"] = {"scripts": ["lists.js", "license.js", "background.js"]}
    manifest["browser_specific_settings"] = {
        "gecko": {
            "id": FIREFOX_ID,
            "strict_min_version": FIREFOX_MIN_VERSION,
            # Obligatorio en addons.mozilla.org: qué datos recoge la extensión.
            # PaySecure no recoge ni envía ninguno.
            "data_collection_permissions": {"required": ["none"]}
        }
        # Sin "gecko_android": de momento solo Firefox de escritorio.
        # (En Android no existen ventanas separadas y la ventana de pago
        # segura no funcionaría.) Si un día se adapta, añadir:
        # "gecko_android": {"strict_min_version": "142.0"}
    }
    return manifest


def build(name, manifest):
    DIST.mkdir(exist_ok=True)
    target = DIST / f"PaySecure-{name}-{manifest['version']}.zip"
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("manifest.json", json.dumps(manifest, indent=2, ensure_ascii=False))
        for path, arcname in files_to_pack():
            archive.write(path, arcname)
    print(f"  {target.relative_to(ROOT)}  ({target.stat().st_size // 1024} KB)")
    return target


def main():
    base = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    print("Paquetes generados:")
    build("firefox", firefox_manifest(base))
    build("chrome-edge", base)


if __name__ == "__main__":
    main()

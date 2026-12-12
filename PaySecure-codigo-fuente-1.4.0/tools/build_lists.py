"""
PaySecure - tools/build_lists.py
=================================
Descarga la lista pública EasyPrivacy y la convierte al formato de
reglas de Chrome (declarativeNetRequest).

IMPORTANTE: este script NO forma parte de la extensión. Lo ejecutas
tú, en tu ordenador, cuando quieras actualizar las listas:

    python tools/build_lists.py

Genera tres archivos dentro de la carpeta rules/:
  - easyprivacy.json          -> las reglas que usa Chrome
  - easyprivacy_index.json    -> nombres legibles para el panel
  - easyprivacy_domains.json  -> dominios que son rastreadores ENTEROS
                                 (los usa la limpieza de cookies)

EasyPrivacy (c) The EasyList authors - https://easylist.to
Licencia: GPLv3 o CC BY-SA 3.0. Ver ATRIBUCIONES.md
"""

import json
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE_URL = "https://raw.githubusercontent.com/easylist/easylist/master/easyprivacy/"

# Archivos de EasyPrivacy que usamos (los de terceros: los más seguros).
BLOCK_FILES = [
    "easyprivacy_trackingservers.txt",
    "easyprivacy_trackingservers_thirdparty.txt",
    "easyprivacy_trackingservers_international.txt",
    "easyprivacy_thirdparty.txt",
]
ALLOW_FILES = ["easyprivacy_allowlist.txt"]

# NUNCA se bloquean, aunque aparezcan en una lista pública:
# antifraude bancario, protección anti-bots de las tiendas y
# gestores de consentimiento de cookies. Bloquearlos rompe pagos o webs.
NEVER_BLOCK = [
    # Antifraude (los bancos y tiendas los usan para aprobar pagos)
    "online-metrix.net", "threatmetrix.com", "forter.com", "riskified.com",
    "signifyd.com", "sift.com", "siftscience.com", "kount.com", "kaxsdc.com",
    "iovation.com", "iesnare.com", "accertify.com", "accdab.net", "nudatasecurity.com",
    "fingerprint.com", "fpjs.io", "fpapi.io", "seon.io", "verisoul.ai",
    # Protección anti-bots (si se bloquea, la tienda no te deja comprar)
    "perimeterx.net", "px-cdn.net", "px-cloud.net", "datadome.co", "arkoselabs.com",
    "hcaptcha.com", "recaptcha.net", "challenges.cloudflare.com", "kasada.io",
    # Banners de consentimiento de cookies
    "cookielaw.org", "onetrust.com", "cookiebot.com", "usercentrics.eu",
    "didomi.io", "trustarc.com", "consensu.org", "iubenda.com", "cookieyes.com",
]

RESOURCE_TYPES = {
    "script": "script", "image": "image", "stylesheet": "stylesheet",
    "xmlhttprequest": "xmlhttprequest", "subdocument": "sub_frame",
    "ping": "ping", "media": "media", "websocket": "websocket",
    "font": "font", "other": "other", "object": "object",
}

DOMAIN_ONLY = re.compile(r"^\|\|([a-z0-9.-]+)\^$")
HOST_IN_FILTER = re.compile(r"^\|\|([a-z0-9.-]+)")


def download(name):
    with urllib.request.urlopen(BASE_URL + name, timeout=30) as response:
        return response.read().decode("utf-8").splitlines()


def is_protected(host, domains, whole_domain):
    """¿Esta regla tocaría algo protegido?
    - Siempre, si el host es un dominio protegido o un subdominio suyo.
    - Si la regla bloquea un dominio ENTERO, también si contiene algo
      protegido (bloquear "google.com" entero rompería "pay.google.com")."""
    for d in domains:
        if host == d or host.endswith("." + d):
            return True
        if whole_domain and d.endswith("." + host):
            return True
    return False


def parse_line(line):
    """Convierte una línea de EasyPrivacy en una condición de Chrome.
    Devuelve (es_excepcion, condicion, host) o None si no se puede convertir."""
    line = line.strip()
    if not line or line.startswith("!") or "##" in line or "#@#" in line or "#?#" in line:
        return None

    is_allow = line.startswith("@@")
    if is_allow:
        line = line[2:]

    pattern, _, options = line.partition("$")
    # Las expresiones regulares /.../ no se convierten (Chrome las limita).
    if pattern.startswith("/") and pattern.endswith("/") and len(pattern) > 1:
        return None
    if not pattern.isascii() or not options.isascii():
        return None

    condition = {}
    types, excluded_types = [], []
    for option in filter(None, options.split(",")):
        negated = option.startswith("~")
        name = option.lstrip("~")
        if name in ("third-party", "3p"):
            condition["domainType"] = "firstParty" if negated else "thirdParty"
        elif name in ("first-party", "1p"):
            condition["domainType"] = "thirdParty" if negated else "firstParty"
        elif name in RESOURCE_TYPES:
            (excluded_types if negated else types).append(RESOURCE_TYPES[name])
        elif name.startswith("domain="):
            include, exclude = [], []
            for d in name[len("domain="):].split("|"):
                target = exclude if d.startswith("~") else include
                d = d.lstrip("~")
                if "*" in d:  # comodines tipo "tienda.*": no los soporta Chrome
                    continue
                target.append(d)
            if negated or (not include and not exclude):
                return None
            if include:
                condition["initiatorDomains"] = include
            if exclude:
                condition["excludedInitiatorDomains"] = exclude
        else:
            return None  # Opción que no sabemos convertir con seguridad

    if types:
        condition["resourceTypes"] = sorted(set(types))
    elif not is_allow:
        # Nunca bloqueamos la página principal.
        condition["excludedResourceTypes"] = ["main_frame"]
    if excluded_types:
        condition["excludedResourceTypes"] = sorted(set(excluded_types + ["main_frame"]))

    host = None
    domain_only = DOMAIN_ONLY.match(pattern)
    if domain_only:
        host = domain_only.group(1)
        condition["requestDomains"] = [host]
    elif pattern and pattern != "*":
        condition["urlFilter"] = pattern
        found = HOST_IN_FILTER.match(pattern)
        host = found.group(1) if found else None

    if not condition.get("requestDomains") and not condition.get("urlFilter") and not condition.get("initiatorDomains"):
        return None  # Demasiado genérica: no la usamos
    return is_allow, condition, host


def main():
    # Leemos de lists.js los dominios de pago (protegidos) y los nuestros.
    lists_js = (ROOT / "lists.js").read_text(encoding="utf-8")
    payment_text = lists_js.split("const PAYMENT_DOMAINS")[1].split("];")[0]
    protected = NEVER_BLOCK + re.findall(r'"([a-z0-9.-]+)"', payment_text)
    own_text = lists_js.split("const PAYMENT_DOMAINS")[0]
    own_domains = re.findall(r'"([a-z0-9-]+(?:\.[a-z0-9-]+)+)"', own_text)

    rules, index, seen = [], {}, set()
    # Solo dominios bloqueados enteros. Un dominio del que solo se bloquea
    # una ruta (ej. accounts.google.com/gsi/log) NO es un rastreador:
    # borrar sus cookies cerraría la sesión del usuario.
    whole_domains = set()
    stats = {"bloqueo": 0, "excepciones": 0, "protegidas": 0, "ya_propias": 0, "no_convertibles": 0}

    def add(is_allow, condition, host):
        key = json.dumps([is_allow, condition], sort_keys=True)
        if key in seen:
            return
        seen.add(key)
        rule_id = len(rules) + 1
        rules.append({
            "id": rule_id,
            "priority": 1,
            "action": {"type": "allow" if is_allow else "block"},
            "condition": condition,
        })
        if not is_allow:
            index[rule_id] = host or condition.get("urlFilter", "")[:60]
            if "requestDomains" in condition and "initiatorDomains" not in condition:
                whole_domains.add(host)

    for name in BLOCK_FILES:
        for line in download(name):
            parsed = parse_line(line)
            if parsed is None:
                if line.strip() and not line.startswith("!"):
                    stats["no_convertibles"] += 1
                continue
            is_allow, condition, host = parsed
            if is_allow:
                continue
            if host and is_protected(host, protected, "requestDomains" in condition):
                stats["protegidas"] += 1
                continue
            if "requestDomains" in condition and any(host == d or host.endswith("." + d) for d in own_domains):
                stats["ya_propias"] += 1
                continue
            add(False, condition, host)
            stats["bloqueo"] += 1

    # Excepciones de la comunidad: evitan que se rompan webs concretas.
    for name in ALLOW_FILES:
        for line in download(name):
            parsed = parse_line(line)
            if parsed and parsed[0]:
                add(True, parsed[1], parsed[2])
                stats["excepciones"] += 1

    (ROOT / "rules").mkdir(exist_ok=True)
    (ROOT / "rules" / "easyprivacy.json").write_text(json.dumps(rules, separators=(",", ":")), encoding="utf-8")
    (ROOT / "rules" / "easyprivacy_index.json").write_text(json.dumps(index, separators=(",", ":")), encoding="utf-8")
    (ROOT / "rules" / "easyprivacy_domains.json").write_text(json.dumps(sorted(whole_domains)), encoding="utf-8")
    print("Dominios rastreadores enteros:", len(whole_domains))

    print("Reglas generadas:", len(rules))
    for k, v in stats.items():
        print(f"  {k}: {v}")


if __name__ == "__main__":
    main()

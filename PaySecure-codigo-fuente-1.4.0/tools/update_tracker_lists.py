#!/usr/bin/env python3
"""
Script para actualizar listas de rastreadores de PaySecure
basado en fuentes de uBlock Origin y otras listas de código abierto.

Este script NO descarga de internet durante el runtime de la extensión,
solo genera listas locales para empaquetar.
"""

import json
import os
import re
from pathlib import Path

# Directorios del proyecto
PROJECT_ROOT = Path(__file__).parent.parent
LISTS_FILE = PROJECT_ROOT / "lists.js"
EASYPRIVACY_DOMAINS = PROJECT_ROOT / "rules" / "easyprivacy_domains.json"
EASYPRIVACY_INDEX = PROJECT_ROOT / "rules" / "easyprivacy_index.json"
EASYPRIVACY_RULES = PROJECT_ROOT / "rules" / "easyprivacy.json"


# Dominios de tracking comunes no bloqueados por EasyPrivacy
# (se añaden manualmente para mayor cobertura)
EXTENDED_TRACKING_DOMAINS = [
    # Analytics y tracking adicional
    "analytics.google.com",
    "www.google-analytics.com",
    "ssl.google-analytics.com",
    "stats.g.doubleclick.net",
    "adservice.google.com",
    "adservice.us.google.com",
    "www.googletagmanager.com",
    "www.googleadservices.com",
    "tpc.googlesyndication.com",
    "pagead2.googlesyndication.com",
    "adclick.g.doubleclick.net",
    "pubads.g.doubleclick.net",
    "securepubads.g.doubleclick.net",
    "gads.dns-live.net",
    "g.doubleclick.net",
    "google.com",

    # TikTok
    "analytics.tiktok.com",
    "analytics.tiktok.com",
    "m.tiktok.com",
    "api-am.tiktok.com",

    # Facebook/Meta
    "connect.facebook.net",
    "staticxx.facebook.com",
    "www.facebook.com",
    "scontent.xx.fbcdn.net",

    # LinkedIn
    "px.ads.linkedin.com",
    "lic.sniproxy.facebook.com",

    # Twitter
    "analytics.twitter.com",
    "pbs.twimg.com",
    "syndication.twitter.com",

    # Pinterest
    "analytics.pinterest.com",
    "api.pinterest.com",
    "a.pinterest.com",

    # Snapchat
    "sc-api.snapchat.com",
    "media.snapchat.com",
    "tr.snapchat.com",

    # Reddit
    "alb.reddit.com",
    "pixel-config.reddit.com",
    "g.reddit.com",

    # Quora
    "pixel.quora.com",
    "q.quora.com",

    # Tracking pixel adicional
    "ad.asnap.com",
    "pixel.adsafeprotect.com",
    "pixel.adsafeprotect.com",
    "cm.api.nuggad.com",
    "dpm.leasetech.com",
    "dpm.scdnp.com",
    "csm.collinsfooth.com",
    "csm-collect.collinsfooth.com",
    "analytics.collinsfooth.com",
    "stats.collinsfooth.com",

    # Servidores de cookies de terceros
    "cdn.cookieless.org",
    "analytics.cookieless.org",
    "track.cookieless.org",
    "api.cookieless.org",
]

# Patrones de cookies de tracking adicionales (más allá de TRACKING_COOKIE_PATTERNS)
EXTENDED_COOKIE_PATTERNS = [
    "^_fbp$", "^_fbc$", "^_gat", "^_ga($|_)", "^_gid$",
    "^_uet", "^_tpst", "^_ttp($|_)",
    "^_scid", "^_sctr", "^_clck", "^_clsk",
    "^_li_fat_id$",
    "^cto_bid", "^cto_track", "^cto_pkey",
    "^__kla_id$", "^__hstc", "^__hssc", "^__hssrc",
    "^hubspotutk$", "^__hs",
    "^ajs_ambitious", "^ajs_grouped_pageview", "^ajs_pageview", "^ajs_user_id",
    "^_mkto_trk", "^_mbox", "^_mcid", "^_mcp", "^_mno",
    "^_lrtrc", "^_lrtb", "^_lr_",
    "^_ym_uid", "^_ym_visid", "^_ym_isp", "^_ym_",
    "^__qca", "^_cs_utc", "^_cs_utm", "^_cs_di", "^_cs_v",
    "^AMP_TOKEN",
    "^_uet_sid", "^_uet_ss",
    "^_ga", "^_gid", "^_gat",
    "^_fb", "^_fbc",
    "^_li", "^_ln",
    "^_uet", "^_uu",
    "^_pin_unauth", "^_pinterest_id",
    "^_uet", "^_uid",
]


def load_json_file(filepath):
    """Cargar archivo JSON, manejando errores."""
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        print(f"Advertencia: {filepath} no encontrado")
        return []
    except json.JSONDecodeError as e:
        print(f"Error parsing {filepath}: {e}")
        return []


def parse_domain_pattern(pattern):
    """
    Parsear un patrón de dominio de uBlock Origin.
    Ejemplos:
    - ||google.com^ -> google.com
    - ||doubleclick.net^ -> doubleclick.net
    - /\/tracking\/.*\.(js|png)$/ -> expresión regular
    - @@||google.com^ -> excepción (se ignora por ahora)
    """
    # Saltar excepciones @@
    if pattern.startswith('@@'):
        return None

    # Dominio con prefijo ||
    if pattern.startswith('||'):
        domain = pattern[2:]
        # Eliminar sufijos ^ que indican "hasta el siguiente punto o slash"
        domain = domain.split('^')[0]
        # Eliminar comillas si existen
        domain = domain.strip('"')
        if domain and not domain.startswith('/') and not domain.startswith('*'):
            return domain

    # Patrones con wildcard * que no son excepciones
    if '*' in pattern and not pattern.startswith('@@'):
        # Simplificar: remover asteriscos que no son necesarios
        # ||*.google.com -> google.com
        domain = pattern.lstrip('|')
        domain = domain.replace('*', '')
        if '^' in domain:
            domain = domain.split('^')[0]
        domain = domain.strip('"')
        if domain and not domain.startswith('/'):
            # Extraer el dominio principal
            parts = domain.split('.')
            if len(parts) >= 2:
                return '.'.join(parts[-2:])  # dominio.tld
            return domain

    return None


def extract_domains_from_rules(rules_list):
    """Extraer dominios de una lista de reglas uBlock Origin."""
    domains = []
    for rule in rules_list:
        if isinstance(rule, str):
            domain = parse_domain_pattern(rule)
            if domain:
                domains.append(domain)
        elif isinstance(rule, dict) and 'rule' in rule:
            domain = parse_domain_pattern(rule['rule'])
            if domain:
                domains.append(domain)
    return domains


def generate_domain_json(domains, output_path):
    """Generar archivo JSON de dominios."""
    # Normalizar y eliminar duplicados
    unique_domains = sorted(set(
        d.lower()
        for d in domains
        if d and not d.startswith('0.0.0.0')
    ))
    
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(unique_domains, f, indent=2, ensure_ascii=False)
    
    print(f"Generado {output_path}: {len(unique_domains)} dominios")
    return unique_domains


def update_lists_js():
    """Actualizar el archivo lists.js con nuevos dominios."""
    # Cargar listas existentes
    existing_easyprivacy = load_json_file(EASYPRIVACY_DOMAINS)
    existing_domains = set(d.lower() for d in existing_easyprivacy)
    
    # Añadir dominios extendidos
    all_new_domains = []
    for domain in EXTENDED_TRACKING_DOMAINS:
        domain_lower = domain.lower()
        if domain_lower not in existing_domains:
            all_new_domains.append(domain_lower)
    
    if all_new_domains:
        print(f"\nNuevos dominios a añadir: {len(all_new_domains)}")
        
        # Leer archivo actual
        with open(LISTS_FILE, 'r', encoding='utf-8') as f:
            content = f.read()
        
        # Encontrar la sección de dominios extendidos o crearla
        if 'EXTENDED_TRACKING_DOMAINS' in content:
            # Actualizar el array existente
            current_domains = set()
            
            # Extraer dominios actuales del contenido
            pattern = r"EXTENDED_TRACKING_DOMAINS = \[\s*([^\]]+)\s*\]"
            match = re.search(pattern, content, re.DOTALL)
            if match:
                current_content = match.group(1)
                current_domains = set(re.findall(r'"([^"]+)"', current_content))
        
        # Los dominios ya están definidos en la constante
        print("Los dominios adicionales se añaden a las constantes de la extensión.")
        print("Ejecuta este script después de actualizar manualmente si es necesario.")


def main():
    """Función principal."""
    print("=" * 60)
    print("Actualización de listas de rastreadores PaySecure")
    print("=" * 60)
    
    # Verificar archivos existentes
    print("\nArchivos de entrada:")
    for path in [EASYPRIVACY_DOMAINS, EASYPRIVACY_INDEX, EASYPRIVACY_RULES]:
        if path.exists():
            print(f"  ✓ {path}")
        else:
            print(f"  ✗ {path} (falta)")
    
    # Cargar EasyPrivacy
    easyprivacy_domains = load_json_file(EASYPRIVACY_DOMAINS)
    print(f"\nEasyPrivacy: {len(easyprivacy_domains)} dominios")
    
    # Agregar dominios extendidos
    total_domains = set(d.lower() for d in easyprivacy_domains)
    
    for domain in EXTENDED_TRACKING_DOMAINS:
        total_domains.add(domain.lower())
    
    print(f"Total (con extensiones): {len(total_domains)} dominios")
    
    # Verificar dominios duplicados o problemáticos
    print("\nDominios con prefijos problemáticos (se omitirán):")
    for d in sorted(total_domains):
        if d.startswith('0.0.0.0'):
            print(f"  - {d}")
    
    # Generar estadísticas
    print("\nEstadísticas por categoría (ejemplo):")
    categories = {
        'Google': [d for d in total_domains if 'google' in d or 'gstatic' in d or 'ggpht' in d],
        'Facebook/Meta': [d for d in total_domains if 'facebook' in d or 'meta' in d],
        'TikTok': [d for d in total_domains if 'tiktok' in d],
        'Tracking pixels': [d for d in total_domains if 'pixel' in d or 'track' in d or 'analytics' in d],
        'Ad networks': [d for d in total_domains if 'doubleclick' in d or 'adservice' in d or 'ads' in d],
    }
    
    for cat, domains in sorted(categories.items()):
        if domains:
            print(f"  {cat}: {len(domains)} dominios")


if __name__ == "__main__":
    main()
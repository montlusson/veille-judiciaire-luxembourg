from __future__ import annotations

"""Détection d'un blocage (CAPTCHA, refus, limitation) par un site source.

Aucun contournement : au premier signe de blocage, le site n'est plus interrogé
pendant le passage, et la rédaction est prévenue (échec du workflow, bandeau du
module via la table `files`)."""

from datetime import datetime, timezone
from urllib.parse import urlsplit

import requests

from lib.logutil import log
from lib.supabase_client import get_supabase_credentials

MARQUES = ("g-recaptcha", "h-captcha", "cf-challenge", "cf-turnstile", "captcha-delivery", "challenge-platform")
_bloques: dict[str, str] = {}


class Blocage(Exception):
    pass


def bloques() -> dict[str, str]:
    return dict(_bloques)


def _raison(r, attendu: str) -> str | None:
    if r.status_code in (401, 403, 429, 503):
        return f"réponse {r.status_code}"
    if r.status_code != 200:
        return None
    nature = r.headers.get("content-type", "").lower()
    if "text/html" not in nature:
        return None
    if attendu != "html":
        return f"page web reçue à la place du fichier {attendu}"
    # Une page de défi est courte ; une vraie page peut citer un formulaire protégé.
    if len(r.text) < 30_000 and any(m in r.text.lower() for m in MARQUES):
        return "page de vérification anti-robot"
    return None


def get(url: str, attendu: str, **kwargs):
    """requests.get qui refuse d'insister sur un site qui bloque."""
    hote = urlsplit(url).hostname or url
    if hote in _bloques:
        raise Blocage(f"{hote} déjà bloqué ({_bloques[hote]})")
    r = requests.get(url, **kwargs)
    raison = _raison(r, attendu)
    if raison:
        _bloques[hote] = raison
        log(f"  ⛔ Blocage de {hote} : {raison}. Plus aucune requête vers ce site.")
        raise Blocage(f"{hote} : {raison}")
    return r


def signaler(collecte: str) -> None:
    """Écrit (ou efface) l'alerte de cette collecte dans la table `files`."""
    if _bloques:
        for hote, raison in _bloques.items():
            print(f"::error::Collecte {collecte} bloquée par {hote} : {raison}", flush=True)
    env = get_supabase_credentials()
    if not env:
        return
    url, key = env
    ligne = {"key": f"alerte_{collecte}",
             "content": {"sites": _bloques, "date": datetime.now(timezone.utc).isoformat()},
             "updated_at": datetime.now(timezone.utc).isoformat()}
    try:
        r = requests.post(f"{url}/rest/v1/files", json=[ligne], timeout=30, headers={
            "apikey": key, "Authorization": f"Bearer {key}",
            "Prefer": "resolution=merge-duplicates"})
        if r.status_code not in (200, 201):
            log(f"  ✗ Alerte non enregistrée : {r.status_code}")
    except requests.exceptions.RequestException as e:
        log(f"  ✗ Alerte non enregistrée : {str(e)[:120]}")

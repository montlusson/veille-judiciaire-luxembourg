"""
notify_dossiers.py
Lien entre une décision administrative nouvellement collée (table decisions_admin) et une
convocation déposée (table affaires), par numéro de rôle uniquement. Utilisé par notify_signal.py pour dire « la décision d'un
dossier connu est arrivée ».

Règles du projet : le lien se fait par numéro de dossier, jamais par nom de personne, et
le message Signal ne contient aucun nom (le dépôt est public, la messagerie est partagée).
Même logique que dossiers.js côté navigateur.
"""

from __future__ import annotations

import re

import requests

PAGE = 1000
TIMEOUT = 30
MAX_LINES = 8

_NUM = re.compile(r"^\s*(?:N[°O]\s*)?(\d{4,6})\s*([A-Z]{0,2})\s*$")


def parse_role(num: str | None) -> tuple[str, str] | None:
    """« 54533C » → ('54533', 'C') ; autre chose → None."""
    m = _NUM.match(str(num or "").upper())
    return (m.group(1), m.group(2)) if m else None


def _compatibles(a: tuple[str, str], b: tuple[str, str]) -> bool:
    # Le « C » désigne la Cour : 54533 (Tribunal) et 54533C (Cour) sont deux dossiers.
    if a[0] != b[0] or ("C" in a[1]) != ("C" in b[1]):
        return False
    return not a[1] or not b[1] or a[1] == b[1]


def dossiers_touches(decisions: list[dict], affaires: list[dict]) -> list[dict]:
    """Affaires dont le numéro est celui d'une des décisions (role_num), sans doublon."""
    trouves: dict[str, dict] = {}
    for d in decisions:
        n = parse_role(d.get("role_num"))
        for a in affaires:
            an = parse_role(a.get("num"))
            if n and an and _compatibles(n, an):
                trouves.setdefault(str(a["num"]), a)
    return list(trouves.values())


def _une_ligne(texte: object, defaut: str = "") -> str:
    return re.sub(r"[\x00-\x1f\x7f]+", " ", str(texte or "")).strip()[:60] or defaut


def _jour(iso: str | None) -> str:
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", str(iso or ""))
    return f"{m.group(3)}/{m.group(2)}/{m.group(1)}" if m else ""


def lignes_message(dossiers: list[dict]) -> list[str]:
    """Bloc de texte pour le message Signal ; vide s'il n'y a aucun dossier."""
    if not dossiers:
        return []
    n = len(dossiers)
    out = ["", f"Décision publiée pour {n} dossier{'s' if n > 1 else ''} déjà connu{'s' if n > 1 else ''} :"]
    for a in dossiers[:MAX_LINES]:
        audience = _jour(a.get("date_audience"))
        parts = [_une_ligne(a.get("num")), _une_ligne(a.get("juridiction")),
                 f"audience du {audience}" if audience else ""]
        out.append("• " + " · ".join(p for p in parts if p))
    if n > MAX_LINES:
        out.append(f"• {n - MAX_LINES} autre{'s' if n - MAX_LINES > 1 else ''}")
    return out


def fetch_affaires(url: str, key: str) -> list[dict]:
    """Convocations déposées : [{num, juridiction, date_audience}] (pas de noms)."""
    h = {"apikey": key, "Authorization": f"Bearer {key}"}
    out: list[dict] = []
    start = 0
    while True:
        r = requests.get(f"{url}/rest/v1/affaires",
                         headers={**h, "Range-Unit": "items", "Range": f"{start}-{start + PAGE - 1}"},
                         params={"select": "num,juridiction,date_audience", "order": "num.asc"},
                         timeout=TIMEOUT)
        r.raise_for_status()
        rows = r.json()
        out.extend(rows)
        if len(rows) < PAGE:
            return out
        start += PAGE


def fetch_admin(url: str, key: str, since: str) -> list[dict]:
    """Décisions administratives ajoutées après `since` : [{role_num, date_audience, created_at}]."""
    r = requests.get(f"{url}/rest/v1/decisions_admin",
                     headers={"apikey": key, "Authorization": f"Bearer {key}"},
                     params={"select": "role_num,date_audience,created_at", "created_at": f"gt.{since}",
                             "order": "created_at.asc", "limit": PAGE},
                     timeout=TIMEOUT)
    r.raise_for_status()
    return r.json()

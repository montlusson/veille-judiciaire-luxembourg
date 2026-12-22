"""
notify_dossiers.py
Lien entre une décision nouvellement publiée et une convocation déposée (table affaires),
par numéro de rôle uniquement. Utilisé par notify_signal.py pour dire « la décision d'un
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
# Dans une référence de décision : au moins 5 chiffres, pour écarter les années.
_REF = re.compile(r"(?<![A-Z0-9])(\d{5,6})([A-Z]{0,2})(?![A-Z0-9])")


def parse_role(num: str | None) -> tuple[str, str] | None:
    """« 54533C » → ('54533', 'C') ; autre chose → None."""
    m = _NUM.match(str(num or "").upper())
    return (m.group(1), m.group(2)) if m else None


def numeros_de(ref: str | None) -> list[tuple[str, str]]:
    return [(m.group(1), m.group(2)) for m in _REF.finditer(str(ref or "").upper())]


def _compatibles(a: tuple[str, str], b: tuple[str, str]) -> bool:
    return a[0] == b[0] and (not a[1] or not b[1] or a[1] == b[1])


def dossiers_touches(decisions: list[dict], affaires: list[dict]) -> list[dict]:
    """Affaires dont le numéro figure dans la référence d'une des décisions, sans doublon."""
    trouves: dict[str, dict] = {}
    for d in decisions:
        for n in numeros_de(d.get("ref")):
            for a in affaires:
                an = parse_role(a.get("num"))
                if an and _compatibles(n, an):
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

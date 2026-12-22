from __future__ import annotations

"""Lecture de la page unique https://justice.public.lu/fr/audiences.html (un volet par juridiction)
et génération des séances récurrentes."""

import re
from datetime import date, timedelta

from bs4 import BeautifulSoup

from lib import blocage
from lib.logutil import log

PAGE = "https://justice.public.lu/fr/audiences.html"

# titre du volet sur la page → nom utilisé dans l'application
JURIDICTIONS = {
    "Cour constitutionnelle": "Cour constitutionnelle",
    "Cour de cassation": "Cour de Cassation",
    "Cour d'appel": "Cour d'appel",
    "Tribunal d'arrondissement de Luxembourg": "Tribunal d'arrondissement de Luxembourg",
    "Tribunal d'arrondissement de Diekirch": "Tribunal d'arrondissement de Diekirch",
    "Justice de paix Luxembourg": "Justice de Paix de Luxembourg",
    "Justice de paix Diekirch": "Justice de Paix de Diekirch",
    "Justice de paix Esch-sur-Alzette": "Justice de Paix d'Esch-sur-Alzette",
    "Cour administrative": "Cour administrative",
    "Tribunal administratif": "Tribunal administratif",
    "Conseil supérieur de la sécurité sociale": "Conseil supérieur de la sécurité sociale",
    "Conseil arbitral de la sécurité sociale": "Conseil arbitral de la sécurité sociale",
}

JOURS_FR = ["lundi", "mardi", "mercredi", "jeudi", "vendredi"]  # 0 = lundi
JOUR = re.compile(r"(lundi|mardi|mercredi|jeudi|vendredi)s?\b(?:\s*,?\s*\(([^)]*)\))?", re.I)
HEURE = re.compile(r"\b(\d{1,2})\s*[h:]\s*(\d{2})?", re.I)

WEEKS_AHEAD = 10  # générer les occurrences pour les 10 prochaines semaines


def _propre(texte: str) -> str:
    return " ".join(texte.replace("\u2019", "'").split())


def fetch_sections() -> dict[str, BeautifulSoup]:
    """Télécharge la page et renvoie {titre du volet : contenu}. Vide si elle est injoignable."""
    try:
        r = blocage.get(PAGE, "html", timeout=30, headers={"Accept-Language": "fr"})
        r.raise_for_status()
    except Exception as e:
        log(f"  ✗ Erreur page des audiences : {e}")
        return {}
    return split_sections(BeautifulSoup(r.content, "html.parser"))


def split_sections(soup: BeautifulSoup) -> dict[str, BeautifulSoup]:
    sections = {}
    for titre in soup.select(".cmp-accordion__header"):
        volet = titre.find_parent(class_="cmp-accordion__item")
        if volet:
            sections[_propre(titre.get_text(" ", strip=True))] = volet
    return sections


def parse_jours(text: str) -> list[dict]:
    """ "Lundi, Mardi" ou "Mercredi (1er, 3e,5e)" → [{weekday, nth}] ; nth vide = chaque semaine."""
    return [{"weekday": JOURS_FR.index(m.group(1).lower()),
             "nth": sorted({int(n) for n in re.findall(r"([1-5])\s*(?:er|ère|e|ème)\b", m.group(2) or "")})}
            for m in JOUR.finditer(text)]


def parse_time(text: str) -> str | None:
    m = HEURE.search(text)
    return f"{int(m.group(1)):02d}:{m.group(2) or '00'}" if m else None


def parse_section(volet: BeautifulSoup, juridiction: str) -> list[dict]:
    """Séances d'un volet : tableau (Type, Chambre, Salles, Jours, Horaires) ou phrases."""
    entries = []

    def ajouter(chambre, salle, jours_txt, horaire_txt):
        jours, horaire = parse_jours(jours_txt), parse_time(horaire_txt)
        if jours and horaire:
            entries.append({"juridiction": juridiction, "chambre": chambre, "horaire": horaire,
                            "salle": salle, "jours": jours, "jours_txt": jours_txt})

    for table in volet.find_all("table"):
        genre = chambre = salle = ""
        for row in table.find_all("tr")[1:]:
            cells = [_propre(c.get_text(" ", strip=True)) for c in row.find_all(["td", "th"])]
            if len(cells) == 4:  # cellule « Chambre » absente de la ligne
                cells.insert(1, "")
            if len(cells) != 5:
                continue
            t, c, s, jours_txt, horaire_txt = cells
            # Une cellule vide reprend la ligne du dessus, tant que le type / la chambre ne change pas.
            if t:
                genre, chambre, salle = t, "", ""
            if c:
                chambre, salle = c, ""
            salle = s or salle
            ajouter(" · ".join(x for x in (chambre, genre) if x), salle, jours_txt, horaire_txt)

    if not entries:
        for bloc in volet.find_all(["p", "li"]):
            texte = _propre(bloc.get_text(" ", strip=True))
            salle = re.search(r"salle\s+([A-Z]{1,2}\s?\d\.\d+)", texte)
            ajouter("", salle.group(1) if salle else "", texte, texte)

    return entries


def nth_weekday_of_month(year: int, month: int, weekday: int, n: int) -> date | None:
    """Retourne la nième occurrence d'un jour de semaine dans un mois."""
    first = date(year, month, 1)
    delta = (weekday - first.weekday()) % 7
    first_occ = first + timedelta(days=delta)
    target = first_occ + timedelta(weeks=n - 1)
    if target.month != month:
        return None
    return target


def generate_occurrences(jours: list[dict], horaire: str, today: date) -> list[date]:
    """
    Génère toutes les dates d'audience pour les WEEKS_AHEAD prochaines semaines.
    """
    end = today + timedelta(weeks=WEEKS_AHEAD)
    occurrences = set()
    h, mi = map(int, horaire.split(":"))

    current = today
    while current <= end:
        for j in jours:
            wd = j["weekday"]
            nth = j.get("nth", [])
            if current.weekday() == wd:
                if not nth:
                    # Chaque semaine
                    occurrences.add(current)
                else:
                    # Vérifier si c'est le nth du mois
                    for n in nth:
                        candidate = nth_weekday_of_month(current.year, current.month, wd, n)
                        if candidate == current:
                            occurrences.add(current)
        current += timedelta(days=1)

    return sorted(occurrences)

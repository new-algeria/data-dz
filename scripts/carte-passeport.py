#!/usr/bin/env python3
"""Tracés de la carte « Où aller avec un passeport algérien ? » : public/cartes/passeport.json.

    python3 scripts/carte-passeport.py [DOSSIER_DE_CACHE]     (demande shapely)

Contours Natural Earth 1:50 m (domaine public), projection Equal Earth, avec ces choix :
- la Palestine entière ; Israël n'est jamais sur la carte (demande du responsable) ;
- le Golan en Syrie et le Sahara occidental séparé du Maroc (parallèle 27°40' N), comme à l'ONU ;
- Chypre et la Somalie entières.
"""
import json
import math
import sys
import urllib.request
from pathlib import Path

from shapely.geometry import Polygon, box, shape
from shapely.ops import unary_union

BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
MONDE, SYRIE = "ne_50m_admin_0_countries.geojson", "ne_10m_admin_0_countries_pse.geojson"
LARGEUR = 1000
SUD = -56.5
PAS = 0.2
"""Arrondi des coordonnées (≈ 8 km) : les pays voisins gardent exactement la même frontière."""
SORTIE = Path(__file__).resolve().parent.parent / "public/cartes/passeport.json"
RACINE_3 = math.sqrt(3) / 2


def projeter(lon: float, lat: float) -> tuple[float, float]:
    """Projection Equal Earth (Šavrič, Patterson, Jenny, 2018), méridien central 11° Est comme beaucoup de planisphères."""
    lon = (lon - 11 + 540) % 360 - 180
    t = math.asin(RACINE_3 * math.sin(math.radians(lat)))
    t2, t6 = t * t, t**6
    x = math.radians(lon) * math.cos(t) / (RACINE_3 * (1.340264 - 0.243318 * t2 + t6 * (0.006251 + 0.034164 * t2)))
    y = t * (1.340264 - 0.081106 * t2 + t6 * (0.000893 + 0.003796 * t2))
    return x, y


def charger(nom: str, cache: Path) -> list[dict]:
    fichier = cache / nom
    if not fichier.exists():
        urllib.request.urlretrieve(BASE + nom, fichier)
    return json.loads(fichier.read_text())["features"]


def polygones(forme) -> list[Polygon]:
    return [p for p in getattr(forme, "geoms", [forme]) if p.geom_type == "Polygon" and not p.is_empty]


def main() -> None:
    cache = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    formes: dict[str, list] = {}
    # Territoires sans règle propre dans le relevé : la couleur du pays dont ils dépendent.
    codes = {"N. Cyprus": "CY", "Somaliland": "SO", "Israel": "PS", "Palestine": "PS", "W. Sahara": "EH", "Kosovo": "XK"}
    propres = {"HK", "MO", "TW", "CK", "NU"}
    entites = [f for f in charger(MONDE, cache) if f["properties"]["NAME"] not in ("Antarctica", "Fr. S. Antarctic Lands", "Heard I. and McDonald Is.", "S. Geo. and the Is.", "Siachen Glacier", "Br. Indian Ocean Ter.")]
    parents = {"Denmark": "DK", "France": "FR", "Netherlands": "NL", "United Kingdom": "GB", "United States of America": "US", "New Zealand": "NZ", "Australia": "AU", "Finland": "FI", "China": "CN"}
    for f in entites:
        p = f["properties"]
        code = codes.get(p["NAME"]) or (p["ISO_A2_EH"] if p["ISO_A2_EH"] in propres else parents.get(p["SOVEREIGNT"], p["ISO_A2_EH"]))
        formes.setdefault(code, []).append(shape(f["geometry"]).buffer(0))
    pays = {code: unary_union(liste) for code, liste in formes.items()}

    syrie = next(shape(f["geometry"]).buffer(0) for f in charger(SYRIE, cache) if f["properties"]["ADM0_A3"] == "SYR")
    golan = pays["PS"].intersection(syrie)
    pays["SY"], pays["PS"] = pays["SY"].union(golan), pays["PS"].difference(syrie)
    sahara = pays["MA"].intersection(box(-20, 20, -8.66, 27 + 2 / 3))
    pays["EH"], pays["MA"] = unary_union([pays["EH"], sahara]).buffer(0.01), pays["MA"].difference(box(-20, 20, -8.66, 27 + 2 / 3))

    gauche, droite = projeter(-169 + 0.001, 0)[0], projeter(-169 - 0.001, 0)[0]
    echelle = LARGEUR / (droite - gauche)
    haut = projeter(11, 83.7)[1]
    hauteur = round((haut - projeter(11, SUD)[1]) * echelle)

    def point(lon: float, lat: float) -> tuple[int, int]:
        x, y = projeter(lon, lat)
        return round((x - gauche) * echelle / PAS), round((haut - y) * echelle / PAS)

    ecrire = lambda n: f"{round(n * PAS, 1):g}"  # noqa: E731
    sorties = []
    for code, forme in sorted(pays.items()):
        # Coupé au bord de la carte (169° Ouest) pour qu'aucun pays ne la traverse.
        morceaux = [*polygones(forme.intersection(box(-180, SUD, -169.0001, 84))), *polygones(forme.intersection(box(-168.9999, SUD, 180, 84)))]
        traces, plus_grand = [], None
        for morceau in morceaux:
            for numero, anneau in enumerate([morceau.exterior, *morceau.interiors]):
                points: list[tuple[int, int]] = []
                for lon, lat, *_ in anneau.coords:
                    p = point(lon, lat)
                    if not points or points[-1] != p:
                        points.append(p)
                if len(points) < 4:
                    continue
                x, y = points[0]
                d = f"M{ecrire(x)} {ecrire(y)}l"
                pas = []
                for px, py in points[1:-1]:
                    pas.append(f"{ecrire(px - x)} {ecrire(py - y)}")
                    x, y = px, py
                traces.append(d + " ".join(pas) + "z")
                if numero == 0:
                    plan = Polygon(points)
                    if plan_ok := plan.buffer(0):
                        if plus_grand is None or plan_ok.area > plus_grand.area:
                            plus_grand = max(polygones(plan_ok), key=lambda q: q.area)
        if plus_grand is not None:
            centre, taille = plus_grand.representative_point(), math.sqrt(plus_grand.area) * PAS
            cx, cy = centre.x * PAS, centre.y * PAS
        else:
            repere = max(polygones(forme), key=lambda q: q.area).representative_point()
            x, y = point(repere.x, repere.y)
            cx, cy, taille = x * PAS, y * PAS, 0
        sorties.append({"code": code, "d": "".join(traces), "centre": [round(cx, 1), round(cy, 1)], "taille": round(taille, 1)})
    SORTIE.write_text(json.dumps({"largeur": LARGEUR, "hauteur": hauteur, "pays": sorties}, separators=(",", ":")))
    print(len(sorties), "pays", hauteur, SORTIE.stat().st_size // 1024, "Ko")


main()

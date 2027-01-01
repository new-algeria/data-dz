#!/usr/bin/env python3
"""Carte de la côte de « Les ports algériens » : src/lib/carte-ports.json.

    python3 scripts/carte-ports.py <ne_10m_admin_0_countries.geojson>     (demande shapely)

Contours Natural Earth 1:10 m (domaine public, github.com/nvkelso/natural-earth-vector), projection plane corrigée de la
latitude. Pour chaque port : sa position et des points de départ en mer d'où un bateau le rejoint sans toucher la terre.
"""
import json
import math
import sys
from pathlib import Path

from shapely.geometry import LineString, Point, box, shape
from shapely.ops import unary_union

OUEST, EST, SUD, NORD = -3.1, 9.1, 34.45, 38.3
LARGEUR = 1000
ECHELLE = LARGEUR / ((EST - OUEST) * math.cos(math.radians(36.4)))
SORTIE = Path(__file__).resolve().parent.parent / "src/lib/carte-ports.json"
# Positions de PortWatch, comme dans scripts/ports/contenu.ts de l'API.
PORTS = {
    "Alger": (3.06629, 36.76669),
    "Annaba": (7.76762, 36.89623),
    "Arzew": (-0.26762, 35.81924),
    "Béjaïa": (5.0823, 36.74561),
    "Djen Djen": (5.8869, 36.82059),
    "Ghazaouet": (-1.86254, 35.1022),
    "Mostaganem": (0.07689, 35.9346),
    "Oran": (-0.63838, 35.71085),
    "Skikda": (6.95076, 36.87272),
}
ROUTES = 10


def projeter(lon, lat):
    return (lon - OUEST) * math.cos(math.radians(36.4)) * ECHELLE, (NORD - lat) * ECHELLE


def trace(forme):
    morceaux = []
    for p in getattr(forme, "geoms", [forme]):
        if p.geom_type != "Polygon" or p.area < 2:
            continue
        morceaux.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in p.exterior.coords[:-1]) + "Z")
    return "".join(morceaux)


def dessiner(formes):
    from shapely.ops import transform

    unie = unary_union([f.intersection(box(OUEST - 0.2, SUD - 0.2, EST + 0.2, NORD + 0.2)) for f in formes])
    return transform(lambda x, y: (projeter(x, y)), unie).simplify(0.35)


def routes(port, terre):
    """Départs en mer, du plus dégagé au moins dégagé, en éventail vers le large."""
    x, y = port
    bons = []
    for distance in (165, 140, 115, 90, 65):
        for angle in range(-70, 71, 7):
            a = math.radians(angle)
            depart = (x + distance * math.sin(a), y - distance * math.cos(a))
            if not (12 < depart[0] < LARGEUR - 12 and 12 < depart[1]):
                continue
            # Les derniers kilomètres passent près des digues : seul le large doit rester libre.
            debut = (x + 9 * math.sin(a), y - 9 * math.cos(a))
            if terre.intersects(LineString([depart, debut]).buffer(3)) or any(abs(angle - b[2]) < 7 for b in bons):
                continue
            bons.append((round(depart[0]), round(depart[1]), angle))
    bons = sorted(bons, key=lambda b: abs(b[2]))
    # Alterner les côtés pour que les premiers bateaux soient déjà répartis.
    return [[a, b] for a, b, _ in sorted(bons[:ROUTES], key=lambda b: (abs(b[2]) // 14, b[2]))]


def main():
    pays = json.loads(Path(sys.argv[1]).read_text())["features"]
    cadre = box(OUEST - 0.2, SUD - 0.2, EST + 0.2, NORD + 0.2)
    formes = {f["properties"]["ADM0_A3"]: shape(f["geometry"]).buffer(0) for f in pays if shape(f["geometry"]).intersects(cadre)}
    algerie = dessiner([formes.pop("DZA")])
    voisins = dessiner(list(formes.values()))
    terre = unary_union([algerie, voisins])
    ports = {}
    for nom, position in PORTS.items():
        x, y = projeter(*position)
        ports[nom] = {"x": round(x, 1), "y": round(y, 1), "routes": routes((x, y), terre)}
        print(nom, ports[nom]["x"], ports[nom]["y"], len(ports[nom]["routes"]), "en mer" if not terre.contains(Point(x, y)) else "à terre")
    donnees = {"largeur": LARGEUR, "hauteur": round((NORD - SUD) * ECHELLE), "algerie": trace(algerie), "voisins": trace(voisins), "ports": ports}
    SORTIE.write_text(json.dumps(donnees, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(SORTIE, SORTIE.stat().st_size, donnees["hauteur"])


if __name__ == "__main__":
    main()

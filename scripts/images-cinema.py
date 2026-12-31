#!/usr/bin/env python3
"""Copies réduites (WebP) des images de la galerie « Le cinéma algérien », dans public/cinema/.

    python3 scripts/images-cinema.py ../api-dz-backend/scripts/cinema/images.json [--dossier <images déjà téléchargées>]

Films : 400 px de large (public/cinema/films/<Wikidata>.webp) ; portraits : 320 px (public/cinema/portraits/).
Une image déjà présente n'est pas refaite : l'effacer pour la changer. Wikimedia limite les demandes : une à la fois,
en vignettes de taille standard, et on attend quand il le demande.
"""
import io
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

RACINE = Path(__file__).resolve().parent.parent / "public" / "cinema"
AGENT = {"User-Agent": "data-dz-robot/1.0 (https://data-dz.com)"}


def telecharger(fichier: str) -> bytes:
    adresse = f"https://commons.wikimedia.org/wiki/Special:FilePath/{urllib.parse.quote(fichier)}?width=500"
    for _ in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(adresse, headers=AGENT), timeout=30) as reponse:
                return reponse.read()
        except urllib.error.HTTPError as erreur:
            if erreur.code != 429:
                raise
            time.sleep(int(erreur.headers.get("Retry-After") or 60) + 5)
    raise SystemExit(f"Wikimedia refuse toujours : {fichier}")


def main() -> None:
    images = json.loads(Path(sys.argv[1]).read_text())
    dossier = Path(sys.argv[3]) if "--dossier" in sys.argv else None
    for genre, prefixe, largeur in (("films", "f_", 400), ("portraits", "r_", 320)):
        (RACINE / genre).mkdir(parents=True, exist_ok=True)
        for identifiant, infos in images[genre].items():
            sortie = RACINE / genre / f"{identifiant}.webp"
            if sortie.exists():
                continue
            local = dossier / f"{prefixe}{identifiant}.img" if dossier else None
            contenu = local.read_bytes() if local and local.exists() else telecharger(infos["fichier"])
            image = ImageOps.exif_transpose(Image.open(io.BytesIO(contenu))).convert("RGB")
            image.thumbnail((largeur, 1200))
            image.save(sortie, "WEBP", quality=80, method=6)
            print(sortie.name, image.size, infos["fichier"])
        for trop in {f.stem for f in (RACINE / genre).glob("*.webp")} - images[genre].keys():
            print("En trop :", genre, trop)


if __name__ == "__main__":
    main()

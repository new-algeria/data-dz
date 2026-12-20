"""Kit média de data-dz (page /brand) : prépare public/media-kit/ à partir des logos du site.

Lancer depuis la racine du dépôt après un changement de logo ou de mascotte :
    python3 scripts/kit-media.py
Il faut Pillow (pip install pillow). Le script ne dessine aucun nouveau logo : il copie les fichiers
du site sous des noms clairs, fait une version claire du logo horizontal (mot « data » en blanc, pour
les fonds sombres), convertit la mascotte en PNG et range le tout dans data-dz-kit-media.zip.
La liste des fichiers suit FICHIERS_MARQUE de src/lib/marque.ts (un test vérifie qu'ils existent).
"""

from __future__ import annotations

import shutil
import zipfile
from pathlib import Path

from PIL import Image

RACINE = Path(__file__).resolve().parent.parent
SORTIE = RACINE / "public" / "media-kit"

COPIES = {
    "data-dz-logo.png": "public/data_dz_logo.png",
    "data-dz-embleme.png": "public/icon-512.png",
    "data-dz-embleme-fond-blanc.png": "public/icon-maskable-512.png",
    "data-dz-api.png": "src/assets/img/data-dz-logo-api-violet.png",
    "data-dz-djazai.png": "src/assets/img/data-dz-logo-djazai-bleu.png",
    "apercu-data-dz.jpg": "public/og-data-dz-v2.jpg",
    "apercu-api.jpg": "public/og-api-v2.jpg",
    "apercu-djazai.jpg": "public/og-djazai.jpg",
    "apercu-balade.jpg": "public/og-balade.jpg",
}

MASCOTTE = {
    "fennec.png": "public/mascotte/fennec.webp",
    "fennec-codeur.png": "public/mascotte/fennec-codeur.webp",
    "fennec-diplome.png": "public/mascotte/fennec-diplome.webp",
}

LISEZMOI = """Kit média de data-dz
====================

data-dz (https://data-dz.com) est le portail open source de données sur l'Algérie,
porté par New Algeria (https://newalgeria.org).

Nom : toujours « data-dz », en minuscules, avec un tiret. L'assistant s'écrit « DjazAI ».

Couleurs
- Vert data-dz (mot « data ») : #15684A
- Vert clair (« -dz ») : #4EC271
- Vert du site : #10B981
- Violet de l'API : #8B5CF6
- Bleu de DjazAI : #2F80ED

Règles : ne pas déformer, recolorer ni retoucher les logos ; laisser de l'air autour ;
sur un fond sombre, prendre data-dz-logo-clair.png.

Citer les données : « Source : data-dz » avec un lien vers la fiche, et la source d'origine
indiquée sur la fiche (ex. « © contributeurs OpenStreetMap », « GeoAlgeria par Yasser's studio »).

Contact presse : hello@newalgeria.org
Page en ligne : https://data-dz.com/brand
"""


def logo_clair(source: Path, cible: Path) -> None:
    """Mot « data » (vert foncé) passé en blanc ; l'emblème et « -dz » ne changent pas."""
    image = Image.open(source).convert("RGBA")
    pixels = image.load()
    largeur, hauteur = image.size
    debut_texte = int(largeur * 0.4)  # l'emblème occupe la gauche de l'image
    for x in range(debut_texte, largeur):
        for y in range(hauteur):
            r, v, b, a = pixels[x, y]
            if a and v < 140 and v > r:  # vert foncé (le vert clair de « -dz » dépasse 180)
                pixels[x, y] = (255, 255, 255, a)
    image.save(cible, optimize=True)


def main() -> None:
    if SORTIE.exists():
        shutil.rmtree(SORTIE)
    SORTIE.mkdir(parents=True)
    for nom, source in COPIES.items():
        shutil.copyfile(RACINE / source, SORTIE / nom)
    logo_clair(RACINE / "public/data_dz_logo.png", SORTIE / "data-dz-logo-clair.png")
    for nom, source in MASCOTTE.items():
        Image.open(RACINE / source).convert("RGBA").save(SORTIE / nom, optimize=True)

    fichiers = sorted(p for p in SORTIE.iterdir() if p.is_file())
    with zipfile.ZipFile(SORTIE / "data-dz-kit-media.zip", "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("data-dz-kit-media/LISEZMOI.txt", LISEZMOI)
        for fichier in fichiers:
            archive.write(fichier, f"data-dz-kit-media/{fichier.name}")
    print(f"{len(fichiers)} fichiers et data-dz-kit-media.zip dans {SORTIE.relative_to(RACINE)}")


if __name__ == "__main__":
    main()

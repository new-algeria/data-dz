"""Grandes photos des pages wilaya : `python3 scripts/photos-hebergees.py` (dépendance : Pillow).

Pour chaque photo de `src/lib/couvertures-wilayas.json`, `src/lib/specialites-wilayas.json` et `src/lib/photos-ports.json`
qui a un `fichier` Wikimedia Commons mais pas encore d'`image`, écrit le WebP dans `public/photos-wilayas/grandes/`
(ou `public/photos-ports/`, avec une petite copie de 480 px) et complète auteur, licence et page d'origine. Changer une photo : modifier son `fichier`, retirer son `image`, puis relancer.
Photo confiée par un membre : la déposer à la main, avec `auteur`, `licence` et `page` à null.
Un appel à la fois, en respectant le délai demandé par Wikimedia.
"""
import html
import io
import json
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

RACINE = Path(__file__).resolve().parent.parent
DOSSIER = RACINE / "public/photos-wilayas/grandes"
COUVERTURES = RACINE / "src/lib/couvertures-wilayas.json"
SPECIALITES = RACINE / "src/lib/specialites-wilayas.json"
PORTS = RACINE / "src/lib/photos-ports.json"
LICENCES = re.compile(r"^(CC0|CC BY(-SA)? \d\.\d.*|Public domain)$", re.I)


def lire(url):
    for _ in range(15):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "photo-fetcher/1.0"}), timeout=60).read()
        except urllib.error.HTTPError as erreur:
            if erreur.code != 429:
                raise
            time.sleep(max(int(erreur.headers.get("retry-after") or 10) + 3, 20))
    raise RuntimeError(f"Wikimedia limite les appels : {url}")


def importer(photo, nom, vignette, taille, dossier=DOSSIER):
    parametres = urllib.parse.urlencode({
        "action": "query", "format": "json", "formatversion": 2, "prop": "imageinfo", "iiprop": "url|size|extmetadata",
        "iiurlwidth": vignette, "iiextmetadatafilter": "Artist|LicenseShortName", "titles": f"File:{photo['fichier']}",
    })
    info = json.loads(lire(f"https://commons.wikimedia.org/w/api.php?{parametres}"))["query"]["pages"][0]["imageinfo"][0]
    champ = lambda cle: " ".join(html.unescape(re.sub(r"<[^>]*>", " ", info["extmetadata"].get(cle, {}).get("value", ""))).split())
    licence = champ("LicenseShortName")
    if not LICENCES.match(licence):
        raise ValueError(f"{photo['fichier']} : licence « {licence} » non acceptée")
    image = ImageOps.exif_transpose(Image.open(io.BytesIO(lire(info["thumburl"])))).convert("RGB")
    if "recadrage" in photo:  # Part de la photo gardée : gauche, haut, droite, bas (0 à 1).
        largeur, hauteur = image.size
        image = image.crop(tuple(round(part * cote) for part, cote in zip(photo["recadrage"], (largeur, hauteur, largeur, hauteur))))
    image.thumbnail(taille, Image.LANCZOS)
    dossier.mkdir(parents=True, exist_ok=True)
    image.save(dossier / f"{nom}.webp", quality=68, method=6)
    photo.update(image=f"/{dossier.relative_to(RACINE / 'public').as_posix()}/{nom}.webp", auteur=champ("Artist")[:60] or "Wikimedia Commons", licence=licence, page=info["descriptionurl"])
    print(nom, image.size, licence, photo["auteur"], flush=True)
    return image


def main():
    couvertures = json.loads(COUVERTURES.read_text())
    for code, photo in couvertures.items():
        if photo.get("fichier") and not photo.get("image"):
            importer(photo, code, 1920, (1600, 1200))
            COUVERTURES.write_text(json.dumps(couvertures, ensure_ascii=False, indent=2) + "\n")
    specialites = json.loads(SPECIALITES.read_text())
    for code, liste in specialites.items():
        for specialite in liste:
            photo = specialite["photo"]
            if photo and photo.get("fichier") and not photo.get("image"):
                importer(photo, f"{code}-{specialite['id']}", 960, (960, 960))
                SPECIALITES.write_text(json.dumps(specialites, ensure_ascii=False, indent=2) + "\n")

    ports = json.loads(PORTS.read_text())
    for port, photo in ports.items():
        if photo.get("fichier") and not photo.get("image"):
            nom = unicodedata.normalize("NFD", port).encode("ascii", "ignore").decode().lower().replace(" ", "-")
            dossier = RACINE / "public/photos-ports"
            image = importer(photo, nom, 3840 if "recadrage" in photo else 1280, (1200, 1200), dossier)
            image.thumbnail((480, 480), Image.LANCZOS)
            image.save(dossier / f"{nom}-480.webp", quality=68, method=6)
            PORTS.write_text(json.dumps(ports, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()

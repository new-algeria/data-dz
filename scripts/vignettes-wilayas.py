"""Petites photos carrées des wilayas (classement et recherches) : `python3 scripts/vignettes-wilayas.py [code…]`.

Lit `src/lib/vignettes-wilayas.json` (une photo Wikimedia Commons par wilaya, prise dans `photos-wilayas.json`),
écrit `public/photos-wilayas/<code>.webp` (128 × 128) et complète l'auteur et la licence dans le JSON.
Changer une photo : modifier son `fichier` (et `cadrage`, de 0 = gauche/haut à 1 = droite/bas), puis relancer avec son code.
Un appel à la fois, en respectant le délai demandé par Wikimedia. Dépendance : Pillow.
"""
import html
import io
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

RACINE = Path(__file__).resolve().parent.parent
LISTE = RACINE / "src/lib/vignettes-wilayas.json"
DOSSIER = RACINE / "public/photos-wilayas"
COTE = 128


def lire(url):
    for _ in range(5):
        try:
            requete = urllib.request.Request(url, headers={"User-Agent": "thumbnail-fetcher/1.0"})
            return urllib.request.urlopen(requete, timeout=30).read()
        except urllib.error.HTTPError as erreur:
            if erreur.code != 429:
                raise
            time.sleep(min(int(erreur.headers.get("retry-after") or 5) + 1, 60))
    raise RuntimeError(f"Wikimedia limite les appels : {url}")


def infos(fichiers, largeur):
    """Adresse de la vignette, auteur et licence de chaque fichier (50 au plus)."""
    parametres = urllib.parse.urlencode({
        "action": "query", "format": "json", "formatversion": 2, "prop": "imageinfo",
        "iiprop": "url|size|extmetadata", "iiurlwidth": largeur, "iiextmetadatafilter": "Artist|LicenseShortName",
        "titles": "|".join(f"File:{fichier}" for fichier in fichiers),
    })
    reponse = json.loads(lire(f"https://commons.wikimedia.org/w/api.php?{parametres}"))["query"]
    noms = {n["to"]: n["from"] for n in reponse.get("normalized", [])}
    return {noms.get(p["title"], p["title"])[5:]: p["imageinfo"][0] for p in reponse["pages"] if p.get("imageinfo")}


def texte(info, champ):
    brut = info["extmetadata"].get(champ, {}).get("value", "")
    propre = " ".join(html.unescape(re.sub(r"<[^>]*>", " ", brut)).split())
    return propre[:77] + "…" if len(propre) > 80 else propre


def main():
    liste = json.loads(LISTE.read_text())
    codes = sys.argv[1:] or list(liste)
    DOSSIER.mkdir(parents=True, exist_ok=True)
    for debut in range(0, len(codes), 40):
        lot = codes[debut:debut + 40]
        photos = infos([liste[code]["fichier"] for code in lot], 330)
        for code in lot:
            entree = liste[code]
            info = photos[entree["fichier"]]
            # Panorama : le carré ne garde que la hauteur, il faut une image plus large.
            if info["thumbheight"] < COTE:
                info = infos([entree["fichier"]], 1280)[entree["fichier"]]
            image = Image.open(io.BytesIO(lire(info["thumburl"]))).convert("RGB")
            cadrage = entree.get("cadrage", 0.5)
            carre = ImageOps.fit(image, (COTE, COTE), Image.LANCZOS, centering=(cadrage, cadrage))
            carre.save(DOSSIER / f"{code}.webp", quality=78, method=6)
            entree["auteur"] = texte(info, "Artist") or None
            entree["licence"] = texte(info, "LicenseShortName") or None
            time.sleep(0.2)
            LISTE.write_text(json.dumps(liste, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()

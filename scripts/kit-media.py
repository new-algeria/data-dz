"""Kit média de data-dz (page /brand) : prépare public/media-kit/ à partir des logos du site.

Lancer depuis la racine du dépôt après un changement de logo ou de mascotte :
    python3 scripts/kit-media.py
Il faut Pillow avec libraqm (pip install pillow) et la police Inter Bold (paquet fonts-inter, ou
https://rsms.me/inter, licence SIL OFL ; sinon donner son chemin dans POLICE_LOGO). Le logo horizontal
est recomposé comme dans l'en-tête du site (Navbar.tsx) : emblème, puis « data » en gris très foncé et
« -dz » en vert, en gras avec un interlettrage serré, aux mêmes proportions (emblème 36 px, texte 20 px,
écart 10 px). Il existe en deux versions : fond clair, et fond sombre (« data » en blanc, « -dz » plus
clair, comme le mode sombre du site). Les autres fichiers du site sont copiés sous des noms clairs, la
mascotte convertie en PNG, et le tout rangé dans data-dz-kit-media.zip. Le logo est aussi animé
(ffmpeg) : WebM VP9 et MOV ProRes 4444 à fond transparent ; les MOV, lourds, restent hors du zip.
La liste des fichiers suit FICHIERS_MARQUE de src/lib/marque.ts (un test vérifie qu'ils existent).
"""

from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw, ImageFont

RACINE = Path(__file__).resolve().parent.parent
SORTIE = RACINE / "public" / "media-kit"

COPIES = {
    "data-dz-embleme.png": "public/icon-512.png",
    "data-dz-embleme-fond-blanc.png": "public/icon-maskable-512.png",
    "data-dz-api.png": "src/assets/img/data-dz-logo-api-violet.png",
    "data-dz-djazai.png": "src/assets/img/data-dz-logo-djazai-bleu.png",
    "apercu-data-dz.jpg": "public/og-data-dz-v2.jpg",
    "apercu-api.jpg": "public/og-api-v2.jpg",
    "apercu-djazai.jpg": "public/og-djazai.jpg",
    "apercu-balade.jpg": "public/og-balade.jpg",
    # Stories, post et sticker : images finies, gardées dans scripts/kit-media/.
    "story-pharmacies.jpg": "scripts/kit-media/story-pharmacies.jpg",
    "story-etudes.jpg": "scripts/kit-media/story-etudes.jpg",
    "story-arabe.jpg": "scripts/kit-media/story-arabe.jpg",
    "post-data-dz.jpg": "scripts/kit-media/post-data-dz.jpg",
    "sticker-data-dz.png": "scripts/kit-media/sticker-data-dz.png",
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

Logo : emblème + « data-dz » en Inter Bold (police libre, SIL OFL), comme l'en-tête du site.
Logo animé (3,5 s, fond transparent) : data-dz-logo-anime.webm et data-dz-logo-clair-anime.webm
(pour fond sombre). Versions MOV (ProRes 4444) pour les logiciels de montage sur https://data-dz.com/brand.

Couleurs
- Encre du logo (mot « data ») : #111827
- Vert data-dz (« -dz ») : #059669
- « -dz » sur fond sombre : #34D399
- Vert du site : #10B981
- Violet de l'API : #8B5CF6
- Bleu de DjazAI : #2F80ED

Réseaux sociaux : 3 stories (1080 × 1920), un post (1080 × 1350) et un sticker à fond transparent.
Liens à mettre en story : https://data-dz.com ou https://data-dz.com/wilayas (story des pharmacies).
Compte à mentionner sur Instagram et TikTok : @newalgeria_org.
data-dz est un projet indépendant : ne pas le présenter comme un site officiel de l'État.

Règles : ne pas déformer, recolorer ni retoucher les logos ; laisser de l'air autour ;
sur un fond sombre, prendre data-dz-logo-clair.png.

Citer les données : « Source : data-dz » avec un lien vers la fiche, et la source d'origine
indiquée sur la fiche (ex. « © contributeurs OpenStreetMap », « GeoAlgeria par Yasser's studio »).

Contact presse : hello@newalgeria.org
Page en ligne : https://data-dz.com/brand
"""


EMBLEME = RACINE / "public/icon-512.png"
POLICES = [
    os.environ.get("POLICE_LOGO", ""),
    "/usr/share/fonts/opentype/inter/Inter-Bold.otf",
    "/usr/share/fonts/truetype/inter/Inter-Bold.ttf",
    str(Path.home() / "Library/Fonts/Inter-Bold.otf"),
    str(Path.home() / ".local/share/fonts/Inter-Bold.otf"),
]

# Couleurs de l'en-tête : text-gray-900 et emerald-600 en clair, blanc et emerald-400 en sombre.
VERSIONS = {
    "data-dz-logo.png": ("#111827", "#059669"),
    "data-dz-logo-clair.png": ("#FFFFFF", "#34D399"),
}


def police_logo(corps: int) -> ImageFont.FreeTypeFont:
    for chemin in POLICES:
        if chemin and Path(chemin).is_file():
            return ImageFont.truetype(chemin, corps, layout_engine=ImageFont.Layout.RAQM)
    raise SystemExit("Police Inter Bold introuvable : installez fonts-inter ou donnez son chemin dans POLICE_LOGO.")


class MiseEnPage:
    """Emblème + « data-dz », aux proportions de l'en-tête du site (emblème 36, texte 20, écart 10)."""

    MOT = "data-dz"

    def __init__(self, echelle: int = 12) -> None:
        self.hauteur_embleme, self.corps = 36 * echelle, 20 * echelle
        ecart, self.marge = 10 * echelle, 6 * echelle
        embleme = Image.open(EMBLEME).convert("RGBA")
        embleme = embleme.crop(embleme.getbbox())
        self.embleme = embleme.resize((round(self.hauteur_embleme * embleme.width / embleme.height), self.hauteur_embleme), Image.LANCZOS)
        self.police = police_logo(self.corps)
        interlettrage = -0.025 * self.corps  # tracking-tight
        # Position de chaque lettre : chasse du début du mot (crénage compris), moins l'interlettrage.
        self.positions = [self.police.getlength(self.MOT[:i]) + i * interlettrage for i in range(len(self.MOT) + 1)]
        largeur_texte = self.positions[-1] - interlettrage
        hauteur_texte = -self.police.getbbox("d", anchor="ls")[1]  # du haut du « d » à la ligne de base
        largeur = round(2 * self.marge + self.embleme.width + ecart + largeur_texte)
        self.taille = (largeur + largeur % 2, self.hauteur_embleme + 2 * self.marge)  # pair pour les vidéos
        self.gauche = self.marge + self.embleme.width + ecart
        self.base = self.marge + (self.hauteur_embleme + hauteur_texte) / 2

    def image(self, encre: str, vert: str, instant: float | None = None) -> Image.Image:
        """Le logo, fixe (instant None) ou à un instant de l'animation (en secondes)."""
        image = Image.new("RGBA", self.taille, (0, 0, 0, 0))
        t = DUREE_ANIMATION if instant is None else instant
        # 1. L'emblème surgit au centre en tournant, 2. il glisse à sa place, 3. les lettres montent une à une.
        apparition = sortie_rebond(bornee(t / 0.7))
        rotation = -90 * (1 - sortie_cubique(bornee(t / 0.7)))
        glissement = entree_sortie(bornee((t - 0.8) / 0.6))
        x_final, x_centre = self.marge, (self.taille[0] - self.embleme.width) / 2
        x = x_centre + (x_final - x_centre) * glissement
        if apparition > 0:
            cote = max(1, round(self.hauteur_embleme * apparition))
            embleme = self.embleme.resize((cote, cote), Image.LANCZOS).rotate(rotation, Image.BICUBIC, expand=True)
            if t < 0.3:
                embleme.putalpha(embleme.getchannel("A").point(lambda a: round(a * t / 0.3)))
            cx, cy = x + self.embleme.width / 2, self.taille[1] / 2
            image.alpha_composite(embleme, (round(cx - embleme.width / 2), round(cy - embleme.height / 2)))
        for i, lettre in enumerate(self.MOT):
            avance = sortie_cubique(bornee((t - 1.15 - 0.07 * i) / 0.45))
            if avance <= 0:
                continue
            calque = Image.new("RGBA", self.taille, (0, 0, 0, 0))
            couleur = ImageColor.getrgb(encre if i < 4 else vert) + (round(255 * avance),)
            decalage = 0.35 * self.corps * (1 - avance)
            ImageDraw.Draw(calque).text((self.gauche + self.positions[i], self.base + decalage), lettre, font=self.police, fill=couleur, anchor="ls")
            image.alpha_composite(calque)
        return image


DUREE_ANIMATION, IMAGES_PAR_SECONDE, FIN_FIXE = 2.4, 30, 1.1  # mouvement, puis logo immobile


def bornee(x: float) -> float:
    return min(1.0, max(0.0, x))


def sortie_cubique(x: float) -> float:
    return 1 - (1 - x) ** 3


def entree_sortie(x: float) -> float:
    return 4 * x**3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


def sortie_rebond(x: float) -> float:
    """Léger dépassement puis retour (easeOutBack)."""
    c = 1.4
    return 0.0 if x <= 0 else 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2


def animer_logo(mise_en_page: MiseEnPage, encre: str, vert: str, cible: str) -> list[Path]:
    """Vidéos à fond transparent : WebM (VP9, web et réseaux) et MOV (ProRes 4444, logiciels de montage)."""
    if not shutil.which("ffmpeg"):
        raise SystemExit("ffmpeg introuvable : il sert aux animations du logo (apt install ffmpeg).")
    nombre = round((DUREE_ANIMATION + FIN_FIXE) * IMAGES_PAR_SECONDE)
    with tempfile.TemporaryDirectory() as dossier:
        for n in range(nombre):
            mise_en_page.image(encre, vert, n / IMAGES_PAR_SECONDE).save(f"{dossier}/{n:04d}.png")
        entree = ["ffmpeg", "-loglevel", "error", "-y", "-framerate", str(IMAGES_PAR_SECONDE), "-i", f"{dossier}/%04d.png"]
        webm, mov = SORTIE / f"{cible}.webm", SORTIE / f"{cible}.mov"
        subprocess.run([*entree, "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "28", "-auto-alt-ref", "0", "-row-mt", "1", str(webm)], check=True)
        subprocess.run([*entree, "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-vendor", "apl0", "-qscale:v", "9", str(mov)], check=True)
    return [webm, mov]


def ranger_archive() -> int:
    """Range tout le dossier dans data-dz-kit-media.zip ; rend le nombre de fichiers du kit."""
    cible = SORTIE / "data-dz-kit-media.zip"
    fichiers = sorted(p for p in SORTIE.iterdir() if p.is_file() and p != cible)
    with zipfile.ZipFile(cible, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("data-dz-kit-media/LISEZMOI.txt", LISEZMOI)
        for fichier in fichiers:
            if fichier.suffix != ".mov":  # ProRes trop lourd pour le zip : téléchargé à part sur la page
                archive.write(fichier, f"data-dz-kit-media/{fichier.name}")
    return len(fichiers)


def main() -> None:
    if SORTIE.exists():
        shutil.rmtree(SORTIE)
    SORTIE.mkdir(parents=True)
    for nom, source in COPIES.items():
        shutil.copyfile(RACINE / source, SORTIE / nom)
    mise_en_page = MiseEnPage()
    for nom, (encre, vert) in VERSIONS.items():
        mise_en_page.image(encre, vert).save(SORTIE / nom, optimize=True)
        animer_logo(mise_en_page, encre, vert, nom.removesuffix(".png") + "-anime")
    for nom, source in MASCOTTE.items():
        Image.open(RACINE / source).convert("RGBA").save(SORTIE / nom, optimize=True)

    nombre = ranger_archive()
    print(f"{nombre} fichiers et data-dz-kit-media.zip dans {SORTIE.relative_to(RACINE)}")


if __name__ == "__main__":
    main()

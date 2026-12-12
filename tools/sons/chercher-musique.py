# Outil temporaire : télécharge des musiques libres (OpenGameArt) et les convertit en MP3 légers
# dans tools/sons/musiques-candidates/ pour qu'on les écoute. Lancé seulement par GitHub Actions.
import json, os, re, subprocess, time, urllib.request

UA = {"User-Agent": "foliii-sons/1.2 (https://github.com/trobim/foliii; jeu libre)"}
OUT = "tools/sons/musiques-candidates"
os.makedirs(OUT, exist_ok=True)
MORCEAUX = [
    ("calme", "https://opengameart.org/content/calm-track", "calm_track-loop.ogg", "pmiller", "CC0"),
    ("cidre", "https://opengameart.org/content/apple-cider", "apple_cider.ogg", "Zane Little Music", "CC0"),
    ("village-neige", "https://opengameart.org/content/snowy-village", "snowy_village.ogg", "Louswan", "CC-BY 3.0"),
    ("plaines", "https://opengameart.org/content/sunset-plains", "sunset_plains.wav", "Yoiyami", "CC0"),
]

def get(url):
    time.sleep(1)
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()

index = []
for nom, page, fichier, auteur, licence in MORCEAUX:
    try:
        html = get(page).decode("utf-8", "replace")
        m = re.search(r'href="([^"]*' + re.escape(fichier) + r')"', html)
        if not m:
            print("lien introuvable", nom)
            continue
        url = m.group(1)
        if url.startswith("/"):
            url = "https://opengameart.org" + url
        src = f"/tmp/{fichier}"
        open(src, "wb").write(get(url))
        dst = os.path.join(OUT, f"{nom}.mp3")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-ac", "1", "-ar", "44100",
                        "-b:a", "56k", dst], check=True)
        duree = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                                "csv=p=0", dst], capture_output=True, text=True).stdout.strip()
        index.append({"nom": nom, "source": page, "fichier": fichier, "auteur": auteur,
                      "licence": licence, "duree": duree, "taille": os.path.getsize(dst)})
        print(nom, duree, os.path.getsize(dst), flush=True)
    except Exception as e:
        print("erreur", nom, e, flush=True)
json.dump(index, open(os.path.join(OUT, "index.json"), "w"), ensure_ascii=False, indent=1)

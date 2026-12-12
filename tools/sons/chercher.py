# Cherche des enregistrements libres (CC0 / domaine public) sur Freesound et Wikimedia Commons,
# et les dépose dans tools/sons/candidats/<theme>/ avec leur source et leur licence.
# Lancé seulement par GitHub Actions (le conteneur des agents ne joint pas ces sites).
# Outil temporaire : candidats et outil sont retirés une fois les sons choisis.
import json, os, re, subprocess, time, urllib.error, urllib.parse, urllib.request

UA = {"User-Agent": "foliii-sons/1.1 (https://github.com/trobim/foliii; jeu libre, quelques fichiers seulement)"}
OUT = "tools/sons/candidats"
PAR_THEME = 4
FIN = time.time() + 11 * 60  # on s'arrête à temps et on garde ce qu'on a

THEMES = {
    "manger": ["guinea pig eating", "rabbit eating", "hamster eating", "chewing carrot", "munching lettuce"],
    "boire": ["water bottle drinking pet", "drinking water small animal"],
    "balai": ["broom sweep", "sweeping straw", "brushing hay"],
    "poser": ["wooden block put down", "wood tap soft", "place wooden toy"],
    "soulever": ["soft pop", "bubble pop soft", "cork pop small"],
    "pieces": ["coin drop", "coins jingle small", "cash register coin"],
    "bravo": ["marimba success", "xylophone jingle", "kalimba"],
    "ambiance": ["meadow birds ambience", "countryside morning birds", "gentle wind grass", "farm ambience calm"],
}

def get(url, essais=2):
    for n in range(essais):
        try:
            time.sleep(1.5)  # poli avec les serveurs
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20).read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or n == essais - 1:
                raise
            time.sleep(10)

def convertir(src, dst, secondes):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-t", str(secondes), "-ac", "1",
                    "-ar", "22050", "-b:a", "48k", dst], check=True)

index = {}
for theme, requetes in THEMES.items():
    dossier = os.path.join(OUT, theme)
    os.makedirs(dossier, exist_ok=True)
    trouves = []
    vus = set()
    duree = 30 if theme == "ambiance" else 8
    for q in requetes:
        if len(trouves) >= PAR_THEME or time.time() > FIN:
            break
        u = "https://freesound.org/search/?" + urllib.parse.urlencode(
            {"q": q, "f": 'license:"Creative Commons 0"', "s": "Rating highest first"})
        try:
            html = get(u).decode("utf-8", "replace")
        except Exception as e:
            print("freesound", q, e)
            continue
        for m in re.finditer(r'https://cdn\.freesound\.org/previews/\d+/(\d+)_\d+-(?:hq|lq)\.mp3', html):
            sid = m.group(1)
            apercu = m.group(0).replace("-lq.mp3", "-hq.mp3")
            if sid in vus or len(trouves) >= PAR_THEME or time.time() > FIN:
                continue
            vus.add(sid)
            mt = re.search(r'/people/([^/"]+)/sounds/' + sid + r'/"[^>]*>\s*([^<]*?)\s*<', html)
            try:
                # Vérifie la licence sur la page du son (CC0 seulement).
                page = get(f"https://freesound.org/s/{sid}/").decode("utf-8", "replace")
                if "publicdomain/zero" not in page:
                    print("pas CC0", sid)
                    continue
                src = f"/tmp/{sid}.mp3"
                open(src, "wb").write(get(apercu))
                nom = f"freesound-{sid}.mp3"
                convertir(src, os.path.join(dossier, nom), duree)
                trouves.append({"fichier": f"{theme}/{nom}", "source": f"https://freesound.org/s/{sid}/",
                                "titre": mt.group(2) if mt else "", "auteur": mt.group(1) if mt else "",
                                "licence": "CC0", "requete": q})
            except Exception as e:
                print("freesound fichier", sid, e)
    # Wikimedia Commons, pour les cochons d'Inde seulement (peu d'autres sons utiles).
    COMMONS = {
        "cochon-couic": ["guinea pig", "Cavia porcellus", "Meerschweinchen", "Porquinho"],
        "manger": ["guinea pig eating", "rabbit eating", "chewing"],
        "balai": ["broom sweeping"],
        "pieces": ["coins sound"],
        "ambiance": ["birds meadow", "birdsong morning"],
    }
    if False and theme in COMMONS:
        for q in COMMONS[theme]:
            u = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
                "action": "query", "generator": "search", "gsrsearch": q + " filetype:audio",
                "gsrnamespace": 6, "gsrlimit": 20, "prop": "imageinfo",
                "iiprop": "url|size|extmetadata", "format": "json"})
            try:
                pages = json.loads(get(u)).get("query", {}).get("pages", {}).values()
            except Exception as e:
                print("commons", q, e)
                continue
            for p in pages:
                ii = p["imageinfo"][0]
                lic = ii.get("extmetadata", {}).get("LicenseShortName", {}).get("value", "")
                if ii["size"] > 20_000_000 or ii["url"] in vus or "NC" in lic or len(trouves) >= 14:
                    continue
                vus.add(ii["url"])
                try:
                    src = f"/tmp/c{p['pageid']}"
                    open(src, "wb").write(get(ii["url"]))
                    nom = f"commons-{p['pageid']}.mp3"
                    convertir(src, os.path.join(dossier, nom), 20)
                    auteur = re.sub("<[^>]+>", "", ii.get("extmetadata", {}).get("Artist", {}).get("value", ""))
                    trouves.append({"fichier": f"{theme}/{nom}", "source": ii.get("descriptionurl"),
                                    "titre": p["title"], "auteur": auteur.strip(), "licence": lic})
                except Exception as e:
                    print("commons fichier", p["title"], e)
    index[theme] = trouves
    print(theme, len(trouves), flush=True)
    json.dump(index, open(os.path.join(OUT, "index-freesound.json"), "w"), ensure_ascii=False, indent=1)

json.dump(index, open(os.path.join(OUT, "index-freesound.json"), "w"), ensure_ascii=False, indent=1)

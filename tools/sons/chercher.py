# Cherche des enregistrements libres (CC0 / domaine public) sur Freesound et Wikimedia Commons,
# et les dépose dans tools/sons/candidats/<theme>/ avec leur source et leur licence.
# Lancé seulement par GitHub Actions (le conteneur des agents ne joint pas ces sites).
# Outil temporaire : candidats et outil sont retirés une fois les sons choisis.
import json, os, re, subprocess, urllib.parse, urllib.request

UA = {"User-Agent": "foliii-sons/1.0 (jeu libre)"}
OUT = "tools/sons/candidats"
PAR_THEME = 8

THEMES = {
    "cochon-couic": ["guinea pig wheek", "guinea pig squeak", "guinea pig", "cavia"],
    "cochon-ronron": ["guinea pig purr", "guinea pig rumble", "guinea pig chut"],
    "manger": ["guinea pig eating", "rabbit eating", "hamster eating", "chewing carrot", "munching lettuce"],
    "boire": ["water bottle drinking pet", "drinking water small animal"],
    "balai": ["broom sweep", "sweeping straw", "brushing hay"],
    "poser": ["wooden block put down", "wood tap soft", "place wooden toy"],
    "soulever": ["soft pop", "bubble pop soft", "cork pop small"],
    "pieces": ["coin drop", "coins jingle small", "cash register coin"],
    "bravo": ["marimba success", "xylophone jingle", "kalimba"],
    "ambiance": ["meadow birds ambience", "countryside morning birds", "gentle wind grass", "farm ambience calm"],
}

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()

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
        if len(trouves) >= PAR_THEME:
            break
        u = "https://freesound.org/search/?" + urllib.parse.urlencode(
            {"q": q, "f": 'license:"Creative Commons 0"', "s": "Rating highest first"})
        try:
            html = get(u).decode("utf-8", "replace")
        except Exception as e:
            print("freesound", q, e)
            continue
        for m in re.finditer(r'https://cdn\.freesound\.org/previews/\d+/(\d+)_\d+-hq\.mp3', html):
            sid = m.group(1)
            if sid in vus or len(trouves) >= PAR_THEME:
                continue
            vus.add(sid)
            mt = re.search(r'/people/([^/"]+)/sounds/' + sid + r'/"[^>]*>\s*([^<]*?)\s*<', html)
            try:
                src = f"/tmp/{sid}.mp3"
                open(src, "wb").write(get(m.group(0)))
                nom = f"freesound-{sid}.mp3"
                convertir(src, os.path.join(dossier, nom), duree)
                trouves.append({"fichier": f"{theme}/{nom}", "source": f"https://freesound.org/s/{sid}/",
                                "titre": mt.group(2) if mt else "", "auteur": mt.group(1) if mt else "",
                                "licence": "CC0", "requete": q})
            except Exception as e:
                print("freesound fichier", sid, e)
    # Wikimedia Commons, pour les cochons d'Inde seulement (peu d'autres sons utiles).
    if theme.startswith("cochon"):
        for q in ["guinea pig", "Cavia porcellus", "Meerschweinchen"]:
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
                if ii["size"] > 20_000_000 or ii["url"] in vus:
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
    print(theme, len(trouves))

json.dump(index, open(os.path.join(OUT, "index.json"), "w"), ensure_ascii=False, indent=1)

/**
 * Toujours la dernière version (demande de Fabio, 25 décembre 2026). Une application posée sur
 * l'écran d'accueil reste souvent ouverte en arrière-plan : au retour, elle montrerait l'ancien jeu.
 * Chaque page relit donc sa propre adresse, à l'ouverture et au retour, et se recharge si le code a
 * changé, mais seulement quand le jeu dit que rien ne se perd.
 *
 * Pas de numéro de version à tenir : Vite met une empreinte dans le nom de chaque fichier, la page
 * publiée ne cite plus les mêmes fichiers dès que quelque chose change.
 */

/** Arrivée sur un écran calme : pas plus d'une question au serveur par minute. */
const REPOS_MS = 60_000;
/** Réseau lent : on renonce, le jeu ouvert marche très bien. */
const PATIENCE_MS = 8000;
/** Au plus ce temps pour finir d'envoyer la partie avant de recharger. */
const ENVOI_MS = 3000;
/** La même version n'est redemandée qu'après ce délai : jamais de rechargement en boucle. */
const ENCORE_MS = 10 * 60_000;
const CLE = 'foliii.version';

/** Les fichiers de code et de style (à empreinte) que cite une page. */
export function fichiersDe(html: string): string[] {
  const balises = html.match(/<(?:script|link)\b[^>]*>/g) ?? [];
  return balises
    .filter((b) => /\btype="module"|\brel="stylesheet"/.test(b))
    .flatMap((b) => /\b(?:src|href)="([^"]*\/assets\/[^"]+)"/.exec(b)?.[1] ?? [])
    .sort();
}

/** Recharger pour cette version ? Non si on vient de le faire (vieille page rendue par un cache). */
export function dejaTente(note: string | null, version: string, maintenant: number): boolean {
  const [quand, quoi] = note?.split('|') ?? [];
  return quoi === version && maintenant - Number(quand) < ENCORE_MS;
}

interface Options {
  /** Rien à perdre en ce moment : pas de niveau en cours, pas de texte commencé. */
  calme: () => boolean;
  /** Une notification touchée peut changer de fenêtre ou de jeu (sinon : `calme`). */
  libre?: () => boolean;
  /** Dernier envoi avant de recharger (la partie est déjà gardée sur l'appareil). */
  avant?: () => Promise<unknown>;
}

/**
 * Surveille la version de la page. Rend `arrivee`, à appeler en revenant sur un écran calme (carte,
 * titre) : le jeu y rattrape une version sortie pendant un niveau.
 */
export function garderAJour({ calme, avant, libre = calme }: Options): {
  arrivee: () => void;
  fin: () => void;
} {
  let derniere = -Infinity;
  let enCours = false;
  // Un autocollant ne se fête qu'une fois : on ne recharge pas sous sa fenêtre.
  const tranquille = (): boolean => calme() && !document.getElementById('nouvel-autocollant');

  const verifier = async (): Promise<void> => {
    if (enCours || !tranquille()) return;
    enCours = true;
    derniere = Date.now();
    try {
      const reponse = await fetch(location.pathname, {
        cache: 'no-store',
        signal: AbortSignal.timeout(PATIENCE_MS),
      });
      if (!reponse.ok) return;
      const fichiers = fichiersDe(await reponse.text());
      const ici = new Set(fichiersDe(document.documentElement.outerHTML));
      // Aucun fichier cité : ce n'est pas notre page (portail Wi-Fi), ou on développe.
      if (fichiers.every((f) => ici.has(f))) return;
      const version = fichiers.join(' ');
      if (dejaTente(sessionStorage.getItem(CLE), version, Date.now())) return;
      // Envoi trop long : couper une réponse en route pourrait faire perdre la suite. On reste.
      const parti = await Promise.race([
        Promise.resolve(avant?.()).then(
          () => true,
          () => true,
        ),
        new Promise<false>((fini) => setTimeout(() => fini(false), ENVOI_MS)),
      ]);
      // Le joueur a aussi pu lancer un niveau pendant l'attente : ce sera pour la prochaine fois.
      if (!parti || !tranquille()) return;
      sessionStorage.setItem(CLE, `${Date.now()}|${version}`);
      location.reload();
    } catch {
      // Pas de réseau, ou stockage refusé : on garde le jeu ouvert.
    } finally {
      enCours = false;
    }
  };

  const retour = (): void => {
    if (document.visibilityState === 'visible') void verifier();
  };
  // Une notification touchée (sw.js) : on y va, sauf au milieu d'un niveau, où rien ne se perd.
  const aller = (e: MessageEvent): void => {
    const { type, adresse } = (e.data ?? {}) as { type?: unknown; adresse?: unknown };
    if (type === 'aller' && typeof adresse === 'string' && libre()) location.assign(adresse);
  };
  const sw = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
  sw?.addEventListener('message', aller);
  sw?.startMessages();
  document.addEventListener('visibilitychange', retour);
  void verifier();
  return {
    arrivee: () => {
      if (Date.now() - derniere > REPOS_MS) void verifier();
    },
    fin: () => {
      sw?.removeEventListener('message', aller);
      document.removeEventListener('visibilitychange', retour);
    },
  };
}

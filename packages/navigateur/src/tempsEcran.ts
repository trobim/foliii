/** Ce que l'enfant voit des limites de ses parents, pareil dans tous les jeux (voir temps.ts). */
import { PARENTS, TEXTES_TEMPS as T } from '@foliii/content/parents';
import { LOCALES, langue, remplir } from '@foliii/langues';
import type { JeuCompte } from '@foliii/protocol';
import { adresseAvatar } from './avatar';
import { avatarDuJoueur } from './compte';
import { stockage } from './stockage';
import { Chrono, DELAIS, serveurTemps, type Reste, type ServeurTemps } from './temps';
import './temps.css';

const TIC_MS = 1000;
const ENVOI_MS = 60_000;
/** Fenêtre ouverte : la réponse des parents doit se voir vite. */
const REPONSE_MS = 10_000;
/** Le mot « encore 5 minutes » reste ce temps. */
const MOT_MS = 8000;
/** On attend les limites du jour avant de fermer un jeu à peine ouvert, au plus ce temps. */
const PREMIER_MS = 2000;

interface Options {
  /** Le jeu ouvert ; `null` : la page des jeux, où rien n'est compté. */
  jeu: JeuCompte | null;
  /** Rien n'est en cours : la fenêtre de fin peut s'ouvrir. */
  calme: () => boolean;
  /** Arrête le niveau en cours : la fenêtre de fin va s'ouvrir par-dessus. */
  pause?: () => void;
  serveur?: ServeurTemps;
}

export interface SuiviTemps {
  /**
   * À appeler avant d'ouvrir un niveau. Vrai : le temps est fini, on n'ouvre pas ; `retour` remet la
   * carte du jeu, et l'enfant voit la fenêtre de fin par-dessus.
   */
  fini: (retour?: () => void) => boolean;
  /** Ses parents ont un code, à taper dans le menu. */
  aCode: () => boolean;
  arreter: () => void;
}

function element<K extends keyof HTMLElementTagNameMap>(
  nom: K,
  texte = '',
  classe = '',
): HTMLElementTagNameMap[K] {
  const e = document.createElement(nom);
  e.textContent = texte;
  e.className = classe;
  return e;
}

export function suivreTemps({
  jeu,
  calme,
  pause,
  serveur = serveurTemps(stockage, (...a) => fetch(...a)),
}: Options): SuiviTemps {
  const chrono = new Chrono(stockage, serveur);
  if (!chrono.compte) return { fini: () => false, aCode: () => false, arreter: () => undefined };

  let dernierTic = performance.now();
  let dernierGeste = performance.now();
  let dernierEnvoi = -Infinity;
  let pret = false;
  let prevenu = false;
  /** Quand le temps s'est fini pendant ce niveau. */
  let depuisFin: number | null = null;
  let demande: 'non' | 'attend' | 'panne' | 'refus' = 'non';

  const mot = element('p', '', 'temps-mot');
  mot.setAttribute('role', 'status');
  mot.hidden = true;
  const fenetre = element('dialog', '', 'temps-fin');
  if (jeu) mot.dataset.jeu = fenetre.dataset.jeu = jeu;
  const titre = element('h2');
  titre.id = 'temps-fin-titre';
  fenetre.setAttribute('aria-labelledby', titre.id);
  const image = element('img');
  image.src = adresseAvatar(avatarDuJoueur(stockage) ?? 'feutrine-popcorn');
  image.alt = '';
  const texte = element('p');
  const reponse = element('p', '', 'temps-reponse');
  reponse.setAttribute('role', 'status');
  const ok = element('button', T.ok, 'temps-ok');
  const plus = element('button', T.demander, 'temps-plus');
  ok.type = plus.type = 'button';
  fenetre.append(titre, image, texte, reponse, ok, plus);
  document.body.append(mot, fenetre);

  const envoyer = async (): Promise<void> => {
    dernierEnvoi = performance.now();
    const attendait = demande === 'attend';
    await chrono.synchroniser();
    if (attendait && chrono.regles && !chrono.regles.demande) demande = 'refus';
    if (fenetre.open) dessiner(chrono.reste());
  };
  function dessiner({ ms, cause }: Reste): void {
    if (ms > 0) {
      demande = 'non';
      fenetre.close();
      return;
    }
    const nuit = cause === 'calme';
    const heure = new Date();
    heure.setHours(chrono.regles?.calme?.fin ?? PARENTS.calme.fin, 0);
    titre.textContent = nuit ? T.titreCalme : T.titre;
    texte.textContent = nuit
      ? remplir(T.gardeCalme, {
          heure: heure.toLocaleTimeString(LOCALES[langue()], {
            hour: 'numeric',
            minute: '2-digit',
          }),
        })
      : T.garde;
    reponse.textContent = { non: '', attend: T.demande, panne: T.internet, refus: T.refus }[
      demande
    ];
    plus.hidden = demande === 'attend' || demande === 'refus';
  }
  function montrerFin(reste: Reste): void {
    cacherMot();
    depuisFin = null;
    if (demande === 'non' && chrono.regles?.demande) demande = 'attend';
    dessiner(reste);
    if (fenetre.open) return;
    fenetre.showModal();
    ok.focus();
    // Des minutes viennent peut-être d'être données.
    void envoyer();
  }
  let minuteurMot: ReturnType<typeof setTimeout> | undefined;
  function cacherMot(): void {
    clearTimeout(minuteurMot);
    mot.hidden = true;
  }
  /** `ms` négatif : le temps vient de se finir pendant un niveau, qu'on laisse finir. */
  function prevenir(ms: number): void {
    const popcorn = element('img');
    popcorn.src = adresseAvatar('feutrine-popcorn');
    popcorn.alt = '';
    const mots = element('span');
    mots.append(element('b', ms > 0 ? remplir(T.bientot, { n: Math.ceil(ms / 60_000) }) : T.titre));
    // À la ferme, il n'y a pas de niveau à finir.
    if (jeu !== 'farm') mots.append(element('span', T.finirNiveau));
    mot.replaceChildren(popcorn, mots);
    mot.hidden = false;
    // Au-dessus de tout, même d'une fenêtre du jeu.
    if ('popover' in mot) {
      mot.popover = 'manual';
      mot.showPopover();
    }
    clearTimeout(minuteurMot);
    minuteurMot = setTimeout(cacherMot, MOT_MS);
  }

  const partir = (): void => {
    if (jeu) location.assign('/');
    else fenetre.close();
  };
  ok.addEventListener('click', partir);
  fenetre.addEventListener('cancel', (e) => {
    e.preventDefault();
    partir();
  });
  // Les touches du jeu ne passent pas par la fenêtre.
  fenetre.addEventListener('keydown', (e) => e.stopPropagation());
  plus.addEventListener('click', () => {
    plus.disabled = true;
    void chrono.demander().then((parti) => {
      plus.disabled = false;
      demande = parti ? 'attend' : 'panne';
      dessiner(chrono.reste());
    });
  });

  /** Le jeu se charge encore : son cadeau et ses nouveautés passent d'abord. */
  const charge = () =>
    document.querySelector('#chargement:not([hidden]), .chargement:not([hidden])');
  /** Une manette ne touche pas l'écran, mais elle joue. */
  const manette = () =>
    (navigator.getGamepads?.() ?? []).some(
      (m) => m && (m.buttons.some((b) => b.pressed) || m.axes.some((a) => Math.abs(a) > 0.4)),
    );

  const tic = (): void => {
    const t = performance.now();
    // Un appareil endormi ne joue pas : jamais plus que le temps d'un tic en retard.
    const passe = Math.min(t - dernierTic, 5 * TIC_MS);
    dernierTic = t;
    if (document.hidden) return;
    if (manette()) dernierGeste = t;
    if (jeu && !fenetre.open && t - dernierGeste < DELAIS.inactif) chrono.ajouter(jeu, passe);
    if (t - dernierEnvoi > (fenetre.open ? REPONSE_MS : ENVOI_MS)) void envoyer();
    const reste = chrono.reste();
    if (reste.ms > DELAIS.prevenir) prevenu = false;
    if (reste.ms > 0) {
      depuisFin = null;
      if (fenetre.open) dessiner(reste);
      if (jeu && reste.ms <= DELAIS.prevenir && !prevenu) {
        prevenu = true;
        prevenir(reste.ms);
      }
      return;
    }
    if (!jeu || !pret || fenetre.open || charge()) return;
    if (calme()) {
      montrerFin(reste);
      return;
    }
    // Une limite mise à l'instant arrive aussi ici : le niveau a toujours le temps de se finir.
    if (depuisFin === null) {
      depuisFin = t;
      prevenir(reste.ms);
    } else if (t - depuisFin > DELAIS.finir) {
      pause?.();
      montrerFin(reste);
    }
  };
  const geste = (): void => {
    dernierGeste = performance.now();
  };
  const visible = (): void => {
    dernierTic = performance.now();
    geste();
    void envoyer();
  };
  const gestes = ['pointerdown', 'pointermove', 'keydown'] as const;
  for (const g of gestes) addEventListener(g, geste, { capture: true, passive: true });
  document.addEventListener('visibilitychange', visible);
  const horloge = setInterval(tic, TIC_MS);
  void Promise.race([envoyer(), new Promise((fait) => setTimeout(fait, PREMIER_MS))]).then(() => {
    pret = true;
  });

  return {
    fini: (retour) => {
      const reste = chrono.reste();
      if (reste.ms > 0) return false;
      retour?.();
      montrerFin(reste);
      return true;
    },
    aCode: () => chrono.regles?.code ?? false,
    arreter: () => {
      clearInterval(horloge);
      clearTimeout(minuteurMot);
      for (const g of gestes) removeEventListener(g, geste, { capture: true });
      document.removeEventListener('visibilitychange', visible);
      mot.remove();
      fenetre.remove();
    },
  };
}

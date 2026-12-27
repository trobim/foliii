/** Ce que l'enfant voit des limites de ses parents, pareil dans tous les jeux (voir temps.ts). */
import { PARENTS, TEXTES_TEMPS as T } from '@foliii/content/parents';
import { LOCALES, langue, remplir } from '@foliii/langues';
import type { JeuCompte } from '@foliii/protocol';
import { adresseAvatar } from './avatar';
import type { Stockage } from './compte';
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
  stockage?: Stockage;
  serveur?: ServeurTemps;
}

export interface SuiviTemps {
  /** À appeler avant d'ouvrir un niveau. Vrai : le temps est fini, l'enfant le voit, on n'ouvre pas. */
  fini: () => boolean;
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

export function suivreTemps({ jeu, calme, stockage, serveur }: Options): SuiviTemps {
  const chrono = new Chrono(
    stockage ?? localStorage,
    serveur ?? serveurTemps(stockage ?? localStorage, (...a) => fetch(...a)),
  );
  if (!chrono.compte) return { fini: () => false, arreter: () => undefined };

  let dernierTic = performance.now();
  let dernierGeste = performance.now();
  let dernierEnvoi = -Infinity;
  let pret = false;
  let prevenu = false;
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
  image.src = adresseAvatar('feutrine-popcorn');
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
    await chrono.synchroniser();
    if (demande === 'attend' && chrono.regles && !chrono.regles.demande) demande = 'refus';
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
          heure: heure.toLocaleTimeString(LOCALES[langue()], { hour: 'numeric', minute: '2-digit' }),
        })
      : T.garde;
    reponse.textContent = { non: '', attend: T.demande, panne: T.internet, refus: T.refus }[
      demande
    ];
    plus.hidden = demande === 'attend' || demande === 'refus';
  }
  function montrerFin(reste: Reste): void {
    cacherMot();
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
  function prevenir(ms: number): void {
    mot.replaceChildren(
      element('b', remplir(T.bientot, { n: Math.ceil(ms / 60_000) })),
      ...(jeu === 'farm' ? [] : [element('span', T.finirNiveau)]),
    );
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

  const tic = (): void => {
    const t = performance.now();
    // Un appareil endormi ne joue pas : jamais plus que le temps d'un tic en retard.
    const passe = Math.min(t - dernierTic, 5 * TIC_MS);
    dernierTic = t;
    if (document.hidden) return;
    if (jeu && !fenetre.open && t - dernierGeste < DELAIS.inactif) chrono.ajouter(jeu, passe);
    if (t - dernierEnvoi > (fenetre.open ? REPONSE_MS : ENVOI_MS)) void envoyer();
    const reste = chrono.reste();
    if (reste.ms > DELAIS.prevenir) prevenu = false;
    if (reste.ms > 0) {
      if (fenetre.open) dessiner(reste);
      if (jeu && reste.ms <= DELAIS.prevenir && !prevenu) {
        prevenu = true;
        prevenir(reste.ms);
      }
    } else if (jeu && pret && !fenetre.open && (calme() || reste.ms <= -DELAIS.finir)) {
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
    fini: () => {
      const reste = chrono.reste();
      if (reste.ms > 0) return false;
      montrerFin(reste);
      return true;
    },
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

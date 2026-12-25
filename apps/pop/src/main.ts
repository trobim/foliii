import '@fontsource-variable/nunito';
import './style.css';
import { Carte } from './ecrans/carte';
import { adresse, charger } from './images';
import { Scene } from './jeu/scene';
import {
  coupsEnPlus,
  creerNiveau,
  grainesGagnees,
  noter,
  pointsDe,
  type Niveau,
  type Partie,
} from './regles';
import { garder, lireProgression } from './sauvegarde';
import { Sons } from './sons';
import { NOUVEAUTES, VICTOIRES } from './textes';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
/** Essais : ?niveau=27 ouvre ce niveau tout de suite, sans rien sauvegarder ; &robot le joue. */
const adresseEssai = new URLSearchParams(location.search);
const essai = Math.trunc(Math.max(0, Number(adresseEssai.get('niveau')))) || null;

const nombre = new Intl.NumberFormat('fr-FR');
const sons = new Sons();
const fenetre = $<HTMLDialogElement>('#fenetre');
const ecrans = ['chargement', 'carte', 'jeu'] as const;
let progression = lireProgression();
let niveau: Niveau | null = null;

const [images] = await Promise.all([charger(), document.fonts.load("900 20px 'Nunito Variable'")]);

function montrer(ecran: (typeof ecrans)[number]): void {
  for (const e of ecrans) $(`#${e}`).hidden = e !== ecran;
  document.documentElement.dataset.ecran = ecran;
}

const scene = new Scene($<HTMLCanvasElement>('#toile'), images, sons, {
  compteurs({ coups, gel }) {
    const p = $('#coups');
    p.classList.toggle('gel', gel > 0);
    p.classList.toggle('peu', gel === 0 && coups <= 5);
    p.innerHTML = `<b>${gel > 0 ? gel : coups}</b> ${gel > 0 ? 'gratuits' : coups > 1 ? 'coups' : 'coup'}`;
  },
  fini,
});
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const reglerCalme = (): void => void (scene.calme = calme.matches);
reglerCalme();
calme.addEventListener('change', reglerCalme);

const carte = new Carte($('#chemin'), $('#etages'), lancer);
$('#fond').style.backgroundImage = `url("${adresse('jardin')}")`;

// --- Fenêtre : une seule à la fois, le jeu se fige derrière ---------------------------------------

type Bouton = { mot: string; fait: () => void; gros?: boolean };
let actions: Bouton[] = [];
/** `echap` : l'action quand on ferme avec Échap. */
let echap: () => void = fermer;

function ouvrir(html: string, boutons: Bouton[], quitter: () => void = fermer): void {
  actions = boutons;
  echap = quitter;
  scene.gele = true;
  fenetre.innerHTML = `${html}<div class="boutons">${boutons
    .map(
      (b, i) =>
        `<button type="button" class="${b.gros ? 'gros' : 'petit'}" data-i="${i}">${b.mot}</button>`,
    )
    .join('')}</div>`;
  if (!fenetre.open) fenetre.showModal();
  fenetre.querySelector<HTMLButtonElement>('.gros')?.focus();
}
function fermer(): void {
  if (fenetre.open) fenetre.close();
  scene.gele = false;
}
fenetre.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-i]');
  if (b) actions[Number(b.dataset.i)]?.fait();
});
fenetre.addEventListener('cancel', (e) => {
  e.preventDefault();
  echap();
});

const image = (nom: Parameters<typeof adresse>[0], classe = ''): string =>
  `<img src="${adresse(nom)}" alt="" class="${classe}" />`;

// --- Écrans ---------------------------------------------------------------------------------------

function voirCarte(): void {
  fermer();
  scene.fermer();
  niveau = null;
  $('#points').innerHTML =
    `${image('graine')}<b>${nombre.format(pointsDe(progression))}</b> points`;
  montrer('carte');
  carte.montrer(progression);
}

function lancer(numero: number): void {
  sons.reveiller();
  niveau = creerNiveau(numero);
  $('#titre-niveau').textContent = `Niveau ${numero}`;
  $('#jeu').dataset.monde = niveau.monde;
  montrer('jeu');
  scene.ouvrir(niveau, essai ? 0 : coupsEnPlus(progression, numero));
  expliquer(numero === progression.niveau || essai ? [...(NOUVEAUTES[numero] ?? [])] : []);
}
function expliquer(
  reste: { image: Parameters<typeof adresse>[0]; titre: string; texte: string }[],
): void {
  const n = reste.shift();
  if (!n) {
    fermer();
    $('#toile').focus({ preventScroll: true });
    return;
  }
  ouvrir(
    `${image(n.image, 'vedette')}<h2>${n.titre}</h2><p>${n.texte}</p>`,
    [{ mot: 'OK', gros: true, fait: () => expliquer(reste) }],
    () => expliquer(reste),
  );
}

function fini(partie: Partie): void {
  const numero = partie.niveau.numero;
  const record = progression.scores[numero - 1] ?? 0;
  if (!essai) {
    progression = noter(progression, partie);
    garder(progression);
  }
  const rejouer: Bouton = { mot: 'Rejouer', fait: () => lancer(numero) };
  const versCarte: Bouton = { mot: 'Carte', fait: voirCarte };
  if (partie.fin === 'gagne') {
    const g = grainesGagnees(partie);
    ouvrir(
      `<div class="moisson" role="img" aria-label="${g} sur 3">${[1, 2, 3]
        .map((k) => image('graine', k > g ? 'vide' : ''))
        .join('')}</div>
       <h2>${VICTOIRES[numero % VICTOIRES.length]}</h2>
       <p class="score">${nombre.format(partie.score)}</p>
       <p>${record > 0 && partie.score > record ? 'Nouveau record !' : 'points'}</p>`,
      [{ mot: 'Suivant', gros: true, fait: () => lancer(numero + 1) }, rejouer, versCarte],
      voirCarte,
    );
  } else {
    sons.perdu();
    const cadeau = coupsEnPlus(progression, numero);
    ouvrir(
      `${image(partie.convives.find((c) => c.tours > 0)?.qui ?? 'popcorn', 'vedette')}
       <h2>Encore faim !</h2>
       <p>${cadeau ? `Tiens, ${cadeau} coups en plus pour la prochaine.` : 'Il restait un petit creux.'}</p>`,
      [{ ...rejouer, gros: true }, versCarte],
      voirCarte,
    );
  }
}

/** Pause en jeu, et menu sur la carte : mêmes réglages, une seule sortie du jeu. */
function menu(): void {
  const oui = (b: boolean) => (b ? 'oui' : 'non');
  const reglage = (quoi: 'son' | 'musique', mot: string): Bouton => ({
    mot: `${mot} : ${oui(sons[quoi])}`,
    fait: () => {
      sons.basculer(quoi);
      sons.reveiller();
      menu();
    },
  });
  const enJeu = niveau !== null;
  ouvrir(`<h2>${enJeu ? 'Pause' : 'Menu'}</h2>`, [
    { mot: enJeu ? 'Reprendre' : 'Retour', gros: true, fait: fermer },
    reglage('son', 'Son'),
    reglage('musique', 'Musique'),
    ...(enJeu
      ? [
          { mot: 'Recommencer', fait: () => lancer(niveau!.numero) },
          { mot: 'Carte', fait: voirCarte },
        ]
      : [{ mot: 'Changer de jeu', fait: () => location.assign('/') }]),
  ]);
}

document.addEventListener('click', (e) => {
  const fait = (e.target as Element).closest<HTMLElement>('[data-fait]')?.dataset.fait;
  if (!fait) return;
  sons.reveiller();
  if (fait === 'jouer') lancer(progression.niveau);
  else menu();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && niveau && !fenetre.open) menu();
});

if (essai) {
  scene.robot = adresseEssai.has('robot');
  lancer(essai);
} else voirCarte();

// Les essais automatiques lisent l'état du plateau au lieu de deviner les images.
if (essai) Object.assign(window, { popcornPop: scene });

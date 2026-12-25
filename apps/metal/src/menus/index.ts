import { MEDAILLES_METAL, NIVEAUX_METAL } from '@foliii/protocol';
import type { MedailleMetal, NiveauMetal, PartieMetal } from '@foliii/protocol';
import type { Heros, Monde } from '../regles';
import { estOuvert, FORCES, LEGUMES_MEDAILLE, niveauActuel, NIVEAUX, scoreTotal } from '../regles';

/**
 * Le contenu des menus, en HTML. Tout vient du jeu (noms fixes, nombres) : aucun texte écrit par
 * un joueur n'arrive ici.
 */
const IMAGES = import.meta.glob<string>('./images/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const image = (nom: string): string => IMAGES[`./images/${nom}.webp`] ?? '';
const img = (nom: string, classe = ''): string =>
  `<img src="${image(nom)}" alt="" class="${classe}" />`;

export const NOMS: Record<Heros, string> = { popcorn: 'POPCORN', chocolat: 'CHOCOLAT' };
export const ARMES: Record<Heros, string> = {
  popcorn: 'Mitraillette à popcorn, double saut',
  chocolat: 'Lance-roquettes, encaisse tout',
};
const LIEUX: Record<NiveauMetal, string> = {
  potager: 'POTAGER',
  serre: 'SERRE',
  grotte: 'GROTTE',
  frigo: 'FRIGO',
  volcan: 'VOLCAN',
};
const MEDAILLES: Record<MedailleMetal, string> = {
  fini: 'Tank en purée',
  sansChute: 'Zéro chute',
  legumes: `${LEGUMES_MEDAILLE} légumes`,
};

const nombre = (n: number): string => n.toLocaleString('fr-CH').replace(/[^\d]/g, ' ');
/** 135 min → 2:15 */
const duree = (secondes: number): string => {
  const min = Math.floor(secondes / 60);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
};

export function htmlParties(liste: (PartieMetal | null)[], choisie: string | null): string {
  return liste
    .map((p, i) => {
      if (!p)
        return `<div class="fiche"><button class="cadre vide" type="button" data-fait="nouvelle"
          data-place="${i}"><span class="plus"></span>NOUVELLE</button></div>`;
      const niveau = niveauActuel(p);
      const rang = NIVEAUX_METAL.indexOf(niveau) + 1;
      return `<div class="fiche">
        <button class="cadre" type="button" data-partie="${p.id}" aria-pressed="${p.id === choisie}">
          ${img(`portrait-${p.heros}`, 'portrait')}
          <strong>${NOMS[p.heros]}</strong>
          ${img(`vue-${niveau}`, 'vue')}
          <span class="chiffres">
            <span aria-label="Niveau ${rang}">${img('drapeau')}${rang}</span>
            <span aria-label="Score ${scoreTotal(p)}">${img('etoile')}${nombre(scoreTotal(p))}</span>
            <span aria-label="Temps de jeu ${duree(p.joue)}">${img('horloge')}${duree(p.joue)}</span>
          </span>
        </button>
        <button class="petit poubelle" type="button" data-jeter="${p.id}"
          aria-label="Effacer la partie de ${NOMS[p.heros]}">${img('poubelle')}</button>
      </div>`;
    })
    .join('');
}

export function htmlHeros(choisi: Heros): string {
  const libres = (Object.keys(NOMS) as Heros[]).map(
    (h) => `<button class="cadre" type="button" data-heros="${h}" aria-pressed="${h === choisi}">
      ${img(`portrait-${h}`, 'portrait')}<strong>${NOMS[h]}</strong></button>`,
  );
  // Mimou et Poupi : une surprise pour plus tard.
  const surprises = [1, 2].map(
    (i) => `<div class="cadre ferme" role="img" aria-label="Héros mystère">
      ${img(`ombre-${i}`, 'portrait')}<strong>???</strong></div>`,
  );
  return [...libres, ...surprises].join('');
}

export function htmlForces(heros: Heros): string {
  const noms = { vie: 'Vie', vitesse: 'Vitesse', force: 'Force' } as const;
  return (Object.keys(noms) as (keyof typeof noms)[])
    .map((f) => {
      const n = FORCES[heros][f];
      const cases = [1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'pleine' : ''}"></i>`);
      return `<div><dt>${img(f)}<span class="cache">${noms[f]}</span></dt>
        <dd role="img" aria-label="${n} sur 5">${cases.join('')}</dd></div>`;
    })
    .join('');
}

const citrouilles = (gagnees: readonly MedailleMetal[]): string =>
  MEDAILLES_METAL.map((m) => img(gagnees.includes(m) ? 'citrouille' : 'citrouille-eteinte')).join(
    '',
  );

export function htmlNiveaux(partie: PartieMetal, choisi: NiveauMetal): string {
  return NIVEAUX_METAL.map((n) => {
    const ouvert = estOuvert(partie, n);
    const gagnees = partie.niveaux[n]?.medailles ?? [];
    const dedans = ouvert && n === choisi ? img(`tete-${partie.heros}`, 'tete') : '';
    return `<button class="niveau ${n}" type="button" data-niveau="${n}"
        aria-pressed="${n === choisi}" ${ouvert ? '' : 'disabled'}>
      <span class="rond">${ouvert ? dedans : img('cadenas', 'cadenas')}</span>
      <strong>${LIEUX[n]}</strong>
      <span class="citrouilles" ${ouvert ? `role="img" aria-label="${gagnees.length} citrouilles sur 3"` : ''}>
        ${ouvert ? citrouilles(gagnees) : n in NIVEAUX ? '' : 'Bientôt'}</span>
    </button>`;
  }).join('');
}

export function phraseCarte(partie: PartieMetal, niveau: NiveauMetal): string {
  if (partie.enCours?.niveau === niveau) return 'Ton héros t’attend au dernier point de reprise.';
  const finis = partie.niveaux[niveau];
  if (!finis) return 'Le jardin hanté. Un tank-patate garde la sortie.';
  return `Record : ${nombre(finis.score)}`;
}

export function htmlMedailles(gagnees: readonly MedailleMetal[]): string {
  return MEDAILLES_METAL.map((m) => {
    const oui = gagnees.includes(m);
    return `<li class="${oui ? 'gagnee' : ''}">
      <img src="${image(oui ? 'citrouille' : 'citrouille-eteinte')}" alt="${oui ? 'Gagnée' : 'Pas encore'} : " />
      ${MEDAILLES[m]}</li>`;
  }).join('');
}

export function htmlBilan(m: Monde): string {
  const s = Math.round(m.t / 60);
  const lignes = [
    ['Score', nombre(m.score)],
    ['Légumes', nombre(m.legumes)],
    ['Temps', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`],
  ];
  return lignes.map(([nom, v]) => `<div><dt>${nom}</dt><dd>${v}</dd></div>`).join('');
}

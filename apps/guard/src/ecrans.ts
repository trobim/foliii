import { adresse } from './images';
import { aBoss, type Progression } from './regles';

/** Niveaux montrés après celui en cours. */
const APRES = 25;
/** Niveaux par ligne : le chemin fait des zigzags. */
const LIGNE = 5;

/** La carte : des rondins le long du chemin, le premier en bas, comme on grimpe une colline. */
export function dessinerCarte(ou: HTMLElement, p: Progression, lancer: (n: number) => void): void {
  const fin = Math.ceil((p.niveau + APRES) / LIGNE) * LIGNE;
  const lignes: string[] = [];
  for (let debut = 1; debut <= fin; debut += LIGNE) {
    const numeros = Array.from({ length: LIGNE }, (_, i) => debut + i);
    const retour = Math.floor(debut / LIGNE) % 2 === 1;
    const boutons = numeros.map((n) => {
      const ici = n === p.niveau;
      const etoiles = p.etoiles[n - 1] ?? 0;
      return `<button type="button" class="rondin${ici ? ' ici' : ''}${aBoss(n) ? ' boss' : ''}"
        data-n="${n}" aria-label="Niveau ${n}" ${n > p.niveau ? 'disabled' : ''}>
        ${ici ? `<img class="heros" src="${adresse('popcorn')}" alt="" />` : ''}
        ${!ici && aBoss(n) ? `<img class="tete" src="${adresse('boss')}" alt="" />` : ''}
        <b>${n}</b>
        ${etoiles ? `<span class="gains">${`<img src="${adresse('grain')}" alt="" />`.repeat(etoiles)}</span>` : ''}
      </button>`;
    });
    lignes.push(`<div class="ligne${retour ? ' retour' : ''}">${boutons.join('')}</div>`);
  }
  ou.innerHTML = `<div class="colline">${lignes.reverse().join('')}</div>`;
  ou.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-n]');
    if (b && !b.disabled) lancer(Number(b.dataset.n));
  };
  const ligne = ou.querySelector('.ici')!.parentElement!;
  ou.scrollTop = ligne.offsetTop - (ou.clientHeight - ligne.offsetHeight) / 2;
}

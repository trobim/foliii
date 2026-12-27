import { expect, it, vi } from 'vitest';
import { Fenetre } from './fenetre';
import { Volume } from './volumes';

/** Juste ce que la fenêtre demande à un <dialog>, sans navigateur. */
class FauxDialog extends EventTarget {
  open = false;
  innerHTML = '';
  className = '';
  querySelector = () => null;
  boutons = [{ disabled: false }];
  querySelectorAll = () => this.boutons;
  show = vi.fn(() => (this.open = true));
  showModal = vi.fn(() => (this.open = true));
  close(): void {
    this.open = false;
    // En différé, comme dans un navigateur.
    queueMicrotask(() => this.dispatchEvent(new Event('close')));
  }
  /** Un toucher sur l'élément qui répond à ce sélecteur. */
  toucher(selecteur: string, { i = '', dedans = true } = {}): void {
    if (dedans) this.dispatchEvent(new Event('pointerdown'));
    const cible = { closest: (s: string) => (s === selecteur ? { dataset: { i } } : null) };
    const e = Object.assign(new Event('click'), { detail: 1 });
    Object.defineProperty(e, 'target', { value: cible });
    this.dispatchEvent(e);
  }
  annuler(): boolean {
    return this.dispatchEvent(new Event('cancel', { cancelable: true }));
  }
}

const mots = {
  menu: 'Menu',
  fermer: 'Fermer',
  retour: 'Retour',
  reprendre: 'Reprendre',
  rejouer: 'Rejouer',
  carte: 'Carte',
  changer: 'Changer de jeu',
  son: 'Son',
  musique: 'Musique',
};
function monter(debout = { matches: false }, tout?: () => void) {
  const stockage = { getItem: () => null, setItem: () => undefined };
  const volumes = {
    son: new Volume(stockage, 'a', 'b'),
    musique: new Volume(stockage, 'c', 'd'),
  };
  const dialog = new FauxDialog();
  const figer = vi.fn();
  const autre = vi.fn();
  const fenetre = new Fenetre(dialog as unknown as HTMLDialogElement, {
    mots,
    volumes,
    figer,
    regle: () => undefined,
    autre,
    debout,
    ...(tout && { tout }),
  });
  return { dialog, fenetre, figer, autre };
}

it('fige le jeu, puis le relance en fermant', () => {
  const { dialog, fenetre, figer } = monter();
  fenetre.ouvrir('<p>Salut</p>', [fenetre.reprendre]);
  expect(figer).toHaveBeenLastCalledWith(true);
  expect(dialog.innerHTML).not.toContain('data-ferme');
  dialog.toucher('[data-i]', { i: '0' });
  expect(fenetre.ouverte).toBe(false);
  expect(figer).toHaveBeenLastCalledWith(false);
});

it('la croix fait comme Échap ; avec une flèche, elle ferme tout', () => {
  const { dialog, fenetre } = monter();
  const quitter = vi.fn();
  fenetre.ouvrir('', [], quitter, { croix: true });
  expect(dialog.innerHTML).not.toContain('data-retour');
  dialog.toucher('[data-ferme]');
  expect(quitter).toHaveBeenCalledTimes(1);
  fenetre.ouvrir('', [], quitter, { retour: true });
  expect(dialog.innerHTML).toContain('data-ferme');
  dialog.toucher('[data-retour]');
  expect(dialog.annuler()).toBe(false);
  expect(quitter).toHaveBeenCalledTimes(3);
  dialog.toucher('[data-ferme]');
  expect(quitter).toHaveBeenCalledTimes(3);
  expect(fenetre.ouverte).toBe(false);
});

it('ignore le doigt qui se lève après avoir ouvert la fenêtre', () => {
  const { dialog, fenetre, autre } = monter();
  const fait = vi.fn();
  fenetre.ouvrir('', [{ mot: 'OK', fait }]);
  dialog.toucher('[data-i]', { i: '0', dedans: false });
  expect(fait).not.toHaveBeenCalled();
  dialog.toucher('[data-i]', { i: '0' });
  expect(fait).toHaveBeenCalledTimes(1);
  dialog.toucher('[data-aide]');
  expect(autre).toHaveBeenCalledTimes(1);
});

it('fermée de force par le navigateur, elle ne laisse pas le jeu figé', async () => {
  const { dialog, fenetre, figer } = monter();
  const quitter = vi.fn(fenetre.fermer);
  fenetre.ouvrir('', [], quitter);
  dialog.close();
  await Promise.resolve();
  expect(quitter).toHaveBeenCalledTimes(1);
  expect(figer).toHaveBeenLastCalledWith(false);
});

it('téléphone debout : cachée sans bloquer la page, et Échap attend', async () => {
  const debout = { matches: true };
  const { dialog, fenetre } = monter(debout);
  const quitter = vi.fn();
  fenetre.ouvrir('', [], quitter);
  expect(dialog.show).toHaveBeenCalled();
  dialog.annuler();
  expect(quitter).not.toHaveBeenCalled();
  debout.matches = false;
  fenetre.reposer();
  await Promise.resolve();
  expect(quitter).not.toHaveBeenCalled();
  expect(dialog.showModal).toHaveBeenCalled();
  expect(fenetre.ouverte).toBe(true);
});

it('menu et pause : mêmes boutons, « Changer de jeu » en dernier', () => {
  const { dialog, fenetre } = monter();
  const lire = () => [...dialog.innerHTML.matchAll(/<\/svg>([^<]+)<\/button>/g)].map((m) => m[1]);
  const rien = () => undefined;
  fenetre.menu([{ mot: 'Classement', icone: 'copains', fait: rien }]);
  expect(lire()).toEqual(['Classement', 'Changer de jeu']);
  fenetre.pause({ titre: 'Niveau 3', image: '', but: '', texte: '', rejouer: rien, carte: rien });
  expect(lire()).toEqual(['Reprendre', 'Rejouer', 'Carte', 'Changer de jeu']);
});

it('partie finie : la croix ramène à la carte, la flèche à la fenêtre d’avant', () => {
  const tout = vi.fn();
  const avant = vi.fn();
  const { dialog, fenetre } = monter(undefined, tout);
  fenetre.ouvrir('', [], avant, { retour: true });
  dialog.toucher('[data-retour]');
  expect(avant).toHaveBeenCalledOnce();
  expect(tout).not.toHaveBeenCalled();
  dialog.toucher('[data-ferme]');
  expect(tout).toHaveBeenCalledOnce();
  expect(avant).toHaveBeenCalledOnce();
});

it('pendant une attente, ni bouton ni Échap ; la fenêtre suivante répond de nouveau', () => {
  const quitter = vi.fn();
  const { dialog, fenetre } = monter();
  fenetre.ouvrir('', [fenetre.reprendre], quitter);
  fenetre.bloquer();
  expect(dialog.boutons[0]!.disabled).toBe(true);
  dialog.annuler();
  expect(quitter).not.toHaveBeenCalled();
  expect(fenetre.ouverte).toBe(true);
  fenetre.ouvrir('', [], quitter);
  dialog.annuler();
  expect(quitter).toHaveBeenCalledOnce();
});

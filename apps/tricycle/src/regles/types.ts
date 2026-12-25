export const CLIENTS = ['herisson', 'grenouille', 'taupe', 'tortue', 'cobaye'] as const;
export type Qui = (typeof CLIENTS)[number];

export interface Client {
  readonly s: number;
  readonly cote: -1 | 1;
  readonly qui: Qui;
}
export interface Chose {
  readonly genre: 'flaque' | 'pigeon' | 'sac' | 'grain' | 'buche';
  readonly s: number;
  /** Écart au milieu de la route. */
  readonly dx: number;
  /** Le pigeon traverse la route au lieu d'attendre. */
  readonly marche?: -1 | 1;
  /** Demi-longueur d'une bûche. */
  readonly demi?: number;
}
export interface Niveau {
  readonly numero: number;
  readonly graine: number;
  readonly longueur: number;
  /** Vitesse au départ et à l'arrivée. */
  readonly vitesse: readonly [number, number];
  readonly virages: number;
  /** Popcorn dans la carriole au départ. */
  readonly popcorn: number;
  readonly clients: readonly Client[];
  readonly choses: readonly Chose[];
  /** Clients à servir pour gagner. */
  readonly but: number;
}

export type Evenement =
  | { quoi: 'servi'; client: number; suite: number }
  | { quoi: 'rate'; client: number }
  | { quoi: 'vide'; client: number }
  | { quoi: Chose['genre']; chose: number }
  | {
      quoi:
        | 'alerte'
        | 'tombe'
        | 'panne'
        | 'repart'
        | 'arrive'
        | 'saute'
        | 'atterrit'
        | 'turbo'
        | 'turbo-fini';
    };

export interface Partie {
  readonly niveau: Niveau;
  etat: 'roule' | 'tombe' | 'arrive' | 'panne';
  s: number;
  x: number;
  /** Vitesse de côté. */
  vx: number;
  /** Part de la vitesse normale : on repart doucement. */
  elan: number;
  /** De -1 (à gauche) à 1 : au-delà, il bascule. */
  penche: number;
  /** Où le doigt veut aller. */
  cible: number;
  popcorn: number;
  /** Clients servis, passés, ou vides (il n'y avait plus de popcorn). */
  clients: ('attend' | 'servi' | 'rate')[];
  /** Choses déjà touchées. */
  touchees: boolean[];
  /** Où en est chaque pigeon qui traverse. */
  pas: number[];
  /** Chutes encore permises, celle-ci comprise. */
  coeurs: number;
  /** Clients servis de suite, jusqu'au turbo. */
  suite: number;
  /** Temps qu'il reste en turbo. */
  turbo: number;
  /** Temps passé en l'air ; -1 : il roule. */
  air: number;
  abri: number;
  glisse: number;
  /** Temps passé dans l'état en cours. */
  depuis: number;
  evenements: Evenement[];
}

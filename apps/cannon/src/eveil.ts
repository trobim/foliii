/**
 * Garde l'écran allumé tant qu'on attend l'autre joueur : sans toucher l'écran, le téléphone
 * s'éteindrait. Le navigateur lâche tout quand la page se cache : `tenir` redemande au retour.
 */
export class Eveil {
  private verrou: WakeLockSentinel | null = null;
  private demande = false;
  /** Après un refus (batterie faible), on n'insiste pas tout de suite. */
  private pasAvant = 0;

  constructor(
    private readonly ecran: Pick<WakeLock, 'request'> | undefined = navigator.wakeLock,
    private readonly cache: () => boolean = () => document.hidden,
  ) {}
  private voulu = false;
  /** À répéter : ne fait rien quand l'écran est déjà comme il faut. */
  tenir(voulu: boolean): void {
    this.voulu = voulu;
    if (!voulu) {
      void this.verrou?.release();
      this.verrou = null;
      return;
    }
    if (!this.ecran || this.demande || this.cache() || Date.now() < this.pasAvant) return;
    if (this.verrou && !this.verrou.released) return;
    this.demande = true;
    this.ecran
      .request('screen')
      .then((v) => {
        this.verrou = v;
        // Le duel s'est fini entre-temps.
        if (!this.voulu) this.tenir(false);
      })
      .catch(() => void (this.pasAvant = Date.now() + 10_000))
      .finally(() => (this.demande = false));
  }
}

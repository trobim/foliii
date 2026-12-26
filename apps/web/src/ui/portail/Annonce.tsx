import { TEXTES_CADEAU_JOUR, TEXTES_PORTAIL } from '@foliii/content';

/** La nouvelle de l'admin, au-dessus des jeux ; « OK » la range pour de bon. */
export function Annonce({ texte, onOk }: { texte: string; onOk?: () => void }) {
  return (
    <section className="annonce" aria-label={TEXTES_PORTAIL.annonce} data-testid="annonce">
      <strong>{TEXTES_PORTAIL.annonce}</strong>
      <p>{texte}</p>
      {onOk ? (
        <button type="button" className="bouton dialogue-bouton principal" onClick={onOk}>
          {TEXTES_CADEAU_JOUR.ok}
        </button>
      ) : (
        // L'aperçu de l'admin : le même dessin, sans rien à toucher.
        <span className="bouton dialogue-bouton principal" aria-hidden="true">
          {TEXTES_CADEAU_JOUR.ok}
        </span>
      )}
    </section>
  );
}

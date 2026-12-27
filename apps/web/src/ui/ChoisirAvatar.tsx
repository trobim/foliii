import { useState } from 'react';
import { TEXTES } from '@foliii/content';
import {
  avatarsDuStyle,
  PERSONNAGES_AVATARS,
  STYLES_AVATARS,
  type Avatar,
  type StyleAvatar,
} from '@foliii/protocol';
import { AvatarJoueur } from './AvatarJoueur';

const T = TEXTES.compte.profil;

/** Tous les avatars, un onglet par style (demande de Fabio, 27 décembre 2026). */
export function ChoisirAvatar({
  choisi,
  onChoisir,
  occupe = false,
}: {
  choisi: Avatar;
  onChoisir: (avatar: Avatar) => void;
  occupe?: boolean;
}) {
  const [style, setStyle] = useState<StyleAvatar>(
    () => STYLES_AVATARS.find((s) => choisi.startsWith(`${s}-`)) ?? 'feutrine',
  );
  return (
    <div className="avatars">
      <div className="compte-onglets avatars-styles" role="group" aria-label={T.choisir}>
        {STYLES_AVATARS.map((s) => (
          <button
            key={s}
            type="button"
            className="bouton compte-onglet"
            aria-pressed={s === style}
            onClick={() => setStyle(s)}
          >
            {T.styles[s]}
          </button>
        ))}
      </div>
      <div className="avatars-grille" role="group" aria-label={T.styles[style]} aria-busy={occupe}>
        {avatarsDuStyle(style).map((a, i) => (
          <button
            key={a}
            type="button"
            className="avatars-choix"
            aria-label={T.personnages[PERSONNAGES_AVATARS[i]!]}
            aria-pressed={a === choisi}
            onClick={() => {
              if (!occupe) onChoisir(a);
            }}
          >
            <AvatarJoueur avatar={a} />
          </button>
        ))}
      </div>
    </div>
  );
}

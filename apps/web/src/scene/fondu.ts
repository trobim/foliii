/**
 * Le fondu dans la brume, partagé par le pré sans fin (Horizon.tsx) et la forêt (Foret.tsx) :
 * profondeur vue de la caméra, rapportée à celle du point visé au centre de l'écran (`uRef`, posée
 * une fois par image par le pré). Le bas de l'écran reste plein, le haut (le loin, de quelque côté
 * qu'on tourne) glisse vers la brume puis s'efface, très lentement (Fabio, 25 décembre 2026).
 */
import { Color } from 'three';
import { FONDU } from './horizonPlan';

export const UNIFORMES_FONDU = {
  uBrume: { value: new Color() },
  uRef: { value: 30 },
};

/** Fin du shader de fragment ; il faut `vProf` (profondeur du point), `uRef` et `uBrume`. */
export const GLSL_FONDU = `
  float kFondu = clamp((vProf / uRef - ${(1 + FONDU.debut).toFixed(3)}) / ${FONDU.longueur.toFixed(3)}, 0.0, 1.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uBrume, smoothstep(0.0, 0.6, kFondu));
  gl_FragColor.a *= 1.0 - smoothstep(0.2, 1.0, kFondu);`;

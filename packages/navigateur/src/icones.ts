/** Les petits dessins des boutons, les mêmes dans tous les jeux : un trait rond, de la couleur du texte. */
export const TRAITS = {
  jouer: '<path d="M8 5.2v13.6L19 12z" fill="currentColor"/>',
  recommencer: '<path d="M19 12a7 7 0 1 1-2.2-5.1M19.4 3.6v4.2h-4.2"/>',
  carte: '<path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20zM9 4v13.5M15 6.5V20"/>',
  aide: '<path d="M8.3 8.6a3.8 3.8 0 1 1 5.6 3.5c-1.3.7-1.9 1.4-1.9 2.7M12 19v.01"/>',
  jeux: '<path d="M7.5 7h9a4.5 4.5 0 0 1 4.3 5.8l-1 3.5a2.3 2.3 0 0 1-4 .8L14 15h-4l-1.8 2.1a2.3 2.3 0 0 1-4-.8l-1-3.5A4.5 4.5 0 0 1 7.5 7zM8 9.7v3M6.5 11.2h3M15.2 11.2h.01M17.5 11.2h.01"/>',
  son: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.7 7.7 0 0 1 0 11"/>',
  musique:
    '<path d="M9 17.5V6l10-2v11.5"/><circle cx="6.7" cy="17.5" r="2.3" fill="currentColor"/><circle cx="16.7" cy="15.5" r="2.3" fill="currentColor"/>',
  calme: '<path d="M19.5 14.2A8 8 0 1 1 9.8 4.5a6.4 6.4 0 0 0 9.7 9.7z"/>',
  retour: '<path d="M19 12H5.5M11 5.5 4.5 12l6.5 6.5"/>',
  copains: '<path d="M4 20v-6h5V8h6v4h5v8zM9 14v6M15 12v8"/>',
  avis: '<path d="M5 5h14a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-7L7.5 20v-3.5H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 10.8h.01M12 10.8h.01M16 10.8h.01"/>',
  compte: '<circle cx="12" cy="8.2" r="3.7"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/>',
  joueurs:
    '<circle cx="9" cy="8.5" r="3.4"/><path d="M2.8 19.5a6.2 6.2 0 0 1 12.4 0M15.5 5.4a3.4 3.4 0 0 1 0 6.2M17.6 14a6.2 6.2 0 0 1 3.6 5.5"/>',
  parents:
    '<circle cx="8.8" cy="7.4" r="3.6"/><path d="M2.5 20a6.3 6.3 0 0 1 11.2-4"/><circle cx="17.3" cy="13.2" r="2.5"/><path d="M12.9 20.3a4.4 4.4 0 0 1 8.8 0"/>',
  fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
  effacer: '<path d="M9 5.5h11.5v13H9L3 12zM11.8 9.3l5.4 5.4M17.2 9.3l-5.4 5.4"/>',
  statistiques: '<path d="M5.5 20v-6.5M12 20V4.5M18.5 20V10"/>',
  cloche: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4M12 5V3.2"/>',
  etoile: '<path d="M12 3.5l2.4 5.6 6 .5-4.6 4 1.4 5.9L12 16.3l-5.2 3.2 1.4-5.9-4.6-4 6-.5z"/>',
  coupe:
    '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1.5 4.5 3.5 5M17 6h3c0 3-1.5 4.5-3.5 5M12 14v4M8 20.5h8"/>',
  cadeau:
    '<path d="M4 11h16v9H4zM3 7.5h18V11H3zM12 7.5V20M12 7.5C9 7.5 7 6.5 7.5 4.8S11 3.5 12 7.5C13 3.5 16 3 16.5 4.8S15 7.5 12 7.5"/>',
  annonce:
    '<path d="M4 10v4.5h3.5L16 19V5.5L7.5 10zM8 14.5l1.2 5h2.6l-1.2-3.6M19 9.5a4 4 0 0 1 0 5.5"/>',
  remonter: '<path d="M4 5v5h5M4.6 10a8 8 0 1 1-.4 4.5M12 8v4.5l3 2"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  corbeille: '<path d="M4.5 7h15M9.5 7V4h5v3M6.5 7l1 13h9l1-13M10.3 11v5M13.7 11v5"/>',
  crayon: '<path d="M4.5 19.5l1-4.5L16 4.5l3.5 3.5L9 18.5zM13.5 7l3.5 3.5"/>',
  coche: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  partager: '<path d="M12 15V3.5M7.8 7.4 12 3.2l4.2 4.2M8 10.5H5.5V20.5h13V10.5H16"/>',
  ajouter: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
  installer:
    '<path d="M12 5H5.5a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2V13M9 20h6M16.5 4v7M13.5 8.2l3 3 3-3"/>',
  alerte: '<path d="M12 4.2 20.8 19.5H3.2zM12 10v4.3M12 16.9v.01"/>',
  points: '<path d="M12 5v.01M12 12v.01M12 19v.01"/>',
  cadenas: '<path d="M6 11h12v8.5H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
  sortir: '<path d="M13.5 4H6v16h7.5M10.5 12h10M16.8 8.2l3.8 3.8-3.8 3.8"/>',
  secousses: '<path d="M8.5 5h7v14h-7zM4.8 8.5v7M19.2 8.5v7"/>',
} as const;
export type Icone = keyof typeof TRAITS;

export const icone = (nom: Icone): string =>
  `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAITS[nom]}</svg>`;

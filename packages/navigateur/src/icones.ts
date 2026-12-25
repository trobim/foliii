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
} as const;
export type Icone = keyof typeof TRAITS;

export const icone = (nom: Icone): string =>
  `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAITS[nom]}</svg>`;

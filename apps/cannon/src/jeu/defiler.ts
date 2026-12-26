/**
 * La carte défile de côté, le classement de haut en bas. Au doigt, le navigateur s'en charge ; à la
 * souris, on suit nous-mêmes, avec un peu d'élan. La molette aussi avance. Un glissement ne compte
 * pas comme un toucher.
 */
export function defiler(zone: HTMLElement, sens: 'x' | 'y' = 'x'): void {
  const place = (e: PointerEvent): number => (sens === 'x' ? e.clientX : e.clientY);
  const bord = sens === 'x' ? 'scrollLeft' : 'scrollTop';
  let doigt: number | null = null;
  let depart = 0;
  let avant = 0;
  let instant = 0;
  let elan = 0;
  let glisse = false;
  zone.addEventListener('pointerdown', (e) => {
    glisse = false;
    elan = 0;
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    doigt = e.pointerId;
    depart = avant = place(e);
    instant = e.timeStamp;
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== doigt) return;
    const x = place(e);
    if (!glisse && Math.abs(x - depart) < 8) return;
    glisse = true;
    zone[bord] -= x - avant;
    // En pixels par milliseconde.
    elan = Math.max(-3, Math.min(3, (avant - x) / Math.max(1, e.timeStamp - instant)));
    avant = x;
    instant = e.timeStamp;
  });
  const lacher = (e: PointerEvent): void => {
    if (e.pointerId !== doigt) return;
    doigt = null;
    // Le doigt s'est arrêté avant de se lever : pas d'élan.
    if (e.timeStamp - instant > 80) elan = 0;
    let t = performance.now();
    const suite = (maintenant: number): void => {
      if (Math.abs(elan) < 0.02) return;
      const dt = Math.min(50, Math.max(0, maintenant - t));
      t = maintenant;
      const ici = zone[bord];
      zone[bord] += elan * dt;
      // Au bout de la carte, l'élan s'arrête.
      if (dt > 0 && zone[bord] === ici && Math.abs(elan * dt) >= 1) return;
      elan *= Math.exp(-dt / 260);
      requestAnimationFrame(suite);
    };
    requestAnimationFrame(suite);
  };
  window.addEventListener('pointerup', lacher);
  window.addEventListener('pointercancel', lacher);
  zone.addEventListener(
    'click',
    (e) => {
      if (glisse && e.detail > 0) e.stopPropagation();
    },
    { capture: true },
  );
  if (sens === 'x')
    zone.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
        e.preventDefault();
        zone[bord] += e.deltaY;
      },
      { passive: false },
    );
}

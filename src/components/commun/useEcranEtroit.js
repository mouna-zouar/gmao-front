import { useEffect, useState } from 'react';

/** Vrai quand l'écran est étroit (portrait, tablette) : les listes n'y montrent que les colonnes essentielles. */
export default function useEcranEtroit(requete = '(max-width: 1100px)') {
  const [etroit, setEtroit] = useState(() => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(requete).matches : false));
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const media = window.matchMedia(requete);
    const changer = () => setEtroit(media.matches);
    media.addEventListener('change', changer);
    return () => media.removeEventListener('change', changer);
  }, [requete]);
  return etroit;
}

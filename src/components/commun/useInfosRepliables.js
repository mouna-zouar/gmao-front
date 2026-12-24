import { useEffect, useRef, useState } from 'react';

const DUREE = 280;

export default function useInfosRepliables(cle) {
  const [fermees, setFermees] = useState(() => {
    try { return localStorage.getItem(cle) === '1'; } catch { return false; }
  });
  const [phase, setPhase] = useState(null);
  const minuteur = useRef(null);
  useEffect(() => () => clearTimeout(minuteur.current), []);

  const memoriser = (v) => {
    try { localStorage.setItem(cle, v ? '1' : '0'); } catch { /* stockage indisponible */ }
  };

  const basculer = () => {
    clearTimeout(minuteur.current);
    if (!fermees) {
      setPhase('fermeture');
      minuteur.current = setTimeout(() => {
        setFermees(true);
        setPhase(null);
        memoriser(true);
      }, DUREE);
    } else {
      setFermees(false);
      memoriser(false);
      setPhase('ouverture');
      minuteur.current = setTimeout(() => setPhase(null), DUREE + 80);
    }
  };

  const classe = `${fermees ? ' is-infos-fermees' : ''}${phase ? ` is-infos-${phase}` : ''}`;
  return { infosFermees: fermees, basculerInfos: basculer, classeInfos: classe };
}

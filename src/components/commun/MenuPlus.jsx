import { useEffect, useRef, useState } from 'react';
import { Ellipsis } from 'lucide-react';
import { t } from '../../i18n';
import './MenuPlus.css';

/**
 * Menu « ⋯ » : les actions secondaires d'une ligne ou d'un en-tête.
 * elements : [{ cle, label, icone, onClick, desactive?, titre?, danger?, pastille? }] (les éléments falsy sont ignorés).
 */
export default function MenuPlus({ elements, libelle, taille = 16, className = '', aligne = 'droite', texte }) {
  const [ouvert, setOuvert] = useState(false);
  const [position, setPosition] = useState(null);
  const zone = useRef(null);
  const bouton = useRef(null);
  const liste = (elements || []).filter(Boolean);

  useEffect(() => {
    if (!ouvert) return undefined;
    const fermerDehors = (e) => { if (zone.current && !zone.current.contains(e.target)) setOuvert(false); };
    const fermerEchap = (e) => { if (e.key === 'Escape') setOuvert(false); };
    const fermer = () => setOuvert(false);
    document.addEventListener('mousedown', fermerDehors);
    document.addEventListener('keydown', fermerEchap);
    window.addEventListener('resize', fermer);
    window.addEventListener('scroll', fermer, true);
    return () => {
      document.removeEventListener('mousedown', fermerDehors); document.removeEventListener('keydown', fermerEchap);
      window.removeEventListener('resize', fermer); window.removeEventListener('scroll', fermer, true);
    };
  }, [ouvert]);

  // menu placé par rapport à la fenêtre : il n'est pas coupé par un tableau qui défile
  const basculer = () => {
    if (!ouvert && bouton.current) {
      const r = bouton.current.getBoundingClientRect();
      const bas = window.innerHeight - r.bottom < 240;
      setPosition({
        top: bas ? undefined : r.bottom + 4,
        bottom: bas ? window.innerHeight - r.top + 4 : undefined,
        left: aligne === 'gauche' ? r.left : undefined,
        right: aligne === 'gauche' ? undefined : window.innerWidth - r.right,
      });
    }
    setOuvert((o) => !o);
  };

  if (liste.length === 0) return null;
  const pastilles = liste.reduce((s, el) => s + (Number(el.pastille) || 0), 0);

  return (
    <div className={`mplus ${className}`} ref={zone} onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <button ref={bouton} type="button" className={`mplus__bouton${texte ? ' mplus__bouton--texte' : ''}${ouvert ? ' is-ouvert' : ''}`}
        aria-haspopup="menu" aria-expanded={ouvert} aria-label={libelle || t('Plus d’actions')} title={libelle || t('Plus d’actions')}
        onClick={basculer}>
        <Ellipsis size={taille} aria-hidden="true" />
        {texte && <span>{texte}</span>}
        {pastilles > 0 && <span className="mplus__pastille">{pastilles > 99 ? '99+' : pastilles}</span>}
      </button>
      {ouvert && (
        <div className="mplus__menu" role="menu" style={position || undefined}>
          {liste.map((el) => {
            const Icone = el.icone;
            return (
              <button key={el.cle} type="button" role="menuitem" disabled={!!el.desactive} title={el.titre}
                className={`mplus__item${el.danger ? ' mplus__item--danger' : ''}`}
                onClick={() => { setOuvert(false); el.onClick?.(); }}>
                {Icone && <Icone size={16} aria-hidden="true" />}
                <span>{el.label}</span>
                {Number(el.pastille) > 0 && <span className="mplus__pastille mplus__pastille--item">{el.pastille}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

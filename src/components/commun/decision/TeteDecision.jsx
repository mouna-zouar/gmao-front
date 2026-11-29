import { ChevronDown } from 'lucide-react';
import { t } from '../../../i18n';


export default function TeteDecision({ icone: Icone, titre, sousTitre, ouvert, onBasculer, compteur, tonCompteur = 'neutre', idContenu, children }) {
  return (
    <header className={`dec-top__tete ${ouvert ? '' : 'is-ferme'}`}>
      <button type="button" className="dec-top__bascule" onClick={onBasculer} aria-expanded={ouvert} aria-controls={idContenu}>
        <span className="dec-top__icone"><Icone size={18} strokeWidth={2.2} aria-hidden="true" /></span>
        <span className="dec-top__titres">
          <span className="dec-top__titre" role="heading" aria-level={3}>{titre}</span>
          {sousTitre && <span className="dec-top__sous-titre">{sousTitre}</span>}
        </span>
        {compteur != null && <span className={`dec-top__compteur dec-top__compteur--${tonCompteur}`}>{compteur}</span>}
      </button>
      {ouvert && children}
      <button type="button" className="dec-top__btn dec-top__fleche-btn" onClick={onBasculer} aria-expanded={ouvert} aria-controls={idContenu}
        title={ouvert ? t('Fermer') : t('Ouvrir')} aria-label={ouvert ? t('Fermer') : t('Ouvrir')}>
        <ChevronDown size={16} className={ouvert ? '' : 'dec-replie'} aria-hidden="true" />
      </button>
    </header>
  );
}

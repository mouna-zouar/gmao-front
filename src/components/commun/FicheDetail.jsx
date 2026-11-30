import { ArrowLeft } from 'lucide-react';
import { t } from '../../i18n';
import '../pages/Equipements/EquipementFiche.css';
import './FicheDetail.css';

/*
 * Briques de fiche détaillée au style de la fiche équipement GMAO :
 * en-tête compact (icône, titre, sous-titre, pastilles, actions), onglets,
 * cartes en grille avec lignes libellé / valeur.
 */

export function FichePage({ children, className = '' }) {
  return <div className={`eq-theme eqf-page fd-page ${className}`.trim()}>{children}</div>;
}

export function FicheEntete({ icone: Icone, titre, sousTitre, badges, onRetour, libelleRetour, actions }) {
  return (
    <header className="eqf-entete">
      <div className="eqf-entete__gauche">
        {Icone && <span className="cl-entete__icone"><Icone size={24} strokeWidth={2} aria-hidden="true" /></span>}
        <div className="eqf-entete__texte">
          <h1>{titre}</h1>
          {sousTitre && <p>{sousTitre}</p>}
          {badges && <div className="eqf-badges">{badges}</div>}
        </div>
      </div>
      <div className="eqf-entete__actions">
        {onRetour && (
          <button type="button" className="cl-action" onClick={onRetour}>
            <ArrowLeft size={18} className="rtl-miroir" /> <span>{libelleRetour || t('Retour')}</span>
          </button>
        )}
        {actions}
      </div>
    </header>
  );
}

export function FicheBloc({ titre, icone: Icone, action, children, className = '' }) {
  return (
    <section className={`eq-bloc ${className}`.trim()}>
      <header className="eq-bloc-entete">
        <h2>{Icone && <Icone size={18} />} {titre}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export function FicheLignes({ children }) {
  return <dl className="eqf-lignes">{children}</dl>;
}

export function FicheLigne({ label, children, mono }) {
  return (
    <div className="eqf-ligne">
      <dt>{label}</dt>
      <dd className={mono ? 'eq-mono' : undefined}>{children ?? '—'}</dd>
    </div>
  );
}

export function FicheGrille({ children, colonnes = 3 }) {
  return <div className={`eqf-grille fd-grille--${colonnes}`}>{children}</div>;
}

export function FicheContenu({ children }) {
  return <div className="eqf-contenu" role="tabpanel">{children}</div>;
}

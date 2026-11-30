import { useState } from 'react';
import { CreditCard, Pencil, Printer, User } from 'lucide-react';
import Modale from '../../../commun/Modale';
import { Badge } from '../../../commun';
import { FicheBloc, FicheGrille, FicheLigne, FicheLignes, FichePage } from '../../../commun/FicheDetail';
import { t, locale } from '../../../../i18n';
import './PermisConduite.css';

const CATEGORIE_LABELS = {
  A1: 'A1', A: 'A', B: 'B', B_E: 'B+E', C: 'C', C_E: 'C+E', D: 'D', D_E: 'D+E', F: 'F',
};
const categorieLabel = (code) => CATEGORIE_LABELS[code] ?? code;
const formatDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
};
const nomComplet = (p) => (p ? `${p.nom || ''} ${p.prenom || ''}`.trim() : '');

export default function PermisCarteDetails({ permis, personnel, expire, onFermer, onModifier, onImprimer }) {
  const [maintenant] = useState(() => Date.now());
  const jours = permis.dateExpiration ? Math.ceil((new Date(permis.dateExpiration).getTime() - maintenant) / 86400000) : null;
  const validite = jours == null
    ? { ton: 'gris', texte: t('Sans date d’expiration') }
    : expire || jours < 0
      ? { ton: 'rouge', texte: t('Expiré depuis {n} j', { n: Math.abs(jours) }) }
      : jours <= 60
        ? { ton: 'ambre', texte: t('Expire dans {n} j', { n: jours }) }
        : { ton: 'vert', texte: t('Valide') };
  const categories = permis.categories ?? [];

  return (
    <Modale
      ouvert
      onFermer={onFermer}
      icone={CreditCard}
      taille="lg"
      titre={t('Permis {num}', { num: permis.numero || `#${permis.id}` })}
      sousTitre={nomComplet(personnel) || t('Titulaire inconnu')}
      pied={(
        <div className="pcd-pied">
          <span className="pcd-pied-espace" />
          {onModifier && (
            <button type="button" className="cl-action cl-action--bleu" onClick={onModifier}><Pencil size={16} /> <span>{t('Modifier')}</span></button>
          )}
          {onImprimer && (
            <button type="button" className="cl-action cl-action--gris" onClick={onImprimer}><Printer size={16} /> <span>{t('Imprimer')}</span></button>
          )}
          <button type="button" className="cl-action" onClick={onFermer}>{t('Fermer')}</button>
        </div>
      )}
    >
      <FichePage className="pcd-fiche">
        <div className="eqf-badges pcd-badges">
          <Badge ton={validite.ton}>{validite.texte}</Badge>
          {categories.map((c) => <Badge key={c} ton="teal">{t('Catégorie {c}', { c: categorieLabel(c) })}</Badge>)}
        </div>
        <FicheGrille colonnes={2}>
          <FicheBloc titre={t('Titulaire')} icone={User}>
            <FicheLignes>
              <FicheLigne label={t('Nom')}>{personnel?.nom || '—'}</FicheLigne>
              <FicheLigne label={t('Prénom')}>{personnel?.prenom || '—'}</FicheLigne>
              <FicheLigne label={t('Matricule')} mono>{personnel?.matricule || '—'}</FicheLigne>
              <FicheLigne label={t('Date de naissance')}>{formatDate(personnel?.dateNaissance)}</FicheLigne>
              <FicheLigne label={t('Lieu de naissance')}>{personnel?.lieuNaissance || '—'}</FicheLigne>
            </FicheLignes>
          </FicheBloc>
          <FicheBloc titre={t('Permis')} icone={CreditCard}>
            <FicheLignes>
              <FicheLigne label={t('Numéro')} mono>{permis.numero || '—'}</FicheLigne>
              <FicheLigne label={t('Référence')} mono>{permis.reference || '—'}</FicheLigne>
              <FicheLigne label={t('Délivré le')}>{formatDate(permis.dateDelivrance)}</FicheLigne>
              <FicheLigne label={t('Lieu de délivrance')}>{permis.lieuDelivrance || '—'}</FicheLigne>
              <FicheLigne label={t('Expire le')}>
                <span className="fd-echeance">{formatDate(permis.dateExpiration)} <Badge ton={validite.ton}>{validite.texte}</Badge></span>
              </FicheLigne>
              <FicheLigne label={t('Catégories')}>
                {categories.length ? categories.map(categorieLabel).join(', ') : '—'}
              </FicheLigne>
            </FicheLignes>
          </FicheBloc>
        </FicheGrille>
      </FichePage>
    </Modale>
  );
}

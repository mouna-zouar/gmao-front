import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ETATS_REGLE, MODES, fmt } from '../Equipements/EquipementMaintenanceConditionnelle';
import { t, locale } from '../../../i18n';
import { lireRequete } from '../../../store/referentiels';
import { PageListe } from '../../commun';

const quand = (iso) => (iso ? new Date(iso).toLocaleString(locale(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const etatDe = (r) => ETATS_REGLE[r.dernierEtat] || { ton: 'info', label: 'Pas encore évaluée' };
const modeDe = (r) => t(MODES.find((m) => m.value === r.mode)?.label || r.mode || '');

export function ReglesConditionnellesVue() {
  const navigate = useNavigate();
  const [regles, setRegles] = useState(null);
  const [erreur, setErreur] = useState(null);

  const charger = (forcer = false) => {
    setErreur(null);
    lireRequete('reglesConditionnelles', {}, { forcer })
      .then(setRegles)
      .catch(() => { setRegles([]); setErreur(t('Impossible de charger les règles.')); });
  };
  useEffect(() => { charger(); }, []);

  const colonnes = [
    {
      cle: 'equipement', label: 'Équipement', filtre: 'texte',
      valeur: (r) => r.equipementNom || `#${r.lotArticleImmobilistationId}`,
      rendu: (r) => (
        <button type="button" className="ps-lien" onClick={(ev) => { ev.stopPropagation(); navigate(`/equipement/${r.lotArticleImmobilistationId}`); }}>
          {r.equipementNom || `#${r.lotArticleImmobilistationId}`}
        </button>
      ),
    },
    {
      cle: 'regle', label: 'Règle', filtre: 'texte', valeur: (r) => r.libelle || '',
      texte: (r) => [r.libelle, modeDe(r), r.resume].filter(Boolean).join(' · '),
      rendu: (r) => (
        <span className="ps-mc-regle">
          <strong>{r.libelle}</strong>
          <small>{modeDe(r)}{r.resume ? ` · ${r.resume}` : ''}</small>
        </span>
      ),
    },
    { cle: 'mode', label: 'Type', filtre: 'liste', visible: false, valeur: (r) => modeDe(r) },
    {
      cle: 'etat', label: 'État', filtre: 'liste', valeur: (r) => t(etatDe(r).label),
      rendu: (r) => (
        <span className="ps-mc-etat-cellule">
          <span className={`ps-mc-etat ps-mc-ton--${etatDe(r).ton}`}>{t(etatDe(r).label)}</span>
          {r.bonEnCoursId && (
            <button type="button" className="ps-lien ps-mc-bon" onClick={(ev) => { ev.stopPropagation(); navigate(`/bons-maintenance?id=${r.bonEnCoursId}`); }}>
              {t('Bon n° {n}', { n: r.bonEnCoursNum })}
            </button>
          )}
          {r.demandeEnCoursId && (
            <button type="button" className="ps-lien ps-mc-bon" onClick={(ev) => { ev.stopPropagation(); navigate(`/reclamations?id=${r.demandeEnCoursId}`); }}>
              {t('Réclamation n° {n}', { n: r.demandeEnCoursNum })}
            </button>
          )}
        </span>
      ),
    },
    {
      cle: 'valeur', label: 'Valeur', alignement: 'droite', valeur: (r) => (r.derniereValeur != null ? Number(r.derniereValeur) : null),
      texte: (r) => (r.derniereValeur != null ? `${fmt(r.derniereValeur)} ${r.unite || ''}`.trim() : ''),
      rendu: (r) => (r.derniereValeur != null ? (
        <span className="ps-mc-num">
          {fmt(r.derniereValeur)} {r.unite || ''}
          {r.progression != null && <small>{Math.round(r.progression * 100)} %</small>}
        </span>
      ) : <span className="cl-tiret">—</span>),
    },
    {
      cle: 'verifiee', label: 'Vérifiée', valeur: (r) => (r.derniereEvaluation ? new Date(r.derniereEvaluation).getTime() : null),
      texte: (r) => quand(r.derniereEvaluation),
      rendu: (r) => (r.derniereEvaluation ? <span className="ps-mc-num">{quand(r.derniereEvaluation)}</span> : <span className="cl-tiret">—</span>),
    },
  ];

  return (
    <PageListe
      titre={t('Maintenance conditionnelle')}
      sansEntete
      colonnes={colonnes}
      lignes={regles || []}
      chargement={regles === null}
      erreur={erreur}
      onOuvrir={(r) => navigate(`/equipement/${r.lotArticleImmobilistationId}`)}
      actions={[{ label: t('Actualiser'), icone: RefreshCw, classe: 'cl-action--gris', desactive: regles === null, onClick: () => charger(true) }]}
      recherchePlaceholder={t('Équipement, règle…')}
      avantTableau={(
        <p className="ps-mc-aide ps-mc-aide--liste">
          {t('Bons préventifs créés selon l’état réel des équipements (seuil, tendance ou compteur d’une sonde). Les règles se créent dans la fiche de chaque équipement, bloc « Maintenance conditionnelle ».')}
        </p>
      )}
      cleStockage="regles-conditionnelles"
      nomExport="regles-maintenance-conditionnelle"
      triInitial={{ cle: 'equipement', sens: 'asc' }}
      classe="emt-page--integree"
      vide={{ aucun: t('Aucune règle pour l’instant.'), aucunFiltre: t('Aucune règle ne correspond à ces filtres.') }}
    />
  );
}

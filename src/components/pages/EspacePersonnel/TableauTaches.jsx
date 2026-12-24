import { Eye, ExternalLink, Loader2 } from 'lucide-react';
import { t } from '../../../i18n';
// import EspaceTableau from './EspaceTableau';
import PageListe from '../../commun/PageListe';
import { etatLabel, etatTon, dateLabel } from './espaceCommun';
import { COLONNES_KANBAN, refBon, statutEcheance, versDate } from './espacePlanning';
import { StatusPill } from './StatusPill';

const TERMINEES = [4, 10];
const RANG_ETAT = { 3: 0, 1: 1, 2: 2, 4: 3, 10: 4 };
const TON_NIVEAU = { retard: 'alerte', aujourdhui: 'attention', proche: 'info', 'plus-tard': 'neutre' };

// export function TableauTaches({ taches, bonsParId, enCours, onDeplacer, onApercu, onOuvrirBon }) {
export function TableauTaches({ taches, bonsParId, enCours, onDeplacer, onApercu, onOuvrirBon, outils }) {
  const sansClic = (fn) => (e) => { e.stopPropagation(); fn(); };
  const echeanceDe = (x) => x.dateFin || x.dateDebut;
  const colonnes = [
    {
      cle: 'tache', label: 'Tâche', valeur: (x) => x.designation || x.nom || '',
      rendu: (x) => <strong className="ept-texte">{x.designation || x.nom || t('Tâche sans nom')}</strong>,
    },
    {
      cle: 'bon', label: 'Bon', valeur: (x) => refBon(bonsParId.get(x.bonMaintenanceId), x.bonMaintenanceId),
      rendu: (x) => {
        const bon = bonsParId.get(x.bonMaintenanceId);
        if (x.bonMaintenanceId == null) return '—';
        return (
          <span className="ept-bon">
            <span className="ept-ref">{refBon(bon, x.bonMaintenanceId)}</span>
            {bon?.titre && <small>{bon.titre}</small>}
          </span>
        );
      },
    },
    {
      cle: 'etat', label: 'État', largeur: 130, valeur: (x) => RANG_ETAT[x.etat] ?? 9, texte: (x) => etatLabel('taches', x.etat),
      rendu: (x) => <StatusPill ton={etatTon('taches', x.etat)}>{etatLabel('taches', x.etat)}</StatusPill>,
    },
    {
      cle: 'echeance', label: 'Échéance', largeur: 190, valeur: (x) => versDate(echeanceDe(x))?.getTime() ?? null, texte: (x) => (echeanceDe(x) ? dateLabel(echeanceDe(x)) : ''),
      rendu: (x) => {
        const s = TERMINEES.includes(x.etat) ? null : statutEcheance(echeanceDe(x));
        return (
          <span className="ept-echeance">
            <span className="ept-date">{echeanceDe(x) ? dateLabel(echeanceDe(x)) : '—'}</span>
            {s && s.niveau !== 'plus-tard' && <StatusPill ton={TON_NIVEAU[s.niveau]}>{s.texte}</StatusPill>}
          </span>
        );
      },
    },
    {
      cle: 'changer', label: 'Changer l’état', triable: false, largeur: 170, recherche: false, filtrable: false, texte: () => '',
      rendu: (x) => (
        <span className="ept-changer" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation">
          <select className="ept-select" value="" disabled={enCours.has(x.id)}
            aria-label={t('Déplacer « {nom} » vers…', { nom: x.designation || '' })}
            onChange={(e) => { if (e.target.value) onDeplacer(x, Number(e.target.value)); }}>
            <option value="" disabled>{t('Déplacer vers…')}</option>
            {COLONNES_KANBAN.filter((c) => c.etat !== x.etat).map((c) => <option key={c.etat} value={c.etat}>{t(c.label)}</option>)}
          </select>
          {enCours.has(x.id) && <Loader2 size={14} className="ep-spin" aria-label={t('Enregistrement…')} />}
        </span>
      ),
    },
    {
      cle: 'actions', label: '', triable: false, largeur: 140, align: 'right', alignement: 'droite', recherche: false, filtrable: false, texte: () => '',
      rendu: (x) => (
        <span className="ept-actions">
          <button type="button" className="ep-ico" onClick={sansClic(() => onApercu(x))} title={t('Aperçu')} aria-label={t('Aperçu')}>
            <Eye size={15} />
          </button>
          {x.bonMaintenanceId != null && (
            <button type="button" className="ep-ouvrir" onClick={sansClic(() => onOuvrirBon(bonsParId.get(x.bonMaintenanceId) || { id: x.bonMaintenanceId }))}>
              <ExternalLink size={14} /> {t('Ouvrir le bon')}
            </button>
          )}
        </span>
      ),
    },
  ];
//   return (
    // <EspaceTableau
    //   colonnes={colonnes}
    //   lignes={taches}
    //   onOuvrir={onApercu}
    //   triInitial={{ cle: 'etat', sens: 'asc' }}
    //   recherchePlaceholder={t('Rechercher une tâche (nom, bon)…')}
    //   vide={t('Aucune tâche ne vous est affectée.')}
    //   ligneClasse={(x) => (TERMINEES.includes(x.etat) ? 'is-termine' : '')}
    // />
  return (
    <PageListe
      sansEntete
      classe="ep-liste"
      titre={t('Mes tâches')}
      colonnes={colonnes}
      lignes={taches}
      onOuvrir={onApercu}
      triInitial={{ cle: 'etat', sens: 'asc' }}
      recherchePlaceholder={t('Rechercher une tâche (nom, bon)…')}
      vide={{ aucun: t('Aucune tâche ne vous est affectée.') }}
      filtres={outils}
      cleStockage="espace-taches"
      nomExport="mes-taches"
    />
  );
}

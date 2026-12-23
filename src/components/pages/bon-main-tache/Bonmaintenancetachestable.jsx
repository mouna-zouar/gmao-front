import { Fragment, useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { DROITS, useDroits } from '../../../constants/privileges';
import bonMaintenanceTacheService from '../../../services/Bonmaintenancetacheservice';
import { useAppSelector, useExecuter } from '../../../store/hooks';
import { bons as moduleBons } from '../../../store/modules/bons';
import ConfirmModal from '../../ui/modals/ConfirmModal';
import Pagination from '../../commun/Pagination';
import PageListe from '../../commun/PageListe';
import BadgeStatut from '../../ui/BadgeStatut/BadgeStatut';
import { t, locale } from '../../../i18n';
import {  Search, SquareKanban, Table2, TriangleAlert, CircleDot, Play, Pause, CheckCircle2, XCircle } from 'lucide-react';
import './Bonmaintenancetachestable.css';

const COLONNES = [
  { etat: 1, label: 'Nouveau', cls: 'nouveau' },
  { etat: 2, label: 'Suspendu', cls: 'suspendu' },
  { etat: 3, label: 'En cours', cls: 'encours' },
  { etat: 4, label: 'Effectué', cls: 'termine' },
  { etat: 10, label: 'Annulé', cls: 'annule' },
];

const CLE_VUE = 'bmk-vue';
function lireVue() {
  try { return window.localStorage.getItem(CLE_VUE) === 'tableau' ? 'tableau' : 'kanban'; } catch { return 'kanban'; }
}
function ecrireVue(v) {
  try { window.localStorage.setItem(CLE_VUE, v); } catch {}
}
const LIMITES_COLONNE = [5, 10, 20, 0];
function lireNombre(cle, defaut, permis) {
  try {
    const n = Number(window.localStorage.getItem(cle));
    return permis.includes(n) && window.localStorage.getItem(cle) !== null ? n : defaut;
  } catch { return defaut; }
}
function ecrireNombre(cle, n) {
  try { window.localStorage.setItem(cle, String(n)); } catch {}
}

const IconeKanban = () => (
  <SquareKanban size={16} strokeWidth={2} aria-hidden="true" />
);
const IconeTableau = () => (
  <Table2 size={16} strokeWidth={2} aria-hidden="true" />
);

const TRIS = {
  bon: (a, b) => String(a.bon).localeCompare(String(b.bon), undefined, { numeric: true }) || (a.t.ordre ?? 0) - (b.t.ordre ?? 0),
  designation: (a, b) => String(a.t.designation || '').localeCompare(String(b.t.designation || '')),
  equipement: (a, b) => String(a.equipement || '').localeCompare(String(b.equipement || '')),
  intervenant: (a, b) => String(a.t.intervenantNom || '').localeCompare(String(b.t.intervenantNom || '')),
  debut: (a, b) => (Date.parse(a.t.dateDebut) || 0) - (Date.parse(b.t.dateDebut) || 0),
  fin: (a, b) => (Date.parse(a.t.dateFin) || 0) - (Date.parse(b.t.dateFin) || 0),
  etat: (a, b) => COLONNES.findIndex((c) => c.etat === a.t.etat) - COLONNES.findIndex((c) => c.etat === b.t.etat),
};

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString(locale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function BonMaintenanceTachesKanban() {
  const peutChanger = useDroits()(DROITS.TACHE_ETAT);
  const navigate = useNavigate();
  const ouvrirBon = (x) => { if (x.bonMaintenanceId != null) navigate(`/bons-maintenance?id=${x.bonMaintenanceId}`); };
  const [taches, setTaches] = useState([]);
  const executer = useExecuter();
  const listeBons = useAppSelector(moduleBons.selecteurs.elements);
  const bonsParId = useMemo(() => Object.fromEntries(listeBons.map((b) => [b.id, b])), [listeBons]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [selId, setSelId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [vue, setVue] = useState(lireVue);
  const [filtreEtat, setFiltreEtat] = useState('tous');
  const [filtreIntervenant, setFiltreIntervenant] = useState('tous');
  const [tri, setTri] = useState({ cle: 'bon', sens: 1 });
  const [pagination, setPagination] = useState({ cle: '', page: 0, enPlus: {} });
  const [tailleTableau, setTailleTableau] = useState(() => lireNombre('bmk-taille', 25, [10, 25, 50, 100]));
  const [limiteColonne, setLimiteColonne] = useState(() => lireNombre('bmk-limite-colonne', 10, LIMITES_COLONNE));

  const changerVue = (v) => { setVue(v); ecrireVue(v); };
  const trierPar = (cle) => setTri((t_) => ({ cle, sens: t_.cle === cle ? -t_.sens : 1 }));

  const [draggingId, setDraggingId] = useState(null);
  const [dragOverEtat, setDragOverEtat] = useState(null);

  const [errorModal, setErrorModal] = useState({ show: false, title: '', message: '' });
  const [confirmModal, setConfirmModal] = useState({
    show: false, title: '', message: '', confirmText: t("Confirmer"), onConfirm: null, error: null, confirming: false,
  });

  useEffect(() => {
    let actif = true;
    Promise.all([
      bonMaintenanceTacheService.getAll(0, 500),
      executer(moduleBons.actions.charger({ params: { page: 0, taille: 500 } })),
    ])
      .then(([tachesPage]) => {
        if (!actif) return;
        setTaches(tachesPage.content ?? []);
      })
      .catch((err) => {
        console.error(err);
        if (actif) setError(t("Impossible de charger les tâches. Vérifie que le serveur est bien lancé."));
      })
      .finally(() => { if (actif) setLoading(false); });
    return () => { actif = false; };
  }, [executer]);

  const appliquerEtat = async (tache, nouvelEtat, { onError } = {}) => {
    const ancienneTache = tache;
    setSavingId(tache.id);
    setTaches((prev) => prev.map((tache_) => (tache_.id === tache.id ? { ...tache_, etat: nouvelEtat } : tache_)));
    try {
      const updated = await bonMaintenanceTacheService.update(tache.id, { ...tache, etat: nouvelEtat });
      setTaches((prev) => prev.map((tache_) => (tache_.id === updated.id ? { ...updated, intervenantNom: tache_.intervenantNom } : tache_)));
      return true;
    } catch (err) {
      console.error(err);
      setTaches((prev) => prev.map((tache_) => (tache_.id === ancienneTache.id ? ancienneTache : tache_)));
      const message = err.response?.data?.message || "Échec du changement d'état de la tâche.";
      if (onError) onError(message);
      else setErrorModal({ show: true, title: t("Changement d'état refusé"), message });
      return false;
    } finally {
      setSavingId(null);
    }
  };

  const closeConfirmModal = () =>
    setConfirmModal((prev) => ({ ...prev, show: false, error: null, confirming: false }));

  const deplacerTache = (tache, nouvelEtat) => {
    if (!tache || tache.etat === nouvelEtat) return;

    if (nouvelEtat === 10) {
      setConfirmModal({
        show: true,
        title: t("Annuler la tâche"),
        message: t('Annuler la tâche « {nom} » ?', { nom: tache.designation }),
        confirmText: t("Annuler la tâche"),
        error: null,
        confirming: false,
        onConfirm: async () => {
          setConfirmModal((prev) => ({ ...prev, confirming: true, error: null }));
          const ok = await appliquerEtat(tache, 10, {
            onError: (message) => setConfirmModal((prev) => ({ ...prev, confirming: false, error: message })),
          });
          if (ok) setConfirmModal((prev) => ({ ...prev, show: false, confirming: false }));
        },
      });
      return;
    }

    appliquerEtat(tache, nouvelEtat);
  };

  const handleDragStart = (e, tache) => {
    setDraggingId(tache.id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(tache.id));
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverEtat(null);
  };

  const handleDragOver = (e, etat) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverEtat !== etat) setDragOverEtat(etat);
  };

  const handleDrop = (e, etat) => {
    e.preventDefault();
    if (!peutChanger) return;
    const id = Number(e.dataTransfer.getData('text/plain')) || draggingId;
    const tache = taches.find((tache_) => tache_.id === id);
    setDraggingId(null);
    setDragOverEtat(null);
    deplacerTache(tache, etat);
  };

  const equipementDe = (tache) => bonsParId[tache.bonMaintenanceId]?.equipementDesignation || '';
  const estCritique = (tache) => bonsParId[tache.bonMaintenanceId]?.priorite === 'P1';

  const intervenantsListe = useMemo(() => {
    const noms = new Set(taches.map((x) => x.intervenantNom).filter(Boolean));
    return [...noms].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
  }, [taches]);
  const sansIntervenant = useMemo(() => taches.some((x) => !x.intervenantNom), [taches]);

  const filteredTaches = useMemo(() => {
    const terme = searchTerm.trim().toLowerCase();
    return taches.filter((tache) => {
      if (bonsParId[tache.bonMaintenanceId]?.etat === 4) return false;
      if (filtreIntervenant === 'aucun' && tache.intervenantNom) return false;
      if (filtreIntervenant !== 'tous' && filtreIntervenant !== 'aucun' && tache.intervenantNom !== filtreIntervenant) return false;
      if (!terme) return true;
      const bon = bonsParId[tache.bonMaintenanceId];
      return (
        (tache.designation?.toLowerCase() || '').includes(terme)
        || (bon?.num?.toLowerCase() || '').includes(terme)
        || (bon?.titre?.toLowerCase() || '').includes(terme)
        || (bon?.equipementDesignation?.toLowerCase() || '').includes(terme)
        || (tache.intervenantNom?.toLowerCase() || '').includes(terme)
      );
    });
  }, [taches, searchTerm, bonsParId, filtreIntervenant]);

  const tachesParEtat = useMemo(() => {
    const map = {};
    COLONNES.forEach((c) => { map[c.etat] = []; });
    filteredTaches.forEach((tache) => {
      if (map[tache.etat]) map[tache.etat].push(tache);
    });
    // Object.values(map).forEach((list) => list.sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0)));
    const critique = (x) => (bonsParId[x.bonMaintenanceId]?.priorite === 'P1' ? 0 : 1);
    Object.values(map).forEach((list) => list.sort((a, b) => (critique(a) - critique(b))
      || ((b.bonMaintenanceId ?? 0) - (a.bonMaintenanceId ?? 0))
      || ((a.ordre ?? 0) - (b.ordre ?? 0))));
    return map;
  }, [filteredTaches, bonsParId]);

  const nomBon = (tache) => {
    const bon = bonsParId[tache.bonMaintenanceId];
    return bon ? (bon.num || bon.titre || t('Bon #{id}', { id: bon.id })) : t('Bon #{id}', { id: tache.bonMaintenanceId });
  };

  const lignesTableau = useMemo(() => {
    const lignes = filteredTaches
      .filter((tache) => filtreEtat === 'tous' || tache.etat === Number(filtreEtat))
      .map((tache) => ({ t: tache, bon: nomBon(tache), equipement: equipementDe(tache) }));
    lignes.sort((a, b) => (Number(estCritique(b.t)) - Number(estCritique(a.t))) || TRIS[tri.cle](a, b) * tri.sens);
    return lignes;
  }, [filteredTaches, filtreEtat, tri, bonsParId]);

  // Revenir à la 1re page (et replier les colonnes) dès qu'un filtre, le tri ou la limite change.
  const clePagination = JSON.stringify([searchTerm, filtreEtat, filtreIntervenant, tri, tailleTableau, limiteColonne]);
  const pageTableau = pagination.cle === clePagination ? pagination.page : 0;
  const enPlus = pagination.cle === clePagination ? pagination.enPlus : {};
  const setPageTableau = (page) => setPagination({ cle: clePagination, page, enPlus });
  const voirPlus = (etat) => setPagination({ cle: clePagination, page: pageTableau, enPlus: { ...enPlus, [etat]: (enPlus[etat] || 0) + limiteColonne } });
  const nbPagesTableau = Math.max(1, Math.ceil(lignesTableau.length / tailleTableau));
  const pageCourante = Math.min(pageTableau, nbPagesTableau - 1);
  const lignesPage = lignesTableau.slice(pageCourante * tailleTableau, (pageCourante + 1) * tailleTableau);
  const changerTaille = (n) => { setTailleTableau(n); ecrireNombre('bmk-taille', n); };
  const changerLimite = (n) => { setLimiteColonne(n); ecrireNombre('bmk-limite-colonne', n); };

  const entete = (cle, libelle) => (
    <th aria-sort={tri.cle === cle ? (tri.sens === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="bmk-th-tri" onClick={() => trierPar(cle)}>
        {libelle}
        <span className="bmk-th-fleche" aria-hidden="true">{tri.cle === cle ? (tri.sens === 1 ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );

  const selectEtat = (tache) => (
    <select
      className="bmk-card-move"
      value={tache.etat}
      disabled={!peutChanger || savingId === tache.id}
      onChange={(e) => deplacerTache(tache, Number(e.target.value))}
      aria-label={t('Changer l\'état de « {nom} »', { nom: tache.designation || '' })}
    >
      {COLONNES.map((c) => (
        <option key={c.etat} value={c.etat}>{t(c.label)}</option>
      ))}
    </select>
  );

  const fenetres = (
    <>
        <ConfirmModal
          show={confirmModal.show}
          onClose={closeConfirmModal}
          onConfirm={confirmModal.onConfirm}
          type="danger"
          title={confirmModal.title}
          message={confirmModal.message}
          confirmText={confirmModal.confirmText}
          error={confirmModal.error}
          confirming={confirmModal.confirming}
        />

        {errorModal.show && (
          <div className="modal-overlay confirm-overlay" onClick={() => setErrorModal({ show: false, title: '', message: '' })}>
            <div className="confirm-modal-container" onClick={(e) => e.stopPropagation()}>
              <div className="confirm-modal-content">
                <div className="confirm-modal-icon-wrapper">
                  <TriangleAlert size={48} strokeWidth={2} className="modal-confirm-icon danger" aria-hidden="true" />
                </div>
                <div className="confirm-modal-text">
                  <h3>{errorModal.title}</h3>
                  <p>{errorModal.message}</p>
                </div>
              </div>
              <div className="confirm-modal-footer">
                <button
                  type="button"
                  className="confirm-btn primary danger"
                  onClick={() => setErrorModal({ show: false, title: '', message: '' })}
                >
                  {t("Fermer")}
                </button>
              </div>
            </div>
          </div>
        )}
    </>
  );

  const libelleEtat = (etat) => t(COLONNES.find((c) => c.etat === etat)?.label || '—');
  const colonnesListe = [
    {
      cle: 'bon', label: 'Bon', valeur: (x) => nomBon(x),
      rendu: (x) => (
        <button type="button" className={`bmk-lien-bon${estCritique(x) ? ' is-critique' : ''}`} onClick={(e) => { e.stopPropagation(); ouvrirBon(x); }}
          title={estCritique(x) ? t('Bon critique : priorité P1 Immédiate') : t('Ouvrir le bon')}>
          {nomBon(x)}
        </button>
      ),
    },
    { cle: 'designation', label: 'Désignation', valeur: (x) => x.designation || '' },
    { cle: 'equipement', label: 'Équipement', valeur: (x) => equipementDe(x), rendu: (x) => equipementDe(x) || '—' },
    {
      cle: 'intervenant', label: 'Intervenant', filtre: 'liste', valeur: (x) => x.intervenantNom || t('Non affectée'),
      rendu: (x) => x.intervenantNom || <span className="bmk-sans-intervenant">{t('Non affectée')}</span>,
    },
    {
      cle: 'debut', label: 'Début', valeur: (x) => (x.dateDebut ? new Date(x.dateDebut).getTime() : null),
      texte: (x) => formatDateTime(x.dateDebut), rendu: (x) => formatDateTime(x.dateDebut),
    },
    {
      cle: 'fin', label: 'Fin', valeur: (x) => (x.dateFin ? new Date(x.dateFin).getTime() : null),
      texte: (x) => formatDateTime(x.dateFin), rendu: (x) => formatDateTime(x.dateFin),
    },
    { cle: 'qte', label: 'Qté', alignement: 'droite', valeur: (x) => x.qte ?? null, rendu: (x) => x.qte ?? '—' },
    {
      cle: 'etat', label: 'État', filtre: 'liste', valeur: (x) => libelleEtat(x.etat),
      rendu: (x) => <BadgeStatut type="tache" valeur={x.etat} taille="petit" />,
    },
    // { cle: 'changer', label: "Changer l'état", triable: false, recherche: false, rendu: (x) => selectEtat(x) },
  ];

  const tacheChoisie = selId != null ? filteredTaches.find((x) => x.id === selId) || null : null;
  const ACTIONS_ETAT = [
    { etat: 1, icone: CircleDot, classe: 'cl-action--bleu' },
    { etat: 3, icone: Play, classe: 'cl-action--teal' },
    { etat: 2, icone: Pause, classe: 'cl-action--orange' },
    { etat: 4, icone: CheckCircle2, classe: 'cl-action--vert' },
    { etat: 10, icone: XCircle, classe: 'cl-action--rouge' },
  ];
  const actionsEtat = peutChanger ? ACTIONS_ETAT.map((a) => ({
    label: libelleEtat(a.etat),
    icone: a.icone,
    classe: a.classe,
    besoinSelection: true,
    desactive: !tacheChoisie || tacheChoisie.etat === a.etat || savingId === tacheChoisie?.id,
    aide: t('Changer l’état de la tâche sélectionnée'),
    onClick: () => { if (tacheChoisie) deplacerTache(tacheChoisie, a.etat); },
  })) : [];

  if (vue === 'tableau') {
    return (
      <>
        <PageListe
          sansEntete
          selection={tacheChoisie}
          onSelection={(x) => setSelId(x?.id ?? null)}
          actions={actionsEtat}
          colonnes={colonnesListe}
          lignes={filteredTaches}
          chargement={loading}
          erreur={error}
          cleStockage="taches-bons"
          nomExport="taches-des-bons"
          recherchePlaceholder={t("Rechercher une tâche, un bon, un équipement ou un intervenant...")}
          vide={{ aucun: t('Aucune tâche'), aucunFiltre: t('Aucune tâche ne correspond à ces filtres.') }}
          filtres={(
            <select className="bmk-filtre-etat" value={filtreIntervenant} onChange={(e) => setFiltreIntervenant(e.target.value)} aria-label={t('Filtrer par intervenant')}>
              <option value="tous">{t('Tous les intervenants')}</option>
              {intervenantsListe.map((nom) => (
                <option key={nom} value={nom}>{t('{nom} ({n})', { nom, n: taches.filter((x) => x.intervenantNom === nom && x.etat !== 10 && bonsParId[x.bonMaintenanceId]?.etat !== 4).length })}</option>
              ))}
              {sansIntervenant && <option value="aucun">{t('Sans intervenant')}</option>}
            </select>
          )}
          finActions={(
                <div className="bmk-vues" role="group" aria-label={t("Affichage")}>
                  <button type="button" className={`bmk-vue ${vue === 'tableau' ? 'is-active' : ''}`} aria-pressed={vue === 'tableau'} onClick={() => changerVue('tableau')}>
                    <IconeTableau /> {t('Tableau')}
                  </button>
                  <button type="button" className={`bmk-vue ${vue === 'kanban' ? 'is-active' : ''}`} aria-pressed={vue === 'kanban'} onClick={() => changerVue('kanban')}>
                    <IconeKanban /> {t('Kanban')}
                  </button>
                </div>
          )}
        />
        {fenetres}
      </>
    );
  }

  return (
    <div className="bmk-container">
      <div className="bmk-toolbar">
        <div className="bmk-search">
          <Search strokeWidth={2} aria-hidden="true" />
          <input
            type="text"
            placeholder={t("Rechercher une tâche, un bon, un équipement ou un intervenant...")}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        {vue === 'tableau' && (
          <select className="bmk-filtre-etat" value={filtreEtat} onChange={(e) => setFiltreEtat(e.target.value)} aria-label={t('Filtrer par état')}>
            <option value="tous">{t('Tous les états')}</option>
            {COLONNES.map((c) => <option key={c.etat} value={c.etat}>{t(c.label)}</option>)}
          </select>
        )}
        {vue === 'kanban' && (
          <select className="bmk-filtre-etat" value={limiteColonne} onChange={(e) => changerLimite(Number(e.target.value))} aria-label={t('Tâches par colonne')}>
            {LIMITES_COLONNE.map((n) => <option key={n} value={n}>{n ? t('{n} par colonne', { n }) : t('Toutes par colonne')}</option>)}
          </select>
        )}
        <select className="bmk-filtre-etat" value={filtreIntervenant} onChange={(e) => setFiltreIntervenant(e.target.value)} aria-label={t('Filtrer par intervenant')}>
          <option value="tous">{t('Tous les intervenants')}</option>
          {intervenantsListe.map((nom) => (
            <option key={nom} value={nom}>{t('{nom} ({n})', { nom, n: taches.filter((x) => x.intervenantNom === nom && x.etat !== 10 && bonsParId[x.bonMaintenanceId]?.etat !== 4).length })}</option>
          ))}
          {sansIntervenant && <option value="aucun">{t('Sans intervenant')}</option>}
        </select>
        <button className="bmk-reset" onClick={() => { setSearchTerm(''); setFiltreEtat('tous'); setFiltreIntervenant('tous'); }}>{t("Réinitialiser")}</button>
        <span className="bmk-badge-total">{t('Total : {n}', { n: vue === 'tableau' ? lignesTableau.length : filteredTaches.length })}</span>

        <div className="bmk-vues" role="group" aria-label={t("Affichage")}>
          <button type="button" className={`bmk-vue ${vue === 'tableau' ? 'is-active' : ''}`} aria-pressed={vue === 'tableau'} onClick={() => changerVue('tableau')}>
            <IconeTableau /> {t('Tableau')}
          </button>
          <button type="button" className={`bmk-vue ${vue === 'kanban' ? 'is-active' : ''}`} aria-pressed={vue === 'kanban'} onClick={() => changerVue('kanban')}>
            <IconeKanban /> {t('Kanban')}
          </button>
        </div>
      </div>

      {error && <div className="bmk-error-banner">{error}</div>}

      {loading ? (
        <div className="bmk-loading">{t("Chargement...")}</div>
      ) : vue === 'tableau' ? (
        <div className="bmk-table-carte">
          {lignesTableau.length === 0 ? (
            <div className="bmk-table-vide">{searchTerm || filtreEtat !== 'tous' || filtreIntervenant !== 'tous' ? t('Aucune tâche ne correspond à ces filtres.') : t('Aucune tâche')}</div>
          ) : (
            <div className="bmk-table-defilement">
              <table className="bmk-table">
                <thead>
                  <tr>
                    {entete('bon', t('Bon'))}
                    {entete('designation', t('Désignation'))}
                    {entete('equipement', t('Équipement'))}
                    {entete('intervenant', t('Intervenant'))}
                    {entete('debut', t('Début'))}
                    {entete('fin', t('Fin'))}
                    <th className="bmk-num">{t('Qté')}</th>
                    {entete('etat', t('État'))}
                    <th>{t("Changer l'état")}</th>
                  </tr>
                </thead>
                <tbody>
                  {lignesPage.map(({ t: tache, bon, equipement }) => (
                    <tr key={tache.id} className={`${savingId === tache.id ? 'is-saving' : ''} ${estCritique(tache) ? 'is-critique' : ''}`.trim()} title={estCritique(tache) ? t('Bon critique : priorité P1 Immédiate') : undefined}>
                      <td className="bmk-td-bon">{bon}</td>
                      <td className="bmk-td-designation">{tache.designation}</td>
                      <td className="bmk-td-equipement" title={equipement}>{equipement || '—'}</td>
                      <td>{tache.intervenantNom || <span className="bmk-sans-intervenant">{t('Non affectée')}</span>}</td>
                      <td className="bmk-td-date">{formatDateTime(tache.dateDebut)}</td>
                      <td className="bmk-td-date">{formatDateTime(tache.dateFin)}</td>
                      <td className="bmk-num">{tache.qte ?? '—'}</td>
                      <td><BadgeStatut type="tache" valeur={tache.etat} taille="petit" /></td>
                      <td>{selectEtat(tache)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={pageCourante} taille={tailleTableau} total={lignesTableau.length} onPage={setPageTableau} onTaille={changerTaille} />
        </div>
      ) : (
        <div className="bmk-board">
          {COLONNES.map((col) => {
            const cartes = tachesParEtat[col.etat];
            const nbVisibles = limiteColonne ? limiteColonne + (enPlus[col.etat] || 0) : cartes.length;
            const cartesVisibles = cartes.slice(0, nbVisibles);
            const restantes = cartes.length - cartesVisibles.length;
            const isOver = dragOverEtat === col.etat && draggingId != null;
            return (
              <section
                key={col.etat}
                className={`bmk-column bmk-column--${col.cls} ${isOver ? 'is-over' : ''}`}
                onDragOver={(e) => handleDragOver(e, col.etat)}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setDragOverEtat(null);
                }}
                onDrop={(e) => handleDrop(e, col.etat)}
              >
                <header className="bmk-column-header">
                  <span className="bmk-column-title">
                    <span className="bmk-column-dot" />
                    {t(col.label)}
                  </span>
                  <span className="bmk-column-count">{cartes.length}</span>
                </header>

                <div className="bmk-column-body">
                  {cartes.length === 0 ? (
                    <div className="bmk-column-empty">{t("Aucune tâche")}</div>
                  ) : (
                    cartesVisibles.map((tache, idx) => {
                      const nouveauBon = idx === 0 || cartesVisibles[idx - 1].bonMaintenanceId !== tache.bonMaintenanceId;
                      return (
                        <Fragment key={tache.id}>
                        {nouveauBon && (
                          <button type="button" className={`bmk-groupe-bon${estCritique(tache) ? ' is-critique' : ''}`} onClick={() => ouvrirBon(tache)} title={t('Ouvrir le bon')}>
                            <strong>{nomBon(tache)}</strong>
                            {equipementDe(tache) && <span>{equipementDe(tache)}</span>}
                          </button>
                        )}
                        <article
                          className={`bmk-card ${draggingId === tache.id ? 'is-dragging' : ''} ${savingId === tache.id ? 'is-saving' : ''} ${estCritique(tache) ? 'is-critique' : ''}`}
                          title={estCritique(tache) ? t('Bon critique : priorité P1 Immédiate') : undefined}
                          draggable={peutChanger && savingId !== tache.id}
                          onDragStart={(e) => handleDragStart(e, tache)}
                          onDragEnd={handleDragEnd}
                        >
                          <div className="bmk-card-bon">{nomBon(tache)}{equipementDe(tache) ? ` · ${equipementDe(tache)}` : ''}</div>
                          <div className="bmk-card-title">
                            {tache.designation}
                          </div>

                          <div className="bmk-card-dates">
                            <span>{formatDateTime(tache.dateDebut)}</span>
                            <span className="bmk-card-arrow">→</span>
                            <span>{formatDateTime(tache.dateFin)}</span>
                          </div>

                          <div className="bmk-card-footer">
                            <span className="bmk-card-infos">
                              {tache.intervenantNom ? <span className="bmk-card-intervenant">{tache.intervenantNom}</span> : null}
                              {tache.qte != null ? <span className="bmk-card-qte">{t('Qté')} {tache.qte}</span> : null}
                            </span>

                            {selectEtat(tache)}
                          </div>
                        </article>
                        </Fragment>
                      );
                    })
                  )}
                  {restantes > 0 && (
                    <button type="button" className="bmk-voir-plus" onClick={() => voirPlus(col.etat)}>
                      {t('Voir plus ({n})', { n: restantes })}
                    </button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {fenetres}
    </div>
  );
}
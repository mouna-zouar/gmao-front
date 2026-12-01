import { useEffect, useMemo, useRef, useState } from 'react';
import { exporterExcel } from '../../../utils/exportExcel';
import { useSearchParams } from 'react-router-dom';
import {
  
  Plus,
  Edit,
  Trash2,
  Eye,
  Link,
  XCircle,
  Search,
  Filter,
  FileSpreadsheet,
  Printer,

  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Building2,
  Calendar,
  RefreshCw,
  Info,
  UserCheck,
  ChevronDown,
  Workflow,
  PlayCircle,
  CheckCircle2,
  Lock,
  RotateCcw,
  Power,
  MapPin,
} from 'lucide-react';
import FiltreLieu, { useCarteLieux, useFiltreLieu } from '../../ui/FiltreLieu/FiltreLieu';
import { cheminLieu, lieuDeLigne } from '../../../services/lieuxCache';
import { DROITS, useDroits } from '../../../constants/privileges';
import { useActionsReclamation, actionsPossibles, estAffectee, reclamationVerrouillee, nomGroupe, nomTechnicien } from './ReclamationActions';
import { ICONES_MODULES } from '../../../constants/modules';
import reclamationService from '../../../services/Reclamationservice';
import ReclamationModal from '../../ui/modals/Reclamationmodal';
import lectureService from '../../../services/lectureService';
import ReclamationDetails from './Reclamationdetails';
import BonMaintenanceDetails from '../bonmaintenance/BonMaintenanceDetailsDiffere';
import AssociateBonMaintenanceModal from '../../ui/modals/AssociateBonMaintenanceModal';
import BonMaintenanceModal from '../../ui/modals/Bonmaintenancemodal';
import bonMaintenanceFullService from '../../../services/Bonmaintenancefullservice';
import reclamationBonMaintenanceService from '../../../services/Reclamationbonmaintenanceservice';
import ConfirmModal from '../../ui/modals/ConfirmModal';
import ReclamationCreeeModal from '../../ui/modals/ReclamationCreeeModal';
import ColumnSettingsModal from '../../ui/modals/ColumnSettingsModal';
import { Modale } from '../../commun';
import { RemiseEnServiceTab } from '../bonmaintenance/onglets/RemiseEnServiceTab';
import { t, tp, locale } from '../../../i18n';
import BadgeStatut from '../../ui/BadgeStatut/BadgeStatut';
import { STATUTS, optionsStatut } from '../../../constants/statuts';
import { imprimerListe } from '../../../utils/imprimerListe';
import VuesListe from '../../ui/Listes/VuesListe';
import CartesListe from '../../ui/Listes/CartesListe';
import SelectionMultiple, { CaseSelection } from '../../ui/Listes/SelectionMultiple';
import { useVueActive } from '../../ui/Listes/stockageVues';
import { contexteUtilisateur, vuesReclamations } from '../../ui/Listes/vuesMetier';
import './Reclamations.css';
import Pagination from '../../commun/Pagination';
import EtatLecture, { ResumeLecture } from '../../commun/EtatLecture';
import LignesChargement from '../../commun/LignesChargement';
import {
  AnnonceCopie, BoutonFiltresColonnes, BoutonMenuColonne, BoutonTri, ChampFiltre, choixColonnes, filtrerParColonnes, useFiltresColonnes,
} from '../../commun/TableauColonnes';
import { useAppSelector, useExecuter } from '../../../store/hooks';
import { reclamations as moduleReclamations, PARAMS_LISTE_RECLAMATIONS } from '../../../store/modules/reclamations';

const ETATS_STATS = optionsStatut('reclamation');

const ETAT_LABELS = Object.fromEntries(Object.entries(STATUTS.reclamation).map(([k, v]) => [k, v.libelle]));

const NIVEAU_LABELS = {
  1: 'Faible',
  2: 'Moyenne',
  3: 'Élevée',
};

function etatLabel(etat) {
  return ETAT_LABELS[etat] ?? t('État {n}', { n: etat });
}

function niveauLabel(niveau) {
  if (niveau == null) return '—';
  return NIVEAU_LABELS[niveau] ?? t('Niveau {n}', { n: niveau });
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function personnelLabel(r) {
  return nomTechnicien(r);
}

function equipementLabel(r) {
  if (r.equipementDesignation) return r.equipementDesignation;
  return r.lotArticleImmobilistationId != null ? t('Équipement #{id}', { id: r.lotArticleImmobilistationId }) : '';
}

function codePanneLabel(r) {
  if (!r.codePanneCode) return '';
  return r.codePanneLibelle ? `${r.codePanneCode} · ${r.codePanneLibelle}` : r.codePanneCode;
}

const RECLAMATION_COLUMNS_DEFAULT = [
  { key: 'num',         label: 'Numéro',            visible: true, searchable: true  },
  { key: 'description', label: 'Description',       visible: true, searchable: true  },
  { key: 'equipement',  label: 'Équipement',        visible: true, searchable: true  },
  { key: 'codePanne',   label: 'Code panne',        visible: true, searchable: true  },
  { key: 'lieu',        label: 'Lieu',              visible: false, searchable: true },
  { key: 'service',     label: 'Service',           visible: true, searchable: false },
  { key: 'criticite',   label: 'Criticité',         visible: true, searchable: false },
  { key: 'urgence',     label: 'Urgence',           visible: true, searchable: false },
  { key: 'groupe',      label: 'Groupe',            visible: true, searchable: true  },
  { key: 'personnel',   label: 'Technicien',        visible: true, searchable: true  },
  { key: 'date',        label: 'Date',              visible: true, searchable: false },
  { key: 'etat',        label: 'État',              visible: true, searchable: false },
  { key: 'lecture',     label: 'Lu',                visible: true, searchable: false },
];

function getColumnSearchValue(r, key) {
  switch (key) {
    case 'num':         return r.num || '';
    case 'description': return r.description || '';
    case 'equipement':  return equipementLabel(r);
    case 'codePanne':   return codePanneLabel(r);
    case 'lieu':        return r.lieuChemin || '';
    case 'service':     return r.serviceNom || r.service?.description || '';
    case 'criticite':   return niveauLabel(r.criticite);
    case 'urgence':     return niveauLabel(r.urgence);
    case 'groupe':      return nomGroupe(r);
    case 'personnel':   return personnelLabel(r);
    case 'date':        return formatDate(r.date);
    case 'etat':        return etatLabel(r.etat);
    default:            return '';
  }
}

const COLONNES_TEXTE = RECLAMATION_COLUMNS_DEFAULT.map((c) => ({
  cle: c.key,
  label: c.label,
  filtre: ['num', 'description', 'titre', 'equipement', 'lieu'].includes(c.key) ? 'texte' : (['criticite', 'urgence', 'priorite', 'etat', 'lecture', 'codePanne'].includes(c.key) ? 'liste' : undefined),
  texte: (r) => (c.key === 'lecture' ? (r.dateLecture ? t('Lu') : t('Non lu')) : t(getColumnSearchValue(r, c.key))),
}));
const COLONNE_TEXTE = Object.fromEntries(COLONNES_TEXTE.map((c) => [c.cle, c]));

const SORTABLE_COLUMNS = {
  num:         (r) => r.num || '',
  description: (r) => r.description || '',
  equipement:  (r) => equipementLabel(r),
  codePanne:   (r) => r.codePanneCode || '',
  lieu:        (r) => r.lieuChemin || '',
  service:     (r) => r.serviceNom || r.service?.description || '',
  criticite:   (r) => r.criticite ?? -1,
  urgence:     (r) => r.urgence ?? -1,
  groupe:      (r) => nomGroupe(r),
  personnel:   (r) => personnelLabel(r),
  date:        (r) => (r.date ? new Date(r.date).getTime() : 0),
  etat:        (r) => r.etat ?? -1,
  lecture:     (r) => (r.dateLecture ? 1 : 0),
};

export default function Reclamations() {
  const executer = useExecuter();
  const reclamationsBrutes = useAppSelector(moduleReclamations.selecteurs.elements);
  const statutReclamations = useAppSelector(moduleReclamations.selecteurs.statut);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const fc = useFiltresColonnes('reclamations');
  const [etatFilter, setEtatFilter] = useState('all');
  const [lieuFilter, setLieuFilter] = useState('');
  const carteLieux = useCarteLieux();
  const dansLieu = useFiltreLieu(carteLieux, lieuFilter);
  const reclamations = useMemo(() => (carteLieux
    ? reclamationsBrutes.map((r) => {
      const lieuChemin = cheminLieu(carteLieux, lieuDeLigne(carteLieux, r.lieuId, r.lotArticleImmobilistationId)) || '';
      return lieuChemin === (r.lieuChemin || '') ? r : { ...r, lieuChemin };
    })
    : reclamationsBrutes), [reclamationsBrutes, carteLieux]);

  const [sortColumn, setSortColumn] = useState('date');
  const [sortDirection, setSortDirection] = useState('desc');

  const [moi] = useState(contexteUtilisateur);
  const [vueId, setVueId] = useVueActive('reclamations', moi.cle, 'toutes');
  const vuesListe = useMemo(() => vuesReclamations(moi), [moi]);
  const vueCourante = vuesListe.find((v) => v.id === vueId) || vuesListe[0];
  const choisirVue = (id, reglages) => {
    setVueId(id);
    if (!reglages) return;
    setSearchTerm(reglages.recherche ?? '');
    setEtatFilter(String(reglages.etat ?? 'all'));
    if (reglages.tri) { setSortColumn(reglages.tri); setSortDirection(reglages.sens || 'asc'); }
  };

  const [columnSettings, setColumnSettings] = useState(RECLAMATION_COLUMNS_DEFAULT);
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const [columnSettingsInstanceKey, setColumnSettingsInstanceKey] = useState(0);

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const [selectedReclamation, setSelectedReclamation] = useState(null);
  const [remiseReclamation, setRemiseReclamation] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsData, setDetailsData] = useState(null);
  const [bonLie, setBonLie] = useState(null);
  useEffect(() => {
    const id = selectedReclamation?.id;
    if (!id) { setBonLie(null); return undefined; }
    if (detailsOpen) return undefined;
    if (selectedReclamation.bonMaintenanceId) { setBonLie({ reclamationId: id, bon: { id: selectedReclamation.bonMaintenanceId } }); return undefined; }
    let annule = false;
    reclamationBonMaintenanceService.getBonMaintenancesByReclamation(id)
      .then((bons) => { if (!annule) setBonLie({ reclamationId: id, bon: (bons ?? [])[0] || null }); })
      .catch((e) => { console.error('[GMAO réclamations] Bon lié :', e); if (!annule) setBonLie({ reclamationId: id, bon: null }); });
    return () => { annule = true; };
  }, [selectedReclamation?.id, selectedReclamation?.bonMaintenanceId, detailsOpen]);
  const bonDeLaSelection = bonLie && bonLie.reclamationId === selectedReclamation?.id ? bonLie.bon : null;
  const [modalOpen, setModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [associateOpen, setAssociateOpen] = useState(false);
  const [createBonOpen, setCreateBonOpen] = useState(false);

  const [bonOuvert, setBonOuvert] = useState(null);

  const [reclamationCreee, setReclamationCreee] = useState(null);
  const [confirmModal, setConfirmModal] = useState({
    show: false,
    type: 'warning',
    title: '',
    message: '',
    confirmText: t("Confirmer"),
    onConfirm: null,
  });

  const load = async ({ forcer = true } = {}) => {
    if (forcer || statutReclamations !== 'pret') setLoading(true);
    setError(null);
    try {
      await executer(moduleReclamations.actions.charger({ params: PARAMS_LISTE_RECLAMATIONS, forcer }));
    } catch (err) {
      console.error(err);
      setError(t("Impossible de charger les réclamations. Vérifie que le serveur est bien lancé."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load({ forcer: false });
  }, []);

  const choixCol = useMemo(() => choixColonnes(COLONNES_TEXTE, reclamations), [reclamations]);
  const filteredReclamations = useMemo(() => {
    const searchableCols = columnSettings.filter((c) => c.searchable).map((c) => c.key);
    const term = searchTerm.trim().toLowerCase();

    const filtered = reclamations.filter((r) => {
      const matchesSearch = !term
        || searchableCols.some((key) => getColumnSearchValue(r, key).toLowerCase().includes(term));

      const matchesEtat = etatFilter === 'all' || String(r.etat) === etatFilter;
      const matchesVue = !vueCourante.filtre || vueCourante.filtre(r);

      return matchesSearch && matchesEtat && matchesVue && dansLieu(r);
    });

    const parColonne = filtrerParColonnes(filtered, COLONNES_TEXTE, fc.filtres, choixCol);
    const extractor = sortColumn ? SORTABLE_COLUMNS[sortColumn] : null;
    if (!extractor) return parColonne;

    const sorted = [...parColonne].sort((a, b) => {
      const va = extractor(a);
      const vb = extractor(b);
      if (typeof va === 'string') return va.localeCompare(vb, 'fr', { sensitivity: 'base', numeric: true });
      return va - vb;
    });
    return sortDirection === 'desc' ? sorted.reverse() : sorted;
  }, [reclamations, searchTerm, etatFilter, columnSettings, sortColumn, sortDirection, vueCourante, fc.filtres, choixCol, dansLieu]);

  const totalPages = Math.max(1, Math.ceil(filteredReclamations.length / pageSize));

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, etatFilter, lieuFilter, sortColumn, sortDirection, vueId, fc.filtres]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedReclamations = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredReclamations.slice(start, start + pageSize);
  }, [filteredReclamations, currentPage]);

  const goToPage = (page) => {
    setCurrentPage(Math.min(Math.max(1, page), totalPages));
  };


  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (column) => {
    if (sortColumn !== column) return <ArrowUpDown size={13} className="reclamations-sort-icon" />;
    return sortDirection === 'asc'
      ? <ArrowUp size={13} className="reclamations-sort-icon active" />
      : <ArrowDown size={13} className="reclamations-sort-icon active" />;
  };

  const openColumnSettings = () => {
    setColumnSettingsInstanceKey((k) => k + 1);
    setShowColumnSettings(true);
  };

  const toggleColumnVisibility = (key) => {
    setColumnSettings((prev) => prev.map((c) => (c.key === key ? { ...c, visible: !c.visible } : c)));
  };

  const toggleColumnSearchability = (key) => {
    setColumnSettings((prev) => prev.map((c) => (c.key === key ? { ...c, searchable: !c.searchable } : c)));
  };

  const visibleColumns = columnSettings.filter((c) => c.visible);

  const bonInitialValues = useMemo(() => {
    if (!selectedReclamation) return null;
    const r = selectedReclamation;
    return {
      titre: r.num ? t('Réclamation {num}', { num: r.num }) : t('Réclamation #{id}', { id: r.id }),
      description: r.description || '',
      urgence: r.urgence ?? '',
      lotArticleImmobilistationId: r.lotArticleImmobilistationId ?? '',
      serviceId: r.serviceId ?? '',
      serviceNom: r.serviceNom || r.service?.description || '',
      intervenants: [r.personnelAffecteId, ...(r.groupePersonnels || []).map((m) => m.id)]
        .filter((id, i, l) => id != null && l.findIndex((x) => String(x) === String(id)) === i)
        .map((id, i) => ({
          _id: Date.now() + i, personnelId: String(id), sousTraitantId: '', dateDebutIntervention: '', dateFinIntervention: '',
          nbrHeure: '', coutUnitaire: '', forfait: '', commentaire: '',
        })),
    };
  }, [selectedReclamation]);

  const TABLE_COLUMNS_DEF = {
    num: { cell: (r) => <td key="num" className="liste-num">{r.num || '—'}</td> },
    description: { cell: (r) => <td key="description" className="reclamations-desc-cell">{t(r.description)}</td> },
    equipement: {
      cell: (r) => {
        const nom = equipementLabel(r);
        if (nom) return <td key="equipement" className="reclamations-equipement-cell" title={nom}>{nom}</td>;
        return (
          <td key="equipement" className="reclamations-equipement-cell">
            {r.lieuChemin
              ? <span className="reclamations-sans-equipement" title={t('Réclamation sur un lieu, sans équipement')}><MapPin size={13} />{r.lieuChemin}</span>
              : '—'}
          </td>
        );
      },
    },
    codePanne: {
      cell: (r) => (
        <td key="codePanne">
          {r.codePanneCode
            ? <span className="reclamations-code-panne" title={codePanneLabel(r)}>{r.codePanneCode}</span>
            : '—'}
        </td>
      ),
    },
    lieu: { cell: (r) => <td key="lieu" className="reclamations-lieu-cell" title={r.lieuChemin || ''}>{r.lieuChemin || '—'}</td> },
    service: { cell: (r) => <td key="service">{r.serviceNom || r.service?.description || '—'}</td> },
    criticite: { cell: (r) => <td key="criticite">{r.criticite ? <BadgeStatut type="niveau" valeur={r.criticite} taille="petit" /> : '—'}</td> },
    urgence: { cell: (r) => <td key="urgence">{r.urgence ? <BadgeStatut type="niveau" valeur={r.urgence} taille="petit" /> : '—'}</td> },
    groupe: { cell: (r) => <td key="groupe">{nomGroupe(r) || '—'}</td> },
    personnel: {
      cell: (r) => (
        <td key="personnel">
          {personnelLabel(r) || (estAffectee(r) ? '—' : <span className="reclamations-non-affectee">{t('Non affectée')}</span>)}
        </td>
      ),
    },
    date: {
      cell: (r) => (
        <td key="date">
          <span className="reclamations-date-cell"><Calendar size={14} />{formatDate(r.date)}</span>
        </td>
      ),
    },
    etat: {
      cell: (r) => (
        <td key="etat">
          <BadgeStatut type="reclamation" valeur={r.etat} />
        </td>
      ),
    },
    lecture: {
      cell: (r) => (
        <td key="lecture">
          <EtatLecture objet={r} compact actif={[0, 5, 1].includes(Number(r.etat ?? 0))} responsable={personnelLabel(r) || r.groupeNom || ''} />
        </td>
      ),
    },
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setEtatFilter('all');
    setLieuFilter('');
    setVueId('toutes');
    fc.vider();
  };

  const handleRowClick = (reclamation) => {
    const deselection = selectedReclamation?.id === reclamation.id;
    setSelectedReclamation(deselection ? null : reclamation);
    setCoches((prev) => {
      const suite = new Set(prev);
      if (deselection) suite.delete(reclamation.id); else suite.add(reclamation.id);
      return suite;
    });
  };

  const openCreate = () => {
    setSelectedReclamation(null);
    setModalOpen(true);
  };

  const openEdit = () => {
    if (!selectedReclamation) return;
    setModalOpen(true);
  };

  const openAssociate = () => {
    if (!selectedReclamation) return;
    setAssociateOpen(true);
  };

  const openCreateBon = () => {
    if (!selectedReclamation) return;
    setCreateBonOpen(true);
  };

  const handleCreateBon = async (payload, children) => {
    if (!selectedReclamation) return;
    const result = await bonMaintenanceFullService.createFull(payload, children || {});
    const bon = result.bonMaintenance;

    try {
      await reclamationBonMaintenanceService.link(selectedReclamation.id, bon.id);
    } catch (err) {
      console.error(err);
      alert(t('Le bon {num} a été créé, mais son association à la réclamation a échoué. Utilisez le bouton « Associer » pour le lier manuellement.', { num: bon.num || `#${bon.id}` }));
    }

    if (result.errors.length > 0) {
      const summary = result.errors.map((e) => `- ${e.type} #${e.index + 1}`).join('\n');
      alert(t("Le bon a été créé, mais {n} élément(s) n'ont pas pu être ajoutés :", { n: result.errors.length }) + `\n${summary}`);
    }

    await apresAction();
  };

  const rechargerDetails = async (id, { silencieux = false } = {}) => {
    if (!silencieux) {
      setDetailsLoading(true);
      setDetailsData(null);
    }
    try {
      let data;
      try {
        const r = await lectureService.resumeReclamation(id);
        data = { ...r.details, __resume: { historique: r.historique ?? [], equipement: r.equipement ?? null, lecture: r.lecture ?? null } };
      } catch (e) {
        if (e?.response?.status !== 404 && e?.response?.status !== 405) throw e;
        data = await reclamationService.getWithBonMaintenance(id);
      }
      setDetailsData(data);
      const rec = data?.reclamation ?? data;
      if (rec?.id) setSelectedReclamation(rec);
    } catch (err) {
      console.error('Erreur chargement des détails :', err);
      alert(t("Impossible de charger les détails de cette réclamation."));
      setDetailsOpen(false);
    } finally {
      setDetailsLoading(false);
    }
  };

  const openDetails = async (reclamation = selectedReclamation) => {
    if (!reclamation) return;
    setSelectedReclamation(reclamation);
    setDetailsOpen(true);
    await rechargerDetails(reclamation.id);
  };

  const [parametres, setParametres] = useSearchParams();
  const idLien = Number(parametres.get('id')) || null;

  const etatLien = parametres.get('etat');
  const vueLien = parametres.get('vue');
  useEffect(() => {
    if (etatLien == null && vueLien == null) return;
    setSearchTerm('');
    fc.vider();
    setEtatFilter(etatLien != null && /^\d+$/.test(etatLien) ? etatLien : 'all');
    setVueId(vueLien && vuesListe.some((v) => v.id === vueLien) ? vueLien : 'toutes');
    const reste = new URLSearchParams(parametres);
    reste.delete('etat');
    reste.delete('vue');
    setParametres(reste, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etatLien, vueLien]);

  const fermerDetails = () => {
    setDetailsOpen(false);
    setDetailsData(null);
    setSelectedReclamation(null);
    if (parametres.has('id')) setParametres({}, { replace: true });
  };

  useEffect(() => {
    if (idLien) openDetails({ id: idLien });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idLien]);


  const apresAction = async () => {
    await load();
    if (detailsOpen && selectedReclamation) {
      await rechargerDetails(selectedReclamation.id, { silencieux: true });
    } else {
      setSelectedReclamation(null);
    }
  };

  const handleSave = async (payload) => {
    if (selectedReclamation) {
      await executer(moduleReclamations.actions.modifier({ id: selectedReclamation.id, donnees: payload }));
    } else {
      const saved = await executer(moduleReclamations.actions.creer(payload));
      setReclamationCreee(saved || {});
    }

    await apresAction();
  };

  const closeConfirmModal = () => setConfirmModal((prev) => ({ ...prev, show: false, error: null, confirming: false }));

  const handleDelete = () => {
    if (!selectedReclamation || isDeleting) return;
    setConfirmModal({
      show: true,
      type: 'danger',
      title: t("Supprimer la réclamation"),
      message: t('Supprimer la réclamation « {num} » ? Cette action est irréversible.', { num: selectedReclamation.num || selectedReclamation.id }),
      confirmText: t("Supprimer"),
      onConfirm: async () => {
        closeConfirmModal();
        setIsDeleting(true);
        try {
          await executer(moduleReclamations.actions.supprimer(selectedReclamation.id));
          setSelectedReclamation(null);
          setDetailsOpen(false);
          setDetailsData(null);
        } catch (err) {
          console.error(err);
          alert(t("Échec de la suppression de cette réclamation."));
        } finally {
          setIsDeleting(false);
        }
      },
    });
  };

  const [coches, setCoches] = useState(() => new Set());
  const [derniereCoche, setDerniereCoche] = useState(null);
  const cochesValides = useMemo(() => reclamations.filter((r) => coches.has(r.id)).map((r) => r.id), [reclamations, coches]);
  const basculerCoche = (rec, index, plage) => {
    setCoches((prev) => {
      const suite = new Set(prev);
      const cocher = !prev.has(rec.id);
      if (plage && derniereCoche != null) {
        const [a, b] = [Math.min(derniereCoche, index), Math.max(derniereCoche, index)];
        paginatedReclamations.slice(a, b + 1).forEach((x) => (cocher ? suite.add(x.id) : suite.delete(x.id)));
      } else if (cocher) suite.add(rec.id);
      else suite.delete(rec.id);
      return suite;
    });
    setDerniereCoche(index);
  };
  const pageCochee = paginatedReclamations.length > 0 && paginatedReclamations.every((r) => coches.has(r.id));
  const pagePartielle = !pageCochee && paginatedReclamations.some((r) => coches.has(r.id));
  const basculerPage = () => setCoches((prev) => {
    const suite = new Set(prev);
    paginatedReclamations.forEach((r) => (pageCochee ? suite.delete(r.id) : suite.add(r.id)));
    return suite;
  });
  const toutCocher = () => setCoches(new Set(filteredReclamations.map((r) => r.id)));
  const viderCoches = () => { setCoches(new Set()); setDerniereCoche(null); };

  const demanderSuppression = (ids, erreur = null) => {
    const apercu = reclamations.filter((r) => ids.includes(r.id)).slice(0, 5).map((r) => r.num || `#${r.id}`).join(', ');
    setConfirmModal({
      show: true,
      type: 'danger',
      title: ids.length === 1 ? t('Supprimer la réclamation') : t('Supprimer {n} réclamations', { n: ids.length }),
      message: ids.length === 1
        ? t('Supprimer la réclamation « {num} » ? Cette action est irréversible.', { num: apercu })
        : `${t('Supprimer les {n} réclamations sélectionnées ? Cette action est irréversible.', { n: ids.length })} (${apercu}${ids.length > 5 ? '…' : ''})`,
      confirmText: erreur ? t('Réessayer') : t('Supprimer la sélection'),
      error: erreur,
      confirming: false,
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, confirming: true, error: null }));
        setIsDeleting(true);
        try {
          const resultats = await Promise.allSettled(ids.map((id) => executer(moduleReclamations.actions.supprimer(id))));
          const supprimees = ids.filter((_, i) => resultats[i].status === 'fulfilled');
          const echecs = ids.filter((_, i) => resultats[i].status === 'rejected');
          if (selectedReclamation && supprimees.includes(selectedReclamation.id)) {
            setSelectedReclamation(null);
            setDetailsOpen(false);
            setDetailsData(null);
          }
          setCoches(new Set(echecs));
          if (echecs.length === 0) {
            closeConfirmModal();
          } else {
            const raison = resultats.find((r) => r.status === 'rejected')?.reason?.response?.data?.message;
            demanderSuppression(
              echecs,
              t('Supprimées : {ok} · non supprimées : {ko} (elles restent cochées).', { ok: supprimees.length, ko: echecs.length }) + (raison ? ` ${raison}` : ''),
            );
          }
        } finally {
          setIsDeleting(false);
        }
      },
    });
  };

  const handleDeleteSelection = () => {
    if (!cochesValides.length || isDeleting) return;
    demanderSuppression(cochesValides);
  };

  const actionsRec = useActionsReclamation(async (resultat, nom) => {
    if (nom === 'prendre' && !detailsOpen && resultat?.id) {
      await load();
      await openDetails(resultat);
      return;
    }
    await apresAction();
  });
  const aDroit = useDroits();
  const peutSaisir = aDroit(DROITS.RECLAMATION_AJOUTER);
  const possibles = actionsPossibles(selectedReclamation, aDroit);
  const lancerAction = (nom) => actionsRec.lancer(nom, selectedReclamation);

  const donneesTableau = () => {
    const entetes = ['Numéro', 'Description', 'Équipement', 'Code panne', 'Lieu', 'Criticité', 'Urgence', 'Groupe', 'Technicien', 'Date', 'État'].map((e) => t(e));
    const lignes = filteredReclamations.map((r) => [
      r.num || '',
      (r.description || ''),
      equipementLabel(r),
      codePanneLabel(r),
      r.lieuChemin || '',
      t(niveauLabel(r.criticite)),
      t(niveauLabel(r.urgence)),
      nomGroupe(r),
      personnelLabel(r),
      formatDate(r.date),
      t(etatLabel(r.etat)),
    ]);
    return { entetes, lignes };
  };

  const handleExportExcel = () => {
    const { entetes, lignes } = donneesTableau();
    exporterExcel({ fichier: 'reclamations', entetes, lignes, feuille: t('Réclamations') });
  };

  const handleImprimerListe = () => {
    const { entetes, lignes } = donneesTableau();
    imprimerListe({
      titre: t('Réclamations'),
      colonnes: entetes,
      lignes,
      filtres: [
        { label: t('Vue'), valeur: vueCourante.filtre ? t(vueCourante.label) : '' },
        { label: t('Recherche'), valeur: searchTerm.trim() },
        { label: t('État'), valeur: etatFilter !== 'all' ? t(etatLabel(Number(etatFilter))) : '' },
        ...COLONNES_TEXTE.filter((c) => fc.actif(c.cle)).map((c) => ({ label: t(c.label), valeur: fc.filtres[c.cle].trim() })),
      ],
    });
  };


  if (bonOuvert) {
    return (
      <BonMaintenanceDetails
        bonMaintenance={bonOuvert}
        onBack={() => {
          setBonOuvert(null);
          if (selectedReclamation) rechargerDetails(selectedReclamation.id, { silencieux: true });
        }}
      />
    );
  }

  return (
    <>
    {detailsOpen ? (
      <ReclamationDetails
        data={detailsData}
        loading={detailsLoading}
        validating={actionsRec.enCours}
        onBack={fermerDetails}
        onModifier={openEdit}
        onAction={lancerAction}
        onCreerBon={openCreateBon}
        onAssocier={openAssociate}
        onOuvrirBon={(bon) => setBonOuvert(bon)}
        ongletInitial={parametres.get('chat') === '1' ? 'chat' : null}
      />
    ) : (
    <div className="reclamations-container">

      <div className="reclamations-header-card">
        <div className="reclamations-header-title-box">
          <button
            type="button"
            className="reclamations-header-icon reclamations-header-icon-btn"
            onClick={openColumnSettings}
            title={t("Paramètres des colonnes")}
            aria-label={t("Paramètres des colonnes")}
          >
            <ICONES_MODULES.reclamations size={24} />
          </button>
          <div>
            <h2>{t("Réclamations")}</h2>
            <p className="reclamations-header-subtitle">
              {t("Gestion des réclamations")}
            </p>
          </div>
        </div>
        <div className="reclamations-header-vues">
          <VuesListe
            liste="reclamations"
            userKey={moi.cle}
            vues={vuesListe}
            items={reclamations}
            chargement={loading}
            vueActive={vueCourante.id}
            reglages={{ recherche: searchTerm, etat: etatFilter, tri: sortColumn, sens: sortDirection }}
            onChoisir={choisirVue}
            max={3}
          />
        </div>
      </div>

      <div className="reclamations-actions-bar">
        {peutSaisir && (
        <button className="reclamations-action-btn ajouter" onClick={openCreate}>
          <Plus size={18} />
          <span>{t("Ajouter")}</span>
        </button>
        )}

        {peutSaisir && (
        <button
          className={`reclamations-action-btn modifier ${!selectedReclamation || reclamationVerrouillee(selectedReclamation) ? 'disabled' : ''}`}
          disabled={!selectedReclamation || reclamationVerrouillee(selectedReclamation)}
          title={reclamationVerrouillee(selectedReclamation) ? t('Cette réclamation est résolue ou clôturée : elle ne peut plus être modifiée.') : undefined}
          onClick={openEdit}
        >
          <Edit size={18} />
          <span>{t("Modifier")}</span>
        </button>
        )}

        <button
          className={`reclamations-action-btn details ${!selectedReclamation ? 'disabled' : ''}`}
          disabled={!selectedReclamation}
          onClick={() => openDetails()}
        >
          <Eye size={18} />
          <span>{t("Détails")}</span>
        </button>

        {aDroit(DROITS.RECLAMATION_AFFECTER) && (
        <button
          className={`reclamations-action-btn affecter ${!possibles.affecter ? 'disabled' : ''}`}
          disabled={!possibles.affecter}
          onClick={() => lancerAction('affecter')}
          title={t("Affecter à un groupe et/ou un technicien")}
        >
          <UserCheck size={18} />
          <span>{estAffectee(selectedReclamation) ? t("Réaffecter") : t("Affecter")}</span>
        </button>
        )}

        <MenuCycle
          possibles={possibles}
          desactive={!selectedReclamation || actionsRec.enCours}
          onChoisir={lancerAction}
        />

        {aDroit(DROITS.BON_AJOUTER_MODIFIER) && (
        <button
          className={`reclamations-action-btn associer ${!selectedReclamation || reclamationVerrouillee(selectedReclamation) ? 'disabled' : ''}`}
          disabled={!selectedReclamation || reclamationVerrouillee(selectedReclamation)}
          onClick={openAssociate}
          title={t("Lier un bon de maintenance existant (vaut prise en charge)")}
        >
          <Link size={18} />
          <span>{t("Associer")}</span>
        </button>
        )}

        <button
          className={`reclamations-action-btn remise ${!bonDeLaSelection ? 'disabled' : ''}`}
          disabled={!bonDeLaSelection}
          onClick={() => setRemiseReclamation({ ...selectedReclamation, bonMaintenanceId: bonDeLaSelection.id, bonNum: bonDeLaSelection.num })}
          title={selectedReclamation && bonLie && !bonDeLaSelection ? t("Aucun bon de maintenance lié à cette réclamation") : t("Demander ou faire la remise en service du bon de maintenance")}
        >
          <Power size={18} />
          <span>{t("Remise en service")}</span>
        </button>

        <div className="reclamations-actions-divider" />

        {peutSaisir && (
        <button
          className={`reclamations-action-btn supprimer ${(!selectedReclamation || isDeleting || reclamationVerrouillee(selectedReclamation)) ? 'disabled' : ''}`}
          disabled={!selectedReclamation || isDeleting || reclamationVerrouillee(selectedReclamation)}
          title={reclamationVerrouillee(selectedReclamation) ? t('Cette réclamation est résolue ou clôturée : elle ne peut plus être modifiée.') : undefined}
          onClick={handleDelete}
        >
          <Trash2 size={18} />
          <span>{t("Supprimer")}</span>
        </button>
        )}

        {!selectedReclamation && (
          <span className="reclamations-no-selection-message">
            <Info size={16} />
            {t("Sélectionnez une réclamation pour voir les actions disponibles")}
          </span>
        )}
      </div>


      <div className="reclamations-filter-panel">
        <div className="reclamations-filter-group">
          <span className="reclamations-filter-label">{t("Recherche")}</span>
          <div className="reclamations-filter-input-wrap">
            <Search size={16} />
            <input
              type="text"
              placeholder={t("Rechercher dans les colonnes actives...")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="reclamations-filter-group">
          <span className="reclamations-filter-label">{t("État")}</span>
          <div className="reclamations-filter-input-wrap">
            <Filter size={16} />
            <select value={etatFilter} onChange={(e) => setEtatFilter(e.target.value)}>
              <option value="all">{t("Tous")}</option>
              {ETATS_STATS.map((o) => (
                <option key={o.valeur} value={String(o.valeur)}>{t(o.libelle)}</option>
              ))}
            </select>
          </div>
        </div>

        {(carteLieux?.lieux?.length > 0 || lieuFilter) && (
          <div className="reclamations-filter-group fl-groupe">
            <span className="reclamations-filter-label">{t("Lieu")}</span>
            <div className="reclamations-filter-input-wrap">
              <MapPin size={16} />
              <FiltreLieu carte={carteLieux} valeur={lieuFilter} onChange={setLieuFilter} className="fl-liste" />
            </div>
          </div>
        )}

        <BoutonFiltresColonnes voir={fc.voir} onBasculer={() => fc.setVoir((v) => !v)} nb={fc.nb} />

        <button className="reclamations-filter-reset" onClick={handleResetFilters}>
          <RefreshCw size={16} />
          {t("Réinitialiser")}
        </button>

        <div className="reclamations-filter-info">
          <span className="reclamations-filter-result">
            {tp('résultat', filteredReclamations.length)}
          </span>
          <ResumeLecture
            elements={filteredReclamations}
            reference={(r) => r.num || `#${r.id}`}
            responsable={(r) => personnelLabel(r) || r.groupeNom || ''}
            estActif={(r) => [0, 5, 1].includes(Number(r.etat ?? 0))}
          />
        </div>

        <div className="reclamations-export-stack">
          <button className="reclamations-export-btn excel" title={t("Exporter en Excel")} onClick={handleExportExcel}>
            <FileSpreadsheet size={18} />
          </button>
          <button className="reclamations-export-btn print" title={t("Imprimer")} onClick={handleImprimerListe}>
            <Printer size={18} />
          </button>
        </div>
      </div>

      {error && <div className="reclamations-error-banner">{error}</div>}

      <SelectionMultiple
        nombre={cochesValides.length}
        total={filteredReclamations.length}
        libelle={(n) => t('Réclamations sélectionnées : {n}', { n })}
        onToutSelectionner={toutCocher}
        onVider={viderCoches}
        onSupprimer={peutSaisir ? handleDeleteSelection : undefined}
        suppressionEnCours={isDeleting}
      />

      <div className="reclamations-table-wrap liste-adaptative__tableau">
        <table className="reclamations-table">
          <thead>
            <tr>
              <th className="selection-col">
                <CaseSelection
                  coche={pageCochee}
                  partiel={pagePartielle}
                  disabled={paginatedReclamations.length === 0}
                  onChange={basculerPage}
                  label={pageCochee ? t('Décocher les réclamations de cette page') : t('Cocher les réclamations de cette page')}
                />
              </th>
              {visibleColumns.map((c) => (
                <th
                  key={c.key}
                  className={`reclamations-th-sortable ${sortColumn === c.key ? 'is-sorted' : ''}`}
                  onClick={() => fc.basculer(c.key)}
                  aria-sort={sortColumn === c.key ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                  title={t('Cliquer pour rechercher dans cette colonne')}
                >
                  <div className="cl-th">
                    <span className="reclamations-th-inner">
                      <span>{t(c.label)}</span>
                      <BoutonTri label={c.label} onTrier={() => handleSort(c.key)}>{renderSortIcon(c.key)}</BoutonTri>
                    </span>
                    <BoutonMenuColonne colonne={COLONNE_TEXTE[c.key]} triActif={sortColumn === c.key ? sortDirection : null}
                      filtreActif={fc.actif(c.key)}
                      onTrier={(sens) => { setSortColumn(c.key); setSortDirection(sens); }}
                      onCopier={(d) => fc.copier(COLONNE_TEXTE[c.key], filteredReclamations, d)}
                      onMasquer={() => setColumnSettings((prev) => prev.map((x) => (x.key === c.key ? { ...x, visible: false } : x)))}
                      onEffacer={() => fc.changer(c.key, '')} />
                  </div>
                  {fc.visible(c.key) && (
                    <ChampFiltre colonne={COLONNE_TEXTE[c.key]} valeur={fc.filtres[c.key]} choix={choixCol[c.key]} onChanger={fc.changer}
                      focus={fc.focus(c.key)} onFermer={() => fc.fermer(c.key)} />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <LignesChargement colonnes={visibleColumns.length + 1} premiereCase />
            ) : filteredReclamations.length === 0 ? (
              <tr>
                <td colSpan={visibleColumns.length + 1} className="reclamations-table-empty">
                  {reclamations.length === 0
                    ? t("Aucune réclamation pour l'instant. Ajoute la première avec le bouton ci-dessus.")
                    : t("Aucune réclamation ne correspond à ces filtres.")}
                </td>
              </tr>
            ) : (
              paginatedReclamations.map((r, index) => (
                <tr
                  key={r.id}
                  className={`reclamations-row ${selectedReclamation?.id === r.id ? 'selected' : ''} ${coches.has(r.id) ? 'is-coche' : ''}`}
                  onClick={() => handleRowClick(r)}
                  onDoubleClick={() => { window.getSelection?.()?.removeAllRanges(); openDetails(r); }}
                  title={t("Double-cliquez pour voir le détail")}
                >
                  <td className="selection-col" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
                    <CaseSelection
                      coche={coches.has(r.id)}
                      onChange={(e) => basculerCoche(r, index, e.nativeEvent?.shiftKey)}
                      label={t('Sélectionner la réclamation {num}', { num: r.num || r.id })}
                    />
                  </td>
                  {visibleColumns.map((c) => TABLE_COLUMNS_DEF[c.key]?.cell(r))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <CartesListe
        lignes={loading ? [] : paginatedReclamations.map((r) => ({
          id: r.id,
          source: r,
          num: r.num || `#${r.id}`,
          titre: r.description,
          statut: { type: 'reclamation', valeur: r.etat },
          niveau: r.urgence ? { valeur: r.urgence, prefixe: 'Urgence' } : null,
          meta: [
            { icone: Building2, texte: r.serviceNom || r.service?.description },
            { icone: Calendar, texte: formatDate(r.date) },
          ],
        }))}
        selectionId={selectedReclamation?.id}
        onChoisir={handleRowClick}
        coches={coches}
        onCocher={(r) => basculerCoche(r, paginatedReclamations.indexOf(r), false)}
        onOuvrir={(r) => { setSelectedReclamation(r); openDetails(r); }}
        vide={loading ? t('Chargement...') : (reclamations.length === 0
          ? t("Aucune réclamation pour l'instant. Ajoute la première avec le bouton ci-dessus.")
          : t('Aucune réclamation ne correspond à ces filtres.'))}
      />

      {!loading && <Pagination base={1} page={currentPage} taille={pageSize} total={filteredReclamations.length} onPage={goToPage} />}
    </div>
    )}

      <ReclamationModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        reclamation={selectedReclamation}
        isEditing={!!selectedReclamation}
      />

      <AssociateBonMaintenanceModal
        isOpen={associateOpen}
        onClose={() => {
          setAssociateOpen(false);
          if (detailsOpen && selectedReclamation) rechargerDetails(selectedReclamation.id, { silencieux: true });
        }}
        reclamation={selectedReclamation}
      />

      <Modale
        ouvert={Boolean(remiseReclamation)}
        onFermer={() => { setRemiseReclamation(null); apresAction(); }}
        icone={Power}
        titre={t("Remise en service")}
        sousTitre={remiseReclamation ? [remiseReclamation.num, remiseReclamation.bonNum].filter(Boolean).join(' → ') : null}
        taille="lg"
      >
        {remiseReclamation?.bonMaintenanceId && (
          <RemiseEnServiceTab
            bonMaintenanceId={remiseReclamation.bonMaintenanceId}
            defaultLotArticleImmobilistationId={remiseReclamation.lotArticleImmobilistationId}
            onBonMaybeChanged={() => {}}
          />
        )}
      </Modale>

      <BonMaintenanceModal
        isOpen={createBonOpen}
        onClose={() => setCreateBonOpen(false)}
        onSave={handleCreateBon}
        bonMaintenance={null}
        isEditing={false}
        initialValues={bonInitialValues}
        titleOverride={t('Nouveau bon') + ` — ${selectedReclamation?.num || t('Réclamation #{id}', { id: selectedReclamation?.id ?? '' })}`}
      />

      <ReclamationCreeeModal reclamation={reclamationCreee} onClose={() => setReclamationCreee(null)} />

      <ConfirmModal
        show={confirmModal.show}
        onClose={closeConfirmModal}
        onConfirm={confirmModal.onConfirm}
        type={confirmModal.type}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        cancelText={confirmModal.cancelText === undefined ? t('Annuler') : confirmModal.cancelText}
        error={confirmModal.error}
        confirming={confirmModal.confirming}
      />

      <AnnonceCopie texte={fc.annonce} />

      <ColumnSettingsModal
        key={columnSettingsInstanceKey}
        show={showColumnSettings}
        onClose={() => setShowColumnSettings(false)}
        type="reclamation"
        columns={columnSettings}
        onToggleVisibility={toggleColumnVisibility}
        onToggleSearch={toggleColumnSearchability}
      />

      {actionsRec.fenetres}
    </>
  );
}

const ELEMENTS_CYCLE = [
  { cle: 'prendre', label: 'Prendre en charge', aide: 'Passe « En cours » et crée le bon de maintenance', icone: PlayCircle },
  { cle: 'resoudre', label: 'Marquer résolue', aide: 'Le problème est réglé, en attente de clôture', icone: CheckCircle2 },
  { cle: 'cloturer', label: 'Clôturer', aide: 'Ferme définitivement une réclamation résolue', icone: Lock },
  { cle: 'rouvrir', label: 'Rouvrir', aide: 'Résolue mais pas réglée : repasse « En cours » (motif obligatoire)', icone: RotateCcw },
  { cle: 'annuler', label: 'Annuler', aide: 'Arrête la demande avant sa prise en charge (motif obligatoire)', icone: XCircle },
];

function MenuCycle({ possibles, desactive, onChoisir }) {
  const [ouvert, setOuvert] = useState(false);
  const zone = useRef(null);
  useEffect(() => {
    if (!ouvert) return undefined;
    const fermerDehors = (e) => { if (zone.current && !zone.current.contains(e.target)) setOuvert(false); };
    const fermerEchap = (e) => { if (e.key === 'Escape') setOuvert(false); };
    document.addEventListener('mousedown', fermerDehors);
    document.addEventListener('keydown', fermerEchap);
    return () => { document.removeEventListener('mousedown', fermerDehors); document.removeEventListener('keydown', fermerEchap); };
  }, [ouvert]);
  useEffect(() => { if (desactive) setOuvert(false); }, [desactive]);
  return (
    <div className="rec-cycle" ref={zone}>
      <button
        type="button"
        className={`reclamations-action-btn cycle ${desactive ? 'disabled' : ''} ${ouvert ? 'is-ouvert' : ''}`}
        disabled={desactive}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        onClick={() => setOuvert((o) => !o)}
      >
        <Workflow size={18} />
        <span>{t('Changer l’état')}</span>
        <ChevronDown size={15} className="rec-cycle__chevron" />
      </button>
      {ouvert && (
        <div className="rec-cycle__menu" role="menu">
          {ELEMENTS_CYCLE.map((el) => {
            const Icone = el.icone;
            const actif = !!possibles[el.cle];
            return (
              <button key={el.cle} type="button" role="menuitem" className={`rec-cycle__item ${el.cle === 'annuler' ? 'is-danger' : ''}`}
                disabled={!actif} onClick={() => { setOuvert(false); onChoisir(el.cle); }}>
                <span className="rec-cycle__icone"><Icone size={17} aria-hidden="true" /></span>
                <span className="rec-cycle__textes">
                  <strong>{t(el.label)}</strong>
                  <small>{t(el.aide)}</small>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

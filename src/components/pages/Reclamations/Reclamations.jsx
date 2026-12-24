import { useEffect, useMemo, useRef, useState } from 'react';
import BadgeCloture from '../../commun/BadgeCloture';
import { exporterExcel } from '../../../utils/exportExcel';
import { useSearchParams } from 'react-router-dom';
import {
  
  Plus,
  Edit,
  Trash2,
  Eye,
  // Link,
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
  Settings2,
  EyeOff,
  Info,
  // UserCheck,
  ChevronDown,
  Workflow,
  PlayCircle,
  CheckCircle2,
  // Lock,
  RotateCcw,
  Power,
  MapPin,
} from 'lucide-react';
import { useCarteLieux, useFiltreLieu } from '../../ui/FiltreLieu/FiltreLieu';
import { cheminLieu, lieuDeLigne } from '../../../services/lieuxCache';
import { DROITS, useDroits } from '../../../constants/privileges';
import { useActionsReclamation, actionsPossibles, estAffectee, reclamationVerrouillee, nomGroupe, nomTechnicien } from './ReclamationActions';
import { auteur, estAValider } from './detection';
import { BadgeAuto } from './DetectionAffichage';
import RejetLotModal from './RejetLotModal';
import SynchroCubix from './SynchroCubix';
import { DROITS_ACTIONS_RECLAMATION } from '../../../constants/privileges';
import reclamationService from '../../../services/Reclamationservice';
import ReclamationModal from '../../ui/modals/Reclamationmodal';
import MenuPlus from '../../commun/MenuPlus';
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
import { decaler, deplacerDans, ecrireOrdre, lireOrdre, ordonnerSelon, useGlisserColonnes } from '../../commun/glisserColonnes';
import { Modale } from '../../commun';
import { RemiseEnServiceTab } from '../bonmaintenance/onglets/RemiseEnServiceTab';
import { t, tp, locale } from '../../../i18n';
import BadgeStatut from '../../ui/BadgeStatut/BadgeStatut';
import { STATUTS, optionsStatut } from '../../../constants/statuts';
import { imprimerListe } from '../../../utils/imprimerListe';
import VuesListe from '../../ui/Listes/VuesListe';
import useEcranEtroit from '../../commun/useEcranEtroit';
import PrioritesDuJour from '../../commun/decision/PrioritesDuJour';
import CartesListe from '../../ui/Listes/CartesListe';
import SelectionMultiple, { CaseSelection } from '../../ui/Listes/SelectionMultiple';
import { useVueActive } from '../../ui/Listes/stockageVues';
import { contexteUtilisateur, vuesReclamations } from '../../ui/Listes/vuesMetier';
import { utilisateurCourant } from '../bonmaintenance/rolesIntervenant';
import api from '../../../services/api';
import './Reclamations.css';
import Pagination from '../../commun/Pagination';
import EtatLecture from '../../commun/EtatLecture';
import LignesChargement from '../../commun/LignesChargement';
import {
  AnnonceCopie, BoutonMenuColonne, BoutonTri, ChampFiltre, choixColonnes, filtrerParColonnes, useFiltresColonnes,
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

// ordre des colonnes choisi par l'utilisateur (glisser-déposer), gardé dans le navigateur
const CLE_ORDRE_COLONNES = 'gmao.colonnes.reclamations.ordre';
const RECLAMATION_COLUMNS_DEFAULT = [
  { key: 'num',         label: 'Numéro',            visible: true, searchable: true  },
  { key: 'description', label: 'Description',       visible: true, searchable: true  },
  { key: 'equipement',  label: 'Équipement',        visible: false, searchable: true  },
  { key: 'codePanne',   label: 'Code panne',        visible: false, searchable: true  },
  { key: 'lieu',        label: 'Lieu',              visible: false, searchable: true },
  { key: 'service',     label: 'Service',           visible: true, searchable: false },
  { key: 'criticite',   label: 'Criticité',         visible: false, searchable: false },
  { key: 'urgence',     label: 'Urgence',           visible: true, searchable: false },
  { key: 'groupe',      label: 'Groupe',            visible: false, searchable: true  },
  { key: 'personnel',   label: 'Technicien',        visible: true, searchable: true  },
  { key: 'date',        label: 'Date',              visible: true, searchable: false },
  { key: 'etat',        label: 'État',              visible: true, searchable: false },
  { key: 'lecture',     label: 'Lu',                visible: false, searchable: false },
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

/** Sans défilement horizontal, les cellules coupées montrent leur texte complet au survol. */
/** Colonnes gardées dans le tableau sur écran étroit (portrait, tablette). */
const COLONNES_ESSENTIELLES = new Set(['num', 'description', 'equipement', 'personnel', 'date', 'etat']);

const titreSiCoupe = (e) => {
  const td = e.target.closest?.('td');
  if (td && !td.title && td.scrollWidth > td.clientWidth) td.title = td.textContent.trim();
};

export default function Reclamations() {
  const executer = useExecuter();
  // const reclamationsBrutes = useAppSelector(moduleReclamations.selecteurs.elements);
  const toutesReclamations = useAppSelector(moduleReclamations.selecteurs.elements);
  const [utilisateur] = useState(utilisateurCourant);
  const [mesBonIdsRec, setMesBonIdsRec] = useState(null);
  useEffect(() => {
    if (utilisateur.admin || utilisateur.personnelId == null) return;
    const ids = (liste) => new Set((liste || []).map((x) => String(x?.bon?.id ?? x?.id)).filter((x) => x !== 'undefined'));
    api.get(`/espace-personnel/${utilisateur.personnelId}/bons-roles`)
      .then(({ data }) => setMesBonIdsRec(ids(data)))
      .catch(() => api.get(`/espace-personnel/${utilisateur.personnelId}/bons`)
        .then(({ data }) => setMesBonIdsRec(ids(data)))
        .catch(() => { }));
  }, [utilisateur]);
  const reclamationsBrutes = useMemo(() => {
    if (utilisateur.admin) return toutesReclamations;
    const pid = utilisateur.personnelId != null ? String(utilisateur.personnelId) : null;
    return toutesReclamations.filter((r) => (pid != null && String(r.personnelCreationId) === pid)
      || (r.bonMaintenanceId != null && mesBonIdsRec?.has(String(r.bonMaintenanceId))));
  }, [utilisateur, toutesReclamations, mesBonIdsRec]);
  const statutReclamations = useAppSelector(moduleReclamations.selecteurs.statut);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const fc = useFiltresColonnes('reclamations');
  const [etatFilter, setEtatFilter] = useState('all');
  const [lieuFilter] = useState('');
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

  const [columnSettings, setColumnSettings] = useState(() => ordonnerSelon(RECLAMATION_COLUMNS_DEFAULT, lireOrdre(CLE_ORDRE_COLONNES), (c) => c.key));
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

  // déplacement des colonnes : en-têtes glissés dans le tableau ou fenêtre « Paramètres des colonnes »
  const deplacerColonne = (de, vers) => setColumnSettings((prev) => {
    const n = deplacerDans(prev, de, vers, (c) => c.key);
    ecrireOrdre(CLE_ORDRE_COLONNES, n.map((c) => c.key));
    return n;
  });
  const decalerColonne = (cle, sens) => setColumnSettings((prev) => {
    const n = decaler(prev, cle, sens, (c) => c.key);
    ecrireOrdre(CLE_ORDRE_COLONNES, n.map((c) => c.key));
    return n;
  });
  const ordreOrigine = () => {
    ecrireOrdre(CLE_ORDRE_COLONNES, null);
    setColumnSettings((prev) => ordonnerSelon(prev, RECLAMATION_COLUMNS_DEFAULT.map((c) => c.key), (c) => c.key));
  };
  const glisserEntete = useGlisserColonnes(deplacerColonne);

  const visibleColumns = columnSettings.filter((c) => c.visible);
  const ecranEtroit = useEcranEtroit();
  const colonnesEssentielles = visibleColumns.filter((c) => COLONNES_ESSENTIELLES.has(c.key));
  const colonnesTableau = ecranEtroit && colonnesEssentielles.length ? colonnesEssentielles : visibleColumns;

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

  const colonneVisible = (cle) => colonnesTableau.some((c) => c.key === cle);
  const actionsLigne = (r) => [
    { cle: 'ouvrir', label: t('Ouvrir'), icone: Eye, onClick: () => openDetails(r) },
    peutSaisir && { cle: 'modifier', label: t('Modifier'), icone: Edit, desactive: reclamationVerrouillee(r), onClick: () => { setSelectedReclamation(r); setModalOpen(true); } },
    peutSaisir && { cle: 'supprimer', label: t('Supprimer'), icone: Trash2, danger: true, desactive: reclamationVerrouillee(r) || isDeleting, onClick: () => { setSelectedReclamation(r); handleDelete(r); } },
  ];

  const TABLE_COLUMNS_DEF = {
    num: {
      cell: (r) => (
        <td key="num" className="liste-num">
          {r.num || '—'}
          {!colonneVisible('lecture') && !r.dateLecture && [1, 2, 3].includes(Number(r.etat)) && (
            <EyeOff size={12} className="reclamations-non-lu" aria-label={t('Non lu')}><title>{t('Pas encore lue par le technicien')}</title></EyeOff>
          )}
        </td>
      ),
    },
    description: {
      cell: (r) => {
        // équipement sous la description quand sa colonne est masquée
        const sousTitre = colonneVisible('equipement') ? null : (equipementLabel(r) || r.lieuChemin);
        return (
          <td key="description" className="reclamations-desc-cell">
            <span className="reclamations-desc-cell__texte">{t(r.description)}</span>
            {(sousTitre || r.sourceInformation === 5) && (
              <span className="reclamations-desc-cell__eq"><BadgeAuto reclamation={r} compact />{sousTitre ? ` ${sousTitre}` : ''}</span>
            )}
          </td>
        );
      },
    },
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
          {r.typeClotureBon && <div><BadgeCloture type={r.typeClotureBon} compact /></div>}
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

  const handleDelete = (arg) => {
    const cible = arg?.id != null ? arg : selectedReclamation; // depuis le menu d'une ligne, ou la réclamation sélectionnée
    if (!cible || isDeleting) return;
    setConfirmModal({
      show: true,
      type: 'danger',
      title: t("Supprimer la réclamation"),
      message: t('Supprimer la réclamation « {num} » ? Cette action est irréversible.', { num: cible.num || cible.id }),
      confirmText: t("Supprimer"),
      onConfirm: async () => {
        closeConfirmModal();
        setIsDeleting(true);
        try {
          await executer(moduleReclamations.actions.supprimer(cible.id));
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

  // Réclamations automatiques cochées encore « Nouveau » : validation (prise en charge → bon) ou rejet en lot
  const aValiderCoches = useMemo(() => reclamations.filter((r) => coches.has(r.id) && estAValider(r)).map((r) => r.id), [reclamations, coches]);
  const [rejetLot, setRejetLot] = useState(false);
  const [lotEnCours, setLotEnCours] = useState(false);
  const traiterLot = async (valider, motif = null) => {
    if (!aValiderCoches.length || lotEnCours) return;
    setLotEnCours(true);
    try {
      const corps = { ids: aValiderCoches, motif, ...auteur() };
      const res = valider ? await reclamationService.validerLot(corps) : await reclamationService.rejeterLot(corps);
      setRejetLot(false);
      viderCoches();
      await load();
      if (res?.erreurs?.length) {
        alert(t('{n} réclamation(s) non traitée(s) :', { n: res.erreurs.length }) + '\n' + res.erreurs.map((e) => `#${e.id} : ${e.message}`).join('\n'));
      }
    } finally {
      setLotEnCours(false);
    }
  };

  const handleDeleteSelection = () => {
    if (!cochesValides.length || isDeleting) return;
    demanderSuppression(cochesValides);
  };

  const actionsRec = useActionsReclamation(async (resultat, nom, corps) => {
    if (nom === 'rouvrir' && corps?.suite === 'NOUVEAU_BON' && resultat?.bonMaintenanceId) {
      await apresAction();
      setBonOuvert({ id: resultat.bonMaintenanceId });
      return;
    }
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

      <PrioritesDuJour source="reclamations" onOuvrir={(ligne) => openDetails({ id: ligne.id })} />

      <div className="reclamations-actions-bar">
        {peutSaisir && (
        <button className="reclamations-action-btn ajouter" onClick={openCreate}>
          <Plus size={18} />
          <span>{t("Ajouter")}</span>
        </button>
        )}

        <SynchroCubix onFini={() => load()} />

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

        {/* {aDroit(DROITS.RECLAMATION_AFFECTER) && (
        <button
          className={`reclamations-action-btn affecter ${!possibles.affecter ? 'disabled' : ''}`}
          disabled={!possibles.affecter}
          onClick={() => lancerAction('affecter')}
          title={t("Affecter à un groupe et/ou un technicien")}
        >
          <UserCheck size={18} />
          <span>{estAffectee(selectedReclamation) ? t("Réaffecter") : t("Affecter")}</span>
        </button>
        )} */}

        <MenuCycle
          possibles={possibles}
          desactive={!selectedReclamation || actionsRec.enCours}
          onChoisir={lancerAction}
        />

        {/* {aDroit(DROITS.BON_AJOUTER_MODIFIER) && ( */}
        {/* <button */}
        {/* className={`reclamations-action-btn associer ${!selectedReclamation || reclamationVerrouillee(selectedReclamation) ? 'disabled' : ''}`} */}
        {/* disabled={!selectedReclamation || reclamationVerrouillee(selectedReclamation)} */}
        {/* onClick={openAssociate} */}
        {/* title={t("Lier un bon de maintenance existant (vaut prise en charge)")} */}
        {/* > */}
        {/* <Link size={18} /> */}
        {/* <span>{t("Associer")}</span> */}
        {/* </button> */}
        {/* )} */}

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
        <div className="reclamations-header-vues reclamations-filtre-vues">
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

        <div className="reclamations-filter-info">
          <span className="reclamations-filter-result">
            {tp('résultat', filteredReclamations.length)}
          </span>
        </div>

        <MenuPlus className="reclamations-exporter" texte={t('Affichage et export')} libelle={t('Colonnes, Excel et impression')} elements={[
          { cle: 'colonnes', label: t('Choisir les colonnes'), icone: Settings2, onClick: openColumnSettings },
          { cle: 'excel', label: t('Exporter en Excel'), icone: FileSpreadsheet, onClick: handleExportExcel },
          { cle: 'imprimer', label: t('Imprimer la liste'), icone: Printer, onClick: handleImprimerListe },
        ]} />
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
      >
        {aValiderCoches.length > 0 && aDroit(DROITS_ACTIONS_RECLAMATION.creerBon) && (
          <button type="button" className="selection-barre__lien rec-lot-valider" onClick={() => traiterLot(true).catch((err) => alert(err.response?.data?.message || t('L’action n’a pas pu être enregistrée.')))} disabled={lotEnCours}>
            <CheckCircle2 size={15} aria-hidden="true" /> {t('Valider ({n})', { n: aValiderCoches.length })}
          </button>
        )}
        {aValiderCoches.length > 0 && aDroit(DROITS_ACTIONS_RECLAMATION.annuler) && (
          <button type="button" className="selection-barre__lien rec-lot-rejeter" onClick={() => setRejetLot(true)} disabled={lotEnCours}>
            <XCircle size={15} aria-hidden="true" /> {t('Rejeter ({n})', { n: aValiderCoches.length })}
          </button>
        )}
      </SelectionMultiple>
      {rejetLot && <RejetLotModal nombre={aValiderCoches.length} onClose={() => setRejetLot(false)} onValider={(motif) => traiterLot(false, motif)} />}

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
              {colonnesTableau.map((c) => (
                <th
                  key={c.key}
                  {...glisserEntete(c.key)}
                  className={`reclamations-th-sortable col-${c.key} ${sortColumn === c.key ? 'is-sorted' : ''}`}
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
              <th className="reclamations-ligne-actions" aria-label={t('Actions')} />
            </tr>
          </thead>
          <tbody onMouseOver={titreSiCoupe}>
            {loading ? (
              <LignesChargement colonnes={colonnesTableau.length + 2} premiereCase />
            ) : filteredReclamations.length === 0 ? (
              <tr>
                <td colSpan={colonnesTableau.length + 2} className="reclamations-table-empty">
                  {reclamations.length === 0
                    ? t("Aucune réclamation pour l'instant. Ajoutez la première avec le bouton ci-dessus.")
                    : t("Aucune réclamation ne correspond à ces filtres.")}
                </td>
              </tr>
            ) : (
              paginatedReclamations.map((r, index) => (
                <tr
                  key={r.id}
                  className={`reclamations-row ${selectedReclamation?.id === r.id ? 'selected' : ''} ${coches.has(r.id) ? 'is-coche' : ''}`}
                  onClick={() => { window.getSelection?.()?.removeAllRanges(); openDetails(r); }}
                  title={t('Cliquer pour ouvrir la réclamation')}
                >
                  <td className="selection-col" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
                    <CaseSelection
                      coche={coches.has(r.id)}
                      onChange={(e) => { basculerCoche(r, index, e.nativeEvent?.shiftKey); handleRowClick(r); }}
                      label={t('Sélectionner la réclamation {num}', { num: r.num || r.id })}
                    />
                  </td>
                  {colonnesTableau.map((c) => TABLE_COLUMNS_DEF[c.key]?.cell(r))}
                  <td className="reclamations-ligne-actions"><MenuPlus libelle={t('Actions de la réclamation {num}', { num: r.num || r.id })} elements={actionsLigne(r)} /></td>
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
          ? t("Aucune réclamation pour l'instant. Ajoutez la première avec le bouton ci-dessus.")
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
        onMove={deplacerColonne}
        onMoveStep={decalerColonne}
        onResetOrder={ordreOrigine}
        onToggleSearch={toggleColumnSearchability}
      />

      {actionsRec.fenetres}
    </>
  );
}

const ELEMENTS_CYCLE = [
  { cle: 'prendre', label: 'Prendre en charge', aide: 'Passe « En cours » et crée le bon de maintenance', icone: PlayCircle },
  // { cle: 'resoudre', label: 'Marquer résolue', aide: 'Le problème est réglé, en attente de clôture', icone: CheckCircle2 },
  { cle: 'resoudre', label: 'Clôturer', aide: 'Le problème est réglé : la réclamation est clôturée', icone: CheckCircle2 },
  // { cle: 'cloturer', label: 'Clôturer', aide: 'Ferme définitivement une réclamation résolue', icone: Lock },
  // { cle: 'rouvrir', label: 'Rouvrir', aide: 'Résolue mais pas réglée : repasse « En cours » (motif obligatoire)', icone: RotateCcw },
  { cle: 'rouvrir', label: 'Rouvrir', aide: 'Pas réglée : rouvrir le bon lié ou créer un nouveau bon (motif obligatoire)', icone: RotateCcw },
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
            const viaCloture = el.cle === 'resoudre' && !possibles.resoudre && !!possibles.cloturer;
            const actif = !!possibles[el.cle] || viaCloture;
            return (
              <button key={el.cle} type="button" role="menuitem" className={`rec-cycle__item ${el.cle === 'annuler' ? 'is-danger' : ''}`}
                disabled={!actif} onClick={() => { setOuvert(false); onChoisir(viaCloture ? 'cloturer' : el.cle); }}>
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

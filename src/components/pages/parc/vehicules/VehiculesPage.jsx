import { useEffect, useMemo, useState } from 'react';
import { exporterExcel } from '../../../../utils/exportExcel';
import { DROITS, useDroits } from '../../../../constants/privileges';
import {
  CheckCircle2, Bookmark, Navigation, Wrench, Ban, XCircle, Tag, Loader2,
  AlertTriangle, Settings, Truck,
  Printer, FileText, Gauge,
  Info, History as HistoryIcon, Wallet, ChartColumn, Download, Search, Settings2, SquarePen, Trash2 } from 'lucide-react';
import vehiculeService from '../../../../services/vehiculeService';
import { commePage, obtenirVehicules } from '../../../../store/referentiels';
import vehiculeMaintenanceService from '../../../../services/vehiculeMaintenanceService';
import VehiculeMaintenancePanel from './VehiculeMaintenancePanel';
import VehiculeModal from '../../../ui/modals/VehiculeModal';
import ConfirmModal from '../../../ui/modals/ConfirmModal';
import VehiculeMaintenanceTypesSettings from './VehiculeMaintenanceTypesSettings';
import VehiculeKilometrageHistorique from './VehiculeKilometrageHistorique';
import ColumnSettingsModal from '../../../ui/modals/ColumnSettingsModal';
import { decaler, deplacerDans, ecrireOrdre, lireOrdre, ordonnerSelon, useGlisserColonnes } from '../../../commun/glisserColonnes';
import PageModal from '../../../ui/modals/PageModal';
import VehiculeCouts from '../VehiculeCouts/VehiculeCouts';
import { VehiculeCoutOnglet } from '../VehiculeCouts/VehiculeCoutDetail';
import CoutsParcResume from '../VehiculeCouts/Coutsparcresume';
import {
  ETAT_VEHICULE_LABELS,
  etatVehiculeLabel,
  etatVehiculeColor,
  allowedNextEtats,
} from '../../../../constants/Vehiculeetat';
import { criticiteLabel, criticiteColor } from '../../../../constants/Criticite';
import { t, tp, locale } from '../../../../i18n';
import { imprimerListe, imprimerFiche } from '../../../../utils/imprimerListe';
import './VehiculesPage.css';
import Pagination from '../../../commun/Pagination';
import { Badge, Onglets } from '../../../commun';
import {
  FicheBloc, FicheContenu, FicheEntete, FicheGrille, FicheLigne, FicheLignes, FichePage,
} from '../../../commun/FicheDetail';
import { tonDepuisCouleur } from '../../../commun/ficheTon';

const NATURE_SUIVI = { 0: 'Temps', 1: 'Cycles', 2: 'Distance' };
const NOTIF_LABELS = { 0: 'Aucune', 1: 'Email', 2: 'SMS', 3: 'Email + SMS' };
const dateFiche = (d) => (d ? new Date(d).toLocaleDateString(locale()) : '—');
const kmFiche = (v) => (v == null ? '—' : t('{n} km', { n: Number(v).toLocaleString(locale(), { maximumFractionDigits: 0 }) }));

function Echeance({ date, maintenant }) {
  if (!date) return <span>—</span>;
  const jours = Math.ceil((new Date(date).getTime() - maintenant) / 86400000);
  const ton = jours < 0 ? 'rouge' : jours <= 30 ? 'ambre' : 'vert';
  const texte = jours < 0 ? t('Expirée depuis {n} j', { n: Math.abs(jours) }) : jours === 0 ? t('Aujourd’hui') : t('Dans {n} j', { n: jours });
  return <span className="fd-echeance">{dateFiche(date)} <Badge ton={ton}>{texte}</Badge></span>;
}

const PAGE_SIZE = 10;

const TYPE_LABELS = {
  0: 'Véhicule léger',
  1: 'Camion',
  2: 'Engin',
  3: 'Tracteur',
  4: 'Autre',
};

function typeLabel(type) {
  return TYPE_LABELS[type] ? t(TYPE_LABELS[type]) : t('Type {n}', { n: type });
}

const ETAT_TARGET_ICON = {
  0: CheckCircle2,
  1: Bookmark,
  2: Navigation,
  3: Wrench,
  4: Ban,
  5: XCircle,
  6: Tag,
};


// ordre des colonnes choisi par l'utilisateur (glisser-déposer), gardé dans le navigateur
const CLE_ORDRE_COLONNES = 'gmao.colonnes.vehicules.ordre';
const VEHICULE_COLUMNS_DEFAULT = [
  { key: 'matricule',   label: 'Matricule',   visible: true,  searchable: true  },
  { key: 'marque',      label: 'Marque',      visible: true,  searchable: true  },
  { key: 'numChassis',  label: 'N° Châssis',  visible: false, searchable: true  },
  { key: 'type',        label: 'Type',        visible: true,  searchable: true  },
  { key: 'kilometrage', label: 'Kilométrage', visible: true,  searchable: false },
  { key: 'etat',        label: 'État',        visible: true,  searchable: true  },
  { key: 'criticite',   label: 'Criticité',   visible: true,  searchable: true  },
];

export default function VehiculesPage() {
  const aDroit = useDroits();
  const peutModifier = aDroit(DROITS.VEHICULE_MODIFIER);
  const [vehicules, setVehicules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [coutsOpen, setCoutsOpen] = useState(false);
  const [coutsVersion, setCoutsVersion] = useState(0);
  const fermerCouts = () => { setCoutsOpen(false); setCoutsVersion((v) => v + 1); };

  const [viewMode, setViewMode] = useState('list');
  const [activeTab, setActiveTab] = useState('infos');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [maintenantFiche] = useState(() => Date.now());

  const [searchTerm, setSearchTerm] = useState('');
  const [etatFilter, setEtatFilter] = useState('all');

  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: '',
    etatFilter: 'all',
  });

  const [currentPage, setCurrentPage] = useState(1);

  const [selectedVehicule, setSelectedVehicule] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdatingEtat, setIsUpdatingEtat] = useState(false);

  const [alertesMaintenance, setAlertesMaintenance] = useState({});

  const [columnSettings, setColumnSettings] = useState(() => ordonnerSelon(VEHICULE_COLUMNS_DEFAULT, lireOrdre(CLE_ORDRE_COLONNES), (c) => c.key));
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const [columnSettingsInstanceKey, setColumnSettingsInstanceKey] = useState(0);

  const [confirmModal, setConfirmModal] = useState({
    show: false,
    type: 'warning',
    title: '',
    message: '',
    confirmText: t("Confirmer"),
    onConfirm: null,
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await obtenirVehicules().then(commePage);
      setVehicules(page.content ?? []);
    } catch (err) {
      console.error(err);
      setError(t("Impossible de charger les véhicules. Vérifie que le serveur est bien lancé."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!vehicules.length) {
      setAlertesMaintenance({});
      return;
    }

    let annule = false;

    (async () => {
      const entrees = await Promise.all(
        vehicules.map(async (v) => {
          try {
            const statuts = await vehiculeMaintenanceService.getStatuts(v.id);
            return [
              v.id,
              {
                enRetard: statuts.filter((st) => st.statut === 'EN_RETARD').length,
                aVenir: statuts.filter(
                  (st) => st.statut === 'A_VENIR' || st.statut === 'ATTEINT'
                ).length,
              },
            ];
          } catch {
            return [v.id, { enRetard: 0, aVenir: 0 }];
          }
        })
      );
      if (!annule) setAlertesMaintenance(Object.fromEntries(entrees));
    })();

    return () => {
      annule = true;
    };
  }, [vehicules]);

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!selectedVehicule) return;
    const fresh = vehicules.find((v) => v.id === selectedVehicule.id);
    if (fresh && fresh !== selectedVehicule) setSelectedVehicule(fresh);
    if (!fresh) setSelectedVehicule(null);
  }, [vehicules]); // eslint-disable-line react-hooks/exhaustive-deps

  const openColumnSettings = () => {
    setColumnSettingsInstanceKey((k) => k + 1);
    setShowColumnSettings(true);
  };


  const toggleColumnVisibility = (key) => {
    setColumnSettings((prev) =>
      prev.map((col) => (col.key === key ? { ...col, visible: !col.visible } : col))
    );
  };

  const toggleColumnSearchability = (key) => {
    setColumnSettings((prev) =>
      prev.map((col) => (col.key === key ? { ...col, searchable: !col.searchable } : col))
    );
  };

  const getColumnSearchValue = (v, key) => {
    switch (key) {
      case 'matricule':   return v.matricule || '';
      case 'marque':      return v.marque || '';
      case 'numChassis':  return v.numChassis || '';
      case 'type':        return typeLabel(v.type);
      case 'kilometrage': return v.kilometrage != null ? String(v.kilometrage) : '';
      case 'etat':        return `${etatVehiculeLabel(v.etat)} ${t(etatVehiculeLabel(v.etat))}`;
      case 'criticite':   return v.criticite
        ? `${v.criticite} ${criticiteLabel(v.criticite)} ${t(criticiteLabel(v.criticite))}`
        : '';
      default:            return '';
    }
  };

  const filteredVehicules = useMemo(() => {
    const searchableCols = columnSettings.filter((c) => c.searchable).map((c) => c.key);
    const term = appliedFilters.searchTerm.toLowerCase();

    return vehicules.filter((v) => {
      const matchesSearch = !term
        ? true
        : searchableCols.some((key) => {
            const val = getColumnSearchValue(v, key);
            return val && val.toString().toLowerCase().includes(term);
          });

      const matchesEtat =
        appliedFilters.etatFilter === 'all' ||
        String(v.etat ?? 0) === appliedFilters.etatFilter;

      return matchesSearch && matchesEtat;
    });
  }, [vehicules, appliedFilters, columnSettings]);

  const totalPages = Math.max(1, Math.ceil(filteredVehicules.length / PAGE_SIZE));
  const currentPageSafe = Math.min(currentPage, totalPages);

  const paginatedVehicules = useMemo(
    () =>
      filteredVehicules.slice(
        (currentPageSafe - 1) * PAGE_SIZE,
        currentPageSafe * PAGE_SIZE
      ),
    [filteredVehicules, currentPageSafe]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [appliedFilters]);

  const handleSearch = () => {
    setAppliedFilters({ searchTerm, etatFilter });
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setEtatFilter('all');
    setAppliedFilters({ searchTerm: '', etatFilter: 'all' });
  };

  const handleRowClick = (vehicule) => {
    setSelectedVehicule((prev) => (prev?.id === vehicule.id ? null : vehicule));
  };

  const handleViewDetails = () => {
    if (selectedVehicule && !isTransitioning) {
      setIsTransitioning(true);
      setTimeout(() => {
        setActiveTab('infos');
        setViewMode('details');
        setIsTransitioning(false);
      }, 180);
    }
  };

  const handleBackToList = () => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    setTimeout(() => {
      setViewMode('list');
      setActiveTab('infos');
      setIsTransitioning(false);
    }, 180);
  };

  const openCreate = () => {
    setSelectedVehicule(null);
    setModalOpen(true);
  };

  const openEdit = () => {
    if (!selectedVehicule) return;
    setModalOpen(true);
  };

  const handleSave = async (payload) => {
    if (selectedVehicule) {
      await vehiculeService.update(selectedVehicule.id, payload);
    } else {
      await vehiculeService.create(payload);
    }
    setSelectedVehicule(null);
    await load();
  };

  const handleQuickEtat = async (newEtat) => {
    if (!selectedVehicule || isUpdatingEtat) return;
    setIsUpdatingEtat(true);
    try {
      await vehiculeService.changeEtat(selectedVehicule.id, newEtat);
      await load();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || t("Échec du changement d'état."));
    } finally {
      setIsUpdatingEtat(false);
    }
  };

  const handleBonCree = () => {
    load();
  };

  const closeConfirmModal = () => setConfirmModal((prev) => ({ ...prev, show: false }));

  const handleDelete = () => {
    if (!selectedVehicule || isDeleting) return;
    setConfirmModal({
      show: true,
      type: 'danger',
      title: t("Supprimer le véhicule"),
      message: t('Supprimer le véhicule « {m} » ? Cette action est irréversible.', { m: selectedVehicule.matricule }),
      confirmText: t("Supprimer"),
      onConfirm: async () => {
        closeConfirmModal();
        setIsDeleting(true);
        try {
          await vehiculeService.remove(selectedVehicule.id);
          setVehicules((prev) => prev.filter((v) => v.id !== selectedVehicule.id));
          setSelectedVehicule(null);
          if (viewMode === 'details') setViewMode('list');
        } catch (err) {
          console.error(err);
          alert(t("Échec de la suppression de ce véhicule."));
        } finally {
          setIsDeleting(false);
        }
      },
    });
  };

  const donneesTableau = () => {
    const entetes = ['Matricule', 'Marque', 'N° Châssis', 'Type', 'Kilométrage', 'État'].map((e) => t(e));
    const lignes = filteredVehicules.map((v) => [
      (v.matricule || ''),
      (v.marque || '—'),
      (v.numChassis || '—'),
      typeLabel(v.type),
      v.kilometrage != null ? String(v.kilometrage) : '—',
      t(etatVehiculeLabel(v.etat)),
    ]);
    return { entetes, lignes };
  };

  const handleExportExcel = () => {
    const { entetes, lignes } = donneesTableau();
    exporterExcel({ fichier: 'vehicules', entetes, lignes, feuille: t('Véhicules') });
  };

  const handleImprimerListe = () => {
    const { entetes, lignes } = donneesTableau();
    imprimerListe({
      titre: t('Véhicules'),
      colonnes: entetes,
      lignes,
      filtres: [
        { label: t('Recherche'), valeur: appliedFilters.searchTerm.trim() },
        { label: t('État'), valeur: appliedFilters.etatFilter !== 'all' ? t(ETAT_VEHICULE_LABELS[appliedFilters.etatFilter] ?? appliedFilters.etatFilter) : '' },
      ],
    });
  };

  const STATUT_MAINTENANCE = { OK: 'À jour', A_VENIR: 'À venir', ATTEINT: 'Atteint', EN_RETARD: 'En retard', EN_COURS: 'En cours' };
  const SOURCE_RELEVE = {
    MISSION: 'Mission', BON_CARBURANT: 'Bon carburant', SAISIE_ADMINISTRATEUR: 'Saisie manuelle', CORRECTION_VEHICULE: 'Correction (fiche véhicule)',
    MAINTENANCE: 'Maintenance', INCIDENT: 'Incident',
  };
  const kmTexte = (v) => (v == null ? '' : t('{n} km', { n: Number(v).toLocaleString(locale()) }));
  const handlePrint = async () => {
    const v = selectedVehicule;
    if (!v) return;
    const [statuts, releves] = await Promise.all([
      vehiculeMaintenanceService.getStatuts(v.id).catch(() => []),
      vehiculeService.getHistoriqueKilometrage(v.id, 0, 10).then((p) => p?.content ?? []).catch(() => []),
    ]);
    imprimerFiche({
      titre: v.matricule || `#${v.id}`,
      sousTitre: [t('Fiche détaillée'), v.marque].filter(Boolean).join(' · '),
      reference: typeLabel(v.type),
      statut: t(etatVehiculeLabel(v.etat)),
      sections: [
        {
          titre: t('Informations générales'),
          champs: [
            { label: t('Matricule'), valeur: v.matricule },
            { label: t('Marque'), valeur: v.marque },
            { label: t('N° Châssis'), valeur: v.numChassis },
            { label: t('Type'), valeur: typeLabel(v.type) },
            { label: t('Kilométrage'), valeur: kmTexte(v.kilometrage) },
            { label: t('Criticité'), valeur: `${v.criticite || 'C3'} · ${t(criticiteLabel(v.criticite))}` },
            { label: t('État actuel'), valeur: t(etatVehiculeLabel(v.etat)) },
          ],
        },
        {
          titre: t('Maintenance préventive'),
          colonnes: [t('Opération'), t('Statut'), { label: t('Intervalle'), align: 'end' }, { label: t('Prochain seuil'), align: 'end' }, { label: t('Restant'), align: 'end' }],
          lignes: (statuts ?? []).map((s) => [
            s.typeLibelle,
            STATUT_MAINTENANCE[s.statut] ? t(STATUT_MAINTENANCE[s.statut]) : s.statut,
            kmTexte(s.intervalleKm),
            kmTexte(s.prochainSeuilKm),
            s.kmRestants == null ? '' : s.kmRestants < 0
              ? t('{duree} de retard', { duree: kmTexte(Math.abs(s.kmRestants)) })
              : kmTexte(s.kmRestants),
          ]),
          vide: t('Aucun type de maintenance configuré.'),
        },
        {
          titre: t('Derniers relevés kilométriques'),
          colonnes: [t('Date'), { label: t('Relevé'), align: 'end' }, t('Source')],
          lignes: (releves ?? []).map((r) => [
            r.date ? new Date(r.date).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) : '',
            kmTexte(r.kilometrage),
            SOURCE_RELEVE[r.source] ? t(SOURCE_RELEVE[r.source]) : r.source,
          ]),
          vide: t('Aucun relevé enregistré pour ce véhicule.'),
        },
      ],
      signatures: [t('Responsable parc'), t('Conducteur')],
    });
  };

  const handleStats = () => {
    alert(t("Ouvre le dashboard des véhicules pour les statistiques détaillées."));
  };

  const nextEtats = allowedNextEtats(selectedVehicule?.etat);


  const TABLE_COLUMNS_DEF = {
    matricule: {
      label: t("Matricule"),
      cell: (v) => (
        <td key="matricule">
          <span className="vehicules-matricule-badge">
            {v.matricule || `#${v.id}`}
          </span>
        </td>
      ),
    },
    marque: {
      label: t("Marque"),
      cell: (v) => <td key="marque">{v.marque || '—'}</td>,
    },
    numChassis: {
      label: t("N° Châssis"),
      cell: (v) => <td key="numChassis">{v.numChassis || '—'}</td>,
    },
    type: {
      label: t("Type"),
      cell: (v) => <td key="type">{typeLabel(v.type)}</td>,
    },
    kilometrage: {
      label: t("Kilométrage"),
      cell: (v) => (
        <td key="kilometrage">
          {v.kilometrage != null
            ? t('{n} km', { n: Number(v.kilometrage).toLocaleString(locale()) })
            : '—'}
          {alertesMaintenance[v.id]?.enRetard > 0 && (
            <span
              className="vp-badge-retard"
              title={tp('maintenance en retard', alertesMaintenance[v.id].enRetard)}
            >
              <AlertTriangle size={12} strokeWidth={2.5} />
              {alertesMaintenance[v.id].enRetard}
            </span>
          )}
        </td>
      ),
    },
    etat: {
      label: t("État"),
      cell: (v) => (
        <td key="etat">
          <span className={`vehicules-pill color-${etatVehiculeColor(v.etat)}`}>
            {t(etatVehiculeLabel(v.etat))}
          </span>
        </td>
      ),
    },
    criticite: {
      label: t("Criticité"),
      cell: (v) => (
        <td key="criticite">
          <span className={`vehicules-pill color-${criticiteColor(v.criticite)}`}>
            {v.criticite || 'C3'} · {t(criticiteLabel(v.criticite))}
          </span>
        </td>
      ),
    },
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
    setColumnSettings((prev) => ordonnerSelon(prev, VEHICULE_COLUMNS_DEFAULT.map((c) => c.key), (c) => c.key));
  };
  const glisserEntete = useGlisserColonnes(deplacerColonne);

  const visibleColumns = columnSettings.filter((c) => c.visible);

  if (viewMode === 'details' && selectedVehicule) {
    const km = selectedVehicule.kilometrage != null
      ? t('{n} km', { n: Number(selectedVehicule.kilometrage).toLocaleString(locale()) })
      : '—';

    const TABS = [
      { key: 'infos',       label: t("Informations générales"), icon: Info },
      { key: 'maintenance', label: t("Maintenance préventive"), icon: Wrench },
      ...(aDroit(DROITS.VEHICULE_COMPTEURS) ? [{ key: 'historique', label: t("Historique du compteur"), icon: HistoryIcon }] : []),
      ...(aDroit(DROITS.VEHICULE_AMORTISSEMENT) ? [{ key: 'cout', label: t("Coût"), icon: Wallet }] : []),
    ];

    return (
      <div className={`vehicules-container ${isTransitioning ? 'is-transitioning' : ''}`}>
        <FichePage>
          <FicheEntete
            icone={Truck}
            titre={<bdi dir="ltr">{selectedVehicule.matricule || `#${selectedVehicule.id}`}</bdi>}
            sousTitre={[selectedVehicule.marque, typeLabel(selectedVehicule.type)].filter(Boolean).join(' · ')}
            badges={(
              <>
                <Badge ton={tonDepuisCouleur(etatVehiculeColor(selectedVehicule.etat))}>{t(etatVehiculeLabel(selectedVehicule.etat))}</Badge>
                <Badge ton={tonDepuisCouleur(criticiteColor(selectedVehicule.criticite))}>
                  {t('Criticité : {c}', { c: `${selectedVehicule.criticite || 'C3'} · ${t(criticiteLabel(selectedVehicule.criticite))}` })}
                </Badge>
                <Badge ton="gris">{km}</Badge>
              </>
            )}
            onRetour={handleBackToList}
            libelleRetour={t('Retour à la liste')}
            actions={(
              <>
                {peutModifier && (
                  <button type="button" className="cl-action cl-action--bleu" onClick={openEdit}>
                    <SquarePen size={18} /> <span>{t('Modifier')}</span>
                  </button>
                )}
                <button type="button" className="cl-action cl-action--gris" onClick={handlePrint}>
                  <Printer size={18} /> <span>{t('Imprimer')}</span>
                </button>
              </>
            )}
          />

          <Onglets
            onglets={TABS.map((tab) => ({ cle: tab.key, label: tab.label, icone: tab.icon }))}
            actif={activeTab}
            onChanger={setActiveTab}
            ariaLabel={t('Rubriques de la fiche véhicule')}
          />

          <FicheContenu>
            {activeTab === 'infos' && (
              <FicheGrille colonnes={2}>
                <FicheBloc titre={t('Identité')} icone={FileText}>
                  <FicheLignes>
                    <FicheLigne label={t('Matricule')} mono>{selectedVehicule.matricule || '—'}</FicheLigne>
                    <FicheLigne label={t('Marque')}>{selectedVehicule.marque || '—'}</FicheLigne>
                    <FicheLigne label={t('N° châssis')} mono>{selectedVehicule.numChassis || '—'}</FicheLigne>
                    <FicheLigne label={t('Type')}>{typeLabel(selectedVehicule.type)}</FicheLigne>
                    <FicheLigne label={t('Mode de suivi')}>{NATURE_SUIVI[selectedVehicule.nature] ? t(NATURE_SUIVI[selectedVehicule.nature]) : '—'}</FicheLigne>
                  </FicheLignes>
                </FicheBloc>
                <FicheBloc titre={t('État')} icone={CheckCircle2}>
                  <FicheLignes>
                    <FicheLigne label={t('État actuel')}>
                      <Badge ton={tonDepuisCouleur(etatVehiculeColor(selectedVehicule.etat))}>{t(etatVehiculeLabel(selectedVehicule.etat))}</Badge>
                    </FicheLigne>
                    <FicheLigne label={t('Criticité')}>
                      <Badge ton={tonDepuisCouleur(criticiteColor(selectedVehicule.criticite))}>
                        {selectedVehicule.criticite || 'C3'} · {t(criticiteLabel(selectedVehicule.criticite))}
                      </Badge>
                    </FicheLigne>
                    <FicheLigne label={t('Prochain événement')}>{dateFiche(selectedVehicule.dateProchEvt)}</FicheLigne>
                    <FicheLigne label={t('Notification')}>
                      {t(NOTIF_LABELS[selectedVehicule.notif] || 'Aucune')}
                      {selectedVehicule.notifNbrJr ? ` · ${t('{n} j avant', { n: selectedVehicule.notifNbrJr })}` : ''}
                    </FicheLigne>
                  </FicheLignes>
                </FicheBloc>
                <FicheBloc titre={t('Kilométrage et vidange')} icone={Gauge}>
                  <FicheLignes>
                    <FicheLigne label={t('Kilométrage actuel')}>{km}</FicheLigne>
                    <FicheLigne label={t('Dernière vidange')}>
                      {dateFiche(selectedVehicule.dateDernierVidange)}{selectedVehicule.kmDernierVidange != null ? ` · ${kmFiche(selectedVehicule.kmDernierVidange)}` : ''}
                    </FicheLigne>
                    <FicheLigne label={t('Prochaine vidange')}>
                      {selectedVehicule.kmProchainVidange != null ? kmFiche(selectedVehicule.kmProchainVidange) : dateFiche(selectedVehicule.dateProchainVidange)}
                    </FicheLigne>
                  </FicheLignes>
                  {selectedVehicule.kmDernierVidange != null && selectedVehicule.kmProchainVidange > selectedVehicule.kmDernierVidange && selectedVehicule.kilometrage != null && (() => {
                    const total = selectedVehicule.kmProchainVidange - selectedVehicule.kmDernierVidange;
                    const fait = Math.min(100, Math.max(0, ((selectedVehicule.kilometrage - selectedVehicule.kmDernierVidange) / total) * 100));
                    const reste = selectedVehicule.kmProchainVidange - selectedVehicule.kilometrage;
                    return (
                      <div className="fd-jauge">
                        <div className={`fd-jauge-barre ${reste < 0 ? 'fd-ton--rouge' : fait >= 85 ? 'fd-ton--ambre' : ''}`} aria-hidden="true"><span style={{ width: `${fait}%` }} /></div>
                        <p>{reste < 0 ? t('Vidange dépassée de {km}', { km: kmFiche(-reste) }) : t('Encore {km} avant la vidange', { km: kmFiche(reste) })}</p>
                      </div>
                    );
                  })()}
                </FicheBloc>
                <FicheBloc titre={t('Échéances')} icone={AlertTriangle}>
                  <FicheLignes>
                    <FicheLigne label={t('Assurance')}><Echeance date={selectedVehicule.dateProchainAssurance} maintenant={maintenantFiche} /></FicheLigne>
                    <FicheLigne label={t('Visite technique')}><Echeance date={selectedVehicule.dateProchainVisiteTech} maintenant={maintenantFiche} /></FicheLigne>
                    <FicheLigne label={t('Vignette')}><Echeance date={selectedVehicule.dateProchainVignette} maintenant={maintenantFiche} /></FicheLigne>
                    <FicheLigne label={t('Vidange (date)')}><Echeance date={selectedVehicule.dateProchainVidange} maintenant={maintenantFiche} /></FicheLigne>
                  </FicheLignes>
                </FicheBloc>
              </FicheGrille>
            )}

            {activeTab === 'maintenance' && (
              <FicheBloc titre={t('Maintenance préventive')} icone={Wrench}>
                <VehiculeMaintenancePanel
                  vehicule={selectedVehicule}
                  onOpenBon={(bonId) => { window.location.href = `/bons-maintenance?id=${bonId}`; }}
                  onBonCree={handleBonCree}
                />
              </FicheBloc>
            )}

            {activeTab === 'historique' && (
              <FicheBloc titre={t('Historique du compteur')} icone={HistoryIcon}>
                <VehiculeKilometrageHistorique vehiculeId={selectedVehicule.id} />
              </FicheBloc>
            )}

            {activeTab === 'cout' && (
              <FicheBloc titre={t('Coût')} icone={Wallet}>
                <VehiculeCoutOnglet vehicule={selectedVehicule} />
              </FicheBloc>
            )}
          </FicheContenu>
        </FichePage>

        <VehiculeModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSave={handleSave}
          vehicule={selectedVehicule}
          isEditing={!!selectedVehicule}
        />

        <ConfirmModal
          show={confirmModal.show}
          onClose={closeConfirmModal}
          onConfirm={confirmModal.onConfirm}
          type={confirmModal.type}
          title={confirmModal.title}
          message={confirmModal.message}
          confirmText={confirmModal.confirmText}
        />
      </div>
    );
  }

  return (
    <div className={`vehicules-container ${isTransitioning ? 'is-transitioning' : ''}`}>

      <CoutsParcResume version={coutsVersion} onOuvrir={() => setCoutsOpen(true)} />

      <div className="vehicules-actions-bar">
        {peutModifier && (
        <button className="vehicules-action-btn ajouter" onClick={openCreate}>
          <span className="vehicules-action-icon">+</span>
          <span>{t("Ajouter")}</span>
        </button>
        )}

        <button
          className={`vehicules-action-btn details ${!selectedVehicule ? 'disabled' : ''}`}
          disabled={!selectedVehicule}
          onClick={handleViewDetails}
          style={{
            color: '#0284c7',
            borderColor: 'rgba(2, 132, 199, 0.2)',
          }}
        >
          <FileText size={16} strokeWidth={2.5} />
          <span>{t("Détails")}</span>
        </button>

        {peutModifier && (
        <button
          className={`vehicules-action-btn modifier ${!selectedVehicule ? 'disabled' : ''}`}
          disabled={!selectedVehicule}
          onClick={openEdit}
        >
          <SquarePen size={18} strokeWidth={2} aria-hidden="true" />
          <span>{t("Modifier")}</span>
        </button>
        )}

        {peutModifier && (
        <button
          className={`vehicules-action-btn supprimer ${(!selectedVehicule || isDeleting) ? 'disabled' : ''}`}
          disabled={!selectedVehicule || isDeleting}
          onClick={handleDelete}
        >
          <Trash2 size={18} strokeWidth={2} aria-hidden="true" />
          <span>{isDeleting ? t("Suppression...") : t("Supprimer")}</span>
        </button>
        )}

        {peutModifier && selectedVehicule && (
          <>
            <span className="vehicules-actions-sep" aria-hidden="true" />
            {nextEtats.length === 0 ? (
              <span className="vehicules-etat-locked">
                {t(etatVehiculeLabel(selectedVehicule.etat))} {t("— état terminal, aucune action.")}
              </span>
            ) : (
              nextEtats.map((target) => {
                const Icon = ETAT_TARGET_ICON[target] ?? CheckCircle2;
                return (
                  <button
                    key={target}
                    type="button"
                    className={`vehicules-action-btn etat-quick color-${etatVehiculeColor(target)} ${isUpdatingEtat ? 'disabled' : ''}`}
                    disabled={isUpdatingEtat}
                    title={t('Passer à : {etat}', { etat: t(etatVehiculeLabel(target)) })}
                    onClick={() => handleQuickEtat(target)}
                  >
                    {isUpdatingEtat ? (
                      <Loader2 size={16} strokeWidth={2.5} className="vehicules-spin" />
                    ) : (
                      <Icon size={16} strokeWidth={2.5} />
                    )}
                    <span>{t(etatVehiculeLabel(target))}</span>
                  </button>
                );
              })
            )}
          </>
        )}
      </div>

      <div className="vehicules-filter-panel">
        <div className="vehicules-filter-group">
          <span className="vehicules-filter-label">{t("Recherche")}</span>
          <div className="vehicules-filter-input-wrap">
            <Search strokeWidth={2} aria-hidden="true" />
            <input
              type="text"
              placeholder={t("Rechercher par matricule, marque, châssis...")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearch();
              }}
            />
          </div>
        </div>

        <div className="vehicules-filter-group">
          <span className="vehicules-filter-label">{t("État")}</span>
          <div className="vehicules-filter-input-wrap">
            <select value={etatFilter} onChange={(e) => setEtatFilter(e.target.value)}>
              <option value="all">{t("Tous")}</option>
              {Object.entries(ETAT_VEHICULE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{t(v)}</option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          className="vehicules-search-btn"
          onClick={handleSearch}
          title={t("Appliquer les filtres")}
        >
          <Search size={16} strokeWidth={2.5} aria-hidden="true" />
          {t("Chercher")}
        </button>

        <button className="vehicules-filter-reset" onClick={handleResetFilters}>
          {t("Réinitialiser")}
        </button>

        {peutModifier && (
        <button
          type="button"
          className="vp-settings-btn"
          onClick={() => setSettingsOpen(true)}
          title={t("Paramétrer les seuils de maintenance préventive")}
        >
          <Settings size={16} /> {t("Paramètres maintenance")}
        </button>
        )}


        <div className="vehicules-export-stack">
          <button className="vehicules-export-btn excel" title={t("Exporter en Excel")} onClick={handleExportExcel}>
            <Download size={18} strokeWidth={2.5} aria-hidden="true" />
          </button>
          <button className="vehicules-export-btn print" title={t("Imprimer")} onClick={handleImprimerListe}>
            <Printer size={18} strokeWidth={2.5} aria-hidden="true" />
          </button>
          <button className="vehicules-export-btn stats" title={t("Statistiques")} onClick={handleStats}>
            <ChartColumn size={18} strokeWidth={2.5} aria-hidden="true" />
          </button>
          <button className="vehicules-export-btn" title={t("Paramètres des colonnes")} aria-label={t("Paramètres des colonnes")} onClick={openColumnSettings}>
            <Settings2 size={18} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && <div className="vehicules-error-banner">{error}</div>}

      <div className="vehicules-table-wrap">
        <table className="vehicules-table">
          <thead>
            <tr>
              {visibleColumns.map((c) => {
                const def = TABLE_COLUMNS_DEF[c.key];
                if (!def) return null;
                return <th key={c.key} {...glisserEntete(c.key)}>{t(def.label)}</th>;
              })}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={visibleColumns.length || 1} className="vehicules-table-empty">
                  {t("Chargement...")}
                </td>
              </tr>
            ) : paginatedVehicules.length === 0 ? (
              <tr>
                <td colSpan={visibleColumns.length || 1} className="vehicules-table-empty">
                  {vehicules.length === 0
                    ? t("Aucun véhicule pour l'instant. Ajoute le premier avec le bouton ci-dessus.")
                    : t("Aucun véhicule ne correspond à ces filtres.")}
                </td>
              </tr>
            ) : (
              paginatedVehicules.map((v) => (
                <tr
                  key={v.id}
                  className={`vehicules-row ${selectedVehicule?.id === v.id ? 'selected' : ''}`}
                  onClick={() => handleRowClick(v)}
                  title={t('Double-clic pour ouvrir le détail')}
                  onDoubleClick={() => {
                    window.getSelection?.()?.removeAllRanges();
                    setSelectedVehicule(v);
                    setActiveTab('infos');
                    setViewMode('details');
                  }}
                >
                  {visibleColumns.map((c) => TABLE_COLUMNS_DEF[c.key]?.cell(v))}
                </tr>
              ))
            )}
          </tbody>
        </table>

        <Pagination base={1} page={currentPageSafe} taille={PAGE_SIZE} total={filteredVehicules.length} onPage={setCurrentPage} />
      </div>

      {settingsOpen && (
        <div
          className="mtp-panel-overlay"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="mtp-panel-overlay__inner"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="mtp-panel-overlay__close"
              onClick={() => setSettingsOpen(false)}
              aria-label={t("Fermer")}
            >
              {t("×")}
            </button>
            <VehiculeMaintenanceTypesSettings />
          </div>
        </div>
      )}

      <VehiculeModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        vehicule={selectedVehicule}
        isEditing={!!selectedVehicule}
      />

      <PageModal
        isOpen={coutsOpen}
        onClose={fermerCouts}
        title={t("Coût par véhicule")}
        subtitle={t("Carburant, entretien, incidents, amendes et frais fixes, avec le coût au kilomètre")}
        icon={Wallet}
        accent="#0794a4"
        size="full"
      >
        <VehiculeCouts isModal />
      </PageModal>

      <ConfirmModal
        show={confirmModal.show}
        onClose={closeConfirmModal}
        onConfirm={confirmModal.onConfirm}
        type={confirmModal.type}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
      />

      <ColumnSettingsModal
        key={columnSettingsInstanceKey}
        show={showColumnSettings}
        onClose={() => setShowColumnSettings(false)}
        type="vehicule"
        columns={columnSettings}
        onToggleVisibility={toggleColumnVisibility}
        onMove={deplacerColonne}
        onMoveStep={decalerColonne}
        onResetOrder={ordreOrigine}
        onToggleSearch={toggleColumnSearchability}
      />
    </div>
  );
}
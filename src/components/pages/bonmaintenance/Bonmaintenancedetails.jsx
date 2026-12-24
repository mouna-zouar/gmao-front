import { useNavigate } from 'react-router-dom';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BadgeCloture from '../../commun/BadgeCloture';
import { DROITS, droitPage, useDroits } from '../../../constants/privileges';
import {
  CheckCircle,
  ArrowLeftRight,
  ArrowLeft,
  FileText,
  AlertCircle,
  Clock,
  Building2,
  // Activity,
  ChevronRight,
  // Search,
  Loader2,
  Printer,
  Eye,
  PackageSearch,
  // ShoppingCart,
  Users,
  ClipboardList,
  FileCheck,
  Check,
  ShieldCheck,
  Wrench,
  Stethoscope,
  Power,
  Wallet,
  Gauge,
  Flame,
  AlertTriangle,
  MessageSquare,
  MessageCircle,
  QrCode,
  RotateCcw,
  History,
  Phone,
  Tag,
  UserRound,
  ScanSearch,
  MapPin,
  ListOrdered,
  Lock,
  // BellOff,
  XCircle,
  ShieldOff,
  Paperclip,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useCarteLieux } from '../../ui/FiltreLieu/FiltreLieu';
import { cheminLieu, lieuDeLigne } from '../../../services/lieuxCache';
import bonMaintenanceTacheService from '../../../services/Bonmaintenancetacheservice';
import { prioriteLabel, prioriteColor } from '../../../constants/Priorite';
import bonMaintenanceIntervenantService from '../../../services/bonMaintenanceIntervenantService';
import chatBonService from '../../../services/chatBonService';
import { qrSvg, urlBon } from '../../../utils/qrCode';
import PieceEditor from '../../ui/PieceEditor/PieceEditor';
import bonMaintenanceHistoriqueService from '../../../services/Bonmaintenancehistoriqueservice';
import bonMaintenanceDiagnosticService from '../../../services/Bonmaintenancediagnosticservice';
import bonMaintenanceControleEquipementService from '../../../services/bonMaintenanceControleEquipementService';
import bonMaintenanceRemiseEnServiceService from '../../../services/bonMaintenanceRemiseEnServiceService';
import lectureService from '../../../services/lectureService';
import EtatLecture from '../../commun/EtatLecture';
import Modale from '../../commun/Modale';
import ContactFournisseur from './ContactFournisseur';
import ClotureBon from './ClotureBon';
import RouvrirBon from './RouvrirBon';
import slaService from '../../../services/slaService';
import coutService from '../../../services/coutService';
// import rcaCapaService from '../../../services/rcaCapaService';
import reclamationBonMaintenanceService from '../../../services/Reclamationbonmaintenanceservice';
import reclamationServiceComplet from '../../../services/Reclamationservice';
import { precharger } from '../../../services/api';
import lotArticleImmobilistationService from '../../../services/lotArticleImmobilistationCubixService';
// import { BandeauValidation, BoutonsDecision } from './ValidationBon';
import bonMaintenanceRapportService from '../../../services/bonMaintenanceRapportService';
import { libelleTypeEntretien, libelleSourceInformation } from '../../../constants/FicheIntervention';
import {
  useCelebration,
  INTERVENANT_ETAT_LABELS,
  TACHE_ETAT_LABELS,
  GRAVITE_LABELS,
  ETAT_IMMOBILISATION_OPTIONS,
  formatDateTime,
  formatDate,
  formatMontant,
  coutIntervenant,
  nomIntervenantAffiche,
} from './BmdCommun';
import { t, tp, locale } from '../../../i18n';
import { imprimerFiche } from '../../../utils/imprimerListe';
import { enteteImpression } from './circuitAchat';
import './Bonmaintenancedetails.css';
import './BmdEpure.css';
// import { ETAT, ETAPES_DEF, construireParcours, prochaineAction } from './parcoursBon';
import { ETAT, CONFIG_ETAPES_DEFAUT, construireParcours, prochaineAction } from './parcoursBon';
import parametreService from '../../../services/parametreService';
import MenuPlus from '../../commun/MenuPlus';
import { FlowTab } from './onglets/FlowTab';
// import { ReparationEtapes, PanneauDelais, PanneauCout, InfosReclamation } from './PanneauxBon';
import { ReparationEtapes, PanneauDelais, PanneauCout, ReclamationOnglet } from './PanneauxBon';
import { useExecuter } from '../../../store/hooks';
import { bons as moduleBons } from '../../../store/modules/bons';
// import ConseilRenouvellement from '../../commun/decision/ConseilRenouvellement';

const CLE_INFOS_FERMEES = 'gmao.bon.infosFermees';

function ChargementRubrique() {
  return (
    <div className="bmd-rubrique-chargement" role="status" aria-busy="true" aria-label={t('Chargement…')}>
      <span /><span /><span />
    </div>
  );
}

const BmdChat = lazy(() => import('./BmdChat'));
const ModaleQrCode = lazy(() => import('../../ui/QrCode/ModaleQrCode'));
const FormulairePret = lazy(() => import('../Prets/Prets').then((m) => ({ default: m.FormulairePret })));
// const Tracage3DTab = lazy(() => import('./Tracage3DTab'));
// const BmdRapport = lazy(() => import('./BmdRapport'));
import bonPiecesJointesService from '../../../services/bonPiecesJointesService';
import useInfosRepliables from '../../commun/useInfosRepliables';
import { RUBRIQUE_ROLE, libelleRole, peutSaisirRubrique } from './rolesIntervenant';
const RapportDuBon = lazy(() => import('./RapportDuBon'));
const PiecesJointesTab = lazy(() => import('./onglets/PiecesJointesTab').then((m) => ({ default: m.PiecesJointesTab })));
const RecapImmobilisation = lazy(() => import('./RecapImmobilisation'));
const DiagnosticTab = lazy(() => import('./onglets/DiagnosticTab').then((m) => ({ default: m.DiagnosticTab })));
const TachesTab = lazy(() => import('./onglets/TachesTab').then((m) => ({ default: m.TachesTab })));
const IntervenantsTab = lazy(() => import('./onglets/IntervenantsTab').then((m) => ({ default: m.IntervenantsTab })));
const ControleEquipementTab = lazy(() => import('./onglets/ControleEquipementTab').then((m) => ({ default: m.ControleEquipementTab })));
const RemiseEnServiceTab = lazy(() => import('./onglets/RemiseEnServiceTab').then((m) => ({ default: m.RemiseEnServiceTab })));
const CommentairesTab = lazy(() => import('./onglets/CommentairesTab').then((m) => ({ default: m.CommentairesTab })));
const HistoriqueTab = lazy(() => import('./onglets/HistoriqueTab').then((m) => ({ default: m.HistoriqueTab })));
const DocumentsTab = lazy(() => import('./onglets/DocumentsTab').then((m) => ({ default: m.DocumentsTab })));
// const CauseRacineTab = lazy(() => import('./onglets/CauseRacineTab').then((m) => ({ default: m.CauseRacineTab })));

const RUBRIQUES_VERROUILLEES = new Set(['diagnostic', 'reparation', 'taches', 'intervenants', 'controle', 'remiseEnService', 'commentaires']);

function joursDepuis(iso) {
  if (!iso) return null;
  const j = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (isNaN(j) || j < 0) return null;
  if (j === 0) return "aujourd'hui";
  if (j === 1) return 'hier';
  return tp('il y a jours', j);
}

function slaEnClair(sla) {
  if (!sla || (sla.statutReponse === 'NON_APPLICABLE' && sla.statutResolution === 'NON_APPLICABLE')) {
    return { ton: 'neutre', texte: t("Pas de délai fixé") };
  }
  if (sla.statutReponse === 'DEPASSE' || sla.statutResolution === 'DEPASSE') return { ton: 'alerte', texte: t("En retard") };
  if (sla.statutReponse === 'EN_COURS' || sla.statutResolution === 'EN_COURS') {
    const echeance = sla.echeanceResolution || sla.echeanceReponse;
    return { ton: 'attention', texte: echeance ? t('À finir avant le {date}', { date: formatDate(echeance) }) : 'Dans les temps' };
  }
  return { ton: 'ok', texte: t("Dans les temps") };
}

// function rcaEnClair(analyses) {
//   if (!analyses || analyses.length === 0) return { ton: 'neutre', texte: t("Pas encore analysée") };
//   const actions = analyses.flatMap((a) => a.actions || []);
//   if (actions.some((a) => a.enRetard)) return { ton: 'alerte', texte: t("Action en retard") };
//   const ouvertes = actions.filter((a) => a.statut === 'A_FAIRE' || a.statut === 'EN_COURS').length;
//   if (ouvertes > 0) return { ton: 'attention', texte: tp('action', ouvertes) };
//   return { ton: 'ok', texte: t("Analysée") };
// }

const ETAT_EN_CLAIR = {
  1: { texte: 'Nouveau', ton: 'info' },
  2: { texte: 'En pause', ton: 'attention' },
  3: { texte: 'En cours', ton: 'action' },
  4: { texte: 'Terminé', ton: 'ok' },
  10: { texte: 'Annulé', ton: 'neutre' },
};

const GROUPES_RUBRIQUES = [
  {
    titre: 'Comprendre',
    icon: Eye,
    aide: 'Voir où en est le dossier',
    rubriques: [
      // { key: 'rapport', label: "Rapport d'intervention", aide: 'Le compte rendu de la réparation (rédigé par l’IA, relu et validé)', icon: FileCheck },
      { key: 'rapport', label: "Rapport d'intervention", aide: 'Le compte rendu de la réparation (rédigé par l’assistant, relu et validé)', icon: FileCheck },
      // { key: 'tracage', label: 'Traçage ', aide: 'Qui a fait quoi, et quand', icon: Activity },
      { key: 'historique', label: 'Historique', aide: 'Le journal des actions', icon: History },
      { key: 'reclamation', label: 'Réclamation', aide: 'La réclamation à l’origine du bon', icon: AlertTriangle },
    ],
  },
  {
    titre: 'Réparer',
    icon: Wrench,
    aide: 'Le travail sur l’équipement',
    rubriques: [
      { key: 'diagnostic', label: 'Diagnostic', aide: 'La cause de la panne', icon: Stethoscope },
      { key: 'taches', label: 'Tâches', aide: 'Les travaux à planifier', icon: ClipboardList },
      { key: 'intervenants', label: 'Intervenants', aide: 'Qui répare', icon: Users },
    ],
  },
  {
    titre: 'Valider',
    icon: ShieldCheck,
    aide: 'Avant de rendre l’équipement',
    rubriques: [
      { key: 'controle', label: 'Contrôle', aide: 'Les tests de bon fonctionnement', icon: ShieldCheck },
      { key: 'remiseEnService', label: 'Remise en service', aide: 'Le feu vert pour le service (après le contrôle)', icon: Power },
    ],
  },
  {
    titre: 'Échanger',
    icon: MessageCircle,
    aide: 'Discussion, notes et achats',
    rubriques: [
      { key: 'chat', label: 'Chat en direct', aide: 'Discuter avec l’équipe du bon', icon: MessageCircle },
      { key: 'commentaires', label: 'Commentaires', aide: 'Les messages de l’équipe', icon: MessageSquare },
      { key: 'documents', label: "Documents d'achat", aide: 'Commandes et demandes de pièces', icon: FileText },
      { key: 'piecesJointes', label: 'Pièces jointes', aide: 'Photos, rapports, devis et autres fichiers du bon', icon: Paperclip },
    ],
  },
];

const ONGLETS_DOSSIER = GROUPES_RUBRIQUES.flatMap((g, i) => g.rubriques
  .filter((r) => !r.masque)
  .map((r, j) => ({ ...r, groupe: g.titre, debutGroupe: i > 0 && j === 0 })));

const CLES_ONGLETS = new Set(ONGLETS_DOSSIER.map((r) => r.key));

// Barre du dossier : 6 onglets ; chacun regroupe une ou plusieurs rubriques (sélecteur à l'intérieur s'il y en a plusieurs)
// Ordre : intervenants avant les tâches, rapport après le contrôle (avant : Rapport en premier).
const ONGLETS_BARRE = [
  { cle: 'reclamation', label: 'Réclamation', icon: AlertTriangle, rubriques: ['reclamation'] },
  { cle: 'diagnostic', label: 'Diagnostic', icon: Stethoscope, rubriques: ['diagnostic'] },
  { cle: 'intervenants', label: 'Intervenants', titre: 'Intervenants et temps', icon: Users, rubriques: ['intervenants'] },
  { cle: 'travaux', label: 'Tâches et pièces', icon: ClipboardList, rubriques: ['taches', 'documents'] },
  { cle: 'validation', label: 'Contrôle', titre: 'Contrôle et remise en service', icon: ShieldCheck, rubriques: ['controle', 'remiseEnService'] },
  { cle: 'rapport', label: 'Rapport', icon: FileCheck, rubriques: ['rapport'] },
  // { cle: 'echanges', label: 'Discussion', titre: 'Discussion et historique', icon: MessageCircle, rubriques: ['chat', 'commentaires', 'historique', 'tracage'] },
  { cle: 'echanges', label: 'Discussion', titre: 'Discussion et historique', icon: MessageCircle, rubriques: ['chat', 'commentaires', 'historique'] },
  { cle: 'piecesJointes', label: 'Pièces jointes', icon: Paperclip, rubriques: ['piecesJointes'] },
];
const RUBRIQUE_PAR_CLE = new Map(ONGLETS_DOSSIER.map((r) => [r.key, r]));
// const ongletDeRubrique = (cle) => ONGLETS_BARRE.find((o) => o.rubriques.includes(cle)) || ONGLETS_BARRE[0];

const ongletsSelonEtapes = (config) => ONGLETS_BARRE.flatMap((o) => {
  if (o.cle === 'diagnostic') return config.diagnostic ? [o] : [];
  if (o.cle === 'intervenants') return config.intervenants ? [o] : [];
  if (o.cle === 'travaux') return config.taches ? [o] : [{ ...o, label: "Documents d'achat", rubriques: ['documents'] }];
  if (o.cle === 'validation') return config.controle ? [o] : [{ ...o, label: 'Remise en service', rubriques: ['remiseEnService'] }];
  return [o];
});

const TITRES_TIROIR = {
  sla: { label: 'Délais', icon: Clock },
  cout: { label: 'Coût de la réparation', icon: Wallet },
//   rca: { label: 'Cause racine', icon: Search },
};

GROUPES_RUBRIQUES.forEach((g) => g.rubriques.forEach((r) => { TITRES_TIROIR[r.key] = r; }));

TITRES_TIROIR.reparation = { label: 'Réparation', aide: 'Étape 1 : les intervenants · Étape 2 : les tâches', icon: Wrench };

function Tiroir({ rubrique, onClose, children }) {
  if (!rubrique) return null;
  const def = TITRES_TIROIR[rubrique] || { label: rubrique };
  return (
    <Modale ouvert onFermer={onClose} icone={def.icon} titre={t(def.label)} taille={def.large ? 'xl' : 'lg'} className="bmx-modale">
      <div className="bmx-page bmx-tiroir bmx-tiroir--modale">{children}</div>
    </Modale>
  );
}

function prechargerBon(id, lot) {
  if (!id) return null;
  const b = `/bon-maintenance/${id}`;
  return precharger(`${b}/resume`, [
    b,
    `/bon-maintenance-diagnostic${b}`,
    `/bon-maintenance-tache${b}`,
    `/bon-maintenance-intervenant${b}`,
    `/bon-maintenance-controle-equipement${b}`,
    `/bon-maintenance-remise-en-service${b}`,
    `/bon-maintenance-historique${b}`,
    `/bon-maintenance-document-achat${b}`,
    `/reclamation-bon-maintenance${b}/reclamations`,
    `/sla/bon/${id}`,
    `/cout/bon/${id}`,
//     `/rca-capa/bon/${id}`,
    `${b}/rapport`,
    ...(lot ? [`/gmao-cubix/lot-article-immobilisations/${lot}`] : []),
  ]);
}

export default function BonMaintenanceDetails({ bonMaintenance, onBack, ongletInitial = null }) {
  const navigate = useNavigate();
  const aDroit = useDroits();
  useMemo(() => prechargerBon(bonMaintenance?.id, bonMaintenance?.lotArticleImmobilistationId), [bonMaintenance?.id, bonMaintenance?.lotArticleImmobilistationId]);
  const [bon, setBon] = useState(bonMaintenance);
  const executer = useExecuter();
  const [loading, setLoading] = useState(!bonMaintenance);
  const [error, setError] = useState(null);
  const [tiroir, setTiroir] = useState(null);
  const [ongletDossier, setOngletDossier] = useState({ key: ongletInitial && CLES_ONGLETS.has(ongletInitial) ? ongletInitial : 'diagnostic', form: false, version: 0 });
  const refOnglets = useRef(null);
  const [etapesBon, setEtapesBon] = useState(CONFIG_ETAPES_DEFAUT);
  const ongletsBarre = ongletsSelonEtapes(etapesBon);
  const ongletDe = (cle) => ongletsBarre.find((o) => o.rubriques.includes(cle)) || ongletsBarre[0];
  const rubriqueVisible = (cle) => ongletsBarre.some((o) => o.rubriques.includes(cle));
  const cleRubrique = rubriqueVisible(ongletDossier.key) ? ongletDossier.key : ongletsBarre[0].rubriques[0];
  const [dernieresRubriques, setDernieresRubriques] = useState({});
  const [celebrer, celebrationElement] = useCelebration();
  const [impressionEnCours, setImpressionEnCours] = useState(false);
  const [nonLusChat, setNonLusChat] = useState(0);
  const [qrOuvert, setQrOuvert] = useState(false);
  const [pretOuvert, setPretOuvert] = useState(false);
  const [pretInfo, setPretInfo] = useState(null);
  const [editeurPiece, setEditeurPiece] = useState(null);
  const [versionDocuments, setVersionDocuments] = useState(0);
  const [rapportIa, setRapportIa] = useState(null);
  useEffect(() => {
    if (!bon?.id) return undefined;
    let annule = false;
    bonMaintenanceRapportService.get(bon.id)
      .then((r) => { if (!annule) setRapportIa(r); })
      .catch(() => { });
    return () => { annule = true; };
  }, [bon?.id]);
  const fermerQr = useCallback(() => setQrOuvert(false), []);
  const [recapImmoOuvert, setRecapImmoOuvert] = useState(false);
  // const [infosFermees, setInfosFermees] = useState(() => {
  //   try { return localStorage.getItem(CLE_INFOS_FERMEES) === '1'; } catch { return false; }
  // });
  // const basculerInfos = () => setInfosFermees((v) => {
  //   try { localStorage.setItem(CLE_INFOS_FERMEES, v ? '0' : '1'); } catch {}
  //   return !v;
  // });
  const { infosFermees, basculerInfos, classeInfos } = useInfosRepliables(CLE_INFOS_FERMEES);
  const [contactFournisseurOuvert, setContactFournisseurOuvert] = useState(false);
  const [clotureOuverte, setClotureOuverte] = useState(false);
  const [rouvrirOuvert, setRouvrirOuvert] = useState(false);
  const fermerRecapImmo = useCallback(() => setRecapImmoOuvert(false), []);
  const etatBonRef = useRef(bonMaintenance?.etat);
  useEffect(() => { etatBonRef.current = bon?.etat; }, [bon?.etat]);

  const [reclamations, setReclamations] = useState([]);
  const [loadingReclamations, setLoadingReclamations] = useState(false);
  const [equipement, setEquipement] = useState(null);
  const carteLieux = useCarteLieux();
  const lieuBon = cheminLieu(carteLieux, lieuDeLigne(carteLieux, bon?.lieuId, bon?.lotArticleImmobilistationId));
  const [dernierControle, setDernierControle] = useState(null);
  const [derniereRemiseEnService, setDerniereRemiseEnService] = useState(null);
  const [intervenantsFlow, setIntervenantsFlow] = useState([]);

  const [lectureBon, setLectureBon] = useState(null);
  const nbIntervenants = intervenantsFlow.length;
  const [loadingIntervenantsFlow, setLoadingIntervenantsFlow] = useState(false);
  const [historiqueFlow, setHistoriqueFlow] = useState([]);
  const [nbDiagnostics, setNbDiagnostics] = useState(0);
  const [nbTaches, setNbTaches] = useState(null);
  const [nbPiecesJointes, setNbPiecesJointes] = useState(null);
  const idBonPj = bonMaintenance?.id;
  useEffect(() => {
    if (!idBonPj) return undefined;
    let annule = false;
    bonPiecesJointesService.nombre(idBonPj).then((n) => { if (!annule) setNbPiecesJointes(n); }).catch(() => {});
    return () => { annule = true; };
  }, [idBonPj]);
  const [tachesFlow, setTachesFlow] = useState(null);

  useEffect(() => {
    let annule = false;
    parametreService.etapesBon().then((c) => { if (!annule) setEtapesBon(c); });
    return () => { annule = true; };
  }, []);
  const [resumePret, setResumePret] = useState(false);
  const [slaInfo, setSlaInfo] = useState(null);
  const [coutInfo, setCoutInfo] = useState(null);
  useEffect(() => {
    const id = bonMaintenance?.id;
    if (id == null || !resumePret) return undefined;
    let annule = false;
    lectureService.bon(id)
      .then((l) => { if (!annule) setLectureBon(l); })
      .catch(() => { });
    return () => { annule = true; };
  }, [bonMaintenance?.id, nbIntervenants, resumePret]);

//   const [rcaAnalyses, setRcaAnalyses] = useState([]);
//   const [loadingRca, setLoadingRca] = useState(false);
  const [expandedSections, setExpandedSections] = useState({
    reclamation: true,
    bon: true,
    equipement: true,
    interventions: true,
    controle: true,
    remiseService: true,
    historique: false,
  });

  useEffect(() => {
    if (!bonMaintenance || !bonMaintenance.id) {
      setLoading(false);
      return;
    }
    const loadBonDetails = async () => {
      setLoading(true);
      try {
        const bonDetails = await executer(moduleBons.actions.obtenir(bonMaintenance.id));
        setBon(bonDetails);
      } catch (err) {
        console.error('Erreur chargement détails du bon:', err);
        setError(t("Impossible de charger ce bon de maintenance. Vérifiez la connexion puis réessayez."));
        setBon(bonMaintenance);
      } finally {
        setLoading(false);
      }
    };
    loadBonDetails();
  }, [bonMaintenance, executer]);

  const chargerSlaEtCout = useCallback(() => {
    if (!bon?.id) return;
    slaService.getPourBon(bon.id).then(setSlaInfo).catch(() => setSlaInfo(null));
    coutService.getPourBon(bon.id).then(setCoutInfo).catch(() => setCoutInfo(null));
  }, [bon?.id]);

  const prioriteBon = bon?.priorite;
  const etatBon = bon?.etat;
  useEffect(() => { chargerSlaEtCout(); }, [chargerSlaEtCout, prioriteBon, etatBon]);

  const idBonChat = bon?.id;
  const chargerNonLusChat = useCallback(() => {
    if (!idBonChat) return;
    chatBonService.getNonLus([idBonChat])
      .then((parBon) => setNonLusChat(parBon[idBonChat] || 0))
      .catch(() => setNonLusChat(0));
  }, [idBonChat]);

  useEffect(() => { chargerNonLusChat(); }, [chargerNonLusChat]);

//   const chargerRca = useCallback(() => {
//     if (!bon?.id) {
//       setRcaAnalyses([]);
//       return;
//     }
//     setLoadingRca(true);
//     rcaCapaService.getParBon(bon.id)
//       .then((data) => setRcaAnalyses(data ?? []))
//       .catch((err) => {
//         console.error('Erreur chargement RCA/CAPA :', err);
//         setRcaAnalyses([]);
//       })
//       .finally(() => setLoadingRca(false));
//   }, [bon?.id]);

//   useEffect(() => { chargerRca(); }, [chargerRca]);

  const chargerResume = useCallback(async () => {
    const id = bonMaintenance?.id;
    if (!id) return;
    setLoadingIntervenantsFlow(true);
    const [diagnostics, taches, intervenants, controles, remises, historique] = await Promise.all([
      bonMaintenanceDiagnosticService.getByBonMaintenance(id).catch(() => []),
      bonMaintenanceTacheService.getByBonMaintenance(id).catch(() => null),
      bonMaintenanceIntervenantService.getByBonMaintenance(id).catch(() => []),
      bonMaintenanceControleEquipementService.getByBonMaintenance(id).catch(() => []),
      bonMaintenanceRemiseEnServiceService.getByBonMaintenance(id).catch(() => []),
      bonMaintenanceHistoriqueService.findByBonMaintenanceId(id).catch(() => []),
    ]);
    setNbDiagnostics((diagnostics ?? []).length);
    setNbTaches(taches ? taches.length : null);
    setTachesFlow(taches ?? null);
    setIntervenantsFlow(intervenants ?? []);
    setDernierControle((controles ?? [])[0] ?? null);
    setDerniereRemiseEnService((remises ?? [])[0] ?? null);
    setHistoriqueFlow(historique ?? []);
    setLoadingIntervenantsFlow(false);
    setResumePret(true);
  }, [bonMaintenance?.id]);

  useEffect(() => { chargerResume(); }, [chargerResume]);

  useEffect(() => {
    if (!bonMaintenance || !bonMaintenance.id) return;
    const loadReclamations = async () => {
      setLoadingReclamations(true);
      try {
        const data = await reclamationBonMaintenanceService.getReclamationsByBonMaintenance(bonMaintenance.id);
        const liste = data || [];
        setReclamations(liste);
        const completes = await Promise.all(liste.map(async (r) => (
          r && r.id != null && !('checklist' in r && 'codePanneCode' in r)
            ? { ...r, ...(await reclamationServiceComplet.getById(r.id).catch(() => ({}))) }
            : r
        )));
        setReclamations(completes);
      } catch (err) {
        console.error('Erreur chargement réclamations:', err);
      } finally {
        setLoadingReclamations(false);
      }
    };
    loadReclamations();
  }, [bonMaintenance]);

  useEffect(() => {
    if (!bon?.lotArticleImmobilistationId) {
      setEquipement(null);
      return;
    }
    lotArticleImmobilistationService.getById(bon.lotArticleImmobilistationId)
      .then(setEquipement)
      .catch((err) => {
        console.error('Erreur chargement équipement :', err);
        setEquipement(null);
      });
  }, [bon?.lotArticleImmobilistationId]);

  const rafraichirBon = useCallback(async () => {
    if (!bonMaintenance?.id) return;
    try {
      const bonMaj = await executer(moduleBons.actions.obtenir(bonMaintenance.id));
      if (etatBonRef.current !== ETAT.EFFECTUE && bonMaj?.etat === ETAT.EFFECTUE) {
        celebrer('bon-cloture', bonMaj.num || t('Bon #{id}', { id: bonMaj.id }));
      }
      setBon(bonMaj);
      chargerResume();
      slaService.getPourBon(bonMaintenance.id).then(setSlaInfo).catch(() => {});
      coutService.getPourBon(bonMaintenance.id).then(setCoutInfo).catch(() => {});
    } catch (err) {
      console.error('Erreur rafraîchissement du bon :', err);
    }
  }, [bonMaintenance?.id, celebrer, chargerResume, executer]);

  const ouvrir = (key, form = false) => {
    if (CLES_ONGLETS.has(key)) {
      if (ongletDossier.key !== key) { chargerResume(); chargerSlaEtCout(); chargerNonLusChat(); }
      setOngletDossier((o) => ({ key, form, version: o.version + 1 }));
      // setDernieresRubriques((d) => ({ ...d, [ongletDeRubrique(key).cle]: key }));
      setDernieresRubriques((d) => ({ ...d, [ongletDe(key).cle]: key }));
      setTimeout(() => refOnglets.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
      return;
    }
    setTiroir({ key, form });
  };
  const fermerTiroir = useCallback(() => {
    setTiroir(null);
    chargerResume();
    chargerSlaEtCout();
    chargerNonLusChat();
  }, [chargerResume, chargerSlaEtCout, chargerNonLusChat]);

  const toggleSection = (section) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };


  if (loading) {
    return (
      <div className="bmd-container bmx-page">
        <div className="bmx-chargement">
          <Loader2 size={36} className="bmx-tourne" />
          <p>{t("Ouverture du dossier…")}</p>
        </div>
      </div>
    );
  }

  if (error || !bon || bon.id == null) {
    return (
      <div className="bmd-container bmx-page">
        <div className="bmx-erreur">
          <AlertCircle size={36} />
          <p>{error || t("Ce bon de maintenance est introuvable.")}</p>
          <button type="button" onClick={onBack} className="bmx-btn bmx-btn--clair">
            <ArrowLeft size={18} /> {t("Revenir à la liste")}
          </button>
        </div>
      </div>
    );
  }

  const reclamation = reclamations.length > 0 ? reclamations[0] : null;
  const parcours = construireParcours({
    bon,
    nbDiagnostics,
    intervenants: intervenantsFlow,
    controle: dernierControle,
    remise: derniereRemiseEnService,
    taches: tachesFlow,
    config: etapesBon,
  });
  const etatClair = ETAT_EN_CLAIR[bon.etat] || { texte: t("Inconnu"), ton: 'neutre' };
  const sla = slaEnClair(slaInfo);
//   const rca = rcaEnClair(rcaAnalyses);
  const nbFaites = parcours.etapes.filter((e) => e.statut === 'fait').length;
  // const progression = parcours.cloture ? 100 : Math.round((Math.min(nbFaites, ETAPES_DEF.length - 1) / (ETAPES_DEF.length - 1)) * 100);
  const progression = parcours.cloture ? 100 : Math.round((Math.min(nbFaites, parcours.nb - 1) / (parcours.nb - 1)) * 100);

  const compteurs = {
    diagnostic: resumePret ? nbDiagnostics : null,
    taches: nbTaches,
    intervenants: resumePret ? intervenantsFlow.length : null,
    historique: resumePret ? historiqueFlow.length : null,
    controle: dernierControle ? 1 : null,
    chat: nonLusChat > 0 ? nonLusChat : null,
    rapport: rapportIa?.contenu ? 1 : null,
    piecesJointes: nbPiecesJointes,
  };

  // const ongletActif = ongletDeRubrique(ongletDossier.key);
  // const progressionFaite = Math.round((parcours.etapes.filter((e) => e.statut === 'fait').length / ETAPES_DEF.length) * 100);
  const ongletActif = ongletDe(cleRubrique);
  const progressionFaite = Math.round((parcours.etapes.filter((e) => e.statut === 'fait').length / parcours.nb) * 100);
  const suivante = prochaineAction({ bon, parcours, intervenants: intervenantsFlow });
  // bouton principal de l'en-tête : l'action attendue à l'étape en cours (rien sur un bon annulé ou terminé)
  const actionSuivante = bon.etat !== ETAT.ANNULE && !parcours.cloture && suivante?.bouton ? suivante.bouton : null;
  const ActionSuivanteIcone = suivante?.icon || ChevronRight;
  const peutCloturer = !parcours.cloture && bon.etat !== ETAT.ANNULE;
  // const bloqueControleRemise = !parcours.cloture && dernierControle?.conforme === false && derniereRemiseEnService?.conforme === false;
  const nomEquipement = equipement?.designation || bon.titre || 'Équipement non renseigné';
  const urgenceTexte = bon.urgence ? ['Faible', 'Moyenne', 'Élevée'][bon.urgence - 1] : 'Non définie';

  const imprimerBon = async () => {
    if (impressionEnCours) return;
    setImpressionEnCours(true);
    try {
      const id = bon.id;
      const [diagnostics, taches, intervenants, controles, remises, pieces] = await Promise.all([
        bonMaintenanceDiagnosticService.getByBonMaintenance(id).catch(() => []),
        bonMaintenanceTacheService.getByBonMaintenance(id).catch(() => []),
        bonMaintenanceIntervenantService.getByBonMaintenance(id).catch(() => []),
        bonMaintenanceControleEquipementService.getByBonMaintenance(id).catch(() => []),
        bonMaintenanceRemiseEnServiceService.getByBonMaintenance(id).catch(() => []),
        bonMaintenanceRapportService.pieces(id).catch(() => []),
      ]);
      const periode = (debut, fin) => ((debut || fin) ? `${formatDateTime(debut)} → ${formatDateTime(fin)}` : '');
      const immo = (lotId) => (lotId == null ? '' : (lotId === bon.lotArticleImmobilistationId && equipement?.designation) || t('Équipement #{id}', { id: lotId }));
      const etatImmo = (v) => {
        const o = ETAT_IMMOBILISATION_OPTIONS.find((x) => x.value === v);
        return o ? t(o.label) : '';
      };
      const intervenantNom = (intervenantId) => {
        const i = (intervenants ?? []).find((x) => x.id === intervenantId);
        return i ? nomIntervenantAffiche(i) : (intervenantId != null ? `#${intervenantId}` : '');
      };

      const qr = await qrSvg(urlBon(id)).catch(() => null);
      const societe = await enteteImpression().catch(() => null);
      imprimerFiche({
        qr,
        societe,
        titre: nomEquipement === 'Équipement non renseigné' ? t(nomEquipement) : nomEquipement,
        sousTitre: t('Bon de maintenance'),
        reference: bon.num || t('Bon #{id}', { id: bon.id }),
        statut: t(etatClair.texte),
        sections: [
          {
            titre: t('Informations générales'),
            champs: [
              { label: t('Titre'), valeur: bon.titre, large: true },
              { label: t('Date'), valeur: formatDate(bon.date) },
              { label: t('Date de clôture'), valeur: bon.dateCloture ? formatDate(bon.dateCloture) : '' },
              { label: t('Priorité'), valeur: bon.priorite ? `${bon.priorite} · ${t(prioriteLabel(bon.priorite))}` : '' },
              { label: t('Urgence'), valeur: t(urgenceTexte) },
              { label: t("Type d'entretien"), valeur: bon.type != null ? t(libelleTypeEntretien(bon.type)) : '' },
              { label: t("Source de l'information"), valeur: bon.sourceInformation != null ? t(libelleSourceInformation(bon.sourceInformation)) : '' },
              { label: t('Demandeur'), valeur: bon.personnelDemandantNom },
              { label: t('Service'), valeur: bon.serviceNom || bon.service?.description },
              { label: t('Dépôt'), valeur: bon.depotNom || bon.depot?.codeDepots },
              { label: t('Modèle'), valeur: [equipement?.marque, equipement?.modele].filter(Boolean).join(' ') },
              { label: t('Lieu'), valeur: lieuBon, large: true },
              { label: t('Gamme'), valeur: bon.gammeLibelle, large: true },
              { label: t('Prestataire'), valeur: bon.prestataire?.raisonSociale || bon.prestataire?.nom },
              { label: t('Sous-traitant'), valeur: bon.sousTraitant },
              { label: t('Réclamation'), valeur: reclamation ? (reclamation.num || `#${reclamation.id}`) : '' },
            ],
          },
          { titre: t('Description'), texte: bon.description },
          rapportIa?.contenu && {
            titre: rapportIa.statut === 1 ? t("Rapport d'intervention") : t("Rapport d'intervention (brouillon)"),
            texte: [
              rapportIa.contenu.resume,
              rapportIa.contenu.panneConstatee && `${t('Panne constatée')} : ${rapportIa.contenu.panneConstatee}`,
              rapportIa.contenu.causeIdentifiee && `${t('Cause identifiée')} : ${rapportIa.contenu.causeIdentifiee}`,
              rapportIa.contenu.remede && `${t('Remède')} : ${rapportIa.contenu.remede}`,
              rapportIa.contenu.travauxRealises?.length > 0 && `${t('Travaux réalisés')} :\n${rapportIa.contenu.travauxRealises.map((x) => `• ${x}`).join('\n')}`,
              rapportIa.contenu.piecesRemplacees?.length > 0 && `${t('Pièces remplacées')} :\n${rapportIa.contenu.piecesRemplacees.map((x) => `• ${x}`).join('\n')}`,
              rapportIa.contenu.controlesEtRemiseEnService && `${t('Contrôles et remise en service')} : ${rapportIa.contenu.controlesEtRemiseEnService}`,
              rapportIa.contenu.recommandations?.length > 0 && `${t('Recommandations')} :\n${rapportIa.contenu.recommandations.map((x) => `• ${x}`).join('\n')}`,
              rapportIa.statut === 1 && t('Validé par {nom} le {date}.', { nom: rapportIa.valideParNom || '—', date: rapportIa.valideLe ? new Date(rapportIa.valideLe).toLocaleDateString(locale()) : '—' }),
            ].filter(Boolean).join('\n\n'),
          },
          {
            titre: t('Diagnostics'),
            colonnes: [t('Date'), t('Technicien'), t('Gravité'), t('Cause probable'), { label: t('Durée est.'), align: 'end' }],
            lignes: (diagnostics ?? []).map((d) => [
              formatDateTime(d.dateDiagnostic),
              d.personnelNom,
              d.gravite != null ? t(GRAVITE_LABELS[d.gravite] || String(d.gravite)) : '',
              d.causeProbable,
              d.dureeEstimeeHeures != null ? t('{n} h', { n: d.dureeEstimeeHeures }) : '',
            ]),
            vide: t("Aucun diagnostic pour l'instant."),
          },
          {
            titre: t('Tâches'),
            colonnes: [{ label: t('N°'), largeur: '8%' }, t('Désignation'), t('État'), t('Planifié'), t('Intervenant')],
            lignes: (taches ?? []).map((tache) => [
              tache.ordre,
              [tache.designation, tache.nom].filter(Boolean).join(' — '),
              tache.etat != null ? t(TACHE_ETAT_LABELS[tache.etat] || String(tache.etat)) : '',
              periode(tache.dateDebut, tache.dateFin),
              tache.intervenantId != null ? intervenantNom(tache.intervenantId) : '',
            ]),
            vide: t("Aucune tâche pour l'instant."),
          },
          {
            titre: t('Pièces demandées / commandées'),
            colonnes: [t('Désignation'), { label: t('Qté'), align: 'end', largeur: '9%' }, { label: t('Unité'), largeur: '9%' }, { label: t('Document'), largeur: '30%' }],
            lignes: (pieces ?? []).map((x) => [
              [x.designation, x.code ? `(${x.code})` : '', x.tache ? `— ${x.tache}` : ''].filter(Boolean).join(' '),
              x.quantite != null ? x.quantite.toLocaleString(locale()) : '',
              x.unite || '',
              [x.type ? t(x.type) : '', x.document || '', x.dateDocument ? formatDate(x.dateDocument) : ''].filter(Boolean).join(' · '),
            ]),
            vide: t('Aucun article demandé ou commandé.'),
          },
          {
            titre: t('Intervenants'),
            colonnes: [t('Intervenant'), t('État'), t('Période'), { label: t('Heures'), align: 'end' }, { label: t('Coût total'), align: 'end' }],
            lignes: (intervenants ?? []).map((i) => [
              nomIntervenantAffiche(i),
              i.etat != null ? t(INTERVENANT_ETAT_LABELS[i.etat] || String(i.etat)) : '',
              periode(i.dateDebutIntervention, i.dateFinIntervention),
              i.nbrHeure != null ? t('{n} h', { n: i.nbrHeure }) : '',
              coutIntervenant(i) != null ? formatMontant(coutIntervenant(i)) : '',
            ]),
            vide: t("Aucun intervenant pour l'instant."),
          },
          {
            titre: t('Contrôles équipement'),
            colonnes: [t('Date'), t('Type'), t('Contrôleur'), { label: t('Mesuré / attendu'), align: 'end' }, t('Conformité')],
            lignes: (controles ?? []).map((c) => [
              formatDateTime(c.dateControle),
              c.typeControle ? t(c.typeControle) : t('Contrôle'),
              c.personnelNom,
              (c.valeurMesuree != null || c.valeurAttendue != null) ? `${c.valeurMesuree ?? '—'} / ${c.valeurAttendue ?? '—'}` : '',
              c.conforme == null ? '' : c.conforme ? t('Conforme') : t('Non conforme'),
            ]),
            vide: t("Aucun contrôle pour l'instant."),
          },
          {
            titre: t('Remise en service'),
            colonnes: [t('Date'), t('Décision'), t('Autorisé par'), t('Immobilisation'), t('État après')],
            lignes: (remises ?? []).map((d) => [
              formatDateTime(d.date),
              d.conforme == null ? '' : d.conforme ? t('Autorisée') : t('Refusée'),
              d.autoriseParNom,
              immo(d.lotArticleImmobilistationId),
              etatImmo(d.etatApres),
            ]),
            vide: t("Aucune décision de remise en service pour l'instant."),
          },
          coutInfo && {
            titre: t('Coût de la réparation'),
            champs: [
              { label: t("Main d'œuvre"), valeur: coutInfo.coutMainOeuvre != null ? formatMontant(coutInfo.coutMainOeuvre) : '' },
              { label: t('Pièces du dépôt'), valeur: coutInfo.coutPiecesDepot != null ? formatMontant(coutInfo.coutPiecesDepot) : '' },
              { label: t('Achats fournisseur'), valeur: coutInfo.coutAchats != null ? formatMontant(coutInfo.coutAchats) : '' },
              { label: t('Coût total'), valeur: coutInfo.coutTotal != null ? formatMontant(coutInfo.coutTotal) : '' },
            ],
          },
        ],
        signatures: [t('Technicien'), t('Responsable maintenance'), t('Service demandeur')],
      });
    } finally {
      setImpressionEnCours(false);
    }
  };

  const signesVitaux = [
    { key: 'sla', icon: Clock, label: t("Délai"), valeur: sla.texte, ton: sla.ton, rubrique: 'sla' },
    { key: 'cout', icon: Wallet, label: t("Coût"), valeur: coutInfo ? formatMontant(coutInfo.coutTotal) : '—', ton: 'neutre', rubrique: 'cout' },
    { key: 'priorite', icon: Gauge, label: t("Priorité"), valeur: prioriteLabel(bon.priorite), ton: `prio-${prioriteColor(bon.priorite)}`, priorite: true },
    { key: 'urgence', icon: Flame, label: t("Urgence"), valeur: urgenceTexte, ton: bon.urgence === 3 ? 'alerte' : bon.urgence === 2 ? 'attention' : 'neutre' },
//     { key: 'rca', icon: Search, label: t("Cause racine"), valeur: loadingRca ? '…' : rca.texte, ton: rca.ton, rubrique: 'rca' },
  ];

  const annule = bon.etat === ETAT.ANNULE;
  const verrouille = bon.etat === ETAT.EFFECTUE || annule;
  const achatsBloques = verrouille;
  // const enLectureSeule = (cle) => (verrouille && RUBRIQUES_VERROUILLEES.has(cle))
  //   || (cle === 'rapport' && (annule || bon.validationStatut === 'VALIDE'));
  const horsRole = (cle) => !peutSaisirRubrique(cle, intervenantsFlow);
  const enLectureSeule = (cle) => (verrouille && RUBRIQUES_VERROUILLEES.has(cle))
    || (cle === 'rapport' && (annule || bon.validationStatut === 'VALIDE'))
    || (resumePret && horsRole(cle));
  const avisRole = (cle) => (resumePret && !verrouille && horsRole(cle) ? (
    <p className="bmz-avis-role" role="note">
      <Lock size={14} aria-hidden="true" />
      {t('Lecture seule : il faut être intervenant de ce bon avec le rôle « {role} » pour saisir ici.', { role: t(libelleRole(RUBRIQUE_ROLE[cle])) })}
    </p>
  ) : null);
  const contenuTiroir = () => (tiroir ? (
    <>{avisRole(tiroir.key)}<fieldset className="bmz-verrou" disabled={enLectureSeule(tiroir.key)}><Suspense fallback={<ChargementRubrique />}>{contenuRubrique(tiroir.key, tiroir.form)}</Suspense></fieldset></>
  ) : null);
  const contenuRubrique = (cle, auto) => {
    switch (cle) {
      case 'flow':
        return (
          <FlowTab
            bon={bon}
            reclamation={reclamation}
            reclamations={reclamations}
            equipement={equipement}
            interventions={intervenantsFlow}
            loadingInterventions={loadingIntervenantsFlow}
            controle={dernierControle}
            remiseService={derniereRemiseEnService}
            historique={historiqueFlow}
            expandedSections={expandedSections}
            toggleSection={toggleSection}
            loadingReclamations={loadingReclamations}
          />
        );
      case 'rapport':
        return (
          // <BmdRapport
          //   bon={bon}
          //   equipementNom={nomEquipement === 'Équipement non renseigné' ? t(nomEquipement) : nomEquipement}
          //   onChange={setRapportIa}
          //   onBonModifie={rafraichirBon}
          // />
          <RapportDuBon
            bon={bon}
            equipementNom={nomEquipement === 'Équipement non renseigné' ? t(nomEquipement) : nomEquipement}
            rapportIA={rapportIa}
            onChange={setRapportIa}
            onBonModifie={rafraichirBon}
          />
        );
      // case 'tracage':
      //   return <Tracage3DTab bon={bon} reclamations={reclamations} />;
      case 'reclamation':
        if (loadingReclamations) return <ChargementRubrique />;
        return reclamations.length === 0 ? (
          <p className="bmz-vide">{t('Aucune réclamation liée à ce bon.')}</p>
        ) : (
          <div className="bmz-onglet-reclamations">
            {/* {reclamations.map((rec) => <InfosReclamation key={rec.id} reclamation={rec} />)} */}
            {reclamations.map((rec) => <ReclamationOnglet key={rec.id} reclamation={rec} />)}
          </div>
        );
      case 'diagnostic':
        return <DiagnosticTab bonMaintenanceId={bon.id} defaultLotArticleImmobilistationId={bon.lotArticleImmobilistationId} autoOpenForm={auto} />;
      case 'reparation':
        return (
          <ReparationEtapes
            intervenants={<IntervenantsTab bonMaintenanceId={bon.id} defaultLotArticleImmobilistationId={bon.lotArticleImmobilistationId} onBonMaybeChanged={rafraichirBon} onCelebrer={celebrer} autoOpenForm={auto} />}
            taches={<TachesTab bonMaintenanceId={bon.id} defaultLotArticleImmobilistationId={bon.lotArticleImmobilistationId} etapesBon={etapesBon} nbDiagnostics={nbDiagnostics} />}
          />
        );
      case 'taches':
        return <TachesTab bonMaintenanceId={bon.id} defaultLotArticleImmobilistationId={bon.lotArticleImmobilistationId} autoOpenForm={auto} etapesBon={etapesBon} nbDiagnostics={nbDiagnostics} />;
      case 'intervenants':
        return <IntervenantsTab bonMaintenanceId={bon.id} defaultLotArticleImmobilistationId={bon.lotArticleImmobilistationId} onBonMaybeChanged={rafraichirBon} onCelebrer={celebrer} autoOpenForm={auto} bonEtat={bon.etat} />;
      case 'controle':
        return <ControleEquipementTab bonMaintenanceId={bon.id} defaultLotArticleImmobilistationId={bon.lotArticleImmobilistationId} autoOpenForm={auto} />;
      case 'remiseEnService':
        return <RemiseEnServiceTab bonMaintenanceId={bon.id} defaultLotArticleImmobilistationId={bon.lotArticleImmobilistationId} onBonMaybeChanged={rafraichirBon} onCelebrer={celebrer} autoOpenForm={auto} bonEtat={bon.etat} />;
      case 'chat':
        return <BmdChat bonId={bon.id} onNonLusChange={setNonLusChat} />;
      case 'commentaires':
        return <CommentairesTab bonMaintenanceId={bon.id} />;
      case 'historique':
        return <HistoriqueTab bonMaintenanceId={bon.id} />;
      case 'piecesJointes':
        return <PiecesJointesTab bonMaintenanceId={bon.id} lectureSeule={bon.etat === ETAT.ANNULE || bon.validationStatut === 'VALIDE'} onNombreChange={setNbPiecesJointes} />;
      case 'documents':
        // return <DocumentsTab key={versionDocuments} bonMaintenanceId={bon.id} bon={bon} />;
        return (
          <DocumentsTab key={versionDocuments} bonMaintenanceId={bon.id} bon={bon}
            onCreerPiece={aDroit(DROITS.BON_ARTICLES) ? setEditeurPiece : null}
            creationBloquee={achatsBloques ? (annule ? t('Ce bon est annulé : il ne peut plus être modifié.') : t('Ce bon est effectué : plus de demande ni de commande possible.')) : null} />
        );
      case 'sla':
        return <PanneauDelais sla={slaInfo} />;
      case 'cout':
        return <PanneauCout cout={coutInfo} />;
//       case 'rca':
//         return <CauseRacineTab bon={bon} reclamations={reclamations} analyses={rcaAnalyses} loading={loadingRca} onRecharger={chargerRca} />;
      default:
        return null;
    }
  };

  const GROUPES_INFOS = [
    {
      titre: t("Demande"),
      lignes: [
        { icon: UserRound, label: t("Demandeur"), valeur: bon.personnelDemandantNom || '—' },
        { icon: Tag, label: t("Type d'entretien"), valeur: bon.type != null ? t(libelleTypeEntretien(bon.type)) : '—' },
        { icon: Phone, label: t("Source de l'information"), valeur: bon.sourceInformation != null ? t(libelleSourceInformation(bon.sourceInformation)) : '—' },
      ],
    },
    {
      titre: t("Équipement"),
      entete: {
        texte: nomEquipement === 'Équipement non renseigné' ? t(nomEquipement) : nomEquipement,
        onClick: bon.lotArticleImmobilistationId ? () => setRecapImmoOuvert(true) : null,
      },
      lignes: [
        // { icon: Wrench, label: t("Modèle"), valeur: [equipement?.marque, equipement?.modele].filter(Boolean).join(' ') || '—' },
        { icon: MapPin, label: t("Lieu"), valeur: lieuBon || '—' },
        ...(bon.gammeLibelle ? [{ icon: ListOrdered, label: t("Gamme"), valeur: bon.gammeLibelle }] : []),
        { icon: Building2, label: t("Service"), valeur: bon.serviceNom || bon.service?.description || '—' },
        // { icon: PackageSearch, label: t("Dépôt"), valeur: bon.depotNom || bon.depot?.codeDepots || '—' },
      ],
    },
    {
      titre: t("Intervention"),
      action: bon.fournisseurId ? {
        label: t('Contacter le fournisseur'),
        detail: bon.fournisseurNom || null,
        onClick: () => setContactFournisseurOuvert(true),
      } : null,
      lignes: [
        { icon: Users, label: t("Prestataire"), valeur: bon.prestataire?.raisonSociale || bon.prestataire?.nom || '—' },
      ],
    },
  ];
  const pointTon = (ton) => (['alerte', 'prio-red'].includes(ton) ? 'alerte' : ['attention', 'prio-amber'].includes(ton) ? 'attention' : ton === 'ok' ? 'ok' : 'neutre');

  return (
    <div className="bmd-container bmx-page bmz-page bmz-page--onglets bmz-v4">
      <div className="bmz-haut">
      <header className="bmz-entete">
        <button type="button" className="bmz-retour" onClick={onBack} title={t("Tous les bons")} aria-label={t("Tous les bons")}>
          <ArrowLeft size={18} />
        </button>
        <div className="bmz-identite">
          <div className="bmz-identite-haut">
            <span className="bmz-num">{bon.num || t('Bon #{id}', { id: bon.id })}</span>
            <span className={`bmz-etat bmz-point--${pointTon(etatClair.ton)}`}>{t(etatClair.texte)}</span>
            {/* {(bon.etat === ETAT.EN_COURS || bon.etat === ETAT.SUSPENDU) && bon.lotArticleImmobilistationId && (
              <span className="bmz-lecture-seule" title={t('Mode maintenance : les alertes de cet équipement (agent, réseau) arrivent sans notification jusqu’à la fin du bon.')}>
                <BellOff size={12} aria-hidden="true" /> {t('Alertes en sourdine')}
              </span>
            )} */}
            {verrouille && (
              <span className="bmz-lecture-seule" title={annule ? t('Ce bon est annulé : il ne peut plus être modifié.')
                : bon.validationStatut === 'VALIDE'
                  ? [
                    t('Validé et archivé'),
                    bon.validationParNom && t('Par {nom}', { nom: bon.validationParNom }),
                    bon.dateValidation && new Date(bon.dateValidation).toLocaleString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
                    bon.validationCommentaire && `« ${bon.validationCommentaire} »`,
                  ].filter(Boolean).join('\n') : t('Ce bon est effectué : il ne peut plus être modifié.')}>
                <Lock size={12} aria-hidden="true" /> {bon.validationStatut === 'VALIDE' ? t('Archivé') : t('Lecture seule')}
              </span>
            )}
            <BadgeCloture type={bon.typeCloture} motif={bon.motifCloture} />
          </div>
          <h1 className="bmz-titre">{nomEquipement}</h1>
          <p className="bmz-resume">
            {bon.titre && bon.titre !== nomEquipement ? <>{t(bon.titre)} · </> : null}
            {t('Signalé le {date}', { date: formatDate(bon.date) })}
            {joursDepuis(bon.date) ? t(', {quand}', { quand: joursDepuis(bon.date) }) : ''}
            {/* {reclamation ? t(' suite à la réclamation {num}', { num: reclamation.num || `#${reclamation.id}` }) : ''} */}
            {reclamation && (
              <>
                {t(' suite à la réclamation')}{' '}
                <button type="button" className="bmz-reclamation-lien" onClick={() => navigate(`/reclamations?id=${reclamation.id}`)} title={t('Ouvrir la réclamation')}>
                  {reclamation.num || `#${reclamation.id}`}
                </button>
              </>
            )}
          </p>
        </div>
        <div className="bmz-actions">
          {/* {bon.validationStatut === 'A_VALIDER' && <BoutonsDecision bon={bon} onMaj={() => rafraichirBon()} compact />} */}
          {actionSuivante && (
            <button type="button" className="bmz-btn bmz-btn--plein bmz-btn--libelle" onClick={() => ouvrir(actionSuivante.rubrique, !!actionSuivante.form)}>
              <ActionSuivanteIcone size={16} aria-hidden="true" /> <span>{actionSuivante.label}</span>
            </button>
          )}
          {/* {(parcours.cloture || bloqueControleRemise) && bon.fournisseurId && (
            <button type="button" className={`bmz-btn ${parcours.cloture ? 'bmz-btn--plein ' : ''}bmz-btn--libelle`} onClick={() => setContactFournisseurOuvert(true)}
              title={bon.fournisseurNom ? t('Contacter {nom}', { nom: bon.fournisseurNom }) : undefined}>
              <Phone size={16} aria-hidden="true" /> <span>{t('Contacter le fournisseur')}</span>
            </button>
          )} */}
          <button type="button" className="bmz-btn bmz-btn--libelle" onClick={imprimerBon} disabled={impressionEnCours}>
            {impressionEnCours ? <Loader2 size={16} className="bmx-spin" /> : <Printer size={16} />}
            <span>{impressionEnCours ? t('Préparation…') : t('Imprimer')}</span>
          </button>
          <MenuPlus className="bmz-plus" libelle={t('Plus d’actions sur le bon')} elements={[
            { cle: 'chat', label: t('Discuter'), icone: MessageCircle, onClick: () => ouvrir('chat'), pastille: nonLusChat },
            peutCloturer && { cle: 'cloturer', label: t('Clôturer le bon'), icone: CheckCircle, onClick: () => setClotureOuverte(true) },
            Number(bon.etat) === ETAT.EFFECTUE && { cle: 'rouvrir', label: t('Rouvrir le bon'), icone: RotateCcw, onClick: () => setRouvrirOuvert(true), titre: t('Repasser le bon « En cours » ; sa réclamation sera rouverte aussi') },
            // bon.fournisseurId && { cle: 'fournisseur', label: t('Contacter le fournisseur'), icone: Phone, onClick: () => setContactFournisseurOuvert(true), titre: bon.fournisseurNom ? t('Contacter {nom}', { nom: bon.fournisseurNom }) : undefined },
            // bon.lotArticleImmobilistationId && { cle: 'recap', label: t('Récap équipement'), icone: ScanSearch, onClick: () => setRecapImmoOuvert(true), titre: t('État, pannes, coûts, préventif et historique de l’équipement') },
            aDroit(DROITS.BON_ARTICLES) && { cle: 'demande', label: t('Demande de fourniture'), icone: PackageSearch, onClick: () => setEditeurPiece('DEMANDE'), desactive: achatsBloques, titre: achatsBloques ? (annule ? t('Ce bon est annulé : il ne peut plus être modifié.') : t('Ce bon est effectué : plus de demande ni de commande possible.')) : undefined },
            aDroit(DROITS.BON_ARTICLES) && { cle: 'besoin', label: t('Expression des besoins'), icone: ClipboardList, onClick: () => setEditeurPiece('BESOIN'), desactive: achatsBloques, titre: achatsBloques ? (annule ? t('Ce bon est annulé : il ne peut plus être modifié.') : t('Ce bon est effectué : plus de demande ni de commande possible.')) : undefined },
            // aDroit(DROITS.BON_ARTICLES) && { cle: 'commande', label: t('Commande fournisseur'), icone: ShoppingCart, onClick: () => setEditeurPiece('COMMANDE'), desactive: achatsBloques, titre: achatsBloques ? (annule ? t('Ce bon est annulé : il ne peut plus être modifié.') : t('Ce bon est effectué : plus de demande ni de commande possible.')) : undefined },
            { cle: 'qr', label: t('QR code du bon'), icone: QrCode, onClick: () => setQrOuvert(true) },
            aDroit(droitPage('/prets')) && { cle: 'pret', label: t('Prêter un appareil'), icone: ArrowLeftRight, onClick: () => setPretOuvert(true), titre: t('Confier un appareil de remplacement au service pendant la réparation') },
          ]} />
        </div>
      </header>

      <section className="bmz-parcours" aria-label={t("Parcours de la réparation")}>
        <ol className={`bmz-ligne${annule ? ' is-annule' : ''}`} style={{ '--bmz-p': (annule ? progressionFaite : progression) / 100, '--bmz-nb': parcours.nb }}>
          {parcours.etapes.map((e) => {
            // bon annulé : aucune étape « en cours », les étapes non faites restent grisées
            const etape = annule && e.statut !== 'fait' ? { ...e, statut: 'avenir' } : e;
            const IconStatut = etape.statut === 'fait' ? Check : etape.statut === 'probleme' ? AlertTriangle : etape.icon;
            return (
              <li key={etape.key} className={`bmz-etape is-${etape.statut}`}>
                {/* <button type="button" onClick={() => ouvrir(etape.rubrique)} title={t(etape.detail || etape.aide)} */}
                <button type="button" onClick={() => (etape.key === 'cloture' && peutCloturer ? setClotureOuverte(true) : ouvrir(etape.rubrique))}
                  title={etape.key === 'cloture' && peutCloturer ? t('Clôturer le bon') : t(etape.detail || etape.aide)}
                  aria-current={etape.statut === 'actuel' || etape.statut === 'probleme' ? 'step' : undefined}>
                  <span className="bmz-etape-point"><IconStatut size={14} strokeWidth={2.6} /></span>
                  <span className="bmz-etape-nom">{t(etape.label)}</span>
                  <span className="bmz-etape-aide">{t(etape.detail || etape.aide)}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <span className="bmz-parcours-compte">
          {annule ? <span className="bmz-parcours-annule"><XCircle size={13} aria-hidden="true" /> {t('Annulé')}</span> : parcours.cloture ? t('Terminé') : t('Étape {n} sur {total}', { n: Math.min(parcours.indexActuel + 1, parcours.nb), total: parcours.nb })}
        </span>
      </section>

      </div>

      {/* <BandeauValidation bon={bon} /> */}
      {bon.garantieStatut === 'EXPIREE' && bon.lotArticleImmobilistationId && (
        <button type="button" className="bmz-hors-garantie" onClick={() => setRecapImmoOuvert(true)}
          title={t('Ouvrir le récapitulatif de l’équipement')}>
          <ShieldOff size={20} aria-hidden="true" />
          <div>
            <strong>{bon.garantieFin
              ? t('Équipement hors garantie depuis le {date}.', { date: formatDate(bon.garantieFin) })
              : t('Équipement hors garantie.')}</strong>
            <span>{t('La réparation est à la charge de l’établissement.')}</span>
          </div>
          <ChevronRight size={18} className="bmz-hors-garantie__fleche" aria-hidden="true" />
        </button>
      )}
      {/* {bon.lotArticleImmobilistationId && <ConseilRenouvellement equipementId={bon.lotArticleImmobilistationId} />} */}

      {/* <div className="bmz-plan"> */}
      {/* <div className={`bmz-plan${infosFermees ? ' is-infos-fermees' : ''}`}> */}
      <div className={`bmz-plan${classeInfos}`}>
      {infosFermees && (
        <button type="button" className="bmz-rail-infos" onClick={basculerInfos}
          title={t('Afficher les informations')} aria-label={t('Afficher les informations')} aria-expanded="false">
          <PanelLeftOpen size={18} aria-hidden="true" />
          <span className="bmz-rail-infos__texte">{t('Informations')}</span>
          {reclamations.length > 0 && <span className="bmz-rail-infos__texte bmz-rail-infos__texte--doux">{reclamations.length > 1 ? t('Réclamations') : t('Réclamation')}</span>}
        </button>
      )}
      {/* <div className="bmz-corps bmz-corps--sans-rapport"> */}
      <div className="bmz-corps bmz-corps--sans-rapport" hidden={infosFermees}>

        <div className="bmz-col">
          <section className="bmz-carte bmz-infos" aria-label={t("Informations générales du bon")}>
            {/* <h2 className="bmz-carte-titre">{t("Informations")}</h2> */}
            <h2 className="bmz-carte-titre">
              {t("Informations")}
              <button type="button" className="bmz-replier-infos" onClick={basculerInfos}
                title={t('Masquer les informations')} aria-label={t('Masquer les informations')} aria-expanded="true">
                <PanelLeftClose size={16} aria-hidden="true" />
              </button>
            </h2>

            <div className="bmz-infos-bloc" aria-label={t("En un coup d'œil")}>
              <h3 className="bmz-sous-titre">{t("En un coup d'œil")}</h3>
              <ul className="bmz-tuiles">
                {signesVitaux.map((v) => {
                  const Icon = v.icon;
                  const contenu = (
                    <>
                      <span className="bmz-tuile-label"><Icon size={14} /> {t(v.label)}</span>
                      <span className={`bmz-tuile-valeur bmz-point--${pointTon(v.ton)}`} title={t(v.valeur)}>{t(v.valeur)}</span>
                      {v.rubrique && <ChevronRight size={14} className="bmz-tuile-fleche" />}
                    </>
                  );
                  return (
                    <li key={v.key}>
                      {v.rubrique ? (
                        <button type="button" className="bmz-tuile is-cliquable" onClick={() => ouvrir(v.rubrique)}>
                          {contenu}
                        </button>
                      ) : (
                        <div className="bmz-tuile" title={v.priorite ? t("Priorité calculée automatiquement (criticité + urgence + disponibilité d'alternative)") : undefined}>
                          {contenu}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="bmz-lecture">
                <EtatLecture objet={lectureBon ?? bon} actif={[1, 2, 3].includes(Number(bon?.etat))} />
              </p>
            </div>

            <div className="bmz-infos-bloc">
              <h3 className="bmz-sous-titre">{t("Détails du bon")}</h3>
              {GROUPES_INFOS.map((g) => (
                <div key={g.titre} className="bmz-info-groupe">
                  <h4>{g.titre}</h4>
                  {g.entete && (g.entete.onClick ? (
                    <button type="button" className="bmz-info-entete is-cliquable" onClick={g.entete.onClick}
                      title={t('État, pannes, coûts, préventif et historique de l’équipement')}>
                      <span>{g.entete.texte}</span>
                      <ScanSearch size={15} aria-hidden="true" />
                    </button>
                  ) : (
                    <p className="bmz-info-entete">{g.entete.texte}</p>
                  ))}
                  <dl>
                    {g.lignes.map((i) => {
                      const Icon = i.icon;
                      return (
                        <div key={i.label}>
                          <dt><Icon size={13} /> {i.label}</dt>
                          <dd title={i.valeur}>{i.valeur}</dd>
                        </div>
                      );
                    })}
                  </dl>
                  {g.action && (
                    <button type="button" className="bmz-info-action" onClick={g.action.onClick}>
                      <span className="bmz-info-action__icone"><Phone size={15} aria-hidden="true" /></span>
                      <span className="bmz-info-action__texte">
                        <strong>{g.action.label}</strong>
                        {g.action.detail && <small>{g.action.detail}</small>}
                      </span>
                      <ChevronRight size={15} className="rtl-miroir bmz-info-action__fleche" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* {reclamations.length > 0 && ( */}
        {/* <section className="bmz-col bmz-carte bmz-reclamations" aria-label={t('Réclamation')}> */}
        {/* <h2 className="bmz-carte-titre">{reclamations.length > 1 ? t('Réclamations') : t('Réclamation')}</h2> */}
        {/* <div className="bmz-defile"> */}
        {/* {reclamations.map((r) => <InfosReclamation key={r.id} reclamation={r} />)} */}
        {/* </div> */}
        {/* </section> */}
        {/* )} */}

      </div>

      <section className="bmz-carte bmz-do" ref={refOnglets} aria-label={t('Dossier')}>
        <div className="bmz-do-barre" role="tablist" aria-label={t('Dossier')}>
          {ongletsBarre.map((o) => {
            const Icon = o.icon;
            const actif = ongletActif.cle === o.cle;
            const nChat = o.rubriques.includes('chat') ? (compteurs.chat || 0) : 0;
            const n = nChat > 0 ? nChat : o.rubriques.reduce((acc, k) => (k === 'chat' || compteurs[k] == null ? acc : (acc ?? 0) + compteurs[k]), null);
            return (
              <button
                key={o.cle}
                type="button"
                role="tab"
                aria-selected={actif}
                className={`bmz-do-onglet ${actif ? 'is-actif' : ''}`}
                onClick={() => ouvrir(actif ? cleRubrique : (dernieresRubriques[o.cle] && o.rubriques.includes(dernieresRubriques[o.cle]) ? dernieresRubriques[o.cle] : o.rubriques[0]))}
                title={[t(o.titre || o.label), ...o.rubriques.map((k) => t(RUBRIQUE_PAR_CLE.get(k)?.aide || ''))].filter(Boolean).join(' · ')}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{t(o.label)}</span>
                {n != null && (
                  <span className={`bmz-nb ${nChat > 0 ? 'bmz-nb--alerte' : ''}`}
                    title={nChat > 0 ? tp('message non lu', nChat) : undefined}>{n}</span>
                )}
              </button>
            );
          })}
        </div>
        {ongletActif.rubriques.length > 1 && (
          <div className="bmz-do-sous" role="tablist" aria-label={t(ongletActif.titre || ongletActif.label)}>
            {ongletActif.rubriques.map((k) => {
              const r = RUBRIQUE_PAR_CLE.get(k);
              if (!r) return null;
              const Icon = r.icon;
              const n = compteurs[k];
              return (
                <button key={k} type="button" role="tab" aria-selected={cleRubrique === k}
                  className={`bmz-do-sous__btn ${cleRubrique === k ? 'is-actif' : ''}`} onClick={() => ouvrir(k)} title={t(r.aide)}>
                  <Icon size={14} aria-hidden="true" /> {t(r.label.trim())}
                  {n != null && <span className={`bmz-nb ${k === 'chat' && n > 0 ? 'bmz-nb--alerte' : ''}`}>{n}</span>}
                </button>
              );
            })}
          </div>
        )}
        <div className="bmz-do-contenu" role="tabpanel" key={`${cleRubrique}-${ongletDossier.version}`}>
          {avisRole(cleRubrique)}
          <fieldset className="bmz-verrou" disabled={enLectureSeule(cleRubrique)}>
            <Suspense fallback={<ChargementRubrique />}>{contenuRubrique(cleRubrique, ongletDossier.form)}</Suspense>
          </fieldset>
        </div>
      </section>
      </div>

      <PieceEditor
        ouvert={editeurPiece != null}
        type={editeurPiece || 'DEMANDE'}
        bonMaintenance={bon}
        onFermer={() => setEditeurPiece(null)}
        onCree={() => setVersionDocuments((v) => v + 1)}
      />

      <Tiroir rubrique={tiroir?.key} onClose={fermerTiroir}>
        <div key={`${tiroir?.key}-${tiroir?.form}`}>{contenuTiroir()}</div>
      </Tiroir>

      {pretInfo && <p className="bmz-pret-info" role="status"><Check size={14} aria-hidden="true" /> {pretInfo}</p>}
      <Suspense fallback={null}>
      {pretOuvert && (
        <FormulairePret
          preRempli={{ remplaceId: bon.lotArticleImmobilistationId || null, bonMaintenanceId: bon.id, bonNum: bon.num || '', lieuId: lieuDeLigne(carteLieux, bon.lieuId, bon.lotArticleImmobilistationId) ?? bon.lieuId ?? null }}
          onFermer={() => setPretOuvert(false)}
          onEnregistre={(p) => { setPretOuvert(false); setPretInfo(t('Prêt {n} créé : retrouvez-le dans Interventions › Appareils de prêt.', { n: p?.num || '' })); setTimeout(() => setPretInfo(null), 6000); }}
        />
      )}
      <RouvrirBon ouvert={rouvrirOuvert} bon={bon} reclamation={reclamation} onFermer={() => setRouvrirOuvert(false)}
        onRouvert={() => {
          setRouvrirOuvert(false);
          setReclamations((rs) => rs.map((r) => ([2, 3].includes(Number(r?.etat)) ? { ...r, etat: 1, dateResolution: null, dateCloture: null } : r)));
          rafraichirBon();
        }} />
      <ClotureBon ouvert={clotureOuverte} bon={bon} controle={dernierControle} remise={derniereRemiseEnService}
        onFermer={() => setClotureOuverte(false)} onCloture={() => { rafraichirBon(); chargerResume(); }} />
      <ContactFournisseur ouvert={contactFournisseurOuvert} fournisseurId={bon.fournisseurId} fournisseurNom={bon.fournisseurNom}
        bon={bon} onFermer={() => setContactFournisseurOuvert(false)} />
      {recapImmoOuvert && bon.lotArticleImmobilistationId && (
        <RecapImmobilisation lotArticleImmobilistationId={bon.lotArticleImmobilistationId} bonCourantId={bon.id} onFermer={fermerRecapImmo} />
      )}
      {qrOuvert && (
        <ModaleQrCode
          url={urlBon(bon.id)}
          titre={nomEquipement === 'Équipement non renseigné' ? t(nomEquipement) : nomEquipement}
          sousTitre={bon.titre && bon.titre !== nomEquipement ? bon.titre : t('Bon de maintenance')}
          reference={bon.num || t('Bon #{id}', { id: bon.id })}
          appel={t('Scannez pour ouvrir le bon')}
          onClose={fermerQr}
        />
      )}
      </Suspense>

      {celebrationElement}
    </div>
  );
}

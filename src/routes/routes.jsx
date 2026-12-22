import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import ChargementPage, { LimiteChargement } from './ChargementPage';
import Dashboard from '../components/pages/Dashboard/Dashboard';
const PageIntrouvable = lazy(() => import('../components/pages/Introuvable/PageIntrouvable'));
const Login = lazy(() => import('../components/pages/login/Login'));

const IMPORTS = {
    CompteurList: () => import('../components/pages/Compteurs/Compteurs'),
    Formations: () => import('../components/pages/Formations/Formations'),
    Reclamations: () => import('../components/pages/Reclamations/Reclamations'),
    BonsMaintenance: () => import('../components/pages/bonmaintenance/Bonsmaintenance'),
    Referentielconsultation: () => import('../components/pages/Referentiel/Referentielconsultation'),
    Fichebonmaintenance: () => import('../components/pages/Fichebonmaintenance/Fichebonmaintenance'),
    Planningbonmaintenance: () => import('../components/pages/planning/Planningbonmaintenance'),
    PlanningParIntervenant: () => import('../components/pages/planning/PlanningParIntervenant'),
    PlanningTechnicien: () => import('../components/pages/planning/Planningtechnicien'),
    PlanningEquipe: () => import('../components/pages/planning/PlanningEquipe'),
    StockAlertes: () => import('../components/pages/stock/StockAlertes'),
    Notifications: () => import('../components/pages/Notifications/Notifications'),
    DocumentsAchat: () => import('../components/pages/DocumentsAchat/DocumentsAchat'),
    Installations: () => import('../components/pages/Installations/Installations'),
    Prets: () => import('../components/pages/Prets/Prets'),
    IndicateursPerformance: () => import('../components/pages/Indicateurs/IndicateursPerformance'),
    Rapports: () => import('../components/pages/Rapports/Rapports'),
    ImportExcel: () => import('../components/pages/ImportExcel/ImportExcel'),
    Planning: () => import('../components/pages/Vues/Planning'),
    Analyses: () => import('../components/pages/Vues/Analyses'),
    ConnexionEquipements: () => import('../components/pages/Supervision/ConnexionEquipements'),
    SupervisionVues: () => import('../components/pages/Vues/SupervisionVues'),
    Metrologie: () => import('../components/pages/Metrologie/Metrologie'),
    Materiovigilance: () => import('../components/pages/Metrologie/Materiovigilance'),
    Maintenancetaches: () => import('../components/pages/taches/Maintenancetaches'),
    Gammes: () => import('../components/pages/gammes/Gammes'),
    Reclamationdashboard: () => import('../components/pages/rec-dashboard/Reclamationdashboard'),
    Bonmaintenancedashboard: () => import('../components/pages/bon-main/Bonmaintenancedashboard'),
    Bonmaintenancetachestable: () => import('../components/pages/bon-main-tache/Bonmaintenancetachestable'),
    Workflow: () => import('../components/pages/workflow/Workflow'),
    Anomalies: () => import('../components/pages/Anomalies/Anomalies'),
    MaintenancePredictive: () => import('../components/pages/MaintenancePredictive/Maintenancepredictive'),
    BlocagesImmobilisation: () => import('../components/pages/Blocagesimmobilisation/Blocagesimmobilisation'),
    Disponibilite: () => import('../components/pages/Disponibilite/Disponibilite'),
    Sla: () => import('../components/pages/Sla/Sla'),
    VehiculesPage: () => import('../components/pages/parc/vehicules/VehiculesPage'),
    VehiculeConducteurs: () => import('../components/pages/parc/VehiculeConducteurs/VehiculeConducteurs'),
    PermisConduite: () => import('../components/pages/parc/PermisConduite/PermisConduite'),
    VehiculeMissions: () => import('../components/pages/parc/VehiculeMissions/VehiculeMissions'),
    VehiculeTracage: () => import('../components/pages/parc/VehiculeMissions/VehiculeTracage'),
    VehiculeBonsCarburant: () => import('../components/pages/parc/VehiculeBonsCarburant/VehiculeBonsCarburant'),
    VehiculeIncidents: () => import('../components/pages/parc/VehiculeIncident/VehiculeIncidents'),
    ControlesVehicules: () => import('../components/pages/parc/Controles/Controles'),
    VehiculeReservations: () => import('../components/pages/parc/VehiculeReservations/VehiculeReservations'),
    Projets: () => import('../components/pages/parc/Projets/Projets'),
    Emplacements: () => import('../components/pages/parc/Emplacements/Emplacements'),
    ParcDashboard: () => import('../components/pages/parc/ParcDashboard/ParcDashboard'),
    Cout: () => import('../components/pages/Cout/Cout'),
    ParcPlanning: () => import('../components/pages/parc/Planning/ParcPlanning'),
    Risque: () => import('../components/pages/Risque/Risque'),
    Intelligence: () => import('../components/pages/Intelligence/Intelligence'),
    AlertesMachines: () => import('../components/pages/AlertesMachines/AlertesMachines'),
    Supervision: () => import('../components/pages/Supervision/Supervision'),
    Renouvellement: () => import('../components/pages/Renouvellement/Renouvellement'),
    TableauDeBord: () => import('../components/pages/TableauDeBord/TableauDeBord'),
    ParametresSysteme: () => import('../components/pages/ParametresSysteme/ParametresSysteme'),
    EspacePersonnel: () => import('../components/pages/EspacePersonnel/EspacePersonnel'),
    EtatEquipement: () => import('../components/pages/Etatequipement/Etatequipement'),
    EquipementFiche: () => import('../components/pages/Equipements/EquipementFiche'),
    VehiculeAmendes: () => import('../components/pages/parc/Vehiculeamendes/Vehiculeamendes'),
    VehiculeCouts: () => import('../components/pages/parc/VehiculeCouts/VehiculeCouts'),
};

const CompteurList = lazy(IMPORTS.CompteurList);
const Formations = lazy(IMPORTS.Formations);
const Reclamations = lazy(IMPORTS.Reclamations);
const BonsMaintenance = lazy(IMPORTS.BonsMaintenance);
const Referentielconsultation = lazy(IMPORTS.Referentielconsultation);
const Fichebonmaintenance = lazy(IMPORTS.Fichebonmaintenance);
// const Planningbonmaintenance = lazy(IMPORTS.Planningbonmaintenance); → vue de /planning
const PlanningParIntervenant = lazy(IMPORTS.PlanningParIntervenant);
// const PlanningTechnicien = lazy(IMPORTS.PlanningTechnicien); → vue de /planning
// const PlanningEquipe = lazy(IMPORTS.PlanningEquipe); → vue de /planning
const StockAlertes = lazy(IMPORTS.StockAlertes);
const Notifications = lazy(IMPORTS.Notifications);
const DocumentsAchat = lazy(IMPORTS.DocumentsAchat);
const Installations = lazy(IMPORTS.Installations);
const Prets = lazy(IMPORTS.Prets);
const IndicateursPerformance = lazy(IMPORTS.IndicateursPerformance);
const Rapports = lazy(IMPORTS.Rapports);
const ImportExcel = lazy(IMPORTS.ImportExcel);
const Planning = lazy(IMPORTS.Planning);
const Analyses = lazy(IMPORTS.Analyses);
// const ConnexionEquipements = lazy(IMPORTS.ConnexionEquipements);  → onglet de /supervision
const SupervisionVues = lazy(IMPORTS.SupervisionVues);
const Metrologie = lazy(IMPORTS.Metrologie);
const Materiovigilance = lazy(IMPORTS.Materiovigilance);
const Maintenancetaches = lazy(IMPORTS.Maintenancetaches);
const Gammes = lazy(IMPORTS.Gammes);
const Reclamationdashboard = lazy(IMPORTS.Reclamationdashboard);
const Bonmaintenancedashboard = lazy(IMPORTS.Bonmaintenancedashboard);
const Bonmaintenancetachestable = lazy(IMPORTS.Bonmaintenancetachestable);
const Workflow = lazy(IMPORTS.Workflow);
// const Anomalies = lazy(IMPORTS.Anomalies); → vue de /analyses
// const MaintenancePredictive = lazy(IMPORTS.MaintenancePredictive); → vue de /analyses
// const BlocagesImmobilisation = lazy(IMPORTS.BlocagesImmobilisation); → vue de /analyses
// const Disponibilite = lazy(IMPORTS.Disponibilite); → vue de /analyses
// const Sla = lazy(IMPORTS.Sla); → vue de /analyses
const VehiculesPage = lazy(IMPORTS.VehiculesPage);
const VehiculeConducteurs = lazy(IMPORTS.VehiculeConducteurs);
const PermisConduite = lazy(IMPORTS.PermisConduite);
const VehiculeMissions = lazy(IMPORTS.VehiculeMissions);
const VehiculeTracage = lazy(IMPORTS.VehiculeTracage);
const VehiculeBonsCarburant = lazy(IMPORTS.VehiculeBonsCarburant);
const VehiculeIncidents = lazy(IMPORTS.VehiculeIncidents);
const ControlesVehicules = lazy(IMPORTS.ControlesVehicules);
const VehiculeReservations = lazy(IMPORTS.VehiculeReservations);
const Projets = lazy(IMPORTS.Projets);
const Emplacements = lazy(IMPORTS.Emplacements);
const ParcDashboard = lazy(IMPORTS.ParcDashboard);
// const Cout = lazy(IMPORTS.Cout); → vue de /analyses
const ParcPlanning = lazy(IMPORTS.ParcPlanning);
// const Risque = lazy(IMPORTS.Risque); → vue de /analyses
const Intelligence = lazy(IMPORTS.Intelligence);
const AlertesMachines = lazy(IMPORTS.AlertesMachines);
// const Supervision = lazy(IMPORTS.Supervision);  → vue « En direct » de /supervision
const Renouvellement = lazy(IMPORTS.Renouvellement);
const TableauDeBord = lazy(IMPORTS.TableauDeBord);
const ParametresSysteme = lazy(IMPORTS.ParametresSysteme);
const EspacePersonnel = lazy(IMPORTS.EspacePersonnel);
const EtatEquipement = lazy(IMPORTS.EtatEquipement);
const EquipementFiche = lazy(IMPORTS.EquipementFiche);
const VehiculeAmendes = lazy(IMPORTS.VehiculeAmendes);
const VehiculeCouts = lazy(IMPORTS.VehiculeCouts);

const IMPORT_PAR_CHEMIN = {
    '/referentiels/compteurs': IMPORTS.CompteurList,
    '/formations': IMPORTS.Formations,
    '/reclamations': IMPORTS.Reclamations,
    '/mon-espace': IMPORTS.EspacePersonnel,
    '/equipements': IMPORTS.EtatEquipement,
    '/equipement/:id': IMPORTS.EquipementFiche,
    '/bons-maintenance': IMPORTS.BonsMaintenance,
    '/tables-parametrage': IMPORTS.Referentielconsultation,
    '/parametres-systeme': IMPORTS.ParametresSysteme,
    '/fiche-bon-maintenance': IMPORTS.Fichebonmaintenance,
    '/planning-bon-maintenance': IMPORTS.Planningbonmaintenance,
    '/reclamation-dashboard': IMPORTS.Reclamationdashboard,
    '/taches': IMPORTS.Maintenancetaches,
    '/gammes': IMPORTS.Gammes,
    '/bon-maintenance-dashboard': IMPORTS.Bonmaintenancedashboard,
    '/bon-maintenance-taches': IMPORTS.Bonmaintenancetachestable,
    '/workflow': IMPORTS.Workflow,
    '/planning-par-intervenant': IMPORTS.PlanningParIntervenant,
    '/planning-technicien': IMPORTS.PlanningTechnicien,
    '/planning-equipe': IMPORTS.PlanningEquipe,
    '/stock-alertes': IMPORTS.StockAlertes,
    '/notifications': IMPORTS.Notifications,
    '/documents-achat': IMPORTS.DocumentsAchat,
    '/installations': IMPORTS.Installations,
    '/prets': IMPORTS.Prets,
    '/indicateurs': IMPORTS.IndicateursPerformance,
    '/rapports': IMPORTS.Rapports,
    '/import-excel': IMPORTS.ImportExcel,
    '/planning': IMPORTS.Planning,
    '/analyses': IMPORTS.Analyses,
    '/connexion-equipements': IMPORTS.ConnexionEquipements,
    '/metrologie': IMPORTS.Metrologie,
    '/materiovigilance': IMPORTS.Materiovigilance,
    '/anomalies': IMPORTS.Anomalies,
    '/maintenance-predictive': IMPORTS.MaintenancePredictive,
    '/blocages-immobilisation': IMPORTS.BlocagesImmobilisation,
    '/disponibilite': IMPORTS.Disponibilite,
    '/sla': IMPORTS.Sla,
    '/cout': IMPORTS.Cout,
    '/parc-planning': IMPORTS.ParcPlanning,
    '/intelligence': IMPORTS.Intelligence,
    '/alertes-machines': IMPORTS.AlertesMachines,
    '/supervision': IMPORTS.SupervisionVues,
    '/tableau-de-bord': IMPORTS.TableauDeBord,
    '/renouvellement': IMPORTS.Renouvellement,
    '/vehicules': IMPORTS.VehiculesPage,
    '/vehicule-conducteurs': IMPORTS.VehiculeConducteurs,
    '/permis-conduite': IMPORTS.PermisConduite,
    '/vehicule-missions': IMPORTS.VehiculeMissions,
    '/vehicule-tracage': IMPORTS.VehiculeTracage,
    '/vehicule-bons-carburant': IMPORTS.VehiculeBonsCarburant,
    '/vehicule-incidents': IMPORTS.VehiculeIncidents,
    '/vehicule-controles': IMPORTS.ControlesVehicules,
    '/vehicule-reservations': IMPORTS.VehiculeReservations,
    '/vehicule-amendes': IMPORTS.VehiculeAmendes,
    '/vehicule-couts': IMPORTS.VehiculeCouts,
    '/parc-dashboard': IMPORTS.ParcDashboard,
    '/risque': IMPORTS.Risque,
    '/projets': IMPORTS.Projets,
    '/emplacements': IMPORTS.Emplacements,
};

const PAGES_FREQUENTES = ['/bons-maintenance', '/reclamations', '/mon-espace', '/tableau-de-bord', '/equipements'];

const prechargees = new Set();
function prechargerChemin(chemin) {
    const importer = IMPORT_PAR_CHEMIN[chemin];
    if (!importer || prechargees.has(chemin)) return;
    prechargees.add(chemin);
    importer().catch(() => prechargees.delete(chemin));
}

const connexionLente = () => {
    const c = typeof navigator !== 'undefined' ? navigator.connection : null;
    return Boolean(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')));
};

if (import.meta.env.PROD && typeof window !== 'undefined' && !connexionLente()) {
    const surLien = (e) => {
        const lien = e.target?.closest?.('a[href]');
        if (!lien || lien.origin !== window.location.origin) return;
        prechargerChemin(lien.pathname);
    };
    document.addEventListener('pointerover', surLien, { passive: true });
    document.addEventListener('focusin', surLien);
    const auRepos = window.requestIdleCallback || ((f) => setTimeout(f, 2500));
    const prechargerFrequentes = () => auRepos(() => PAGES_FREQUENTES.forEach(prechargerChemin), { timeout: 8000 });
    if (document.readyState === 'complete') prechargerFrequentes();
    else window.addEventListener('load', prechargerFrequentes, { once: true });
}

// Anciennes adresses : la page existe toujours, mais comme vue de Planning ou d'Analyses
const VersVue = ({ vers, vue }) => {
    const params = new URLSearchParams(useLocation().search);
    params.set('vue', vue);
    return <Navigate to={`${vers}?${params.toString()}`} replace />;
};

const VersMesDemandes = () => {
    const params = new URLSearchParams(useLocation().search);
    params.set('onglet', 'demandes');
    return <Navigate to={`/mon-espace?${params.toString()}`} replace />;
};

const AppRoutes = () => {
    return (
        <LimiteChargement>
        <Suspense fallback={<ChargementPage />}>
        <Routes>
            <Route path="/login" element={<Login />} />

            <Route path="/" element={<Dashboard />} />

            <Route path="/referentiels/compteurs" element={<CompteurList />} />
            <Route path="/formations" element={<Formations />} />
            <Route path="/reclamations" element={<Reclamations />} />
            <Route path="/mes-demandes" element={<VersMesDemandes />} />
            <Route path="/mon-espace" element={<EspacePersonnel />} />
            <Route path="/equipements" element={<EtatEquipement />} />
            <Route path="/equipement/:id" element={<EquipementFiche />} />
            <Route path="/bons-maintenance" element={<BonsMaintenance />} />
            <Route path="/tables-parametrage" element={<Referentielconsultation  />} />
            <Route path="/parametres-systeme" element={<ParametresSysteme />} />
            <Route path="/fiche-bon-maintenance" element={<Fichebonmaintenance />} />
            <Route path="/planning-bon-maintenance" element={<VersVue vers="/planning" vue="bons" />} />
            <Route path="/reclamation-dashboard" element={<Reclamationdashboard />} />
            <Route path="/taches" element={<Maintenancetaches />} />
            <Route path="/gammes" element={<Gammes />} />
            <Route path="/bon-maintenance-dashboard" element={<Bonmaintenancedashboard />} />
            <Route path="/bon-maintenance-taches" element={<Bonmaintenancetachestable />} />
            <Route path="/workflow" element={<Workflow />} />
            <Route path="/planning-par-intervenant" element={<PlanningParIntervenant />} />
            <Route path="/planning-technicien" element={<VersVue vers="/planning" vue="technicien" />} />
            <Route path="/planning-equipe" element={<VersVue vers="/planning" vue="equipe" />} />
            <Route path="/stock-alertes" element={<StockAlertes />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/documents-achat" element={<DocumentsAchat />} />
            <Route path="/installations" element={<Installations />} />
            <Route path="/prets" element={<Prets />} />
            <Route path="/indicateurs" element={<IndicateursPerformance />} />
            <Route path="/rapports" element={<Rapports />} />
            <Route path="/import-excel" element={<ImportExcel />} />
            <Route path="/planning" element={<Planning />} />
            <Route path="/analyses" element={<Analyses />} />
            <Route path="/connexion-equipements" element={<VersVue vers="/supervision" vue="agents" />} />
            <Route path="/metrologie" element={<Metrologie />} />
            <Route path="/materiovigilance" element={<Materiovigilance />} />
            <Route path="/anomalies" element={<VersVue vers="/analyses" vue="anomalies" />} />
            <Route path="/maintenance-predictive" element={<VersVue vers="/analyses" vue="risque" />} />
            <Route path="/blocages-immobilisation" element={<VersVue vers="/analyses" vue="blocages" />} />
            <Route path="/etat-equipement" element={<Navigate to="/equipements" replace />} />
            <Route path="/disponibilite" element={<VersVue vers="/analyses" vue="disponibilite" />} />
            <Route path="/sla" element={<VersVue vers="/analyses" vue="sla" />} />
            <Route path="/cout" element={<VersVue vers="/analyses" vue="cout" />} />
            <Route path="/parc-planning" element={<ParcPlanning />} />
            <Route path="/intelligence" element={<Intelligence />} />
            <Route path="/alertes-machines" element={<AlertesMachines />} />
            <Route path="/supervision" element={<SupervisionVues />} />
            <Route path="/tableau-de-bord" element={<TableauDeBord />} />
            <Route path="/renouvellement" element={<Renouvellement />} />
            <Route path="/vehicules" element={<VehiculesPage />} />
            <Route path="/vehicule-conducteurs" element={<VehiculeConducteurs />} />
            <Route path="/permis-conduite" element={<PermisConduite />} />
            <Route path="/vehicule-missions" element={<VehiculeMissions />} />
            <Route path="/vehicule-tracage" element={<VehiculeTracage />} />
            <Route path="/vehicule-bons-carburant" element={<VehiculeBonsCarburant />} />
            <Route path="/vehicule-incidents" element={<VehiculeIncidents />} />
            <Route path="/vehicule-controles" element={<ControlesVehicules />} />
            <Route path="/vehicule-reservations" element={<VehiculeReservations />} />
            <Route path="/vehicule-amendes" element={<VehiculeAmendes />} />
            <Route path="/vehicule-couts" element={<VehiculeCouts />} />

            <Route path="/parc-dashboard" element={<ParcDashboard />} />
            <Route path="/risque" element={<VersVue vers="/analyses" vue="risque" />} />
            <Route path="/projets" element={<Projets />} />
            <Route path="/emplacements" element={<Emplacements />} />

            <Route path="*" element={<PageIntrouvable />} />

        </Routes>
        </Suspense>
        </LimiteChargement>
    );
};

export default AppRoutes;
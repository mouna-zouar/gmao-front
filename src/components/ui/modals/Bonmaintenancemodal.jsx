import { useCallback, useEffect, useMemo, useState } from 'react';
// import { Brain, ClipboardList, FileText, MapPin, Users, Wrench } from 'lucide-react';
import { FileText, MapPin, Users, Wrench } from 'lucide-react';
import ModaleFormulaire from '../../commun/ModaleFormulaire';
// import { commePage, obtenirArticles, obtenirEquipements, obtenirPersonnels, obtenirPersonnelsMaintenance, obtenirPrestataires } from '../../../store/referentiels';
// import { commePage, obtenirArticlesMaintenance, obtenirEquipements, obtenirPersonnels, obtenirPersonnelsMaintenance, obtenirPrestataires } from '../../../store/referentiels';
// import { commePage, obtenirPersonnels, obtenirPersonnelsMaintenance, obtenirPrestataires } from '../../../store/referentiels';
import { commePage, obtenirPersonnels, obtenirPersonnelsMaintenance, obtenirPrestataires, obtenirServices } from '../../../store/referentiels';
import authService from '../../../services/Authservice';
import parametreService from '../../../services/parametreService';
import { SOURCES_INFORMATION } from '../../../constants/FicheIntervention';
import { t } from '../../../i18n';
import equipementService from '../../../services/equipementService';
// import { champLieu, useLieuUtilisateur } from '../../../services/lieuxCache';
import { useLieuUtilisateur } from '../../../services/lieuxCache';
// import ChoixGammeCreation, { etapesEnTaches } from './ChoixGammeCreation';
// import {
//   AssistantDiagnostic, ChoixTypeEntretien, ListeIntervenants, ListeTaches, StockEquipement,
// } from './BonMaintenanceSaisie';
import { ChoixTypeEntretien, ListeIntervenants, StockEquipement } from './BonMaintenanceSaisie';

const NIVEAUX = [
  { value: 1, label: 'Faible' },
  { value: 2, label: 'Moyenne' },
  { value: 3, label: 'Élevée' },
];

function maintenant() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const SECTIONS = [
  // { cle: 'affectation', label: 'Équipement', icone: MapPin, description: 'Lieu et équipement concernés' },
  { cle: 'affectation', label: 'Équipement', icone: MapPin, description: 'Service et équipement concernés' },
  { cle: 'general', label: 'Intervention', icone: FileText, description: "Titre, description, urgence, dates et type d'entretien" },
  // { cle: 'diagnostic', label: 'Diagnostic', icone: Brain, description: "Assistant basé sur l'historique des interventions, puis cause, effet et remède" },
  { cle: 'intervenants', label: 'Intervenants', icone: Users, creation: true, description: 'Techniciens et sous-traitants affectés' },
  // { cle: 'taches', label: 'Tâches', icone: ClipboardList, creation: true, description: 'Opérations prévues pour cette intervention' },
];

const nombre = (v) => (v === '' || v == null ? null : Number(v));
const date = (v) => v || null;

function DemanderListes({ onDemande }) {
  useEffect(() => { onDemande(); }, [onDemande]);
  return null;
}

function champs(listes, demanderListes) {
  const { personnels, techniciens, prestataires, chargement } = listes;
  return [
    { nom: 'num', cache: true },
    { nom: 'n', cache: true },
    { nom: 'titre', label: 'Titre', requis: true, section: 'general', largeur: 'pleine', autoFocus: true, messageRequis: t('Le titre est obligatoire.'),
      placeholder: 'Ex : Remplacement filtre climatisation bloc B' },
    { nom: 'description', label: 'Description', type: 'zone', lignes: 4, section: 'general', largeur: 'pleine', placeholder: "Décris le problème ou l'opération à réaliser..." },
    { nom: 'urgence', label: 'Urgence', type: 'liste', section: 'general', options: NIVEAUX, optionVide: '—', traduireOptions: true },
    { nom: 'sourceInformation', label: "Source de l'information", type: 'liste', section: 'general', options: SOURCES_INFORMATION, optionVide: '—', traduireOptions: true },
    { nom: 'date', label: 'Date début', type: 'dateheure', section: 'general' },
    { nom: 'dateFinIntervention', label: 'Date fin', type: 'dateheure', section: 'general',
      valider: (v, valeurs) => (v && valeurs.date && v < valeurs.date ? t('La fin est avant le début.') : null) },
    { nom: 'type', label: "Type d'entretien", type: 'personnalise', section: 'general', largeur: 'pleine', transformer: nombre,
      rendu: ({ valeur, changer }) => <ChoixTypeEntretien valeur={valeur} changer={changer} /> },
    { nom: 'arretOblig', label: '', type: 'case', section: 'general', largeur: 'pleine',
      texteCase: "Arrêt obligatoire de l'équipement", aide: "L'équipement sera immobilisé pendant l'intervention." },
    // { nom: 'serviceId', cache: true },
    { nom: 'serviceNom', cache: true, envoyer: false },
    // champLieu({ section: 'affectation', largeur: 'pleine', etoile: true }),
    {
      nom: 'serviceId', label: 'Service', type: 'recherche', vider: ['chambreId'], section: 'affectation', etoile: true, largeur: 'pleine', libelleVers: 'serviceNom',
      chargerOptions: () => obtenirServices().then(commePage).then((d) => (d?.content ?? d ?? [])
        .map((s) => ({ value: s.id, label: s.description || s.code || `#${s.id}` }))),
      optionVide: '— Aucun —', placeholder: 'Rechercher un service...',
    },
    {
      nom: 'chambreId', label: 'Chambre', type: 'recherche', section: 'affectation', largeur: 'pleine', envoyer: false,
      cleOptions: (v) => `chambres-${v.serviceId || ''}`,
      chargerOptions: (v) => (v.serviceId ? equipementService.chambres(v.serviceId) : Promise.resolve([]))
        .then((l) => l.map((c) => ({ value: c.id, label: [c.code, c.description].filter(Boolean).join(' — ') || `#${c.id}` }))),
      optionVide: '— Toutes —', placeholder: 'Rechercher une chambre...',
      // desactive: (v) => !v.serviceId,
      visible: (v) => Boolean(v.serviceId),
      masquerSiVide: true,
    },
    { nom: 'lotArticleImmobilistationId', label: 'Équipement', type: 'equipement', section: 'affectation', largeur: 'pleine',
      // lieu: 'lieuId', autoFocus: true, etoile: true,
      service: 'serviceId', chambre: 'chambreId', serviceLibelle: 'serviceNom', sansFamille: true, filtreServices: true, sansFiltreService: true, autoFocus: true, etoile: true,
      valider: (v, valeurs) => {
        if (v) return null;
        if (valeurs.arretOblig) return t('Un arrêt obligatoire porte sur un équipement : choisis l’équipement à immobiliser.');
        // return valeurs.lieuId ? null : t('Choisis l’équipement concerné ou, à défaut, le lieu de l’intervention.');
        return valeurs.serviceId ? null : t('Choisis l’équipement concerné ou, à défaut, le service de l’intervention.');
      },
      // aide: 'Tapez le nom, la marque, le n° de série ou le code-barre, ou scannez l’étiquette. Sans équipement précis, choisis au moins le lieu.' },
      aide: 'Tapez le nom, la marque, le n° de série ou le code-barre, ou scannez l’étiquette. Sans équipement précis, choisis au moins le service.' },
    { nom: 'gammeId', cache: true, creation: true, transformer: (v) => (v === '' || v == null ? null : Number(v)) },
    { nom: 'stock', label: '', type: 'personnalise', section: 'affectation', largeur: 'pleine', envoyer: false,
      visible: (v) => !!v.lotArticleImmobilistationId,
      rendu: ({ valeurs }) => <StockEquipement equipementId={valeurs.lotArticleImmobilistationId} /> },
    { nom: 'prestataireId', cache: true },
    { nom: 'personnelDemandantId', cache: true },
    // { nom: 'assistantDiagnostic', label: '', type: 'personnalise', section: 'diagnostic', largeur: 'pleine', envoyer: false,
    //   rendu: ({ valeurs, changerChamp }) => <AssistantDiagnostic valeurs={valeurs} changerChamp={changerChamp} /> },
    // { nom: 'cause', label: 'Cause', section: 'diagnostic' },
    // { nom: 'effet', label: 'Effet', section: 'diagnostic' },
    // { nom: 'remede', label: 'Remède', section: 'diagnostic', largeur: 'pleine' },
    { nom: 'cause', cache: true },
    { nom: 'effet', cache: true },
    { nom: 'remede', cache: true },
    { nom: 'intervenants', label: '', type: 'personnalise', section: 'intervenants', largeur: 'pleine', creation: true, envoyer: false, defaut: [],
      rendu: ({ valeur, changer, valeurs, changerChamp }) => (
        <>
          <DemanderListes onDemande={demanderListes} />
          <ListeIntervenants valeur={valeur} changer={changer} valeurs={valeurs} changerChamp={changerChamp}
            techniciens={techniciens} personnels={personnels} prestataires={prestataires} chargement={chargement} />
        </>
      ) },
    // { nom: 'taches', label: '', type: 'personnalise', section: 'taches', largeur: 'pleine', creation: true, envoyer: false, defaut: [],
    //   rendu: ({ valeur, changer, valeurs, changerChamp }) => (
    //     <>
    //       <DemanderListes onDemande={demanderListes} />
    //       <ChoixGammeCreation equipementId={valeurs.lotArticleImmobilistationId} gammeId={valeurs.gammeId}
    //         onAppliquer={(g) => { changer([...(valeur || []).filter((x) => !x._gamme), ...etapesEnTaches(g)]); changerChamp('gammeId', String(g.id)); }}
    //         onRetirer={() => { changer((valeur || []).filter((x) => !x._gamme)); changerChamp('gammeId', ''); }} />
    //       <ListeTaches valeur={valeur} changer={changer} intervenants={valeurs.intervenants} articles={articles} prestataires={prestataires} chargement={chargement}
    //         personnels={personnels} techniciens={techniciens} />
    //     </>
    //   ) },
    { nom: 'commentaire', type: 'personnalise', visible: () => false, rendu: () => null,
      transformer: (v) => (typeof v === 'string' ? v.trim() || null : v ?? null) },
  ];
}

function enfants(v) {
  const sansId = (l) => (l || []).map((x) => { const reste = { ...x }; delete reste._id; delete reste._intervenant; return reste; });
  const intervenantsGardes = (v.intervenants || []).filter((i) => nombre(i.personnelId) != null || nombre(i.sousTraitantId) != null);
  const indexIntervenant = (x) => {
    const n = x._intervenant ? intervenantsGardes.findIndex((i) => i._id === x._intervenant) : -1;
    return n >= 0 ? n : null;
  };
  return {
    taches: (v.taches || []).map((brut) => ({ ...sansId([brut])[0], intervenantIndex: indexIntervenant(brut) })).map((x) => ({
      designation: x.designation.trim(), nom: x.nom || null, ordre: nombre(x.ordre), dateDebut: date(x.dateDebut), dateFin: date(x.dateFin),
      prestataireArticlesId: nombre(x.prestataireArticlesId), qte: nombre(x.qte), sousTraitantId: nombre(x.sousTraitantId),
      intervenantIndex: x.intervenantIndex,
    })),
    intervenants: sansId(v.intervenants).filter((i) => nombre(i.personnelId) != null || nombre(i.sousTraitantId) != null).map((i) => ({
      personnelId: nombre(i.personnelId), sousTraitantId: nombre(i.sousTraitantId),
      dateDebutIntervention: date(i.dateDebutIntervention), dateFinIntervention: date(i.dateFinIntervention),
      nbrHeure: nombre(i.nbrHeure), coutUnitaire: nombre(i.coutUnitaire),
      forfait: i.forfait === '' || !i.sousTraitantId ? null : Number(i.forfait),
      commentaire: i.commentaire.trim() || null,
    })),
  };
}

const BonMaintenanceModal = ({ isOpen, onClose, onSave, bonMaintenance, isEditing, initialValues = null, titleOverride = null }) => {
  const [listes, setListes] = useState({ personnels: [], techniciens: [], prestataires: [], immobilisations: [], articles: [], chargement: false });
  const [listesVoulues, setListesVoulues] = useState(false);
  const demanderListes = useCallback(() => setListesVoulues(true), []);
  const [ouvertPrecedent, setOuvertPrecedent] = useState(isOpen);
  if (ouvertPrecedent !== isOpen) {
    setOuvertPrecedent(isOpen);
    if (!isOpen) setListesVoulues(false);
  }

  // useEffect(() => {
  //   if (!isOpen) return undefined;
  //   let annule = false;
  //   setListes((l) => ({ ...l, chargement: true }));
  //   Promise.all([
  //     obtenirPersonnels().then(commePage),
  //     obtenirPrestataires(),
  //     obtenirEquipements().then(commePage),
  //     // obtenirArticles(),
  //     obtenirArticlesMaintenance(),
  //     obtenirPersonnelsMaintenance().then(commePage),
  //   ])
  //     .then(([pers, prest, immo, art, tech]) => {
  //       if (annule) return;
  //       setListes({
  //         personnels: pers?.content ?? [], techniciens: tech?.content ?? [], prestataires: prest ?? [],
  //         immobilisations: immo?.content ?? [], articles: Array.isArray(art) ? art : [], chargement: false,
  //       });
  //     })
  //     .catch((err) => { console.error('Erreur chargement :', err); if (!annule) setListes((l) => ({ ...l, chargement: false })); });
  //   return () => { annule = true; };
  // }, [isOpen]);
  useEffect(() => {
    if (!isOpen || !listesVoulues) return undefined;
    let annule = false;
    setListes((l) => ({ ...l, chargement: true }));
    Promise.all([
      obtenirPersonnels().then(commePage),
      obtenirPrestataires(),
      obtenirPersonnelsMaintenance().then(commePage),
    ])
      .then(([pers, prest, tech]) => {
        if (annule) return;
        setListes({
          personnels: pers?.content ?? [], techniciens: tech?.content ?? [], prestataires: prest ?? [],
          immobilisations: [], articles: [], chargement: false,
        });
      })
      .catch((err) => { console.error('Erreur chargement :', err); if (!annule) setListes((l) => ({ ...l, chargement: false })); });
    return () => { annule = true; };
  }, [isOpen, listesVoulues]);

  // const liste = useMemo(() => champs(listes), [listes]);
  const liste = useMemo(() => champs(listes, demanderListes), [listes, demanderListes]);
  const objet = isEditing ? bonMaintenance : null;

  // lieu pré-rempli avec celui du service de l'utilisateur (sauf si on part d'un équipement ou d'un lieu précis)
  const lieuAuto = useLieuUtilisateur(isOpen && !isEditing && !initialValues?.lotArticleImmobilistationId && !initialValues?.lieuId);
  const initiales = useMemo(() => {
    if (isEditing) return null;
    const ctx = authService.getContexteMetier();
    return {
      date: maintenant(), prestataireId: ctx.prestataireId, personnelDemandantId: ctx.userId, serviceId: ctx.serviceId,
      ...(lieuAuto.lieuId != null ? { lieuId: lieuAuto.lieuId } : {}),
      ...(initialValues || {}),
    };
  }, [isEditing, initialValues, isOpen, lieuAuto.lieuId]); // eslint-disable-line react-hooks/exhaustive-deps

  const [prestataireParametre, setPrestataireParametre] = useState(null);
  useEffect(() => {
    if (!isOpen) return undefined;
    let annule = false;
    parametreService.prestataireEquipements().then((v) => { if (!annule) setPrestataireParametre(v); });
    return () => { annule = true; };
  }, [isOpen]);

  const enregistrer = (payload, { creation, valeurs }) => onSave(
    creation && prestataireParametre ? { ...payload, prestataireId: prestataireParametre } : payload,
    creation ? enfants(valeurs) : null,
  );

  return (
    <ModaleFormulaire
      ouvert={isOpen && lieuAuto.pret}
      onFermer={onClose}
      icone={Wrench}
      titres={{ creation: titleOverride || t('Nouveau bon de maintenance'), modification: t('Modifier le bon') }}
      sousTitre={isEditing && bonMaintenance?.num ? bonMaintenance.num : null}
      champs={liste}
      sections={SECTIONS}
      objet={objet}
      initiales={initiales}
      etapes
      taille="xl"
      libelleEnregistrer={isEditing ? t('Mettre à jour') : t('Créer le bon')}
      onEnregistrer={enregistrer}
    />
  );
};

export default BonMaintenanceModal;

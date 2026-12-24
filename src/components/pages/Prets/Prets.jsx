import { useCallback, useEffect, useMemo, /* useRef, */ useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Ban, Building2, Check, ExternalLink, Pencil, ShoppingCart, Undo2, X } from 'lucide-react';
import PageListe from '../../commun/PageListe';
import ModaleFormulaire from '../../commun/ModaleFormulaire';
import ConfirmModal from '../../ui/modals/ConfirmModal';
import pretService from '../../../services/pretService';
// import depotCubixService from '../../../services/depotCubixService';
// import prestataireDepotService from '../../../services/Prestatairedepotservice';
// import prestataireArticleService from '../../../services/prestataireArticleService';
import CommandePret from './CommandePret';
import { libelleStatutAchat, tonStatutAchat } from '../bonmaintenance/circuitAchat';
import api from '../../../services/api';
// import bonMaintenanceService from '../../../services/Bonmaintenanceservice';
import authService from '../../../services/Authservice';
import { /* champLieu, */ useLieuUtilisateur } from '../../../services/lieuxCache';
import { commePage, obtenirEquipements, obtenirServices } from '../../../store/referentiels';
import { t, locale } from '../../../i18n';
import './Prets.css';

const dateCourte = (d) => (d ? new Date(d).toLocaleDateString(locale()) : '');
const aujourdhui = () => new Date().toISOString().slice(0, 10);
const messageErreur = (e) => e?.response?.data?.message || e?.message || t('Une erreur est survenue.');
const nomUtilisateur = () => {
  const u = authService.getCurrentUser?.();
  return u?.userNom || u?.login || null;
};

const ETATS_RETOUR = [
  { value: 'BON', label: 'Bon état' },
  { value: 'A_NETTOYER', label: 'À nettoyer' },
  { value: 'A_REPARER', label: 'À réparer' },
];
const libelleEtat = (v) => ETATS_RETOUR.find((e) => e.value === v)?.label || '';

// statut lisible d'un prêt
const statutDe = (p) => {
  if (p.statut === 'ANNULE') return { cle: 'annule', label: 'Annulé', ton: 'gris' };
  if (p.statut === 'RETOURNE') return { cle: 'rendu', label: 'Rendu', ton: 'vert' };
  if (p.statut === 'PROPOSE') return { cle: 'propose', label: 'Proposé', ton: 'violet' };
  if (p.enRetard) return { cle: 'retard', label: 'En retard', ton: 'orange' };
  return { cle: 'en-cours', label: 'En cours', ton: 'teal' };
};

const externe = (v) => v?.origine === 'EXTERNE';
const avecCommande = (v) => externe(v) && !v.pieceId;
// const avecDemande = (v) => !externe(v) && !v.pieceId;
const avecBon = (v) => !v.pieceId;
// const requisCreation = (message) => (val, v) => (!v.id && (val === '' || val == null) ? t(message) : null);
// const chargerDepots = () => depotCubixService.getAll().then((l) => (Array.isArray(l) ? l : l?.content ?? [])
//   .map((d) => ({ value: d.id, label: d.nom || d.codeDepots || `#${d.id}` })));

const chargerPreteurs = () => api.get('/gmao-cubix/prestataires', { params: { page: 0, size: 1000 } })
  .then(({ data }) => (data?.content ?? data?.Content ?? (Array.isArray(data) ? data : []))
    .map((p) => ({ value: p.id ?? p.Id, label: p.raisonSociale || [p.nom, p.prenom].filter(Boolean).join(' ') || `#${p.id}` })));

const CHAMPS_PRET = [
  {
    nom: 'origine', label: 'Origine de l’appareil', type: 'personnalise', largeur: 'pleine',
    rendu: ({ valeur, changer }) => (
      <div className="pre-origine" role="radiogroup" aria-label={t('Origine de l’appareil')}>
        {[{ v: 'INTERNE', l: 'Interne', a: 'Un appareil du parc de l’établissement' }, { v: 'EXTERNE', l: 'Externe', a: 'Prêté par un fournisseur, un loueur ou un autre établissement' }].map((o) => (
          <button key={o.v} type="button" role="radio" aria-checked={(valeur || 'INTERNE') === o.v}
            className={(valeur || 'INTERNE') === o.v ? 'is-actif' : ''} onClick={() => changer(o.v)} title={t(o.a)}>
            {t(o.l)}
          </button>
        ))}
      </div>
    ),
  },
  // {
  //   nom: 'lotArticleImmobilistationId', label: 'Appareil prêté', type: 'equipement', largeur: 'pleine', requis: true,
  //   aide: 'L’appareil de remplacement que vous confiez au service.',
  // },
  {
    nom: 'lotArticleImmobilistationId', label: 'Appareil prêté', type: 'equipement', largeur: 'pleine', requis: true,
    sansFamille: true, filtreServices: true,
    aide: 'L’appareil de remplacement que vous confiez au service.', visible: (v) => !externe(v),
  },
  {
    nom: 'designationExterne', label: 'Appareil prêté', largeur: 'pleine', requis: true, visible: externe,
    placeholder: 'Ex. Pousse-seringue Fresenius Agilia', aide: 'L’appareil prêté par l’extérieur (il n’est pas dans le parc).',
  },
  { nom: 'numeroSerie', label: 'N° de série', visible: externe, placeholder: 'Ex. AG-2231-88' },
  // {
  //   nom: 'preteurId', label: 'Prêté par', type: 'recherche', libelleVers: 'preteurNom', visible: externe,
  //   chargerOptions: chargerPreteurs, placeholder: 'Rechercher un fournisseur...', optionVide: '— Autre —',
  //   aide: 'Fournisseur enregistré dans Cubix.',
  // },
  {
    nom: 'preteurId', label: 'Prêté par', type: 'recherche', libelleVers: 'preteurNom', visible: externe, etoile: true,
    chargerOptions: chargerPreteurs, placeholder: 'Rechercher un fournisseur...',
    // aide: 'Fournisseur enregistré dans Cubix : il reçoit le bon de commande.',
    aide: 'Fournisseur enregistré dans MEDSYS : il reçoit le bon de commande.',
    valider: (val, v) => (avecCommande(v) && !v.preteurLibre && !val ? t('Choisissez le fournisseur qui prête l’appareil.') : null),
  },
  {
    // nom: 'preteurNomLibre', label: 'Ou nom du prêteur', visible: (v) => externe(v) && !v.preteurId,
    nom: 'preteurNomLibre', label: 'Ou nom du prêteur', visible: (v) => externe(v) && !v.preteurId && Boolean(v.preteurLibre),
    placeholder: 'Ex. Clinique El Amen, Location Médicale…',
    valider: (val, v) => (externe(v) && !v.preteurId && !String(val || '').trim() ? t('Indiquez qui prête l’appareil.') : null),
  },
  {
    nom: 'titreCommande', type: 'personnalise', largeur: 'pleine', envoyer: false, visible: avecBon,
    rendu: ({ valeurs }) => (
      <div className="pre-commande-titre">
        <ShoppingCart size={15} aria-hidden="true" />
        {externe(valeurs) ? (
          <span>
            {/* <strong>{t('Bon de commande au fournisseur')}</strong> */}
            {/* <small>{t('Envoyé à Cubix avec le motif « Prêt équipement », puis suivi : Demande → Validé → Envoyé à Cubix → Réceptionné → Clôturé.')}</small> */}
            {/* <small>{t('Envoyé à MEDSYS avec le motif « Prêt équipement », puis suivi : Demande → Validé → Envoyé à MEDSYS → Réceptionné → Clôturé.')}</small> */}
            <strong>{t('Expression des besoins du prêt externe')}</strong>
            <small>{t('Envoyée à MEDSYS avec le motif « Prêt équipement », puis suivi : Demande → Validé → Envoyé à MEDSYS.')}</small>
          </span>
        ) : (
          <span>
            {/* <strong>{t('Bon de demande du prêt interne')}</strong> */}
            {/* <small>{t('Envoyé à Cubix comme bon de fourniture avec le motif « Prêt équipement » (dépôt source → dépôt destinataire), puis suivi : Demande → Validé → Envoyé à Cubix → Réceptionné → Clôturé.')}</small> */}
            {/* <small>{t('Envoyé à MEDSYS comme bon de fourniture avec le motif « Prêt équipement » (dépôt source → dépôt destinataire), puis suivi : Demande → Validé → Envoyé à MEDSYS → Réceptionné → Clôturé.')}</small> */}
            <strong>{t('Expression des besoins du prêt interne')}</strong>
          </span>
        )}
      </div>
    ),
  },
  // {
  //   nom: 'commandeDepotId', label: 'Dépôt', type: 'recherche', visible: avecCommande, etoile: true,
  //   chargerOptions: chargerDepots,
  //   placeholder: 'Rechercher un dépôt...', valider: (val, v) => (externe(v) ? requisCreation('Choisissez le dépôt.')(val, v) : null),
  // },
  // {
  //   nom: 'demandeDepotSourceId', label: 'Dépôt source', type: 'recherche', visible: avecDemande, etoile: true,
  //   chargerOptions: chargerDepots, placeholder: 'Rechercher un dépôt...',
  //   valider: (val, v) => (!externe(v) ? requisCreation('Choisissez le dépôt source.')(val, v) : null),
  // },
  // {
  //   nom: 'commandeDepotDestinationId', label: 'Dépôt destinataire', type: 'recherche', visible: avecDemande, etoile: true,
  //   chargerOptions: chargerDepots, placeholder: 'Rechercher un dépôt...', aide: 'Le dépôt du service qui reçoit l’appareil.',
  //   valider: (val, v) => (!externe(v)
  //     ? requisCreation('Choisissez le dépôt destinataire.')(val, v)
  //       || (val && String(val) === String(v.demandeDepotSourceId) ? t('Le dépôt source et le dépôt destinataire doivent être différents.') : null)
  //     : null),
  // },
  // {
  //   nom: 'commandeArticleId', label: 'Article du bon', type: 'recherche', libelleVers: 'commandeArticleDesignation',
  //   // visible: avecBon, etoile: true,
  //   visible: avecCommande, etoile: true,
  //   chargerOptions: () => prestataireArticleService.getMaintenance({ categorie: 1 })
  //     .then((l) => l.map((a) => ({ value: a.id, label: [a.designation, a.code].filter(Boolean).join(' · ') }))),
  //   // placeholder: 'Ex. Location / prêt d’équipement', aide: 'Article de prestation Cubix (sans mouvement de stock).',
  //   placeholder: 'Ex. Location / prêt d’équipement', aide: 'Article de prestation MEDSYS (sans mouvement de stock).',
  //   // valider: requisCreation('Choisissez l’article du bon.'),
  //   valider: (val, v) => (externe(v) ? requisCreation('Choisissez l’article du bon.')(val, v) : null),
  // },
  // {
  //   // nom: 'commandeQte', label: 'Quantité', type: 'nombre', visible: avecBon, etoile: true, min: 0, pas: 'any', defaut: '1',
  //   nom: 'commandeQte', label: 'Quantité', type: 'nombre', visible: avecCommande, etoile: true, min: 0, pas: 'any', defaut: '1',
  //   aide: 'Ex. nombre de jours de prêt.',
  //   valider: (val, v) => !externe(v) ? null : requisCreation('Indiquez la quantité.')(val, v) || (val !== '' && val != null && Number(String(val).replace(',', '.')) <= 0 ? t('La quantité doit être supérieure à zéro.') : null),
  // },
  // {
  //   nom: 'commandePrix', label: 'Prix unitaire HT', type: 'montant', visible: avecCommande, min: 0,
  //   // aide: 'Facultatif : sinon le prix d’achat de l’article dans Cubix.',
  //   aide: 'Facultatif : sinon le prix d’achat de l’article dans MEDSYS.',
  // },
  {
    nom: 'serviceId', label: 'Service qui reçoit l’appareil', type: 'recherche', largeur: 'pleine', requis: true, libelleVers: 'serviceNom',
    chargerOptions: () => obtenirServices().then(commePage).then((d) => (d?.content ?? d ?? [])
      .map((s) => ({ value: s.id, label: s.description || s.code }))),
    placeholder: 'Rechercher un service...',
  },
  // champLieu({ largeur: 'pleine' }),
  {
    // nom: 'remplaceId', label: 'Appareil en panne remplacé', type: 'equipement', largeur: 'pleine', lieu: 'lieuId',
    nom: 'remplaceId', label: 'Appareil en panne remplacé', type: 'equipement', largeur: 'pleine',
    sansFamille: true, filtreServices: true,
    // aide: 'Facultatif : l’appareil du service qui est en réparation.',
    // valider: (v, valeurs) => (v && String(v) === String(valeurs.lotArticleImmobilistationId) ? t('L’appareil prêté ne peut pas être l’appareil remplacé.') : null),
    valider: (v, valeurs) => (!externe(valeurs) && v && String(v) === String(valeurs.lotArticleImmobilistationId) ? t('L’appareil prêté ne peut pas être l’appareil remplacé.') : null),
  },
  // {
  //   nom: 'bonMaintenanceId', label: 'Bon de maintenance lié', type: 'recherche', largeur: 'pleine', libelleVers: 'bonNum',
  //   chargerOptions: (valeurs) => bonMaintenanceService.getAll(0, 300).then((d) => (d?.content ?? d ?? [])
  //     .filter((b) => !valeurs?.remplaceId || String(b.lotArticleImmobilistationId) === String(valeurs.remplaceId))
  //     .map((b) => ({ value: b.id, label: [b.num || `#${b.id}`, b.titre].filter(Boolean).join(' — ') }))),
  //   cleOptions: (valeurs) => `prets-bons-${valeurs?.remplaceId || 'tous'}`,
  //   sansCache: true,
  //   optionVide: '— Aucun —', placeholder: 'Rechercher un bon...',
  // },
  { nom: 'lieuId', cache: true },
  { nom: 'bonMaintenanceId', cache: true },
  { nom: 'dateSortie', label: 'Date de sortie', type: 'date', requis: true },
  {
    nom: 'dateRetourPrevue', label: 'Retour prévu le', type: 'date',
    valider: (v, valeurs) => (v && valeurs.dateSortie && v < valeurs.dateSortie ? t('La date de retour prévue ne peut pas être avant la date de sortie.') : null),
  },
  // { nom: 'commentaire', label: 'Commentaire', type: 'zone', lignes: 3, largeur: 'pleine' },
  { nom: 'serviceNom', cache: true },
  { nom: 'bonNum', cache: true },
  { nom: 'preteurNom', cache: true },
  { nom: 'commandeArticleDesignation', cache: true },
  { nom: 'id', cache: true, envoyer: false },
  { nom: 'pieceId', cache: true, envoyer: false },
  { nom: 'preteurLibre', cache: true, envoyer: false },
];

const SECTION_DU_CHAMP_PRET = {
  origine: 'appareil', lotArticleImmobilistationId: 'appareil', designationExterne: 'appareil', numeroSerie: 'appareil',
  preteurId: 'appareil', preteurNomLibre: 'appareil',
  serviceId: 'service', lieuId: 'service', remplaceId: 'service', bonMaintenanceId: 'service',
  dateSortie: 'service', dateRetourPrevue: 'service', commentaire: 'service',
  titreCommande: 'bon', commandeDepotId: 'bon', demandeDepotSourceId: 'bon', commandeDepotDestinationId: 'bon',
  commandeArticleId: 'bon', commandeQte: 'bon', commandePrix: 'bon',
};

const CHAMPS_PRET_ETAPES = CHAMPS_PRET.map((c) => (SECTION_DU_CHAMP_PRET[c.nom] ? { ...c, section: SECTION_DU_CHAMP_PRET[c.nom] } : c));

const sectionsPret = (avecEtapeBon) => [
  { cle: 'appareil', label: t('Appareil'), icone: ArrowLeftRight, description: t('L’appareil prêté : du parc (interne) ou prêté par un fournisseur (externe).') },
  { cle: 'service', label: t('Service'), icone: Building2 },
  ...(avecEtapeBon ? [{ cle: 'bon', label: t('Bon MEDSYS'), icone: ShoppingCart, description: t('Le bon envoyé à MEDSYS : expression des besoins (externe) ou bon de demande entre dépôts (interne).') }] : []),
];

// Fenêtre « Nouveau prêt » / « Modifier le prêt », aussi ouverte depuis le détail d'un bon.
// preRempli : { remplaceId, bonMaintenanceId, bonNum, lieuId } quand on prête depuis un bon ;
// le service qui reçoit est alors celui de l'appareil en panne.
export function FormulairePret({ objet, equipements: equipementsFournis, preRempli, onFermer, onEnregistre }) {
  const [equipementsCharges, setEquipementsCharges] = useState(null);
  useEffect(() => {
    if (equipementsFournis) return undefined;
    let annule = false;
    obtenirEquipements().then((l) => { if (!annule) setEquipementsCharges(new Map((l || []).map((e) => [e.id, e]))); }).catch(() => {});
    return () => { annule = true; };
  }, [equipementsFournis]);
  const equipements = equipementsFournis || equipementsCharges || new Map();
  const attendEquipements = !equipementsFournis && !equipementsCharges && Boolean(preRempli?.remplaceId);
  // création : service et lieu pré-remplis avec ceux de l'utilisateur (ou du bon)
  const lieuAuto = useLieuUtilisateur(!objet && preRempli?.lieuId == null);
  const serviceRemplace = preRempli?.remplaceId ? equipements.get(preRempli.remplaceId)?.serviceId : null;
  const objetForm = useMemo(() => (objet ? {
    ...objet,
    origine: objet.origine || 'INTERNE',
    designationExterne: objet.origine === 'EXTERNE' ? objet.designation || '' : '',
    preteurNomLibre: objet.origine === 'EXTERNE' && !objet.preteurId ? objet.preteurNom || '' : '',
    preteurLibre: objet.origine === 'EXTERNE' && !objet.preteurId && objet.preteurNom ? 'oui' : '',
  } : undefined), [objet]);
  const initiales = useMemo(() => {
    if (objet) return undefined;
    const ctx = authService.getContexteMetier();
    const lieuId = preRempli?.lieuId ?? lieuAuto.lieuId;
    return {
      origine: 'INTERNE',
      serviceId: serviceRemplace ?? ctx.serviceId ?? '', serviceNom: serviceRemplace != null ? '' : ctx.serviceNom || '', dateSortie: aujourdhui(),
      ...(lieuId != null ? { lieuId } : {}),
      ...(preRempli?.remplaceId ? { remplaceId: preRempli.remplaceId } : {}),
      ...(preRempli?.bonMaintenanceId ? { bonMaintenanceId: preRempli.bonMaintenanceId, bonNum: preRempli.bonNum || '' } : {}),
    };
  }, [objet, lieuAuto.lieuId, preRempli, serviceRemplace]);
  return (
    <ModaleFormulaire
      ouvert={(lieuAuto.pret || preRempli?.lieuId != null) && !attendEquipements}
      onFermer={onFermer}
      icone={ArrowLeftRight}
      titres={{ creation: t('Nouveau prêt'), modification: t('Modifier le prêt') }}
      sousTitre={objet?.num || null}
      // champs={CHAMPS_PRET}
      champs={CHAMPS_PRET_ETAPES}
      sections={sectionsPret(!objet?.pieceId)}
      etapes
      objet={objetForm}
      initiales={initiales}
      // taille="md"
      libelleEnregistrer={objet ? t('Enregistrer') : t('Prêter l’appareil')}
      onEnregistrer={async (payload) => {
        const estExterne = payload.origine === 'EXTERNE';
        const corps = {
          ...payload,
          // designation: equipements.get(payload.lotArticleImmobilistationId)?.designation || null,
          origine: estExterne ? 'EXTERNE' : 'INTERNE',
          designation: estExterne ? payload.designationExterne : equipements.get(payload.lotArticleImmobilistationId)?.designation || null,
          lotArticleImmobilistationId: estExterne ? null : payload.lotArticleImmobilistationId,
          preteurId: estExterne ? payload.preteurId || null : null,
          preteurNom: estExterne ? (payload.preteurId ? payload.preteurNom || null : payload.preteurNomLibre || null) : null,
          numeroSerie: estExterne ? payload.numeroSerie || null : null,
          commandeDepotId: estExterne ? payload.commandeDepotId || null : payload.demandeDepotSourceId || null,
          commandeDepotDestinationId: estExterne ? null : payload.commandeDepotDestinationId || null,
          commandePrix: estExterne ? payload.commandePrix ?? null : null,
          personnelId: authService.getCurrentUser?.()?.personnelId ?? null,
          remplaceDesignation: payload.remplaceId ? equipements.get(payload.remplaceId)?.designation || null : null,
          // la liste affiche « N° — titre » : on ne garde que le numéro du bon
          bonNum: payload.bonNum ? String(payload.bonNum).split(' — ')[0] : null,
          parNom: nomUtilisateur(),
        };
        onEnregistre(objet ? await pretService.modifier(objet.id, corps) : await pretService.creer(corps));
      }}
    >
      {/* {({ valeurs, changer }) => <DepotDuService valeurs={valeurs} changer={changer} />} */}
    </ModaleFormulaire>
  );
}

// function DepotDuService({ valeurs, changer }) {
//   const courant = useRef(valeurs);
//   const dernierAuto = useRef({});
//   useEffect(() => { courant.current = valeurs; });
//   const serviceId = valeurs.serviceId;
//   const cible = externe(valeurs) ? 'commandeDepotId' : 'commandeDepotDestinationId';
//   // const actif = !valeurs.pieceId;
//   const actif = !valeurs.pieceId && externe(valeurs);
//   useEffect(() => {
//     if (!actif || !serviceId) return undefined;
//     let annule = false;
//     prestataireDepotService.getDepotIdsByServiceId(serviceId).then((ids) => {
//       if (annule) return;
//       const id = Array.isArray(ids) && ids.length ? String(ids[0]) : '';
//       const actuel = String(courant.current[cible] ?? '');
//       const auto = dernierAuto.current[cible];
//       if (actuel !== '' && actuel !== auto) return;
//       if (id !== actuel) changer(cible, id);
//       dernierAuto.current[cible] = id;
//     }).catch(() => {});
//     return () => { annule = true; };
//   }, [serviceId, cible, actif, changer]);
//   return null;
// }

const CHAMPS_RETOUR = [
  { nom: 'date', label: 'Date de retour', type: 'date', requis: true },
  { nom: 'etat', label: 'État de l’appareil', type: 'liste', requis: true, numerique: false, options: ETATS_RETOUR, traduireOptions: true },
  { nom: 'accessoires', label: 'Accessoires rendus', type: 'case', texteCase: 'Tous les accessoires sont rendus' },
  { nom: 'nettoye', label: 'Appareil nettoyé', type: 'case', texteCase: 'L’appareil a été nettoyé et désinfecté' },
  { nom: 'commentaire', label: 'Commentaire', type: 'zone', lignes: 3, largeur: 'pleine' },
];

function FormulaireRetour({ pret, onFermer, onEnregistre }) {
  const initiales = useMemo(() => ({ date: aujourdhui() }), []); // les cases restent décochées par défaut
  return (
    <ModaleFormulaire
      ouvert
      onFermer={onFermer}
      icone={Undo2}
      titres={{ creation: t('Retour de l’appareil'), modification: t('Retour de l’appareil') }}
      sousTitre={pret.num}
      champs={CHAMPS_RETOUR}
      initiales={initiales}
      taille="sm"
      libelleEnregistrer={t('Enregistrer le retour')}
      onEnregistrer={async (v) => {
        onEnregistre(await pretService.retour(pret.id, {
          date: v.date, etat: v.etat, checklist: { accessoires: Boolean(v.accessoires), nettoye: Boolean(v.nettoye) },
          commentaire: v.commentaire, parNom: nomUtilisateur(),
        }));
      }}
    />
  );
}

export default function Prets() {
  const navigate = useNavigate();
  const [prets, setPrets] = useState([]);
  const [equipements, setEquipements] = useState(() => new Map());
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [selection, setSelection] = useState(null);
  const [formulaire, setFormulaire] = useState(null); // { objet } ; objet null = création
  const [retour, setRetour] = useState(null);
  const [aAnnuler, setAAnnuler] = useState(null);
  const [coches, setCoches] = useState(() => new Set());
  const [annulerGroupe, setAnnulerGroupe] = useState(false);
  const [commande, setCommande] = useState(null);

  const charger = useCallback(() => pretService.lister()
    .then((l) => { setPrets(l); setErreur(null); })
    .catch((e) => setErreur(messageErreur(e)))
    .finally(() => setChargement(false)), []);

  useEffect(() => {
    charger();
    obtenirEquipements().then((l) => setEquipements(new Map((l || []).map((e) => [e.id, e])))).catch(() => {});
  }, [charger]);

  const maj = (d) => {
    setPrets((l) => (l.some((x) => x.id === d.id) ? l.map((x) => (x.id === d.id ? d : x)) : [d, ...l]));
    setSelection((s) => (s && s.id === d.id ? d : s));
  };
  const nomAppareil = (id, secours) => (id ? equipements.get(id)?.designation || secours || `#${id}` : '');
  const lignes = prets;
  const enCours = selection?.statut === 'EN_COURS';
  const propose = selection?.statut === 'PROPOSE';
  // prêt proposé par le GMAO (bon long d'un équipement critique) : valider = sortie aujourd'hui, refuser = annulé
  const decider = async (p, valider) => {
    try { maj(valider ? await pretService.valider(p.id) : await pretService.refuser(p.id)); } catch (e) { setErreur(messageErreur(e)); }
  };

  const colonnes = [
    { cle: 'num', label: 'N°', valeur: (p) => p.num || `#${p.id}`, rendu: (p) => <strong className="pre-num">{p.num || `#${p.id}`}</strong> },
    // { cle: 'appareil', label: 'Appareil prêté', valeur: (p) => nomAppareil(p.lotArticleImmobilistationId, p.designation) },
    {
      cle: 'appareil', label: 'Appareil prêté',
      valeur: (p) => (p.origine === 'EXTERNE' ? [p.designation, p.numeroSerie].filter(Boolean).join(' · ') : nomAppareil(p.lotArticleImmobilistationId, p.designation)),
      rendu: (p) => (p.origine === 'EXTERNE' ? (
        <span className="pre-appareil">
          <span>{p.designation}{p.numeroSerie && <small> · {t('N° {n}', { n: p.numeroSerie })}</small>}</span>
          <span className="pre-externe" title={t('Prêté par {nom}', { nom: p.preteurNom || '—' })}>{t('Externe')} · {p.preteurNom || '—'}</span>
        </span>
      ) : nomAppareil(p.lotArticleImmobilistationId, p.designation)),
    },
    { cle: 'origine', label: 'Origine', filtre: 'liste', valeur: (p) => t(p.origine === 'EXTERNE' ? 'Externe' : 'Interne') },
    { cle: 'preteur', label: 'Prêté par', visible: false, valeur: (p) => p.preteurNom || '' },
    { cle: 'service', label: 'Service', filtre: 'liste', valeur: (p) => p.serviceNom || '' },
    { cle: 'remplace', label: 'Remplace', valeur: (p) => nomAppareil(p.remplaceId, p.remplaceDesignation), rendu: (p) => nomAppareil(p.remplaceId, p.remplaceDesignation) || '—' },
    {
      // cle: 'commande', label: 'Bon Cubix', filtre: 'liste',
      cle: 'commande', label: 'Bon MEDSYS', filtre: 'liste',
      valeur: (p) => (p.pieceId ? libelleStatutAchat(p.commandeStatut) : ''),
      texte: (p) => (p.pieceId ? [`${p.commandeNum || ''} · ${libelleStatutAchat(p.commandeStatut)}`,
        p.pieceRetourId && `${t('Retour')} ${p.retourNum || ''} · ${libelleStatutAchat(p.retourStatut)}`].filter(Boolean).join(' / ') : ''),
      rendu: (p) => (p.pieceId ? (
        <div className="pre-commandes">
          <button type="button" className="pre-commande" onClick={(e) => { e.stopPropagation(); setCommande({ pret: p, cote: 'aller' }); }}
            title={t('Voir le bon du prêt')}>
            <span className="pre-commande-num">{p.commandeNum || `#${p.pieceId}`}</span>
            <span className={`pre-commande-statut pre-commande-statut--${tonStatutAchat(p.commandeStatut)}`}>{libelleStatutAchat(p.commandeStatut)}</span>
          </button>
          {p.pieceRetourId && (
            <button type="button" className="pre-commande" onClick={(e) => { e.stopPropagation(); setCommande({ pret: p, cote: 'retour' }); }}
              title={t('Voir le bon de retour')}>
              <span className="pre-commande-num">{t('Retour')} · {p.retourNum || `#${p.pieceRetourId}`}</span>
              <span className={`pre-commande-statut pre-commande-statut--${tonStatutAchat(p.retourStatut)}`}>{libelleStatutAchat(p.retourStatut)}</span>
            </button>
          )}
        </div>
      ) : '—'),
    },
    { cle: 'bon', label: 'Bon', valeur: (p) => p.bonNum || '', rendu: (p) => p.bonNum || '—' },
    {
      cle: 'sortie', label: 'Sortie', valeur: (p) => (p.dateSortie ? new Date(p.dateSortie).getTime() : 0),
      texte: (p) => dateCourte(p.dateSortie), rendu: (p) => dateCourte(p.dateSortie) || '—',
    },
    {
      cle: 'retourPrevu', label: 'Retour prévu', valeur: (p) => (p.dateRetourPrevue ? new Date(p.dateRetourPrevue).getTime() : 0),
      texte: (p) => dateCourte(p.dateRetourPrevue),
      rendu: (p) => <span className={p.enRetard ? 'pre-retard' : undefined}>{dateCourte(p.dateRetourPrevue) || '—'}</span>,
    },
    {
      cle: 'retour', label: 'Retour', valeur: (p) => (p.dateRetour ? new Date(p.dateRetour).getTime() : 0),
      texte: (p) => (p.dateRetour ? `${dateCourte(p.dateRetour)} · ${t(libelleEtat(p.retour?.etat))}` : ''),
      rendu: (p) => (p.dateRetour ? (
        <span className="pre-retour">
          {dateCourte(p.dateRetour)}
          {p.retour?.etat && <span className={`pre-etat pre-etat--${p.retour.etat === 'BON' ? 'ok' : 'alerte'}`}>{t(libelleEtat(p.retour.etat))}</span>}
        </span>
      ) : '—'),
    },
    {
      cle: 'statut', label: 'Statut', filtre: 'liste', valeur: (p) => t(statutDe(p).label),
      rendu: (p) => { const s = statutDe(p); return <span className={`pre-statut pre-statut--${s.ton}`}>{t(s.label)}</span>; },
    },
    { cle: 'commentaire', label: 'Commentaire', visible: false, valeur: (p) => p.commentaire || '' },
    {
      cle: 'creation', label: 'Créé le', visible: false, valeur: (p) => (p.dateCreation ? new Date(p.dateCreation).getTime() : 0),
      texte: (p) => dateCourte(p.dateCreation), rendu: (p) => dateCourte(p.dateCreation),
    },
  ];


  return (
    <>
      <PageListe
        classe="pre-page"
        sansEntete
        icone={ArrowLeftRight}
        titre={t('Appareils de prêt')}
        onAjouter={() => setFormulaire({ objet: null })}
        libelleAjouter={t('Nouveau prêt')}
        actions={[
          // visibles seulement sur un prêt proposé par le GMAO
          ...(propose ? [
            { label: t('Valider le prêt'), icone: Check, classe: 'cl-action--teal', besoinSelection: true, onClick: (p) => decider(p, true) },
            { label: t('Refuser'), icone: X, classe: 'cl-action--rouge', besoinSelection: true, onClick: (p) => decider(p, false) },
          ] : []),
          // { label: t('Bon Cubix'), icone: ShoppingCart, besoinSelection: true, desactive: !selection?.pieceId, onClick: (p) => p.pieceId && setCommande({ pret: p }) },
          { label: t('Bon MEDSYS'), icone: ShoppingCart, besoinSelection: true, desactive: !selection?.pieceId, onClick: (p) => p.pieceId && setCommande({ pret: p }) },
          { label: t('Enregistrer le retour'), icone: Undo2, classe: 'cl-action--teal', besoinSelection: true, desactive: !enCours, onClick: (p) => setRetour(p) },
          { label: t('Modifier'), icone: Pencil, besoinSelection: true, desactive: !enCours, onClick: (p) => setFormulaire({ objet: p }) },
          { label: t('Fiche équipement'), icone: ExternalLink, besoinSelection: true, desactive: selection?.origine === 'EXTERNE', onClick: (p) => p.lotArticleImmobilistationId && navigate(`/equipement/${p.lotArticleImmobilistationId}`) },
          { label: t('Annuler le prêt'), icone: Ban, classe: 'cl-action--rouge', besoinSelection: true, desactive: !enCours, onClick: (p) => setAAnnuler(p) },
        ]}
        colonnes={colonnes}
        lignes={lignes}
        chargement={chargement}
        erreur={erreur}
        selection={selection}
        onSelection={setSelection}
        onOuvrir={(p) => p?.statut === 'EN_COURS' && setRetour(p)}
        recherchePlaceholder={t('N°, appareil, service, bon…')}
        cleStockage="prets"
        nomExport="prets"
        coches={coches}
        onCoches={setCoches}
        libelleCoches={(n) => t('Prêts sélectionnés : {n}', { n })}
        actionsCoches={(
          <button type="button" className="selection-barre__supprimer" onClick={() => setAnnulerGroupe(true)}>
            <Ban size={16} aria-hidden="true" /> {t('Annuler les prêts')}
          </button>
        )}
        triInitial={{ cle: 'creation', sens: 'desc' }}
        vide={{ aucun: t('Aucun prêt. Créez-en un quand vous confiez un appareil de remplacement à un service.') }}
      />
      {formulaire && (
        <FormulairePret
          objet={formulaire.objet}
          equipements={equipements}
          onFermer={() => setFormulaire(null)}
          onEnregistre={(d) => { maj(d); setFormulaire(null); }}
        />
      )}
      {commande && <CommandePret pret={commande.pret} cote={commande.cote} onFermer={() => setCommande(null)} onChange={charger} />}
      {retour && <FormulaireRetour pret={retour} onFermer={() => setRetour(null)} onEnregistre={(d) => { maj(d); setRetour(null); }} />}
      <ConfirmModal
        show={Boolean(aAnnuler)}
        onClose={() => setAAnnuler(null)}
        onConfirm={async () => {
          const p = aAnnuler;
          setAAnnuler(null);
          try { maj(await pretService.annuler(p.id)); } catch (e) { setErreur(messageErreur(e)); }
        }}
        type="danger"
        title={t('Annuler le prêt')}
        message={t('Annuler le prêt « {n} » ? Il restera dans la liste mais ne pourra plus être modifié.', { n: aAnnuler?.num || '' })}
        confirmText={t('Annuler le prêt')}
      />
      <ConfirmModal
        show={annulerGroupe}
        onClose={() => setAnnulerGroupe(false)}
        onConfirm={async () => {
          setAnnulerGroupe(false);
          const enCoursCoches = prets.filter((p) => coches.has(p.id) && p.statut === 'EN_COURS');
          for (const p of enCoursCoches) {
            try { maj(await pretService.annuler(p.id)); } catch (e) { setErreur(messageErreur(e)); }
          }
          setCoches(new Set());
        }}
        type="danger"
        title={t('Annuler les prêts')}
        message={t('Annuler les {n} prêts en cours sélectionnés ? Les autres sont ignorés.', { n: prets.filter((p) => coches.has(p.id) && p.statut === 'EN_COURS').length })}
        confirmText={t('Annuler les prêts')}
      />
    </>
  );
}

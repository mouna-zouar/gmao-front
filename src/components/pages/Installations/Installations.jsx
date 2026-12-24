import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, Ban, Building2, CalendarClock, Check, ClipboardCheck, ExternalLink, Eye, Hash, Layers,
  ListChecks, Loader2, MapPin, MessageSquare, PackageCheck, PanelLeftClose, PanelLeftOpen, Pencil, Printer, ScanSearch, ShieldCheck, Trash2, Truck, UserRound, Wrench, XCircle,
} from 'lucide-react';
import MenuPlus from '../../commun/MenuPlus';
// import parametreService from '../../../services/parametreService';
import PageListe from '../../commun/PageListe';
// import Onglets from '../../commun/Onglets';
import ModaleFormulaire from '../../commun/ModaleFormulaire';
import ConfirmModal from '../../ui/modals/ConfirmModal';
import installationService from '../../../services/installationService';
import authService from '../../../services/Authservice';
import { carteLieux, /* champLieu, */ cheminLieu, useLieuUtilisateur } from '../../../services/lieuxCache';
import { obtenirEquipements, obtenirPrestataires } from '../../../store/referentiels';
import DossierInstallation from './DossierInstallation';
const RecapImmobilisation = lazy(() => import('../bonmaintenance/RecapImmobilisation'));
import { ETAPES_INSTALLATION, champsDe, etapeDe, etapeParDefaut, pointsDe, estCoche } from './etapesInstallation';
import { t, locale } from '../../../i18n';
import { imprimerFiche } from '../../../utils/imprimerListe';
import '../bonmaintenance/Bonmaintenancedetails.css';
import '../bonmaintenance/BmdEpure.css';
import './Installations.css';
import useInfosRepliables from '../../commun/useInfosRepliables';

const dateCourte = (d) => (d ? new Date(d).toLocaleDateString(locale()) : '');
const messageErreur = (e) => e?.response?.data?.message || e?.message || t('Une erreur est survenue.');
const nomUtilisateur = () => {
  const u = authService.getCurrentUser?.();
  return u?.userNom || u?.login || null;
};

// statut lisible d'une installation
const statutDe = (i) => {
  if (i.statut === 'ANNULEE') return { cle: 'annulee', label: 'Annulée', ton: 'gris' };
  if (i.statut === 'TERMINEE') return { cle: 'en-service', label: 'Mise en service', ton: 'vert' };
  if (i.nonConforme) return { cle: 'non-conforme', label: 'Non conforme', ton: 'rouge' };
  if (i.datePrevue && new Date(i.datePrevue) < new Date(new Date().toDateString())) return { cle: 'retard', label: 'En retard', ton: 'orange' };
  return { cle: 'en-cours', label: 'En cours', ton: 'teal' };
};

const CATEGORIE_SOUS_TRAITANT = 4;
const aujourdhui = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const nomPrestataire = (p) => p.raisonSociale || `${p.nom ?? ''} ${p.prenom ?? ''}`.trim();

const CHAMPS = [
  {
    // nom: 'lotArticleImmobilistationId', label: 'Équipement', type: 'equipement', largeur: 'pleine', lieu: 'lieuId',
    nom: 'lotArticleImmobilistationId', label: 'Équipement', type: 'equipement', largeur: 'pleine',
    sansFamille: true, filtreServices: true,
    aide: 'L’équipement tel qu’il existe dans Cubix. S’il n’y est pas encore, laissez vide et saisissez sa désignation.',
  },
  {
    nom: 'designation', label: 'Désignation', type: 'texte', largeur: 'pleine', longueurMax: 255,
    placeholder: 'Ex. Pousse-seringue B. Braun Perfusor Space',
    valider: (v, valeurs) => (!v && !valeurs.lotArticleImmobilistationId ? t('Choisissez l’équipement ou saisissez sa désignation.') : null),
  },
  // {
  //   nom: 'familleId', label: 'Famille', type: 'recherche', largeur: 'pleine', libelleVers: 'familleNom',
  //   visible: (v) => !v.lotArticleImmobilistationId,
  //   chargerOptions: () => parametreService.getFamillesCubix().then((l) => (l || []).filter((f) => f.id != null)
  //     .map((f) => ({ value: f.id, label: f.nom || f.code || `#${f.id}` }))),
  //   optionVide: '— Aucune —', placeholder: 'Rechercher une famille...',
  //   aide: 'Choisit la check-list de chaque étape quand l’équipement n’est pas encore dans Cubix.',
  // },
  // champLieu({ largeur: 'pleine' }),
  { nom: 'lieuId', cache: true },
  // { nom: 'fournisseur', label: 'Fournisseur', type: 'texte', longueurMax: 255 },
  {
    nom: 'fournisseur', label: 'Fournisseur', type: 'recherche',
    chargerOptions: () => obtenirPrestataires().then((l) => (l || [])
      .filter((p) => Number(p.categorie) === CATEGORIE_SOUS_TRAITANT && nomPrestataire(p))
      .map((p) => ({ value: nomPrestataire(p), label: nomPrestataire(p) }))),
    optionVide: '— Aucun —', placeholder: 'Tapez un nom...',
  },
  { nom: 'datePrevue', label: 'Mise en service prévue le', type: 'date' },
  { nom: 'commentaire', label: 'Commentaire', type: 'zone', lignes: 3, largeur: 'pleine' },
  { nom: 'serviceId', cache: true },
  { nom: 'serviceNom', cache: true },
  { nom: 'familleNom', cache: true },
];

const SECTION_DU_CHAMP_INSTALLATION = {
  lotArticleImmobilistationId: 'equipement', designation: 'equipement', familleId: 'equipement', lieuId: 'equipement',
  fournisseur: 'reception', datePrevue: 'reception', commentaire: 'reception',
};

const CHAMPS_ETAPES = CHAMPS.map((c) => (SECTION_DU_CHAMP_INSTALLATION[c.nom] ? { ...c, section: SECTION_DU_CHAMP_INSTALLATION[c.nom] } : c));

const sectionsInstallation = () => [
  { cle: 'equipement', label: t('Équipement'), icone: Wrench, description: t('L’équipement à installer.') },
  { cle: 'reception', label: t('Réception'), icone: Truck, description: t('Le fournisseur, la date de mise en service prévue et un commentaire.') },
];

function FormulaireInstallation({ objet, onFermer, onEnregistre }) {
  // création : lieu pré-rempli avec celui du service de l'utilisateur
  const lieuAuto = useLieuUtilisateur(!objet);
  const initiales = useMemo(() => {
    if (objet) return undefined;
    const ctx = authService.getContexteMetier();
    // return { serviceId: ctx.serviceId, serviceNom: ctx.serviceNom || '', ...(lieuAuto.lieuId != null ? { lieuId: lieuAuto.lieuId } : {}) };
    return { serviceId: ctx.serviceId, serviceNom: ctx.serviceNom || '', datePrevue: aujourdhui(), ...(lieuAuto.lieuId != null ? { lieuId: lieuAuto.lieuId } : {}) };
  }, [objet, lieuAuto.lieuId]);
  return (
    <ModaleFormulaire
      ouvert={lieuAuto.pret}
      onFermer={onFermer}
      icone={PackageCheck}
      titres={{ creation: t('Nouvelle installation'), modification: t('Modifier l’installation') }}
      sousTitre={objet?.num || null}
      // champs={CHAMPS}
      champs={CHAMPS_ETAPES}
      sections={sectionsInstallation()}
      etapes
      objet={objet}
      initiales={initiales}
      // taille="md"
      libelleEnregistrer={objet ? t('Enregistrer') : t('Créer l’installation')}
      onEnregistrer={async (payload) => {
        const corps = { ...payload, parNom: nomUtilisateur() };
        onEnregistre(objet ? await installationService.modifier(objet.id, corps) : await installationService.creer(corps));
      }}
    />
  );
}

export default function Installations() {
  const navigate = useNavigate();
  const [parametres, setParametres] = useSearchParams();
  const idOuvert = parametres.get('id');
  const [installations, setInstallations] = useState([]);
  const [equipements, setEquipements] = useState(() => new Map());
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [selection, setSelection] = useState(null);
  const [formulaire, setFormulaire] = useState(null); // { objet } ; objet null = création
  // compteurs retirés : la colonne Statut garde son filtre
  // const [filtre, setFiltre] = useState('tous');
  const [aAnnuler, setAAnnuler] = useState(false);
  const [coches, setCoches] = useState(() => new Set());
  const [supprGroupe, setSupprGroupe] = useState(false);
  const [detail, setDetail] = useState(null); // installation ouverte, avec ses check-lists réglées
  const [cleEtape, setCleEtape] = useState(null);
  const [carte, setCarte] = useState(null);
  // const [ongletStatut, setOngletStatut] = useState('tous');
  const [recapOuvert, setRecapOuvert] = useState(false);
  // const [infosFermees, setInfosFermees] = useState(() => {
  //   try { return localStorage.getItem('gmao.installation.infosFermees') === '1'; } catch { return false; }
  // });
  // const basculerInfos = () => setInfosFermees((v) => {
  //   try { localStorage.setItem('gmao.installation.infosFermees', v ? '0' : '1'); } catch { /* stockage indisponible */ }
  //   return !v;
  // });
  const { infosFermees, basculerInfos, classeInfos } = useInfosRepliables('gmao.installation.infosFermees');

  const charger = useCallback(() => installationService.lister()
    .then((l) => { setInstallations(l); setErreur(null); })
    .catch((e) => setErreur(messageErreur(e)))
    .finally(() => setChargement(false)), []);

  useEffect(() => {
    charger();
    obtenirEquipements().then((l) => setEquipements(new Map((l || []).map((e) => [e.id, e])))).catch(() => {});
    carteLieux().then(setCarte).catch(() => {});
  }, [charger]);

  // détail : relu au serveur pour avoir les points de chaque étape (équipement → famille → défaut)
  useEffect(() => {
    if (!idOuvert) return undefined;
    let annule = false;
    installationService.lire(idOuvert)
      .then((d) => { if (!annule) { setDetail(d); setCleEtape(etapeParDefaut(d)); } })
      .catch((e) => { if (!annule) setErreur(messageErreur(e)); });
    return () => { annule = true; };
  }, [idOuvert]);

  const ouvrir = (i) => i && setParametres({ id: String(i.id) });
  const fermer = () => setParametres({});
  const nomEquipement = (i) => equipements.get(i.lotArticleImmobilistationId)?.designation || i.designation || '—';
  const majInstallation = (d) => {
    setInstallations((l) => (l.some((x) => x.id === d.id) ? l.map((x) => (x.id === d.id ? d : x)) : [d, ...l]));
    setDetail((x) => (x && x.id === d.id ? d : x));
  };

  const ouverte = idOuvert && detail && String(detail.id) === idOuvert ? detail : null;
  // const compte = (cle) => installations.filter((i) => statutDe(i).cle === cle).length;
  // const lignes = installations;
  // const compteStatut = (cle) => installations.filter((i) => statutDe(i).cle === cle).length;
  // const ongletsStatut = [
  //   { cle: 'tous', label: t('Toutes'), n: installations.length },
  //   { cle: 'en-cours', label: t('En cours'), icone: PackageCheck, n: compteStatut('en-cours') },
  //   { cle: 'retard', label: t('En retard'), icone: CalendarClock, n: compteStatut('retard'), ton: compteStatut('retard') ? 'orange' : undefined },
  //   { cle: 'non-conforme', label: t('Non conformes'), icone: XCircle, n: compteStatut('non-conforme'), ton: compteStatut('non-conforme') ? 'rouge' : undefined },
  //   { cle: 'en-service', label: t('Mises en service'), icone: Check, n: compteStatut('en-service') },
  //   { cle: 'annulee', label: t('Annulées'), icone: Ban, n: compteStatut('annulee') },
  // ];
  // const lignes = ongletStatut === 'tous' ? installations : installations.filter((i) => statutDe(i).cle === ongletStatut);
  const lignes = installations;

  const supprimer = async (i) => {
    if ((i.nbValidees || 0) > 0) {
      throw { response: { data: { message: t('Cette installation est commencée : une étape est déjà validée. Utilisez « Annuler l’installation ».') } } };
    }
    await installationService.supprimer(i.id);
    setInstallations((l) => l.filter((x) => x.id !== i.id));
  };

  const imprimerDossier = async (i) => {
    try {
      const d = await installationService.lire(i.id);
      const reception = d.etapes?.reception?.champs || {};
      const sections = [{
        titre: t('Informations'),
        champs: [
          { label: t('Équipement'), valeur: nomEquipement(d), large: true },
          { label: t('Famille'), valeur: d.familleNom },
          { label: t('N° de série'), valeur: reception.numSerie || equipements.get(d.lotArticleImmobilistationId)?.numPiece },
          { label: t('Service'), valeur: d.serviceNom },
          { label: t('Lieu'), valeur: carte && d.lieuId != null ? cheminLieu(carte, d.lieuId) : null },
          { label: t('Fournisseur'), valeur: d.fournisseur },
          { label: t('Mise en service prévue'), valeur: dateCourte(d.datePrevue) },
          { label: t('Créée par'), valeur: d.creeParNom },
          { label: t('Créée le'), valeur: dateCourte(d.dateCreation) },
          { label: t('Mise en service le'), valeur: dateCourte(d.dateMiseEnService) },
          { label: t('Commentaire'), valeur: d.commentaire, large: true },
        ],
      }];
      ETAPES_INSTALLATION.filter((e) => d.obligatoires?.[e.cle] !== false).forEach((e, n) => {
        const donnees = d.etapes?.[e.cle] || {};
        const etat = donnees.valide ? (donnees.passee ? t('Sans objet') : t('Validée')) : t('À faire');
        const points = pointsDe(d, e.cle);
        sections.push({
          titre: `${n + 1}. ${t(e.label)}`,
          champs: [
            { label: t('État'), valeur: etat },
            ...champsDe(d, e.cle).map((ch) => ({ label: t(ch.label), valeur: ch.type === 'date' ? dateCourte(donnees.champs?.[ch.nom]) : donnees.champs?.[ch.nom] })),
            ...(e.resultat ? [{ label: t('Résultat'), valeur: donnees.resultat === 'CONFORME' ? t('Conforme') : donnees.resultat === 'NON_CONFORME' ? t('Non conforme') : null }] : []),
            { label: donnees.passee ? t('Passée par') : t('Validée par'), valeur: donnees.valide ? donnees.validePar : null },
            { label: t('Le'), valeur: donnees.valide && donnees.dateValidation ? new Date(donnees.dateValidation).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) : null },
            { label: t('Commentaire'), valeur: donnees.commentaire, large: true },
          ],
        });
        if (points.length) {
          sections.push({
            colonnes: [t('Point de contrôle'), t('Fait')],
            lignes: points.map((p) => [t(p), estCoche(donnees.checklist, p, e.cle) ? t('Oui') : t('Non')]),
          });
        }
      });
      imprimerFiche({
        titre: t('Dossier d’installation'),
        sousTitre: nomEquipement(d),
        reference: d.num,
        statut: t(statutDe(d).label),
        sections,
        signatures: [t('Technicien biomédical'), t('Responsable du service')],
      });
    } catch (e) {
      setErreur(messageErreur(e));
    }
  };

  const formulaireElement = formulaire && (
    <FormulaireInstallation
      objet={formulaire.objet}
      onFermer={() => setFormulaire(null)}
      // onEnregistre={(d) => { majInstallation(d); setFormulaire(null); ouvrir(d); }}
      onEnregistre={(d) => { majInstallation(d); setFormulaire(null); if (!formulaire.depuisListe) ouvrir(d); }}
    />
  );

  // ---- Détail d'une installation (même présentation que le détail d'un bon) ----
  if (idOuvert) {
    if (!ouverte) {
      return (
        <div className="cl-page ins-page">
          <button type="button" className="cm-btn ins-retour-texte" onClick={fermer}><ArrowLeft size={15} /> {t('Retour aux installations')}</button>
          <p className="ins-chargement">
            {erreur ? erreur : <><Loader2 size={16} className="cf-tourne" /> {t('Chargement…')}</>}
          </p>
        </div>
      );
    }
    const s = statutDe(ouverte);
    const tonPoint = { vert: 'ok', rouge: 'alerte', orange: 'attention' }[s.ton] || 'neutre';
    const etapes = ouverte.etapes || {};
    const etapesVisibles = ETAPES_INSTALLATION.filter((e) => ouverte.obligatoires?.[e.cle] !== false);
    const valide = (cle) => etapes[cle]?.valide === true;
    const annulee = ouverte.statut === 'ANNULEE';
    // const indexCourant = ETAPES_INSTALLATION.findIndex((e) => !valide(e.cle));
    const indexCourant = etapesVisibles.findIndex((e) => !valide(e.cle));
    const cleActive = cleEtape || etapeParDefaut(ouverte);
    const etapeActive = etapeDe(cleActive);
    const cochesDe = (cle) => {
      const pts = pointsDe(ouverte, cle);
      return { n: pts.filter((p) => estCoche(etapes[cle]?.checklist, p, cle)).length, total: pts.length };
    };
    const statutEtape = (e, i) => {
      if (valide(e.cle)) return 'fait';
      if (annulee) return 'avenir';
      if (etapes[e.cle]?.resultat === 'NON_CONFORME') return 'probleme';
      return i === indexCourant ? 'actuel' : 'avenir';
    };
    const progression = ouverte.nbValidees / ouverte.nbEtapes;
    const SOURCES = { EQUIPEMENT: 'Propre à l’équipement', FAMILLE: 'Famille', DEFAUT: 'Par défaut' };
    const source = ouverte.sourcesChecklist?.[cleActive];
    const enRetard = s.cle === 'retard';
    const reception = etapes.reception?.champs || {};
    const tuiles = [
      { cle: 'etape', label: 'Étape en cours', icone: ListChecks, valeur: ouverte.statut === 'TERMINEE' ? 'Terminée' : annulee ? 'Annulée' : etapeDe(ouverte.etapeCourante)?.label || '—', ton: ouverte.statut === 'TERMINEE' ? 'ok' : 'neutre' },
      { cle: 'prevue', label: 'Mise en service prévue', icone: CalendarClock, valeur: dateCourte(ouverte.datePrevue) || '—', ton: enRetard ? 'alerte' : 'neutre' },
      { cle: 'conformite', label: 'Conformité', icone: ShieldCheck, valeur: ouverte.nonConforme ? 'Non conforme' : valide('essais') ? 'Conforme' : 'À contrôler', ton: ouverte.nonConforme ? 'alerte' : valide('essais') ? 'ok' : 'neutre' },
      { cle: 'checklist', label: 'Check-list de l’étape', icone: ClipboardCheck, valeur: source === 'FAMILLE' && ouverte.familleNom ? t('Famille {nom}', { nom: ouverte.familleNom }) : SOURCES[source] || '—', ton: 'neutre' },
    ];
    const groupes = [
      { titre: 'Équipement',
        entete: { texte: nomEquipement(ouverte), onClick: ouverte.lotArticleImmobilistationId ? () => setRecapOuvert(true) : null },
        lignes: [
        // { label: 'Désignation', icone: PackageCheck, valeur: nomEquipement(ouverte) },
        { label: 'Famille', icone: Layers, valeur: ouverte.familleNom || '—' },
        { label: 'N° de série', icone: Hash, valeur: reception.numSerie || equipements.get(ouverte.lotArticleImmobilistationId)?.numPiece || '—' },
      ] },
      { titre: 'Lieu', lignes: [
        { label: 'Service', icone: Building2, valeur: ouverte.serviceNom || '—' },
        { label: 'Lieu', icone: MapPin, valeur: (carte && ouverte.lieuId != null && cheminLieu(carte, ouverte.lieuId)) || '—' },
      ] },
      { titre: 'Suivi', lignes: [
        { label: 'Fournisseur', icone: Truck, valeur: ouverte.fournisseur || '—' },
        { label: 'Créée par', icone: UserRound, valeur: ouverte.creeParNom || '—' },
        { label: 'Créée le', icone: CalendarClock, valeur: dateCourte(ouverte.dateCreation) || '—' },
        ...(ouverte.dateMiseEnService ? [{ label: 'Mise en service le', icone: Check, valeur: dateCourte(ouverte.dateMiseEnService) }] : []),
      ] },
      ...(ouverte.commentaire ? [{ titre: 'Commentaire', lignes: [{ label: 'Commentaire', icone: MessageSquare, valeur: ouverte.commentaire }] }] : []),
    ];
    const resume = [ouverte.serviceNom, ouverte.fournisseur && t('Fournisseur : {f}', { f: ouverte.fournisseur }),
      t('Créée le {d}', { d: dateCourte(ouverte.dateCreation) })].filter(Boolean).join(' · ');

    return (
      <div className="bmd-container bmx-page bmz-page bmz-page--onglets bmz-v4 ins-detail">
        <div className="bmz-haut">
          <header className="bmz-entete">
            <button type="button" className="bmz-retour" onClick={fermer} title={t('Retour aux installations')} aria-label={t('Retour aux installations')}>
              <ArrowLeft size={18} />
            </button>
            <div className="bmz-identite">
              <div className="bmz-identite-haut">
                <span className="bmz-num">{ouverte.num}</span>
                <span className={`bmz-etat bmz-point--${tonPoint}`}>{t(s.label)}</span>
              </div>
              <h1 className="bmz-titre">{nomEquipement(ouverte)}</h1>
              <p className="bmz-resume">{resume}</p>
            </div>
            <div className="bmz-actions">
              {ouverte.lotArticleImmobilistationId && (
                <button type="button" className="bmz-btn bmz-btn--libelle" onClick={() => navigate(`/equipement/${ouverte.lotArticleImmobilistationId}`)}>
                  <ExternalLink size={16} /> <span>{t('Fiche équipement')}</span>
                </button>
              )}
              {!annulee && (
                <button type="button" className="bmz-btn bmz-btn--libelle" onClick={() => setFormulaire({ objet: ouverte })}>
                  <Pencil size={16} /> <span>{t('Modifier')}</span>
                </button>
              )}
              {ouverte.statut === 'EN_COURS' && (
                <MenuPlus className="bmz-plus" libelle={t('Plus d’actions')} elements={[
                  { cle: 'annuler', label: t('Annuler l’installation'), icone: Ban, onClick: () => setAAnnuler(true) },
                ]} />
              )}
            </div>
          </header>

          <section className="bmz-parcours" aria-label={t('Étapes de l’installation')}>
            <ol className={`bmz-ligne${annulee ? ' is-annule' : ''}`} style={{ '--bmz-p': progression, '--bmz-nb': etapesVisibles.length }}>
              {etapesVisibles.map((e, i) => {
                const st = statutEtape(e, i);
                const Icone = st === 'fait' ? Check : st === 'probleme' ? AlertTriangle : e.icone;
                const c = cochesDe(e.cle);
                return (
                  <li key={e.cle} className={`bmz-etape is-${st}`}>
                    <button type="button" onClick={() => setCleEtape(e.cle)} title={t(e.description)}
                      aria-current={st === 'actuel' || st === 'probleme' ? 'step' : undefined}>
                      <span className="bmz-etape-point"><Icone size={14} strokeWidth={2.6} /></span>
                      <span className="bmz-etape-nom">{t(e.label)}</span>
                      <span className="bmz-etape-aide">{etapes[e.cle]?.passee ? t('Sans objet') : c.total ? t('{n} / {total} cochés', c) : t(e.description)}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <span className="bmz-parcours-compte">
              {annulee ? <span className="bmz-parcours-annule"><XCircle size={13} aria-hidden="true" /> {t('Annulée')}</span>
                : ouverte.statut === 'TERMINEE' ? t('Terminé')
                  : t('Étape {n} sur {total}', { n: Math.min(indexCourant + 1, etapesVisibles.length), total: etapesVisibles.length })}
            </span>
          </section>
        </div>

        {/* <div className="bmz-plan"> */}
        {/* <div className={`bmz-plan${infosFermees ? ' is-infos-fermees' : ''}`}> */}
        <div className={`bmz-plan${classeInfos}`}>
          {infosFermees && (
            <button type="button" className="bmz-rail-infos" onClick={basculerInfos}
              title={t('Afficher les informations')} aria-label={t('Afficher les informations')} aria-expanded="false">
              <PanelLeftOpen size={18} aria-hidden="true" />
              <span className="bmz-rail-infos__texte">{t('Informations')}</span>
            </button>
          )}
          {/* <div className="bmz-corps bmz-corps--sans-rapport"> */}
          <div className="bmz-corps bmz-corps--sans-rapport" hidden={infosFermees}>
            <div className="bmz-col">
              <section className="bmz-carte bmz-infos" aria-label={t('Informations de l’installation')}>
                {/* <h2 className="bmz-carte-titre">{t('Informations')}</h2> */}
                <h2 className="bmz-carte-titre">
                  {t('Informations')}
                  <button type="button" className="bmz-replier-infos" onClick={basculerInfos}
                    title={t('Masquer les informations')} aria-label={t('Masquer les informations')} aria-expanded="true">
                    <PanelLeftClose size={16} aria-hidden="true" />
                  </button>
                </h2>
                <div className="bmz-infos-bloc">
                  <h3 className="bmz-sous-titre">{t("En un coup d'œil")}</h3>
                  <ul className="bmz-tuiles">
                    {tuiles.map((v) => {
                      const Icone = v.icone;
                      return (
                        <li key={v.cle}>
                          <div className="bmz-tuile">
                            <span className="bmz-tuile-label"><Icone size={14} /> {t(v.label)}</span>
                            <span className={`bmz-tuile-valeur bmz-point--${v.ton}`} title={t(v.valeur)}>{t(v.valeur)}</span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <div className="bmz-infos-bloc">
                  <h3 className="bmz-sous-titre">{t('Détails de l’installation')}</h3>
                  {groupes.map((g) => (
                    <div key={g.titre} className="bmz-info-groupe">
                      <h4>{t(g.titre)}</h4>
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
                        {g.lignes.map((l) => {
                          const Icone = l.icone;
                          return (
                            <div key={l.label}>
                              <dt><Icone size={13} /> {t(l.label)}</dt>
                              <dd title={l.valeur}>{l.valeur}</dd>
                            </div>
                          );
                        })}
                      </dl>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>

          <section className="bmz-carte bmz-do" aria-label={t('Dossier d’installation')}>
            <div className="bmz-do-barre" role="tablist" aria-label={t('Étapes de l’installation')}>
              {etapesVisibles.map((e) => {
                const Icone = valide(e.cle) ? Check : e.icone;
                const c = cochesDe(e.cle);
                return (
                  <button key={e.cle} type="button" role="tab" aria-selected={cleActive === e.cle}
                    className={`bmz-do-onglet ${cleActive === e.cle ? 'is-actif' : ''}`} onClick={() => setCleEtape(e.cle)}
                    title={[t(e.description), ouverte.obligatoires?.[e.cle] === false ? t('Étape facultative') : null].filter(Boolean).join(' · ')}>
                    <Icone size={15} aria-hidden="true" />
                    <span>{t(e.label)}</span>
                    {etapes[e.cle]?.passee
                      ? <span className="bmz-nb">{t('Sans objet')}</span>
                      : c.total > 0 && <span className={`bmz-nb ${valide(e.cle) ? 'ins-nb--ok' : ''}`}>{`${c.n}/${c.total}`}</span>}
                  </button>
                );
              })}
            </div>
            <div className="bmz-do-contenu" role="tabpanel" aria-label={t(etapeActive?.label || '')}>
              <DossierInstallation key={ouverte.id} installation={ouverte} onChange={majInstallation} integre cle={cleActive} onCle={setCleEtape} nomEquipement={nomEquipement(ouverte)} />
            </div>
          </section>
        </div>

        {formulaireElement}
        {recapOuvert && ouverte.lotArticleImmobilistationId && (
          <Suspense fallback={null}>
            <RecapImmobilisation lotArticleImmobilistationId={ouverte.lotArticleImmobilistationId} onFermer={() => setRecapOuvert(false)} />
          </Suspense>
        )}
        <ConfirmModal
          show={aAnnuler}
          onClose={() => setAAnnuler(false)}
          onConfirm={async () => {
            setAAnnuler(false);
            try { majInstallation(await installationService.annuler(ouverte.id)); } catch (e) { setErreur(messageErreur(e)); }
          }}
          type="danger"
          title={t('Annuler l’installation')}
          message={t('Annuler l’installation « {n} » ? Le dossier est gardé mais ne pourra plus être modifié.', { n: ouverte.num })}
          confirmText={t('Annuler l’installation')}
        />
      </div>
    );
  }

  // ---- Liste ----
  const colonnes = [
    { cle: 'num', label: 'N°', valeur: (i) => i.num || `#${i.id}`, rendu: (i) => <strong className="ins-num">{i.num || `#${i.id}`}</strong> },
    { cle: 'equipement', label: 'Équipement', valeur: (i) => nomEquipement(i) },
    { cle: 'service', label: 'Service', filtre: 'liste', valeur: (i) => i.serviceNom || '' },
    { cle: 'fournisseur', label: 'Fournisseur', valeur: (i) => i.fournisseur || '' },
    {
      cle: 'datePrevue', label: 'Mise en service prévue', valeur: (i) => (i.datePrevue ? new Date(i.datePrevue).getTime() : 0),
      texte: (i) => dateCourte(i.datePrevue), rendu: (i) => dateCourte(i.datePrevue) || '—',
    },
    {
      cle: 'etape', label: 'Étape', valeur: (i) => i.nbValidees,
      texte: (i) => (i.statut === 'TERMINEE' ? t('Terminée') : t(etapeDe(i.etapeCourante)?.label || '')),
      rendu: (i) => (
        <span className="ins-ligne-etape">
          <span className="ins-mini-piste" aria-hidden="true"><span style={{ width: `${(i.nbValidees / i.nbEtapes) * 100}%` }} /></span>
          <span>{i.statut === 'TERMINEE' ? t('Terminée') : `${i.nbValidees + 1}/${i.nbEtapes} · ${t(etapeDe(i.etapeCourante)?.label || '')}`}</span>
        </span>
      ),
    },
    {
      cle: 'statut', label: 'Statut', filtre: 'liste', valeur: (i) => t(statutDe(i).label),
      rendu: (i) => { const s = statutDe(i); return <span className={`ins-statut ins-statut--${s.ton}`}>{t(s.label)}</span>; },
    },
    {
      cle: 'creation', label: 'Créée le', visible: false, valeur: (i) => (i.dateCreation ? new Date(i.dateCreation).getTime() : 0),
      texte: (i) => dateCourte(i.dateCreation), rendu: (i) => dateCourte(i.dateCreation),
    },
  ];

  /* compteurs retirés à la demande (la colonne Statut garde son filtre)
  const stats = [
    { cle: 'tous', label: t('Toutes'), valeur: installations.length, ton: 'gris', onClick: () => setFiltre('tous'), actif: filtre === 'tous' },
    { cle: 'en-cours', label: t('En cours'), valeur: compte('en-cours'), ton: 'teal', icone: PackageCheck, onClick: () => setFiltre('en-cours'), actif: filtre === 'en-cours' },
    { cle: 'retard', label: t('En retard'), valeur: compte('retard'), ton: 'orange', icone: CalendarClock, onClick: () => setFiltre('retard'), actif: filtre === 'retard' },
    { cle: 'non-conforme', label: t('Non conformes'), valeur: compte('non-conforme'), ton: 'rouge', icone: XCircle, onClick: () => setFiltre('non-conforme'), actif: filtre === 'non-conforme' },
    { cle: 'en-service', label: t('Mises en service'), valeur: compte('en-service'), ton: 'vert', icone: CheckCircle2, onClick: () => setFiltre('en-service'), actif: filtre === 'en-service' },
  ];
  */

  return (
    <>
      <PageListe
        classe="ins-page"
        sansEntete
        icone={PackageCheck}
        titre={t('Installations')}
        // sousTitre={t('Réception, installation, essais, formation et mise en service des nouveaux équipements')}
        onAjouter={() => setFormulaire({ objet: null })}
        libelleAjouter={t('Nouvelle installation')}
        // actions={[{ label: t('Ouvrir le dossier'), icone: Eye, classe: 'cl-action--teal', besoinSelection: true, onClick: () => ouvrir(selection) }]}
        onModifier={(i) => setFormulaire({ objet: i, depuisListe: true })}
        onSupprimer={supprimer}
        messageSuppression={(i) => t('Supprimer l’installation {num} ? Cette action est irréversible.', { num: i.num })}
        actions={[
          { label: t('Ouvrir le dossier'), icone: Eye, classe: 'cl-action--teal', besoinSelection: true, onClick: () => ouvrir(selection) },
          { label: t('Imprimer'), icone: Printer, besoinSelection: true, onClick: (i) => imprimerDossier(i) },
        ]}
        colonnes={colonnes}
        lignes={lignes}
        chargement={chargement}
        erreur={erreur}
        selection={selection}
        onSelection={setSelection}
        onOuvrir={ouvrir}
        // filtres={<Onglets onglets={ongletsStatut} actif={ongletStatut} onChanger={setOngletStatut} ariaLabel={t('Statut des installations')} className="ins-onglets-statut" />}
        recherchePlaceholder={t('N°, équipement, service, fournisseur…')}
        cleStockage="installations"
        nomExport="installations"
        triInitial={{ cle: 'creation', sens: 'desc' }}
        vide={{ aucun: t('Aucune installation. Créez-en une pour suivre un nouvel équipement de sa livraison à sa mise en service.') }}
        coches={coches}
        onCoches={setCoches}
        libelleCoches={(n) => t('Installations sélectionnées : {n}', { n })}
        actionsCoches={(
          <button type="button" className="selection-barre__supprimer" onClick={() => setSupprGroupe(true)}>
            <Trash2 size={16} aria-hidden="true" /> {t('Supprimer la sélection')}
          </button>
        )}
      />
      <ConfirmModal
        show={supprGroupe}
        onClose={() => setSupprGroupe(false)}
        onConfirm={async () => {
          setSupprGroupe(false);
          const choisies = installations.filter((i) => coches.has(i.id));
          const commencees = choisies.filter((i) => (i.nbValidees || 0) > 0);
          const supprimees = [];
          for (const i of choisies.filter((x) => !((x.nbValidees || 0) > 0))) {
            try { await installationService.supprimer(i.id); supprimees.push(i.id); } catch (e) { setErreur(messageErreur(e)); }
          }
          setInstallations((l) => l.filter((x) => !supprimees.includes(x.id)));
          setCoches(new Set(commencees.map((i) => i.id)));
          if (commencees.length) setErreur(t('{n} installation(s) commencée(s) non supprimée(s) : utilisez « Annuler l’installation ».', { n: commencees.length }));
        }}
        type="danger"
        title={t('Supprimer la sélection')}
        message={t('Supprimer les {n} installations sélectionnées ? Cette action est irréversible.', { n: coches.size })}
        confirmText={t('Supprimer')}
      />
      {formulaireElement}
    </>
  );
}

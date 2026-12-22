import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, Ban, Building2, CalendarClock, Check, ClipboardCheck, ExternalLink, Eye, Hash, Layers,
  ListChecks, Loader2, MapPin, MessageSquare, PackageCheck, Pencil, ShieldCheck, Truck, UserRound, Wrench, XCircle,
} from 'lucide-react';
import MenuPlus from '../../commun/MenuPlus';
import parametreService from '../../../services/parametreService';
import PageListe from '../../commun/PageListe';
import ModaleFormulaire from '../../commun/ModaleFormulaire';
import ConfirmModal from '../../ui/modals/ConfirmModal';
import installationService from '../../../services/installationService';
import authService from '../../../services/Authservice';
import { carteLieux, champLieu, cheminLieu, useLieuUtilisateur } from '../../../services/lieuxCache';
import { obtenirEquipements } from '../../../store/referentiels';
import DossierInstallation from './DossierInstallation';
import { ETAPES_INSTALLATION, etapeDe, etapeParDefaut, pointsDe, estCoche } from './etapesInstallation';
import { t, locale } from '../../../i18n';
import '../bonmaintenance/Bonmaintenancedetails.css';
import '../bonmaintenance/BmdEpure.css';
import './Installations.css';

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

const CHAMPS = [
  {
    nom: 'lotArticleImmobilistationId', label: 'Équipement', type: 'equipement', largeur: 'pleine', lieu: 'lieuId',
    aide: 'L’équipement tel qu’il existe dans Cubix. S’il n’y est pas encore, laissez vide et saisissez sa désignation.',
  },
  {
    nom: 'designation', label: 'Désignation', type: 'texte', largeur: 'pleine', longueurMax: 255,
    placeholder: 'Ex. Pousse-seringue B. Braun Perfusor Space',
    valider: (v, valeurs) => (!v && !valeurs.lotArticleImmobilistationId ? t('Choisissez l’équipement ou saisissez sa désignation.') : null),
  },
  {
    nom: 'familleId', label: 'Famille', type: 'recherche', largeur: 'pleine', libelleVers: 'familleNom',
    visible: (v) => !v.lotArticleImmobilistationId,
    chargerOptions: () => parametreService.getFamillesCubix().then((l) => (l || []).filter((f) => f.id != null)
      .map((f) => ({ value: f.id, label: f.nom || f.code || `#${f.id}` }))),
    optionVide: '— Aucune —', placeholder: 'Rechercher une famille...',
    aide: 'Choisit la check-list de chaque étape quand l’équipement n’est pas encore dans Cubix.',
  },
  champLieu({ largeur: 'pleine' }),
  { nom: 'fournisseur', label: 'Fournisseur', type: 'texte', longueurMax: 255 },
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
  { cle: 'equipement', label: t('Équipement'), icone: Wrench, description: t('L’équipement à installer et le lieu où il sera mis en service.') },
  { cle: 'reception', label: t('Réception'), icone: Truck, description: t('Le fournisseur, la date de mise en service prévue et un commentaire.') },
];

function FormulaireInstallation({ objet, onFermer, onEnregistre }) {
  // création : lieu pré-rempli avec celui du service de l'utilisateur
  const lieuAuto = useLieuUtilisateur(!objet);
  const initiales = useMemo(() => {
    if (objet) return undefined;
    const ctx = authService.getContexteMetier();
    return { serviceId: ctx.serviceId, serviceNom: ctx.serviceNom || '', ...(lieuAuto.lieuId != null ? { lieuId: lieuAuto.lieuId } : {}) };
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
  const [detail, setDetail] = useState(null); // installation ouverte, avec ses check-lists réglées
  const [cleEtape, setCleEtape] = useState(null);
  const [carte, setCarte] = useState(null);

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
  const lignes = installations;

  const formulaireElement = formulaire && (
    <FormulaireInstallation
      objet={formulaire.objet}
      onFermer={() => setFormulaire(null)}
      onEnregistre={(d) => { majInstallation(d); setFormulaire(null); ouvrir(d); }}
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
      { titre: 'Équipement', lignes: [
        { label: 'Désignation', icone: PackageCheck, valeur: nomEquipement(ouverte) },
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

        <div className="bmz-plan">
          <div className="bmz-corps bmz-corps--sans-rapport">
            <div className="bmz-col">
              <section className="bmz-carte bmz-infos" aria-label={t('Informations de l’installation')}>
                <h2 className="bmz-carte-titre">{t('Informations')}</h2>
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
        actions={[{ label: t('Ouvrir le dossier'), icone: Eye, classe: 'cl-action--teal', besoinSelection: true, onClick: () => ouvrir(selection) }]}
        colonnes={colonnes}
        lignes={lignes}
        chargement={chargement}
        erreur={erreur}
        selection={selection}
        onSelection={setSelection}
        onOuvrir={ouvrir}
        recherchePlaceholder={t('N°, équipement, service, fournisseur…')}
        cleStockage="installations"
        nomExport="installations"
        triInitial={{ cle: 'creation', sens: 'desc' }}
        vide={{ aucun: t('Aucune installation. Créez-en une pour suivre un nouvel équipement de sa livraison à sa mise en service.') }}
        
      />
      {formulaireElement}
    </>
  );
}

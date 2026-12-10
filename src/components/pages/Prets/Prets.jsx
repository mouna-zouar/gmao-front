import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Ban, Check, ExternalLink, Pencil, Undo2, X } from 'lucide-react';
import PageListe from '../../commun/PageListe';
import ModaleFormulaire from '../../commun/ModaleFormulaire';
import ConfirmModal from '../../ui/modals/ConfirmModal';
import pretService from '../../../services/pretService';
import bonMaintenanceService from '../../../services/Bonmaintenanceservice';
import authService from '../../../services/Authservice';
import { champLieu, useLieuUtilisateur } from '../../../services/lieuxCache';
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

const CHAMPS_PRET = [
  {
    nom: 'lotArticleImmobilistationId', label: 'Appareil prêté', type: 'equipement', largeur: 'pleine', requis: true,
    aide: 'L’appareil de remplacement que vous confiez au service.',
  },
  {
    nom: 'serviceId', label: 'Service qui reçoit l’appareil', type: 'recherche', largeur: 'pleine', requis: true, libelleVers: 'serviceNom',
    chargerOptions: () => obtenirServices().then(commePage).then((d) => (d?.content ?? d ?? [])
      .map((s) => ({ value: s.id, label: s.description || s.code }))),
    placeholder: 'Rechercher un service...',
  },
  champLieu({ largeur: 'pleine' }),
  {
    nom: 'remplaceId', label: 'Appareil en panne remplacé', type: 'equipement', largeur: 'pleine', lieu: 'lieuId',
    aide: 'Facultatif : l’appareil du service qui est en réparation.',
    valider: (v, valeurs) => (v && String(v) === String(valeurs.lotArticleImmobilistationId) ? t('L’appareil prêté ne peut pas être l’appareil remplacé.') : null),
  },
  {
    nom: 'bonMaintenanceId', label: 'Bon de maintenance lié', type: 'recherche', largeur: 'pleine', libelleVers: 'bonNum',
    chargerOptions: (valeurs) => bonMaintenanceService.getAll(0, 300).then((d) => (d?.content ?? d ?? [])
      .filter((b) => !valeurs?.remplaceId || String(b.lotArticleImmobilistationId) === String(valeurs.remplaceId))
      .map((b) => ({ value: b.id, label: [b.num || `#${b.id}`, b.titre].filter(Boolean).join(' — ') }))),
    cleOptions: (valeurs) => `prets-bons-${valeurs?.remplaceId || 'tous'}`,
    sansCache: true,
    optionVide: '— Aucun —', placeholder: 'Rechercher un bon...',
  },
  { nom: 'dateSortie', label: 'Date de sortie', type: 'date', requis: true },
  {
    nom: 'dateRetourPrevue', label: 'Retour prévu le', type: 'date',
    valider: (v, valeurs) => (v && valeurs.dateSortie && v < valeurs.dateSortie ? t('La date de retour prévue ne peut pas être avant la date de sortie.') : null),
  },
  { nom: 'commentaire', label: 'Commentaire', type: 'zone', lignes: 3, largeur: 'pleine' },
  { nom: 'serviceNom', cache: true },
  { nom: 'bonNum', cache: true },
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
  const initiales = useMemo(() => {
    if (objet) return undefined;
    const ctx = authService.getContexteMetier();
    const lieuId = preRempli?.lieuId ?? lieuAuto.lieuId;
    return {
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
      champs={CHAMPS_PRET}
      objet={objet}
      initiales={initiales}
      taille="md"
      libelleEnregistrer={objet ? t('Enregistrer') : t('Prêter l’appareil')}
      onEnregistrer={async (payload) => {
        const corps = {
          ...payload,
          designation: equipements.get(payload.lotArticleImmobilistationId)?.designation || null,
          remplaceDesignation: payload.remplaceId ? equipements.get(payload.remplaceId)?.designation || null : null,
          // la liste affiche « N° — titre » : on ne garde que le numéro du bon
          bonNum: payload.bonNum ? String(payload.bonNum).split(' — ')[0] : null,
          parNom: nomUtilisateur(),
        };
        onEnregistre(objet ? await pretService.modifier(objet.id, corps) : await pretService.creer(corps));
      }}
    />
  );
}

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
    { cle: 'appareil', label: 'Appareil prêté', valeur: (p) => nomAppareil(p.lotArticleImmobilistationId, p.designation) },
    { cle: 'service', label: 'Service', filtre: 'liste', valeur: (p) => p.serviceNom || '' },
    { cle: 'remplace', label: 'Remplace', valeur: (p) => nomAppareil(p.remplaceId, p.remplaceDesignation), rendu: (p) => nomAppareil(p.remplaceId, p.remplaceDesignation) || '—' },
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
          { label: t('Enregistrer le retour'), icone: Undo2, classe: 'cl-action--teal', besoinSelection: true, desactive: !enCours, onClick: (p) => setRetour(p) },
          { label: t('Modifier'), icone: Pencil, besoinSelection: true, desactive: !enCours, onClick: (p) => setFormulaire({ objet: p }) },
          { label: t('Fiche équipement'), icone: ExternalLink, besoinSelection: true, onClick: (p) => navigate(`/equipement/${p.lotArticleImmobilistationId}`) },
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
    </>
  );
}

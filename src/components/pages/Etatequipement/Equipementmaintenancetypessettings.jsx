import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, ClipboardList, Pause, RefreshCw, Repeat, RotateCcw, Tag, Target, Zap } from 'lucide-react';
import equipementMaintenanceService from '../../../services/equipementMaintenanceService';
import { commePage, obtenirEquipements, obtenirGammes, obtenirReferentiel, obtenirServices } from '../../../store/referentiels';
import { t, locale } from '../../../i18n';
import { useCarteLieux } from '../../ui/FiltreLieu/FiltreLieu';
import { dureeLisible } from '../gammes/Gammes';
import { cheminLieu, lieuxAplatis } from '../../../services/lieuxCache';
import { Badge, ConfirmModal, ModaleFormulaire, PageListe } from '../../commun';
import './Equipementmaintenancetypessettings.css';
import { SelectionEquipements } from './SelectionEquipements';
import ConseilsPreventif from '../../commun/decision/ConseilsPreventif';

const nf = (v) => new Intl.NumberFormat(locale()).format(v);

const URGENCES = {
  1: { label: 'Faible', ton: 'vert' },
  2: { label: 'Normale', ton: 'bleu' },
  3: { label: 'Haute', ton: 'orange' },
  4: { label: 'Critique', ton: 'rouge' },
};

const BASES_RECALCUL = { 0: 'Date réelle', 1: 'Échéance théorique' };

// étapes du formulaire, comme la réclamation
const SECTIONS = [
  { cle: 'identification', icone: Tag, label: 'Identification', description: 'Le nom du préventif tel qu’il apparaîtra sur les bons.' },
  { cle: 'periodicite', icone: Repeat, label: 'Périodicité', description: 'Tous les combien, et quand l’alerte doit prévenir.' },
  { cle: 'bon', icone: ClipboardList, label: 'Bon créé', description: 'L’urgence et la gamme du bon ouvert à chaque échéance.' },
  { cle: 'cible', icone: Target, label: 'Équipements ciblés', description: 'Les équipements concernés : un lieu, une liste, ou tout le parc.' },
];

const idsEquipements = (tache) => (tache.lotArticleImmobilistationIds?.length
  ? tache.lotArticleImmobilistationIds
  : (tache.lotArticleImmobilistationId != null ? [tache.lotArticleImmobilistationId] : []));

export default function EquipementMaintenanceTypesSettings({ vues, integre = false }) {
  const [types, setTypes] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [vue, setVue] = useState('tous');
  const [selection, setSelection] = useState(null);
  const [fenetre, setFenetre] = useState({ ouverte: false, objet: null });
  const [aDesactiver, setADesactiver] = useState(null);
  const [enCours, setEnCours] = useState(false);

  const [equipements, setEquipements] = useState([]);
  const [chargementEquipements, setChargementEquipements] = useState(true);
  const [gammes, setGammes] = useState([]);
  const [services, setServices] = useState({});
  const carteLieux = useCarteLieux();

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const data = await obtenirReferentiel('typesMaintenanceEquipement');
      setTypes(Array.isArray(data) ? data : []);
    } catch (err) {
      setErreur(err?.response?.data?.message || t('Impossible de charger les échéances.'));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);
  useEffect(() => { obtenirGammes().then(setGammes).catch(() => setGammes([])); }, []);
  useEffect(() => {
    obtenirServices().then(commePage).then((d) => d?.content ?? d ?? [])
      .then((l) => setServices(Object.fromEntries(l.map((x) => [String(x.id), x.description || x.code || t('Service #{id}', { id: x.id })]))))
      .catch(() => setServices({}));
  }, []);
  useEffect(() => {
    let actif = true;
    obtenirEquipements().then(commePage)
      .then((page) => {
        const data = page?.content ?? page?.data ?? page ?? [];
        if (actif) setEquipements(Array.isArray(data) ? data : []);
      })
      .catch(() => { if (actif) setEquipements([]); })
      .finally(() => { if (actif) setChargementEquipements(false); });
    return () => { actif = false; };
  }, []);

  const gammesParOrigine = useMemo(() => {
    const m = new Map();
    const rang = (x) => (x.statut === 'VALIDEE' ? 2 : x.statut === 'BROUILLON' ? 1 : 0) * 1000 + (x.version || 0);
    gammes.forEach((g) => {
      const k = g.gammeOrigineId ?? g.id;
      const d = m.get(k);
      if (!d || rang(g) > rang(d)) m.set(k, g);
    });
    return m;
  }, [gammes]);
  const gammeDe = useCallback((id) => {
    if (id == null || id === '') return null;
    const g = gammes.find((x) => String(x.id) === String(id));
    return g ? (gammesParOrigine.get(g.gammeOrigineId ?? g.id) || g) : null;
  }, [gammes, gammesParOrigine]);
  const gammesChoix = useMemo(() => [...gammesParOrigine.values()].filter((g) => g.statut === 'VALIDEE')
    .sort((a, b) => a.code.localeCompare(b.code)), [gammesParOrigine]);
  const lieuxChoix = useMemo(() => lieuxAplatis(carteLieux), [carteLieux]);
  const nomsEquipements = useMemo(() => new Map(equipements.map((e) => [String(e.id), e.designation])), [equipements]);

  const libelleGamme = (g) => `${g.code} v${g.version} · ${g.etapes?.length ?? 0} ${t('étapes')} · ${dureeLisible(g.dureeTotaleMinutes)}`;
  const portee = (l) => {
    const ids = idsEquipements(l);
    if (ids.length === 0 && l.lieuId != null) return cheminLieu(carteLieux, l.lieuId) || t('Lieu #{id}', { id: l.lieuId });
    if (ids.length === 0) return t('Tous les équipements');
    if (ids.length === 1) return nomsEquipements.get(String(ids[0])) || t('Équipement #{id}', { id: ids[0] });
    return t('{n} équipements', { n: ids.length });
  };
  const gammeTexte = (l) => {
    if (l.gammeId == null) return '';
    const g = gammeDe(l.gammeId);
    return g ? libelleGamme(g) : t('Gamme #{id}', { id: l.gammeId });
  };

  const actifs = types.filter((x) => x.actif).length;
  const lignes = vue === 'actifs' ? types.filter((x) => x.actif) : vue === 'desactives' ? types.filter((x) => !x.actif) : types;

  const colonnes = [
    { cle: 'code', label: 'Code', valeur: (l) => l.code || '', rendu: (l) => <code className="emt-code">{l.code}</code> },
    { cle: 'libelle', label: 'Libellé', valeur: (l) => l.libelle || '', rendu: (l) => <strong dir="auto">{l.libelle}</strong> },
    {
      cle: 'intervalleJours', label: 'Intervalle', alignement: 'droite', valeur: (l) => Number(l.intervalleJours) || 0,
      texte: (l) => t('{n} j', { n: nf(Number(l.intervalleJours) || 0) }),
      rendu: (l) => t('{n} j', { n: nf(Number(l.intervalleJours) || 0) }),
    },
    {
      cle: 'seuilAlerteJours', label: 'Pré-alerte', alignement: 'droite', valeur: (l) => (l.seuilAlerteJours ?? -1),
      texte: (l) => (l.seuilAlerteJours != null ? t('{n} j', { n: nf(l.seuilAlerteJours) }) : ''),
      rendu: (l) => (l.seuilAlerteJours != null ? t('{n} j', { n: nf(l.seuilAlerteJours) }) : '—'),
    },
    {
      cle: 'urgenceBon', label: 'Urgence', filtre: 'liste', valeur: (l) => (URGENCES[l.urgenceBon] ? t(URGENCES[l.urgenceBon].label) : ''),
      rendu: (l) => (URGENCES[l.urgenceBon] ? <Badge ton={URGENCES[l.urgenceBon].ton}>{`${l.urgenceBon} · ${t(URGENCES[l.urgenceBon].label)}`}</Badge> : '—'),
    },
    { cle: 'baseRecalcul', label: 'Recalcul', filtre: 'liste', valeur: (l) => t(BASES_RECALCUL[l.baseRecalcul === 1 ? 1 : 0]) },
    { cle: 'portee', label: 'Portée', valeur: (l) => portee(l) },
    { cle: 'gamme', label: 'Gamme', valeur: (l) => gammeTexte(l), rendu: (l) => gammeTexte(l) || '—' },
    {
      cle: 'actif', label: 'État', filtre: 'liste', valeur: (l) => (l.actif ? t('Actif') : t('Désactivé')),
      rendu: (l) => <Badge ton={l.actif ? 'vert' : 'gris'}>{l.actif ? t('Actif') : t('Désactivé')}</Badge>,
    },
  ];

  const champs = useMemo(() => [
    { nom: 'code', label: 'Code', type: 'texte', requis: true, longueurMax: 50, section: 'identification', desactive: Boolean(fenetre.objet), transformer: (v) => String(v ?? '').trim().toUpperCase(),
      aide: fenetre.objet ? 'Le code ne se modifie pas après la création.' : 'Court et unique, en majuscules : ex. PREV-DEFIB.' },
    { nom: 'libelle', label: 'Libellé', type: 'texte', requis: true, longueurMax: 255, section: 'identification', aide: 'Ex. Contrôle trimestriel des défibrillateurs.' },
    { nom: 'intervalleJours', label: 'Intervalle', unite: 'jours', type: 'nombre', requis: true, min: 1, section: 'periodicite', aide: 'Un bon est créé à chaque échéance : 30 = tous les mois, 365 = tous les ans.' },
    { nom: 'seuilAlerteJours', label: "Marge d'alerte", unite: 'jours', type: 'nombre', min: 0, section: 'periodicite',
      aide: "Nombre de jours avant l'échéance où l'alerte apparaît. Doit être inférieur à l'intervalle.",
      valider: (v, valeurs) => (v !== '' && v != null && valeurs.intervalleJours !== '' && valeurs.intervalleJours != null
        && Number(v) >= Number(valeurs.intervalleJours)
        ? t("La marge d'alerte doit être inférieure à l'intervalle ({n} j), sinon l'alerte reste allumée en permanence.", { n: valeurs.intervalleJours })
        : null) },
    {
      nom: 'urgenceBon', label: 'Urgence du bon', type: 'liste', optionVide: '—', section: 'bon',
      options: Object.entries(URGENCES).map(([value, u]) => ({ value, label: `${value} · ${t(u.label)}` })),
    },
    {
      nom: 'baseRecalcul', label: 'Base de recalcul', type: 'liste', requis: true, defaut: '0', section: 'periodicite',
      options: [{ value: '0', label: t("Date réelle de l'intervention") }, { value: '1', label: t('Échéance théorique') }],
      aide: 'Date réelle : la prochaine échéance part du jour de l’intervention. Échéance théorique : le calendrier reste fixe, même en cas de retard.',
    },
    {
      nom: 'gammeId', label: 'Gamme', type: 'liste', optionVide: 'Aucune', largeur: 'pleine', section: 'bon',
      aide: 'Les tâches de la gamme validée sont copiées dans chaque bon.',
      options: (() => {
        const actuelle = gammeDe(fenetre.objet?.gammeId);
        const liste = actuelle && !gammesChoix.some((g) => g.id === actuelle.id) ? [actuelle, ...gammesChoix] : gammesChoix;
        return liste.map((g) => ({ value: String(g.id), label: `${libelleGamme(g)} · ${g.libelle}` }));
      })(),
    },
    {
      nom: 'lieuId', label: 'Lieu', type: 'liste', optionVide: 'Tous les lieux', largeur: 'pleine', section: 'cible',
      aide: 'Tous les équipements de ce lieu et de ses sous-lieux.',
      options: lieuxChoix.map((l) => ({ value: String(l.id), label: `${'\u00A0\u00A0'.repeat(l.niveau)}${l.nom}` })),
    },
    {
      nom: 'lotArticleImmobilistationIds', label: 'Équipements', type: 'personnalise', defaut: [], largeur: 'pleine', section: 'cible',
      rendu: ({ valeur, changer, id }) => (
        <SelectionEquipements id={id} valeurs={Array.isArray(valeur) ? valeur : []} onChange={changer}
          options={equipements} services={services} loading={chargementEquipements} />
      ),
      transformer: (v) => (Array.isArray(v) ? v : []).map(Number),
    },
  ], [fenetre.objet, gammeDe, gammesChoix, lieuxChoix, equipements, services, chargementEquipements]);

  const ouvrir = (tache) => setFenetre({
    ouverte: true,
    objet: tache ? {
      ...tache,
      baseRecalcul: tache.baseRecalcul === 1 ? 1 : 0,
      gammeId: gammeDe(tache.gammeId)?.id ?? tache.gammeId,
      lotArticleImmobilistationIds: idsEquipements(tache).map(String),
    } : null,
  });

  const basculer = async (tache) => {
    setEnCours(true);
    setErreur(null);
    try {
      if (tache.actif) await equipementMaintenanceService.removeType(tache.id);
      else await equipementMaintenanceService.updateType(tache.id, { ...tache, actif: true });
      setSelection(null);
      await charger();
    } catch (err) {
      setErreur(err?.response?.data?.message || t('Échec de la mise à jour.'));
    } finally {
      setEnCours(false);
      setADesactiver(null);
    }
  };

  const desactiverSel = selection?.actif !== false;

  // phrase de résumé affichée dans l'assistant
  const resume = (v) => {
    const n = Number(v.intervalleJours);
    if (!n) return '';
    const ids = Array.isArray(v.lotArticleImmobilistationIds) ? v.lotArticleImmobilistationIds : [];
    const lieu = v.lieuId !== '' && v.lieuId != null ? lieuxChoix.find((l) => String(l.id) === String(v.lieuId))?.nom : null;
    const cible = ids.length === 1 ? (nomsEquipements.get(String(ids[0])) || t('1 équipement'))
      : ids.length > 1 ? t('{n} équipements', { n: ids.length })
        : lieu ? t('les équipements de « {l} »', { l: lieu }) : t('tous les équipements');
    const alerte = v.seuilAlerteJours !== '' && v.seuilAlerteJours != null
      ? ` ${t('Alerte {a} jours avant.', { a: v.seuilAlerteJours })}` : '';
    return t('Un bon sera créé tous les {n} jours pour {c}.', { n, c: cible }) + alerte;
  };

  return (
    <PageListe
      titre={t('Maintenance préventive')}
      sansEntete
      classe={integre ? 'emt-page--integree' : undefined}
      finActions={vues}
      filtres={(
        <select value={vue} onChange={(e) => { setVue(e.target.value); setSelection(null); }} aria-label={t('Vue')}>
          <option value="tous">{`${t('Tous')} (${types.length})`}</option>
          <option value="actifs">{`${t('Actifs')} (${actifs})`}</option>
          <option value="desactives">{`${t('Désactivés')} (${types.length - actifs})`}</option>
        </select>
      )}
      colonnes={colonnes}
      lignes={lignes}
      chargement={chargement}
      erreur={erreur}
      selection={selection}
      onSelection={setSelection}
      onAjouter={() => ouvrir(null)}
      libelleAjouter={t('Nouveau type')}
      onModifier={ouvrir}
      actions={[
        {
          label: desactiverSel ? t('Désactiver') : t('Réactiver'), icone: desactiverSel ? Pause : RotateCcw,
          classe: desactiverSel ? 'cl-action--supprimer' : 'cl-action--teal', besoinSelection: true, desactive: enCours,
          onClick: (l) => (l.actif ? setADesactiver(l) : basculer(l)),
        },
        { label: t('Actualiser'), icone: RefreshCw, classe: 'cl-action--gris', desactive: chargement, onClick: charger },
      ]}
      recherchePlaceholder={t('Code, libellé, gamme...')}
      avantTableau={<ConseilsPreventif onModifier={(typeId) => { const type = types.find((x) => x.id === typeId); if (type) ouvrir(type); }} />}
      cleStockage="maintenance-preventive-types"
      nomExport="maintenance-preventive-types"
      triInitial={{ cle: 'code', sens: 'asc' }}
      vide={{ aucun: t('Aucun type de maintenance.'), aucunFiltre: t('Aucun élément ne correspond à ces filtres.') }}
    >
      <ModaleFormulaire
        ouvert={fenetre.ouverte}
        onFermer={() => setFenetre((f) => ({ ...f, ouverte: false }))}
        icone={CalendarClock}
        surtitres={{ creation: t('Maintenance préventive'), modification: t('Maintenance préventive') }}
        titres={{ creation: t('Nouveau type de maintenance'), modification: t('Modifier le type de maintenance') }}
        sections={SECTIONS.map((x) => ({ ...x, label: t(x.label) }))}
        etapes
        libelleEnregistrer={fenetre.objet ? t('Enregistrer') : t('Créer le préventif')}
        champs={champs}
        objet={fenetre.objet}
        confirmerAvantEnvoi={(v) => ((v.lieuId === '' || v.lieuId == null) && !(Array.isArray(v.lotArticleImmobilistationIds) && v.lotArticleImmobilistationIds.length)
          && (!fenetre.objet || fenetre.objet.lieuId != null || (fenetre.objet.lotArticleImmobilistationIds || []).length > 0)
          ? {
            icone: CalendarClock,
            titre: t('Appliquer ce préventif à tout le parc ?'),
            texte: t('Aucun lieu ni équipement n’est choisi : ce type s’appliquera à tous les équipements et créera des bons pour chacun à chaque échéance.'),
            abandonner: t('Choisir une cible'),
            envoyer: t('Oui, tout le parc'),
          }
          : null)}
        taille="lg"
        onEnregistrer={async (payload) => {
          const corps = { ...payload, actif: fenetre.objet ? fenetre.objet.actif !== false : true };
          if (fenetre.objet) await equipementMaintenanceService.updateType(fenetre.objet.id, corps);
          else await equipementMaintenanceService.createType(corps);
          await charger();
        }}
      >
        {({ valeurs, section }) => (section === 'cible' || section === 'periodicite') && resume(valeurs) && (
          <p className="emt-resume"><Zap size={15} aria-hidden="true" /> {resume(valeurs)}</p>
        )}
      </ModaleFormulaire>
      <ConfirmModal
        show={Boolean(aDesactiver)}
        onClose={() => setADesactiver(null)}
        onConfirm={() => basculer(aDesactiver)}
        type="danger"
        title={t('Désactiver le type')}
        message={aDesactiver ? t('Désactiver « {nom} » ?', { nom: aDesactiver.libelle || aDesactiver.code }) : ''}
        confirmText={t('Désactiver')}
        cancelText={t('Annuler')}
      />
    </PageListe>
  );
}

import { useEffect, useState } from 'react';
// import { ClipboardList, Package, Calendar, Activity, ListOrdered, Sparkles, Loader2 } from 'lucide-react';
// import { ClipboardList, Package, Calendar, Activity, ListOrdered } from 'lucide-react';
// import { ClipboardList, Package, Calendar, Activity, ListOrdered, Stethoscope } from 'lucide-react';
import { ClipboardList, Package, Activity, ListOrdered, Stethoscope } from 'lucide-react';
import {
  BmfFormulaire,
  BmfEtape,
  BmfChamp,
  BmfChoix,
  // BmfNombre,
  BmfTexte,
  BmfDate,
  // BmfStock,
  BmfActions,
  BmdDataTable,
  BmdDetailView,
  BmdFieldGrid,
  Pill,
  TexteOuVide,
  SearchableSelect,
  TACHE_ETAT_LABELS,
  formatDateTime,
  warnIfQuantiteInvalide,
  nomIntervenantAffiche,
  TempsPasse,
  totalTemps,
  formatTemps,
  tempsPasse,
  useMaintenant,
  TACHE_EN_COURS,
  dureeEntre,
  useConfirmModal,
  PanelHeader,
  EquipementDuBon,
  BarreActionsLigne,
} from '../BmdCommun';
import bonMaintenanceTacheService from '../../../../services/Bonmaintenancetacheservice';
import api from '../../../../services/api';
import bonMaintenanceIntervenantService from '../../../../services/bonMaintenanceIntervenantService';
import bonMaintenanceDiagnosticService from '../../../../services/Bonmaintenancediagnosticservice';
import AssistantTaches from '../AssistantTaches';
import ChoixGamme from '../ChoixGamme';
import AffecterTachesGamme from '../AffecterTachesGamme';
// import ChoixArticle, { ChampArticle, PastillesValidees } from '../ChoixArticle';
import { PastillesValidees } from '../ChoixArticle';
import PiecesTacheChamp from '../PiecesTacheChamp';
// import { obtenirArticles, obtenirPrestataires } from '../../../../store/referentiels';
import { obtenirArticlesMaintenance, obtenirPrestataires } from '../../../../store/referentiels';
import lotArticleImmobilistationService from '../../../../services/Lotarticleimmobilistationservice';
import bonMaintenanceServiceSimple from '../../../../services/Bonmaintenanceservice';
import parametreService from '../../../../services/parametreService';
// import pieceLigneService from '../../../../services/PieceLigneService';
import ConfirmModal from '../../../ui/modals/ConfirmModal';
import { t, tp, locale } from '../../../../i18n';
import { Modale } from '../../../commun';

const finAvantDebut = (debut, fin) => !!(debut && fin && fin < debut);

const TACHE_ETAT_TONE = { 1: 'blue', 2: 'amber', 3: 'teal', 4: 'green', 10: 'slate' };

const periodePlanifiee = (debut, fin) => {
  const d = debut ? new Date(debut) : null;
  const f = fin ? new Date(fin) : null;
  const okD = d && !isNaN(d.getTime());
  const okF = f && !isNaN(f.getTime());
  if (okD && okF) {
    const memeJour = d.toDateString() === f.toDateString();
    const finTexte = memeJour ? f.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) : formatDateTime(fin);
    return `${formatDateTime(debut)} → ${finTexte}`;
  }
  if (okD) return t('Dès le {date}', { date: formatDateTime(debut) });
  if (okF) return t('Jusqu’au {date}', { date: formatDateTime(fin) });
  return null;
};

const piecesDe = (tache) => {
  if (tache?.pieces?.length) return tache.pieces;
  return tache?.prestataireArticlesId != null ? [{ prestataireArticlesId: tache.prestataireArticlesId, qte: tache.qte }] : [];
};

const emptyTacheForm = {
  designation: '', nom: '', ordre: '', etat: '1',
  dateDebut: '', dateFin: '',
  dateDebutIntervention: '', dateFinIntervention: '',
  intervenantId: '', sousTraitantId: '',
  besoinArticle: 'false', prestataireArticlesId: '', qte: '', pieces: [],
};

const maintenantLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

// export function TachesTab({ bonMaintenanceId, defaultLotArticleImmobilistationId = null, autoOpenForm = false }) {
export function TachesTab({ bonMaintenanceId, defaultLotArticleImmobilistationId = null, autoOpenForm = false, etapesBon = null, nbDiagnostics = null }) {
  const [taches, setTaches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [essaiEnvoi, setEssaiEnvoi] = useState(false);
  const [articles, setArticles] = useState([]);
  const [prestataires, setPrestataires] = useState([]);
  const [intervenants, setIntervenants] = useState([]);
  const [form, setForm] = useState(emptyTacheForm);
  const [editingId, setEditingId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [ligneChoisieId, setLigneChoisieId] = useState(null);
  // const [repartition, setRepartition] = useState(false);
  const { confirmModal, setConfirmModal, close: closeConfirmModal } = useConfirmModal();
  const maintenantT = useMaintenant(taches.some((x) => tempsPasse(x, TACHE_EN_COURS)?.enCours));
  const tempsTotalTaches = totalTemps(taches, TACHE_EN_COURS, maintenantT);

  // const [tacheQteDisponible, setTacheQteDisponible] = useState(null);
  const [choixGamme, setChoixGamme] = useState(false);
  const [messageGamme, setMessageGamme] = useState(null);
  const [tachesGamme, setTachesGamme] = useState([]);
  // const [checkingTacheQte, setCheckingTacheQte] = useState(false);
  const [sansDepot, setSansDepot] = useState(false);
  // const [depotBon, setDepotBon] = useState(null);
  const [articlesConnus, setArticlesConnus] = useState({});
  const [articlesDiagnostic, setArticlesDiagnostic] = useState([]);
  useEffect(() => {
    let annule = false;
    bonMaintenanceDiagnosticService.getByBonMaintenance(bonMaintenanceId)
      .then((l) => {
        if (annule) return;
        const parArticle = new Map();
        (Array.isArray(l) ? l : []).forEach((d) => (d.articles || []).forEach((a) => {
          if (a?.prestataireArticlesId == null) return;
          const cle = String(a.prestataireArticlesId);
          const q = Number(a.qte) || 0;
          if (!parArticle.has(cle) || q > parArticle.get(cle)) parArticle.set(cle, q);
        }));
        setArticlesDiagnostic([...parArticle.entries()].map(([id, q]) => ({ prestataireArticlesId: id, qte: q ? String(q) : '' })));
      })
      .catch(() => {});
    return () => { annule = true; };
  }, [bonMaintenanceId]);
  const diagRestant = articlesDiagnostic.length > 0
    && articlesDiagnostic.some((a) => !(form.pieces || []).some((p) => String(p.prestataireArticlesId) === a.prestataireArticlesId));
  const reprendreArticlesDiagnostic = () => setForm((f) => {
    const pieces = [...(f.pieces || [])];
    articlesDiagnostic.forEach((a) => {
      if (!pieces.some((p) => String(p.prestataireArticlesId) === a.prestataireArticlesId)) pieces.push({ ...a });
    });
    return { ...f, besoinArticle: 'true', pieces };
  });
  useEffect(() => {
    let annule = false;
    (async () => {
      try {
        const familles = await parametreService.famillesSansDepot();
        if (!familles.size) return;
        const bon = await bonMaintenanceServiceSimple.getById(bonMaintenanceId);
        if (!bon?.lotArticleImmobilistationId) return;
        const equipement = await lotArticleImmobilistationService.getById(bon.lotArticleImmobilistationId);
        const famille = equipement?.articleFamilleId ?? equipement?.familleId;
        if (!annule && famille != null && familles.has(String(famille))) setSansDepot(true);
      } catch (err) {
        console.error('[GMAO tâches] Famille de l’équipement :', err);
      }
    })();
    return () => { annule = true; };
  }, [bonMaintenanceId]);

  // useEffect(() => {
  //   let annule = false;
  //   bonMaintenanceServiceSimple.getById(bonMaintenanceId)
  //     .then((b) => { if (!annule) setDepotBon(b?.depotId ?? null); })
  //     .catch(() => { });
  //   return () => { annule = true; };
  // }, [bonMaintenanceId]);

  const chargerIntervenants = () => bonMaintenanceIntervenantService.getByBonMaintenance(bonMaintenanceId)
    .then((data) => setIntervenants(data ?? []))
    .catch(console.error);

  const [manques, setManques] = useState({ demander: new Set(), commander: new Set() });
  const chargerManques = () => api.get('/bon-maintenance/besoins-pieces', { params: { ids: bonMaintenanceId } })
    .then(({ data }) => {
      const b = (data || []).find((x) => String(x.bonId) === String(bonMaintenanceId)) || {};
      setManques({ demander: new Set((b.tachesADemander || []).map(String)), commander: new Set((b.tachesACommander || []).map(String)) });
    })
    .catch(() => setManques({ demander: new Set(), commander: new Set() }));
  useEffect(() => {
    const surEcriture = () => { chargerManques(); chargerIntervenants(); };
    window.addEventListener('gmao:ecriture', surEcriture);
    return () => window.removeEventListener('gmao:ecriture', surEcriture);
  }, [bonMaintenanceId]); 
  const manqueTache = (tache) => {
    const id = String(tache.id);
    const d = manques.demander.has(id);
    const cmd = manques.commander.has(id);
    if (d && cmd) return t('Article à demander ou à commander (stock insuffisant)');
    if (d) return t('Article à demander (stock insuffisant)');
    if (cmd) return t('Article à commander (stock insuffisant)');
    return null;
  };

  const load = async () => {
    setLoading(true);
    chargerManques();
    chargerIntervenants();
    try {
      const data = await bonMaintenanceTacheService.getByBonMaintenance(bonMaintenanceId);
      setTaches(data ?? []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [bonMaintenanceId]);
  const ouvrirNouvelle = () => {
    // setForm((f) => ({ ...f, dateDebut: f.dateDebut || maintenantLocal() }));
    setForm((f) => ({ ...f, dateDebutIntervention: f.dateDebutIntervention || maintenantLocal() }));
    setShowForm(true);
  };
  useEffect(() => { if (autoOpenForm) ouvrirNouvelle(); }, []); 

  useEffect(() => {
    // obtenirArticles().then(setArticles).catch(console.error);
    obtenirArticlesMaintenance().then(setArticles).catch(console.error);
    obtenirPrestataires().then(setPrestataires).catch(console.error);
  }, [bonMaintenanceId]);

  // useEffect(() => {
  //   if (!form.prestataireArticlesId) {
  //     setTacheQteDisponible(null);
  //     return;
  //   }
  //   let cancelled = false;
  //   setCheckingTacheQte(true);
  //   pieceLigneService.getQuantiteDisponible(form.prestataireArticlesId)
  //     .then((qte) => { if (!cancelled) setTacheQteDisponible(qte); })
  //     .catch(() => { if (!cancelled) setTacheQteDisponible(null); })
  //     .finally(() => { if (!cancelled) setCheckingTacheQte(false); });
  //   return () => { cancelled = true; };
  // }, [form.prestataireArticlesId]);

  const resetForm = () => {
    setForm(emptyTacheForm);
    setEditingId(null);
    setShowForm(false);
    setEssaiEnvoi(false);
  };
  // const sansResponsable = form.intervenantId === '' && form.sousTraitantId === '';
  const avecIntervenants = etapesBon?.intervenants !== false;
  const sansResponsable = avecIntervenants && form.intervenantId === '' && form.sousTraitantId === '';
  const blocageAvantTaches = etapesBon?.avantTaches === 'diagnostic' && nbDiagnostics != null && nbDiagnostics === 0
    ? t('Faites d’abord le diagnostic : les tâches ne peuvent être ajoutées qu’après.')
    : etapesBon?.avantTaches === 'intervenants' && intervenants.filter((i) => i.etat !== 10).length === 0
      ? t('Ajoutez d’abord un intervenant : les tâches ne peuvent être ajoutées qu’après.')
      : null;

  const sousTraitantsDuBon = prestataires.filter((p) =>
    intervenants.some((i) => i.sousTraitantId != null && String(i.sousTraitantId) === String(p.id))
    || (form.sousTraitantId !== '' && String(form.sousTraitantId) === String(p.id)));

  const startEdit = (tache) => {
    setForm({
      designation: tache.designation || '',
      nom: tache.nom || '',
      ordre: tache.ordre ?? '',
      etat: tache.etat != null ? String(tache.etat) : '1',
      dateDebut: tache.dateDebut ? tache.dateDebut.slice(0, 16) : '',
      dateFin: tache.dateFin ? tache.dateFin.slice(0, 16) : '',
      dateDebutIntervention: tache.dateDebutIntervention ? tache.dateDebutIntervention.slice(0, 16) : '',
      dateFinIntervention: tache.dateFinIntervention ? tache.dateFinIntervention.slice(0, 16) : '',
      intervenantId: tache.intervenantId ?? '',
      sousTraitantId: tache.sousTraitantId ?? '',
      besoinArticle: piecesDe(tache).length > 0 ? 'true' : 'false',
      prestataireArticlesId: tache.prestataireArticlesId ?? '',
      qte: tache.qte ?? '',
      pieces: piecesDe(tache).map((p) => ({ prestataireArticlesId: String(p.prestataireArticlesId), qte: p.qte != null ? String(p.qte) : '' })),
    });
    setEditingId(tache.id);
    setSelectedId(null);
    setShowForm(true);
  };

  const tacheEditee = editingId ? taches.find((x) => String(x.id) === String(editingId)) : null;
  const verrous = Object.fromEntries(piecesDe(tacheEditee).filter((p) => p.documentsValides?.length)
    .map((p) => [String(p.prestataireArticlesId), p]));
  const avecVerrou = Object.keys(verrous).length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setEssaiEnvoi(true);
    if (!form.designation.trim()) return;
    if (sansResponsable) return;
    if (finAvantDebut(form.dateDebut, form.dateFin) || finAvantDebut(form.dateDebutIntervention, form.dateFinIntervention)) return;
    const avecArticle = !sansDepot && form.besoinArticle === 'true';
    // if (avecArticle) warnIfQuantiteInvalide(articles, form.prestataireArticlesId, form.qte, 'quantité');
    if (avecArticle) form.pieces.forEach((p) => warnIfQuantiteInvalide(articles, p.prestataireArticlesId, p.qte, 'quantité'));
    const pieces = avecArticle
      ? form.pieces.map((p) => ({ prestataireArticlesId: Number(p.prestataireArticlesId), qte: p.qte === '' ? null : Number(p.qte) }))
      : [];

    setSaving(true);
    try {
      const payload = {
        bonMaintenanceId,
        designation: form.designation.trim(),
        nom: form.nom.trim() || null,
        ordre: form.ordre === '' ? null : Number(form.ordre),
        etat: form.etat === '' ? null : Number(form.etat),
        dateDebut: form.dateDebut || null,
        dateFin: form.dateFin || null,
        dateDebutIntervention: form.dateDebutIntervention || null,
        dateFinIntervention: form.dateFinIntervention || null,
        intervenantId: form.intervenantId === '' ? null : Number(form.intervenantId),
        sousTraitantId: form.sousTraitantId === '' ? null : Number(form.sousTraitantId),
        // prestataireArticlesId: !avecArticle || form.prestataireArticlesId === '' ? null : Number(form.prestataireArticlesId),
        // qte: !avecArticle || form.qte === '' ? null : Number(form.qte),
        prestataireArticlesId: pieces[0]?.prestataireArticlesId ?? null,
        qte: pieces[0]?.qte ?? null,
        pieces,
      };

      const idModifie = editingId;
      if (idModifie) {
        await bonMaintenanceTacheService.update(idModifie, payload);
      } else {
        await bonMaintenanceTacheService.create(payload);
      }
      resetForm();
      await load();
      if (idModifie) setSelectedId(idModifie);
    } catch (err) {
      console.error(err);
      const message = err?.response?.data?.message;
      alert(message || (editingId ? 'Échec de la modification de la tâche.' : "Échec de l'ajout de la tâche."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id) => {
    setConfirmModal({
      show: true,
      title: t("Supprimer la tâche"),
      message: t("Supprimer cette tâche ? Cette action est irréversible."),
      onConfirm: async () => {
        closeConfirmModal();
        try {
          await bonMaintenanceTacheService.remove(id);
          setTaches((prev) => prev.filter((tache) => tache.id !== id));
          setSelectedId(null);
        } catch (err) {
          console.error(err);
          alert(t("Échec de la suppression."));
        }
      },
    });
  };

  const findIntervenant = (id) => intervenants.find((i) => String(i.id) === String(id));
  const nomResponsable = (tache) => (tache.intervenantId == null ? null
    : nomIntervenantAffiche(findIntervenant(tache.intervenantId)) || tache.intervenantNom || t('Intervenant retiré du bon'));

  // const personnesDuBon = intervenants.filter((i) => i.sousTraitantId == null);
  // const tacheOuverte = (tache) => ![4, 10].includes(Number(tache.etat));
  // const tachesSansResponsable = taches.filter((tache) => tacheOuverte(tache) && tache.intervenantId == null && tache.sousTraitantId == null);

  // const repartirTaches = async () => {
  //   if (!personnesDuBon.length || !tachesSansResponsable.length) return;
  //   setRepartition(true);
  //   setMessageGamme(null);
  //   const charge = new Map(personnesDuBon.map((i) => [String(i.id), 0]));
  //   taches.forEach((tache) => {
  //     if (tacheOuverte(tache) && charge.has(String(tache.intervenantId))) charge.set(String(tache.intervenantId), charge.get(String(tache.intervenantId)) + 1);
  //   });
  //   const aRepartir = [...tachesSansResponsable].sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0));
  //   let ok = 0;
  //   let echecs = 0;
  //   for (const tache of aRepartir) {
  //     const [id, n] = [...charge.entries()].sort((a, b) => a[1] - b[1])[0];
  //     try {
  //       await bonMaintenanceTacheService.update(tache.id, {
  //         bonMaintenanceId,
  //         designation: tache.designation,
  //         nom: tache.nom ?? null,
  //         ordre: tache.ordre ?? null,
  //         etat: tache.etat ?? null,
  //         dateDebut: tache.dateDebut ?? null,
  //         dateFin: tache.dateFin ?? null,
  //         dateDebutIntervention: tache.dateDebutIntervention ?? null,
  //         dateFinIntervention: tache.dateFinIntervention ?? null,
  //         intervenantId: Number(id),
  //         sousTraitantId: null,
  //         prestataireArticlesId: tache.prestataireArticlesId ?? null,
  //         qte: tache.qte ?? null,
  //       });
  //       charge.set(id, n + 1);
  //       ok += 1;
  //     } catch (err) {
  //       console.error(err);
  //       echecs += 1;
  //     }
  //   }
  //   await load();
  //   setRepartition(false);
  //   setMessageGamme([
  //     ok ? t('{n} tâche(s) répartie(s) entre {p} intervenant(s).', { n: ok, p: personnesDuBon.length }) : null,
  //     echecs ? t('{n} tâche(s) refusée(s).', { n: echecs }) : null,
  //   ].filter(Boolean).join(' '));
  // };
  const findArticle = (id) => articles.find((a) => String(a.id) === String(id));
  const libelleSousTraitant = (tache) => {
    if (tache.sousTraitant?.raisonSociale) return tache.sousTraitant.raisonSociale;
    if (tache.sousTraitantId == null) return null;
    return prestataires.find((p) => String(p.id) === String(tache.sousTraitantId))?.raisonSociale || `#${tache.sousTraitantId}`;
  };

  const modal = (
    <ConfirmModal
      show={confirmModal.show}
      onClose={closeConfirmModal}
      onConfirm={confirmModal.onConfirm}
      type="danger"
      title={confirmModal.title}
      message={confirmModal.message}
      confirmText={t("Supprimer")}
    />
  );

  const selected = taches.find((tache) => tache.id === selectedId);
  const detailJsx = selected ? (() => {
    const tache = selected;
    // const article = findArticle(tache.prestataireArticlesId);

    return (
      <>
        <BmdDetailView
          onBack={() => setSelectedId(null)}
          backLabel={t("Retour aux tâches")}
          icon={ClipboardList}
          surtitre={tache.ordre != null ? t('Tâche n° {n}', { n: tache.ordre }) : t('Tâche #{id}', { id: tache.id })}
          title={tache.designation}
          badges={tache.etat != null && (
            <Pill tone={TACHE_ETAT_TONE[tache.etat]}>{TACHE_ETAT_LABELS[tache.etat] || t('État {n}', { n: tache.etat })}</Pill>
          )}
          onEdit={() => startEdit(tache)}
          onDelete={Number(tache.etat) !== 4 ? () => handleDelete(tache.id) : undefined}
          infos={[
            { label: t("Désignation"), value: tache.designation },
            // { label: t("Nom"), value: tache.nom },
            { label: t("Ordre"), value: tache.ordre },
            { label: t("État"), value: tache.etat != null ? (TACHE_ETAT_LABELS[tache.etat] || tache.etat) : null },
            { label: t("Intervenant"), value: nomResponsable(tache) },
            { label: t("Sous-traitant"), value: libelleSousTraitant(tache) },
            { label: t("Temps passé"), value: <TempsPasse objet={tache} etatEnCours={TACHE_EN_COURS} maintenant={maintenantT} /> },
          ]}
          sections={[
            // {
            //   key: 'planification',
            //   label: t("Planification"),
            //   icon: Calendar,
            //   content: (
            //     <BmdFieldGrid
            //       fields={[
            //         { label: t("Début prévu"), value: formatDateTime(tache.dateDebut) },
            //         { label: t("Fin prévue"), value: formatDateTime(tache.dateFin) },
            //         { label: t("Durée prévue"), value: dureeEntre(tache.dateDebut, tache.dateFin) },
            //       ]}
            //     />
            //   ),
            // },
            {
              key: 'intervention',
              label: t("Intervention réelle"),
              icon: Activity,
              content: (tache.dateDebutIntervention || tache.dateFinIntervention) ? (
                <BmdFieldGrid
                  fields={[
                    { label: t("Début d'intervention"), value: formatDateTime(tache.dateDebutIntervention) },
                    { label: t("Fin d'intervention"), value: formatDateTime(tache.dateFinIntervention) },
                    { label: t("Durée réelle"), value: dureeEntre(tache.dateDebutIntervention, tache.dateFinIntervention) },
                    { label: t("Temps passé (pauses déduites)"), value: <TempsPasse objet={tache} etatEnCours={TACHE_EN_COURS} maintenant={maintenantT} /> },
                  ]}
                />
              ) : (
                <TexteOuVide vide="Intervention pas encore démarrée." />
              ),
            },
            !sansDepot && tache.prestataireArticlesId != null && {
              key: 'article',
              label: t("Article"),
              icon: Package,
              content: tache.prestataireArticlesId != null ? (
                <>
                  {/* <BmdFieldGrid
                    fields={[
                      { label: t("Article"), value: article?.designation || t('Article #{id}', { id: tache.prestataireArticlesId }) },
                      { label: t("Code"), value: article?.code },
                      { label: t("Quantité"), value: tache.qte },
                    ]}
                  /> */}
                  {piecesDe(tache).map((p, i) => {
                    const a = findArticle(p.prestataireArticlesId);
                    return (
                      <BmdFieldGrid
                        key={`${p.prestataireArticlesId}-${i}`}
                        fields={[
                          { label: t("Article"), value: a?.designation || t('Article #{id}', { id: p.prestataireArticlesId }) },
                          { label: t("Code"), value: a?.code },
                          { label: t("Quantité"), value: p.qte },
                          p.documentsValides?.length > 0 && { label: t("Validé"), value: <PastillesValidees documents={p.documentsValides} unite={a?.uniteStock} /> },
                        ].filter(Boolean)}
                      />
                    );
                  })}
                </>
              ) : (
                <TexteOuVide vide="Aucun article lié à cette tâche." />
              ),
            },
          ].filter(Boolean)}
        />
      </>
    );
  })() : null;


  const tachesTriees = [...taches].sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0));

  const colonnes = [
    // { key: 'ordre', label: t("N°"), width: 56, render: (tache) => tache.ordre },
    {
      key: 'designation',
      label: t("Désignation"),
      render: (tache) => (
        <>
          <span className="bmd-cell-main">{tache.designation}</span>
          {/* {tache.nom && <span className="bmd-cell-sub">{tache.nom}</span>} */}
        </>
      ),
    },
    {
      key: 'etat',
      label: t("État"),
      render: (tache) => (tache.etat != null ? <Pill tone={TACHE_ETAT_TONE[tache.etat]}>{TACHE_ETAT_LABELS[tache.etat] || tache.etat}</Pill> : null),
    },
    {
      key: 'temps',
      label: t("Temps passé"),
      render: (tache) => <TempsPasse objet={tache} etatEnCours={TACHE_EN_COURS} maintenant={maintenantT} vide={null} />,
    },
    // {
    //   key: 'planifie',
    //   label: t("Planifié"),
    //   // render: (tache) => ((tache.dateDebut || tache.dateFin)
    //   //   ? <span className="bmd-cell-nowrap">{formatDateTime(tache.dateDebut)} → {formatDateTime(tache.dateFin)}</span>
    //   //   : null),
    //   render: (tache) => {
    //     const texte = periodePlanifiee(tache.dateDebut, tache.dateFin);
    //     return texte ? <span className="bmd-cell-nowrap">{texte}</span> : null;
    //   },
    // },
    {
      key: 'periode',
      label: t("Période"),
      render: (tache) => {
        const texte = periodePlanifiee(tache.dateDebutIntervention, tache.dateFinIntervention);
        return texte ? <span className="bmd-cell-nowrap">{texte}</span> : null;
      },
    },
    {
      key: 'intervenant',
      label: t("Intervenant"),
      render: (tache) => nomResponsable(tache),
    },
    !sansDepot && {
      key: 'article',
      label: t("Article"),
      render: (tache) => (piecesDe(tache).length ? (
        <span className="cha-article-liste">
          {piecesDe(tache).map((p, i) => (
            <span key={`${p.prestataireArticlesId}-${i}`} className="cha-article-liste__ligne">
              <span>{`${findArticle(p.prestataireArticlesId)?.designation || `#${p.prestataireArticlesId}`}${p.qte != null ? ` (×${p.qte})` : ''}`}</span>
              <PastillesValidees documents={p.documentsValides} unite={findArticle(p.prestataireArticlesId)?.uniteStock} />
            </span>
          ))}
        </span>
      ) : null),
    },
  ].filter(Boolean);

  return (
    <div>
      <PanelHeader
        titre={t("Tâches")}
        sansTitre
        count={taches.length}
        extra={tempsTotalTaches && (
          <span className="bmd-panel-cout-total bmd-temps-total" title={t("Somme du temps passé sur toutes les tâches")}>
            {t("Temps passé :")} {formatTemps(tempsTotalTaches.secondes)}
          </span>
        )}
        showForm={showForm}
        onToggle={() => (showForm ? resetForm() : (blocageAvantTaches ? setMessageGamme(blocageAvantTaches) : ouvrirNouvelle()))}
        labelAjout="Ajouter une tâche"
        barreActions={<BarreActionsLigne ligne={tachesTriees.find((x) => x.id === ligneChoisieId)} onVoir={(tache) => setSelectedId(tache.id)} onModifier={startEdit}
          onSupprimer={(l) => { setLigneChoisieId(null); handleDelete(l.id); }}
          peutSupprimer={(() => { const l = tachesTriees.find((x) => x.id === ligneChoisieId); return !l || ((l) => Number(l.etat) !== 4)(l); })()} />}
        actions={(
          <>
            {/* <button type="button" className="bmd-add-btn bmd-add-btn--clair" onClick={repartirTaches}
              disabled={repartition || !personnesDuBon.length || !tachesSansResponsable.length}
              title={!personnesDuBon.length ? t('Ajoutez d’abord des intervenants au bon')
                : !tachesSansResponsable.length ? t('Toutes les tâches ont déjà un responsable')
                  : t('Affecte les tâches sans responsable aux intervenants du bon, en équilibrant la charge')}>
              {repartition ? <Loader2 size={16} className="bmr-tourne" /> : <Sparkles size={16} />} {t('Répartir automatiquement')}
            </button> */}
            <button type="button" className="bmd-add-btn bmd-add-btn--clair" disabled={Boolean(blocageAvantTaches)} title={blocageAvantTaches || undefined}
              onClick={() => { setMessageGamme(null); setChoixGamme(true); }}>
              <ListOrdered size={16} /> {t('Appliquer une gamme')}
            </button>
          </>
        )}
      />
      {blocageAvantTaches && !showForm && messageGamme !== blocageAvantTaches && <p className="bmd-gamme-message" role="status">{blocageAvantTaches}</p>}
      {messageGamme && <p className="bmd-gamme-message" role="status">{messageGamme}</p>}
      <ChoixGamme ouvert={choixGamme} bonMaintenanceId={bonMaintenanceId} onFermer={() => setChoixGamme(false)}
        onApplique={async (g, n) => {
          const avant = new Set(taches.map((x) => String(x.id)));
          setChoixGamme(false);
          setMessageGamme(t('Gamme {code} appliquée : {n}', { code: `${g.code} v${g.version}`, n: tp('tâche ajoutée', n) }));
          await load();
          try {
            const apres = await bonMaintenanceTacheService.getByBonMaintenance(bonMaintenanceId);
            const nouvelles = (apres ?? []).filter((x) => !avant.has(String(x.id)));
            if (nouvelles.length) setTachesGamme(nouvelles);
          } catch (err) {
            console.error('[GMAO gamme] Tâches ajoutées :', err);
          }
        }} />
      <AffecterTachesGamme key={tachesGamme.map((x) => x.id).join('-')} ouvert={tachesGamme.length > 0} bonMaintenanceId={bonMaintenanceId} taches={tachesGamme} intervenants={intervenants}
        onFermer={() => setTachesGamme([])}
        onEnregistre={async (ok) => {
          if (ok) setTachesGamme([]);
          await load();
        }} />

      {/* <Modale ouvert={showForm} onFermer={resetForm} taille="lg" className="bmd-modale-sous" icone={ClipboardList}
        titre={editingId ? t("Modifier : tâche") : t("Ajouter : tâche")}> */}
      {showForm && (
      <div className="bmd-tache-page">
        <BmfFormulaire
          // titre={editingId ? t("Modifier la tâche") : t("Nouvelle tâche")}
          intro={t("Une tâche, c'est un travail précis à faire sur l'équipement.")}
          onSubmit={handleSubmit}
        >
          <EquipementDuBon id={defaultLotArticleImmobilistationId} />
          <BmfEtape numero={1} titre={t("La tâche")}>
            {!editingId && (
              <BmfChamp label={t("Assistant")} large>
                <AssistantTaches
                  key={taches.length}
                  bonMaintenanceId={bonMaintenanceId}
                  articles={articles}
                  sansArticle={sansDepot}
                  utilisee={form.designation}
                  onUtiliser={(s) => setForm((f) => ({
                    ...f,
                    designation: s.designation,
                    // nom: f.nom || s.nom || '',
                    ...(!sansDepot && s.prestataireArticlesId
                      ? {
                        besoinArticle: 'true',
                        prestataireArticlesId: String(s.prestataireArticlesId),
                        qte: s.qte != null ? String(s.qte) : f.qte,
                        pieces: f.pieces.some((p) => String(p.prestataireArticlesId) === String(s.prestataireArticlesId))
                          ? f.pieces
                          : [...f.pieces, { prestataireArticlesId: String(s.prestataireArticlesId), qte: s.qte != null ? String(s.qte) : '1' }],
                      }
                      : {}),
                  }))}
                />
              </BmfChamp>
            )}
            {/* <BmfChamp label={t("Désignation")} requis large aide={t("Une phrase courte, par exemple « Remplacer le joint de la pompe »")} htmlFor="tache-desig">
              <BmfTexte
                id="tache-desig"
                requis
                autoFocus
                value={form.designation}
                onChange={(v) => setForm({ ...form, designation: v })}
                placeholder={t("Ex. Remplacer le joint de la pompe")}
              />
            </BmfChamp>

            {avecIntervenants && (
            <BmfChamp label={t("Intervenant")} requis aide={t("Seuls les intervenants déjà ajoutés au bon apparaissent")} htmlFor="tache-int"
              alerte={essaiEnvoi && sansResponsable ? t('Choisissez un intervenant ou un sous-traitant.') : undefined}>
              <SearchableSelect
                id="tache-int"
                name="intervenantId"
                value={form.intervenantId}
                onChange={(e) => setForm({ ...form, intervenantId: e.target.value })}
                options={intervenants}
                placeholder={t("Tapez un nom...")}
                emptyMessage={t("Aucun intervenant sur ce bon")}
                allowEmpty
                emptyOptionLabel={t("Aucun")}
                getValue={(i) => i.id}
                getLabel={(i) => nomIntervenantAffiche(i)}
              />
            </BmfChamp>
            )} */}
            <div className={`int-qui ${avecIntervenants ? '' : 'is-seul'}`}>
              <BmfChamp label={t("Désignation")} requis aide={t("Une phrase courte, par exemple « Remplacer le joint de la pompe »")} htmlFor="tache-desig">
                <BmfTexte
                  id="tache-desig"
                  requis
                  autoFocus
                  value={form.designation}
                  onChange={(v) => setForm({ ...form, designation: v })}
                  placeholder={t("Ex. Remplacer le joint de la pompe")}
                />
              </BmfChamp>

              {avecIntervenants && (
              <BmfChamp label={t("Intervenant")} requis aide={t("Seuls les intervenants déjà ajoutés au bon apparaissent")} htmlFor="tache-int"
                alerte={essaiEnvoi && sansResponsable ? t('Choisissez un intervenant ou un sous-traitant.') : undefined}>
                <SearchableSelect
                  id="tache-int"
                  name="intervenantId"
                  value={form.intervenantId}
                  onChange={(e) => setForm({ ...form, intervenantId: e.target.value })}
                  options={intervenants}
                  placeholder={t("Tapez un nom...")}
                  emptyMessage={t("Aucun intervenant sur ce bon")}
                  allowEmpty
                  emptyOptionLabel={t("Aucun")}
                  getValue={(i) => i.id}
                  getLabel={(i) => nomIntervenantAffiche(i)}
                />
              </BmfChamp>
              )}
            </div>

            {/* <BmfChamp label={t("Précision")} aide={t("Un nom court ou une référence interne")} htmlFor="tache-nom">
              <BmfTexte id="tache-nom" value={form.nom} onChange={(v) => setForm({ ...form, nom: v })} />
            </BmfChamp> */}

            {/* <BmfChamp label={t("Ordre")} aide={t("Pour ranger les tâches : 1 se fait en premier")} htmlFor="tache-ordre">
              <BmfNombre id="tache-ordre" value={form.ordre} onChange={(v) => setForm({ ...form, ordre: v })} step="1" min="0" placeholder={t("Ex. 1")} />
            </BmfChamp> */}

            {editingId && (
              <BmfChamp label={t("État de la tâche")} large>
                <BmfChoix
                  nom={t("État de la tâche")}
                  effacable={false}
                  value={form.etat}
                  onChange={(v) => setForm({
                    ...form,
                    etat: v,
                    ...(String(v) === '4' && !form.dateFinIntervention ? { dateFinIntervention: maintenantLocal() } : {}),
                  })}
                  options={Object.entries(TACHE_ETAT_LABELS).map(([val, label]) => ({
                    value: val, label, ton: { 1: 'info', 2: 'now', 3: 'brand', 4: 'ok', 10: 'calme' }[val],
                  }))}
                />
              </BmfChamp>
            )}
          </BmfEtape>

          <BmfEtape numero={2} titre={t("Quand ?")} aide={t("Ce qui est prévu, puis ce qui s'est vraiment passé")}>
            {/* <BmfChamp label={t("Début prévu")} htmlFor="tache-d1">
              <BmfDate id="tache-d1" value={form.dateDebut} onChange={(v) => setForm({ ...form, dateDebut: v })} />
            </BmfChamp>
            <BmfChamp label={t("Fin prévue")} htmlFor="tache-f1" alerte={finAvantDebut(form.dateDebut, form.dateFin) ? t('La fin prévue est avant le début prévu.') : undefined}>
              <BmfDate id="tache-f1" value={form.dateFin} onChange={(v) => setForm({ ...form, dateFin: v })} />
            </BmfChamp>
            <BmfChamp label={t("Début réel")} aide={t("Quand le travail a vraiment commencé")} htmlFor="tache-d2">
              <BmfDate id="tache-d2" value={form.dateDebutIntervention} onChange={(v) => setForm({ ...form, dateDebutIntervention: v })} />
            </BmfChamp>
            <BmfChamp label={t("Fin réelle")} aide={t("Quand le travail a vraiment fini")} htmlFor="tache-f2" alerte={finAvantDebut(form.dateDebutIntervention, form.dateFinIntervention) ? t('La fin réelle est avant le début réel.') : undefined}>
              <BmfDate id="tache-f2" value={form.dateFinIntervention} onChange={(v) => setForm({ ...form, dateFinIntervention: v })} />
            </BmfChamp> */}
            <div className="int-qui">
              <BmfChamp label={t("Date début")} htmlFor="tache-d2">
                <BmfDate id="tache-d2" value={form.dateDebutIntervention} onChange={(v) => setForm({ ...form, dateDebutIntervention: v })} />
              </BmfChamp>
              <BmfChamp label={t("Date fin")} htmlFor="tache-f2" alerte={finAvantDebut(form.dateDebutIntervention, form.dateFinIntervention) ? t('La date de fin est avant la date de début.') : undefined}>
                <BmfDate id="tache-f2" value={form.dateFinIntervention} onChange={(v) => setForm({ ...form, dateFinIntervention: v })} />
              </BmfChamp>
            </div>
          </BmfEtape>

          <BmfEtape numero={3} titre={sansDepot ? t("Qui ?") : t("Qui, et avec quoi ?")}>
            {/* {avecIntervenants && (
            <BmfChamp label={t("Intervenant")} requis aide={t("Seuls les intervenants déjà ajoutés au bon apparaissent")} htmlFor="tache-int"
              alerte={essaiEnvoi && sansResponsable ? t('Choisissez un intervenant ou un sous-traitant.') : undefined}>
              <SearchableSelect
                id="tache-int"
                name="intervenantId"
                value={form.intervenantId}
                onChange={(e) => setForm({ ...form, intervenantId: e.target.value })}
                options={intervenants}
                placeholder={t("Tapez un nom...")}
                emptyMessage={t("Aucun intervenant sur ce bon")}
                allowEmpty
                emptyOptionLabel={t("Aucun")}
                getValue={(i) => i.id}
                getLabel={(i) => nomIntervenantAffiche(i)}
              />
            </BmfChamp>
            )} */}

            {sousTraitantsDuBon.length > 0 && (
              <BmfChamp label={t("Sous-traitant")} requis htmlFor="tache-st">
                <SearchableSelect
                  id="tache-st"
                  name="sousTraitantId"
                  value={form.sousTraitantId}
                  onChange={(e) => setForm({ ...form, sousTraitantId: e.target.value })}
                  options={sousTraitantsDuBon}
                  placeholder={sousTraitantsDuBon.length ? t("Tapez un nom...") : t("Aucun sous-traitant sur ce bon")}
                  emptyMessage={t("Ajoutez d'abord le sous-traitant dans l'onglet « Intervenants »")}
                  allowEmpty
                  emptyOptionLabel={t("Aucun")}
                  getValue={(p) => p.id}
                  getLabel={(p) => p.raisonSociale || `${p.nom ?? ''} ${p.prenom ?? ''}`.trim() || `#${p.id}`}
                />
              </BmfChamp>
            )}

            {/* {!sansDepot && !avecVerrou && (
            <BmfChamp label={t("Besoin d'un article ?")} large>
              <BmfChoix
                nom={t("Besoin d'un article ?")}
                effacable={false}
                value={form.besoinArticle}
                onChange={(v) => setForm({ ...form, besoinArticle: v, ...(v === 'true' ? {} : { prestataireArticlesId: '', qte: '', pieces: [] }) })}
                options={[{ value: 'false', label: t('Non'), ton: 'calme' }, { value: 'true', label: t('Oui'), ton: 'brand' }]}
              />
            </BmfChamp>
            )} */}
            {!sansDepot && (!avecVerrou || diagRestant) && (
            <div className="int-qui">
              {!avecVerrou && (
              <BmfChamp label={t("Besoin d'un article ?")}>
                <div className="bmf-bascule" role="radiogroup" aria-label={t("Besoin d'un article ?")}>
                  {[{ value: 'false', label: t('Non') }, { value: 'true', label: t('Oui'), icon: Package }].map((o) => {
                    const actif = form.besoinArticle === o.value;
                    const Icone = o.icon;
                    return (
                      <button key={o.value} type="button" role="radio" aria-checked={actif} className={actif ? 'is-actif' : ''}
                        onClick={() => setForm({ ...form, besoinArticle: o.value, ...(o.value === 'true' ? {} : { prestataireArticlesId: '', qte: '', pieces: [] }) })}>
                        {Icone && <Icone size={14} aria-hidden="true" />} {o.label}
                      </button>
                    );
                  })}
                </div>
              </BmfChamp>
              )}
              {diagRestant && (
              <BmfChamp label={t("Articles du diagnostic")}>
                <button type="button" className="ptc-reprendre tch-reprendre" onClick={reprendreArticlesDiagnostic}>
                  <Stethoscope size={15} /> {t('Reprendre les articles du diagnostic ({n})', { n: articlesDiagnostic.length })}
                </button>
              </BmfChamp>
              )}
            </div>
            )}
            {/* {!sansDepot && form.besoinArticle === 'true' && (<>
            <BmfChamp label={t("Article utilisé")} htmlFor="tache-article">
              <SearchableSelect
                id="tache-article"
                name="prestataireArticlesId"
                value={form.prestataireArticlesId}
                onChange={(e) => setForm({ ...form, prestataireArticlesId: e.target.value })}
                options={articles}
                placeholder={t("Tapez un nom ou un code...")}
                emptyMessage={t("Aucun article ne correspond")}
                allowEmpty
                emptyOptionLabel={t("Aucun")}
                getValue={(a) => a.id}
                getLabel={(a) => a.designation || `#${a.id}`}
                getOptionHint={(a) => (a.code ? t('Code {code}', { code: a.code }) : null)}
              />
              {form.prestataireArticlesId && (
                <BmfStock verification={checkingTacheQte} quantite={tacheQteDisponible} demande={form.qte} />
              )}
            </BmfChamp>

            <BmfChamp label={t("Quantité")} htmlFor="tache-qte">
              <BmfNombre
                id="tache-qte"
                value={form.qte}
                onChange={(v) => setForm({ ...form, qte: v })}
                min="0"
                placeholder={t("Ex. 1")}
                onBlur={() => warnIfQuantiteInvalide(articles, form.prestataireArticlesId, form.qte, 'quantité')}
              />
            </BmfChamp>
            </>)} */}
            {/* {!sansDepot && articlesDiagnostic.length > 0
              && articlesDiagnostic.some((a) => !(form.pieces || []).some((p) => String(p.prestataireArticlesId) === a.prestataireArticlesId)) && (
            <BmfChamp label={t("Articles du diagnostic")} large aide={t("Articles prévus lors du diagnostic de ce bon.")}>
              <button type="button" className="ptc-reprendre" onClick={reprendreArticlesDiagnostic}>
                <Stethoscope size={15} /> {t('Reprendre les articles du diagnostic ({n})', { n: articlesDiagnostic.length })}
              </button>
            </BmfChamp>
            )} */}
            {!sansDepot && form.besoinArticle === 'true' && (
            <BmfChamp label={t("Pièces utilisées")} large>
              <PiecesTacheChamp
                pieces={form.pieces}
                articles={articles}
                articlesConnus={articlesConnus}
                bonId={bonMaintenanceId}
                verrous={verrous}
                onChange={(pieces, article) => {
                  if (article) setArticlesConnus((m) => ({ ...m, [String(article.id)]: article }));
                  setForm((f) => ({ ...f, pieces }));
                }}
              />
            </BmfChamp>
            )}
          </BmfEtape>

          <BmfActions
            enregistrement={saving}
            label={editingId ? t("Enregistrer les modifications") : t("Ajouter la tâche")}
            onAnnuler={resetForm}
          />
        </BmfFormulaire>
      </div>
      )}
      {/* </Modale> */}

      {!showForm && (
      <BmdDataTable
        // onDeleteRow={(ligne) => handleDelete(ligne.id)}
        selection={ligneChoisieId}
        onSelection={setLigneChoisieId}
        // peutSupprimerLigne={(ligne) => Number(ligne.etat) !== 4}
        columns={colonnes}
        rows={tachesTriees}
        loading={loading}
        getRowClassName={(tache) => (manqueTache(tache) ? 'bmd-ligne-manque' : '')}
        getRowTitle={(tache) => manqueTache(tache)}
        onRowClick={(tache) => setSelectedId(tache.id)}
        emptyMessage={t("Aucune tâche pour l'instant.")}
        searchPlaceholder={t("Filtrer par désignation, intervenant...")}
        getSearchText={(tache) => [tache.designation, tache.nom, nomResponsable(tache)].join(' ')}
      />
      )}
      <Modale ouvert={!!selected} onFermer={() => setSelectedId(null)} taille="lg" className="bmd-modale-sous bmd-modale-detail"
        icone={ClipboardList} titre={t("Détail : tâche")}>
        {detailJsx}
      </Modale>
      {modal}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { FileCheck, Building2, FileText, CheckCircle, XCircle, ShieldCheck } from 'lucide-react';
import {
  BmfFormulaire,
  BmfEtape,
  BmfChamp,
  // BmfChoix,
  BmfTexte,
  BmfActions,
  BmdDataTable,
  BmdDetailView,
  BmdFieldGrid,
  Pill,
  TexteOuVide,
  SearchableSelect,
  // TYPE_CONTROLE_OPTIONS,
  formatDateTime,
  nomPersonnel,
  useConfirmModal,
  PanelHeader,
  FicheEquipement,
  EquipementDuBon,
  BarreActionsLigne,
} from '../BmdCommun';
import bonMaintenanceControleEquipementService from '../../../../services/bonMaintenanceControleEquipementService';
import bonMaintenanceIntervenantService from '../../../../services/bonMaintenanceIntervenantService';
import { techniciensDuBon } from '../techniciensDuBon';
import authService from '../../../../services/Authservice';
import { commePage, obtenirEquipements, obtenirPersonnelsMaintenance } from '../../../../store/referentiels';
import ConfirmModal from '../../../ui/modals/ConfirmModal';
import { equipementsAvec } from '../equipementsComplets';
import { t } from '../../../../i18n';
import { Modale } from '../../../commun';
// import EditeurRiche from '../EditeurRiche';
// import { echapperHtml, htmlUtile, nettoyerHtml } from '../editeurHtml';
import ChampObservations, { ValeurObservations } from '../ObservationsRiches';
import { observationsAEnvoyer } from '../observationsHtml';

// const estHtml = (v) => /<[a-z][\s\S]*>/i.test(v || '');
// const versHtml = (v) => (!v ? '' : estHtml(v) ? v : echapperHtml(v).split('\n').map((l) => `<p>${l || '<br>'}</p>`).join(''));
// const observationsAffichees = (v) => (!v ? null : estHtml(v)
//   ? <div className="bmd-texte-riche" dangerouslySetInnerHTML={{ __html: nettoyerHtml(v) }} />
//   : v);
const emptyControleForm = {
  personnelId: '', nomLibre: '', typeControle: '', resultat: '', valeurMesuree: '', valeurAttendue: '',
  conforme: '', observations: '', lotArticleImmobilistationId: '',
};

const NOM_LIBRE = '__nom';

const normaliserNom = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).sort().join(' ');

function utilisateurConnecte() {
  const u = authService.getCurrentUser() || {};
  return { id: u.userId ?? null, nom: u.userNom || [u.prenom, u.nom].filter(Boolean).join(' ') || u.login || '', login: u.login || '' };
}

function personnelDeUtilisateur(personnels) {
  const moi = utilisateurConnecte();
  const cles = [moi.nom, moi.login].map(normaliserNom).filter(Boolean);
  return personnels.find((p) => cles.includes(normaliserNom(`${p.nom || ''} ${p.prenom || ''}`))) || null;
}

const pillConformite = (conforme) => {
  if (conforme === true) return <Pill tone="green">{t("Conforme")}</Pill>;
  if (conforme === false) return <Pill tone="red">{t("Non conforme")}</Pill>;
  return <Pill tone="slate">{t("Non renseigné")}</Pill>;
};

export function ControleEquipementTab({ bonMaintenanceId, defaultLotArticleImmobilistationId, autoOpenForm = false }) {
  const [controles, setControles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [personnels, setPersonnels] = useState([]);
  const [immobilisations, setImmobilisations] = useState([]);
  const [form, setForm] = useState(emptyControleForm);
  // const [obsInitiale, setObsInitiale] = useState('');
  // const [lastPersonnelId, setLastPersonnelId] = useState('');
  const [intervenantsBon, setIntervenantsBon] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [ligneChoisieId, setLigneChoisieId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [erreurs, setErreurs] = useState({});
  const { confirmModal, setConfirmModal, close: closeConfirmModal } = useConfirmModal();

  const controleurParDefaut = () => {
    const p = personnelDeUtilisateur(personnels);
    if (p) return { personnelId: String(p.id), nomLibre: '' };
    const moi = utilisateurConnecte();
    return moi.nom ? { personnelId: NOM_LIBRE, nomLibre: moi.nom } : { personnelId: '', nomLibre: '' };
  };

  const openForm = () => {
    setForm({
      ...emptyControleForm,
      lotArticleImmobilistationId: defaultLotArticleImmobilistationId != null ? String(defaultLotArticleImmobilistationId) : '',
      // personnelId: lastPersonnelId,
      // personnelId: lastPersonnelId || (dernierTechnicien(intervenantsBon)?.personnelId != null ? String(dernierTechnicien(intervenantsBon).personnelId) : ''),
      ...controleurParDefaut(),
    });
    // setObsInitiale('');
    setEditingId(null);
    setErreurs({});
    setShowForm(true);
  };

  const fermerForm = () => {
    setShowForm(false);
    setEditingId(null);
    setErreurs({});
  };

  const startEdit = (c) => {
    setForm({
      // personnelId: c.personnelId ?? '',
      personnelId: c.personnelId != null ? String(c.personnelId) : (c.personnelNom ? NOM_LIBRE : ''),
      nomLibre: c.personnelId == null ? (c.personnelNom || '') : '',
      typeControle: c.typeControle || '',
      resultat: c.resultat || '',
      valeurMesuree: c.valeurMesuree ?? '',
      valeurAttendue: c.valeurAttendue ?? '',
      conforme: c.conforme == null ? '' : String(c.conforme),
      observations: c.observations || '',
      lotArticleImmobilistationId: c.lotArticleImmobilistationId != null ? String(c.lotArticleImmobilistationId) : '',
    });
    // setObsInitiale(versHtml(c.observations));
    setEditingId(c.id);
    setSelectedId(null);
    setErreurs({});
    setShowForm(true);
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await bonMaintenanceControleEquipementService.getByBonMaintenance(bonMaintenanceId);
      setControles(data ?? []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [bonMaintenanceId]);

  useEffect(() => {
    let annule = false;
    bonMaintenanceIntervenantService.getByBonMaintenance(bonMaintenanceId)
      .then((l) => {
        if (annule) return;
        const liste = Array.isArray(l) ? l : (l?.content ?? []);
        setIntervenantsBon(liste);
        // const dernier = dernierTechnicien(liste);
        // if (dernier) {
        //   setForm((f) => (f.personnelId === '' && f.typeControle === '' && f.resultat === '' && f.conforme === ''
        //     ? { ...f, personnelId: String(dernier.personnelId) } : f));
        // }
      })
      .catch(() => {});
    return () => { annule = true; };
  }, [bonMaintenanceId]);

  const idsDuBon = new Set(techniciensDuBon(intervenantsBon).filter((x) => x.personnelId != null).map((x) => String(x.personnelId)));
  const personnelsTries = [
    ...personnels.filter((p) => idsDuBon.has(String(p.id))),
    ...personnels.filter((p) => !idsDuBon.has(String(p.id))),
  ];
  const moiConnecte = utilisateurConnecte();
  const idMoi = personnelDeUtilisateur(personnels)?.id;
  const optionsControleur = form.nomLibre
    ? [{ id: NOM_LIBRE, nom: form.nomLibre, prenom: '' }, ...personnelsTries]
    : personnelsTries;
  const indiceControleur = (p) => {
    if (p.id === NOM_LIBRE) return form.nomLibre === moiConnecte.nom ? t('Vous (utilisateur connecté)') : null;
    if (idMoi != null && String(p.id) === String(idMoi)) return t('Vous (utilisateur connecté)');
    if (idsDuBon.has(String(p.id))) return t('Intervenant du bon');
    return p.matricule ? t('Matricule {m}', { m: p.matricule }) : null;
  };
  useEffect(() => { if (autoOpenForm) openForm(); }, []); 

  useEffect(() => {
    // obtenirPersonnelsMaintenance().then(commePage).then((p) => setPersonnels(p.content ?? [])).catch(console.error);
    obtenirPersonnelsMaintenance().then(commePage).then((p) => {
      const liste = p.content ?? [];
      setPersonnels(liste);
      const lie = personnelDeUtilisateur(liste);
      const moi = utilisateurConnecte();
      setForm((f) => {
        if (f.personnelId === '' && f.typeControle === '' && f.resultat === '' && f.conforme === '' && moi.nom && f !== emptyControleForm) {
          return lie ? { ...f, personnelId: String(lie.id), nomLibre: '' } : { ...f, personnelId: NOM_LIBRE, nomLibre: moi.nom };
        }
        if (lie && f.personnelId === NOM_LIBRE && f.nomLibre === moi.nom) return { ...f, personnelId: String(lie.id), nomLibre: '' };
        return f;
      });
    }).catch(console.error);
    obtenirEquipements()
      .then((l) => equipementsAvec(l, [defaultLotArticleImmobilistationId]))
      .then(setImmobilisations).catch(console.error);
  }, [defaultLotArticleImmobilistationId]);

  const handleAdd = async (e) => {
    e.preventDefault();
    const manque = {
      ...(form.conforme === '' || form.conforme == null ? { conforme: t("Indiquez si l'équipement fonctionne.") } : {}),
      ...(form.personnelId === '' || form.personnelId == null ? { personnel: t('Indiquez le contrôleur.') } : {}),
    };
    setErreurs(manque);
    if (Object.keys(manque).length) return;
    setSaving(true);
    try {
      const personnel = personnels.find((p) => String(p.id) === String(form.personnelId));
      const nomLibre = form.personnelId === NOM_LIBRE;
      const payload = {
        bonMaintenanceId,
        // personnelId: form.personnelId === '' ? null : Number(form.personnelId),
        // personnelNom: personnel ? `${personnel.nom} ${personnel.prenom}` : null,
        personnelId: form.personnelId === '' || nomLibre ? null : Number(form.personnelId),
        personnelNom: nomLibre ? (form.nomLibre || null) : personnel ? `${personnel.nom} ${personnel.prenom}` : null,
        typeControle: form.typeControle || null,
        resultat: form.resultat.trim() || null,
        valeurMesuree: form.valeurMesuree === '' ? null : Number(form.valeurMesuree),
        valeurAttendue: form.valeurAttendue === '' ? null : Number(form.valeurAttendue),
        conforme: form.conforme === '' ? null : form.conforme === 'true',
        // observations: form.observations.trim() || null,
        // observations: htmlUtile(form.observations) || null,
        observations: observationsAEnvoyer(form.observations),
        lotArticleImmobilistationId: defaultLotArticleImmobilistationId ?? (form.lotArticleImmobilistationId === '' ? null : Number(form.lotArticleImmobilistationId)),
      };
      const idModifie = editingId;
      if (idModifie) {
        const existant = controles.find((x) => x.id === idModifie) || {};
        if (!payload.personnelNom && payload.personnelId === existant.personnelId) payload.personnelNom = existant.personnelNom ?? null;
        await bonMaintenanceControleEquipementService.update(idModifie, { ...existant, ...payload });
      } else {
        await bonMaintenanceControleEquipementService.create(payload);
      }
      // setLastPersonnelId(form.personnelId);
      setForm(emptyControleForm);
      fermerForm();
      await load();
      if (idModifie) setSelectedId(idModifie);
    } catch (err) {
      console.error(err);
      alert(err?.response?.data?.message || (editingId ? t("Échec de la modification du contrôle.") : t("Échec de l'ajout du contrôle.")));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id) => {
    setConfirmModal({
      show: true,
      title: t("Supprimer le contrôle"),
      message: t("Supprimer ce contrôle ? Cette action est irréversible."),
      onConfirm: async () => {
        closeConfirmModal();
        try {
          await bonMaintenanceControleEquipementService.remove(id);
          setControles((prev) => prev.filter((c) => c.id !== id));
          setSelectedId(null);
        } catch (err) {
          console.error(err);
          alert(t("Échec de la suppression."));
        }
      },
    });
  };

  const findImmo = (id) => immobilisations.find((i) => String(i.id) === String(id));
  const libelleImmo = (id) => (id == null ? null : (findImmo(id)?.designation || `#${id}`));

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

  const selected = controles.find((c) => c.id === selectedId);
  const detailJsx = selected ? (() => {
    const c = selected;
    let ecart = null;
    if (c.valeurMesuree != null && c.valeurAttendue != null) {
      const diff = Number(c.valeurMesuree) - Number(c.valeurAttendue);
      const pct = Number(c.valeurAttendue) !== 0 ? ` (${((diff / Number(c.valeurAttendue)) * 100).toFixed(1)} %)` : '';
      ecart = `${diff > 0 ? '+' : ''}${diff.toFixed(2)}${pct}`;
    }

    return (
      <>
        <BmdDetailView
          onBack={() => setSelectedId(null)}
          backLabel={t("Retour aux contrôles")}
          icon={FileCheck}
          surtitre={t('Contrôle #{id}', { id: c.id })}
          title={c.typeControle || t("Contrôle équipement")}
          onEdit={() => startEdit(c)}
          badges={pillConformite(c.conforme)}
          onDelete={() => handleDelete(c.id)}
          infos={[
            { label: t("Date du contrôle"), value: formatDateTime(c.dateControle) },
            { label: t("Contrôleur"), value: c.personnelNom },
            { label: t("Type de contrôle"), value: c.typeControle },
            { label: t("Conformité"), value: c.conforme == null ? null : (c.conforme ? 'Conforme' : 'Non conforme') },
            { label: t("Immobilisation"), value: libelleImmo(c.lotArticleImmobilistationId), wide: true },
          ]}
          sections={[
 
            {
              key: 'resultat',
              label: t("Résultat & observations"),
              icon: FileText,
              content: (c.resultat || c.observations) ? (
                <BmdFieldGrid
                  fields={[
                    { label: t("Résultat"), value: c.resultat, wide: true },
                    // { label: t("Observations"), value: c.observations, wide: true },
                    { label: t("Observations"), value: c.observations ? <ValeurObservations texte={c.observations} /> : null, wide: true },
                  ]}
                />
              ) : (
                <TexteOuVide vide="Aucun résultat ni observation." />
              ),
            },
            {
              key: 'equipement',
              label: t("Équipement"),
              icon: Building2,
              content: <FicheEquipement immo={findImmo(c.lotArticleImmobilistationId)} id={c.lotArticleImmobilistationId} />,
            },
          ]}
        />
      </>
    );
  })() : null;


  const colonnes = [
    { key: 'date', label: t("Date"), render: (c) => <span className="bmd-cell-nowrap">{formatDateTime(c.dateControle)}</span> },
    { key: 'type', label: t("Type"), render: (c) => <span className="bmd-cell-main">{c.typeControle || t("Contrôle")}</span> },
    { key: 'controleur', label: t("Contrôleur"), render: (c) => c.personnelNom },
    { key: 'immo', label: t("Immobilisation"), render: (c) => libelleImmo(c.lotArticleImmobilistationId) },
    {
      key: 'mesure',
      label: t('Mesuré / attendu'),
      align: 'right',
      render: (c) => ((c.valeurMesuree != null || c.valeurAttendue != null)
        ? `${c.valeurMesuree ?? '—'} / ${c.valeurAttendue ?? '—'}`
        : null),
    },
    { key: 'conforme', label: t("Conformité"), render: (c) => pillConformite(c.conforme) },
  ];

  return (
    <div>
      <PanelHeader
        titre={t("Contrôles équipement")}
        sansTitre
        count={controles.length}
        showForm={showForm}
        onToggle={() => (showForm ? fermerForm() : openForm())}
        labelAjout="Ajouter un contrôle"
        barreActions={<BarreActionsLigne ligne={controles.find((x) => x.id === ligneChoisieId)} onVoir={(c) => setSelectedId(c.id)} onModifier={startEdit}
          onSupprimer={(l) => { setLigneChoisieId(null); handleDelete(l.id); }} />}
      />

      {/* <Modale ouvert={showForm} onFermer={fermerForm} taille="lg" className="bmd-modale-sous" icone={ShieldCheck}
        titre={editingId ? t("Modifier : contrôle") : t("Ajouter : contrôle")}> */}
      {showForm && (
      <div className="bmd-tache-page">
        <BmfFormulaire
          // titre={editingId ? t("Modifier le contrôle") : t("Nouveau contrôle")}
          intro={t("Testez l'équipement, puis dites simplement s'il fonctionne.")}
          onSubmit={handleAdd}
        >
          <BmfEtape numero={3} titre={t("Qui, et sur quel équipement ?")}>
            {/* <BmfChamp label={t("Contrôleur")} htmlFor="ctrl-tech" requis alerte={erreurs.personnel}> */}
            {/* <BmfChamp label={t("Contrôleur")} aide={idsDuBon.size ? t("Pré-rempli avec le technicien du bon") : undefined} htmlFor="ctrl-tech" requis alerte={erreurs.personnel}> */}
            <div className="int-qui">
              <BmfChamp label={t("Contrôleur")} aide={t("Pré-rempli avec l’utilisateur connecté")} htmlFor="ctrl-tech" requis alerte={erreurs.personnel}>
                <SearchableSelect
                  id="ctrl-tech"
                  name="personnelId"
                  value={form.personnelId}
                  onChange={(e) => { setForm({ ...form, personnelId: e.target.value }); if (erreurs.personnel) setErreurs((x) => ({ ...x, personnel: undefined })); }}
                  // options={personnels}
                  // options={personnelsTries}
                  options={optionsControleur}
                  placeholder={t("Tapez un nom...")}
                  emptyMessage={t("Aucun technicien ne correspond")}
                  allowEmpty
                  emptyOptionLabel={t("Aucun")}
                  getValue={(p) => p.id}
                  getLabel={(p) => nomPersonnel(p)}
                  // getOptionHint={(p) => (p.matricule ? t('Matricule {m}', { m: p.matricule }) : null)}
                  // getOptionHint={(p) => (idsDuBon.has(String(p.id)) ? t('Intervenant du bon') : p.matricule ? t('Matricule {m}', { m: p.matricule }) : null)}
                  getOptionHint={indiceControleur}
                />
              </BmfChamp>
              <BmfChamp label={t("Équipement contrôlé")} aide={t("Repris automatiquement du bon")} htmlFor="ctrl-immo">
                {defaultLotArticleImmobilistationId != null ? (
                  <EquipementDuBon id={defaultLotArticleImmobilistationId} immobilisations={immobilisations} />
                ) : (
                  <SearchableSelect
                    id="ctrl-immo"
                    name="lotArticleImmobilistationId"
                    value={form.lotArticleImmobilistationId}
                    onChange={(e) => setForm({ ...form, lotArticleImmobilistationId: e.target.value })}
                    options={immobilisations}
                    placeholder={t("Tapez un nom...")}
                    emptyMessage={t("Aucun équipement ne correspond")}
                    allowEmpty
                    emptyOptionLabel={t("Aucun")}
                    getValue={(i) => i.id}
                    getLabel={(i) => i.designation || `#${i.id}`}
                  />
                )}
              </BmfChamp>
            </div>
          </BmfEtape>

          {/* <BmfEtape numero={1} titre={t("Le résultat")} aide={t("La réponse la plus importante")}>
            <BmfChamp label={t("Fonctionnement")} large requis alerte={erreurs.conforme}>
              <BmfChoix
                nom={t("Conformité")}
                grand
                value={form.conforme}
                onChange={(v) => { setForm({ ...form, conforme: v }); if (erreurs.conforme) setErreurs((x) => ({ ...x, conforme: undefined })); }}
                options={[
                  { value: 'true', label: t("Fonctionne"), aide: t("L'équipement a passé le test"), icon: CheckCircle, ton: 'ok' },
                  { value: 'false', label: t("Ne fonctionne pas"), aide: t("Une nouvelle réparation sera nécessaire"), icon: XCircle, ton: 'alert' },
                ]}
              />
            </BmfChamp>
          </BmfEtape> */}

          <BmfEtape numero={2} titre={t("Le test réalisé")}>
            {/* <BmfChamp label={t("Type de contrôle")} large>
              <BmfChoix
                nom={t("Type de contrôle")}
                value={form.typeControle}
                onChange={(v) => setForm({ ...form, typeControle: v })}
                options={TYPE_CONTROLE_OPTIONS.map((tache) => ({ value: tache, label: tache }))}
              />
            </BmfChamp> */}
            
            {/* <BmfChamp label={t("Résultat")} large htmlFor="ctrl-res">
              <BmfTexte id="ctrl-res" value={form.resultat} onChange={(v) => setForm({ ...form, resultat: v })} placeholder={t("Ex. débit stable pendant 10 minutes")} />
            </BmfChamp> */}
            <div className="int-qui">
              <BmfChamp label={t("Fonctionnement")} requis alerte={erreurs.conforme}>
                <div className="bmf-bascule ctrl-bascule" role="radiogroup" aria-label={t("Conformité")}>
                  {[
                    { value: 'true', label: t("Fonctionne"), aide: t("L'équipement a passé le test"), icon: CheckCircle, ton: 'ok' },
                    { value: 'false', label: t("Ne fonctionne pas"), aide: t("Une nouvelle réparation sera nécessaire"), icon: XCircle, ton: 'alert' },
                  ].map((o) => {
                    const actif = String(form.conforme) === o.value;
                    const Icone = o.icon;
                    return (
                      <button key={o.value} type="button" role="radio" aria-checked={actif} title={o.aide}
                        className={`ctrl-bascule--${o.ton} ${actif ? 'is-actif' : ''}`}
                        onClick={() => { setForm({ ...form, conforme: o.value }); if (erreurs.conforme) setErreurs((x) => ({ ...x, conforme: undefined })); }}>
                        <Icone size={14} aria-hidden="true" /> {o.label}
                      </button>
                    );
                  })}
                </div>
              </BmfChamp>
              <BmfChamp label={t("Résultat")} htmlFor="ctrl-res">
                <BmfTexte id="ctrl-res" value={form.resultat} onChange={(v) => setForm({ ...form, resultat: v })} placeholder={t("Ex. débit stable pendant 10 minutes")} />
              </BmfChamp>
            </div>
            {/* <BmfChamp label={t("Observations")} large htmlFor="ctrl-obs">
              <BmfTexte id="ctrl-obs" multiligne value={form.observations} onChange={(v) => setForm({ ...form, observations: v })} />
            </BmfChamp> */}
            <BmfChamp label={t("Observations")} large>
              {/* <div className="diag-obs-riche">
                <EditeurRiche key={editingId ?? 'nouveau'} variante="bloc" valeurInitiale={obsInitiale} label={t("Observations")}
                  onModifie={(v) => setForm((f) => ({ ...f, observations: v }))} />
              </div> */}
              <ChampObservations key={editingId ?? 'nouveau'} valeur={form.observations}
                onChange={(v) => setForm((f) => ({ ...f, observations: v }))} />
            </BmfChamp>
          </BmfEtape>

          {/* <BmfEtape numero={3} titre={t("Qui, et sur quel équipement ?")}>
            {/* <BmfChamp label={t("Contrôleur")} htmlFor="ctrl-tech" requis alerte={erreurs.personnel}> * /}
            {/* <BmfChamp label={t("Contrôleur")} aide={idsDuBon.size ? t("Pré-rempli avec le technicien du bon") : undefined} htmlFor="ctrl-tech" requis alerte={erreurs.personnel}> * /}
            <BmfChamp label={t("Contrôleur")} aide={t("Pré-rempli avec l’utilisateur connecté")} htmlFor="ctrl-tech" requis alerte={erreurs.personnel}>
              <SearchableSelect
                id="ctrl-tech"
                name="personnelId"
                value={form.personnelId}
                onChange={(e) => { setForm({ ...form, personnelId: e.target.value }); if (erreurs.personnel) setErreurs((x) => ({ ...x, personnel: undefined })); }}
                // options={personnels}
                // options={personnelsTries}
                options={optionsControleur}
                placeholder={t("Tapez un nom...")}
                emptyMessage={t("Aucun technicien ne correspond")}
                allowEmpty
                emptyOptionLabel={t("Aucun")}
                getValue={(p) => p.id}
                getLabel={(p) => nomPersonnel(p)}
                // getOptionHint={(p) => (p.matricule ? t('Matricule {m}', { m: p.matricule }) : null)}
                // getOptionHint={(p) => (idsDuBon.has(String(p.id)) ? t('Intervenant du bon') : p.matricule ? t('Matricule {m}', { m: p.matricule }) : null)}
                getOptionHint={indiceControleur}
              />
            </BmfChamp>
            <BmfChamp label={t("Équipement contrôlé")} aide={t("Repris automatiquement du bon")} htmlFor="ctrl-immo">
              {defaultLotArticleImmobilistationId != null ? (
                <EquipementDuBon id={defaultLotArticleImmobilistationId} immobilisations={immobilisations} />
              ) : (
                <SearchableSelect
                  id="ctrl-immo"
                  name="lotArticleImmobilistationId"
                  value={form.lotArticleImmobilistationId}
                  onChange={(e) => setForm({ ...form, lotArticleImmobilistationId: e.target.value })}
                  options={immobilisations}
                  placeholder={t("Tapez un nom...")}
                  emptyMessage={t("Aucun équipement ne correspond")}
                  allowEmpty
                  emptyOptionLabel={t("Aucun")}
                  getValue={(i) => i.id}
                  getLabel={(i) => i.designation || `#${i.id}`}
                />
              )}
            </BmfChamp>
          </BmfEtape> */}

          <BmfActions enregistrement={saving} label={editingId ? t("Enregistrer les modifications") : t("Enregistrer le contrôle")} onAnnuler={fermerForm} />
        </BmfFormulaire>
      </div>
      )}
      {/* </Modale> */}

      {!showForm && (
      <BmdDataTable
        // onDeleteRow={(ligne) => handleDelete(ligne.id)}
        selection={ligneChoisieId}
        onSelection={setLigneChoisieId}
        columns={colonnes}
        rows={controles}
        loading={loading}
        onRowClick={(c) => setSelectedId(c.id)}
        emptyMessage={t("Aucun contrôle pour l'instant.")}
        searchPlaceholder={t("Filtrer par type, contrôleur, résultat...")}
        getSearchText={(c) => [c.typeControle, c.personnelNom, c.resultat, c.observations, libelleImmo(c.lotArticleImmobilistationId)].join(' ')}
      />
      )}
      <Modale ouvert={!!selected} onFermer={() => setSelectedId(null)} taille="lg" className="bmd-modale-sous bmd-modale-detail"
        icone={ShieldCheck} titre={t("Détail : contrôle")}>
        {detailJsx}
      </Modale>
      {modal}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers, Loader2, Plus, Trash2 } from 'lucide-react';
import modeleAppareilService from '../../../services/modeleAppareilService';
import equipementMaintenanceService from '../../../services/equipementMaintenanceService';
import ChampEquipement from '../../ui/ChampEquipement/ChampEquipement';
import { Modale, PageListe } from '../../commun';
import { Badge } from '../../commun/TableauBord';
import { libelleType } from '../Equipements/EquipementLiaisonAgent';
import { t, locale } from '../../../i18n';
import AppliquerModele from './AppliquerModele';
import { MODES_REGLE, OPERATEURS, nomModele } from './modeleAppareil';
import './ModelesAppareils.css';

const versForm = (m) => ({
  id: m?.id ?? null,
  libelle: m?.libelle ?? '',
  marque: m?.marque ?? '',
  modele: m?.modele ?? '',
  description: m?.description ?? '',
  liaisons: (m?.liaisons || []).map((l) => ({ ...l })),
  regles: (m?.regles || []).map((r) => ({ ...r })),
  preventifs: m?.preventifs || [],
  familleId: m?.familleId ?? null,
  familleNom: m?.familleNom ?? null,
  equipementSourceId: m?.equipementSourceId ?? null,
});

const nombreOuNull = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));

/** Fenêtre de modification d'un modèle : identité, réglages des liaisons, règles, préventifs. */
function EditeurModele({ ouvert, modele, types, onFermer, onEnregistre }) {
  const [form, setForm] = useState(() => versForm(modele));
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const maj = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const majLiaison = (i, k, v) => setForm((f) => ({ ...f, liaisons: f.liaisons.map((l, j) => (j === i ? { ...l, [k]: v } : l)) }));
  const majRegle = (i, k, v) => setForm((f) => ({ ...f, regles: f.regles.map((r, j) => (j === i ? { ...r, [k]: v } : r)) }));
  const retirerLiaison = (i) => setForm((f) => ({
    ...f,
    liaisons: f.liaisons.filter((_, j) => j !== i),
    regles: f.regles.filter((r) => r.liaison !== i).map((r) => ({ ...r, liaison: r.liaison > i ? r.liaison - 1 : r.liaison })),
  }));
  const basculerPreventif = (id) => setForm((f) => ({
    ...f, preventifs: f.preventifs.includes(id) ? f.preventifs.filter((x) => x !== id) : [...f.preventifs, id],
  }));

  const enregistrer = async () => {
    setErreur('');
    setEnvoi(true);
    try {
      const corps = {
        ...form,
        liaisons: form.liaisons.map((l) => ({
          ...l, min: nombreOuNull(l.min), max: nombreOuNull(l.max), intervalleSecondes: nombreOuNull(l.intervalleSecondes),
        })),
        regles: form.regles.map((r) => ({
          ...r, liaison: Number(r.liaison), seuil: nombreOuNull(r.seuil), fenetreHeures: nombreOuNull(r.fenetreHeures),
          joursAnalyse: nombreOuNull(r.joursAnalyse), variationMin: nombreOuNull(r.variationMin),
        })),
      };
      onEnregistre(await modeleAppareilService.enregistrer(corps));
    } catch (err) {
      setErreur(err?.response?.data?.message || t("L'enregistrement a échoué."));
    } finally {
      setEnvoi(false);
    }
  };

  const typesCibles = types.filter((ty) => (ty.lotArticleImmobilistationIds?.length || ty.lotArticleImmobilistationId) || form.preventifs.includes(ty.id));

  return (
    <Modale ouvert={ouvert} onFermer={onFermer} icone={Layers} taille="xl"
      titre={form.id ? t('Modèle « {m} »', { m: nomModele(form) }) : t('Nouveau modèle')}
      pied={(<>
        <button type="button" className="cm-btn" onClick={onFermer}>{t('Annuler')}</button>
        <button type="button" className="cm-btn cm-btn--principal" disabled={envoi} onClick={enregistrer}>
          {envoi && <Loader2 size={14} className="ma-tourne" />} {t('Enregistrer')}
        </button>
      </>)}>
      {erreur && <p className="ma-erreur" role="alert">{erreur}</p>}
      <div className="ma-form">
        <section className="ma-bloc">
          <h3>{t('Identité')}</h3>
          <div className="ma-grille">
            <label className="ma-large"><span>{t('Nom du modèle')}</span><input value={form.libelle} onChange={maj('libelle')} /></label>
            <label><span>{t('Marque')}</span><input value={form.marque} onChange={maj('marque')} /></label>
            <label><span>{t('Modèle')}</span><input value={form.modele} onChange={maj('modele')} /></label>
            <label className="ma-tout"><span>{t('Description')}</span><input value={form.description} onChange={maj('description')} /></label>
          </div>
        </section>

        <section className="ma-bloc">
          <h3>{t('Liaisons de l’agent')} <span className="ma-n">{form.liaisons.length}</span></h3>
          {form.liaisons.length === 0 ? <p className="ma-discret">—</p> : (
            <table className="ma-table">
              <thead><tr><th>{t('Liaison')}</th><th className="ma-col-court">{t('Min')}</th><th className="ma-col-court">{t('Max')}</th><th className="ma-col-court">{t('Unité')}</th><th className="ma-col-court">{t('Lecture (s)')}</th><th aria-label={t('Actions')} /></tr></thead>
              <tbody>
                {form.liaisons.map((l, i) => (
                  <tr key={i}>
                    <td>
                      <input value={l.libelle || ''} onChange={(e) => majLiaison(i, 'libelle', e.target.value)} aria-label={t('Nom de la liaison')} />
                      <small>{t(libelleType(l.type))}</small>
                    </td>
                    <td className="ma-col-court"><input type="number" step="any" value={l.min ?? ''} onChange={(e) => majLiaison(i, 'min', e.target.value)} aria-label={t('Min')} /></td>
                    <td className="ma-col-court"><input type="number" step="any" value={l.max ?? ''} onChange={(e) => majLiaison(i, 'max', e.target.value)} aria-label={t('Max')} /></td>
                    <td className="ma-col-court"><input value={l.unite || ''} onChange={(e) => majLiaison(i, 'unite', e.target.value)} aria-label={t('Unité')} /></td>
                    <td className="ma-col-court"><input type="number" min="1" value={l.intervalleSecondes ?? ''} onChange={(e) => majLiaison(i, 'intervalleSecondes', e.target.value)} aria-label={t('Lecture (s)')} /></td>
                    <td className="ma-col-act"><button type="button" onClick={() => retirerLiaison(i)} aria-label={t('Retirer')}><Trash2 size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="ma-bloc">
          <h3>{t('Règles conditionnelles')} <span className="ma-n">{form.regles.length}</span></h3>
          {form.regles.length > 0 && (
            <table className="ma-table">
              <thead><tr><th>{t('Règle')}</th><th>{t('Liaison')}</th><th>{t('Mode')}</th><th>{t('Sens')}</th><th className="ma-col-court">{t('Seuil')}</th><th aria-label={t('Actions')} /></tr></thead>
              <tbody>
                {form.regles.map((r, i) => (
                  <tr key={i}>
                    <td><input value={r.libelle || ''} onChange={(e) => majRegle(i, 'libelle', e.target.value)} aria-label={t('Règle')} /></td>
                    <td>
                      <select value={r.liaison} onChange={(e) => majRegle(i, 'liaison', Number(e.target.value))} aria-label={t('Liaison')}>
                        {form.liaisons.map((l, j) => <option key={j} value={j}>{l.libelle || t(libelleType(l.type))}</option>)}
                      </select>
                    </td>
                    <td>
                      <select value={r.mode || 'SEUIL'} onChange={(e) => majRegle(i, 'mode', e.target.value)} aria-label={t('Mode')}>
                        {Object.entries(MODES_REGLE).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
                      </select>
                    </td>
                    <td>
                      <select value={r.operateur || 'SUP'} disabled={r.mode === 'COMPTEUR'} onChange={(e) => majRegle(i, 'operateur', e.target.value)} aria-label={t('Sens')}>
                        {Object.entries(OPERATEURS).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
                      </select>
                    </td>
                    <td className="ma-col-court"><input type="number" step="any" value={r.seuil ?? ''} onChange={(e) => majRegle(i, 'seuil', e.target.value)} aria-label={t('Seuil')} /></td>
                    <td className="ma-col-act"><button type="button" onClick={() => setForm((f) => ({ ...f, regles: f.regles.filter((_, j) => j !== i) }))} aria-label={t('Retirer')}><Trash2 size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {form.liaisons.length > 0 && (
            <button type="button" className="ma-ajout" onClick={() => setForm((f) => ({ ...f, regles: [...f.regles, { liaison: 0, libelle: '', mode: 'SEUIL', operateur: 'SUP', seuil: '', actif: true }] }))}>
              <Plus size={15} /> {t('Ajouter une règle')}
            </button>
          )}
        </section>

        <section className="ma-bloc">
          <h3>{t('Préventifs à rattacher')} <span className="ma-n">{form.preventifs.length}</span></h3>
          {typesCibles.length === 0 ? (
            <p className="ma-discret">—</p>
          ) : (
            <div className="ma-choix">
              {typesCibles.map((ty) => (
                <label key={ty.id} className={form.preventifs.includes(ty.id) ? 'is-choisi' : ''}>
                  <input type="checkbox" checked={form.preventifs.includes(ty.id)} onChange={() => basculerPreventif(ty.id)} />
                  {ty.libelle || ty.code} <small>{t('tous les {n} j', { n: ty.intervalleJours })}</small>
                </label>
              ))}
            </div>
          )}
        </section>
      </div>
    </Modale>
  );
}

/** Nouveau modèle repris d'un équipement déjà configuré. */
function NouveauModele({ ouvert, onFermer, onCree }) {
  const [equipement, setEquipement] = useState(null);
  const [libelle, setLibelle] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const creer = async () => {
    if (!equipement) { setErreur(t('Choisissez l’équipement à reprendre.')); return; }
    setEnvoi(true);
    setErreur('');
    try {
      onCree(await modeleAppareilService.depuisEquipement(Number(equipement.id), libelle));
    } catch (err) {
      setErreur(err?.response?.data?.message || t('Création impossible.'));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Modale ouvert={ouvert} onFermer={onFermer} icone={Layers} taille="md" titre={t('Nouveau modèle')}
      pied={(<>
        <button type="button" className="cm-btn" onClick={onFermer}>{t('Annuler')}</button>
        <button type="button" className="cm-btn cm-btn--principal" disabled={envoi} onClick={creer}>
          {envoi && <Loader2 size={14} className="ma-tourne" />} {t('Créer le modèle')}
        </button>
      </>)}>
      {erreur && <p className="ma-erreur" role="alert">{erreur}</p>}
      <div className="ma-form">
        <label className="ma-champ"><span>{t('Équipement déjà configuré')}</span>
          <ChampEquipement value={equipement?.id || ''} onEquipementChoisi={setEquipement} />
        </label>
        <label className="ma-champ"><span>{t('Nom du modèle')}</span>
          <input value={libelle} onChange={(e) => setLibelle(e.target.value)} />
        </label>
      </div>
    </Modale>
  );
}

export default function ModelesAppareils() {
  const [modeles, setModeles] = useState([]);
  const [types, setTypes] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [message, setMessage] = useState(null);
  const [editeur, setEditeur] = useState({ ouvert: false, modele: null });
  const [nouveau, setNouveau] = useState(false);
  const [application, setApplication] = useState(null);

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      setModeles(await modeleAppareilService.liste());
    } catch {
      setErreur(t('Impossible de charger les modèles. Vérifie que le serveur est bien lancé.'));
    } finally {
      setChargement(false);
    }
  }, []);
  useEffect(() => {
    modeleAppareilService.liste().then(setModeles)
      .catch(() => setErreur(t('Impossible de charger les modèles. Vérifie que le serveur est bien lancé.')))
      .finally(() => setChargement(false));
  }, []);
  useEffect(() => { equipementMaintenanceService.getTypes().then((l) => setTypes(Array.isArray(l) ? l : [])).catch(() => setTypes([])); }, []);

  const colonnes = useMemo(() => [
    { cle: 'libelle', label: 'Modèle', valeur: (m) => nomModele(m), rendu: (m) => <strong>{nomModele(m)}</strong> },
    { cle: 'marque', label: 'Marque', filtre: 'liste', valeur: (m) => m.marque || '' },
    { cle: 'modele', label: 'Référence', valeur: (m) => m.modele || '' },
    {
      cle: 'liaisons', label: 'Liaisons', valeur: (m) => (m.liaisons || []).map((l) => t(libelleType(l.type))).join(', '),
      rendu: (m) => (m.liaisons || []).length
        ? <span className="ma-puces">{(m.liaisons || []).map((l, i) => <Badge key={i} ton="bleu">{t(libelleType(l.type))}</Badge>)}</span>
        : '—',
    },
    { cle: 'regles', label: 'Règles', valeur: (m) => m.regles?.length || 0 },
    { cle: 'preventifs', label: 'Préventifs', valeur: (m) => m.preventifs?.length || 0 },
    {
      cle: 'maj', label: 'Modifié', valeur: (m) => m.dateModification || '',
      texte: (m) => (m.dateModification ? new Date(m.dateModification).toLocaleDateString(locale()) : ''),
      rendu: (m) => (m.dateModification ? new Date(m.dateModification).toLocaleDateString(locale()) : '—'),
    },
  ], []);

  return (
    <PageListe
      titre={t('Modèles d’appareils')}
      sansEntete
      colonnes={colonnes}
      lignes={modeles}
      chargement={chargement}
      erreur={erreur}
      onAjouter={() => setNouveau(true)}
      libelleAjouter={t('Nouveau modèle')}
      onModifier={(m) => setEditeur({ ouvert: true, modele: m })}
      onSupprimer={async (m) => {
        try { await modeleAppareilService.supprimer(m.id); await charger(); } catch (err) {
          setMessage({ ok: false, texte: err?.response?.data?.message || t('Suppression impossible.') });
        }
      }}
      messageSuppression={(m) => t('Supprimer le modèle « {m} » ? Les équipements déjà configurés ne changent pas.', { m: nomModele(m) })}
      actions={[
        { label: t('Appliquer'), icone: Layers, classe: 'cl-action--teal', besoinSelection: true, onClick: (m) => setApplication(m) },
      ]}
      avantTableau={message && <p className={`ma-message ${message.ok ? 'is-ok' : 'is-ko'}`} role="status">{message.texte}</p>}
      recherchePlaceholder={t('Rechercher un modèle...')}
      cleStockage="modeles-appareils"
      nomExport="modeles-appareils"
      vide={{ aucun: t('Aucun modèle pour l’instant : configurez un équipement, puis « Nouveau modèle » pour le reprendre.'), aucunFiltre: t('Aucun modèle ne correspond à ces filtres.') }}
    >
      {nouveau && <NouveauModele ouvert onFermer={() => setNouveau(false)}
        onCree={async (m) => { setNouveau(false); await charger(); setEditeur({ ouvert: true, modele: m }); setMessage({ ok: true, texte: t('Modèle créé.') }); }} />}
      {editeur.ouvert && (
        <EditeurModele key={editeur.modele?.id ?? 'nouveau'} ouvert modele={editeur.modele} types={types}
          onFermer={() => setEditeur({ ouvert: false, modele: null })}
          onEnregistre={async () => { setEditeur({ ouvert: false, modele: null }); await charger(); setMessage({ ok: true, texte: t('Modèle enregistré.') }); }} />
      )}
      {application && <AppliquerModele key={application.id} ouvert modele={application} onFermer={() => setApplication(null)} />}
    </PageListe>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Boxes, Layers, Loader2, Plus, Trash2, X } from 'lucide-react';
import modeleArticlesService from '../../../services/modeleArticlesService';
import prestataireArticleService from '../../../services/prestataireArticleService';
import { obtenirArticlesMaintenance } from '../../../store/referentiels';
import ChampEquipement from '../../ui/ChampEquipement/ChampEquipement';
import ChoixArticle from '../bonmaintenance/ChoixArticle';
import { Modale, PageListe } from '../../commun';
import { Badge } from '../../commun/TableauBord';
import { t, locale } from '../../../i18n';
import '../ModelesAppareils/ModelesAppareils.css';
import './ModelesArticles.css';

const listeArticles = (r) => (Array.isArray(r) ? r : (r?.content ?? []));

function useNomsArticles(ids) {
  const [articles, setArticles] = useState([]);
  const [noms, setNoms] = useState({});
  const demandes = useRef(new Set());
  useEffect(() => {
    let actif = true;
    obtenirArticlesMaintenance().then((a) => { if (actif) setArticles(listeArticles(a)); }).catch(() => {});
    return () => { actif = false; };
  }, []);
  const cle = ids.join(',');
  useEffect(() => {
    const manquants = (cle ? cle.split(',') : [])
      .filter((id) => !articles.some((a) => String(a.id) === id) && !demandes.current.has(id));
    if (!manquants.length) return;
    manquants.forEach((id) => demandes.current.add(id));
    prestataireArticleService.getParIds(manquants).then((parId) => setNoms((n) => ({ ...n, ...(parId || {}) }))).catch(() => {});
  }, [cle, articles]);
  const trouver = (id) => articles.find((a) => String(a.id) === String(id)) || noms[String(id)] || null;
  return { articles, trouver };
}

export function EditeurModeleArticles({ ouvert, modele, onFermer, onEnregistre }) {
  const [form, setForm] = useState(() => ({
    ...modele,
    libelle: modele?.libelle ?? '',
    description: modele?.description ?? '',
    articles: (modele?.articles || []).map((a) => ({ ...a, garantieMois: a.garantieMois ?? '' })),
  }));
  const [ajout, setAjout] = useState(false);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const { articles, trouver } = useNomsArticles(form.articles.map((a) => String(a.prestataireArticlesId)));

  const maj = (i, k, v) => setForm((f) => ({ ...f, articles: f.articles.map((a, j) => (j === i ? { ...a, [k]: v } : a)) }));

  const ajouter = (a) => {
    setAjout(false);
    if (form.articles.some((l) => String(l.prestataireArticlesId) === String(a.id))) return;
    setForm((f) => ({ ...f, articles: [...f.articles, { prestataireArticlesId: Number(a.id), quantite: 1, note: '', sousGarantie: false, suitEquipement: false, garantieMois: '' }] }));
  };

  const enregistrer = async () => {
    setErreur('');
    if (!form.libelle.trim()) { setErreur(t('Donnez un nom au modèle.')); return; }
    setEnvoi(true);
    try {
      const corps = {
        ...form,
        articles: form.articles.map((a) => ({
          prestataireArticlesId: a.prestataireArticlesId,
          quantite: Number(String(a.quantite).replace(',', '.')) > 0 ? Number(String(a.quantite).replace(',', '.')) : 1,
          note: (a.note || '').trim() || null,
          sousGarantie: !!a.sousGarantie,
          suitEquipement: !!a.sousGarantie && !!a.suitEquipement,
          garantieMois: parseInt(a.garantieMois, 10) > 0 ? parseInt(a.garantieMois, 10) : null,
        })),
      };
      onEnregistre(await modeleArticlesService.enregistrer(corps));
    } catch (err) {
      setErreur(err?.response?.data?.message || t("L'enregistrement a échoué."));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Modale ouvert={ouvert} onFermer={onFermer} icone={Boxes} taille="xl"
      titre={t('Modèle d’articles « {m} »', { m: form.libelle || '—' })}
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
            <label className="ma-large"><span>{t('Nom du modèle')}</span><input value={form.libelle} onChange={(e) => setForm((f) => ({ ...f, libelle: e.target.value }))} /></label>
            <label className="ma-tout"><span>{t('Description')}</span><input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></label>
          </div>
        </section>
        <section className="ma-bloc">
          <h3>{t('Articles de maintenance')} <span className="ma-n">{form.articles.length}</span></h3>
          {form.articles.length === 0 ? <p className="ma-discret">—</p> : (
            <table className="ma-table mart-table">
              <thead><tr><th>{t('Article')}</th><th className="ma-col-court">{t('Quantité')}</th><th>{t('Garantie')}</th><th>{t('Note')}</th><th aria-label={t('Actions')} /></tr></thead>
              <tbody>
                {form.articles.map((a, i) => {
                  const art = trouver(a.prestataireArticlesId);
                  return (
                    <tr key={a.prestataireArticlesId}>
                      <td>
                        <strong>{art?.designation || t('Article #{id}', { id: a.prestataireArticlesId })}</strong>
                        {art?.code && <small>{art.code}</small>}
                      </td>
                      <td className="ma-col-court"><input type="number" min="0" step="any" value={a.quantite ?? 1} onChange={(e) => maj(i, 'quantite', e.target.value)} aria-label={t('Quantité')} /></td>
                      <td>
                        <div className="mart-garantie">
                          <label><input type="checkbox" checked={!!a.sousGarantie} onChange={(e) => maj(i, 'sousGarantie', e.target.checked)} /> {t('Sous garantie')}</label>
                          {a.sousGarantie && (
                            <>
                              <label><input type="checkbox" checked={!!a.suitEquipement} onChange={(e) => maj(i, 'suitEquipement', e.target.checked)} /> {t('Garantie de l’équipement')}</label>
                              <span className="mart-mois">
                                <input type="number" min="1" max="600" value={a.garantieMois} onChange={(e) => maj(i, 'garantieMois', e.target.value)} aria-label={t('Durée en mois')} />
                                {a.suitEquipement ? t('mois si l’équipement n’a pas de garantie') : t('mois à partir de l’application')}
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td><input value={a.note || ''} maxLength={500} onChange={(e) => maj(i, 'note', e.target.value)} aria-label={t('Note')} /></td>
                      <td className="ma-col-act"><button type="button" onClick={() => setForm((f) => ({ ...f, articles: f.articles.filter((_, j) => j !== i) }))} aria-label={t('Retirer')}><Trash2 size={14} /></button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {ajout ? (
            <ChoixArticle ouvert articles={articles} valeur="" onFermer={() => setAjout(false)} onChoisir={ajouter} />
          ) : (
            <button type="button" className="ma-ajout" onClick={() => setAjout(true)}><Plus size={15} /> {t('Ajouter un article')}</button>
          )}
        </section>
      </div>
    </Modale>
  );
}

export function NouveauModeleArticles({ ouvert, equipement: equipementInitial = null, onFermer, onCree }) {
  const [equipement, setEquipement] = useState(equipementInitial);
  const [libelle, setLibelle] = useState(equipementInitial?.designation || '');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const creer = async () => {
    if (!equipement) { setErreur(t('Choisissez l’équipement à reprendre.')); return; }
    setEnvoi(true);
    setErreur('');
    try {
      onCree(await modeleArticlesService.depuisEquipement(Number(equipement.id), libelle));
    } catch (err) {
      setErreur(err?.response?.data?.message || t('Création impossible.'));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Modale ouvert={ouvert} onFermer={onFermer} icone={Boxes} taille="md" titre={t('Nouveau modèle d’articles')}
      pied={(<>
        <button type="button" className="cm-btn" onClick={onFermer}>{t('Annuler')}</button>
        <button type="button" className="cm-btn cm-btn--principal" disabled={envoi} onClick={creer}>
          {envoi && <Loader2 size={14} className="ma-tourne" />} {t('Créer le modèle')}
        </button>
      </>)}>
      {erreur && <p className="ma-erreur" role="alert">{erreur}</p>}
      <div className="ma-form">
        <p className="ma-discret">{t('Le modèle reprend les articles de maintenance de l’équipement : quantités, notes et garanties.')}</p>
        {!equipementInitial && (
          <label className="ma-champ"><span>{t('Équipement à reprendre')}</span>
            <ChampEquipement value={equipement?.id || ''} onEquipementChoisi={setEquipement} />
          </label>
        )}
        <label className="ma-champ"><span>{t('Nom du modèle')}</span>
          <input value={libelle} onChange={(e) => setLibelle(e.target.value)} />
        </label>
      </div>
    </Modale>
  );
}

export function AppliquerModeleArticles({ ouvert, modele, modeles = [], equipementsInitiaux = [], onFermer, onApplique }) {
  const [choisi, setChoisi] = useState(modele?.id ?? '');
  const [equipements, setEquipements] = useState(equipementsInitiaux);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const [resultats, setResultats] = useState(null);
  const [champ, setChamp] = useState(0);

  const ajouter = (e) => {
    setChamp((c) => c + 1);
    if (!e?.id || equipements.some((x) => String(x.id) === String(e.id))) return;
    setEquipements((l) => [...l, { id: e.id, designation: e.designation || e.libelle || `#${e.id}`, numPiece: e.numPiece }]);
  };

  const appliquer = async () => {
    setErreur('');
    if (!choisi) { setErreur(t('Choisissez un modèle.')); return; }
    if (!equipements.length) { setErreur(t('Ajoutez au moins un équipement.')); return; }
    setEnvoi(true);
    try {
      const r = await modeleArticlesService.appliquer(choisi, equipements.map((e) => e.id));
      setResultats(Object.fromEntries(r.map((x) => [String(x.equipementId), x])));
      onApplique?.(r);
    } catch (err) {
      setErreur(err?.response?.data?.message || t('L’application du modèle a échoué.'));
    } finally {
      setEnvoi(false);
    }
  };

  const resume = (r) => {
    if (!r) return null;
    if (r.erreur) return <Badge ton="rouge">{r.erreur}</Badge>;
    if (!r.ajoutes) return <Badge ton="gris">{t('Déjà à jour')}</Badge>;
    return <Badge ton="vert">{t('{n} article(s) ajouté(s)', { n: r.ajoutes })}{r.dejaPresents ? ` · ${t('{n} déjà présent(s)', { n: r.dejaPresents })}` : ''}</Badge>;
  };

  return (
    <Modale ouvert={ouvert} onFermer={onFermer} icone={Layers} taille="lg" titre={t('Appliquer un modèle d’articles')}
      pied={(<>
        <button type="button" className="cm-btn" onClick={onFermer}>{resultats ? t('Fermer') : t('Annuler')}</button>
        {!resultats && (
          <button type="button" className="cm-btn cm-btn--principal" disabled={envoi} onClick={appliquer}>
            {envoi && <Loader2 size={14} className="ma-tourne" />} {t('Appliquer')}
          </button>
        )}
      </>)}>
      {erreur && <p className="ma-erreur" role="alert">{erreur}</p>}
      <div className="ma-form">
        <p className="ma-discret">{t('Les articles du modèle sont ajoutés aux équipements choisis. Un article déjà présent sur un équipement garde sa quantité, sa note et sa garantie.')}</p>
        {modele ? (
          <p className="mart-modele"><Boxes size={15} /> <strong>{modele.libelle}</strong> · {t('{n} article(s)', { n: modele.articles?.length || 0 })}</p>
        ) : (
          <label className="ma-champ"><span>{t('Modèle')}</span>
            <select value={choisi} onChange={(e) => setChoisi(e.target.value)}>
              <option value="">{t('Choisir un modèle…')}</option>
              {modeles.map((m) => <option key={m.id} value={m.id}>{m.libelle} ({m.articles?.length || 0})</option>)}
            </select>
          </label>
        )}
        <div className="ma-champ">
          <span>{t('Équipements')} <span className="ma-n">{equipements.length}</span></span>
          {!resultats && <ChampEquipement key={champ} value="" onEquipementChoisi={ajouter} />}
          {equipements.length > 0 && (
            <ul className="mart-equipements">
              {equipements.map((e) => (
                <li key={e.id}>
                  <span><strong>{e.designation}</strong>{e.numPiece && <small> · {e.numPiece}</small>}</span>
                  {resultats ? resume(resultats[String(e.id)]) : (
                    <button type="button" onClick={() => setEquipements((l) => l.filter((x) => x.id !== e.id))} aria-label={t('Retirer')}><X size={14} /></button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modale>
  );
}

export default function ModelesArticles() {
  const [modeles, setModeles] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [message, setMessage] = useState(null);
  const [editeur, setEditeur] = useState(null);
  const [nouveau, setNouveau] = useState(false);
  const [application, setApplication] = useState(null);

  const charger = useCallback(async () => {
    setErreur(null);
    try {
      setModeles(await modeleArticlesService.liste());
    } catch {
      setErreur(t('Impossible de charger les modèles. Vérifie que le serveur est bien lancé.'));
    } finally {
      setChargement(false);
    }
  }, []);
  useEffect(() => {
    modeleArticlesService.liste().then(setModeles)
      .catch(() => setErreur(t('Impossible de charger les modèles. Vérifie que le serveur est bien lancé.')))
      .finally(() => setChargement(false));
  }, []);

  const colonnes = useMemo(() => [
    { cle: 'libelle', label: 'Modèle', valeur: (m) => m.libelle, rendu: (m) => <strong>{m.libelle}</strong> },
    { cle: 'articles', label: 'Articles', valeur: (m) => m.articles?.length || 0 },
    { cle: 'garantie', label: 'Sous garantie', valeur: (m) => (m.articles || []).filter((a) => a.sousGarantie).length },
    { cle: 'description', label: 'Description', valeur: (m) => m.description || '' },
    {
      cle: 'maj', label: 'Modifié', valeur: (m) => m.dateModification || '',
      texte: (m) => (m.dateModification ? new Date(m.dateModification).toLocaleDateString(locale()) : ''),
      rendu: (m) => (m.dateModification ? new Date(m.dateModification).toLocaleDateString(locale()) : '—'),
    },
  ], []);

  return (
    <PageListe
      titre={t('Modèles d’articles')}
      sansEntete
      colonnes={colonnes}
      lignes={modeles}
      chargement={chargement}
      erreur={erreur}
      onAjouter={() => setNouveau(true)}
      libelleAjouter={t('Nouveau modèle')}
      onModifier={(m) => setEditeur(m)}
      onSupprimer={async (m) => {
        try { await modeleArticlesService.supprimer(m.id); await charger(); } catch (err) {
          setMessage({ ok: false, texte: err?.response?.data?.message || t('Suppression impossible.') });
        }
      }}
      messageSuppression={(m) => t('Supprimer le modèle « {m} » ? Les articles déjà ajoutés aux équipements ne changent pas.', { m: m.libelle })}
      actions={[
        { label: t('Appliquer'), icone: Layers, classe: 'cl-action--teal', besoinSelection: true, onClick: (m) => setApplication(m) },
      ]}
      avantTableau={message && <p className={`ma-message ${message.ok ? 'is-ok' : 'is-ko'}`} role="status">{message.texte}</p>}
      recherchePlaceholder={t('Rechercher un modèle...')}
      cleStockage="modeles-articles"
      nomExport="modeles-articles"
      vide={{ aucun: t('Aucun modèle pour l’instant : remplissez les articles d’un équipement, puis « Nouveau modèle » pour les reprendre.'), aucunFiltre: t('Aucun modèle ne correspond à ces filtres.') }}
    >
      {nouveau && <NouveauModeleArticles ouvert onFermer={() => setNouveau(false)}
        onCree={async (m) => { setNouveau(false); await charger(); setEditeur(m); setMessage({ ok: true, texte: t('Modèle créé.') }); }} />}
      {editeur && (
        <EditeurModeleArticles key={editeur.id} ouvert modele={editeur}
          onFermer={() => setEditeur(null)}
          onEnregistre={async () => { setEditeur(null); await charger(); setMessage({ ok: true, texte: t('Modèle enregistré.') }); }} />
      )}
      {application && <AppliquerModeleArticles key={application.id} ouvert modele={application} onFermer={() => setApplication(null)} />}
    </PageListe>
  );
}

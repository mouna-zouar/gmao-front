import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Boxes, ChevronDown, ClipboardList, Layers, Loader2, Package, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import equipementArticleService from '../../../services/equipementArticleService';
import prestataireArticleService from '../../../services/prestataireArticleService';
import { obtenirArticlesMaintenance } from '../../../store/referentiels';
import ChoixArticle from '../bonmaintenance/ChoixArticle';
import PieceEditor from '../../ui/PieceEditor/PieceEditor';
import modeleArticlesService from '../../../services/modeleArticlesService';
import { AppliquerModeleArticles, NouveauModeleArticles } from '../ModelesArticles/ModelesArticles';
import { t, locale } from '../../../i18n';
import './EquipementArticles.css';

const listeArticles = (r) => (Array.isArray(r) ? r : (r?.content ?? []));

const ajouterMois = (iso, mois) => {
  if (!iso || !mois) return null;
  const [a, m, j] = iso.split('-').map(Number);
  const d = new Date(a, m - 1 + Number(mois), j);
  return d;
};

const dateIso = (iso) => {
  if (!iso) return null;
  const [a, m, j] = String(iso).slice(0, 10).split('-').map(Number);
  return a ? new Date(a, m - 1, j) : null;
};

const garantieEquipementConnue = (g) => !!(g?.debut && g?.fin);

const finGarantie = (ligne, garantieEquipement) => {
  if (ligne.garantieDebut || ligne.garantieMois) return ajouterMois(ligne.garantieDebut, ligne.garantieMois);
  return garantieEquipementConnue(garantieEquipement) ? dateIso(garantieEquipement.fin) : null;
};

const etatGarantie = (fin) => {
  if (!fin) return null;
  const jours = Math.ceil((fin.getTime() - Date.now()) / 86400000);
  if (jours < 0) return { fin, ton: 'rouge', texte: t('Expirée') };
  if (jours <= 30) return { fin, ton: 'orange', texte: t('Expire bientôt') };
  return { fin, ton: 'vert', texte: t('Valide') };
};

function BadgeGarantie({ ligne, garantieEquipement }) {
  const g = etatGarantie(finGarantie(ligne, garantieEquipement));
  if (!ligne.sousGarantie) return <span className="eqa-garantie-sans">{t('Sans garantie')}</span>;
  if (!g) return <span className="eqa-garantie-sans">{t('Dates à compléter')}</span>;
  return (
    <span className={`eqa-garantie-badge is-${g.ton}`}>
      <ShieldCheck size={12} aria-hidden="true" /> {g.texte} · {t('jusqu’au {d}', { d: g.fin.toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }) })}
    </span>
  );
}

function LigneArticle({ ligne, article, horsDepot, peutModifier, onEnregistrer, onRetirer, garantieEquipement, coche, onCocher }) {
  const [quantite, setQuantite] = useState(String(ligne.quantite ?? 1));
  const [note, setNote] = useState(ligne.note || '');
  const [debut, setDebut] = useState(ligne.garantieDebut || '');
  const [mois, setMois] = useState(ligne.garantieMois != null ? String(ligne.garantieMois) : '');
  const [garantie, setGarantie] = useState(!!ligne.sousGarantie);
  const vue = { sousGarantie: garantie, garantieDebut: debut || null, garantieMois: parseInt(mois, 10) || null };
  const [etat, setEtat] = useState(null);

  const envoyer = (corps) => {
    setEtat('envoi');
    onEnregistrer(ligne.id, corps)
      .then(() => setEtat(null))
      .catch(() => setEtat('erreur'));
  };

  const corpsActuel = (changements = {}) => {
    const q = Number(String(quantite).replace(',', '.'));
    const m = parseInt(mois, 10);
    return {
      quantite: Number.isFinite(q) && q > 0 ? q : 1,
      note: note.trim() || null,
      sousGarantie: garantie,
      garantieDebut: debut || null,
      garantieMois: Number.isFinite(m) && m > 0 ? m : null,
      ...changements,
    };
  };

  const enregistrer = () => {
    const c = corpsActuel();
    const inchange = c.quantite === Number(ligne.quantite ?? 1)
      && (c.note || '') === (ligne.note || '')
      && (c.garantieDebut || '') === (ligne.garantieDebut || '')
      && (c.garantieMois ?? null) === (ligne.garantieMois ?? null);
    if (inchange) {
      setQuantite(String(ligne.quantite ?? 1));
      return;
    }
    envoyer(c);
  };

  const basculerGarantie = (actif) => {
    const aujourdHui = new Date();
    const iso = `${aujourdHui.getFullYear()}-${String(aujourdHui.getMonth() + 1).padStart(2, '0')}-${String(aujourdHui.getDate()).padStart(2, '0')}`;
    if (actif && garantieEquipementConnue(garantieEquipement) && !debut && !mois) {
      setGarantie(true);
      envoyer(corpsActuel({ sousGarantie: true, garantieDebut: null, garantieMois: null }));
      return;
    }
    const nDebut = actif ? (debut || iso) : debut;
    const nMois = actif ? (mois || '12') : mois;
    setGarantie(actif);
    if (actif) { setDebut(nDebut); setMois(nMois); }
    envoyer(corpsActuel({ sousGarantie: actif, garantieDebut: actif ? nDebut : null, garantieMois: actif ? parseInt(nMois, 10) : null }));
  };

  const suitEquipement = garantie && !debut && !mois && garantieEquipementConnue(garantieEquipement);

  const datesPropres = () => {
    const d = dateIso(garantieEquipement.debut);
    const f = dateIso(garantieEquipement.fin);
    const nDebut = String(garantieEquipement.debut).slice(0, 10);
    const nMois = Math.max(1, (f.getFullYear() - d.getFullYear()) * 12 + (f.getMonth() - d.getMonth()));
    setDebut(nDebut);
    setMois(String(nMois));
    envoyer(corpsActuel({ sousGarantie: true, garantieDebut: nDebut, garantieMois: nMois }));
  };

  const reprendreEquipement = () => {
    setDebut('');
    setMois('');
    envoyer(corpsActuel({ sousGarantie: true, garantieDebut: null, garantieMois: null }));
  };

  return (
    <li className={`eqa-ligne ${etat === 'erreur' ? 'is-erreur' : ''} ${coche ? 'is-coche' : ''}`}>
      <div className="eqa-article">
        <input type="checkbox" className="eqa-case" checked={!!coche} onChange={onCocher}
          aria-label={t('Sélectionner {a}', { a: article?.designation || t('Article #{id}', { id: ligne.prestataireArticlesId }) })} />
        <span className="eqa-avatar" aria-hidden="true"><Package size={17} strokeWidth={2} /></span>
        <span className="eqa-article__texte">
          <strong>{article?.designation || t('Article #{id}', { id: ligne.prestataireArticlesId })}</strong>
          <span className="eqa-meta">
            {article?.code && <span className="eqa-code">{article.code}</span>}
            {horsDepot && <span className="eqa-hors"><AlertTriangle size={11} aria-hidden="true" /> {t('Absent du dépôt de maintenance')}</span>}
          </span>
        </span>
      </div>
      {peutModifier ? (
        <>
          <span className="eqa-qte-cadre">
            <span className="eqa-qte-signe" aria-hidden="true">×</span>
            <input className="eqa-qte" type="number" min="0" step="any" inputMode="decimal" value={quantite}
              onChange={(e) => setQuantite(e.target.value)} onBlur={enregistrer} aria-label={t('Quantité')} />
          </span>
          <div className="eqa-garantie">
            {/* <label className="eqa-garantie-case">
              <input type="checkbox" checked={garantie} onChange={(e) => basculerGarantie(e.target.checked)} />
              {t('Sous garantie')}
            </label> */}
            {/* <button type="button" className={`eqa-garantie-puce ${garantie ? 'is-actif' : ''}`} aria-pressed={garantie} */}
            {/* onClick={() => basculerGarantie(!garantie)}> */}
            {/* <ShieldCheck size={14} strokeWidth={2.2} aria-hidden="true" /> {garantie ? t('Sous garantie') : t('Sans garantie')} */}
            {/* </button> */}
            <button type="button" role="switch" aria-checked={garantie} className={`eqa-gar-switch ${garantie ? 'is-actif' : ''}`}
              onClick={() => basculerGarantie(!garantie)}>
              <span className="eqa-gar-switch__piste" aria-hidden="true"><span className="eqa-gar-switch__pouce" /></span>
              {garantie ? t('Sous garantie') : t('Sans garantie')}
            </button>
            {suitEquipement && (
              <span className="eqa-garantie-equip">
                {t('Garantie de l’équipement : du {d} au {f}', { d: dateIso(garantieEquipement.debut).toLocaleDateString(locale()), f: dateIso(garantieEquipement.fin).toLocaleDateString(locale()) })}
                <button type="button" className="eqa-lien" onClick={datesPropres}>{t('Saisir d’autres dates')}</button>
              </span>
            )}
            {garantie && !suitEquipement && (
              <div className="eqa-garantie-champs">
                <input type="date" value={debut} onChange={(e) => setDebut(e.target.value)} onBlur={enregistrer} aria-label={t('Début de garantie')} />
                <span className="eqa-garantie-mois">
                  <input type="number" min="1" max="600" step="1" value={mois} onChange={(e) => setMois(e.target.value)} onBlur={enregistrer} aria-label={t('Durée en mois')} />
                  {t('mois')}
                </span>
                {garantieEquipementConnue(garantieEquipement) && (
                  <button type="button" className="eqa-lien" onClick={reprendreEquipement}>{t('Reprendre la garantie de l’équipement')}</button>
                )}
              </div>
            )}
            {garantie && <BadgeGarantie ligne={vue} garantieEquipement={garantieEquipement} />}
          </div>
          <input className="eqa-note" type="text" maxLength={500} value={note} placeholder={t('Note (ex. à changer tous les 6 mois)')}
            onChange={(e) => setNote(e.target.value)} onBlur={enregistrer} aria-label={t('Note')} />
          <span className="eqa-actions">
            {etat === 'envoi' && <Loader2 size={14} className="spinner" aria-label={t('Enregistrement…')} />}
            <button type="button" className="eqa-retirer" onClick={() => onRetirer(ligne.id)} aria-label={t('Retirer l’article')} title={t('Retirer l’article')}>
              <Trash2 size={15} />
            </button>
          </span>
        </>
      ) : (
        <>
          <span className="eqa-qte-lecture">× {Number(ligne.quantite ?? 1).toLocaleString(locale())}</span>
          <span className="eqa-garantie"><BadgeGarantie ligne={ligne} garantieEquipement={garantieEquipement} /></span>
          <span className="eqa-note-lecture">{ligne.note || '—'}</span>
          <span />
        </>
      )}
    </li>
  );
}

export default function EquipementArticles({ equipementId, equipementNom = '', peutModifier = true, onCompte, garantieEquipement = null }) {
  const [lignes, setLignes] = useState(null);
  const [articles, setArticles] = useState([]);
  const [noms, setNoms] = useState({});
  const [ajout, setAjout] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [info, setInfo] = useState(null);
  const [fenetreModele, setFenetreModele] = useState(null);
  const [modeles, setModeles] = useState([]);
  const demandes = useRef(new Set());
  const [coches, setCoches] = useState([]);
  const [besoin, setBesoin] = useState(null);
  const [menuModeles, setMenuModeles] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuModeles) return undefined;
    const dehors = (e) => { if (!menuRef.current?.contains(e.target)) setMenuModeles(false); };
    const echap = (e) => { if (e.key === 'Escape') setMenuModeles(false); };
    document.addEventListener('mousedown', dehors);
    document.addEventListener('keydown', echap);
    return () => { document.removeEventListener('mousedown', dehors); document.removeEventListener('keydown', echap); };
  }, [menuModeles]);

  const ouvrirAppliquer = () => {
    modeleArticlesService.liste().then(setModeles).catch(() => setModeles([]));
    setFenetreModele('appliquer');
  };

  const charger = () => equipementArticleService.lister(equipementId)
    .then((l) => { setLignes(l); setErreur(null); })
    .catch(() => { setLignes([]); setErreur(t('Les articles de l’équipement n’ont pas pu être chargés.')); });

  useEffect(() => {
    let actif = true;
    equipementArticleService.lister(equipementId)
      .then((l) => { if (actif) { setLignes(l); setErreur(null); } })
      .catch(() => { if (actif) { setLignes([]); setErreur(t('Les articles de l’équipement n’ont pas pu être chargés.')); } });
    obtenirArticlesMaintenance()
      .then((a) => { if (actif) setArticles(listeArticles(a)); })
      .catch(() => {});
    return () => { actif = false; };
  }, [equipementId]);

  const trouver = (id) => articles.find((a) => String(a.id) === String(id)) || noms[String(id)] || null;

  useEffect(() => {
    if (!lignes?.length) return;
    const manquants = lignes.map((l) => String(l.prestataireArticlesId))
      .filter((id) => !articles.some((a) => String(a.id) === id) && !demandes.current.has(id));
    if (!manquants.length) return;
    manquants.forEach((id) => demandes.current.add(id));
    prestataireArticleService.getParIds(manquants)
      .then((parId) => setNoms((n) => ({ ...n, ...(parId || {}) })))
      .catch(() => {});
  }, [lignes, articles]);

  const ajouter = (a) => {
    setAjout(false);
    if ((lignes || []).some((l) => String(l.prestataireArticlesId) === String(a.id))) return;
    setNoms((n) => ({ ...n, [String(a.id)]: a }));
    equipementArticleService.ajouter(equipementId, { prestataireArticlesId: a.id, quantite: 1 })
      .then(charger)
      .catch((e) => setErreur(e?.response?.data?.message || t('L’article n’a pas pu être ajouté.')));
  };

  const enregistrer = (id, corps) => equipementArticleService.modifier(id, corps)
    .then((maj) => setLignes((l) => (l || []).map((x) => (x.id === id ? { ...x, ...maj } : x))));

  const retirer = (id) => {
    setLignes((l) => (l || []).filter((x) => x.id !== id));
    equipementArticleService.retirer(id).catch(() => { setErreur(t('L’article n’a pas pu être retiré.')); charger(); });
  };

  const nb = lignes?.length ?? 0;
  const cochees = (lignes || []).filter((l) => coches.includes(l.id));
  const toutCoche = nb > 0 && cochees.length === nb;
  const basculer = (id) => setCoches((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const exprimerBesoin = () => {
    setBesoin(cochees.map((l) => {
      const a = trouver(l.prestataireArticlesId) || {};
      return {
        prestataireArticlesId: l.prestataireArticlesId,
        designation: a.designation,
        qte: Number(l.quantite) > 0 ? Number(l.quantite) : 1,
        prixAchat: a.prixAchat,
        tva: a.tva,
        unite: a.uniteStock || a.unite,
        depotId: a.depotId,
      };
    }));
  };

  useEffect(() => {
    if (lignes != null) onCompte?.(lignes.length);
  }, [lignes]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="eq-bloc eqa-bloc">
      <header className="eq-bloc-entete">
        <h2><Boxes size={18} /> {t('Articles de maintenance')}{nb > 0 && <span className="eqa-nb">{nb}</span>}</h2>
        {peutModifier && (
          <span className="eqa-modeles">
            {/* {nb > 0 && (
              <button type="button" className="eqa-secondaire" onClick={() => setFenetreModele('creer')}>
                <Save size={15} aria-hidden="true" /> {t('Enregistrer comme modèle')}
              </button>
            )}
            <button type="button" className="eqa-secondaire" onClick={ouvrirAppliquer}>
              <Layers size={15} aria-hidden="true" /> {t('Appliquer un modèle')}
            </button>
            {!ajout && (
              <button type="button" className="eqa-ajouter" onClick={() => setAjout(true)}>
                <Plus size={15} aria-hidden="true" /> {t('Ajouter un article')}
              </button>
            )} */}
            {/* {nb > 0 && ( */}
            {/* <button type="button" className="cl-action cl-action--gris" onClick={() => setFenetreModele('creer')}> */}
            {/* <Save size={18} aria-hidden="true" /> <span>{t('Enregistrer comme modèle')}</span> */}
            {/* </button> */}
            {/* )} */}
            {/* <button type="button" className="cl-action cl-action--gris" onClick={ouvrirAppliquer}> */}
            {/* <Layers size={18} aria-hidden="true" /> <span>{t('Appliquer un modèle')}</span> */}
            {/* </button> */}
            <span className="eqa-menu" ref={menuRef}>
              <button type="button" className={`eqa-btn eqa-btn--contour ${menuModeles ? 'is-ouvert' : ''}`} aria-haspopup="menu" aria-expanded={menuModeles}
                onClick={() => setMenuModeles((o) => !o)}>
                <Layers size={16} aria-hidden="true" /> {t('Modèles')} <ChevronDown size={15} className="eqa-btn__fleche" aria-hidden="true" />
              </button>
              {menuModeles && (
                <span className="eqa-menu__liste" role="menu">
                  <button type="button" role="menuitem" disabled={nb === 0} title={nb === 0 ? t('Ajoutez d’abord des articles') : undefined}
                    onClick={() => { setMenuModeles(false); setFenetreModele('creer'); }}>
                    <Save size={15} aria-hidden="true" /> {t('Enregistrer comme modèle')}
                  </button>
                  <button type="button" role="menuitem" onClick={() => { setMenuModeles(false); ouvrirAppliquer(); }}>
                    <Layers size={15} aria-hidden="true" /> {t('Appliquer un modèle')}
                  </button>
                </span>
              )}
            </span>
            {/* <button type="button" className="cl-action cl-action--gris" onClick={() => setBesoin([])}
              title={t('Pour un article absent du dépôt ou un nouvel article (dans « Autres besoins »)')}>
              <ClipboardList size={18} aria-hidden="true" /> <span>{t('Exprimer un besoin')}</span>
            </button> */}
            {/* {!ajout && ( */}
            {/*   <button type="button" className="cl-action cl-action--teal" onClick={() => setAjout(true)}> */}
            {/*     <Plus size={18} aria-hidden="true" /> <span>{t('Ajouter un article')}</span> */}
            {/*   </button> */}
            {/* )} */}
            {!ajout && (
              <button type="button" className="eqa-btn eqa-btn--plein" onClick={() => setAjout(true)}>
                <Plus size={16} aria-hidden="true" /> {t('Ajouter un article')}
              </button>
            )}
          </span>
        )}
      </header>
      {erreur && <p className="eqa-erreur" role="alert">{erreur}</p>}
      {info && <p className="eqa-info" role="status">{info}</p>}
      {fenetreModele === 'creer' && (
        <NouveauModeleArticles ouvert equipement={{ id: equipementId, designation: equipementNom }}
          onFermer={() => setFenetreModele(null)}
          onCree={(m) => { setFenetreModele(null); setInfo(t('Modèle « {m} » créé : retrouvez-le dans Paramètres › Modèles d’articles.', { m: m.libelle })); }} />
      )}
      {fenetreModele === 'appliquer' && (
        <AppliquerModeleArticles ouvert modeles={modeles} equipementsInitiaux={[{ id: equipementId, designation: equipementNom || `#${equipementId}` }]}
          onFermer={() => setFenetreModele(null)}
          onApplique={() => charger()} />
      )}
      {ajout && (
        <div className="eqa-choix">
          <ChoixArticle ouvert articles={articles} valeur="" onFermer={() => setAjout(false)} onChoisir={ajouter}
            onExprimerBesoin={() => { setAjout(false); setBesoin([]); }} />
        </div>
      )}
      {lignes == null ? (
        <p className="eqa-vide"><Loader2 size={15} className="spinner" /> {t('Chargement…')}</p>
      ) : nb === 0 ? (
        <p className="eqa-vide">{t('Aucun article de maintenance pour cet équipement.')}</p>
      ) : (
        <>
        {cochees.length > 0 && (
          <div className="eqa-selection" role="status">
            <span>{t('{n} article(s) sélectionné(s)', { n: cochees.length })}</span>
            <button type="button" className="eqa-lien" onClick={() => setCoches([])}>{t('Tout désélectionner')}</button>
            <button type="button" className="cl-action cl-action--teal" onClick={exprimerBesoin}>
              <ClipboardList size={18} aria-hidden="true" /> <span>{t('Exprimer le besoin ({n})', { n: cochees.length })}</span>
            </button>
          </div>
        )}
        <ul className="eqa-liste">
          <li className="eqa-ligne eqa-ligne--tete">
            <span className="eqa-tete-article">
              <input type="checkbox" className="eqa-case" checked={toutCoche} onChange={() => setCoches(toutCoche ? [] : lignes.map((l) => l.id))}
                aria-label={toutCoche ? t('Tout désélectionner') : t('Tout sélectionner')} />
              {t('Article')}
            </span><span>{t('Quantité')}</span><span>{t('Garantie')}</span><span>{t('Note')}</span><span />
          </li>
          {lignes.map((l) => (
            <LigneArticle key={l.id} ligne={l} article={trouver(l.prestataireArticlesId)}
              horsDepot={articles.length > 0 && !articles.some((a) => String(a.id) === String(l.prestataireArticlesId))}
              peutModifier={peutModifier} onEnregistrer={enregistrer} onRetirer={retirer} garantieEquipement={garantieEquipement}
              coche={coches.includes(l.id)} onCocher={() => basculer(l.id)} />
          ))}
        </ul>
        </>
      )}
      <PieceEditor
        ouvert={besoin != null}
        type="BESOIN"
        bonMaintenance={null}
        lignesInitiales={besoin || []}
        onFermer={() => setBesoin(null)}
        onCree={() => { setBesoin(null); setCoches([]); setInfo(t('L’expression des besoins a été créée.')); }}
      />
    </section>
  );
}

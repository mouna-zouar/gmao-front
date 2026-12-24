import { useEffect, useState } from 'react';
// import { Plus, X } from 'lucide-react';
// import { AlertTriangle, Check, Loader2, Plus, Sparkles, X } from 'lucide-react';
// import { AlertTriangle, Building2, Check, ChevronRight, Loader2, Package, Plus, Search, ShieldCheck, Sparkles, X } from 'lucide-react';
import { AlertTriangle, Building2, Check, ChevronRight, ClipboardList, Loader2, Package, Plus, Search, ShieldCheck, Sparkles, X } from 'lucide-react';
import ContactFournisseur from './ContactFournisseur';
import PieceEditor from '../../ui/PieceEditor/PieceEditor';
import pieceLigneService from '../../../services/PieceLigneService';
import prestataireArticleService from '../../../services/prestataireArticleService';
import suggestionArticlesService from '../../../services/suggestionArticlesService';
import ChoixArticle, { ChampArticle } from './ChoixArticle';
import { BmfNombre, BmfStock } from './BmdCommun';
import { t, locale } from '../../../i18n';
import './PiecesTacheChamp.css';

// function LignePiece({ index, piece, article, verrou, onQte, onRetirer }) {
function LignePiece({ index, piece, article, verrou, onQte, onRetirer, horsDepot = false }) {
  const [stock, setStock] = useState({ id: null, qte: null });
  const id = piece.prestataireArticlesId;

  useEffect(() => {
    if (!id) return undefined;
    let annule = false;
    pieceLigneService.getQuantiteDisponible(id)
      .then((q) => { if (!annule) setStock({ id, qte: q }); })
      .catch(() => { if (!annule) setStock({ id, qte: null }); });
    return () => { annule = true; };
  }, [id]);

  const qteValidee = verrou?.qteValidee ?? null;
  const tropBas = qteValidee != null && piece.qte !== '' && Number(piece.qte) < qteValidee;

  return (
    <div className={`ptc-ligne ${verrou ? 'is-verrou' : ''}`}>
      <span className="ptc-num">{index + 1}</span>
      <div className="ptc-article">
        <ChampArticle article={article ?? { id, designation: t('Article #{id}', { id }) }} documents={verrou?.documentsValides} />
        <BmfStock verification={stock.id !== id} quantite={stock.qte} demande={piece.qte} />
        {horsDepot && <span className="ptc-sugg-hors"><AlertTriangle size={11} aria-hidden="true" /> {t('Absent du dépôt de maintenance')}</span>}
      </div>
      <div className="ptc-qte">
        <BmfNombre
          id={`tache-piece-qte-${index}`}
          value={piece.qte}
          onChange={onQte}
          min={qteValidee != null ? String(qteValidee) : '0'}
          placeholder={t('Qté')}
        />
        {qteValidee != null && (
          <small className={tropBas ? 'ptc-alerte' : 'ptc-aide'}>{t('Min. {n} (déjà validé)', { n: qteValidee })}</small>
        )}
      </div>
      {verrou ? <span className="ptc-vide" /> : (
        <button type="button" className="ptc-retirer" onClick={onRetirer} aria-label={t('Retirer la pièce')}><X size={15} /></button>
      )}
    </div>
  );
}

const NIVEAUX = {
  EQUIPEMENT: 'même équipement',
  TYPE: 'même type d’équipement',
  FAMILLE: 'même famille',
};

function Suggestions({ bonId, pieces, trouver, onAjouter, onFermer }) {
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [noms, setNoms] = useState({});
  const [choix, setChoix] = useState({});

  useEffect(() => {
    let annule = false;
    suggestionArticlesService.lister(bonId)
      .then((d) => {
        if (annule) return;
        setDonnees(d);
        // const manquants = (d?.suggestions || []).map((s) => s.prestataireArticlesId).filter((id) => !trouver(id));
        const manquants = [...(d?.articlesEquipement || []), ...(d?.suggestions || [])].map((s) => s.prestataireArticlesId).filter((id) => !trouver(id));
        if (manquants.length) {
          prestataireArticleService.getParIds(manquants)
            .then((parId) => { if (!annule) setNoms(parId || {}); })
            .catch(() => {});
        }
      })
      .catch(() => { if (!annule) setErreur(t('Les suggestions n’ont pas pu être chargées.')); });
    return () => { annule = true; };
  }, [bonId]); // eslint-disable-line react-hooks/exhaustive-deps

  const deja = new Set(pieces.map((p) => String(p.prestataireArticlesId)));
  const propres = (donnees?.articlesEquipement || []).map((a) => {
    const id = String(a.prestataireArticlesId);
    const article = trouver(id);
    return { id, qteProposee: a.qte, note: a.note, propre: true, article: article || noms[id] || null, horsDepot: !article, deja: deja.has(id) };
  });
  const idsPropres = new Set(propres.map((p) => p.id));
  // const lignes = (donnees?.suggestions || []).map((s) => {
  const lignes = (donnees?.suggestions || []).filter((s) => !idsPropres.has(String(s.prestataireArticlesId))).map((s) => {
    const id = String(s.prestataireArticlesId);
    const article = trouver(id);
    return { ...s, id, article: article || noms[id] || null, horsDepot: !article, deja: deja.has(id) };
  });
  const toutes = [...propres, ...lignes];
  // const selection = lignes.filter((l) => choix[l.id] && !l.deja);
  const selection = toutes.filter((l) => choix[l.id] && !l.deja);
  const date = (iso) => (iso ? new Date(iso).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }) : null);
  const element = (l) => (
    <li key={l.id} className={l.deja ? 'is-deja' : ''}>
      <label>
        <input type="checkbox" disabled={l.deja} checked={l.deja || !!choix[l.id]}
          onChange={(e) => setChoix((c) => ({ ...c, [l.id]: e.target.checked }))} />
        <span className="ptc-sugg-corps">
          <span className="ptc-sugg-nom">
            {l.article?.designation || t('Article #{id}', { id: l.id })}
            {l.article?.code && <small> · {l.article.code}</small>}
          </span>
          <span className="ptc-sugg-raison">
            {l.propre ? (l.note || t('Prévu pour cet équipement')) : (
              <>
                {t('Utilisé {n} fois', { n: l.nbBons })} · {t(NIVEAUX[l.niveau] || '')}
                {date(l.derniereUtilisation) && ` · ${t('dernière fois le {d}', { d: date(l.derniereUtilisation) })}`}
                {l.dernierBonNum && ` (${l.dernierBonNum})`}
              </>
            )}
          </span>
          {l.horsDepot && !l.deja && <span className="ptc-sugg-hors"><AlertTriangle size={11} aria-hidden="true" /> {t('Absent du dépôt de maintenance')}</span>}
        </span>
        <span className="ptc-sugg-qte">{l.deja ? <><Check size={13} /> {t('Déjà ajouté')}</> : `× ${Number(l.qteProposee).toLocaleString(locale())}`}</span>
      </label>
    </li>
  );

  return (
    <div className="ptc-sugg" role="region" aria-label={t('Suggestions de l’assistant')}>
      <div className="ptc-sugg-tete">
        <span className="ptc-sugg-titre"><Sparkles size={15} aria-hidden="true" /> {t('Suggestions de l’assistant')}</span>
        <button type="button" className="ptc-sugg-fermer" onClick={onFermer} aria-label={t('Fermer')}><X size={15} /></button>
      </div>
      {donnees && (
        <p className="ptc-sugg-aide">
          {donnees.nbBonsAnalyses > 0
            ? t('D’après {n} maintenance(s) précédente(s) de cet équipement, du même type ou de la même famille{f}.', { n: donnees.nbBonsAnalyses, f: donnees.famille ? ` (${donnees.famille})` : '' })
            : t('Aucune maintenance précédente trouvée pour cet équipement, son type ou sa famille.')}
        </p>
      )}
      {/*
            {erreur ? <p className="ptc-alerte">{erreur}</p>
              : !donnees ? <p className="ptc-sugg-charge"><Loader2 size={15} className="spinner" /> {t('Recherche dans l’historique…')}</p>
                : lignes.length === 0 ? (donnees.nbBonsAnalyses > 0 && <p className="ptc-aucune">{t('Aucun article utilisé lors de ces maintenances.')}</p>)
                  : (
                    <ul className="ptc-sugg-liste">
                      {lignes.map((l) => (
                        <li key={l.id} className={l.deja ? 'is-deja' : ''}>
                          <label>
                            <input type="checkbox" disabled={l.deja} checked={l.deja || !!choix[l.id]}
                              onChange={(e) => setChoix((c) => ({ ...c, [l.id]: e.target.checked }))} />
                            <span className="ptc-sugg-corps">
                              <span className="ptc-sugg-nom">
                                {l.article?.designation || t('Article #{id}', { id: l.id })}
                                {l.article?.code && <small> · {l.article.code}</small>}
                              </span>
                              <span className="ptc-sugg-raison">
                                {t('Utilisé {n} fois', { n: l.nbBons })} · {t(NIVEAUX[l.niveau] || '')}
                                {date(l.derniereUtilisation) && ` · ${t('dernière fois le {d}', { d: date(l.derniereUtilisation) })}`}
                                {l.dernierBonNum && ` (${l.dernierBonNum})`}
                              </span>
                              {l.horsDepot && !l.deja && <span className="ptc-sugg-hors"><AlertTriangle size={11} aria-hidden="true" /> {t('Absent du dépôt de maintenance')}</span>}
                            </span>
                            <span className="ptc-sugg-qte">{l.deja ? <><Check size={13} /> {t('Déjà ajouté')}</> : `× ${Number(l.qteProposee).toLocaleString(locale())}`}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
      */}
      {propres.length > 0 && (
        <>
          <p className="ptc-sugg-groupe">{t('Articles de l’équipement')}</p>
          <ul className="ptc-sugg-liste">{propres.map(element)}</ul>
        </>
      )}
      {erreur ? <p className="ptc-alerte">{erreur}</p>
        : !donnees ? <p className="ptc-sugg-charge"><Loader2 size={15} className="spinner" /> {t('Recherche dans l’historique…')}</p>
          : lignes.length === 0 ? (donnees.nbBonsAnalyses > 0 && propres.length === 0 && <p className="ptc-aucune">{t('Aucun article utilisé lors de ces maintenances.')}</p>)
            : (
              <>
                {propres.length > 0 && <p className="ptc-sugg-groupe">{t('D’après l’historique')}</p>}
                <ul className="ptc-sugg-liste">{lignes.map(element)}</ul>
              </>
            )}
      {toutes.length > 0 && (
        <div className="ptc-sugg-pied">
          <button type="button" className="ptc-sugg-tout" onClick={() => setChoix(Object.fromEntries(toutes.filter((l) => !l.deja).map((l) => [l.id, true])))}>
            {t('Tout cocher')}
          </button>
          <button type="button" className="ptc-sugg-ajouter" disabled={selection.length === 0}
            onClick={() => onAjouter(selection.map((l) => ({ article: l.article || { id: l.id, designation: t('Article #{id}', { id: l.id }) }, qte: l.qteProposee })))}>
            <Plus size={15} /> {t('Ajouter la sélection ({n})', { n: selection.length })}
          </button>
        </div>
      )}
    </div>
  );
}

const dateCourte = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T00:00:00`).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');

// function ArticlesEquipement({ donnees, pieces, nomArticle, onAjouter, onContacter, onAutres, onFermer }) {
function ArticlesEquipement({ donnees, pieces, nomArticle, onAjouter, onContacter, onAutres, onFermer, estHorsDepot, onExprimerBesoin }) {
  const deja = new Set(pieces.map((p) => String(p.prestataireArticlesId)));
  const [coches, setCoches] = useState([]);
  const libres = donnees.articles.map((a) => String(a.prestataireArticlesId)).filter((id) => !deja.has(id));
  const cochables = coches.filter((id) => !deja.has(id));
  const tout = libres.length > 0 && libres.every((id) => cochables.includes(id));
  const basculer = (id) => setCoches((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const ajouter = () => {
    onAjouter(donnees.articles.filter((a) => cochables.includes(String(a.prestataireArticlesId)))
      .map((a) => ({ article: nomArticle(String(a.prestataireArticlesId)), qte: a.qte })));
    setCoches([]);
  };
  return (
    <div className="ptc-eq" role="region" aria-label={t('Articles de l’équipement')}>
      <div className="ptc-eq-tete">
        <span className="ptc-eq-titre"><Package size={15} aria-hidden="true" /> {t('Articles de l’équipement')}</span>
        <span className="ptc-eq-tete__droite">
          {libres.length > 1 && (
            <button type="button" className="ptc-eq-tout" onClick={() => setCoches(tout ? [] : libres)}>
              {tout ? t('Tout désélectionner') : t('Tout sélectionner')}
            </button>
          )}
          <button type="button" className="ptc-sugg-fermer" onClick={onFermer} aria-label={t('Fermer')}><X size={15} /></button>
        </span>
      </div>
      <ul className="ptc-eq-liste">
        {donnees.articles.map((a) => {
          const id = String(a.prestataireArticlesId);
          const article = nomArticle(id);
          const ajoute = deja.has(id);
          const coche = !ajoute && cochables.includes(id);
          return (
            <li key={id}>
              <label className={`ptc-eq-ligne ${a.garantieValide ? 'is-garantie' : ''} ${coche ? 'is-coche' : ''} ${ajoute ? 'is-ajoute' : ''}`}>
                <input type="checkbox" className="ptc-eq-case" checked={coche || ajoute} disabled={ajoute} onChange={() => basculer(id)} />
                <span className="ptc-eq-corps">
                  <span className="ptc-eq-nom">
                    {article.designation}
                    {article.code && <small> · {article.code}</small>}
                  </span>
                  {a.note && <span className="ptc-eq-note">{a.note}</span>}
                  {estHorsDepot?.(id) && <span className="ptc-sugg-hors"><AlertTriangle size={11} aria-hidden="true" /> {t('Absent du dépôt de maintenance')}</span>}
                </span>
                {a.garantieValide ? (
                  <span className="ptc-eq-garantie is-valide"><ShieldCheck size={12} aria-hidden="true" /> {t('Sous garantie jusqu’au {d}', { d: dateCourte(a.garantieFin) })}</span>
                ) : a.sousGarantie && a.garantieFin ? (
                  <span className="ptc-eq-garantie is-expiree">{t('Garantie expirée le {d}', { d: dateCourte(a.garantieFin) })}</span>
                ) : null}
                {a.garantieValide && (
                  <button type="button" className="ptc-eq-contacter" onClick={(e) => { e.preventDefault(); onContacter(); }} disabled={!donnees.fournisseurId}
                    title={!donnees.fournisseurId ? t('Aucun fournisseur n’est renseigné pour cet équipement.') : (donnees.fournisseurNom || undefined)}>
                    <Building2 size={14} aria-hidden="true" /> {t('Contacter le fournisseur')}
                  </button>
                )}
                <span className="ptc-eq-qte">{ajoute ? <><Check size={13} /> {t('Déjà ajouté')}</> : `× ${Number(a.qte).toLocaleString(locale())}`}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {cochables.length > 0 && (
        <div className="ptc-eq-selection">
          <span>{t('{n} article(s) sélectionné(s)', { n: cochables.length })}</span>
          {onExprimerBesoin && (
            <button type="button" className="ptc-eq-selection__besoin" onClick={() => {
              onExprimerBesoin(donnees.articles.filter((a) => cochables.includes(String(a.prestataireArticlesId)))
                .map((a) => ({ article: nomArticle(String(a.prestataireArticlesId)), qte: a.qte })));
              setCoches([]);
            }}>
              <ClipboardList size={15} aria-hidden="true" /> {t('Exprimer le besoin ({n})', { n: cochables.length })}
            </button>
          )}
          <button type="button" className="ptc-eq-selection__ajouter" onClick={ajouter}>
            <Plus size={15} aria-hidden="true" /> {t('Ajouter ({n})', { n: cochables.length })}
          </button>
        </div>
      )}
      <button type="button" className="ptc-eq-autres" onClick={onAutres}>
        <Search size={15} aria-hidden="true" />
        <span>{t('Autres articles')}</span>
        <ChevronRight size={15} className="rtl-miroir ptc-eq-autres__fleche" aria-hidden="true" />
      </button>
    </div>
  );
}

// export default function PiecesTacheChamp({ pieces, onChange, articles, verrous, articlesConnus }) {
export default function PiecesTacheChamp({ pieces, onChange, articles, verrous, articlesConnus, bonId = null }) {
  const [ajout, setAjout] = useState(false);
  const [suggestions, setSuggestions] = useState(false);
  const trouver = (id) => (articles || []).find((a) => String(a.id) === String(id)) ?? articlesConnus?.[String(id)];
  const [equipement, setEquipement] = useState(null);
  const [nomsEquipement, setNomsEquipement] = useState({});
  const [chargementEquipement, setChargementEquipement] = useState(false);
  const [contact, setContact] = useState(false);
  const [besoin, setBesoin] = useState(null);
  const [infoBesoin, setInfoBesoin] = useState(null);
  const estHorsDepot = (id) => (articles || []).length > 0 && !(articles || []).some((a) => String(a.id) === String(id));
  const exprimerBesoin = (liste) => {
    setAjout(false);
    setInfoBesoin(null);
    setBesoin(liste.map(({ article, qte }) => ({
      prestataireArticlesId: Number(article.id ?? article.prestataireArticlesId),
      designation: article.designation,
      qte: Number(qte) > 0 ? Number(qte) : 1,
      prixAchat: article.prixAchat,
      tva: article.tva,
      unite: article.uniteStock || article.unite,
      depotId: article.depotId,
    })));
  };
  const absentes = pieces.filter((p) => p.prestataireArticlesId && estHorsDepot(p.prestataireArticlesId));

  const nomArticle = (id) => trouver(id) || nomsEquipement[String(id)] || { id: String(id), designation: t('Article #{id}', { id }) };

  const ouvrirAjout = async () => {
    if (!bonId) { setAjout('tous'); return; }
    let donnees = equipement;
    if (!donnees) {
      setChargementEquipement(true);
      try {
        donnees = await suggestionArticlesService.articlesEquipement(bonId);
        setEquipement(donnees);
        const manquants = (donnees?.articles || []).map((a) => a.prestataireArticlesId).filter((id) => !trouver(id));
        if (manquants.length) prestataireArticleService.getParIds(manquants).then((parId) => setNomsEquipement(parId || {})).catch(() => {});
      } catch {
        donnees = null;
      } finally {
        setChargementEquipement(false);
      }
    }
    setAjout(donnees?.articles?.length ? 'equipement' : 'tous');
  };


  const choisir = (a) => {
    const i = pieces.findIndex((p) => String(p.prestataireArticlesId) === String(a.id));
    if (i >= 0) {
      onChange(pieces.map((p, k) => (k === i ? { ...p, qte: String(Number(p.qte || 0) + 1) } : p)), a);
    } else {
      onChange([...pieces, { prestataireArticlesId: String(a.id), qte: '1' }], a);
    }
    setAjout(false);
  };

  const ajouterPlusieurs = (liste) => {
    let suivantes = pieces;
    liste.forEach(({ article, qte }) => {
      const q = Math.max(1, Number(qte) || 1);
      const i = suivantes.findIndex((p) => String(p.prestataireArticlesId) === String(article.id));
      suivantes = i >= 0
        ? suivantes.map((p, k) => (k === i ? { ...p, qte: String(Number(p.qte || 0) + q) } : p))
        : [...suivantes, { prestataireArticlesId: String(article.id), qte: String(q) }];
      onChange(suivantes, article);
    });
    setAjout(false);
  };

  return (
    <div className="ptc">
      {pieces.length === 0 && !ajout && <p className="ptc-aucune">{t('Aucune pièce pour cette tâche.')}</p>}
      {pieces.map((p, i) => (
        <LignePiece
          key={p.prestataireArticlesId}
          index={i}
          piece={p}
          article={trouver(p.prestataireArticlesId)}
          verrou={verrous?.[String(p.prestataireArticlesId)]}
          onQte={(v) => onChange(pieces.map((x, k) => (k === i ? { ...x, qte: v } : x)))}
          onRetirer={() => onChange(pieces.filter((_, k) => k !== i))}
          horsDepot={estHorsDepot(p.prestataireArticlesId)}
        />
      ))}
      {absentes.length > 0 && (
        <div className="ptc-besoin">
          <span><AlertTriangle size={14} aria-hidden="true" /> {t('{n} article(s) absent(s) du dépôt de maintenance', { n: absentes.length })}</span>
          <button type="button" className="ptc-eq-selection__besoin" onClick={() => exprimerBesoin(absentes.map((p) => ({ article: nomArticle(p.prestataireArticlesId), qte: p.qte })))}>
            <ClipboardList size={15} aria-hidden="true" /> {t('Exprimer le besoin ({n})', { n: absentes.length })}
          </button>
        </div>
      )}
      {infoBesoin && <p className="ptc-besoin-info" role="status"><Check size={14} aria-hidden="true" /> {infoBesoin}</p>}
      {suggestions && bonId && (
        <Suggestions bonId={bonId} pieces={pieces} trouver={trouver} onFermer={() => setSuggestions(false)}
          onAjouter={(liste) => {
            let suivantes = pieces;
            liste.forEach(({ article, qte }) => {
              if (suivantes.some((p) => String(p.prestataireArticlesId) === String(article.id))) return;
              suivantes = [...suivantes, { prestataireArticlesId: String(article.id), qte: String(qte || 1) }];
              onChange(suivantes, article);
            });
            setSuggestions(false);
          }} />
      )}
      {/* {ajout ? ( */}
      {/*   <ChoixArticle ouvert articles={articles} valeur="" onFermer={() => setAjout(false)} onChoisir={choisir} /> */}
      {/* ) : ( */}
      {/*   <button type="button" className="ptc-ajouter" onClick={() => setAjout(true)}> */}
      {/*     <Plus size={16} aria-hidden="true" /> {t('Ajouter une pièce')} */}
      {/*   </button> */}
      {/* )} */}
      {/* {ajout ? (
        <ChoixArticle ouvert articles={articles} valeur="" onFermer={() => setAjout(false)} onChoisir={choisir} />
      ) : (
        <div className="ptc-boutons">
          <button type="button" className="ptc-ajouter" onClick={() => setAjout(true)}>
            <Plus size={16} aria-hidden="true" /> {t('Ajouter une pièce')}
          </button> */}
      {ajout === 'equipement' && equipement ? (
        <ArticlesEquipement donnees={equipement} pieces={pieces} nomArticle={nomArticle}
          onAjouter={ajouterPlusieurs} onContacter={() => setContact(true)} onAutres={() => setAjout('tous')} onFermer={() => setAjout(false)}
          estHorsDepot={estHorsDepot} onExprimerBesoin={exprimerBesoin} />
      ) : ajout ? (
        <ChoixArticle ouvert articles={articles} valeur="" onFermer={() => setAjout(false)} onChoisir={choisir}
          onChoisirPlusieurs={(l) => ajouterPlusieurs(l.map((article) => ({ article, qte: 1 })))}
          onExprimerBesoin={() => exprimerBesoin([])} />
      ) : (
        <div className="ptc-boutons">
          <button type="button" className="ptc-ajouter" onClick={ouvrirAjout} disabled={chargementEquipement}>
            {chargementEquipement ? <Loader2 size={16} className="spinner" aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />} {t('Ajouter une pièce')}
          </button>
          {/* {bonId && !suggestions && ( */}
          {/* <button type="button" className="ptc-suggerer" onClick={() => setSuggestions(true)}> */}
          {/* <Sparkles size={16} aria-hidden="true" /> {t('Suggestions de l’assistant')} */}
          {/* </button> */}
          {/* )} */}
        </div>
      )}
      <ContactFournisseur ouvert={contact} fournisseurId={equipement?.fournisseurId} fournisseurNom={equipement?.fournisseurNom}
        bon={{ id: bonId, num: equipement?.bonNum, equipementDesignation: equipement?.equipementDesignation }}
        onFermer={() => setContact(false)} />
      <PieceEditor
        ouvert={besoin != null}
        type="BESOIN"
        bonMaintenance={bonId ? { id: bonId, num: equipement?.bonNum } : null}
        lignesSeules
        lignesInitiales={besoin || []}
        onFermer={() => setBesoin(null)}
        onCree={() => { setBesoin(null); setInfoBesoin(t('L’expression des besoins a été créée.')); }}
      />
    </div>
  );
}

import { useEffect, useState } from 'react';
// import { Plus, X } from 'lucide-react';
import { AlertTriangle, Check, Loader2, Plus, Sparkles, X } from 'lucide-react';
import pieceLigneService from '../../../services/PieceLigneService';
import prestataireArticleService from '../../../services/prestataireArticleService';
import suggestionArticlesService from '../../../services/suggestionArticlesService';
import ChoixArticle, { ChampArticle } from './ChoixArticle';
import { BmfNombre, BmfStock } from './BmdCommun';
import { t, locale } from '../../../i18n';
import './PiecesTacheChamp.css';

function LignePiece({ index, piece, article, verrou, onQte, onRetirer }) {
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

// export default function PiecesTacheChamp({ pieces, onChange, articles, verrous, articlesConnus }) {
export default function PiecesTacheChamp({ pieces, onChange, articles, verrous, articlesConnus, bonId = null }) {
  const [ajout, setAjout] = useState(false);
  const [suggestions, setSuggestions] = useState(false);
  const trouver = (id) => (articles || []).find((a) => String(a.id) === String(id)) ?? articlesConnus?.[String(id)];

  const choisir = (a) => {
    const i = pieces.findIndex((p) => String(p.prestataireArticlesId) === String(a.id));
    if (i >= 0) {
      onChange(pieces.map((p, k) => (k === i ? { ...p, qte: String(Number(p.qte || 0) + 1) } : p)), a);
    } else {
      onChange([...pieces, { prestataireArticlesId: String(a.id), qte: '1' }], a);
    }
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
        />
      ))}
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
      {ajout ? (
        <ChoixArticle ouvert articles={articles} valeur="" onFermer={() => setAjout(false)} onChoisir={choisir} />
      ) : (
        <div className="ptc-boutons">
          <button type="button" className="ptc-ajouter" onClick={() => setAjout(true)}>
            <Plus size={16} aria-hidden="true" /> {t('Ajouter une pièce')}
          </button>
          {bonId && !suggestions && (
            <button type="button" className="ptc-suggerer" onClick={() => setSuggestions(true)}>
              <Sparkles size={16} aria-hidden="true" /> {t('Suggestions de l’assistant')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

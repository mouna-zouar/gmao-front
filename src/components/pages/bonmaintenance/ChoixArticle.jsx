import { useEffect, useMemo, useRef, useState } from 'react';
import { Package, Search, X, ArrowDownAZ, ArrowDown01, Lock, Check, Plus, ClipboardList } from 'lucide-react';
import { obtenirDepots } from '../../../store/referentiels';
// import prestataireArticleService from '../../../services/prestataireArticleService';
import { t, locale } from '../../../i18n';
import './ChoixArticle.css';

const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString(locale(), { maximumFractionDigits: 3 }));

const etatStock = (a) => {
  const qte = Number(a?.qteDisponible ?? 0);
  if (qte <= 0) return 'rupture';
  if (a?.seuil != null && qte <= Number(a.seuil)) return 'seuil';
  return 'ok';
};

export function PastillesValidees({ documents, unite }) {
  if (!documents?.length) return null;
  return (
    <span className="cha-valides">
      {documents.map((d, i) => (
        <span key={`${d.document}-${i}`} className={`cha-valide cha-valide--${d.type === 'Commandé' ? 'cmd' : 'dem'}`}>
          <Lock size={11} aria-hidden="true" />
          {[t(d.type), d.document, d.qte != null ? `${fmt(d.qte)} ${unite || ''}`.trim() : ''].filter(Boolean).join(' · ')}
        </span>
      ))}
    </span>
  );
}

export function ChampArticle({ article, onOuvrir, onRetirer, documents }) {
  const verrouille = Boolean(documents?.length);
  if (!article && verrouille) {
    return (
      <div className="cha-champ cha-champ--verrou">
        <div className="cha-champ__texte">
          <strong>{t('Article validé')}</strong>
          <PastillesValidees documents={documents} />
        </div>
      </div>
    );
  }
  if (!article) {
    return (
      <button type="button" className="cha-champ cha-champ--vide" onClick={onOuvrir}>
        <Package size={16} aria-hidden="true" /> {t('Choisir un article')}
      </button>
    );
  }
  const etat = etatStock(article);
  return (
    <div className={`cha-champ ${verrouille ? 'cha-champ--verrou' : ''}`}>
      <div className="cha-champ__texte">
        <strong>{article.designation || `#${article.id}`}</strong>
        <span>
          {article.code && <>{article.code} · </>}
          <span className={`cha-stock cha-stock--${etat}`}>{fmt(article.qteDisponible)} {article.uniteStock || ''}</span>
        </span>
        {verrouille && <PastillesValidees documents={documents} unite={article.uniteStock} />}
      </div>
      {verrouille ? (
        <Lock size={16} className="cha-cadenas" aria-label={t('Article verrouillé : déjà demandé ou commandé')} />
      ) : onOuvrir && (
        <>
          <button type="button" className="cha-lien" onClick={onOuvrir}>{t('Changer')}</button>
          <button type="button" className="cha-retirer" onClick={onRetirer} aria-label={t('Retirer l’article')}><X size={14} /></button>
        </>
      )}
    </div>
  );
}

export default function ChoixArticle({ ouvert, articles, valeur, onChoisir, onFermer, onChoisirPlusieurs, onExprimerBesoin }) {
  const [coches, setCoches] = useState({});
  const nbCoches = Object.keys(coches).length;
  const basculer = (a) => setCoches((c) => {
    const k = String(a.id);
    const n = { ...c };
    if (n[k]) delete n[k]; else n[k] = a;
    return n;
  });
  const [depots, setDepots] = useState([]);
  const [recherche, setRecherche] = useState('');
  // const [depot, setDepot] = useState(depotParDefaut != null ? String(depotParDefaut) : '');
  const [enStock, setEnStock] = useState(false);
  const [sousSeuil, setSousSeuil] = useState(false);
  const [tri, setTri] = useState('nom');
  const champ = useRef(null);
  // const [parDepot, setParDepot] = useState({ depot: null, liste: [], erreur: false });

  useEffect(() => {
    obtenirDepots().then((l) => setDepots(Array.isArray(l) ? l : (l?.content ?? []))).catch(() => setDepots([]));
  }, []);

  useEffect(() => {
    if (ouvert) setTimeout(() => champ.current?.focus(), 50);
  }, [ouvert]);

  // useEffect(() => {
  //   if (!depot) return undefined;
  //   let annule = false;
  //   prestataireArticleService.getMaintenance({ depotId: depot })
  //     .then((l) => { if (!annule) setParDepot({ depot, liste: l, erreur: false }); })
  //     .catch(() => { if (!annule) setParDepot({ depot, liste: [], erreur: true }); });
  //   return () => { annule = true; };
  // }, [depot]);

  // const depotsAvecArticles = useMemo(() => {
  //   const ids = new Set((articles || []).map((a) => String(a.depotId ?? '')));
  //   return depots.filter((d) => ids.has(String(d.id)));
  // }, [depots, articles]);
  const libelleDepot = (d) => d.nom || d.codeDepots || `#${d.id}`;
  const nomDepot = (id) => {
    const d = depots.find((x) => String(x.id) === String(id));
    return d ? libelleDepot(d) : (id != null ? t('Dépôt #{id}', { id }) : '—');
  };
  // const chargement = Boolean(depot) && parDepot.depot !== depot;
  // const source = useMemo(() => (depot ? (parDepot.depot === depot ? parDepot.liste : []) : articles), [depot, parDepot, articles]);
  const source = articles;

  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    const l = (source || []).filter((a) => {
      if (enStock && Number(a.qteDisponible ?? 0) <= 0) return false;
      if (sousSeuil && etatStock(a) === 'ok') return false;
      if (!q) return true;
      return `${a.designation || ''} ${a.code || ''} ${a.emplacement || ''}`.toLowerCase().includes(q);
    });
    return l.sort((x, y) => (tri === 'stock'
      ? Number(y.qteDisponible ?? 0) - Number(x.qteDisponible ?? 0)
      : String(x.designation || '').localeCompare(String(y.designation || ''), locale())));
  }, [source, recherche, enStock, sousSeuil, tri]);

  const affiches = liste.slice(0, 300);

  if (!ouvert) return null;

  return (
    <section className="cha-panneau" aria-label={t('Choisir un article')}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onFermer(); } }}>
      <div className="cha-panneau__tete">
        <span><Package size={16} aria-hidden="true" /> {t('Choisir un article')}</span>
        <button type="button" className="cha-lien" onClick={onFermer}>{t('Fermer')}</button>
      </div>
      <div className="cha-filtres">
        <label className="cha-recherche">
          <Search size={16} aria-hidden="true" />
          <input ref={champ} type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)}
            placeholder={t('Nom, code ou emplacement…')} aria-label={t('Rechercher un article')} />
        </label>
        <div className="cha-ligne">
          {/* <label className="cha-select">
            <span>{t('Dépôt')}</span>
            <select value={depot} onChange={(e) => setDepot(e.target.value)}>
              <option value="">{t('Tous les dépôts')}</option>
              {depots.map((d) => <option key={d.id} value={String(d.id)}>{libelleDepot(d)}</option>)}
              {depot && !depots.some((d) => String(d.id) === depot) && <option value={depot}>{nomDepot(depot)}</option>}
            </select>
          </label> */}
          <label className={`cha-puce ${enStock ? 'is-actif' : ''}`}>
            <input type="checkbox" checked={enStock} onChange={(e) => setEnStock(e.target.checked)} /> {t('En stock seulement')}
          </label>
          <label className={`cha-puce ${sousSeuil ? 'is-actif' : ''}`}>
            <input type="checkbox" checked={sousSeuil} onChange={(e) => setSousSeuil(e.target.checked)} /> {t('Sous le seuil')}
          </label>
          {/* <div className="cha-tri" role="group" aria-label={t('Trier')}>
            <button type="button" className={tri === 'nom' ? 'is-actif' : ''} onClick={() => setTri('nom')} title={t('Trier par nom')}><ArrowDownAZ size={15} /></button>
            <button type="button" className={tri === 'stock' ? 'is-actif' : ''} onClick={() => setTri('stock')} title={t('Trier par stock')}><ArrowDown01 size={15} /></button>
          </div> */}
          <span className="cha-droite">
            <button type="button" className="cha-tri-unique" onClick={() => setTri((x) => (x === 'nom' ? 'stock' : 'nom'))}
              title={tri === 'nom' ? t('Trier par stock') : t('Trier par nom')}>
              {tri === 'nom' ? <ArrowDownAZ size={15} aria-hidden="true" /> : <ArrowDown01 size={15} aria-hidden="true" />}
              {tri === 'nom' ? t('Tri : nom') : t('Tri : stock')}
            </button>
            {onExprimerBesoin && (
              <button type="button" className="cha-besoin__bouton" onClick={onExprimerBesoin}
                title={t('L’article n’est pas dans le dépôt ou n’existe pas encore ?')}>
                <ClipboardList size={15} aria-hidden="true" /> {t('Exprimer un besoin')}
              </button>
            )}
          </span>
        </div>
      </div>

      <div className="cha-liste" role="listbox" aria-label={t('Articles')}>
        <div className="cha-entete" aria-hidden="true">
          <span>{t('Désignation')}</span>
          <span>{t('Code')}</span>
          <span className="cha-num">{t('Stock')}</span>
          <span>{t('Dépôt')}</span>
        </div>
        {/* {chargement ? (
          <p className="cha-vide">{t('Chargement…')}</p>
        ) : parDepot.erreur && depot ? (
          <p className="cha-vide">{t('Articles du dépôt indisponibles')}</p>
        ) : affiches.length === 0 ? ( */}
        {affiches.length === 0 ? (
          <p className="cha-vide">{t('Aucun article ne correspond')}</p>
        ) : affiches.map((a) => {
          const etat = etatStock(a);
          const choisi = onChoisirPlusieurs ? Boolean(coches[String(a.id)]) : String(valeur) === String(a.id);
          return (
            <button key={a.id} type="button" role="option" aria-selected={choisi}
              className={`cha-article ${choisi ? 'is-choisi' : ''}`} onClick={() => (onChoisirPlusieurs ? basculer(a) : onChoisir(a))}>
              <span className={`cha-article__nom ${onChoisirPlusieurs ? 'cha-article__nom--case' : ''}`}>
                {onChoisirPlusieurs && <span className={`cha-case ${choisi ? 'is-coche' : ''}`} aria-hidden="true">{choisi && <Check size={12} strokeWidth={3} />}</span>}
                {a.designation || `#${a.id}`}
                {a.emplacement && <small>{t('Emplacement {e}', { e: a.emplacement })}</small>}
              </span>
              <span className="cha-article__code">{a.code || '—'}</span>
              <span className="cha-num">
                <span className={`cha-stock cha-stock--${etat}`}>{fmt(a.qteDisponible)} {a.uniteStock || ''}</span>
                {etat === 'rupture' && <small className="cha-badge cha-badge--rupture">{t('Rupture')}</small>}
                {etat === 'seuil' && <small className="cha-badge cha-badge--seuil">{t('Sous le seuil')}</small>}
              </span>
              <span className="cha-article__depot">{nomDepot(a.depotId)}</span>
            </button>
          );
        })}
      </div>
      <p className="cha-compte">
        {liste.length > affiches.length
          ? t('{n} articles affichés sur {total} : précisez la recherche', { n: affiches.length, total: liste.length })
          : t('{n} article(s)', { n: liste.length })}
      </p>
      {/* {onExprimerBesoin && (
        <div className="cha-besoin">
          <span>{t('L’article n’est pas dans le dépôt ou n’existe pas encore ?')}</span>
          <button type="button" className="cha-besoin__bouton" onClick={onExprimerBesoin}>
            <ClipboardList size={15} aria-hidden="true" /> {t('Exprimer un besoin')}
          </button>
        </div>
      )} */}
      {onChoisirPlusieurs && nbCoches > 0 && (
        <div className="cha-selection">
          <span>{t('{n} article(s) sélectionné(s)', { n: nbCoches })}</span>
          <button type="button" className="cha-lien" onClick={() => setCoches({})}>{t('Tout désélectionner')}</button>
          <button type="button" className="cha-selection__ajouter" onClick={() => { onChoisirPlusieurs(Object.values(coches)); setCoches({}); }}>
            <Plus size={15} aria-hidden="true" /> {t('Ajouter ({n})', { n: nbCoches })}
          </button>
        </div>
      )}
    </section>
  );
}

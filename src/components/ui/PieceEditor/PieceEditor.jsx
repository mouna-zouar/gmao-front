import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, ClipboardList, Download, FileText, Loader2, Package, Plus, Search, ShoppingCart, Shuffle, X } from 'lucide-react';
import { Modale } from '../../commun';
import api from '../../../services/api';
import authService from '../../../services/Authservice';
import bonMaintenanceCommandeService from '../../../services/Bonmaintenancecommandeservice';
// import { commePage, obtenirArticles, obtenirPrestataires, obtenirServices } from '../../../store/referentiels';
import { commePage, depotMaintenance, obtenirArticles, obtenirArticlesMaintenance, obtenirPrestataires, obtenirServices } from '../../../store/referentiels';
import { useAppDispatch } from '../../../store/hooks';
import { chargerDepots } from '../../../store/depotsSlice';
import pieceLigneService from '../../../services/PieceLigneService';
import prestataireArticleService from '../../../services/prestataireArticleService';
import { validerEtEnvoyer } from '../../pages/bonmaintenance/circuitAchat';
import EditeurRiche from '../../pages/bonmaintenance/EditeurRiche';
import { htmlUtile } from '../../pages/bonmaintenance/editeurHtml';
import { t, locale } from '../../../i18n';
import './PieceEditor.css';

const TYPES = {
  DEMANDE: { titre: 'Demande de fourniture', icone: Package, aide: 'Pièces à sortir du magasin pour ce bon' },
  COMMANDE: { titre: 'Commande fournisseur', icone: ShoppingCart, aide: 'Pièces à acheter chez un fournisseur pour ce bon' },
  BESOIN: { titre: 'Expression des besoins', icone: ClipboardList, aide: 'Besoins de ce bon, envoyés à MEDSYS pour validation' },
};
const CLE_DEPOT = 'gmao.pieceEditor.depot';

const nombre = (v, d = 3) => Number(v || 0).toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d });
const nz = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? 0 : Number(v));
const aujourdhui = () => new Date().toISOString().slice(0, 10);
let compteurLigne = 0;
const nouvelleCle = () => `l${++compteurLigne}`;

const estDemande = (type) => type === 'DEMANDE' || type === 'BESOIN';

function ligneDepuisArticle(type, article, extra = {}) {
  return {
    cle: nouvelleCle(),
    prestataireArticlesId: article.id ?? article.prestataireArticlesId,
    designation: article.designation || t('Article #{id}', { id: article.id ?? article.prestataireArticlesId }),
    code: article.code || '',
    disponible: article.qteDisponible ?? null,
    depotId: article.depotId ?? null,
    qte: 1,
    unite: article.uniteStock || '',
    prixUnitaire: article.prixAchat ?? 0,
    remise: 0,
    tva: type === 'COMMANDE' ? (article.tva ?? 0) : 0,
    bonMaintenanceTacheId: null,
    sousTraitantId: null,
    besoin: false,
    ...extra,
  };
}

const montantLigne = (l) => {
  const net = nz(l.prixUnitaire) * (1 - nz(l.remise) / 100) * nz(l.qte);
  return { brut: nz(l.prixUnitaire) * nz(l.qte), net, tva: net * nz(l.tva) / 100 };
};

// export default function PieceEditor({ ouvert, type = 'DEMANDE', bonMaintenance, lignesInitiales, onFermer, onCree }) {
export default function PieceEditor({ ouvert, type = 'DEMANDE', bonMaintenance, lignesInitiales, onFermer, onCree, lignesSeules = false }) {
  const reappro = !bonMaintenance?.id;
  const def = reappro && type === 'COMMANDE'
    ? { ...TYPES.COMMANDE, aide: 'Articles sous leur seuil de stock à racheter' }
    : (TYPES[type] || TYPES.DEMANDE);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [articles, setArticles] = useState([]);
  const [depots, setDepots] = useState([]);
  const [fournisseurs, setFournisseurs] = useState([]);
  const [services, setServices] = useState([]);
  const [besoins, setBesoins] = useState([]);
  const [ruptureVersBesoin, setRuptureVersBesoin] = useState(0);
  const [depotParametre, setDepotParametre] = useState(null);
  const [entete, setEntete] = useState({ date: aujourdhui(), depotId: '', depotDestinationId: '', serviceId: '', cibleId: '', note: '' });
  const [numero, setNumero] = useState(null);
  const [lignes, setLignes] = useState([]);
  const [autresBesoins, setAutresBesoins] = useState('');
  const [recherche, setRecherche] = useState('');
  const [horsDepotActif, setHorsDepotActif] = useState(false);
  const [tousArticles, setTousArticles] = useState(null);
  const [suggestionsOuvertes, setSuggestionsOuvertes] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [resultat, setResultat] = useState(null);
  // Circuit court : la pièce créée peut être validée et envoyée à Cubix sans quitter l'écran.
  const [validation, setValidation] = useState(null);
  const [express, setExpress] = useState(null);
  const [dialogue, setDialogue] = useState(null);
  const rechercheRef = useRef(null);
  const reapproPreRempli = useRef(false);
  const dispatch = useAppDispatch();

  useEffect(() => {
    // if (!ouvert || (!bonMaintenance?.id && type !== 'COMMANDE')) return undefined;
    if (!ouvert || (!bonMaintenance?.id && type !== 'COMMANDE' && type !== 'BESOIN')) return undefined;
    let annule = false;
    reapproPreRempli.current = false;
    if (!bonMaintenance?.id) setLignes([]);
    setChargement(true);
    setErreur(null);
    setResultat(null);
    setValidation(null);
    setExpress(null);
    setDialogue(null);
    setAutresBesoins('');
    setRecherche('');
    let depotMemorise = '';
    try { depotMemorise = localStorage.getItem(CLE_DEPOT) || ''; } catch {}
    (async () => {
      try {
        const depotFixe = estDemande(type) ? await depotMaintenance() : 0;
        if (annule) return;
        // const [arts, deps, besoinsBon, presta, servs] = await Promise.all([
        //   obtenirArticles().catch(() => []),
        const [arts, deps, besoinsBon, presta, servs] = await Promise.all([
          (estDemande(type) ? (depotFixe > 0 ? obtenirArticlesMaintenance() : Promise.resolve([])) : obtenirArticles()).catch(() => []),
          dispatch(chargerDepots()).unwrap().catch(() => []),
          // !bonMaintenance?.id ? Promise.resolve([]) : (type === 'COMMANDE'
          !bonMaintenance?.id || lignesSeules ? Promise.resolve([]) : (type === 'COMMANDE'
            ? bonMaintenanceCommandeService.getArticlesDisponibles(bonMaintenance.id)
            : bonMaintenanceCommandeService.getArticlesADemander(bonMaintenance.id)).catch(() => []),
          type === 'COMMANDE' ? obtenirPrestataires().catch(() => []) : Promise.resolve([]),
          estDemande(type) ? obtenirServices().then(commePage).then((d) => d?.content ?? d ?? []).catch(() => []) : Promise.resolve([]),
        ]);
        if (annule) return;
        if (bonMaintenance?.id && type !== 'BESOIN' && (besoinsBon ?? []).length === 0) {
          const { data } = await api.get('/bon-maintenance/besoins-pieces', { params: { ids: bonMaintenance.id } }).catch(() => ({ data: [] }));
          const documents = (data || []).find((x) => String(x.bonId) === String(bonMaintenance.id))?.documents ?? [];
          if (annule) return;
          if (documents.some((d) => (d.lignes || []).length > 0)) {
            alert(t('Il y a déjà une demande ou une commande pour les articles de ce bon : la quantité nécessaire est déjà demandée ou commandée.'),
              { titre: type === 'COMMANDE' ? t('Commande impossible') : t('Demande impossible') });
            onFermer?.();
            return;
          }
        }
        const listeDepots = Array.isArray(deps) ? deps : [];
        setArticles(Array.isArray(arts) ? arts : []);
        setDepots(listeDepots);
        setFournisseurs(Array.isArray(presta) ? presta : []);
        setServices(Array.isArray(servs) ? servs : []);
        setBesoins(besoinsBon ?? []);
        // const depotDefaut = listeDepots.some((d) => String(d.id) === depotMemorise) ? depotMemorise
        //   : String(listeDepots.find((d) => d.estPrincipal)?.id ?? listeDepots[0]?.id ?? '');
        setDepotParametre(estDemande(type) ? depotFixe : null);
        const depotDefaut = estDemande(type) ? (depotFixe > 0 ? String(depotFixe) : '')
          : listeDepots.some((d) => String(d.id) === depotMemorise) ? depotMemorise
            : String(listeDepots.find((d) => d.estPrincipal)?.id ?? listeDepots[0]?.id ?? '');
        // const cibleDefaut = type === 'COMMANDE' ? String((besoinsBon ?? []).find((b) => b.sousTraitantId)?.sousTraitantId ?? '') : '';
        const cibleDefaut = type === 'COMMANDE' ? String((besoinsBon ?? []).find((b) => b.sousTraitantId)?.sousTraitantId ?? '')
          : type === 'BESOIN' ? String((besoinsBon ?? []).find((b) => b.prestation && b.sousTraitantId)?.sousTraitantId ?? '') : '';
        const serviceBon = bonMaintenance?.serviceId ?? bonMaintenance?.service?.id ?? '';
        setEntete({ date: aujourdhui(), depotId: depotDefaut, depotDestinationId: '', serviceId: serviceBon ? String(serviceBon) : '', cibleId: cibleDefaut, note: '' });
      } catch {
        if (!annule) setErreur(t('Impossible de préparer la pièce. Vérifie que le serveur est bien lancé.'));
      } finally {
        if (!annule) setChargement(false);
      }
    })();
    return () => { annule = true; };
  // }, [ouvert, bonMaintenance?.id, type, dispatch]);
  }, [ouvert, bonMaintenance?.id, type, dispatch, lignesSeules]);

  const articleParId = useMemo(() => Object.fromEntries(articles.map((a) => [a.id, a])), [articles]);

  useEffect(() => {
    if (chargement) return;
    // const retenus = type === 'COMMANDE'
    //   ? besoins.filter((b) => !entete.cibleId || !b.sousTraitantId || String(b.sousTraitantId) === String(entete.cibleId))
    //   : besoins;
    const enRupture = (b) => {
      const a = articleParId[b.prestataireArticlesId];
      if (!a) return depotParametre > 0;
      return a.qteDisponible != null && Number(a.qteDisponible) <= 0;
    };
    const retenus = type === 'COMMANDE'
      ? besoins.filter((b) => !entete.cibleId || !b.sousTraitantId || String(b.sousTraitantId) === String(entete.cibleId))
      // : type === 'DEMANDE' ? besoins.filter((b) => !enRupture(b))
      //   : type === 'BESOIN' ? besoins.filter(enRupture)
      : type === 'DEMANDE' ? besoins.filter((b) => !b.prestation && !enRupture(b))
        : type === 'BESOIN' ? besoins.filter((b) => b.prestation || enRupture(b))
          : besoins;
    // setRuptureVersBesoin(type === 'DEMANDE' ? besoins.length - retenus.length : 0);
    setRuptureVersBesoin(type === 'DEMANDE' ? besoins.filter((b) => !b.prestation).length - retenus.length : 0);
    // setLignes((avant) => [
    //   ...retenus.map((b) => ligneDepuisArticle(type, articleParId[b.prestataireArticlesId] || { prestataireArticlesId: b.prestataireArticlesId, designation: b.designation }, {
    //     qte: b.qteRestante ?? 1,
    //     bonMaintenanceTacheId: b.bonMaintenanceTacheId ?? null,
    //     sousTraitantId: b.sousTraitantId ?? null,
    //     besoin: true,
    //     tache: b.designation,
    //   })),
    //   ...avant.filter((l) => !l.besoin),
    // ]);
    setLignes((avant) => [
      ...retenus.map((b) => {
        const article = articleParId[b.prestataireArticlesId];
        const horsDepot = !article && !b.prestation && estDemande(type) && depotParametre > 0;
        return ligneDepuisArticle(type, article || { prestataireArticlesId: b.prestataireArticlesId }, {
          qte: b.qteRestante ?? 1,
          bonMaintenanceTacheId: b.bonMaintenanceTacheId ?? null,
          sousTraitantId: b.sousTraitantId ?? null,
          besoin: true,
          tache: b.designation,
          diagnosticId: b.diagnosticId ?? null,
          horsDepot,
          nomACharger: !article,
          ...(horsDepot ? { disponible: 0 } : {}),
          ...(b.prixUnitaire != null ? { prixUnitaire: b.prixUnitaire } : {}),
          ...(b.prestation ? { prestation: true, designation: b.designation, nomACharger: false } : {}),
        });
      }),
      ...avant.filter((l) => !l.besoin),
    ]);
  }, [chargement, besoins, entete.cibleId, type, articleParId, depotParametre]);

  const nomsDemandes = useRef(new Set());
  useEffect(() => {
    const aNommer = lignes.filter((l) => l.nomACharger && !nomsDemandes.current.has(l.cle));
    if (aNommer.length === 0) return;
    aNommer.forEach((m) => {
      nomsDemandes.current.add(m.cle);
      prestataireArticleService.getById(m.prestataireArticlesId)
        .then((a) => setLignes((ls) => ls.map((l) => (l.cle === m.cle ? {
          ...l,
          nomACharger: false,
          designation: a?.designation || l.designation,
          code: a?.code || l.code,
          unite: l.unite || a?.uniteStock || '',
          prixUnitaire: l.prixUnitaire || a?.prixAchat || 0,
        } : l))))
        .catch(() => {});
    });
  }, [lignes]);

  useEffect(() => {
    // if (!reappro || chargement || reapproPreRempli.current) return;
    if (!(reappro || lignesSeules) || chargement || reapproPreRempli.current) return;
    reapproPreRempli.current = true;
    const depotsArticles = [...new Set((lignesInitiales || []).map((li) => li.depotId).filter((d) => d != null).map(String))];
    // if (depotsArticles.length === 1 && depots.some((d) => String(d.id) === depotsArticles[0])) {
    if (type !== 'DEMANDE' && depotsArticles.length === 1 && depots.some((d) => String(d.id) === depotsArticles[0])) {
      setEntete((e) => ({ ...e, depotId: depotsArticles[0] }));
    }
    setLignes((lignesInitiales || []).map((li) => ligneDepuisArticle(type,
      articleParId[li.prestataireArticlesId] || { prestataireArticlesId: li.prestataireArticlesId, designation: li.designation, prixAchat: li.prixAchat, tva: li.tva, uniteStock: li.unite },
      // { qte: li.qte, reappro: true })));
      { qte: li.qte, reappro })));
  // }, [reappro, chargement, lignesInitiales, articleParId, type, depots]);
  }, [reappro, lignesSeules, chargement, lignesInitiales, articleParId, type, depots]);

  useEffect(() => {
    const manquants = lignes.filter((l) => l.disponible == null && !l.dispoCharge);
    if (manquants.length === 0) return;
    setLignes((ls) => ls.map((l) => (manquants.some((m) => m.cle === l.cle) ? { ...l, dispoCharge: true } : l)));
    manquants.forEach((m) => {
      pieceLigneService.getQuantiteDisponible(m.prestataireArticlesId)
        .then((q) => setLignes((ls) => ls.map((l) => (l.cle === m.cle ? { ...l, disponible: q } : l))))
        .catch(() => {});
    });
  }, [lignes]);

  useEffect(() => {
    if (!ouvert || chargement) return undefined;
    let annule = false;
    api.get('/piece-editor/numero', { params: { type, date: entete.date || undefined } })
      .then(({ data }) => { if (!annule) setNumero(data); })
      .catch(() => { if (!annule) setNumero(null); });
    return () => { annule = true; };
  }, [ouvert, chargement, type, entete.date]);

  const depotsDesArticles = useMemo(() => [...new Set(
    lignes.map((l) => (l.depotId != null ? String(l.depotId) : null)).filter(Boolean),
  )], [lignes]);
  const cleDepotsArticles = depotsDesArticles.join(',');
  useEffect(() => {
    // if (type !== 'DEMANDE' || depotsDesArticles.length !== 1) return;
    if (!estDemande(type) || depotsDesArticles.length !== 1 || depotParametre != null) return;
    const depotArticle = depotsDesArticles[0];
    if (!depots.some((d) => String(d.id) === depotArticle)) return;
    setEntete((e) => (String(e.depotId) === depotArticle ? e : {
      ...e,
      depotId: depotArticle,
      depotDestinationId: String(e.depotDestinationId) === depotArticle ? '' : e.depotDestinationId,
    }));
  }, [type, cleDepotsArticles, depots, depotParametre]); // eslint-disable-line react-hooks/exhaustive-deps
  const depotFixe = estDemande(type) && depotParametre != null;
  const nomDepotFixe = depotFixe && depotParametre > 0
    ? (depots.find((d) => String(d.id) === String(depotParametre))?.nom || depots.find((d) => String(d.id) === String(depotParametre))?.codeDepots || `#${depotParametre}`)
    : '';
  const depotSourceDesArticles = estDemande(type) && depotsDesArticles.length === 1
    && String(entete.depotId) === depotsDesArticles[0];

  const changerEntete = (champ, valeur) => {
    setEntete((e) => ({ ...e, [champ]: valeur }));
    if (champ === 'depotId') { try { localStorage.setItem(CLE_DEPOT, valeur); } catch {} }
  };
  const changerLigne = (cle, champ, valeur) => setLignes((ls) => ls.map((l) => (l.cle === cle ? { ...l, [champ]: valeur } : l)));
  const retirerLigne = (cle) => setLignes((ls) => ls.filter((l) => l.cle !== cle));

  const suggestions = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    if (q.length < 1) return [];
    return articles
      .filter((a) => [a.designation, a.code].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)))
      .slice(0, 10);
  }, [recherche, articles]);
  const peutHorsDepot = type === 'BESOIN' && depotParametre > 0;
  const suggestionsHorsDepot = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    if (!horsDepotActif || !Array.isArray(tousArticles) || q.length < 1) return [];
    const dansDepot = new Set(articles.map((a) => String(a.id)));
    return tousArticles
      .filter((a) => !dansDepot.has(String(a.id)))
      .filter((a) => [a.designation, a.code].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)))
      .slice(0, 10);
  }, [horsDepotActif, tousArticles, recherche, articles]);
  const activerHorsDepot = () => {
    setHorsDepotActif(true);
    if (tousArticles == null) {
      setTousArticles('chargement');
      prestataireArticleService.getMaintenance({ categorie: 15 })
        .then((l) => setTousArticles(Array.isArray(l) ? l : []))
        .catch(() => setTousArticles([]));
    }
  };
  const ajouterArticle = useCallback((a, extra = {}) => {
    setLignes((ls) => [...ls, ligneDepuisArticle(type, a, extra)]);
    setRecherche('');
    setSuggestionsOuvertes(false);
    rechercheRef.current?.focus();
  }, [type]);

  const totaux = useMemo(() => lignes.reduce((t0, l) => {
    const m = montantLigne(l);
    return { brut: t0.brut + m.brut, net: t0.net + m.net, tva: t0.tva + m.tva };
  }, { brut: 0, net: 0, tva: 0 }), [lignes]);

  const problemes = [];
  // if (lignes.length === 0) problemes.push(t('Ajoutez au moins un article.'));
  const autresBesoinsRemplis = type === 'BESOIN' && htmlUtile(autresBesoins);
  if (lignes.length === 0 && !autresBesoinsRemplis) problemes.push(type === 'BESOIN' ? t('Ajoutez au moins un article ou décrivez les autres besoins.') : t('Ajoutez au moins un article.'));
  // if (!entete.depotId) problemes.push(type === 'DEMANDE' ? t('Choisissez le dépôt source.') : t('Choisissez le dépôt.'));
  // if (type === 'DEMANDE' && !entete.depotDestinationId) problemes.push(t('Choisissez le dépôt destinataire.'));
  if (depotFixe && !(depotParametre > 0)) problemes.push(t('Choisissez le dépôt de maintenance dans Paramètres.'));
  else if (!entete.depotId) problemes.push(type === 'DEMANDE' ? t('Choisissez le dépôt source.') : t('Choisissez le dépôt.'));
  if (type === 'DEMANDE' && !depotFixe && !entete.depotDestinationId) problemes.push(t('Choisissez le dépôt destinataire.'));
  if (type === 'COMMANDE' && !entete.cibleId) problemes.push(t('Choisissez le fournisseur.'));
  if (lignes.some((l) => nz(l.qte) <= 0)) problemes.push(t('Chaque quantité doit être supérieure à zéro.'));

  const charge = (lignesPiece, cibleId) => ({
    bonMaintenanceId: bonMaintenance?.id ?? null,
    type,
    cibleId: cibleId ? Number(cibleId) : null,
    depotId: entete.depotId ? Number(entete.depotId) : null,
    depotDestinationId: type === 'DEMANDE' && entete.depotDestinationId ? Number(entete.depotDestinationId) : null,
    serviceId: estDemande(type) && entete.serviceId ? Number(entete.serviceId) : null,
    date: entete.date || null,
    note: entete.note || null,
    autresBesoins: autresBesoinsRemplis ? autresBesoins : null,
    personnelId: authService.getUserId?.() ?? null,
    personnelNom: authService.getCurrentUser?.()?.userNom ?? null,
    lignes: lignesPiece.map((l) => ({
      prestataireArticlesId: l.prestataireArticlesId,
      designation: l.designation,
      qte: nz(l.qte),
      prixUnitaire: nz(l.prixUnitaire),
      remise: 0,
      tva: type === 'COMMANDE' ? nz(l.tva) : 0,
      unite: l.unite || null,
      bonMaintenanceTacheId: l.bonMaintenanceTacheId,
    })),
  });

  const articlesSousSeuil = useMemo(() => articles
    .filter((a) => nz(a.seuil) > 0 && nz(a.qteDisponible) < nz(a.seuil))
    .map((a) => ligneDepuisArticle(type, a, { qte: Math.round((nz(a.seuil) - nz(a.qteDisponible)) * 1000) / 1000 })), [articles, type]);
  const calculerDepuisStock = () => {
    if (articlesSousSeuil.length === 0) {
      setDialogue({ texte: t('Aucun article n’est sous son seuil de stock.'), seulOk: true });
      return;
    }
    const remplacer = () => { setLignes(articlesSousSeuil.map((l) => ({ ...l, cle: nouvelleCle() }))); setDialogue(null); };
    if (lignes.length === 0) remplacer();
    else setDialogue({ texte: t('Remplacer les {n} ligne(s) actuelles par les {m} article(s) sous leur seuil de stock ?', { n: lignes.length, m: articlesSousSeuil.length }), onOk: remplacer });
  };

  const nomCible = (id) => {
    if (!id) return null;
    const f = fournisseurs.find((x) => String(x.id) === String(id));
    const b = besoins.find((x) => String(x.sousTraitantId) === String(id));
    return f ? (f.raisonSociale || f.nom || f.nomPrenom) : (b?.sousTraitantNom || t('Prestataire #{id}', { id }));
  };
  const passerExpress = () => {
    const lignesBesoins = besoins.map((b) => ligneDepuisArticle(type, articleParId[b.prestataireArticlesId] || { prestataireArticlesId: b.prestataireArticlesId, designation: b.designation }, {
      qte: b.qteRestante ?? 1, bonMaintenanceTacheId: b.bonMaintenanceTacheId ?? null, sousTraitantId: b.sousTraitantId ?? null, besoin: true,
    }));
    const toutes = [...lignesBesoins, ...lignes.filter((l) => !l.besoin).map((l) => ({ ...l, sousTraitantId: l.sousTraitantId ?? (entete.cibleId || null) }))];
    const groupes = new Map();
    toutes.forEach((l) => {
      const cle = l.sousTraitantId ? String(l.sousTraitantId) : '';
      if (!groupes.has(cle)) groupes.set(cle, { cle: cle || 'aucun', cibleId: cle, lignes: [], statut: 'a_faire' });
      groupes.get(cle).lignes.push(l);
    });
    setExpress([...groupes.values()]);
    setDialogue(null);
  };
  const demanderExpress = () => setDialogue({ texte: t('Voulez-vous passer au mode express ? Une commande sera créée pour chaque fournisseur.'), onOk: passerExpress });
  const changerGroupe = (cle, champs) => setExpress((gs) => gs.map((g) => (g.cle === cle ? { ...g, ...champs } : g)));
  const creerGroupe = async (g) => {
    if (!g.cibleId || g.statut === 'fait' || g.statut === 'envoi') return;
    changerGroupe(g.cle, { statut: 'envoi', erreur: null });
    try {
      const { data } = await api.post('/piece-editor', charge(g.lignes, g.cibleId));
      changerGroupe(g.cle, { statut: 'fait', resultat: data });
      obtenirArticles({ forcer: true }).catch(() => {});
      onCree?.(data);
    } catch (e) {
      if (e?.response?.status === 409) alert(e.response.data?.message, { titre: t('Création impossible') });
      changerGroupe(g.cle, { statut: 'erreur', erreur: e?.response?.data?.message || t('La pièce n’a pas pu être créée.') });
    }
  };
  const creerTout = async () => {
    for (const g of express || []) {
      if (g.cibleId && g.statut !== 'fait') await creerGroupe(g);
    }
  };

  const enregistrer = async () => {
    if (problemes.length > 0 || envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const { data } = await api.post('/piece-editor', charge(lignes, entete.cibleId));
      setResultat(data);
      obtenirArticles({ forcer: true }).catch(() => {});
      onCree?.(data);
    } catch (e) {
      if (e?.response?.status === 409) alert(e.response.data?.message, { titre: t('Création impossible') });
      setErreur(e?.response?.data?.message || t('La pièce n’a pas pu être créée.'));
    } finally {
      setEnvoi(false);
    }
  };

  /** Valide les pièces créées puis les envoie à Cubix ; si Cubix échoue, elles restent « Validé » (renvoi depuis « Documents d'achat »). */
  const validerCreees = async (pieces) => {
    const ids = pieces.map((p) => p?.pieceId).filter(Boolean);
    if (!ids.length || validation?.etat === 'envoi') return;
    setValidation({ etat: 'envoi' });
    const echecs = [];
    const messages = [];
    for (const id of ids) {
      const r = await validerEtEnvoyer(id);
      if (r?.succes === true || r?.enAttente === true) messages.push(r.message);
      // else echecs.push(r?.message || t('Cubix est injoignable pour le moment.'));
      else echecs.push(r?.message || t('MEDSYS est injoignable pour le moment.'));
    }
    setValidation(echecs.length
      // ? { etat: 'erreur', message: `${echecs.join(' ')} ${t('La pièce est validée : renvoyez-la à Cubix depuis « Documents d’achat ».')}` }
      ? { etat: 'erreur', message: `${echecs.join(' ')} ${t('La pièce est validée : renvoyez-la à MEDSYS depuis « Documents d’achat ».')}` }
      // : { etat: 'ok', message: messages.filter(Boolean).join(' ') || t('Document validé et envoyé à Cubix.') });
      : { etat: 'ok', message: messages.filter(Boolean).join(' ') || t('Document validé et envoyé à MEDSYS.') });
  };
  const boutonValider = (pieces) => (validation?.etat === 'ok' || validation?.etat === 'erreur' ? null : (
    <button type="button" className="cm-btn cm-btn--principal" onClick={() => validerCreees(pieces)} disabled={validation?.etat === 'envoi'}>
      {/* {validation?.etat === 'envoi' ? <Loader2 size={16} className="pe-tourne" /> : <Check size={16} />} {t('Valider et envoyer à Cubix')} */}
      {validation?.etat === 'envoi' ? <Loader2 size={16} className="pe-tourne" /> : <Check size={16} />} {t('Valider et envoyer à MEDSYS')}
    </button>
  ));
  const messageValidation = validation?.message && (
    <p className={`pe-alerte ${validation.etat === 'ok' ? 'pe-alerte--ok' : ''}`} role="status">
      {validation.etat === 'ok' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />} {validation.message}
    </p>
  );

  const Icone = def.icone;
  const nomFournisseur = (f) => f?.raisonSociale || f?.nom || f?.nomPrenom || t('Prestataire #{id}', { id: f?.id });
  const fournisseursProposes = useMemo(() => {
    const ids = new Set(besoins.map((b) => String(b.sousTraitantId)).filter((x) => x && x !== 'null'));
    const prioritaires = fournisseurs.filter((f) => ids.has(String(f.id)));
    const autres = fournisseurs.filter((f) => !ids.has(String(f.id)));
    besoins.forEach((b) => {
      if (b.sousTraitantId && !fournisseurs.some((f) => String(f.id) === String(b.sousTraitantId))
        && !prioritaires.some((f) => String(f.id) === String(b.sousTraitantId))) {
        prioritaires.push({ id: b.sousTraitantId, raisonSociale: b.sousTraitantNom || t('Prestataire #{id}', { id: b.sousTraitantId }) });
      }
    });
    return { prioritaires, autres };
  }, [fournisseurs, besoins]);

  return (
    <Modale
      ouvert={ouvert}
      onFermer={() => { if (!envoi) onFermer(); }}
      taille="plein"
      icone={Icone}
      surtitre={reappro ? t('Réapprovisionnement du stock') : t('Bon {num}', { num: bonMaintenance?.num || `#${bonMaintenance?.id}` })}
      titre={t(def.titre)}
      sousTitre={t(def.aide)}
      fermerSurFond={!envoi}
      className="pe-modale"
      pied={resultat ? (
        <>
          <button type="button" className={`cm-btn ${validation?.etat === 'ok' || validation?.etat === 'erreur' ? 'cm-btn--principal' : 'cm-btn--lien'}`}
            onClick={onFermer} disabled={validation?.etat === 'envoi'}>{t('Fermer')}</button>
          {boutonValider([resultat])}
        </>
      ) : express ? (
        <>
          <button type="button" className="cm-btn cm-btn--lien" onClick={() => setExpress(null)} disabled={express.some((g) => g.statut === 'envoi')}>
            <ArrowLeft size={16} /> {t('Retour à la pièce')}
          </button>
          {express.every((g) => g.statut === 'fait') ? (
            <>
              <button type="button" className={`cm-btn ${validation?.etat === 'ok' || validation?.etat === 'erreur' ? 'cm-btn--principal' : 'cm-btn--lien'}`}
                onClick={onFermer} disabled={validation?.etat === 'envoi'}>{t('Fermer')}</button>
              {boutonValider(express.map((g) => g.resultat))}
            </>
          ) : (
            <button type="button" className="cm-btn cm-btn--principal" onClick={creerTout}
              disabled={express.some((g) => g.statut === 'envoi') || !express.some((g) => g.cibleId && g.statut !== 'fait')}>
              <ShoppingCart size={16} /> {t('Créer les commandes')}
            </button>
          )}
        </>
      ) : (
        <>
          <button type="button" className="cm-btn cm-btn--lien" onClick={onFermer} disabled={envoi}>{t('Annuler')}</button>
          <button type="button" className="cm-btn cm-btn--principal" onClick={enregistrer} disabled={envoi || chargement || problemes.length > 0}
            title={problemes.join(' ')}>
            {envoi ? <Loader2 size={16} className="pe-tourne" /> : <FileText size={16} />} {t('Enregistrer la pièce')}
          </button>
        </>
      )}
    >
      {chargement ? (
        <div className="pe-chargement"><Loader2 size={20} className="pe-tourne" /> {t('Préparation de la pièce…')}</div>
      ) : express ? (
        <div className="pe">
          <p className="pe-express-intro"><Shuffle size={16} /> {t('Mode express : une commande par fournisseur. Choisissez le fournisseur des articles qui n’en ont pas, puis créez les commandes.')}</p>
          {messageValidation}
          {express.map((g) => {
            const ht = g.lignes.reduce((s0, l) => s0 + montantLigne(l).net, 0);
            const ttc = g.lignes.reduce((s0, l) => { const m = montantLigne(l); return s0 + m.net + m.tva; }, 0);
            return (
              <section key={g.cle} className={`pe-groupe is-${g.statut}`}>
                <header className="pe-groupe__tete">
                  <div className="pe-groupe__titre">
                    {g.cibleId && g.cle !== 'aucun' ? <strong>{nomCible(g.cibleId)}</strong> : (
                      <select value={g.cibleId} onChange={(e) => changerGroupe(g.cle, { cibleId: e.target.value })} className={!g.cibleId ? 'pe-requis' : ''} disabled={g.statut === 'fait'}>
                        <option value="">{t('— Non défini : choisir le fournisseur —')}</option>
                        {fournisseurs.map((f) => <option key={f.id} value={f.id}>{nomFournisseur(f)}</option>)}
                      </select>
                    )}
                    <span>{t('{n} article(s) · HT {ht} DT · TTC {ttc} DT', { n: g.lignes.length, ht: nombre(ht), ttc: nombre(ttc) })}</span>
                  </div>
                  {g.statut === 'fait' ? (
                    <span className="pe-groupe__ok"><CheckCircle2 size={16} /> {g.resultat?.numPiece}</span>
                  ) : (
                    <button type="button" className="cm-btn cm-btn--principal" onClick={() => creerGroupe(g)} disabled={!g.cibleId || g.statut === 'envoi'}>
                      {g.statut === 'envoi' ? <Loader2 size={15} className="pe-tourne" /> : <ShoppingCart size={15} />} {t('Créer la commande')}
                    </button>
                  )}
                </header>
                <ul className="pe-groupe__lignes">
                  {g.lignes.map((l) => (
                    <li key={l.cle}>
                      <span className="pe-groupe__nom">{l.designation}</span>
                      <span>{t('Qté {q}', { q: nombre(l.qte, 0) })}</span>
                      <span>{nombre(montantLigne(l).net)} DT</span>
                    </li>
                  ))}
                </ul>
                {g.erreur && <p className="pe-alerte"><AlertTriangle size={15} /> {g.erreur}</p>}
              </section>
            );
          })}
        </div>
      ) : resultat ? (
        <div className="pe-succes">
          <CheckCircle2 size={40} className="pe-succes__icone" />
          <h3>{t('{type} {num} créée', { type: t(resultat.description), num: resultat.numPiece })}</h3>
          <p>{t('{n} article(s) · HT {ht} DT · TVA {tva} DT · TTC {ttc} DT', { n: resultat.nbLignes, ht: nombre(resultat.tht), tva: nombre(resultat.ttva), ttc: nombre(resultat.ttc) })}</p>
          <p className="pe-succes__aide">{reappro
            // ? t('Retrouvez-la dans « Alertes de stock », rubrique « Commandes de réapprovisionnement ».')
            ? t('Retrouvez-la dans « Alertes de stock », vue « Réapprovisionnements ».')
            : t('La pièce est rattachée au bon : retrouvez-la dans « Documents d’achat ».')}</p>
          {(resultat.avertissements || []).map((a) => (
            <p key={a} className="pe-alerte pe-alerte--attention"><AlertTriangle size={15} /> {a}</p>
          ))}
          {messageValidation}
        </div>
      ) : (
        <div className="pe pe--deux">
          <div className="pe-principal">
            {erreur && <p className="pe-alerte"><AlertTriangle size={15} /> {erreur}</p>}

            {dialogue && (
              <div className="pe-dialogue" role="alertdialog">
                <span>{dialogue.texte}</span>
                <div>
                  {!dialogue.seulOk && <button type="button" className="cm-btn cm-btn--lien" onClick={() => setDialogue(null)}>{t('Annuler')}</button>}
                  <button type="button" className="cm-btn cm-btn--principal" onClick={dialogue.onOk || (() => setDialogue(null))}>{t('OK')}</button>
                </div>
              </div>
            )}

            <div className="pe-barre-articles">
              <div className="pe-recherche">
                <Search size={16} className="pe-recherche__icone" />
                <input
                  ref={rechercheRef}
                  data-autofocus
                  type="text"
                  value={recherche}
                  onChange={(e) => { setRecherche(e.target.value); setSuggestionsOuvertes(true); }}
                  onFocus={() => setSuggestionsOuvertes(true)}
                  onBlur={() => setTimeout(() => setSuggestionsOuvertes(false), 150)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    e.preventDefault();
                    if (suggestions[0]) ajouterArticle(suggestions[0]);
                    else if (suggestionsHorsDepot[0]) ajouterArticle(suggestionsHorsDepot[0], { horsDepot: true });
                  }}
                  placeholder={t('Ajouter un article : code ou désignation…')}
                  aria-label={t('Rechercher un article')}
                />
                {suggestionsOuvertes && recherche.trim() && (
                  <ul className="pe-suggestions" role="listbox">
                    {/* {suggestions.length === 0 ? <li className="pe-suggestions__vide">{t('Aucun article trouvé.')}</li> : suggestions.map((a) => ( */}
                    {suggestions.length === 0 && suggestionsHorsDepot.length === 0 && tousArticles !== 'chargement'
                      ? <li className="pe-suggestions__vide">{peutHorsDepot && !horsDepotActif ? t('Aucun article trouvé dans le dépôt de maintenance.') : t('Aucun article trouvé.')}</li>
                      : suggestions.map((a) => (
                      <li key={a.id}>
                        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => ajouterArticle(a)}>
                          <Plus size={14} />
                          <span className="pe-suggestions__nom">{a.designation}</span>
                          {a.code && <span className="pe-suggestions__code">{a.code}</span>}
                          <span className="pe-suggestions__dispo">{t('Dispo {n}', { n: nombre(a.qteDisponible ?? 0, 0) })}</span>
                        </button>
                      </li>
                    ))}
                    {suggestionsHorsDepot.map((a) => (
                      <li key={`hd-${a.id}`}>
                        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => ajouterArticle(a, { horsDepot: true })}>
                          <Plus size={14} />
                          <span className="pe-suggestions__nom">{a.designation}</span>
                          {a.code && <span className="pe-suggestions__code">{a.code}</span>}
                          <span className="pe-suggestions__hors">{t('Hors dépôt')}</span>
                        </button>
                      </li>
                    ))}
                    {peutHorsDepot && tousArticles === 'chargement' && (
                      <li className="pe-suggestions__vide"><Loader2 size={14} className="spinner" /> {t('Recherche dans tous les articles MEDSYS…')}</li>
                    )}
                    {peutHorsDepot && !horsDepotActif && (
                      <li className="pe-suggestions__tout">
                        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={activerHorsDepot}>
                          <Search size={14} /> {t('Chercher aussi hors du dépôt (tous les articles MEDSYS)')}
                        </button>
                      </li>
                    )}
                  </ul>
                )}
              </div>
              {type === 'COMMANDE' && (
                <>
                  <button type="button" className="pe-outil" onClick={calculerDepuisStock}
                    title={t('Calculer la pièce : articles sous leur seuil de stock (quantité = seuil − stock)')}>
                    <Download size={16} /> <span>{t('Calculer')}</span>
                  </button>
                  <button type="button" className="pe-outil" onClick={demanderExpress}
                    title={t('Mode express : une commande par fournisseur')}>
                    <Shuffle size={16} /> <span>{t('Express')}</span>
                  </button>
                </>
              )}
            </div>

            {lignes.length === 0 ? (
              <div className="pe-vide">
                <Package size={22} />
                <p>{type === 'COMMANDE' && besoins.length > 0 && entete.cibleId
                  ? t('Rien à commander chez ce fournisseur pour ce bon. Ajoutez des articles avec la recherche.')
                  : t('Aucun article pour l’instant. Ajoutez-en avec la recherche ci-dessus.')}</p>
              </div>
            ) : (
              <div className="pe-tableau-cadre">
                <table className="pe-tableau">
                  <thead>
                    <tr>
                      <th className="pe-col-n">#</th>
                      <th>{t('Article')}</th>
                      <th className="pe-col-num">{t('Disponible')}</th>
                      <th className="pe-col-num">{t('Qté')}</th>
                      {type === 'COMMANDE' && (
                        <>
                          <th className="pe-col-num">{t('PU (DT)')}</th>
                          <th className="pe-col-pct">{t('TVA %')}</th>
                          <th className="pe-col-num">{t('Montant HT')}</th>
                        </>
                      )}
                      <th className="pe-col-x" aria-label={t('Retirer la ligne')} />
                    </tr>
                  </thead>
                  <tbody>
                    {lignes.map((l, i) => {
                      const m = montantLigne(l);
                      const manque = l.disponible != null && nz(l.qte) > nz(l.disponible);
                      return (
                        <tr key={l.cle}>
                          <td className="pe-col-n">{i + 1}</td>
                          <td>
                            <div className="pe-article" title={l.tache ? t('Besoin : {t}', { t: l.tache }) : undefined}>
                              <span className="pe-article__nom">{l.designation}</span>
                              <span className="pe-article__sous">
                                {l.code && <span>{l.code}</span>}
                                {/* <span className={`pe-origine ${l.besoin || l.reappro ? 'is-besoin' : ''}`}>{l.besoin ? t('besoin du bon') : l.reappro ? t('stock bas') : t('ajouté')}</span> */}
                                <span className={`pe-origine ${l.besoin || l.reappro ? 'is-besoin' : ''}`}>{l.besoin ? (l.prestation ? t('sous-traitant') : l.diagnosticId ? t('diagnostic') : t('tâche')) : l.reappro ? t('stock bas') : t('ajouté')}</span>
                                {l.horsDepot && <span className="pe-hors-depot"><AlertTriangle size={11} aria-hidden="true" /> {t('Absent du dépôt de maintenance')}</span>}
                              </span>
                            </div>
                          </td>
                          <td className="pe-col-num">
                            <span className={`pe-dispo ${manque && type === 'DEMANDE' ? 'is-manque' : ''}`}>
                              {l.disponible == null ? '…' : nombre(l.disponible, 0)}
                            </span>
                          </td>
                          <td className="pe-col-num">
                            <input type="number" min="0" step="any" value={l.qte} aria-label={t('Qté')}
                              onChange={(e) => changerLigne(l.cle, 'qte', e.target.value)} className={nz(l.qte) <= 0 ? 'pe-requis' : ''} />
                          </td>
                          {type === 'COMMANDE' && (
                            <>
                              <td className="pe-col-num">
                                <input type="number" min="0" step="any" value={l.prixUnitaire} aria-label={t('PU (DT)')} onChange={(e) => changerLigne(l.cle, 'prixUnitaire', e.target.value)} />
                              </td>
                              <td className="pe-col-pct">
                                <input type="number" min="0" step="any" value={l.tva} aria-label={t('TVA %')} onChange={(e) => changerLigne(l.cle, 'tva', e.target.value)} />
                              </td>
                              <td className="pe-col-num pe-montant">{nombre(m.net)}</td>
                            </>
                          )}
                          <td className="pe-col-x">
                            <button type="button" className="pe-retirer" onClick={() => retirerLigne(l.cle)} aria-label={t('Retirer la ligne')} title={t('Retirer la ligne')}>
                              <X size={15} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {type === 'BESOIN' && (
              <section className="pe-autres-besoins">
                <h4>{t('Autres besoins')}</h4>
                <p className="pe-champ__aide">{t('Ce qui n’est pas un article : travaux, prestations, matériel à acheter… Envoyé à MEDSYS avec l’expression des besoins.')}</p>
                <EditeurRiche variante="bloc" valeurInitiale="" label={t('Autres besoins')} onModifie={setAutresBesoins} />
              </section>
            )}
            {type === 'DEMANDE' && ruptureVersBesoin > 0 && (
              <p className="pe-alerte pe-alerte--attention"><AlertTriangle size={15} /> {t('{n} article(s) du bon en rupture de stock ne sont pas dans cette demande : faites-les passer par l’expression des besoins.', { n: ruptureVersBesoin })}</p>
            )}
            {type === 'DEMANDE' && lignes.some((l) => l.disponible != null && nz(l.qte) > nz(l.disponible)) && (
              <p className="pe-alerte pe-alerte--attention"><AlertTriangle size={15} /> {t('Certaines quantités dépassent le stock disponible : la demande sera enregistrée et le magasin sera prévenu.')}</p>
            )}
          </div>

          <aside className="pe-cote">
            <section className="pe-carte">
              <span className="pe-carte__titre">{t('N° de pièce')}</span>
              <span className="pe-numero" title={t('Numéro proposé ; il est attribué définitivement à l’enregistrement')}>
                {numero?.numPiece || '—'}
              </span>
              <label className="pe-champ">
                <span className="pe-champ__titre">{t('Date')}</span>
                <input type="date" value={entete.date} onChange={(e) => changerEntete('date', e.target.value)} />
              </label>
              <label className="pe-champ">
                <span className="pe-champ__titre">{type === 'DEMANDE' ? t('Dépôt source') : t('Dépôt')} *</span>
                {depotFixe ? (
                  <>
                    <input type="text" readOnly value={depotParametre > 0 ? nomDepotFixe : t('— Non réglé —')} className={depotParametre > 0 ? 'pe-champ__fixe' : 'pe-champ__fixe pe-requis'} />
                    <small className="pe-champ__aide">
                      {depotParametre > 0 ? t('Dépôt de maintenance choisi dans Paramètres') : t('Choisissez le dépôt de maintenance dans Paramètres.')}
                    </small>
                  </>
                ) : (
                <select value={entete.depotId} onChange={(e) => changerEntete('depotId', e.target.value)} className={!entete.depotId ? 'pe-requis' : ''}>
                  <option value="">{t('— Non précisé —')}</option>
                  {depots.map((d) => <option key={d.id} value={d.id}>{d.nom || d.codeDepots || `#${d.id}`}</option>)}
                </select>
                )}
                {!depotFixe && depotSourceDesArticles && <small className="pe-champ__aide">{t('Dépôt des articles demandés')}</small>}
                {type === 'DEMANDE' && !depotFixe && depotsDesArticles.length > 1 && (
                  <small className="pe-champ__aide pe-champ__aide--alerte">
                    {t('Les articles viennent de {n} dépôts différents : faites une demande par dépôt.', { n: depotsDesArticles.length })}
                  </small>
                )}
              </label>
              {estDemande(type) && (
                <label className="pe-champ">
                  <span className="pe-champ__titre">{t('Service')}</span>
                  <select value={entete.serviceId} onChange={(e) => changerEntete('serviceId', e.target.value)}>
                    <option value="">{t('— Non précisé —')}</option>
                    {services.map((sv) => <option key={sv.id} value={sv.id}>{sv.description || sv.code || `#${sv.id}`}</option>)}
                  </select>
                </label>
              )}
              {/* {type === 'DEMANDE' && ( */}
              {type === 'DEMANDE' && !depotFixe && (
                <label className="pe-champ">
                  <span className="pe-champ__titre">{t('Dépôt destinataire')} *</span>
                  <select value={entete.depotDestinationId} onChange={(e) => changerEntete('depotDestinationId', e.target.value)} className={!entete.depotDestinationId ? 'pe-requis' : ''}>
                    <option value="">{t('— Non précisé —')}</option>
                    {depots.filter((d) => String(d.id) !== String(entete.depotId)).map((d) => (
                      <option key={d.id} value={d.id}>{d.nom || d.codeDepots || `#${d.id}`}</option>
                    ))}
                  </select>
                </label>
              )}
              {type === 'COMMANDE' && (
                <label className="pe-champ">
                  <span className="pe-champ__titre">{t('Fournisseur')} *</span>
                  <select value={entete.cibleId} onChange={(e) => changerEntete('cibleId', e.target.value)} className={!entete.cibleId ? 'pe-requis' : ''}>
                    <option value="">{t('— Choisir le fournisseur —')}</option>
                    {fournisseursProposes.prioritaires.length > 0 && (
                      <optgroup label={t('Sous-traitants du bon')}>
                        {fournisseursProposes.prioritaires.map((f) => <option key={f.id} value={f.id}>{nomFournisseur(f)}</option>)}
                      </optgroup>
                    )}
                    <optgroup label={t('Tous les prestataires')}>
                      {fournisseursProposes.autres.map((f) => <option key={f.id} value={f.id}>{nomFournisseur(f)}</option>)}
                    </optgroup>
                  </select>
                </label>
              )}
            </section>

            {type === 'COMMANDE' ? (
              <section className="pe-carte pe-totaux">
                <span className="pe-carte__titre">{t('Totaux')}</span>
                <dl>
                  <div><dt>{t('Total HT')}</dt><dd>{nombre(totaux.net)}</dd></div>
                  <div><dt>{t('TVA')}</dt><dd>{nombre(totaux.tva)}</dd></div>
                </dl>
                <div className="pe-totaux__ttc">
                  <span>{t('Total TTC')}</span>
                  <strong>{nombre(totaux.net + totaux.tva)} <small>DT</small></strong>
                </div>
                <span className="pe-totaux__nb">{t('{n} ligne(s)', { n: lignes.length })}</span>
              </section>
            ) : (
              <section className="pe-carte pe-totaux">
                <span className="pe-carte__titre">{t('Articles')}</span>
                <div className="pe-totaux__ttc">
                  <span>{t('{n} ligne(s)', { n: lignes.length })}</span>
                  <strong>{nombre(lignes.reduce((n, l) => n + nz(l.qte), 0), 0)} <small>{t('unités')}</small></strong>
                </div>
              </section>
            )}
          </aside>
        </div>
      )}
    </Modale>
  );
}

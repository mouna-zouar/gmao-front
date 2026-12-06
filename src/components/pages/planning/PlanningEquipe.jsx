import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check, ChevronLeft, ChevronRight, GripVertical, Inbox, LoaderCircle, Lock, MapPin, RefreshCw, Search, Sparkles, Users, X,
} from 'lucide-react';
import planningService from '../../../services/planningService';
import formationService from '../../../services/formationService';
import { useRequete } from '../../../store/hooks';
import { t, locale } from '../../../i18n';
import './PlanningEquipe.css';

// Valeurs par défaut, remplacées par les paramètres « Répartition automatique du planning »
const REGLAGES_DEFAUT = { heuresJour: 8, debutJournee: '08:00', samedi: false, dimanche: false, seuilVert: 80, seuilOrange: 100, habilitationObligatoire: false };
const RAFRAICHISSEMENT_MS = 60000;
const ETATS_BON = { 1: 'Nouveau', 2: 'Suspendu', 3: 'En cours', 4: 'Effectué', 10: 'Annulé' };
const TONS_LIEU = 6;
// Intervention terminée (2) ou bon effectué (4) : n'apparaît plus dans le planning
const estTermine = (c) => c.type !== 'RECLAMATION' && (Number(c.etatIntervenant) === 2 || Number(c.etatBon) === 4);

const pad = (n) => String(n).padStart(2, '0');
const cleJour = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const lundi = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); const j = (x.getDay() + 6) % 7; x.setDate(x.getDate() - j); return x; };
const plusJours = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const enDate = (v) => { if (!v) return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d; };
const heure = (d) => (d ? d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) : '');
const normaliser = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const fmtH = (h) => (Math.round(h * 10) / 10).toLocaleString(locale());
const tonLieu = (lieu) => {
  if (!lieu) return 0;
  let s = 0;
  for (let i = 0; i < lieu.length; i += 1) s = (s * 31 + lieu.charCodeAt(i)) % 9973;
  return (s % TONS_LIEU) + 1;
};
const heureDebut = (r) => { const [h, m] = String(r.debutJournee || '08:00').split(':').map(Number); return (h || 0) + (m || 0) / 60; };
const pourcent = (h, r) => Math.round((h / (r.heuresJour || 8)) * 100);
const niveauCharge = (h, r) => {
  if (h <= 0) return 'libre';
  const p = pourcent(h, r);
  return p <= r.seuilVert ? 'ok' : p <= r.seuilOrange ? 'plein' : 'surcharge';
};

export default function PlanningEquipe() {
  const navigate = useNavigate();
  const [debutSemaine, setDebutSemaine] = useState(() => lundi(new Date()));
  const [erreur, setErreur] = useState(null);
  const [message, setMessage] = useState(null);
  const [recherche, setRecherche] = useState('');
  const [lieu, setLieu] = useState('');
  const [parLieu, setParLieu] = useState(true);
  const [glisse, setGlisse] = useState(null);
  const [survol, setSurvol] = useState(null);
  const [enCours, setEnCours] = useState(false);
  const glisseRef = useRef(null);
  const [reglages, setReglages] = useState(REGLAGES_DEFAUT);
  const [propositions, setPropositions] = useState(null);
  const [repartition, setRepartition] = useState(false);

  const jours = useMemo(() => Array.from({ length: 7 }, (_, i) => plusJours(debutSemaine, i)), [debutSemaine]);

  const params = useMemo(() => {
    const fin = plusJours(debutSemaine, 7);
    fin.setMilliseconds(-1);
    return { debut: debutSemaine.toISOString(), fin: fin.toISOString() };
  }, [debutSemaine]);
  const requete = useRequete('planningEquipe', params);
  const donnees = useMemo(() => ({
    techniciens: requete.donnees?.techniciens ?? [], aPlanifier: requete.donnees?.aPlanifier ?? [],
  }), [requete.donnees]);
  const chargement = requete.enCours || requete.statut === 'vide';
  const { recharger } = requete;
  const charger = () => recharger(true);
  useEffect(() => {
    if (requete.erreur) setErreur(requete.erreur || t('Impossible de charger le planning de l’équipe.'));
  }, [requete.erreur]);
  useEffect(() => {
    const minuterie = setInterval(() => {
      if (!document.hidden && !glisseRef.current) recharger(true);
    }, RAFRAICHISSEMENT_MS);
    return () => clearInterval(minuterie);
  }, [recharger]);
  useEffect(() => {
    let actif = true;
    planningService.reglagesEquipe().then((r) => { if (actif && r) setReglages({ ...REGLAGES_DEFAUT, ...r }); }).catch(() => {});
    return () => { actif = false; };
  }, []);
  useEffect(() => { if (!message) return undefined; const m = setTimeout(() => setMessage(null), 4000); return () => clearTimeout(m); }, [message]);

  const changerSemaine = (d) => { setPropositions(null); setDebutSemaine(d); };
  const proposes = useMemo(() => new Set((propositions?.propositions || []).map((p) => p.bonId)), [propositions]);
  const propositionsJour = (personnelId, k) => (propositions?.propositions || [])
    .filter((p) => p.personnelId === personnelId && cleJour(enDate(p.debut) || new Date(0)) === k);

  const grille = useMemo(() => {
    const g = new Map();
    donnees.techniciens.forEach((tech) => {
      const parJour = new Map();
      (tech.creneaux || []).forEach((c) => {
        if (estTermine(c)) return;
        const d = enDate(c.debut);
        if (!d) return;
        const k = cleJour(d);
        if (!parJour.has(k)) parJour.set(k, []);
        parJour.get(k).push(c);
      });
      parJour.forEach((l) => l.sort((a, b) => (parLieu ? String(a.lieu || '~').localeCompare(String(b.lieu || '~')) : 0)
        || String(a.debut).localeCompare(String(b.debut))));
      g.set(tech.personnelId, parJour);
    });
    return g;
  }, [donnees.techniciens, parLieu]);

  const lieux = useMemo(() => {
    const s = new Set();
    donnees.techniciens.forEach((tech) => (tech.creneaux || []).forEach((c) => c.lieu && s.add(c.lieu)));
    donnees.aPlanifier.forEach((b) => b.lieu && s.add(b.lieu));
    return [...s].sort((a, b) => a.localeCompare(b));
  }, [donnees]);

  const chargeJour = (personnelId, k) => (grille.get(personnelId)?.get(k) || []).reduce((s, c) => s + (Number(c.heures) || 0), 0)
    + propositionsJour(personnelId, k).reduce((s, p) => s + (Number(p.heures) || 0), 0);
  const joursTravailles = 5 + (reglages.samedi ? 1 : 0) + (reglages.dimanche ? 1 : 0);
  const chargeSemaine = (personnelId) => jours.reduce((s, j) => s + chargeJour(personnelId, cleJour(j)), 0);

  const techniciens = useMemo(() => {
    const q = normaliser(recherche);
    const liste = [...donnees.techniciens];
    const presents = new Set(liste.map((tech) => tech.personnelId));
    (propositions?.techniciens || []).forEach((tech) => {
      if (!presents.has(tech.personnelId) && propositions.propositions.some((p) => p.personnelId === tech.personnelId)) {
        liste.push({ ...tech, creneaux: [] });
      }
    });
    return liste.filter((tech) => !q || normaliser(tech.nom).includes(q));
  }, [donnees.techniciens, propositions, recherche]);

  const aPlanifier = useMemo(() => {
    const l = donnees.aPlanifier.filter((b) => (!lieu || b.lieu === lieu) && !proposes.has(b.bonId));
    return parLieu ? [...l].sort((a, b) => String(a.lieu || '~').localeCompare(String(b.lieu || '~'))) : l;
  }, [donnees.aPlanifier, lieu, parLieu, proposes]);

  const repartir = async () => {
    setRepartition(true);
    setErreur(null);
    try {
      const fin = plusJours(debutSemaine, 7);
      fin.setMilliseconds(-1);
      const r = await planningService.propositions(debutSemaine, fin);
      if (r?.reglages) setReglages((x) => ({ ...x, ...r.reglages }));
      setPropositions(r);
      if (!r?.propositions?.length) setMessage(t('Aucune proposition : aucun bon ne peut être placé cette semaine.'));
    } catch (e) {
      setErreur(e?.response?.data?.message || t('La répartition automatique a échoué.'));
    } finally {
      setRepartition(false);
    }
  };
  const retirer = (bonId) => setPropositions((x) => ({ ...x, propositions: x.propositions.filter((p) => p.bonId !== bonId) }));
  const validerTout = async () => {
    const liste = propositions?.propositions || [];
    setEnCours(true);
    const echecs = [];
    let ok = 0;
    for (const p of liste) {
      try {
        await planningService.affecter(p.bonId, p.personnelId, p.nom, enDate(p.debut), p.heures);
        ok += 1;
      } catch (e) {
        echecs.push(`${p.bonNum} : ${e?.response?.data?.message || t('refusé')}`);
      }
    }
    setPropositions(null);
    setEnCours(false);
    if (echecs.length) setErreur(t('{n} affectation(s) refusée(s) — {d}', { n: echecs.length, d: echecs.join(' ; ') }));
    if (ok) setMessage(t('{n} bon(s) affecté(s).', { n: ok }));
    await charger();
  };

  /** Habilitation : avertit (ou bloque si exigée) quand le technicien n'a pas la formation demandée. */
  const controlerHabilitation = async (tech, bonId) => {
    try {
      const v = await formationService.verifier({ personnelId: tech.personnelId, bonMaintenanceId: bonId });
      if (v?.forme !== false) return { ok: true };
      const quoi = v.familleNom || v.equipementNom || t('cet équipement');
      if (reglages.habilitationObligatoire) {
        return { ok: false, texte: t('{nom} n’est pas habilité pour {quoi} (habilitation obligatoire).', { nom: tech.nom, quoi }) };
      }
      return { ok: true, avertissement: t('Attention : {nom} n’a pas la formation pour {quoi}.', { nom: tech.nom, quoi }) };
    } catch {
      return { ok: true };
    }
  };

  const visible = (c) => !lieu || c.lieu === lieu;

  const commencer = (e, type, item) => {
    const g = { type, item };
    glisseRef.current = g;
    setGlisse(g);
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', `${type}:${type === 'creneau' ? item.intervenantId : item.bonId}`); } catch {}
  };
  const terminer = () => { glisseRef.current = null; setGlisse(null); setSurvol(null); };

  // glisseRef est remis à zéro par onDragEnd (toujours déclenché après le dépôt)
  const deposer = async (tech, jour, g) => {
    setGlisse(null);
    setSurvol(null);
    if (!g || enCours) return;
    const k = cleJour(jour);
    if (g.type === 'proposition') {
      const p = g.item;
      const debut = new Date(jour);
      const h = Math.min(heureDebut(reglages) + chargeJour(tech.personnelId, k) - (p.personnelId === tech.personnelId
        && cleJour(enDate(p.debut) || new Date(0)) === k ? Number(p.heures) || 0 : 0), 17);
      debut.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0);
      const ctl = await controlerHabilitation(tech, p.bonId);
      if (!ctl.ok) { setErreur(ctl.texte); return; }
      setPropositions((x) => ({ ...x, propositions: x.propositions.map((q) => (q.bonId === p.bonId
        ? { ...q, personnelId: tech.personnelId, nom: tech.nom, debut: debut.toISOString(), raisons: [t('Placé à la main')] } : q)) }));
      if (ctl.avertissement) setMessage(ctl.avertissement);
      return;
    }
    const memeTech = g.type === 'creneau' && tech.personnelId === g.item.personnelId;
    let avertissement = null;
    if (!memeTech) {
      const ctl = await controlerHabilitation(tech, g.item.bonId);
      if (!ctl.ok) { setErreur(ctl.texte); return; }
      avertissement = ctl.avertissement;
    }
    setEnCours(true);
    try {
      if (g.type === 'creneau') {
        const c = g.item;
        const ancien = enDate(c.debut);
        if (ancien && cleJour(ancien) === k && tech.personnelId === c.personnelId) return;
        const debut = new Date(jour);
        if (ancien) debut.setHours(ancien.getHours(), ancien.getMinutes(), 0, 0); else debut.setHours(Math.floor(heureDebut(reglages)), Math.round((heureDebut(reglages) % 1) * 60), 0, 0);
        await planningService.deplacer(c.intervenantId, tech.personnelId, tech.nom, debut);
        setMessage(t('{bon} déplacé vers {nom}, {jour}', { bon: c.bonNum, nom: tech.nom, jour: jour.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'short' }) }));
      } else {
        const deja = chargeJour(tech.personnelId, k);
        const debut = new Date(jour);
        const h = Math.min(heureDebut(reglages) + deja, 17);
        debut.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0);
        await planningService.affecter(g.item.bonId, tech.personnelId, tech.nom, debut, g.item.heures);
        setMessage(t('{bon} affecté à {nom}, {jour}', { bon: g.item.bonNum, nom: tech.nom, jour: jour.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'short' }) }));
      }
      if (avertissement) setMessage(avertissement);
      await charger();
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Le déplacement n’a pas pu être enregistré.'));
    } finally {
      setEnCours(false);
    }
  };

  const tonDepot = (tech, k) => {
    if (!glisse) return null;
    const h = glisse.type === 'bon' ? (Number(glisse.item.heures) || 2) : (Number(glisse.item.heures) || 0);
    const deja = chargeJour(tech.personnelId, k) - (glisse.type !== 'bon' && glisse.item.personnelId === tech.personnelId
      && cleJour(enDate(glisse.item.debut) || new Date(0)) === k ? h : 0);
    return niveauCharge(deja + h, reglages);
  };

  const libelleSemaine = `${jours[0].toLocaleDateString(locale(), { day: 'numeric', month: 'short' })} – ${jours[6].toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const aujourdHui = cleJour(new Date());

  const carte = (c, tech) => {
    const d = enDate(c.debut);
    const ton = tonLieu(c.lieu);
    if (c.type === 'RECLAMATION') {
      return (
        <li key={`r-${c.reclamationId}`} className="peq-carte peq-carte--fixe peq-carte--reclamation" data-lieu={ton}
          title={[c.reclamationNum, c.equipementNom, c.lieu, c.titre].filter(Boolean).join(' · ')}>
          <button type="button" className="peq-carte__corps" onClick={() => navigate(`/reclamations?id=${c.reclamationId}`)}>
            <strong className="peq-carte__num">{c.reclamationNum}</strong>
            <span className="peq-carte__heure">{t('Réclamation')}{Number(c.urgence) === 3 ? ` · ${t('Urgent')}` : ''}</span>
            <span className="peq-carte__eq" dir="auto">{c.equipementNom || c.titre || '—'}</span>
            {c.lieu && <span className="peq-carte__lieu"><MapPin size={11} aria-hidden="true" /> {c.lieu}</span>}
          </button>
        </li>
      );
    }
    return (
      <li key={c.intervenantId} className={`peq-carte${c.deplacable ? '' : ' peq-carte--fixe'}${glisse?.item === c ? ' is-glisse' : ''}`}
        data-lieu={ton} draggable={c.deplacable && !enCours}
        onDragStart={(e) => commencer(e, 'creneau', { ...c, personnelId: tech.personnelId })} onDragEnd={terminer}
        title={[c.bonNum, c.equipementNom, c.lieu, ETATS_BON[c.etatBon] && t(ETATS_BON[c.etatBon])].filter(Boolean).join(' · ')}>
        <button type="button" className="peq-carte__corps" onClick={() => navigate(`/bons-maintenance?id=${c.bonId}`)}>
          <strong className="peq-carte__num">{c.bonNum}</strong>
          <span className="peq-carte__heure">{heure(d)} · {fmtH(Number(c.heures) || 0)} h</span>
          <span className="peq-carte__eq" dir="auto">{c.equipementNom || c.titre || '—'}</span>
          {c.lieu && <span className="peq-carte__lieu"><MapPin size={11} aria-hidden="true" /> {c.lieu}</span>}
        </button>
        {!c.deplacable && <Lock size={12} className="peq-carte__poignee" aria-label={t('Terminé')} />}
      </li>
    );
  };

  const carteProposee = (p) => (
    <li key={`p-${p.bonId}`} className={`peq-carte peq-carte--proposee${p.habilitationExigee && !p.habilite ? ' is-non-habilite' : ''}${glisse?.item === p ? ' is-glisse' : ''}`}
      data-lieu={tonLieu(p.lieu)} draggable={!enCours} onDragStart={(e) => commencer(e, 'proposition', p)} onDragEnd={terminer}
      title={[t('Proposition'), p.bonNum, p.equipementNom, ...(p.raisons || [])].filter(Boolean).join('\n')}>
      <button type="button" className="peq-carte__corps" onClick={() => navigate(`/bons-maintenance?id=${p.bonId}`)}>
        <strong className="peq-carte__num">{p.bonNum}</strong>
        <span className="peq-carte__heure">{heure(enDate(p.debut))} · {fmtH(Number(p.heures) || 0)} h</span>
        <span className="peq-carte__eq" dir="auto">{p.equipementNom || p.titre || '—'}</span>
      </button>
      <button type="button" className="peq-carte__retirer" onClick={() => retirer(p.bonId)} aria-label={t('Retirer la proposition')} title={t('Retirer la proposition')}>
        <X size={12} />
      </button>
    </li>
  );
  const nbPropositions = propositions?.propositions?.length || 0;

  return (
    <div className="peq-page">
      <div className="peq-barre">
        <div className="peq-nav">
          <button type="button" className="peq-btn peq-btn--icone" onClick={() => changerSemaine(plusJours(debutSemaine, -7))} aria-label={t('Semaine précédente')} title={t('Semaine précédente')}><ChevronLeft size={16} /></button>
          <span className="peq-nav__semaine">{libelleSemaine}</span>
          <button type="button" className="peq-btn peq-btn--icone" onClick={() => changerSemaine(plusJours(debutSemaine, 7))} aria-label={t('Semaine suivante')} title={t('Semaine suivante')}><ChevronRight size={16} /></button>
          <button type="button" className="peq-btn" onClick={() => changerSemaine(lundi(new Date()))}>{t('Cette semaine')}</button>
          <button type="button" className="peq-btn peq-btn--icone" onClick={() => charger()} disabled={chargement} aria-label={t('Rafraîchir')} title={t('Rafraîchir')}>
            {chargement ? <LoaderCircle size={16} className="peq-tourne" /> : <RefreshCw size={16} />}
          </button>
        </div>
        <button type="button" className="peq-btn peq-btn--primaire" onClick={repartir} disabled={repartition || enCours || chargement}>
          {repartition ? <LoaderCircle size={15} className="peq-tourne" /> : <Sparkles size={15} />}
          {t('Répartir automatiquement')}
        </button>
        <label className="peq-recherche">
          <Search size={15} aria-hidden="true" />
          <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder={t('Rechercher un technicien…')} aria-label={t('Rechercher un technicien…')} />
        </label>
        {lieux.length > 0 && (
          <select className="peq-select" value={lieu} onChange={(e) => setLieu(e.target.value)} aria-label={t('Lieu')}>
            <option value="">{t('Tous les lieux')}</option>
            {lieux.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        )}
        <label className="peq-case">
          <input type="checkbox" checked={parLieu} onChange={(e) => setParLieu(e.target.checked)} />
          {t('Regrouper par lieu')}
        </label>
        <div className="peq-legende" aria-label={t('Charge de la journée')}>
          <span data-niveau="ok">{t('Disponible')}</span>
          <span data-niveau="plein">{t('Presque plein')}</span>
          <span data-niveau="surcharge">{t('Surchargé')}</span>
          <span data-niveau="reclamation">{t('Réclamation')}</span>
        </div>
      </div>

      {erreur && <div className="peq-message peq-message--erreur" role="alert">{erreur}<button type="button" onClick={() => setErreur(null)} aria-label={t('Fermer')}>×</button></div>}
      {message && <div className="peq-message" role="status">{message}</div>}
      {propositions && (
        <div className="peq-propositions" role="status">
          <Sparkles size={15} aria-hidden="true" />
          <span>
            <strong>{t('{n} proposition(s)', { n: nbPropositions })}</strong>
            {propositions.nonPlanifies?.length > 0 && (
              <span className="peq-propositions__non" title={propositions.nonPlanifies.map((b) => `${b.bonNum} : ${b.raison}`).join('\n')}>
                {' · '}{t('{n} non placé(s)', { n: propositions.nonPlanifies.length })}
              </span>
            )}
          </span>
          <span className="peq-propositions__actions">
            <button type="button" className="peq-btn" onClick={() => setPropositions(null)} disabled={enCours}>{t('Annuler')}</button>
            <button type="button" className="peq-btn peq-btn--primaire" onClick={validerTout} disabled={enCours || nbPropositions === 0}>
              {enCours ? <LoaderCircle size={15} className="peq-tourne" /> : <Check size={15} />}
              {t('Valider tout')}
            </button>
          </span>
        </div>
      )}

      <div className="peq-corps">
        <div className="peq-grille" style={{ '--peq-jours': 7 }}>
          <div className="peq-ligne peq-ligne--tete">
            <div className="peq-tech peq-tech--tete"><Users size={14} aria-hidden="true" /> {t('Technicien')}</div>
            {jours.map((j) => {
              const k = cleJour(j);
              const weekend = j.getDay() === 0 || j.getDay() === 6;
              return (
                <div key={k} className={`peq-jour-tete${k === aujourdHui ? ' is-aujourdhui' : ''}${weekend ? ' is-weekend' : ''}`}>
                  <span>{j.toLocaleDateString(locale(), { weekday: 'short' })}</span>
                  <strong>{j.getDate()}</strong>
                </div>
              );
            })}
          </div>

          {chargement && donnees.techniciens.length === 0 ? (
            <div className="peq-vide"><LoaderCircle size={18} className="peq-tourne" /> {t('Chargement…')}</div>
          ) : techniciens.length === 0 ? (
            <div className="peq-vide">{t('Aucun technicien affecté cette semaine.')}</div>
          ) : techniciens.map((tech) => {
            const semaine = chargeSemaine(tech.personnelId);
            const capaciteSemaine = (reglages.heuresJour || 8) * joursTravailles;
            return (
              <div key={tech.personnelId} className="peq-ligne">
                <div className="peq-tech">
                  <span className="peq-tech__nom" title={tech.nom}>{tech.nom || `#${tech.personnelId}`}</span>
                  <span className="peq-tech__charge" data-niveau={niveauCharge(semaine / joursTravailles, reglages)}
                    title={t('{h} h prévues sur {c} h', { h: fmtH(semaine), c: fmtH(capaciteSemaine) })}>
                    <span className="peq-jauge"><span style={{ width: `${Math.min(100, (semaine / capaciteSemaine) * 100)}%` }} /></span>
                    {Math.round((semaine / capaciteSemaine) * 100)} % · {fmtH(semaine)} h
                  </span>
                </div>
                {jours.map((j) => {
                  const k = cleJour(j);
                  const liste = (grille.get(tech.personnelId)?.get(k) || []).filter(visible);
                  const h = chargeJour(tech.personnelId, k);
                  const cle = `${tech.personnelId}|${k}`;
                  const ton = tonDepot(tech, k);
                  const weekend = j.getDay() === 0 || j.getDay() === 6;
                  return (
                    <div key={k}
                      className={`peq-case-jour${k === aujourdHui ? ' is-aujourdhui' : ''}${weekend ? ' is-weekend' : ''}${survol === cle ? ' is-survol' : ''}`}
                      data-depot={ton || undefined}
                      onDragOver={(e) => { if (glisse) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (survol !== cle) setSurvol(cle); } }}
                      onDragLeave={() => { if (survol === cle) setSurvol(null); }}
                      onDrop={(e) => { e.preventDefault(); deposer(tech, j, glisse); }}>
                      {h > 0 && (
                        <span className="peq-case-jour__charge" data-niveau={niveauCharge(h, reglages)} title={t('{h} h prévues sur {c} h', { h: fmtH(h), c: fmtH(reglages.heuresJour) })}>
                          {pourcent(h, reglages)} %
                        </span>
                      )}
                      <ul className="peq-cartes">
                        {liste.map((c) => carte(c, tech))}
                        {propositionsJour(tech.personnelId, k).filter(visible).map((p) => carteProposee(p))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        <aside className="peq-attente" aria-label={t('Bons à planifier')}>
          <div className="peq-attente__tete">
            <Inbox size={15} aria-hidden="true" />
            <strong>{t('À planifier')}</strong>
            <span className="peq-compte">{aPlanifier.length}</span>
          </div>
          {aPlanifier.length === 0 ? (
            <p className="peq-attente__vide">{t('Tous les bons ouverts ont un technicien.')}</p>
          ) : (
            <ul className="peq-cartes peq-cartes--attente">
              {aPlanifier.map((b, i) => {
                const titreLieu = parLieu && (i === 0 || aPlanifier[i - 1].lieu !== b.lieu);
                return (
                  <li key={b.bonId} className="peq-attente__item">
                    {titreLieu && <span className="peq-attente__lieu"><MapPin size={11} aria-hidden="true" /> {b.lieu || t('Sans lieu')}</span>}
                    <div className={`peq-carte peq-carte--attente${glisse?.item === b ? ' is-glisse' : ''}`} data-lieu={tonLieu(b.lieu)}
                      draggable={!enCours} onDragStart={(e) => commencer(e, 'bon', b)} onDragEnd={terminer}
                      title={[b.bonNum, b.equipementNom, b.lieu].filter(Boolean).join(' · ')}>
                      <button type="button" className="peq-carte__corps" onClick={() => navigate(`/bons-maintenance?id=${b.bonId}`)}>
                        <span className="peq-carte__haut">
                          <strong>{b.bonNum}</strong>
                          <span className="peq-carte__heure">{fmtH(Number(b.heures) || 0)} h{Number(b.urgence) === 3 ? ` · ${t('Urgent')}` : ''}</span>
                        </span>
                        <span className="peq-carte__eq" dir="auto">{b.equipementNom || b.titre || '—'}</span>
                      </button>
                      <GripVertical size={14} className="peq-carte__poignee" aria-hidden="true" />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import {
  BellRing, Cable, ChevronDown, Clock, Info, LoaderCircle, MonitorDot, Network, RadioTower, RefreshCw, ServerCog, TriangleAlert, Wifi, WifiOff,
} from 'lucide-react';
import PageModal from '../../ui/modals/PageModal';
import AlertesMachines from '../AlertesMachines/AlertesMachines';
// import AppareilsDetectes from './AppareilsDetectes';  → ConnexionEquipements
// import MiseEnRoute from './MiseEnRoute';  → onglet « Mise en route » (Vues/SupervisionVues)
// import InviterAgent from './InviterAgent';  → ConnexionEquipements
// import modeleAppareilService from '../../../services/modeleAppareilService';  → ConnexionEquipements
import { libelleType } from '../Equipements/EquipementLiaisonAgent';
import { t, locale } from '../../../i18n';
import { ilYa } from '../../ui/Veille/Veille';
import { Badge, PLEIN } from '../../commun/TableauBord';
import './Supervision.css';
import '../TableauDeBord/TableauDeBord.css';
import { lireRequete } from '../../../store/referentiels';

const PALETTE = [PLEIN.teal, PLEIN.ambre, PLEIN.bleu, PLEIN.violet, PLEIN.vert, '#5ba8c9'];
const NIVEAUX = [
  { cle: 'critique', label: 'Critique', couleur: PLEIN.rouge, ton: 'danger' },
  { cle: 'alerte', label: 'Alerte', couleur: PLEIN.ambre, ton: 'orange' },
  { cle: 'info', label: 'Information', couleur: PLEIN.bleu, ton: 'info' },
];
const NIVEAU_TON = { CRITIQUE: 'danger', ALERTE: 'orange', INFO: 'info' };
const NIVEAU_LABEL = { CRITIQUE: 'Critique', ALERTE: 'Alerte', INFO: 'Information' };
const ETAT_LIAISON = {
  OK: { ton: 'succes', label: 'Lit correctement' },
  ALERTE: { ton: 'orange', label: 'Hors limites / défaut' },
  ERREUR: { ton: 'danger', label: 'Erreur' },
  ABSENT: { ton: 'danger', label: 'Introuvable' },
  ATTENTE: { ton: 'info', label: 'En attente' },
  NON_SUIVIE: { ton: 'neutre', label: 'Non suivie' },
};

const PERIODES = [
  { cle: 1, label: '1 h' },
  { cle: 6, label: '6 h' },
  { cle: 24, label: '24 h' },
  { cle: 168, label: '7 j' },
  { cle: 720, label: '30 j' },
];
const RAFRAICHISSEMENTS = [
  { cle: 0, label: 'Arrêt' },
  { cle: 30, label: '30 s' },
  { cle: 60, label: '1 min' },
  { cle: 300, label: '5 min' },
];

const CLE_PERIODE = 'gmao.supervision.periode';
const CLE_AUTO = 'gmao.supervision.auto';
// const CLE_AGENTS = 'gmao.supervision.agents-ouvert';  → ConnexionEquipements
const lire = (cle, defaut, valides) => {
  try {
    const v = Number(localStorage.getItem(cle));
    return valides.some((o) => o.cle === v) && localStorage.getItem(cle) !== null ? v : defaut;
  } catch { return defaut; }
};
const ecrire = (cle, v) => { try { localStorage.setItem(cle, String(v)); } catch {} };

const ms = (iso) => (iso ? new Date(iso).getTime() : NaN);
const MIN = 60e3;
const H = 60 * MIN;
const J = 24 * H;

function heure(v) {
  return new Date(v).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
}
function jour(v) {
  return new Date(v).toLocaleDateString(locale(), { day: '2-digit', month: 'short' });
}
function dateHeureCourte(v) {
  return `${jour(v)} · ${heure(v)}`;
}
function duree(minutes) {
  const m = Math.round(minutes);
  if (m < 60) return t('{n} min', { n: m });
  if (m < 1440) return m % 60 ? t('{h} h {m} min', { h: Math.floor(m / 60), m: m % 60 }) : t('{n} h', { n: m / 60 });
  return t('{j} j {h} h', { j: Math.floor(m / 1440), h: Math.floor((m % 1440) / 60) });
}
function nombre(v, dec = 0) {
  if (v == null || Number.isNaN(v)) return '—';
  return Number(v).toLocaleString(locale(), { maximumFractionDigits: dec, minimumFractionDigits: 0 });
}

function graduationsTemps(debut, fin, largeur = 9999) {
  const span = fin - debut;
  let pas;
  if (span <= 1.5 * H) pas = 10 * MIN;
  else if (span <= 7 * H) pas = H;
  else if (span <= 25 * H) pas = 3 * H;
  else if (span <= 8 * J) pas = J;
  else pas = 5 * J;
  const d = new Date(debut);
  d.setSeconds(0, 0);
  if (pas < H) {
    const k = pas / MIN;
    d.setMinutes(Math.ceil(d.getMinutes() / k) * k);
  } else if (pas < J) {
    const k = pas / H;
    d.setMinutes(0);
    if (d.getTime() < debut) d.setHours(d.getHours() + 1);
    while (d.getHours() % k !== 0) d.setHours(d.getHours() + 1);
  } else {
    d.setHours(0, 0, 0, 0);
    if (d.getTime() < debut) d.setDate(d.getDate() + 1);
  }
  const ticks = [];
  for (let v = d.getTime(); v <= fin && ticks.length < 40; v += pas) ticks.push(v);
  const k = Math.max(1, Math.ceil((ticks.length * 60) / Math.max(1, largeur)));
  return { ticks: ticks.filter((_, i) => i % k === 0), format: pas < J ? heure : jour };
}

function graduationsValeurs(min, max, n = 4) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min === max) { min -= 1; max += 1; }
  const brut = (max - min) / n;
  const p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= brut) || 10 * p;
  const a = Math.floor(min / pas) * pas;
  const b = Math.ceil(max / pas) * pas;
  const l = [];
  for (let v = a; v <= b + pas / 2; v += pas) l.push(Math.round(v * 1e6) / 1e6);
  return l;
}

export function useLargeur() {
  const ref = useRef(null);
  const [largeur, setLargeur] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setLargeur(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setLargeur(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, largeur];
}

// actionToujours : l'action reste visible même quand le bloc est replié (ex. « Ajouter un agent »)
export function Panneau({ titre, aide, meta, action, actionToujours = false, children, className = '', corpsClass = '', ouvert, onBasculer }) {
  const pliable = typeof onBasculer === 'function';
  const plie = pliable && !ouvert;
  return (
    <section className={`tb-carte sv-carte ${plie ? 'sv-carte--plie' : ''} ${className}`}>
      <div className="tb-carte-tete">
        <h3>
          {titre}
          {aide && (
            <span className="sv-aide" tabIndex={0} aria-label={aide}>
              <Info size={13} aria-hidden="true" />
              <span className="sv-aide__bulle" role="tooltip">{aide}</span>
            </span>
          )}
        </h3>
        {meta && <span className="tb-pastille">{meta}</span>}
        {(!plie || actionToujours) && action}
        {pliable && (
          <button type="button" className="sv-plier" onClick={onBasculer} aria-expanded={!plie}
            aria-label={plie ? t('Ouvrir') : t('Fermer')} title={plie ? t('Ouvrir') : t('Fermer')}>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      {!plie && <div className={`sv-carte__corps ${corpsClass}`}>{children}</div>}
    </section>
  );
}

export function Vide({ children }) {
  return <div className="sv-vide">{children}</div>;
}

export function Bulle({ bulle }) {
  if (!bulle) return null;
  return (
    <div className="sv-bulle" style={{ left: bulle.x, top: bulle.y, transform: bulle.aGauche ? 'translate(calc(-100% - 12px), 0)' : 'translate(12px, 0)' }} role="status">
      {bulle.titre && <div className="sv-bulle__titre">{bulle.titre}</div>}
      {bulle.lignes.map((l, i) => (
        <div className="sv-bulle__ligne" key={i}>
          {l.couleur && <span className="sv-bulle__marque" style={{ background: l.couleur }} aria-hidden="true" />}
          <span className="sv-bulle__label">{l.label}</span>
          <span className="sv-bulle__valeur">{l.valeur}</span>
        </div>
      ))}
    </div>
  );
}

function Etincelle({ valeurs, couleur }) {
  const [ref, w] = useLargeur();
  const h = 34;
  const max = Math.max(1, ...valeurs);
  const pts = valeurs.map((v, i) => [valeurs.length > 1 ? (i / (valeurs.length - 1)) * w : w / 2, h - 2 - (v / max) * (h - 6)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
  return (
    <div className="sv-etincelle" ref={ref} aria-hidden="true">
      {w > 0 && valeurs.length > 0 && (
        <svg width={w} height={h}>
          <path d={`${d}L${w},${h}L0,${h}Z`} fill={couleur} opacity="0.10" />
          <path d={d} fill="none" stroke={couleur} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}

const TON_CARTE = { marque: 'teal', succes: 'vert', attention: 'ambre', danger: 'rouge', orange: 'orange', info: 'bleu', neutre: 'neutre' };
const TON_BADGE = { marque: 'teal', succes: 'vert', attention: 'ambre', danger: 'rouge', orange: 'orange', info: 'bleu', neutre: 'gris' };

export function Indicateur({ icone: Icone, label, valeur, total, ton = 'neutre', etat, sous, etincelle }) {
  return (
    <div className={`tb-stat sv-indicateur tb-ton--${TON_CARTE[ton] || 'neutre'}`}>
      <div className="tb-stat-haut">
        <div className="tb-stat-icone"><Icone size={22} strokeWidth={2} aria-hidden="true" /></div>
        {etat && <span className={`tb-badge tb-badge--${TON_BADGE[ton] || 'gris'}`}>{etat}</span>}
      </div>
      <div>
        <div className="tb-stat-valeur">{valeur}{total != null && <small> / {total}</small>}</div>
        <div className="tb-stat-label">{label}</div>
        {sous && <div className="tb-stat-sous">{sous}</div>}
      </div>
      {etincelle}
    </div>
  );
}

function GraphiqueAlertes({ tranches, debut, fin, pasMinutes }) {
  const [ref, w] = useLargeur();
  const [bulle, setBulle] = useState(null);
  const h = 220;
  const m = { g: 34, d: 8, h: 10, b: 24 };
  const total = tranches.reduce((s, x) => s + x.critique + x.alerte + x.info, 0);
  const max = Math.max(1, ...tranches.map((x) => x.critique + x.alerte + x.info));
  const yTicks = graduationsValeurs(0, max, 4).filter((v) => Number.isInteger(v));
  const yMax = yTicks[yTicks.length - 1] || 1;
  const iw = Math.max(0, w - m.g - m.d);
  const ih = h - m.h - m.b;
  const x = (v) => m.g + ((v - debut) / (fin - debut)) * iw;
  const y = (v) => m.h + ih - (v / yMax) * ih;
  const largeurBarre = Math.max(2, (iw / Math.max(1, tranches.length)) - 2);
  const { ticks, format } = graduationsTemps(debut, fin, iw);

  return (
    <div className="sv-graph" ref={ref} dir="ltr">
      {w > 0 && (
        <svg width={w} height={h} role="img" aria-label={t('Alertes reçues par tranche de temps : {n} au total', { n: total })} onMouseLeave={() => setBulle(null)}>
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={m.g} x2={w - m.d} y1={y(v)} y2={y(v)} className="sv-grille" />
              <text x={m.g - 6} y={y(v)} className="sv-axe" textAnchor="end" dominantBaseline="middle">{v}</text>
            </g>
          ))}
          {ticks.map((v) => (
            <text key={v} x={x(v)} y={h - 6} className="sv-axe" textAnchor="middle">{format(v)}</text>
          ))}
          {tranches.map((tr) => {
            const t0 = ms(tr.t);
            const bx = x(t0) + 1;
            let cumul = 0;
            const somme = tr.critique + tr.alerte + tr.info;
            const actif = bulle?.cle === tr.t;
            return (
              <g key={tr.t}>
                {NIVEAUX.map((n, i) => {
                  const v = tr[n.cle];
                  if (!v) return null;
                  const y1 = y(cumul + v);
                  const y0 = y(cumul);
                  cumul += v;
                  const haut = NIVEAUX.slice(i + 1).every((s) => !tr[s.cle]);
                  const hauteur = Math.max(1, y0 - y1 - (cumul === v ? 0 : 2));
                  return (
                    <rect key={n.cle} x={bx} y={y1} width={largeurBarre} height={hauteur}
                      rx={haut ? Math.min(3, largeurBarre / 2) : 0} fill={n.couleur} opacity={bulle && !actif ? 0.45 : 1} />
                  );
                })}
                <rect x={bx - 1} y={m.h} width={largeurBarre + 2} height={ih} fill="transparent"
                  onMouseMove={(e) => {
                    const r = ref.current.getBoundingClientRect();
                    const px = e.clientX - r.left;
                    setBulle({
                      cle: tr.t, x: px, y: Math.max(0, e.clientY - r.top - 30), aGauche: px > w * 0.65,
                      titre: `${dateHeureCourte(t0)} → ${heure(t0 + pasMinutes * MIN)}`,
                      lignes: [
                        ...NIVEAUX.map((n) => ({ couleur: n.couleur, label: t(n.label), valeur: nombre(tr[n.cle]) })),
                        { label: t('Total'), valeur: nombre(somme) },
                      ],
                    });
                  }} />
              </g>
            );
          })}
          <line x1={m.g} x2={w - m.d} y1={y(0)} y2={y(0)} className="sv-axe-ligne" />
        </svg>
      )}
      <Bulle bulle={bulle} />
      <ul className="sv-legende">
        {NIVEAUX.map((n) => (
          <li key={n.cle}><span className="sv-legende__marque" style={{ background: n.couleur }} />{t(n.label)}
            <b>{nombre(tranches.reduce((s, x) => s + x[n.cle], 0))}</b></li>
        ))}
      </ul>
    </div>
  );
}

function GraphiqueCourbes({ series, debut, fin, couleurs }) {
  const [ref, w] = useLargeur();
  const [survol, setSurvol] = useState(null);
  const h = 230;
  const m = { g: 44, d: 10, h: 10, b: 24 };
  const toutes = series.flatMap((s) => s.points.map((p) => p[1]));
  const seuils = series.length === 1 ? [series[0].min, series[0].max].filter((v) => v != null) : [];
  const yTicks = graduationsValeurs(Math.min(...toutes, ...seuils), Math.max(...toutes, ...seuils), 4);
  const y0 = yTicks[0];
  const y1 = yTicks[yTicks.length - 1];
  const iw = Math.max(0, w - m.g - m.d);
  const ih = h - m.h - m.b;
  const x = (v) => m.g + ((v - debut) / (fin - debut)) * iw;
  const y = (v) => m.h + ih - ((v - y0) / (y1 - y0 || 1)) * ih;
  const { ticks, format } = graduationsTemps(debut, fin, iw);
  const unite = series[0]?.unite || '';
  const dec = Math.abs(y1 - y0) < 10 ? 2 : 1;

  const chemins = series.map((s) => {
    let d = '';
    let precedent = null;
    const ecart = (fin - debut) / 40;
    s.points.forEach(([iso, v]) => {
      const tt = ms(iso);
      d += `${precedent == null || tt - precedent > Math.max(ecart, 3 * MIN) ? 'M' : 'L'}${x(tt).toFixed(1)},${y(v).toFixed(1)}`;
      precedent = tt;
    });
    return d;
  });

  const surMouvement = (e) => {
    const r = ref.current.getBoundingClientRect();
    const px = e.clientX - r.left;
    if (px < m.g || px > w - m.d) { setSurvol(null); return; }
    const tt = debut + ((px - m.g) / iw) * (fin - debut);
    const lignes = [];
    let tRef = null;
    series.forEach((s, i) => {
      let meilleur = null;
      s.points.forEach((p) => {
        const d = Math.abs(ms(p[0]) - tt);
        if (meilleur == null || d < meilleur.d) meilleur = { d, p };
      });
      if (meilleur && meilleur.d < (fin - debut) / 20) {
        tRef = tRef ?? ms(meilleur.p[0]);
        lignes.push({ i, couleur: couleurs[s.liaisonId], label: s.libelle || s.equipementNom, valeur: `${nombre(meilleur.p[1], dec)} ${s.unite}`.trim(), t: ms(meilleur.p[0]), v: meilleur.p[1] });
      }
    });
    if (!lignes.length) { setSurvol(null); return; }
    setSurvol({ px: x(tRef), lignes, bulle: { x: px, y: 8, aGauche: px > w * 0.6, titre: dateHeureCourte(tRef), lignes } });
  };

  return (
    <div className="sv-graph" ref={ref} dir="ltr">
      {w > 0 && (
        <svg width={w} height={h} role="img" aria-label={t('Courbes des sondes ({u})', { u: unite || t('sans unité') })}
          onMouseMove={surMouvement} onMouseLeave={() => setSurvol(null)}>
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={m.g} x2={w - m.d} y1={y(v)} y2={y(v)} className="sv-grille" />
              <text x={m.g - 6} y={y(v)} className="sv-axe" textAnchor="end" dominantBaseline="middle">{nombre(v, 2)}</text>
            </g>
          ))}
          {ticks.map((v) => (
            <text key={v} x={x(v)} y={h - 6} className="sv-axe" textAnchor="middle">{format(v)}</text>
          ))}
          {seuils.map((v, i) => (
            <g key={`s${i}`}>
              <line x1={m.g} x2={w - m.d} y1={y(v)} y2={y(v)} className="sv-seuil" />
              <text x={w - m.d - 4} y={y(v) - 4} className="sv-seuil__txt" textAnchor="end">
                {i === 0 && series[0].min != null ? t('Min {v}', { v: nombre(v, 2) }) : t('Max {v}', { v: nombre(v, 2) })}
              </text>
            </g>
          ))}
          {series.map((s, i) => (
            <path key={s.liaisonId} d={chemins[i]} fill="none" stroke={couleurs[s.liaisonId]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {series.map((s) => s.points.length === 1 && (
            <circle key={`p${s.liaisonId}`} cx={x(ms(s.points[0][0]))} cy={y(s.points[0][1])} r="4" fill={couleurs[s.liaisonId]} />
          ))}
          {survol && (
            <g pointerEvents="none">
              <line x1={survol.px} x2={survol.px} y1={m.h} y2={m.h + ih} className="sv-viseur" />
              {survol.lignes.map((l) => (
                <circle key={l.i} cx={x(l.t)} cy={y(l.v)} r="4.5" fill={l.couleur} stroke="#fff" strokeWidth="2" />
              ))}
            </g>
          )}
        </svg>
      )}
      <Bulle bulle={survol?.bulle} />
      <table className="sv-legende-table">
        <thead>
          <tr><th>{t('Sonde')}</th><th>{t('Dernière')}</th><th>{t('Moyenne')}</th><th>{t('Max')}</th></tr>
        </thead>
        <tbody>
          {series.map((s) => {
            const v = s.points.map((p) => p[1]);
            return (
              <tr key={s.liaisonId}>
                <td>
                  <span className="sv-legende__marque" style={{ background: couleurs[s.liaisonId] }} />
                  <span className="sv-legende__nom">{s.libelle || libelleType(s.type)}</span>
                  <span className="sv-legende__eq">{s.equipementNom}</span>
                </td>
                <td>{nombre(v[v.length - 1], dec)} {s.unite}</td>
                <td>{nombre(v.reduce((a, b) => a + b, 0) / v.length, dec)}</td>
                <td>{nombre(Math.max(...v), dec)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function AnneauxDisponibilite({ lignes, onOuvrir }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <ul className="sv-anneaux">
      {lignes.map((l) => {
        const teste = l.testee !== false;
        const pct = teste ? Math.max(0, Math.min(100, Number(l.tauxPct) || 0)) : 0;
        const ton = !teste ? 'neutre' : l.horsLigneMaintenant || pct < 95 ? 'danger' : pct < 99.5 ? 'attention' : 'succes';
        const nbCoupures = l.coupures?.length || 0;
        return (
          <li key={l.equipementId}>
            <button type="button" className={`sv-anneau sv-anneau--${ton}`} onClick={() => onOuvrir(l.equipementId)} title={l.nom}>
              <span className="sv-anneau__cercle">
                <svg viewBox="0 0 76 76" aria-hidden="true">
                  <circle cx="38" cy="38" r={r} className="sv-anneau__fond" />
                  {teste && (
                    <circle cx="38" cy="38" r={r} className="sv-anneau__arc" strokeDasharray={c}
                      style={{ '--fin': c * (1 - pct / 100), '--plein': c }} transform="rotate(-90 38 38)" />
                  )}
                </svg>
                <b>{teste ? `${nombre(pct, pct === 100 ? 0 : 1)} %` : '—'}</b>
              </span>
              <span className="sv-anneau__nom">
                {l.horsLigneMaintenant
                  ? <WifiOff size={13} className="sv-ko" aria-label={t('Hors ligne')} />
                  : teste ? <Wifi size={13} className="sv-ok" aria-label={t('En ligne')} />
                    : <Wifi size={13} className="sv-neutre" aria-label={t('Pas encore testé')} />}
                <span>{l.nom}</span>
              </span>
              <span className="sv-anneau__sous">
                {!teste ? t('Pas encore testé')
                  : nbCoupures ? t('{n} coupure(s) · {d}', { n: nbCoupures, d: duree(l.minutesHorsLigne || 0) })
                    : t('aucune coupure')}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// function FriseDisponibilite({ lignes, debut, fin, onOuvrir }) {
//   const [ref, w] = useLargeur();
//   const [bulle, setBulle] = useState(null);
//   const nomL = Math.min(190, Math.max(110, w * 0.26));
//   const tauxL = 64;
//   const iw = Math.max(0, w - nomL - tauxL - 12);
//   const x = (v) => ((v - debut) / (fin - debut)) * iw;
//   const { ticks, format } = graduationsTemps(debut, fin, iw);

//   const montrer = (e, titre, lignesBulle) => {
//     const r = ref.current.getBoundingClientRect();
//     const px = e.clientX - r.left;
//     setBulle({ x: px, y: e.clientY - r.top + 10, aGauche: px > w * 0.6, titre, lignes: lignesBulle });
//   };

//   return (
//     <div className="sv-frise" ref={ref} onMouseLeave={() => setBulle(null)}>
//       {lignes.map((l) => (
//         <div className="sv-frise__ligne" key={l.equipementId}>
//           <button type="button" className="sv-frise__nom" style={{ width: nomL }} onClick={() => onOuvrir(l.equipementId)} title={l.nom}>
//             {l.horsLigneMaintenant
//               ? <WifiOff size={13} className="sv-ko" aria-label={t('Hors ligne')} />
//               : l.testee === false
//                 ? <Wifi size={13} className="sv-neutre" aria-label={t('Pas encore testé')} />
//                 : <Wifi size={13} className="sv-ok" aria-label={t('En ligne')} />}
//             <span>{l.nom}</span>
//           </button>
//           <div className={`sv-frise__barre${l.testee === false ? ' sv-frise__barre--non-teste' : ''}`} style={{ width: iw }} dir="ltr"
//             onMouseMove={(e) => {
//               if (e.target.dataset.coupure) return;
//               montrer(e, l.nom, l.testee === false ? [{ label: t('Disponibilité'), valeur: t('Pas encore testé') }] : [
//                 { couleur: PLEIN.vert, label: t('En ligne'), valeur: `${nombre(l.tauxPct, 1)} %` },
//                 { label: t('Hors ligne'), valeur: l.minutesHorsLigne ? duree(l.minutesHorsLigne) : t('aucune coupure') },
//                 ...(l.adresseIp ? [{ label: t('Adresse IP'), valeur: l.adresseIp }] : []),
//               ]);
//             }}>
//             {l.coupures.map((c, i) => {
//               const a = ms(c.debut);
//               const b = ms(c.fin);
//               return (
//                 <span key={i} className="sv-frise__coupure" data-coupure="1"
//                   style={{ left: x(a), width: Math.max(2, x(b) - x(a)) }}
//                   onMouseMove={(e) => montrer(e, `${l.nom} — ${t('Hors ligne')}`, [
//                     { couleur: PLEIN.rouge, label: t('Début'), valeur: dateHeureCourte(a) },
//                     { label: t('Fin'), valeur: b >= fin - MIN ? t('en cours') : dateHeureCourte(b) },
//                     { label: t('Durée'), valeur: duree((b - a) / MIN) },
//                   ])} />
//               );
//             })}
//           </div>
//           {l.testee === false ? (
//             <span className="sv-frise__taux" data-ton="neutre" title={t('Pas encore testé')}>—</span>
//           ) : (
//             <span className="sv-frise__taux" data-ton={l.tauxPct >= 99.5 ? 'succes' : l.tauxPct >= 95 ? 'attention' : 'danger'}>
//               {nombre(l.tauxPct, 1)} %
//             </span>
//           )}
//         </div>
//       ))}
//       <div className="sv-frise__axe" style={{ marginInlineStart: nomL, width: iw }} dir="ltr">
//         {ticks.map((v) => <span key={v} style={{ left: x(v) }}>{format(v)}</span>)}
//       </div>
//       <ul className="sv-legende">
//         <li><span className="sv-legende__marque" style={{ background: PLEIN.vert }} /><Wifi size={12} aria-hidden="true" />{t('En ligne')}</li>
//         <li><span className="sv-legende__marque" style={{ background: PLEIN.rouge }} /><WifiOff size={12} aria-hidden="true" />{t('Hors ligne')}</li>
//       </ul>
//       <Bulle bulle={bulle} />
//     </div>
//   );
// }

function Classement({ lignes, onOuvrir }) {
  const max = Math.max(1, ...lignes.map((l) => l.nombre));
  return (
    <ol className="sv-classement">
      {lignes.map((l) => (
        <li key={l.equipementId}>
          <button type="button" onClick={() => onOuvrir(l.equipementId)} title={l.nom}>
            <span className="sv-classement__nom">{l.nom}</span>
            <span className="sv-classement__n">
              {nombre(l.nombre)}
              {l.critiques > 0 && <small> · {t('{n} critique(s)', { n: l.critiques })}</small>}
            </span>
            <span className="sv-classement__piste" aria-hidden="true">
              <span style={{ width: `${(l.nombre / max) * 100}%` }} />
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export default function Supervision() {
  const navigate = useNavigate();
  const [emplacementOutils] = useState(() => (typeof document !== 'undefined' ? document.getElementById('pvues-outils') : null));
  const [heures, setHeures] = useState(() => lire(CLE_PERIODE, 24, PERIODES));
  const [auto, setAuto] = useState(() => lire(CLE_AUTO, 60, RAFRAICHISSEMENTS));
  const [donnees, setDonnees] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [majLe, setMajLe] = useState(null);
  const enCours = useRef(false);
  const [alertesOuvert, setAlertesOuvert] = useState(false);
  // agents de terrain et invitation : déplacés dans Paramétrages › Connexion des équipements
  // const [invitation, setInvitation] = useState(false);
  // const [agentsOuvert, setAgentsOuvert] = useState(() => { try { return localStorage.getItem(CLE_AGENTS) !== '0'; } catch { return true; } });
  // const basculerAgents = () => setAgentsOuvert((o) => { ecrire(CLE_AGENTS, o ? '0' : '1'); return !o; });
  const [nbAlertes, setNbAlertes] = useState(0);
  useEffect(() => {
    const compter = () => lireRequete('compteAlertesMachines').then(setNbAlertes).catch(() => {});
    compter();
    const minuterie = setInterval(() => { if (!document.hidden) compter(); }, 60 * 1000);
    return () => clearInterval(minuterie);
  }, [alertesOuvert]);

  const charger = useCallback(async () => {
    if (enCours.current) return;
    enCours.current = true;
    setChargement(true);
    try {
      const d = await lireRequete('supervision', { heures });
      setDonnees(d);
      setErreur(null);
      setMajLe(Date.now());
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Impossible de charger la supervision.'));
    } finally {
      enCours.current = false;
      setChargement(false);
    }
  }, [heures]);

  useEffect(() => { charger(); }, [charger]);
  useEffect(() => {
    if (!auto) return undefined;
    const id = setInterval(() => { if (!document.hidden) charger(); }, auto * 1000);
    return () => clearInterval(id);
  }, [auto, charger]);

  const ouvrir = useCallback((id) => id && navigate(`/equipement/${id}`), [navigate]);

  const debut = ms(donnees?.periode?.debut);
  const fin = ms(donnees?.periode?.fin);
  const ind = donnees?.indicateurs || {};

  const couleurs = useMemo(() => {
    const ids = [...new Set((donnees?.liaisons || []).map((l) => l.id))].sort((a, b) => a - b);
    const c = {};
    ids.forEach((id, i) => { c[id] = PALETTE[i % PALETTE.length]; });
    return c;
  }, [donnees?.liaisons]);

  const groupes = useMemo(() => {
    const g = new Map();
    (donnees?.mesures || []).forEach((s) => {
      const u = s.unite || '';
      if (!g.has(u)) g.set(u, []);
      g.get(u).push(s);
    });
    return [...g.entries()].flatMap(([u, l]) => {
      const morceaux = [];
      for (let i = 0; i < l.length; i += 6) morceaux.push({ unite: u, series: l.slice(i, i + 6), cle: `${u}-${i}` });
      return morceaux;
    });
  }, [donnees?.mesures]);

  const etats = useMemo(() => {
    const l = [];
    (donnees?.connexions || []).forEach((c) => l.push({
      cle: `ip-${c.id}`, equipementId: c.lotArticleImmobilistationId, nom: c.equipementNom || `#${c.lotArticleImmobilistationId}`,
      type: t('Réseau IP'), icone: Network, adresse: `${c.adresseIp}${c.port ? `:${c.port}` : ''}`,
      etat: c.horsLigneDepuis ? { ton: 'danger', label: t('Hors ligne') } : c.dernierResultat === 'EN_LIGNE' ? { ton: 'succes', label: t('En ligne') } : { ton: 'neutre', label: t('Non vérifié') },
      valeur: c.dernierTempsMs != null && !c.horsLigneDepuis ? `${c.dernierTempsMs} ms` : c.horsLigneDepuis ? t('depuis {d}', { d: ilYa(c.horsLigneDepuis) }) : '—',
      date: c.derniereVerification, rang: c.horsLigneDepuis ? 0 : 2,
    }));
    (donnees?.liaisons || []).filter((x) => x.actif !== false).forEach((x) => {
      const e = ETAT_LIAISON[x.dernierEtat] || ETAT_LIAISON.ATTENTE;
      l.push({
        cle: `li-${x.id}`, equipementId: x.lotArticleImmobilistationId, nom: x.equipementNom || `#${x.lotArticleImmobilistationId}`,
        type: libelleType(x.type), icone: Cable, adresse: t('agent {a}', { a: x.agentNom }),
        etat: { ton: e.ton, label: t(e.label) },
        valeur: x.derniereValeur != null ? `${nombre(x.derniereValeur, 2)} ${x.unite || ''}`.trim() : (x.dernierMessage || '—'),
        echec: x.dernierEchecLe ? t('Dernier échec : {m} · {d}', { m: x.dernierEchec || t('Erreur'), d: ilYa(x.dernierEchecLe) }) : null,
        date: x.derniereLecture, rang: e.ton === 'danger' ? 0 : e.ton === 'orange' || x.dernierEtat === 'NON_SUIVIE' ? 1 : 2,
      });
    });
    return l.sort((a, b) => a.rang - b.rang || a.nom.localeCompare(b.nom));
  }, [donnees?.connexions, donnees?.liaisons]);

  // rechargement des agents et annulation d'invitation : déplacés dans ConnexionEquipements
  // const rechargerAgents = useCallback(async () => {
  //   try {
  //     setDonnees(await lireRequete('supervision', { heures }, { forcer: true }));
  //     setMajLe(Date.now());
  //   } catch { /* la prochaine actualisation réessaiera */ }
  // }, [heures]);
  // const annulerInvitation = useCallback(async (a) => {
  //   try { await modeleAppareilService.annulerInvitation(a.id); } catch { /* déjà annulée */ }
  //   rechargerAgents();
  // }, [rechargerAgents]);

  const tranches = donnees?.alertesParTranche || [];
  const avecAlertes = tranches.some((x) => x.critique + x.alerte + x.info);
  const avecDispo = (donnees?.disponibilite?.length || 0) > 0;
  const avecClassement = (donnees?.classement?.length || 0) > 0;
  const pret = donnees && Number.isFinite(debut) && Number.isFinite(fin);
  const agentsArretes = (ind.agents || 0) - (ind.agentsEnLigne || 0);

  const TON_KPI = { ok: 'vert', attention: 'ambre', alerte: 'rouge', info: 'bleu' };
  // carte du haut cachée quand il n'y a rien à compter
  const kpi = ({ icone: Ic, label, valeur, total, ton, tonDefaut = 'teal', sous, extra, onClick, titre, masquer }) => {
    if (masquer) return null;
    const Balise = onClick ? 'button' : 'div';
    return (
    <Balise {...(onClick ? { type: 'button', onClick, title: titre } : {})} className={`tb-stat tb-ton--${TON_KPI[ton] || tonDefaut}`}>
      <div className="tb-stat-haut"><div className="tb-stat-icone"><Ic size={22} strokeWidth={2} aria-hidden="true" /></div></div>
      <div>
        <div className="tb-stat-valeur">{valeur}{total != null && <small> / {nombre(total)}</small>}</div>
        <div className="tb-stat-label">{label}</div>
        {sous && <div className="tb-stat-sous">{sous}</div>}
        {extra}
      </div>
    </Balise>
    );
  };

  const barreHaut = (
    <div className="rv2-haut">
      <nav className="rv2-onglets" role="tablist" aria-label={t('Période')}>
        {PERIODES.map((p) => (
          <button key={p.cle} type="button" role="tab" aria-selected={heures === p.cle}
            className={`rv2-onglet ${heures === p.cle ? 'is-actif' : ''}`}
            onClick={() => { setHeures(p.cle); ecrire(CLE_PERIODE, p.cle); }}>
            {p.cle === heures && <Clock size={14} aria-hidden="true" />}{t(p.label)}
          </button>
        ))}
      </nav>
      <div className="rv2-haut__droite">
        {majLe && (
          <span className="sv-maj" title={pret ? `${dateHeureCourte(debut)} → ${dateHeureCourte(fin)}` : undefined}>
            <span className={`sv-maj__point ${auto ? 'is-live' : ''}`} aria-hidden="true" />
            {t('Mis à jour à {h}', { h: new Date(majLe).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }) })}
          </span>
        )}
        <label className="sv-auto" title={t('Rafraîchissement automatique')}>
          <RefreshCw size={14} aria-hidden="true" />
          <span className="vl-sr">{t('Rafraîchissement automatique')}</span>
          <select value={auto} onChange={(e) => { const v = Number(e.target.value); setAuto(v); ecrire(CLE_AUTO, v); }}>
            {RAFRAICHISSEMENTS.map((r) => <option key={r.cle} value={r.cle}>{t(r.label)}</option>)}
          </select>
        </label>
        <button type="button" className={`rv2-btn sv-btn-alertes ${nbAlertes > 0 ? 'is-actif' : ''}`} onClick={() => setAlertesOuvert(true)}
          title={t('Alertes SNMP, Syslog et coupures réseau')}>
          <RadioTower size={14} aria-hidden="true" /> {t('Alertes machines')}
          {nbAlertes > 0 && <span className="sv-btn-alertes__badge" aria-label={t('{n} à traiter', { n: nbAlertes })}>{nbAlertes > 99 ? '99+' : nbAlertes}</span>}
        </button>
        <button type="button" className="rv2-btn" onClick={charger} disabled={chargement}>
          {chargement ? <LoaderCircle size={14} className="tb-tourne" aria-hidden="true" /> : <RefreshCw size={14} strokeWidth={2.4} aria-hidden="true" />}
          {t('Rafraîchir')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="tb-container sv-page sv-v2 tbd-neo sv-neo">
      {emplacementOutils ? createPortal(<div className="sv-neo sv-outils-haut">{barreHaut}</div>, emplacementOutils) : barreHaut}
      {erreur && <p className="tb-message tb-message--erreur">{erreur}</p>}
      {!donnees && !erreur && <div className="tb-chargement">{t('Chargement…')}</div>}

      {pret && (
        <div className="sv-grille-panneaux">
          <div className="tb-stats tb-stats--compact sv-stats sv-l12">
            {kpi({ icone: MonitorDot, label: t('Équipements connectés'), valeur: nombre(ind.equipementsConnectes), tonDefaut: 'teal',
              masquer: !ind.equipementsConnectes,
              sous: t('{ip} en IP · {l} liaison(s) agent', { ip: ind.avecIp, l: ind.liaisons }) })}
            {kpi({ icone: Wifi, label: t('En ligne'), valeur: nombre(ind.enLigne), total: ind.avecIp, tonDefaut: 'vert',
              masquer: !ind.avecIp, // « 0 / 6 » reste visible : rien ne répond
              ton: ind.avecIp && ind.enLigne === ind.avecIp ? 'ok' : ind.avecIp ? 'attention' : null,
              sous: ind.avecIp && ind.enLigne === ind.avecIp ? t('Tout répond') : t('Partiel') })}
            {kpi({ icone: WifiOff, label: t('Hors ligne'), valeur: nombre(ind.horsLigne), tonDefaut: 'gris', masquer: !ind.horsLigne,
              ton: ind.horsLigne ? 'alerte' : null, sous: ind.horsLigne ? t('À vérifier') : t('Aucune coupure') })}
            {kpi({ icone: BellRing, label: t('Alertes ouvertes'), valeur: nombre(ind.alertesOuvertes), tonDefaut: 'bleu', masquer: !ind.alertesOuvertes,
              ton: ind.critiquesOuvertes ? 'alerte' : ind.alertesOuvertes ? 'attention' : null,
              sous: ind.critiquesOuvertes ? t('{n} critique(s)', { n: ind.critiquesOuvertes }) : ind.alertesOuvertes ? t('À traiter') : t('Rien à traiter'),
              onClick: () => setAlertesOuvert(true), titre: t('Voir les alertes machines'),
              extra: <Etincelle valeurs={tranches.map((x) => x.critique + x.alerte + x.info)} couleur={ind.critiquesOuvertes ? PLEIN.rouge : PLEIN.teal} /> })}
            {kpi({ icone: ServerCog, label: t('Agents en ligne'), valeur: nombre(ind.agentsEnLigne), total: ind.agents, tonDefaut: 'violet',
              onClick: () => navigate('/supervision?vue=agents'), titre: t('Voir les agents et les appareils détectés'),
              masquer: !ind.agents, // « 0 / 4 » reste visible : tous les agents sont arrêtés
              ton: !ind.agents ? null : agentsArretes ? 'alerte' : 'ok',
              sous: !ind.agents ? t('Aucun agent') : agentsArretes ? t('{n} arrêté(s)', { n: agentsArretes }) : t('Tous actifs') })}
            {kpi({ icone: Cable, label: t('Liaisons en défaut'), valeur: nombre(ind.liaisonsProbleme), total: ind.liaisons, tonDefaut: 'gris',
              masquer: !ind.liaisonsProbleme,
              ton: !ind.liaisons ? null : ind.liaisonsProbleme ? 'attention' : null,
              sous: !ind.liaisons ? t('Aucune liaison') : ind.liaisonsProbleme ? t('À vérifier') : t('Toutes lisent') })}
          </div>

          {/* graphiques sans donnée sur la période : cachés, le panneau voisin prend la largeur */}
          {avecAlertes && (
            <Panneau className={avecDispo ? 'sv-l6' : 'sv-l8'} titre={t('Alertes reçues')}
              aide={t('Alertes des machines (SNMP, Syslog, agents, surveillance réseau) reçues sur la période, par niveau.')}
              meta={t('par tranche de {d}', { d: duree(donnees.periode.pasAlertesMinutes) })}>
              <GraphiqueAlertes tranches={tranches} debut={debut} fin={fin} pasMinutes={donnees.periode.pasAlertesMinutes} />
            </Panneau>
          )}
          {avecDispo && (
            <Panneau className={avecAlertes ? 'sv-l6' : avecClassement ? 'sv-l8' : 'sv-l12'} titre={t('Disponibilité réseau')}
              aide={t('Coupures constatées par la surveillance réseau et les agents, pour les équipements avec une adresse IP. Les moins disponibles en premier.')}
              meta={t('{n} équipement(s)', { n: donnees.disponibilite.length })} corpsClass="sv-defile">
              <AnneauxDisponibilite lignes={donnees.disponibilite} onOuvrir={ouvrir} />
            </Panneau>
          )}
{/* Déplacé dans Paramétrages › Connexion des équipements :
          <Panneau className={avecAlertes ? 'sv-l4' : 'sv-l12'} titre={t('Agents de terrain')}
            ouvert={agentsOuvert} onBasculer={basculerAgents}
            meta={agentsOuvert ? null : t('{n} agent(s) · {e} en ligne', { n: donnees.agents.length, e: donnees.agents.filter((a) => a.etat === 'EN_LIGNE').length })} aide={t('Programmes installés sur les PC d’atelier : ils testent les équipements et envoient un signal chaque minute.')}
            action={<button type="button" className="rv2-btn sv-agents__ajout" onClick={() => setInvitation(true)} title={t('Ajouter un agent')} aria-label={t('Ajouter un agent')}><Plus size={14} aria-hidden="true" /> {t('Ajouter')}</button>}>
            {donnees.agents.length ? (
              <ul className="sv-agents">
                {donnees.agents.map((a) => {
                  const enLigne = a.etat === 'EN_LIGNE';
                  const attendu = a.etat === 'ATTENDU';
                  return (
                    <li key={a.id}>
                      <ServerCog size={16} className={enLigne ? 'sv-ok' : attendu ? 'sv-neutre' : 'sv-ko'} aria-hidden="true" />
                      <div>
                        <strong>{a.nom}</strong>
                        {attendu ? (
                          <span>
                            {a.invitationExpireLe
                              ? t('Code valable jusqu’au {d}', { d: new Date(a.invitationExpireLe).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) })
                              : t('Code utilisé ou expiré · en attente du premier signal')}
                            {' · '}
                            <button type="button" className="sv-agents__lien" onClick={() => annulerInvitation(a)}>{t('Annuler')}</button>
                          </span>
                        ) : (<>
                          <span>{[a.hote, a.adresse].filter(Boolean).join(' · ')}</span>
                          <span>{t('{n} équipement(s) testé(s)', { n: a.equipementsSurveilles ?? 0 })} · {t('signal {d}', { d: ilYa(a.derniereActivite) || '—' })}</span>
                        </>)}
                      </div>
                      <Badge ton={attendu ? 'gris' : TON_BADGE[enLigne ? 'succes' : 'danger'] || 'gris'}>{attendu ? t('À installer') : enLigne ? t('En ligne') : t('Arrêté')}</Badge>
                    </li>
                  );
                })}
              </ul>
            ) : <Vide>{t('Aucun agent pour l’instant : « Ajouter un agent » donne le code à saisir dans l’installateur.')}</Vide>}
          </Panneau>

          <AppareilsDetectes rafraichir={majLe} />
*/}

          {/* <MiseEnRoute rafraichir={majLe} />  → onglet « Mise en route » de la Supervision */}

          {groupes.map((g) => (
            <Panneau key={g.cle} className={groupes.length === 1 ? 'sv-l12' : 'sv-l6'}
              titre={g.unite ? t('Sondes — {u}', { u: g.unite }) : t('Sondes')}
              aide={t('Valeurs lues par les agents (RS485, Zigbee), moyenne par tranche de {d}. Les lignes pointillées sont les limites de la sonde.', { d: duree(donnees.periode.pasMesuresMinutes) })}
              meta={t('{n} sonde(s)', { n: g.series.length })}>
              <GraphiqueCourbes series={g.series} debut={debut} fin={fin} couleurs={couleurs} />
            </Panneau>
          ))}

          {avecClassement && (
            <Panneau className={avecDispo && !avecAlertes ? 'sv-l4' : 'sv-l12'} titre={t('Équipements les plus en alerte')} aide={t('Nombre d’alertes reçues sur la période, répétitions comprises.')}>
              <Classement lignes={donnees.classement} onOuvrir={ouvrir} />
            </Panneau>
          )}

          <Panneau className="sv-l8" titre={t('État des connexions')} meta={t('{n} connexion(s)', { n: etats.length })} corpsClass="sv-defile sv-sans-marge">
            {etats.length ? (
              <table className="sv-table">
                <thead>
                  <tr><th>{t('Équipement')}</th><th>{t('Liaison')}</th><th>{t('État')}</th><th>{t('Valeur')}</th><th>{t('Dernière lecture')}</th></tr>
                </thead>
                <tbody>
                  {etats.map((e) => {
                    const Ic = e.icone;
                    return (
                      <tr key={e.cle} onClick={() => ouvrir(e.equipementId)} tabIndex={0} onKeyDown={(ev) => ev.key === 'Enter' && ouvrir(e.equipementId)}>
                        <td className="sv-table__nom">{e.nom}</td>
                        <td><span className="sv-table__type"><Ic size={13} aria-hidden="true" />{e.type}</span><small>{e.adresse}</small></td>
                        <td><Badge ton={TON_BADGE[e.etat.ton] || 'gris'}>{e.etat.label}</Badge></td>
                        <td className="sv-num">{e.valeur}{e.echec && <small className="sv-echec" title={e.echec}>{e.echec}</small>}</td>
                        <td className="sv-discret">{e.date ? ilYa(e.date) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : <Vide>{t('Aucune connexion configurée.')}</Vide>}
          </Panneau>
          <Panneau className="sv-l4" titre={t('Dernières alertes')} corpsClass="sv-defile sv-sans-marge">
            {donnees.dernieresAlertes.length ? (
              <ul className="sv-alertes">
                {donnees.dernieresAlertes.map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => ouvrir(a.lotArticleImmobilistationId)} disabled={!a.lotArticleImmobilistationId}>
                      <span className="sv-alertes__tete">
                        <Badge ton={TON_BADGE[NIVEAU_TON[a.niveau] || 'neutre'] || 'gris'}>{t(NIVEAU_LABEL[a.niveau] || a.niveau)}</Badge>
                        <span className="sv-discret">{ilYa(a.derniereReception || a.dateReception)}</span>
                      </span>
                      <span className="sv-alertes__eq">
                        {a.source === 'AGENT'
                          ? t('Agent « {nom} »', { nom: (a.adresseSource || '').replace(/^agent:/, '') })
                          : a.equipementNom || a.adresseSource || t('Adresse inconnue')}
                      </span>
                      <span className="sv-alertes__msg">{(a.message || '').replace(/^\[[^\]]+\]\s*/, '')}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <Vide><TriangleAlert size={16} aria-hidden="true" />{t('Aucune alerte.')}</Vide>}
          </Panneau>
        </div>
      )}

      {/* {invitation && <InviterAgent … />} → Paramétrages › Connexion des équipements */}

      <PageModal
        isOpen={alertesOuvert}
        onClose={() => { setAlertesOuvert(false); charger(); }}
        title={t('Alertes machines')}
        subtitle={t('Warnings envoyés par les machines (SNMP, Syslog) et coupures détectées par la surveillance réseau')}
        icon={RadioTower}
        eyebrow={t('Supervision')}
        size="full"
      >
        {alertesOuvert && <AlertesMachines isModal />}
      </PageModal>
    </div>
  );
}

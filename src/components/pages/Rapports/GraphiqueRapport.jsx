import { useMemo, useState } from 'react';
import { t, locale } from '../../../i18n';

/** Couleurs des séries, dans un ordre fixe (vérifiées pour le daltonisme) ; au-delà, « Autres » en gris. */
const COULEURS_SERIES = ['#0794a4', '#f47230', '#6a4ce2', '#f2a600', '#ee7fac', '#257de0'];
const GRIS_AUTRES = '#94a3b8';
const MAX_CATEGORIES = 40;

const L = 900;
const H = 320;
const M = { haut: 16, droite: 16, bas: 64, gauche: 64 };

function graduations(max) {
  if (!(max > 0)) return [0, 1];
  const brut = max / 4;
  const p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= brut) || brut;
  const g = [];
  for (let v = 0; v <= max + pas * 0.001; v += pas) g.push(v);
  if (g[g.length - 1] < max) g.push(g[g.length - 1] + pas);
  return g;
}

const court = (s, n = 16) => (String(s).length > n ? `${String(s).slice(0, n - 1)}…` : String(s));

/**
 * Barres groupées ou courbes : catégories = 1er regroupement, séries = 2e regroupement (les 6 plus grandes,
 * le reste dans « Autres »). Une seule mesure, un seul axe. Survol : valeur exacte.
 */
export default function GraphiqueRapport({ resultat, groupes, mesure, forme }) {
  const [survol, setSurvol] = useState(null);
  const fmt = useMemo(() => new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }), []);

  const { categories, series, max } = useMemo(() => {
    const g1 = groupes[0];
    const g2 = groupes[1];
    const lignes = resultat?.lignes || [];
    const cats = [];
    const vus = new Set();
    lignes.forEach((l) => { const c = l[g1] ?? '(vide)'; if (!vus.has(c)) { vus.add(c); cats.push(c); } });
    const categoriesVisibles = cats.slice(0, MAX_CATEGORIES);
    let noms = ['__'];
    if (g2) {
      const totaux = new Map();
      lignes.forEach((l) => totaux.set(l[g2] ?? '(vide)', (totaux.get(l[g2] ?? '(vide)') || 0) + (Number(l[mesure]) || 0)));
      noms = [...totaux.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
    }
    // les plus grandes séries, puis couleur par ordre alphabétique : la couleur suit la série, pas son rang
    const principales = noms.slice(0, COULEURS_SERIES.length).sort((a, b) => String(a).localeCompare(String(b), locale()));
    const avecAutres = noms.length > COULEURS_SERIES.length;
    const liste = principales.map((n, i) => ({ nom: n, couleur: COULEURS_SERIES[i], valeurs: {} }));
    if (avecAutres) liste.push({ nom: t('Autres'), couleur: GRIS_AUTRES, valeurs: {}, autres: true });
    lignes.forEach((l) => {
      const c = l[g1] ?? '(vide)';
      const s = g2 ? (l[g2] ?? '(vide)') : '__';
      const idx = principales.indexOf(s);
      const serie = idx >= 0 ? liste[idx] : liste[liste.length - 1];
      const v = l[mesure];
      if (v == null) return;
      serie.valeurs[c] = (serie.valeurs[c] || 0) + Number(v);
    });
    let m = 0;
    liste.forEach((s) => categoriesVisibles.forEach((c) => { if (s.valeurs[c] != null) m = Math.max(m, s.valeurs[c]); }));
    return { categories: categoriesVisibles, series: liste, max: m, tronque: cats.length > MAX_CATEGORIES };
  }, [resultat, groupes, mesure]);

  if (!categories.length) return <p className="rp-vide">{t('Aucune donnée à dessiner.')}</p>;

  const ticks = graduations(max);
  const yMax = ticks[ticks.length - 1] || 1;
  const largeur = L - M.gauche - M.droite;
  const hauteur = H - M.haut - M.bas;
  const pasX = largeur / categories.length;
  const y = (v) => M.haut + hauteur - (v / yMax) * hauteur;
  const xCentre = (i) => M.gauche + pasX * i + pasX / 2;
  const nbSeries = series.length;
  const largeurGroupe = Math.min(pasX * 0.72, 22 * nbSeries + 2 * (nbSeries - 1));
  const largeurBarre = Math.max(2, (largeurGroupe - 2 * (nbSeries - 1)) / nbSeries);
  const pivoter = categories.length > 8;
  const plusieurs = nbSeries > 1;

  return (
    <div className="rp-graphique">
      {plusieurs && (
        <ul className="rp-legende">
          {series.map((s) => <li key={s.nom}><span style={{ background: s.couleur }} aria-hidden="true" />{s.nom}</li>)}
        </ul>
      )}
      <div className="rp-graphique__zone">
        <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label={t('Graphique du rapport')} onMouseLeave={() => setSurvol(null)}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.gauche} x2={L - M.droite} y1={y(v)} y2={y(v)} className="rp-grille" />
              <text x={M.gauche - 8} y={y(v)} className="rp-axe" textAnchor="end" dominantBaseline="middle">{fmt.format(v)}</text>
            </g>
          ))}
          {categories.map((c, i) => (
            <text key={c} className="rp-axe" textAnchor={pivoter ? 'end' : 'middle'}
              transform={pivoter ? `translate(${xCentre(i)},${H - M.bas + 14}) rotate(-35)` : undefined}
              x={pivoter ? 0 : xCentre(i)} y={pivoter ? 0 : H - M.bas + 18}>
              <title>{c}</title>{court(c, pivoter ? 14 : 18)}
            </text>
          ))}
          {forme === 'barres' && series.map((s, si) => categories.map((c, i) => {
            const v = s.valeurs[c];
            if (v == null || v <= 0) return null;
            const x = xCentre(i) - largeurGroupe / 2 + si * (largeurBarre + 2);
            const h = Math.max(1, y(0) - y(v));
            const r = Math.min(4, largeurBarre / 2, h);
            const haut = y(v);
            const d = `M${x},${y(0)} V${haut + r} Q${x},${haut} ${x + r},${haut} H${x + largeurBarre - r} Q${x + largeurBarre},${haut} ${x + largeurBarre},${haut + r} V${y(0)} Z`;
            return <path key={`${s.nom}-${c}`} d={d} fill={s.couleur} opacity={survol && survol.i !== i ? 0.55 : 1} />;
          }))}
          {forme === 'courbe' && series.map((s) => {
            const pts = categories.map((c, i) => (s.valeurs[c] != null ? [xCentre(i), y(s.valeurs[c])] : null));
            const segments = [];
            let courant = [];
            pts.forEach((p) => { if (p) courant.push(p); else if (courant.length) { segments.push(courant); courant = []; } });
            if (courant.length) segments.push(courant);
            return (
              <g key={s.nom}>
                {segments.map((seg, k) => <polyline key={k} points={seg.map((p) => p.join(',')).join(' ')} fill="none" stroke={s.couleur} strokeWidth="2" strokeLinejoin="round" />)}
                {pts.map((p, i) => p && (survol?.i === i || categories.length <= 24) && (
                  <circle key={i} cx={p[0]} cy={p[1]} r="4" fill={s.couleur} stroke="#fff" strokeWidth="2" />
                ))}
              </g>
            );
          })}
          {survol && forme === 'courbe' && <line x1={xCentre(survol.i)} x2={xCentre(survol.i)} y1={M.haut} y2={y(0)} className="rp-reticule" />}
          <line x1={M.gauche} x2={L - M.droite} y1={y(0)} y2={y(0)} className="rp-base" />
          {categories.map((c, i) => (
            <rect key={`zone-${c}`} x={M.gauche + pasX * i} y={M.haut} width={pasX} height={hauteur} fill="transparent"
              onMouseEnter={() => setSurvol({ i, c })} onFocus={() => setSurvol({ i, c })} tabIndex={0} aria-label={c} />
          ))}
        </svg>
        {survol && (
          <div className="rp-bulle" style={{ left: `${(xCentre(survol.i) / L) * 100}%` }} role="status">
            <strong>{survol.c}</strong>
            {series.map((s) => (s.valeurs[survol.c] != null ? (
              <span key={s.nom}>
                {plusieurs && <i style={{ background: s.couleur }} aria-hidden="true" />}
                {plusieurs ? `${s.nom} : ` : ''}<b>{fmt.format(s.valeurs[survol.c])}</b>
              </span>
            ) : null))}
          </div>
        )}
      </div>
    </div>
  );
}

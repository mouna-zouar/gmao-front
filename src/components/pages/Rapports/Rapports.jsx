import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChartColumn, ChartLine, Copy, FileSpreadsheet, Filter, Loader2, Play, Plus, Printer, Save, Table2, Trash2, X,
} from 'lucide-react';
import rapportService from '../../../services/rapportService';
import { exporterExcel } from '../../../utils/exportExcel';
import { Modale } from '../../commun';
import { t, locale } from '../../../i18n';
import GraphiqueRapport from './GraphiqueRapport';
import './Rapports.css';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ilYaJours = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };

const PERIODES = [
  { cle: '30', label: '30 jours', debut: () => ilYaJours(29) },
  { cle: '90', label: '3 mois', debut: () => ilYaJours(89) },
  { cle: '365', label: '12 mois', debut: () => ilYaJours(364) },
  { cle: 'annee', label: 'Cette année', debut: () => `${new Date().getFullYear()}-01-01` },
];

const nouvelleDefinition = (source = 'BONS') => ({
  source, debut: ilYaJours(364), fin: iso(new Date()), groupes: ['mois'], mesures: ['nombre'], filtres: {},
  detail: false, colonnes: [], affichage: 'barres',
});

/** Choix des valeurs d'un filtre (une dimension, plusieurs valeurs). */
function ChoixFiltre({ ouvert, source, definition, dimensions, filtreInitial, onFermer, onValider }) {
  const [dimension, setDimension] = useState(filtreInitial?.dimension || '');
  const [valeurs, setValeurs] = useState(null);
  const [choisies, setChoisies] = useState(() => new Set(filtreInitial?.valeurs || []));

  useEffect(() => {
    if (!dimension) return undefined;
    let actif = true;
    rapportService.valeurs(dimension, { source, debut: definition.debut, fin: definition.fin })
      .then((l) => { if (actif) setValeurs(l); }).catch(() => { if (actif) setValeurs([]); });
    return () => { actif = false; };
  }, [dimension, source, definition.debut, definition.fin]);

  const basculer = (v) => setChoisies((s) => { const n = new Set(s); if (n.has(v)) n.delete(v); else n.add(v); return n; });

  return (
    <Modale ouvert={ouvert} onFermer={onFermer} icone={Filter} taille="md" titre={t('Filtre')}
      pied={(<>
        <button type="button" className="cm-btn" onClick={onFermer}>{t('Annuler')}</button>
        <button type="button" className="cm-btn cm-btn--principal" disabled={!dimension}
          onClick={() => onValider(dimension, [...choisies])}>{t('Appliquer')}</button>
      </>)}>
      <div className="rp-form">
        <label className="rp-champ"><span>{t('Champ')}</span>
          <select value={dimension} onChange={(e) => { setDimension(e.target.value); setValeurs(null); setChoisies(new Set()); }}>
            <option value="">{t('— Choisir —')}</option>
            {dimensions.map((d) => <option key={d.cle} value={d.cle}>{t(d.label)}</option>)}
          </select>
        </label>
        {dimension && (valeurs === null
          ? <p className="rp-vide"><Loader2 size={14} className="rp-tourne" /> {t('Chargement…')}</p>
          : (
            <div className="rp-valeurs">
              {valeurs.length === 0 && <p className="rp-vide">—</p>}
              {valeurs.map((v) => (
                <label key={v.valeur} className={choisies.has(v.valeur) ? 'is-choisi' : ''}>
                  <input type="checkbox" checked={choisies.has(v.valeur)} onChange={() => basculer(v.valeur)} />
                  <span>{v.valeur}</span><small>{v.nombre}</small>
                </label>
              ))}
            </div>
          ))}
      </div>
    </Modale>
  );
}

/** Enregistrer le rapport (nom, partagé). */
function Enregistrer({ ouvert, initial, onFermer, onValider }) {
  const [nom, setNom] = useState(initial?.nom || '');
  const [partage, setPartage] = useState(Boolean(initial?.partage));
  return (
    <Modale ouvert={ouvert} onFermer={onFermer} icone={Save} taille="sm" titre={t('Enregistrer le rapport')}
      pied={(<>
        <button type="button" className="cm-btn" onClick={onFermer}>{t('Annuler')}</button>
        <button type="button" className="cm-btn cm-btn--principal" disabled={!nom.trim()} onClick={() => onValider(nom.trim(), partage)}>{t('Enregistrer')}</button>
      </>)}>
      <div className="rp-form">
        <label className="rp-champ"><span>{t('Nom du rapport')}</span><input value={nom} onChange={(e) => setNom(e.target.value)} maxLength={200} /></label>
        <label className="rp-case"><input type="checkbox" checked={partage} onChange={(e) => setPartage(e.target.checked)} /> {t('Partagé avec tous les utilisateurs')}</label>
      </div>
    </Modale>
  );
}

export default function Rapports() {
  const [catalogue, setCatalogue] = useState([]);
  const [enregistres, setEnregistres] = useState([]);
  const [rapport, setRapport] = useState(null); // rapport enregistré ouvert
  const [def, setDef] = useState(nouvelleDefinition);
  const [resultat, setResultat] = useState(null);
  const [calcul, setCalcul] = useState(false);
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');
  const [filtreOuvert, setFiltreOuvert] = useState(null);
  const [enregistrement, setEnregistrement] = useState(null);

  const source = useMemo(() => catalogue.find((s) => s.cle === def.source), [catalogue, def.source]);
  const fmt = useMemo(() => new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }), []);

  const executer = useCallback(async (d) => {
    setCalcul(true);
    setErreur('');
    try {
      setResultat(await rapportService.executer({
        source: d.source, debut: d.debut || null, fin: d.fin || null, filtres: d.filtres, groupes: d.groupes.filter(Boolean),
        mesures: d.mesures, detail: d.detail, colonnes: d.colonnes,
      }));
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Le rapport n’a pas pu être calculé.'));
    } finally {
      setCalcul(false);
    }
  }, []);

  useEffect(() => {
    rapportService.catalogue().then(setCatalogue).catch(() => setErreur(t('Catalogue des rapports indisponible : vérifiez que le serveur est lancé.')));
    rapportService.enregistres().then(setEnregistres).catch(() => setEnregistres([]));
  }, []);

  const maj = (k, v) => setDef((d) => ({ ...d, [k]: v }));
  const changerSource = (cle) => { setDef((d) => ({ ...nouvelleDefinition(cle), debut: d.debut, fin: d.fin, affichage: d.affichage })); setResultat(null); };
  const basculerMesure = (cle) => setDef((d) => {
    const m = d.mesures.includes(cle) ? d.mesures.filter((x) => x !== cle) : [...d.mesures, cle];
    return { ...d, mesures: m.length ? m : d.mesures };
  });
  const basculerColonne = (cle) => setDef((d) => {
    const base = d.colonnes.length ? d.colonnes : (source?.colonnes || []).map((c) => c.cle);
    return { ...d, colonnes: base.includes(cle) ? base.filter((x) => x !== cle) : [...base, cle] };
  });
  const majGroupe = (i, v) => setDef((d) => {
    const g = [...d.groupes];
    g[i] = v;
    if (i === 0 && !v) g.length = 0;
    return { ...d, groupes: g.filter((x, j) => x || j === 0).slice(0, 2) };
  });

  const ouvrir = (id) => {
    const r = enregistres.find((x) => String(x.id) === String(id));
    if (!r) { setRapport(null); setDef(nouvelleDefinition()); setResultat(null); return; }
    const d = { ...nouvelleDefinition(r.source), ...(r.definition || {}), source: r.source };
    setRapport(r);
    setDef(d);
    executer(d);
  };

  const enregistrer = async (nom, partage, copie) => {
    try {
      const r = await rapportService.enregistrer({ id: copie ? null : rapport?.id, nom, partage, source: def.source, definition: def });
      setEnregistres(await rapportService.enregistres());
      setRapport(r);
      setMessage(t('Rapport « {n} » enregistré.', { n: r.nom }));
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Enregistrement impossible.'));
    } finally {
      setEnregistrement(null);
    }
  };

  const supprimer = async () => {
    if (!rapport) return;
    try {
      await rapportService.supprimer(rapport.id);
      setEnregistres(await rapportService.enregistres());
      setRapport(null);
      setMessage(t('Rapport supprimé.'));
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Suppression impossible.'));
    }
  };

  const texte = (col, v) => {
    if (v == null || v === '') return '';
    if (col.type === 'nombre') return fmt.format(v);
    if (col.type === 'date') { const d = new Date(v); return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }); }
    return String(v);
  };
  const entete = (c) => `${t(c.label)}${c.unite ? ` (${c.unite})` : ''}`;

  const exporter = () => {
    if (!resultat) return;
    const lignes = resultat.lignes.map((l) => resultat.colonnes.map((c) => (c.type === 'nombre' ? l[c.cle] : texte(c, l[c.cle]))));
    if (!def.detail && resultat.totaux) {
      lignes.push(resultat.colonnes.map((c, i) => (c.type === 'nombre' ? resultat.totaux[c.cle] : i === 0 ? t('Total') : '')));
    }
    exporterExcel({ fichier: (rapport?.nom || `rapport-${def.source.toLowerCase()}`).replace(/[^\p{L}\p{N}-]+/gu, '-'),
      entetes: resultat.colonnes.map(entete), lignes, feuille: rapport?.nom || source?.label });
  };

  const groupesActifs = def.groupes.filter(Boolean);
  const mesureGraphique = def.mesures[0];
  const graphiquePossible = !def.detail && groupesActifs.length > 0 && resultat && resultat.colonnes.some((c) => c.cle === mesureGraphique);
  const affichage = graphiquePossible ? def.affichage : 'tableau';
  const colonnesDetail = def.colonnes.length ? def.colonnes : (source?.colonnes || []).map((c) => c.cle);

  return (
    <div className="cl-page rp-page">
      {/* barre d'actions comme les autres pages ; le titre est dans le fil d'Ariane */}
      <div className="cl-actions rp-actions">
        <button type="button" className="cl-action cl-action--principal" onClick={() => { setRapport(null); setDef(nouvelleDefinition(def.source)); setResultat(null); }}><Plus size={18} /> <span>{t('Nouveau')}</span></button>
        <button type="button" className="cl-action" onClick={() => setEnregistrement(rapport?.modifiable === false ? { copie: true } : { copie: false })}><Save size={18} /> <span>{t('Enregistrer')}</span></button>
        <button type="button" className="cl-action" disabled={!rapport} onClick={() => setEnregistrement({ copie: true })}><Copy size={18} /> <span>{t('Enregistrer sous')}</span></button>
        <button type="button" className="cl-action cl-action--supprimer" disabled={!rapport?.modifiable} onClick={supprimer}><Trash2 size={18} /> <span>{t('Supprimer')}</span></button>
        <div className="cl-actions__fin">
          <select value={rapport?.id || ''} onChange={(e) => ouvrir(e.target.value)} aria-label={t('Rapport enregistré')} className="rp-select-rapport">
            <option value="">{t('Nouveau rapport')}</option>
            {enregistres.map((r) => <option key={r.id} value={r.id}>{r.nom}{r.partage ? ` · ${t('partagé')}` : ''}{r.modifiable ? '' : ` · ${r.auteurNom || ''}`}</option>)}
          </select>
        </div>
      </div>

      {message && <p className="rp-message" role="status">{message}<button type="button" onClick={() => setMessage('')} aria-label={t('Fermer')}><X size={14} /></button></p>}
      {erreur && <p className="rp-erreur" role="alert">{erreur}</p>}

      <section className="rp-constructeur">
        <div className="rp-sources" role="tablist" aria-label={t('Source')}>
          {catalogue.map((s) => (
            <button key={s.cle} type="button" role="tab" aria-selected={s.cle === def.source} className={s.cle === def.source ? 'is-actif' : ''} onClick={() => changerSource(s.cle)}>
              {t(s.label)}
            </button>
          ))}
        </div>

        <div className="rp-ligne">
          <div className="rp-bloc">
            <span className="rp-titre">{t('Période')}</span>
            <div className="rp-periode">
              <input type="date" value={def.debut} onChange={(e) => maj('debut', e.target.value)} aria-label={t('Du')} />
              <span>→</span>
              <input type="date" value={def.fin} onChange={(e) => maj('fin', e.target.value)} aria-label={t('Au')} />
              {PERIODES.map((p) => (
                <button key={p.cle} type="button" className="rp-puce" onClick={() => setDef((d) => ({ ...d, debut: p.debut(), fin: iso(new Date()) }))}>{t(p.label)}</button>
              ))}
            </div>
          </div>
          <div className="rp-bloc">
            <span className="rp-titre">{t('Présentation')}</span>
            <div className="rp-bascule">
              <button type="button" className={!def.detail ? 'is-actif' : ''} onClick={() => maj('detail', false)}>{t('Synthèse')}</button>
              <button type="button" className={def.detail ? 'is-actif' : ''} onClick={() => maj('detail', true)}>{t('Liste détaillée')}</button>
            </div>
          </div>
        </div>

        {!def.detail && source && (
          <div className="rp-ligne">
            <div className="rp-bloc">
              <span className="rp-titre">{t('Regrouper par')}</span>
              <div className="rp-periode">
                {[0, 1].map((i) => (
                  <select key={i} value={def.groupes[i] || ''} disabled={i === 1 && !def.groupes[0]} onChange={(e) => majGroupe(i, e.target.value)} aria-label={t('Regroupement {n}', { n: i + 1 })}>
                    <option value="">{i === 0 ? t('— Aucun (total) —') : t('— Puis par —')}</option>
                    {source.dimensions.filter((d) => i === 0 || d.cle !== def.groupes[0]).map((d) => <option key={d.cle} value={d.cle}>{t(d.label)}</option>)}
                  </select>
                ))}
              </div>
            </div>
            <div className="rp-bloc rp-bloc--large">
              <span className="rp-titre">{t('Mesures')}</span>
              <div className="rp-puces">
                {source.mesures.map((m) => (
                  <button key={m.cle} type="button" className={`rp-puce${def.mesures.includes(m.cle) ? ' is-actif' : ''}`} aria-pressed={def.mesures.includes(m.cle)} onClick={() => basculerMesure(m.cle)}>
                    {t(m.label)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {def.detail && source && (
          <div className="rp-bloc">
            <span className="rp-titre">{t('Colonnes')}</span>
            <div className="rp-puces">
              {source.colonnes.map((c) => (
                <button key={c.cle} type="button" className={`rp-puce${colonnesDetail.includes(c.cle) ? ' is-actif' : ''}`} aria-pressed={colonnesDetail.includes(c.cle)} onClick={() => basculerColonne(c.cle)}>
                  {t(c.label)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="rp-ligne rp-ligne--bas">
          <div className="rp-filtres">
            <span className="rp-titre">{t('Filtres')}</span>
            {Object.entries(def.filtres).filter(([, v]) => v?.length).map(([k, v]) => (
              <span key={k} className="rp-filtre">
                <button type="button" onClick={() => setFiltreOuvert({ dimension: k, valeurs: v })}>
                  <b>{t(source?.dimensions.find((d) => d.cle === k)?.label || k)}</b> : {v.length > 2 ? t('{n} valeurs', { n: v.length }) : v.join(', ')}
                </button>
                <button type="button" aria-label={t('Retirer le filtre')} onClick={() => setDef((d) => { const f = { ...d.filtres }; delete f[k]; return { ...d, filtres: f }; })}><X size={13} /></button>
              </span>
            ))}
            <button type="button" className="rp-puce rp-puce--ajout" onClick={() => setFiltreOuvert({})}><Plus size={13} /> {t('Filtre')}</button>
          </div>
          <button type="button" className="cl-action cl-action--principal" disabled={calcul || !source} onClick={() => executer(def)}>
            {calcul ? <Loader2 size={15} className="rp-tourne" /> : <Play size={15} />} {t('Afficher')}
          </button>
        </div>
      </section>

      {resultat && (
        <section className="rp-resultat">
          <div className="rp-resultat__tete">
            <div className="rp-resultat__titre">
              <strong>{rapport?.nom || t(source?.label || '')}</strong>
              <span>
                {t('Du {d} au {f}', { d: new Date(resultat.debut).toLocaleDateString(locale()), f: new Date(resultat.fin).toLocaleDateString(locale()) })}
                {' · '}{t('{n} élément(s)', { n: resultat.nbElements })}
                {resultat.tronque ? ` · ${t('affichage limité')}` : ''}
              </span>
            </div>
            {graphiquePossible && (
              <div className="rp-bascule" role="group" aria-label={t('Affichage')}>
                <button type="button" className={affichage === 'tableau' ? 'is-actif' : ''} onClick={() => maj('affichage', 'tableau')} aria-label={t('Tableau')} title={t('Tableau')}><Table2 size={15} /></button>
                <button type="button" className={affichage === 'barres' ? 'is-actif' : ''} onClick={() => maj('affichage', 'barres')} aria-label={t('Barres')} title={t('Barres')}><ChartColumn size={15} /></button>
                <button type="button" className={affichage === 'courbe' ? 'is-actif' : ''} onClick={() => maj('affichage', 'courbe')} aria-label={t('Courbe')} title={t('Courbe')}><ChartLine size={15} /></button>
              </div>
            )}
            <div className="cl-icones">
              <button type="button" onClick={exporter} title={t('Exporter en Excel')} aria-label={t('Exporter en Excel')}><FileSpreadsheet size={18} /></button>
              <button type="button" onClick={() => window.print()} title={t('Imprimer')} aria-label={t('Imprimer')}><Printer size={18} /></button>
            </div>
          </div>

          {affichage !== 'tableau' && (
            <>
              <p className="rp-graphique__titre">{entete(resultat.colonnes.find((c) => c.cle === mesureGraphique))}</p>
              <GraphiqueRapport resultat={resultat} groupes={groupesActifs} mesure={mesureGraphique} forme={affichage} />
            </>
          )}
          {(affichage === 'tableau' || def.mesures.length > 1) && (
            <div className="cl-table-cadre rp-table-zone">
              <table className="cl-table rp-table">
                <thead><tr>{resultat.colonnes.map((c) => <th key={c.cle} className={c.type === 'nombre' ? 'rp-num' : ''}>{entete(c)}</th>)}</tr></thead>
                <tbody>
                  {resultat.lignes.length === 0 && <tr><td colSpan={resultat.colonnes.length} className="rp-vide">{t('Aucun résultat sur cette période.')}</td></tr>}
                  {resultat.lignes.map((l, i) => (
                    <tr key={i}>{resultat.colonnes.map((c) => <td key={c.cle} className={c.type === 'nombre' ? 'rp-num' : ''}>{texte(c, l[c.cle])}</td>)}</tr>
                  ))}
                </tbody>
                {!def.detail && resultat.lignes.length > 1 && (
                  <tfoot><tr>{resultat.colonnes.map((c, i) => <td key={c.cle} className={c.type === 'nombre' ? 'rp-num' : ''}>{c.type === 'nombre' ? texte(c, resultat.totaux?.[c.cle]) : i === 0 ? t('Total') : ''}</td>)}</tr></tfoot>
                )}
              </table>
            </div>
          )}
        </section>
      )}

      {filtreOuvert && source && (
        <ChoixFiltre ouvert source={def.source} definition={def} dimensions={source.dimensions} filtreInitial={filtreOuvert.dimension ? filtreOuvert : null}
          onFermer={() => setFiltreOuvert(null)}
          onValider={(dim, vals) => { setDef((d) => { const f = { ...d.filtres }; if (vals.length) f[dim] = vals; else delete f[dim]; return { ...d, filtres: f }; }); setFiltreOuvert(null); }} />
      )}
      {enregistrement && (
        <Enregistrer ouvert initial={enregistrement.copie ? { nom: rapport ? `${rapport.nom} (copie)` : '', partage: false } : rapport}
          onFermer={() => setEnregistrement(null)} onValider={(nom, partage) => enregistrer(nom, partage, enregistrement.copie)} />
      )}
    </div>
  );
}

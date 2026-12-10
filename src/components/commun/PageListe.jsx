import { useEffect, useMemo, useState } from 'react';
import { exporterExcel } from '../../utils/exportExcel';
import {
  AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, Download, Inbox, Loader2, Pencil, Plus, Printer, RotateCcw, Search, Settings2, Trash2,
} from 'lucide-react';
import ConfirmModal from '../ui/modals/ConfirmModal';
import SelectionMultiple, { CaseSelection } from '../ui/Listes/SelectionMultiple';
import ColumnSettingsModal from '../ui/modals/ColumnSettingsModal';
import { decaler, deplacerDans, ordonnerSelon, useGlisserColonnes } from './glisserColonnes';
import Pagination from './Pagination';
import LignesChargement from './LignesChargement';
import { imprimerListe } from '../../utils/imprimerListe';
import { t, locale } from '../../i18n';
import PastillesStats from './PastillesStats';
import {
  AnnonceCopie, BoutonFiltresColonnes, BoutonMenuColonne, BoutonTri, ChampFiltre, choixColonnes, filtrerParColonnes, texteCellule, useFiltresColonnes,
} from './TableauColonnes';
import './commun.css';


export default function PageListe({
  icone: Icone, titre, sousTitre, stats = [], colonnes, lignes = [], chargement = false, erreur = null,
  cleLigne = 'id', onAjouter, libelleAjouter, onModifier, onSupprimer, messageSuppression, onOuvrir,
  actions = [], filtres, recherchePlaceholder, cleStockage, nomExport, vide = {}, taillePage = 10,
  selection: selectionControlee, onSelection, avantTableau, children,
  triInitial, colonnesExport, filtresImpression = [], classe,
  sansEntete = false, finActions,
  coches, onCoches, libelleCoches, actionsCoches,
}) {
  const cle = cleStockage ? `gmao.liste.${cleStockage}.colonnes` : null;
  const [reglages, setReglages] = useState(() => {
    try { return cle ? JSON.parse(localStorage.getItem(cle) || '{}') : {}; } catch { return {}; }
  });
  useEffect(() => { if (cle) { try { localStorage.setItem(cle, JSON.stringify(reglages)); } catch {} } }, [cle, reglages]);
  // ordre des colonnes choisi par l'utilisateur (glisser-déposer), gardé avec les autres réglages de la liste
  const cols = ordonnerSelon(colonnes, reglages.__ordre, (c) => c.cle).map((c) => ({
    ...c,
    visible: reglages[c.cle]?.visible ?? (c.visible !== false),
    recherche: reglages[c.cle]?.recherche ?? (c.recherche !== false),
  }));
  const ordreActuel = cols.map((c) => c.cle);
  const deplacerColonne = (de, vers) => setReglages((r) => ({ ...r, __ordre: deplacerDans(ordreActuel, de, vers) }));
  const decalerColonne = (cle, sens) => setReglages((r) => ({ ...r, __ordre: decaler(ordreActuel, cle, sens) }));
  const ordreOrigine = () => setReglages(({ __ordre, ...r }) => r); // eslint-disable-line no-unused-vars
  const glisserEntete = useGlisserColonnes(deplacerColonne);
  const visibles = cols.filter((c) => c.visible);
  const [reglageOuvert, setReglageOuvert] = useState(false);

  const [recherche, setRecherche] = useState('');
  const fc = useFiltresColonnes(cleStockage);
  const filtresCol = fc.filtres;
  const changerFiltre = fc.changer;
  const triDefaut = triInitial || { cle: null, sens: 'asc' };
  const [tri, setTri] = useState(triDefaut);
  const [page, setPage] = useState(0);
  const [taille, setTaille] = useState(taillePage);
  const [selInterne, setSelInterne] = useState(null);
  const selection = selectionControlee !== undefined ? selectionControlee : selInterne;
  const choisir = (l) => { setSelInterne(l); onSelection?.(l); };
  const [confirmation, setConfirmation] = useState(null);
  const [suppression, setSuppression] = useState(false);

  const texte = texteCellule;
  const choix = useMemo(() => choixColonnes(colonnes, lignes), [colonnes, lignes]);

  const filtrees = useMemo(() => {
    const mots = recherche.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const cherchables = cols.filter((c) => c.recherche);
    let r = lignes.filter((l) => mots.every((m) => cherchables.some((c) => texte(c, l).toLowerCase().includes(m))));
    r = filtrerParColonnes(r, cols, filtresCol, choix);
    if (tri.cle) {
      const c = cols.find((x) => x.cle === tri.cle);
      if (c) {
        r = [...r].sort((a, b) => {
          const va = c.valeur ? c.valeur(a) : a?.[c.cle];
          const vb = c.valeur ? c.valeur(b) : b?.[c.cle];
          if (typeof va === 'number' && typeof vb === 'number') return va - vb;
          return String(va ?? '').localeCompare(String(vb ?? ''), locale(), { sensitivity: 'base', numeric: true });
        });
        if (tri.sens === 'desc') r.reverse();
      }
    }
    return r;
  }, [lignes, recherche, tri, reglages, colonnes, filtresCol, choix]); 

  useEffect(() => { setPage(0); }, [recherche, tri, lignes.length, filtresCol]);
  const pageLignes = filtrees.slice(page * taille, page * taille + taille);
  const idSel = selection?.[cleLigne];

  const multi = Boolean(coches && onCoches);
  const [derniereCoche, setDerniereCoche] = useState(null);
  const nbCoches = multi ? lignes.filter((l) => coches.has(l[cleLigne])).length : 0;
  const pageCochee = multi && pageLignes.length > 0 && pageLignes.every((l) => coches.has(l[cleLigne]));
  const pagePartielle = multi && !pageCochee && pageLignes.some((l) => coches.has(l[cleLigne]));
  const basculerCoche = (l, index, plage) => {
    const suite = new Set(coches);
    const cocher = !coches.has(l[cleLigne]);
    if (plage && derniereCoche != null) {
      const [a, b] = [Math.min(derniereCoche, index), Math.max(derniereCoche, index)];
      pageLignes.slice(a, b + 1).forEach((x) => (cocher ? suite.add(x[cleLigne]) : suite.delete(x[cleLigne])));
    } else if (cocher) suite.add(l[cleLigne]);
    else suite.delete(l[cleLigne]);
    onCoches(suite);
    setDerniereCoche(index);
  };
  const basculerPage = () => {
    const suite = new Set(coches);
    pageLignes.forEach((l) => (pageCochee ? suite.delete(l[cleLigne]) : suite.add(l[cleLigne])));
    onCoches(suite);
  };
  const nbColonnes = (visibles.length || 1) + (multi ? 1 : 0);

  const trier = (c) => {
    if (c.triable === false) return;
    setTri((p) => (p.cle === c.cle ? { cle: c.cle, sens: p.sens === 'asc' ? 'desc' : 'asc' } : { cle: c.cle, sens: 'asc' }));
  };

  const masquerColonne = (c) => setReglages((r) => ({ ...r, [c.cle]: { ...r[c.cle], visible: false } }));

  const demanderSuppression = () => {
    if (!selection || !onSupprimer) return;
    setConfirmation({
      titre: t('Supprimer'),
      message: messageSuppression ? messageSuppression(selection) : t('Supprimer cet élément ? Cette action est irréversible.'),
      confirmer: async () => {
        setConfirmation(null);
        setSuppression(true);
        try {
          await onSupprimer(selection);
          choisir(null);
        } catch (err) {
          setConfirmation({ titre: t('Suppression impossible'), message: err?.response?.data?.message || t('Échec de la suppression.'), info: true });
        } finally {
          setSuppression(false);
        }
      },
    });
  };

  const donnees = () => ({
    entetes: (colonnesExport || visibles).map((c) => t(c.label)),
    lignes: filtrees.map((l) => (colonnesExport || visibles).map((c) => texte(c, l) || '—')),
  });
  const exporterTableur = () => {
    const { entetes, lignes: ls } = donnees();
    exporterExcel({ fichier: nomExport || 'liste', entetes, lignes: ls, feuille: titre });
  };
  const imprimer = () => {
    const { entetes, lignes: ls } = donnees();
    imprimerListe({ titre, colonnes: entetes, lignes: ls, filtres: [
      { label: t('Recherche'), valeur: recherche.trim() },
      ...cols.filter((c) => (filtresCol[c.cle] || '').trim()).map((c) => ({ label: t(c.label), valeur: filtresCol[c.cle].trim() })),
      ...filtresImpression,
    ] });
  };

  const ouvrir = onOuvrir || onModifier;

  return (
    <div className={`cl-page ${classe || ''}`.trim()}>
      {sansEntete ? (
        stats.length > 0 && <div className="cl-entete cl-entete--sans-titre"><PastillesStats stats={stats} /></div>
      ) : (
        <div className="cl-entete">
          <div className="cl-entete__gauche">
            {Icone && <span className="cl-entete__icone"><Icone size={24} strokeWidth={2} aria-hidden="true" /></span>}
            <div>
              <h1>{titre}</h1>
              {sousTitre && <p>{sousTitre}</p>}
            </div>
          </div>
          <PastillesStats stats={stats} />
        </div>
      )}

      {(onAjouter || onModifier || onSupprimer || actions.length > 0 || finActions) && (
        <div className="cl-actions">
          {onAjouter && (
            <button type="button" className="cl-action cl-action--principal" onClick={onAjouter}>
              <Plus size={18} strokeWidth={2.5} /> <span>{libelleAjouter || t('Ajouter')}</span>
            </button>
          )}
          {onModifier && (
            <button type="button" className="cl-action cl-action--modifier" disabled={!selection} onClick={() => onModifier(selection)}>
              <Pencil size={18} /> <span>{t('Modifier')}</span>
            </button>
          )}
          {onSupprimer && (
            <button type="button" className="cl-action cl-action--supprimer" disabled={!selection || suppression} onClick={demanderSuppression}>
              {suppression ? <Loader2 size={18} className="cf-tourne" /> : <Trash2 size={18} />}
              <span>{suppression ? t('Suppression…') : t('Supprimer')}</span>
            </button>
          )}
          {actions.map((a) => {
            const AIcone = a.icone;
            return (
              <button key={a.label} type="button" className={`cl-action ${a.classe || ''}`}
                disabled={(a.besoinSelection && !selection) || a.desactive} onClick={() => a.onClick(selection)} title={a.aide}>
                {AIcone && <AIcone size={18} />} <span>{a.label}</span>
              </button>
            );
          })}
          {selection && <span className="cl-actions__sel">{t('1 ligne sélectionnée')}</span>}
          {finActions && <div className="cl-actions__fin">{finActions}</div>}
        </div>
      )}

      <div className="cl-filtres">
        <label className="cl-recherche">
          <Search size={16} aria-hidden="true" />
          <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)}
            placeholder={recherchePlaceholder || t('Rechercher dans les colonnes actives...')} aria-label={t('Recherche')} />
        </label>
        {filtres}
        <BoutonFiltresColonnes voir={fc.voir} onBasculer={() => fc.setVoir((v) => !v)} nb={fc.nb} />
        <button type="button" className="cl-btn-discret" onClick={() => { setRecherche(''); setTri(triDefaut); fc.vider(); }}>
          <RotateCcw size={14} /> {t('Réinitialiser')}
        </button>
        {!chargement && lignes.length > 0 && (
          <span className="cl-compte">{filtrees.length === lignes.length ? `${lignes.length} ${t('lignes')}` : `${filtrees.length} / ${lignes.length} ${t('lignes')}`}</span>
        )}
        <div className="cl-icones">
          <button type="button" onClick={exporterTableur} title={t('Exporter en Excel')} aria-label={t('Exporter en Excel')}><Download size={16} /></button>
          <button type="button" onClick={imprimer} title={t('Imprimer')} aria-label={t('Imprimer')}><Printer size={16} /></button>
          <button type="button" onClick={() => setReglageOuvert(true)} title={t('Paramètres des colonnes')} aria-label={t('Paramètres des colonnes')}><Settings2 size={16} /></button>
        </div>
      </div>

      {erreur && <p className="cl-erreur" role="alert"><AlertTriangle size={18} /> {erreur}</p>}
      {avantTableau}

      {multi && (
        <SelectionMultiple
          nombre={nbCoches}
          total={filtrees.length}
          libelle={libelleCoches || ((n) => t('Lignes sélectionnées : {n}', { n }))}
          onToutSelectionner={() => onCoches(new Set(filtrees.map((l) => l[cleLigne])))}
          onVider={() => { onCoches(new Set()); setDerniereCoche(null); }}
        >
          {actionsCoches}
        </SelectionMultiple>
      )}

      <div className="cl-table-cadre">
        <table className="cl-table">
          <thead>
            <tr>
              {multi && (
                <th className="selection-col">
                  <CaseSelection coche={pageCochee} partiel={pagePartielle} disabled={pageLignes.length === 0} onChange={basculerPage}
                    label={pageCochee ? t('Décocher les lignes de cette page') : t('Cocher les lignes de cette page')} />
                </th>
              )}
              {visibles.map((c) => {
                const actif = tri.cle === c.cle;
                return (
                  <th key={c.cle} style={c.largeur ? { width: c.largeur } : undefined} {...glisserEntete(c.cle)}
                    className={`${c.triable === false ? '' : 'est-triable'} ${actif ? 'est-trie' : ''} ${c.alignement === 'droite' ? 'a-droite' : ''}`}
                    onClick={() => fc.basculer(c.cle)} title={t('Cliquer pour rechercher dans cette colonne')} aria-sort={actif ? (tri.sens === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    <div className="cl-th">
                      <span>
                        {t(c.label)}
                        {c.triable !== false && (
                          <BoutonTri label={c.label} onTrier={() => trier(c)}>
                            {actif ? (tri.sens === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} className="cl-tri-repos" />}
                          </BoutonTri>
                        )}
                      </span>
                      <BoutonMenuColonne colonne={c} triActif={actif ? tri.sens : null} filtreActif={Boolean((filtresCol[c.cle] || '').trim())}
                        onTrier={(sens) => setTri({ cle: c.cle, sens })} onCopier={(d) => fc.copier(c, filtrees, d)}
                        onMasquer={() => masquerColonne(c)} onEffacer={() => changerFiltre(c.cle, '')} />
                    </div>
                    {fc.visible(c.cle) && (
                      <ChampFiltre colonne={c} valeur={filtresCol[c.cle]} choix={choix[c.cle]} onChanger={changerFiltre}
                        focus={fc.focus(c.cle)} onFermer={() => fc.fermer(c.cle)} />
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {chargement ? (
              <LignesChargement colonnes={nbColonnes} premiereCase={multi} />
            ) : filtrees.length === 0 ? (
              <tr><td colSpan={nbColonnes}><div className="cl-vide"><Inbox size={30} strokeWidth={1.6} />
                {lignes.length === 0 ? (vide.aucun || t('Aucun élément pour l’instant.')) : (vide.aucunFiltre || t('Aucun élément ne correspond à ces filtres.'))}
              </div></td></tr>
            ) : pageLignes.map((l, index) => {
              const id = l[cleLigne];
              return (
                <tr key={id} className={`${idSel === id ? 'est-selectionnee' : ''} ${multi && coches.has(id) ? 'is-coche' : ''}`.trim()} tabIndex={0}
                  onClick={() => {
                    const deselection = idSel === id;
                    choisir(deselection ? null : l);
                    if (multi) {
                      const suite = new Set(coches);
                      if (deselection) suite.delete(id); else suite.add(id);
                      onCoches(suite);
                      setDerniereCoche(index);
                    }
                  }}
                  onDoubleClick={ouvrir ? () => { window.getSelection?.()?.removeAllRanges(); choisir(l); ouvrir(l); } : undefined}
                  onKeyDown={(e) => { if (e.key === 'Enter' && ouvrir) { choisir(l); ouvrir(l); } }}
                  title={ouvrir ? t('Double-clic pour ouvrir la fiche') : undefined}
                  aria-selected={idSel === id}>
                  {multi && (
                    <td className="selection-col" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
                      <CaseSelection coche={coches.has(id)} onChange={(e) => basculerCoche(l, index, e.nativeEvent?.shiftKey)}
                        label={t('Sélectionner la ligne')} />
                    </td>
                  )}
                  {visibles.map((c) => (
                    <td key={c.cle} className={c.alignement === 'droite' ? 'a-droite' : ''}>
                      {c.rendu ? c.rendu(l) : (texte(c, l) || <span className="cl-tiret">—</span>)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!chargement && filtrees.length > 0 && (
        <Pagination page={page} taille={taille} total={filtrees.length} onPage={setPage} onTaille={(v) => { setTaille(v); setPage(0); }} />
      )}

      {children}

      <AnnonceCopie texte={fc.annonce} />

      <ColumnSettingsModal
        show={reglageOuvert}
        onClose={() => setReglageOuvert(false)}
        columns={cols.map((c) => ({ key: c.cle, label: t(c.label), visible: c.visible, searchable: c.recherche }))}
        onToggleVisibility={(k) => setReglages((r) => ({ ...r, [k]: { ...r[k], visible: !(r[k]?.visible ?? (colonnes.find((c) => c.cle === k)?.visible !== false)) } }))}
        onToggleSearch={(k) => setReglages((r) => ({ ...r, [k]: { ...r[k], recherche: !(r[k]?.recherche ?? (colonnes.find((c) => c.cle === k)?.recherche !== false)) } }))}
        onMove={deplacerColonne}
        onMoveStep={decalerColonne}
        onResetOrder={reglages.__ordre ? ordreOrigine : undefined}
      />
      <ConfirmModal
        show={Boolean(confirmation)}
        onClose={() => setConfirmation(null)}
        onConfirm={confirmation?.info ? () => setConfirmation(null) : confirmation?.confirmer}
        type={confirmation?.info ? 'warning' : 'danger'}
        title={confirmation?.titre}
        message={confirmation?.message}
        confirmText={confirmation?.info ? t('OK') : t('Supprimer')}
        cancelText={confirmation?.info ? null : t('Annuler')}
      />
    </div>
  );
}

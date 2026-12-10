import { useRef, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, CircleAlert, CirclePlus, Download, FileSpreadsheet, FileUp, Loader2, RefreshCw, RotateCcw, Sparkles, Upload, X,
} from 'lucide-react';
import importService from '../../../services/importService';
import { exporterExcel } from '../../../utils/exportExcel';
import { t } from '../../../i18n';
import './ImportExcel.css';

const STATUTS = { NOUVELLE: 'Nouvelle', MISE_A_JOUR: 'Mise à jour', ERREUR: 'Erreur' };

const normaliser = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

function reconnaitre(entetes, colonnes) {
  const pris = new Set();
  const correspondance = entetes.map(() => null);
  [(n, a) => n === a, (n, a) => n.startsWith(a) && a.length >= 4].forEach((test) => {
    entetes.forEach((e, i) => {
      if (correspondance[i]) return;
      const n = normaliser(e);
      if (!n) return;
      const col = colonnes.find((c) => !pris.has(c.cle) && (normaliser(c.entete) === n || c.alias.some((a) => test(n, a))));
      if (col) { correspondance[i] = col.cle; pris.add(col.cle); }
    });
  });
  return correspondance;
}

function detecter(entetes, types) {
  let meilleur = null;
  types.forEach((type) => {
    const correspondance = reconnaitre(entetes, type.colonnes);
    const trouvees = new Set(correspondance.filter(Boolean));
    const requisOk = type.colonnes.filter((c) => c.requis).every((c) => trouvees.has(c.cle));
    const score = trouvees.size + (requisOk ? 100 : 0);
    if (trouvees.size > 0 && (!meilleur || score > meilleur.score)) meilleur = { type, correspondance, score, requisOk };
  });
  return meilleur;
}

async function lireTableau(fichier) {
  const XLSX = await import('xlsx');
  const classeur = XLSX.read(await fichier.arrayBuffer(), { type: 'array' });
  const feuille = classeur.Sheets[classeur.SheetNames[0]];
  const tableau = XLSX.utils.sheet_to_json(feuille, { header: 1, defval: '', raw: false, blankrows: true });
  const iEntete = tableau.findIndex((l) => l.some((c) => String(c).trim() !== ''));
  if (iEntete < 0) throw new Error(t('Le fichier est vide.'));
  return { tableau, iEntete, entetes: tableau[iEntete].map((c) => String(c).trim()) };
}

function extraire({ tableau, iEntete, entetes }, correspondance) {
  const lignes = [];
  const brutes = [];
  for (let i = iEntete + 1; i < tableau.length; i += 1) {
    const l = tableau[i];
    if (!l || !l.some((c) => String(c).trim() !== '')) continue;
    const ligne = { _ligne: i + 1 };
    correspondance.forEach((cle, j) => { if (cle && String(l[j] ?? '').trim() !== '') ligne[cle] = String(l[j]).trim(); });
    lignes.push(ligne);
    brutes.push({ numero: i + 1, valeurs: entetes.map((_, j) => l[j] ?? '') });
  }
  return { lignes, brutes };
}

async function telechargerModele(type) {
  const XLSX = await import('xlsx');
  const donnees = XLSX.utils.aoa_to_sheet([type.colonnes.map((c) => c.entete), type.colonnes.map((c) => c.exemple)]);
  donnees['!cols'] = type.colonnes.map((c) => ({ wch: Math.max(14, c.entete.length + 4) }));
  const aide = XLSX.utils.aoa_to_sheet([[t('Colonne'), t('Valeurs acceptées')], ...type.colonnes.map((c) => [c.entete, t(c.aide)])]);
  aide['!cols'] = [{ wch: 30 }, { wch: 100 }];
  const classeur = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(classeur, donnees, t(type.titre).slice(0, 31));
  XLSX.utils.book_append_sheet(classeur, aide, t('Aide'));
  XLSX.writeFile(classeur, `${type.fichier}.xlsx`);
}

function Etapes({ etape }) {
  const liste = [t('Choisir le fichier'), t('Vérifier les lignes'), t('Importer')];
  return (
    <ol className="imp-etapes">
      {liste.map((libelle, i) => (
        <li key={libelle} className={i < etape ? 'is-fait' : i === etape ? 'is-actif' : ''}>
          <span className="imp-etapes__num">{i < etape ? <CheckCircle2 size={14} aria-hidden="true" /> : i + 1}</span>
          {libelle}
        </li>
      ))}
    </ol>
  );
}

export default function ImportAssistant({ types, compact = false, onImporte }) {
  const [lu, setLu] = useState(null);
  const [apercu, setApercu] = useState(null);
  const [bilan, setBilan] = useState(null);
  const [filtre, setFiltre] = useState('TOUTES');
  const [enCours, setEnCours] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [survol, setSurvol] = useState(false);
  const entree = useRef(null);
  const type = lu?.type;

  const recommencer = () => { setLu(null); setApercu(null); setBilan(null); setFiltre('TOUTES'); setErreur(null); if (entree.current) entree.current.value = ''; };

  const charger = async (fichier) => {
    if (!fichier) return;
    recommencer();
    setEnCours('lecture');
    try {
      const brut = await lireTableau(fichier);
      const d = detecter(brut.entetes, types);
      if (!d) throw new Error(types.length > 1
        ? t('Contenu non reconnu : aucune colonne ne correspond à un import possible. Partez d’un modèle à télécharger.')
        : t('Aucune colonne reconnue : partez du modèle à télécharger.'));
      if (!d.requisOk) {
        const manquantes = d.type.colonnes.filter((c) => c.requis && !d.correspondance.includes(c.cle)).map((c) => t(c.entete));
        throw new Error(t('Colonne(s) obligatoire(s) absente(s) pour « {type} » : {c}.', { type: t(d.type.titre), c: manquantes.join(', ') }));
      }
      const { lignes, brutes } = extraire(brut, d.correspondance);
      if (lignes.length === 0) throw new Error(t('Aucune ligne de données sous les en-têtes.'));
      setLu({ type: d.type, entetes: brut.entetes, correspondance: d.correspondance, lignes, brutes, nom: fichier.name });
      setEnCours('verification');
      setApercu(await importService.verifier(d.type.id, lignes));
    } catch (e) {
      setErreur(e?.response?.data?.message || e?.message || t('Lecture du fichier impossible.'));
    } finally {
      setEnCours(null);
    }
  };

  const importer = async () => {
    const valides = new Set(apercu.lignes.filter((l) => l.statut !== 'ERREUR').map((l) => l.numero));
    setEnCours('import');
    setErreur(null);
    try {
      const b = await importService.executer(type.id, lu.lignes.filter((l) => valides.has(l._ligne)));
      setBilan(b);
      const erreursImport = new Map(b.lignes.filter((l) => l.statut === 'ERREUR').map((l) => [l.numero, l]));
      setApercu((a) => ({ ...a, lignes: a.lignes.map((l) => erreursImport.get(l.numero) || l) }));
      onImporte?.(b);
    } catch (e) {
      setErreur(e?.response?.data?.message || t('L’import a échoué : rien n’a été enregistré.'));
    } finally {
      setEnCours(null);
    }
  };

  const exporterErreurs = () => {
    const parNumero = new Map(apercu.lignes.filter((l) => l.statut === 'ERREUR').map((l) => [l.numero, l]));
    exporterExcel({
      fichier: `${type.fichier.replace('modele-', '')}-erreurs`,
      entetes: [...lu.entetes, t('Erreur')],
      lignes: lu.brutes.filter((b) => parNumero.has(b.numero)).map((b) => [...b.valeurs, parNumero.get(b.numero).erreurs.join(' ; ')]),
      feuille: t('Erreurs'),
    });
  };

  const tous = apercu?.lignes || [];
  const compte = (s) => tous.filter((l) => s === 'TOUTES' || l.statut === s).length;
  const lignes = tous.filter((l) => filtre === 'TOUTES' || l.statut === filtre);
  const nbErreurs = compte('ERREUR');
  const nbValides = tous.length - nbErreurs;
  const nonReconnues = lu ? lu.entetes.filter((e, i) => e && !lu.correspondance[i]) : [];
  const etape = bilan ? 3 : apercu ? 2 : 0;

  const tuiles = [
    { id: 'TOUTES', label: t('Lignes lues'), ton: 'neutre' },
    { id: 'NOUVELLE', label: bilan ? t('Créées') : t('À créer'), ton: 'ok' },
    { id: 'MISE_A_JOUR', label: bilan ? t('Mises à jour') : t('À mettre à jour'), ton: 'info' },
    { id: 'ERREUR', label: t('En erreur'), ton: 'erreur' },
  ];

  return (
    <div className={`imp-assistant${compact ? ' imp-assistant--compact' : ''}`}>
      <Etapes etape={etape} />

      {erreur && (
        <p className="imp-alerte" role="alert">
          <AlertTriangle size={16} aria-hidden="true" /> <span>{erreur}</span>
          <button type="button" onClick={() => setErreur(null)} aria-label={t('Fermer')}><X size={14} /></button>
        </p>
      )}

      {!apercu && (
        <div className="imp-depart">
          <label className={`imp-depot${survol ? ' is-survol' : ''}${enCours ? ' is-occupe' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setSurvol(true); }} onDragLeave={() => setSurvol(false)}
            onDrop={(e) => { e.preventDefault(); setSurvol(false); if (!enCours) charger(e.dataTransfer.files?.[0]); }}>
            <input ref={entree} type="file" accept=".xlsx,.xls,.csv,.ods" onChange={(e) => charger(e.target.files?.[0])} disabled={!!enCours} />
            <span className="imp-depot__icone">
              {enCours ? <Loader2 size={28} className="imp-tourne" aria-hidden="true" /> : <FileUp size={28} aria-hidden="true" />}
            </span>
            <strong>{enCours === 'verification' ? t('Vérification des lignes…') : enCours ? t('Lecture du fichier…') : t('Glissez votre fichier Excel ici')}</strong>
            <span>{t('ou')} <u>{t('parcourez vos fichiers')}</u> · .xlsx, .xls, .csv, .ods</span>
            {types.length > 1 && (
              <span className="imp-depot__auto"><Sparkles size={13} aria-hidden="true" /> {t('Le type de données est reconnu automatiquement d’après les colonnes')}</span>
            )}
          </label>

          <aside className="imp-modeles">
            <span className="imp-surtitre">{types.length > 1 ? t('Ce que vous pouvez importer') : t('Colonnes attendues')}</span>
            {types.map((ty) => (
              <div key={ty.id} className="imp-modele">
                <div className="imp-modele__tete">
                  <span className="imp-modele__icone"><ty.Icone size={16} aria-hidden="true" /></span>
                  <strong>{t(ty.titre)}</strong>
                </div>
                <ul className="imp-modele__colonnes">
                  {ty.colonnes.map((c) => (
                    <li key={c.cle} className={c.requis ? 'is-requis' : ''} title={t(c.aide)}>{t(c.entete)}{c.requis ? ' *' : ''}</li>
                  ))}
                </ul>
                <button type="button" className="imp-lien" onClick={() => telechargerModele(ty)}>
                  <Download size={14} aria-hidden="true" /> {t('Télécharger le modèle')}
                </button>
              </div>
            ))}
            <span className="imp-note">{t('* colonne obligatoire. Survolez une colonne pour voir les valeurs acceptées.')}</span>
          </aside>
        </div>
      )}

      {apercu && (
        <div className="imp-resultat">
          <div className="imp-fichier">
            <span className="imp-fichier__icone"><FileSpreadsheet size={18} aria-hidden="true" /></span>
            <div className="imp-fichier__texte">
              <strong>{lu.nom}</strong>
              <span>
                <span className="imp-detecte"><type.Icone size={12} aria-hidden="true" /> {t(type.titre)}</span>
                {lu.correspondance.filter(Boolean).length} {t('colonne(s) reconnue(s)')}
                {nonReconnues.length > 0 && <em title={nonReconnues.join(', ')}> · {t('{n} ignorée(s)', { n: nonReconnues.length })}</em>}
              </span>
            </div>
            <button type="button" className="imp-btn imp-btn--discret" onClick={recommencer} disabled={!!enCours}>
              <RotateCcw size={14} aria-hidden="true" /> {t('Changer de fichier')}
            </button>
          </div>

          {bilan && (
            <p className="imp-succes" role="status">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>{t('Import terminé : {c} créé(s), {m} mis à jour, {e} ignoré(s).', { c: bilan.nouvelles, m: bilan.misesAJour, e: nbErreurs })}</span>
            </p>
          )}

          <div className="imp-tuiles" role="tablist" aria-label={t('Filtrer les lignes')}>
            {tuiles.map((x) => (
              <button key={x.id} type="button" role="tab" aria-selected={filtre === x.id}
                className={`imp-tuile imp-tuile--${x.ton}${filtre === x.id ? ' is-actif' : ''}`} onClick={() => setFiltre(x.id)}>
                <span className="imp-tuile__n">{compte(x.id)}</span>
                <span className="imp-tuile__l">{x.label}</span>
              </button>
            ))}
          </div>

          <div className="imp-table-zone">
            <table className="imp-table">
              <thead>
                <tr><th>{t('Ligne')}</th><th>{t('Statut')}</th><th>{t('Code')}</th><th>{t('Libellé')}</th><th>{t('Détail')}</th><th>{t('Erreurs')}</th></tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.numero} data-statut={l.statut}>
                    <td className="imp-num">{l.numero}</td>
                    <td><span className="imp-statut" data-statut={l.statut}>{t(STATUTS[l.statut])}</span></td>
                    <td className="imp-code">{l.code || '—'}</td>
                    <td>{l.libelle || '—'}</td>
                    <td className="imp-detail">{l.detail}</td>
                    <td className="imp-erreurs">{l.erreurs?.length ? <ul>{l.erreurs.map((e) => <li key={e}><CircleAlert size={12} aria-hidden="true" /> {e}</li>)}</ul> : ''}</td>
                  </tr>
                ))}
                {lignes.length === 0 && <tr><td colSpan={6} className="imp-vide">{t('Aucune ligne.')}</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="imp-pied">
            {nbErreurs > 0 && (
              <button type="button" className="imp-btn" onClick={exporterErreurs}><Download size={15} aria-hidden="true" /> {t('Télécharger les erreurs')}</button>
            )}
            <span className="imp-pied__espace" />
            {!bilan && (
              <>
                {nbErreurs > 0 && <span className="imp-pied__info">{t('Les {n} ligne(s) en erreur seront ignorées.', { n: nbErreurs })}</span>}
                <button type="button" className="imp-btn imp-btn--principal" onClick={importer} disabled={!!enCours || nbValides === 0}>
                  {enCours === 'import' ? <Loader2 size={15} className="imp-tourne" aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}
                  {t('Importer {n} ligne(s)', { n: nbValides })}
                </button>
              </>
            )}
            {bilan && (
              <button type="button" className="imp-btn imp-btn--principal" onClick={recommencer}>
                {compact ? <RefreshCw size={15} aria-hidden="true" /> : <CirclePlus size={15} aria-hidden="true" />} {t('Nouvel import')}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

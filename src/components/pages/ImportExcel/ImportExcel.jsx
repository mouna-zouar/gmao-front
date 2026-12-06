import { useRef, useState } from 'react';
import {
  AlertTriangle, /* CalendarClock, */ CheckCircle2, CirclePlus, Download, FileSpreadsheet, FileUp, Loader2, RotateCcw, Upload, Wrench, X,
} from 'lucide-react';
import importService from '../../../services/importService';
import { exporterExcel } from '../../../utils/exportExcel';
import { t } from '../../../i18n';
import './ImportExcel.css';

/** Colonnes reconnues par type : la clé envoyée au serveur, l'en-tête du modèle, les noms acceptés, l'aide et un exemple. */
const TYPES = [
  // Plans préventifs : désactivé pour l'instant (le serveur sait toujours les importer)
  // {
  //   id: 'plans-preventifs',
  //   titre: 'Plans préventifs',
  //   Icone: CalendarClock,
  //   fichier: 'modele-plans-preventifs',
  //   colonnes: [
  //     { cle: 'code', entete: 'Code', alias: ['code', 'codeplan', 'reference', 'ref'], aide: 'Facultatif. Sert à mettre à jour un plan existant ; créé à partir du libellé s’il est vide.', exemple: 'PREV-DEFIB-3M' },
  //     { cle: 'libelle', entete: 'Libellé', alias: ['libelle', 'intitule', 'designation', 'nom', 'operation', 'maintenance'], aide: 'Obligatoire pour un nouveau plan.', exemple: 'Contrôle trimestriel défibrillateur' },
  //     { cle: 'intervalleJours', entete: 'Intervalle (jours)', alias: ['intervalle', 'intervallejours', 'periodicite', 'periodicitejours', 'frequence', 'frequencejours', 'tousles'], aide: 'Obligatoire. Nombre de jours entre deux interventions.', exemple: 90 },
  //     { cle: 'seuilAlerteJours', entete: 'Alerte avant (jours)', alias: ['alerte', 'alerteavant', 'seuilalerte', 'seuilalertejours', 'marge', 'prevenir'], aide: 'Inférieure à l’intervalle.', exemple: 10 },
  //     { cle: 'equipements', entete: 'Équipements', alias: ['equipement', 'equipements', 'immobilisation', 'immobilisations', 'appareil', 'appareils', 'numero', 'inventaire', 'codebarre'], aide: 'Numéro, code-barre, n° de pièce ou désignation exacte, séparés par « ; ». « Tous » = tout le parc.', exemple: '101; IMM-102' },
  //     { cle: 'lieu', entete: 'Lieu', alias: ['lieu', 'service', 'salle', 'emplacement', 'localisation'], aide: 'Code ou nom du lieu : le plan vaut pour les équipements de ce lieu.', exemple: '' },
  //     { cle: 'urgence', entete: 'Urgence', alias: ['urgence', 'priorite', 'urgencebon'], aide: '1 à 4, ou Faible, Normale, Haute, Critique.', exemple: 'Normale' },
  //     { cle: 'typeBon', entete: 'Type de bon', alias: ['typebon', 'type', 'typemaintenance', 'typedebon'], aide: 'Préventif (par défaut), Curatif, Correctif, Installation, Autre.', exemple: 'Préventif' },
  //     { cle: 'baseRecalcul', entete: 'Calcul de la prochaine date', alias: ['baserecalcul', 'calcul', 'prochainedate', 'calculdelaprochainedate', 'base'], aide: 'Date réelle (par défaut) ou Échéance théorique.', exemple: 'Date réelle' },
  //     { cle: 'gamme', entete: 'Gamme', alias: ['gamme', 'gammeintervention', 'procedure', 'codegamme'], aide: 'Code ou libellé d’une gamme validée.', exemple: '' },
  //     { cle: 'actif', entete: 'Actif', alias: ['actif', 'active', 'etat', 'enservice'], aide: 'Oui (par défaut) ou Non.', exemple: 'Oui' },
  //   ],
  // },
  {
    id: 'codes-panne',
    titre: 'Codes panne',
    Icone: Wrench,
    fichier: 'modele-codes-panne',
    colonnes: [
      { cle: 'code', entete: 'Code', alias: ['code', 'codepanne', 'reference', 'ref'], aide: 'Obligatoire, 30 caractères au plus. Un code existant est mis à jour.', exemple: 'FLU-CIRCUIT' },
      { cle: 'libelle', entete: 'Libellé', alias: ['libelle', 'intitule', 'designation', 'description', 'panne'], aide: 'Obligatoire pour un nouveau code.', exemple: 'Fuite sur le circuit patient' },
      { cle: 'categorie', entete: 'Catégorie', alias: ['categorie', 'famillepanne', 'groupe', 'nature'], aide: 'Électrique, Mécanique, Fluides…', exemple: 'Fluides' },
      { cle: 'motsCles', entete: 'Mots-clés', alias: ['motscles', 'motcle', 'cles', 'synonymes', 'symptomes'], aide: 'Mots des réclamations qui suggèrent ce code, séparés par des virgules.', exemple: 'fuite, circuit, tuyau' },
      { cle: 'familles', entete: 'Familles d’équipements', alias: ['familles', 'famille', 'famillesequipements', 'famillesdequipements', 'famillearticle'], aide: 'Noms ou numéros des familles, séparés par « ; ». Vide = toutes.', exemple: '' },
      { cle: 'actif', entete: 'Actif', alias: ['actif', 'active', 'etat'], aide: 'Oui (par défaut) ou Non.', exemple: 'Oui' },
    ],
  },
];

const FILTRES = [
  { id: 'TOUTES', label: 'Toutes' },
  { id: 'NOUVELLE', label: 'Nouvelles' },
  { id: 'MISE_A_JOUR', label: 'Mises à jour' },
  { id: 'ERREUR', label: 'En erreur' },
];
const STATUTS = { NOUVELLE: 'Nouvelle', MISE_A_JOUR: 'Mise à jour', ERREUR: 'Erreur' };

const normaliser = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

/** Associe chaque colonne du fichier à un champ connu (nom exact, puis début du nom). */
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

async function lireFichier(fichier, colonnes) {
  const XLSX = await import('xlsx');
  const classeur = XLSX.read(await fichier.arrayBuffer(), { type: 'array' });
  const feuille = classeur.Sheets[classeur.SheetNames[0]];
  const tableau = XLSX.utils.sheet_to_json(feuille, { header: 1, defval: '', raw: false, blankrows: true });
  const iEntete = tableau.findIndex((l) => l.some((c) => String(c).trim() !== ''));
  if (iEntete < 0) throw new Error(t('Le fichier est vide.'));
  const entetes = tableau[iEntete].map((c) => String(c).trim());
  const correspondance = reconnaitre(entetes, colonnes);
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
  return { entetes, correspondance, lignes, brutes, feuille: classeur.SheetNames[0] };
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

export default function ImportExcel() {
  const [typeId, setTypeId] = useState(TYPES[0].id);
  const [lu, setLu] = useState(null);
  const [apercu, setApercu] = useState(null);
  const [bilan, setBilan] = useState(null);
  const [filtre, setFiltre] = useState('TOUTES');
  const [enCours, setEnCours] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [survol, setSurvol] = useState(false);
  const entree = useRef(null);
  const type = TYPES.find((x) => x.id === typeId);

  const recommencer = () => { setLu(null); setApercu(null); setBilan(null); setFiltre('TOUTES'); setErreur(null); if (entree.current) entree.current.value = ''; };
  const choisirType = (id) => { setTypeId(id); recommencer(); };

  const charger = async (fichier) => {
    if (!fichier) return;
    recommencer();
    setEnCours('lecture');
    try {
      const r = await lireFichier(fichier, type.colonnes);
      if (!r.correspondance.some(Boolean)) throw new Error(t('Aucune colonne reconnue : partez du modèle à télécharger.'));
      if (r.lignes.length === 0) throw new Error(t('Aucune ligne de données sous les en-têtes.'));
      setLu({ ...r, nom: fichier.name });
      setEnCours('verification');
      setApercu(await importService.verifier(type.id, r.lignes));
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

  const lignes = (apercu?.lignes || []).filter((l) => filtre === 'TOUTES' || l.statut === filtre);
  const compte = (s) => (apercu?.lignes || []).filter((l) => s === 'TOUTES' || l.statut === s).length;
  const nbErreurs = compte('ERREUR');
  const nbValides = (apercu?.lignes.length || 0) - nbErreurs;
  const nonReconnues = lu ? lu.entetes.filter((e, i) => e && !lu.correspondance[i]) : [];

  return (
    <div className="imp-page">
      <div className="imp-barre">
        <FileSpreadsheet size={22} className="imp-barre__icone" aria-hidden="true" />
        <h1>{t('Import Excel')}</h1>
      </div>

      <div className="imp-types" role="tablist">
        {TYPES.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={x.id === typeId}
            className={`imp-type${x.id === typeId ? ' is-actif' : ''}`} onClick={() => choisirType(x.id)} disabled={!!enCours}>
            <x.Icone size={18} aria-hidden="true" />
            <span>{t(x.titre)}</span>
          </button>
        ))}
      </div>

      {erreur && <p className="imp-erreur" role="alert"><AlertTriangle size={16} aria-hidden="true" /> {erreur}<button type="button" onClick={() => setErreur(null)} aria-label={t('Fermer')}><X size={14} /></button></p>}

      {!apercu && (
        <section className="imp-carte">
          <div className="imp-colonnes">
            <span className="imp-titre">{t('Colonnes')}</span>
            <ul>
              {type.colonnes.map((c) => <li key={c.cle} title={t(c.aide)}>{t(c.entete)}</li>)}
            </ul>
            <button type="button" className="imp-btn" onClick={() => telechargerModele(type)}>
              <Download size={15} aria-hidden="true" /> {t('Télécharger le modèle')}
            </button>
          </div>
          <label className={`imp-depot${survol ? ' is-survol' : ''}${enCours ? ' is-occupe' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setSurvol(true); }} onDragLeave={() => setSurvol(false)}
            onDrop={(e) => { e.preventDefault(); setSurvol(false); if (!enCours) charger(e.dataTransfer.files?.[0]); }}>
            <input ref={entree} type="file" accept=".xlsx,.xls,.csv,.ods" onChange={(e) => charger(e.target.files?.[0])} disabled={!!enCours} />
            {enCours ? <Loader2 size={30} className="imp-tourne" aria-hidden="true" /> : <FileUp size={30} aria-hidden="true" />}
            <strong>{enCours === 'verification' ? t('Vérification des lignes…') : enCours ? t('Lecture du fichier…') : t('Déposer le fichier Excel ici')}</strong>
            <span>{t('ou cliquer pour le choisir')} · .xlsx, .xls, .csv</span>
          </label>
        </section>
      )}

      {apercu && (
        <section className="imp-carte imp-carte--apercu">
          <div className="imp-fichier">
            <FileSpreadsheet size={18} aria-hidden="true" />
            <strong>{lu.nom}</strong>
            <span>{t('{n} ligne(s)', { n: apercu.total })}</span>
            <span className="imp-reconnues">
              {lu.entetes.map((e, i) => (lu.correspondance[i] ? <em key={e + i}>{e}</em> : null))}
            </span>
            {nonReconnues.length > 0 && <span className="imp-ignorees" title={nonReconnues.join(', ')}>{t('{n} colonne(s) ignorée(s)', { n: nonReconnues.length })}</span>}
            <button type="button" className="imp-btn imp-btn--discret" onClick={recommencer} disabled={!!enCours}><RotateCcw size={14} aria-hidden="true" /> {t('Autre fichier')}</button>
          </div>

          {bilan && (
            <p className="imp-message" role="status">
              <CheckCircle2 size={16} aria-hidden="true" />
              {t('Import terminé : {c} créé(s), {m} mis à jour, {e} ignoré(s).', { c: bilan.nouvelles, m: bilan.misesAJour, e: nbErreurs })}
            </p>
          )}

          <div className="imp-outils">
            <div className="imp-filtres">
              {FILTRES.map((f) => (
                <button key={f.id} type="button" className={`imp-filtre${filtre === f.id ? ' is-actif' : ''}`} data-statut={f.id} onClick={() => setFiltre(f.id)}>
                  {t(f.label)} <span>{compte(f.id)}</span>
                </button>
              ))}
            </div>
            <div className="imp-actions">
              {nbErreurs > 0 && (
                <button type="button" className="imp-btn" onClick={exporterErreurs}><Download size={15} aria-hidden="true" /> {t('Erreurs en Excel')}</button>
              )}
              {!bilan && (
                <button type="button" className="imp-btn imp-btn--principal" onClick={importer} disabled={!!enCours || nbValides === 0}>
                  {enCours === 'import' ? <Loader2 size={15} className="imp-tourne" aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}
                  {t('Importer {n} ligne(s)', { n: nbValides })}
                </button>
              )}
              {bilan && (
                <button type="button" className="imp-btn imp-btn--principal" onClick={recommencer}><CirclePlus size={15} aria-hidden="true" /> {t('Nouvel import')}</button>
              )}
            </div>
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
                    <td className="imp-erreurs">{l.erreurs?.length ? <ul>{l.erreurs.map((e) => <li key={e}>{e}</li>)}</ul> : ''}</td>
                  </tr>
                ))}
                {lignes.length === 0 && <tr><td colSpan={6} className="imp-vide">{t('Aucune ligne.')}</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

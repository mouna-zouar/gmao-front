import { useCallback, useEffect, useRef, useState } from 'react';
// import {
//   Sparkles, FileText, Loader2, RefreshCw, Pencil, Check, X, AlertTriangle, ShieldCheck, Wrench, Package,
//   ClipboardCheck, Lightbulb, Stethoscope, Search, Hammer, Printer, ScrollText,
// } from 'lucide-react';
import { Sparkles, FileText, Loader2, RefreshCw, Pencil, Check, X, AlertTriangle, ShieldCheck, Printer } from 'lucide-react';
import bonMaintenanceRapportService from '../../../services/bonMaintenanceRapportService';
import authService from '../../../services/Authservice';
import { t, locale, langueActuelle } from '../../../i18n';
import { imprimerFiche } from '../../../utils/imprimerListe';
import { enteteImpression } from './circuitAchat';
import { confirmer } from '../../ui/modals/confirmer';
import EditeurRiche from './EditeurRiche';
import { htmlUtile, nettoyerHtml } from './editeurHtml';

const ETAT_EFFECTUE = 4;
const VIDE = {
  resume: '', panneConstatee: '', causeIdentifiee: '', remede: '',
  travauxRealises: [], piecesRemplacees: [], controlesEtRemiseEnService: '', observations: '', recommandations: [], commentairesTaches: {},
};
const LANGUES = [
  { code: 'fr', label: 'Français' },
  { code: 'ar', label: 'العربية' },
  { code: 'en', label: 'English' },
];

const dateCourte = (v) => (v ? new Date(v).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
const documentPiece = (x) => [x.type ? t(x.type) : '', x.document || '', x.dateDocument ? dateCourte(x.dateDocument) : ''].filter(Boolean).join(' · ');
const dateHeure = (v) => (v ? new Date(v).toLocaleString(locale(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const lignes = (l) => (Array.isArray(l) ? l.join('\n') : '');
const duree = (s) => {
  if (!s) return '';
  const m = Math.round(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`;
};
const versListe = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);

// export default function BmdRapport({ bon, equipementNom, onChange, onBonModifie }) {
export default function BmdRapport({ bon, equipementNom, onChange, onBonModifie, imprimerAuChargement = false }) {
  const [rapport, setRapport] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [action, setAction] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [edition, setEdition] = useState(null);
  const [langue, setLangue] = useState(() => (['fr', 'ar', 'en'].includes(langueActuelle()) ? langueActuelle() : 'fr'));
  const [completerBon, setCompleterBon] = useState(true);
  const [observationsDepart, setObservationsDepart] = useState('');

  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  // const appliquer = useCallback((r) => {
  //   setRapport(r);
  //   onChange?.(r);
  // }, [onChange]);
  const appliquer = useCallback((r) => {
    setRapport(r);
    onChangeRef.current?.(r);
  }, []);

  const charger = useCallback(async () => {
    if (!bon?.id) return;
    setChargement(true);
    try {
      appliquer(await bonMaintenanceRapportService.get(bon.id));
      setErreur(null);
    } catch (e) {
      console.error('Rapport du bon :', e);
      setErreur(t("Le rapport n'a pas pu être chargé."));
    } finally {
      setChargement(false);
    }
  }, [bon?.id, appliquer]);

  useEffect(() => { charger(); }, [charger]);

  useEffect(() => {
    if (chargement || rapport || bon?.etat !== ETAT_EFFECTUE) return undefined;
    const minuteur = setTimeout(charger, 8000);
    return () => clearTimeout(minuteur);
  }, [chargement, rapport, bon?.etat, charger]);

  const executer = async (nom, fn) => {
    setAction(nom);
    setErreur(null);
    try {
      await fn();
    } catch (e) {
      console.error(e);
      setErreur(e?.response?.data?.message || t("L'opération n'a pas abouti. Réessayez."));
    } finally {
      setAction(null);
    }
  };

  const generer = async () => {
    if (rapport && !(await confirmer(t('Régénérer le rapport ? Le texte actuel sera remplacé par un nouveau brouillon.'),
      { titre: t('Régénérer le rapport'), confirmText: t('Régénérer'), cancelText: t('Annuler') }))) return;
    executer('generer', async () => {
      appliquer(await bonMaintenanceRapportService.generer(bon.id, langue));
      setEdition(null);
    });
  };

  const enregistrer = () => executer('enregistrer', async () => {
    appliquer(await bonMaintenanceRapportService.enregistrer(bon.id, {
      ...edition,
      travauxRealises: versListe(edition.travauxRealises),
      piecesRemplacees: versListe(edition.piecesRemplacees),
      recommandations: versListe(edition.recommandations),
      observations: htmlUtile(edition.observations || '') || null,
      commentairesTaches: edition.commentairesTaches || {},
    }));
    setEdition(null);
  });

  const valider = () => executer('valider', async () => {
    const ctx = authService.getContexteMetier();
    const user = authService.getCurrentUser?.() ?? {};
    appliquer(await bonMaintenanceRapportService.valider(bon.id, {
      personnelId: ctx.userId ?? null,
      personnelNom: user?.userNom || ctx.user || null,
      completerBon,
    }));
    if (completerBon) onBonModifie?.();
  });

  const commencerEdition = () => {
    const c = { ...VIDE, ...(rapport?.contenu || {}) };
    setObservationsDepart(c.observations || '');
    setEdition({
      ...c,
      travauxRealises: lignes(c.travauxRealises),
      piecesRemplacees: lignes(c.piecesRemplacees),
      recommandations: lignes(c.recommandations),
    });
  };
  const changer = (e) => setEdition((x) => ({ ...x, [e.target.name]: e.target.value }));
  const changerCommentaire = (id, v) => setEdition((x) => ({ ...x, commentairesTaches: { ...(x.commentairesTaches || {}), [String(id)]: v } }));

  const imprimerRapport = async () => {
    if (!rapport) return;
    const societe = await enteteImpression().catch(() => null);
    const r = { ...VIDE, ...(rapport.contenu || {}) };
    const puces = (l) => (l?.length ? l.map((x) => `• ${x}`).join('\n') : '');
    const estValide = rapport.statut === 1;
    imprimerFiche({
      societe,
      titre: equipementNom || bon.titre || t("Rapport d'intervention"),
      sousTitre: estValide ? t("Rapport d'intervention") : t("Rapport d'intervention (brouillon)"),
      reference: bon.num || t('Bon #{id}', { id: bon.id }),
      statut: estValide ? t('Validé') : t('Brouillon'),
      sections: [
        {
          titre: t('Intervention'),
          champs: [
            { label: t('Bon de maintenance'), valeur: bon.num || `#${bon.id}` },
            { label: t('Titre'), valeur: bon.titre },
            { label: t('Service'), valeur: bon.serviceNom || bon.service?.description },
            { label: t('Équipement'), valeur: equipementNom },
            { label: t('Date'), valeur: bon.date ? dateHeure(bon.date) : '' },
            { label: t('Date de clôture'), valeur: bon.dateCloture ? dateHeure(bon.dateCloture) : '' },
            { label: t('Durée'), valeur: rapport.dureeIntervenant != null ? t('{n} h', { n: rapport.dureeIntervenant }) : '' },
            { label: t('Coût total'), valeur: rapport.coutTotal != null ? `${Number(rapport.coutTotal).toLocaleString(locale(), { minimumFractionDigits: 3 })} ${t('DT')}` : '' },
          ],
        },
        { titre: t('Résumé'), texte: r.resume || '' },
        {
          titre: t('Diagnostic et réparation'),
          champs: [
            { label: t('Panne constatée'), valeur: r.panneConstatee, large: true },
            { label: t('Cause identifiée'), valeur: r.causeIdentifiee, large: true },
            { label: t('Remède'), valeur: r.remede, large: true },
          ],
        },
        // { titre: t('Travaux réalisés'), texte: puces(r.travauxRealises) },
        // { titre: t('Pièces remplacées'), texte: puces(r.piecesRemplacees) },
        {
          titre: t('Tâches réalisées'),
          texte: (rapport.tachesRealisees || []).map((x) => {
            const com = r.commentairesTaches?.[String(x.id)];
            const details = [x.intervenant, x.dateFin ? dateHeure(x.dateFin) : '', duree(x.tempsPasseSecondes)].filter(Boolean).join(' · ');
            return `• ${x.designation}${details ? ` (${details})` : ''}${com ? `\n   ${com}` : ''}`;
          }).join('\n'),
        },
        // {
        //   titre: t('Pièces'),
        //   texte: (rapport.pieces || []).map((x) => `• ${x.designation}${x.quantite != null ? ` × ${x.quantite}` : ''}${x.type ? ` — ${t(x.type)}` : ''}${x.document ? ` (${x.document})` : ''}`).join('\n'),
        // },
        {
          titre: t('Pièces'),
          colonnes: [t('Désignation'), { label: t('Qté'), align: 'end', largeur: '10%' }, { label: t('Unité'), largeur: '10%' }, { label: t('Document'), largeur: '32%' }],
          lignes: (rapport.pieces || []).map((x) => [
            [x.designation, x.code ? `(${x.code})` : '', x.tache ? `— ${x.tache}` : ''].filter(Boolean).join(' '),
            x.quantite != null ? x.quantite.toLocaleString(locale()) : '',
            x.unite || '',
            documentPiece(x),
          ]),
          vide: t('Aucun article demandé ou commandé.'),
        },
        { titre: t('Contrôles et remise en service'), texte: r.controlesEtRemiseEnService || '' },
        { titre: t('Observations'), html: nettoyerHtml(r.observations || '') },
        { titre: t('Recommandations'), texte: puces(r.recommandations) },
        {
          titre: t('Validation'),
          champs: [
            { label: t('Statut'), valeur: estValide ? t('Validé') : t('Brouillon — non validé'), toujours: true },
            { label: t('Validé par'), valeur: estValide ? rapport.valideParNom : '' },
            { label: t('Validé le'), valeur: estValide && rapport.valideLe ? dateHeure(rapport.valideLe) : '' },
            // { label: t('Rédaction'), valeur: rapport.source === 'IA' ? t('Rédigé avec l’aide de l’IA, relu par l’équipe') : rapport.source === 'MANUEL' ? t('Saisi à la main') : t('Assemblé à partir des données du bon') },
            { label: t('Rédaction'), valeur: rapport.source === 'IA' ? t('Rédigé avec l’aide de l’assistant, relu par l’équipe') : rapport.source === 'MANUEL' ? t('Saisi à la main') : t('Assemblé à partir des données du bon') },
          ],
        },
      ],
      signatures: [t('Technicien'), t('Responsable maintenance')],
    });
  };

  const impressionLancee = useRef(false);
  useEffect(() => {
    if (!imprimerAuChargement || chargement || !rapport || impressionLancee.current) return;
    impressionLancee.current = true;
    imprimerRapport();
  }, [imprimerAuChargement, chargement, rapport]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!chargement && !rapport && bon?.etat !== ETAT_EFFECTUE) {
    return (
      <div className="bmr-vide">
        <FileText size={20} aria-hidden="true" />
        <span>{bon?.etat === 10
          ? t('Ce bon est annulé : il n’a pas de rapport d’intervention.')
          : t('Le rapport d’intervention sera rédigé à la fin de la réparation, à partir des tâches, des pièces et de la discussion.')}</span>
      </div>
    );
  }

  const enCours = action != null;
  const c = { ...VIDE, ...(rapport?.contenu || {}) };
  const valide = rapport?.statut === 1;
  const dirRapport = rapport?.langue === 'ar' ? 'rtl' : undefined;

  // return (
  //   <section className="bmr" aria-label={t("Rapport d'intervention")}>
  //     <div className="bmr-entete">
  //       <div className="bmr-titre">
  //         <span className="bmr-titre-icone"><FileText size={20} /></span>
  //         <div>
  //           <h2>{t("Rapport d'intervention")}</h2>
  //           {/* <p>{t("Rédigé par l'IA à partir des tâches, des pièces et de la discussion, puis relu par l'équipe.")}</p> */}
  //           <p>{t("Rédigé par l'assistant à partir des tâches, des pièces et de la discussion, puis relu par l'équipe.")}</p>
  //         </div>
  //       </div>
  //       {rapport && (
  //         <div className="bmr-badges">
  //           <span className={`bmr-badge ${valide ? 'bmr-badge--valide' : 'bmr-badge--brouillon'}`}>
  //             {valide ? <ShieldCheck size={14} /> : <Pencil size={14} />} {valide ? t('Validé') : t('Brouillon')}
  //           </span>
  //           <span className="bmr-badge bmr-badge--source" title={rapport.modele || ''}>
  //             {/* <Sparkles size={14} /> {rapport.source === 'IA' ? t('Rédigé avec l’IA') : rapport.source === 'MANUEL' ? t('Saisi à la main') : t('Assemblé sans IA')} */}
  //             <Sparkles size={14} /> {rapport.source === 'IA' ? t('Rédigé par l’assistant') : rapport.source === 'MANUEL' ? t('Saisi à la main') : t('Assemblé sans l’assistant')}
  //           </span>
  //         </div>
  //       )}
  //     </div>
  //
  //     {erreur && <p className="bmr-alerte bmr-alerte--erreur"><AlertTriangle size={16} /> {erreur}</p>}
  //     {rapport?.avertissement && !erreur && <p className="bmr-alerte"><AlertTriangle size={16} /> {t(rapport.avertissement)}</p>}
  //
  //     {chargement ? (
  //       <div className="bmr-vide"><Loader2 size={20} className="bmr-tourne" /> {t('Chargement...')}</div>
  //     ) : action === 'generer' ? (
  //       <div className="bmr-vide bmr-vide--redaction">
  //         <Sparkles size={22} className="bmr-pulse" />
  //         <div>
  //           <strong>{t('Rédaction du rapport en cours…')}</strong>
  //           {/* <span>{t("L'IA relit les tâches, les pièces et la discussion. Cela prend quelques secondes.")}</span> */}
  //           <span>{t("L'assistant relit les tâches, les pièces et la discussion. Cela prend quelques secondes.")}</span>
  //         </div>
  //       </div>
  //     ) : !rapport ? (
  //       <div className="bmr-vide bmr-vide--cta">
  //         {/* <p>{t("Le bon est effectué : l'IA peut rédiger son rapport d'intervention. Vous le relirez avant de le valider.")}</p> */}
  //         <p>{t("Le bon est effectué : l'assistant peut rédiger son rapport d'intervention. Vous le relirez avant de le valider.")}</p>
  //         <div className="bmr-actions">
  //           <select className="bmr-langue" value={langue} onChange={(e) => setLangue(e.target.value)} aria-label={t('Langue du rapport')}>
  //             {LANGUES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
  //           </select>
  //           <button type="button" className="bmx-btn bmx-btn--principal" onClick={generer} disabled={enCours}>
  //             <Sparkles size={17} /> {t('Générer le rapport')}
  //           </button>
  //         </div>
  //       </div>
  //     ) : edition ? (
  //       <div className="bmr-edition">
  //         <label className="bmr-champ bmr-champ--large"><span>{t('Résumé')}</span>
  //           <textarea name="resume" rows={3} value={edition.resume || ''} onChange={changer} dir={dirRapport} /></label>
  //         <label className="bmr-champ"><span>{t('Panne constatée')}</span>
  //           <textarea name="panneConstatee" rows={3} value={edition.panneConstatee || ''} onChange={changer} dir={dirRapport} /></label>
  //         <label className="bmr-champ"><span>{t('Cause identifiée')}</span>
  //           <textarea name="causeIdentifiee" rows={3} value={edition.causeIdentifiee || ''} onChange={changer} dir={dirRapport} /></label>
  //         <label className="bmr-champ bmr-champ--large"><span>{t('Remède')}</span>
  //           <textarea name="remede" rows={2} value={edition.remede || ''} onChange={changer} dir={dirRapport} /></label>
  //         {/* <label className="bmr-champ"><span>{t('Travaux réalisés')} <em>{t('(une ligne par action)')}</em></span>
  //           <textarea name="travauxRealises" rows={5} value={edition.travauxRealises} onChange={changer} dir={dirRapport} /></label>
  //         <label className="bmr-champ"><span>{t('Pièces remplacées')} <em>{t('(une ligne par pièce)')}</em></span>
  //           <textarea name="piecesRemplacees" rows={5} value={edition.piecesRemplacees} onChange={changer} dir={dirRapport} /></label> */}
  //         <div className="bmr-champ bmr-champ--large">
  //           <span>{t('Tâches réalisées')} <em>{t('(commentaire facultatif par tâche)')}</em></span>
  //           {(rapport.tachesRealisees || []).length === 0
  //             ? <p className="bmr-non-renseigne">{t('Aucune tâche effectuée.')}</p>
  //             : (
  //               <ul className="bmr-taches">
  //                 {rapport.tachesRealisees.map((x) => (
  //                   <li key={x.id}>
  //                     <strong>{x.designation}</strong>
  //                     <textarea rows={2} value={edition.commentairesTaches?.[String(x.id)] || ''} placeholder={t('Commentaire sur cette tâche…')}
  //                       onChange={(e) => changerCommentaire(x.id, e.target.value)} dir={dirRapport} aria-label={t('Commentaire sur « {nom} »', { nom: x.designation })} />
  //                   </li>
  //                 ))}
  //               </ul>
  //             )}
  //         </div>
  //         <label className="bmr-champ bmr-champ--large"><span>{t('Contrôles et remise en service')}</span>
  //           <textarea name="controlesEtRemiseEnService" rows={2} value={edition.controlesEtRemiseEnService || ''} onChange={changer} dir={dirRapport} /></label>
  //         <div className="bmr-champ bmr-champ--large bmr-observations-edition">
  //           <span>{t('Observations')}</span>
  //           <EditeurRiche
  //             variante="bloc"
  //             valeurInitiale={observationsDepart}
  //             label={t('Observations')}
  //             dir={dirRapport || 'auto'}
  //             onModifie={(html) => setEdition((x) => ({ ...x, observations: html }))}
  //             onErreur={(texte) => setErreur(texte)}
  //           />
  //         </div>
  //         <label className="bmr-champ bmr-champ--large"><span>{t('Recommandations')} <em>{t('(une ligne par recommandation)')}</em></span>
  //           <textarea name="recommandations" rows={3} value={edition.recommandations} onChange={changer} dir={dirRapport} /></label>
  //         <div className="bmr-actions bmr-champ--large">
  //           <button type="button" className="bmx-btn bmx-btn--clair" onClick={() => setEdition(null)} disabled={enCours}>
  //             <X size={17} /> {t('Annuler')}
  //           </button>
  //           <button type="button" className="bmx-btn bmx-btn--principal" onClick={enregistrer} disabled={enCours}>
  //             {action === 'enregistrer' ? <Loader2 size={17} className="bmr-tourne" /> : <Check size={17} />} {t('Enregistrer')}
  //           </button>
  //         </div>
  //       </div>
  //     ) : (
  //       <>
  //         <div className="bmr-lecture" dir={dirRapport}>
  //           {c.resume && <p className="bmr-resume">{c.resume}</p>}
  //           <div className="bmr-grille">
  //             <Bloc icone={Stethoscope} titre={t('Panne constatée')} texte={c.panneConstatee} />
  //             <Bloc icone={Search} titre={t('Cause identifiée')} texte={c.causeIdentifiee} />
  //             <Bloc icone={Hammer} titre={t('Remède')} texte={c.remede} large />
  //             {/* <Bloc icone={Wrench} titre={t('Travaux réalisés')} liste={c.travauxRealises} />
  //             <Bloc icone={Package} titre={t('Pièces remplacées')} liste={c.piecesRemplacees} /> */}
  //             <div className="bmr-bloc">
  //               <h3><Wrench size={15} /> {t('Tâches réalisées')}</h3>
  //               {(rapport.tachesRealisees || []).length === 0 ? <p className="bmr-non-renseigne">{t('Aucune tâche effectuée.')}</p> : (
  //                 <ul className="bmr-taches-lecture">
  //                   {rapport.tachesRealisees.map((x) => {
  //                     const com = c.commentairesTaches?.[String(x.id)];
  //                     const details = [x.intervenant, x.dateFin ? dateHeure(x.dateFin) : '', duree(x.tempsPasseSecondes)].filter(Boolean).join(' · ');
  //                     return (
  //                       <li key={x.id}>
  //                         <span className="bmr-tache-nom">{x.designation}</span>
  //                         {details && <span className="bmr-tache-details">{details}</span>}
  //                         {com && <span className="bmr-tache-commentaire">{com}</span>}
  //                       </li>
  //                     );
  //                   })}
  //                 </ul>
  //               )}
  //             </div>
  //             <div className="bmr-bloc bmr-bloc--large">
  //               <h3><Package size={15} /> {t('Pièces')}</h3>
  //               {(rapport.pieces || []).length === 0 ? <p className="bmr-non-renseigne">{t('Aucun article demandé ou commandé.')}</p> : (
  //                 <div className="bmr-pieces-table">
  //                   <table>
  //                     <thead>
  //                       <tr>
  //                         <th>{t('Désignation')}</th>
  //                         <th className="bmr-num">{t('Qté')}</th>
  //                         <th>{t('Unité')}</th>
  //                         <th>{t('Document')}</th>
  //                       </tr>
  //                     </thead>
  //                     <tbody>
  //                       {rapport.pieces.map((x, i) => (
  //                         <tr key={`${x.designation}-${x.document}-${i}`}>
  //                           <td>
  //                             <span className="bmr-piece-nom">{x.designation}</span>
  //                             {x.code && <span className="bmr-tache-details">{t('Code {code}', { code: x.code })}</span>}
  //                             {x.tache && <span className="bmr-tache-details">{x.tache}</span>}
  //                           </td>
  //                           <td className="bmr-num">{x.quantite != null ? x.quantite.toLocaleString(locale()) : '—'}</td>
  //                           <td>{x.unite || '—'}</td>
  //                           <td>
  //                             {x.type && <span className={`bmr-piece-type bmr-piece-type--${x.type === 'Commandé' ? 'cmd' : 'dem'}`}>{t(x.type)}</span>}
  //                             <span className="bmr-tache-details">{[x.document, x.dateDocument ? dateCourte(x.dateDocument) : ''].filter(Boolean).join(' · ')}</span>
  //                           </td>
  //                         </tr>
  //                       ))}
  //                     </tbody>
  //                   </table>
  //                 </div>
  //               )}
  //             </div>
  //             <Bloc icone={ClipboardCheck} titre={t('Contrôles et remise en service')} texte={c.controlesEtRemiseEnService} large />
  //             <div className="bmr-bloc bmr-bloc--large">
  //               <h3><ScrollText size={15} /> {t('Observations')}</h3>
  //               {htmlUtile(c.observations || '')
  //                 ? <div className="bmr-observations rl-contenu" dangerouslySetInnerHTML={{ __html: nettoyerHtml(c.observations) }} />
  //                 : <p className="bmr-non-renseigne">{t('Non renseigné')}</p>}
  //             </div>
  //             {c.recommandations?.length > 0 && <Bloc icone={Lightbulb} titre={t('Recommandations')} liste={c.recommandations} large accent />}
  //           </div>
  //         </div>
  //
  //         <div className="bmr-pied">
  //           <span className="bmr-trace">
  //             {valide
  //               ? t('Validé par {nom} le {date}.', { nom: rapport.valideParNom || t('un utilisateur'), date: dateHeure(rapport.valideLe) })
  //               : t('Brouillon du {date} : relisez-le avant de le valider.', { date: dateHeure(rapport.modifieLe || rapport.genereLe) })}
  //             {/* {rapport.source === 'IA' && ' ' + t('Rédigé avec l’aide de l’IA.')} */}
  //             {rapport.source === 'IA' && ' ' + t('Rédigé avec l’aide de l’assistant.')}
  //           </span>
  //           <div className="bmr-actions">
  //             <select className="bmr-langue" value={langue} onChange={(e) => setLangue(e.target.value)} aria-label={t('Langue du rapport')}>
  //               {LANGUES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
  //             </select>
  //             <button type="button" className="bmx-btn bmx-btn--fantome" onClick={generer} disabled={enCours}>
  //               <RefreshCw size={16} /> {t('Régénérer')}
  //             </button>
  //             <button type="button" className="bmx-btn bmx-btn--clair" onClick={commencerEdition} disabled={enCours}>
  //               <Pencil size={16} /> {t('Modifier')}
  //             </button>
  //             <button type="button" className="bmx-btn bmx-btn--clair" onClick={imprimerRapport} disabled={enCours}>
  //               <Printer size={16} /> {t('Imprimer')}
  //             </button>
  //             {!valide && (
  //               <>
  //                 <label className="bmr-case">
  //                   <input type="checkbox" checked={completerBon} onChange={(e) => setCompleterBon(e.target.checked)} />
  //                   {t('Compléter effet, cause et remède du bon s’ils sont vides')}
  //                 </label>
  //                 <button type="button" className="bmx-btn bmx-btn--principal" onClick={valider} disabled={enCours}>
  //                   {action === 'valider' ? <Loader2 size={17} className="bmr-tourne" /> : <ShieldCheck size={17} />} {t('Valider le rapport')}
  //                 </button>
  //               </>
  //             )}
  //           </div>
  //         </div>
  //       </>
  //     )}
  //   </section>
  // );
  const infosBon = [
    { label: t('Service'), valeur: bon?.serviceNom || bon?.service?.description },
    { label: t('Date'), valeur: bon?.date ? dateCourte(bon.date) : '' },
    { label: t('Clôture'), valeur: bon?.dateCloture ? dateCourte(bon.dateCloture) : '' },
    { label: t('Durée'), valeur: rapport?.dureeIntervenant != null ? t('{n} h', { n: rapport.dureeIntervenant }) : '' },
    { label: t('Coût total'), valeur: rapport?.coutTotal != null ? `${Number(rapport.coutTotal).toLocaleString(locale(), { minimumFractionDigits: 3 })} ${t('DT')}` : '' },
  ].filter((x) => x.valeur);
  const zone = (name, rows, label) => (
    <textarea className="bmr-saisie" name={name} rows={rows} value={edition?.[name] || ''} onChange={changer} dir={dirRapport} aria-label={label} />
  );
  const texteOuVide = (v) => (v ? <p className="bmr-doc-texte">{v}</p> : <p className="bmr-non-renseigne">{t('Non renseigné')}</p>);
  const selectLangue = (
    <select className="bmr-langue" value={langue} onChange={(e) => setLangue(e.target.value)} aria-label={t('Langue du rapport')}>
      {LANGUES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
    </select>
  );

  return (
    <section className="bmr bmr-doc" aria-label={t("Rapport d'intervention")}>
      <div className="bmr-barre">
        <div className="bmr-barre-etat">
          {rapport ? (
            <>
              <span className={`bmr-badge ${valide ? 'bmr-badge--valide' : 'bmr-badge--brouillon'}`}>
                {valide ? <ShieldCheck size={14} /> : <Pencil size={14} />} {valide ? t('Validé') : t('Brouillon')}
              </span>
              <span className="bmr-badge bmr-badge--source" title={rapport.modele || ''}>
                <Sparkles size={14} /> {rapport.source === 'IA' ? t('Rédigé par l’assistant') : rapport.source === 'MANUEL' ? t('Saisi à la main') : t('Assemblé sans l’assistant')}
              </span>
              <span className="bmr-barre-trace">
                {valide
                  ? t('Validé par {nom} le {date}.', { nom: rapport.valideParNom || t('un utilisateur'), date: dateHeure(rapport.valideLe) })
                  : t('Modifié le {date}', { date: dateHeure(rapport.modifieLe || rapport.genereLe) })}
              </span>
            </>
          ) : <span className="bmr-barre-trace">{t("Rédigé par l'assistant à partir des tâches, des pièces et de la discussion, puis relu par l'équipe.")}</span>}
        </div>
        {rapport && !chargement && action !== 'generer' && (
          <div className="bmr-barre-actions">
            {edition ? (
              <>
                <button type="button" className="bmx-btn bmx-btn--clair" onClick={() => setEdition(null)} disabled={enCours}>
                  <X size={16} /> {t('Annuler')}
                </button>
                <button type="button" className="bmx-btn bmx-btn--principal" onClick={enregistrer} disabled={enCours}>
                  {action === 'enregistrer' ? <Loader2 size={16} className="bmr-tourne" /> : <Check size={16} />} {t('Enregistrer')}
                </button>
              </>
            ) : (
              <>
                {selectLangue}
                <button type="button" className="bmx-btn bmx-btn--fantome" onClick={generer} disabled={enCours} title={t('Régénérer')}>
                  <RefreshCw size={16} /> <span>{t('Régénérer')}</span>
                </button>
                <button type="button" className="bmx-btn bmx-btn--clair" onClick={commencerEdition} disabled={enCours}>
                  <Pencil size={16} /> {t('Modifier')}
                </button>
                <button type="button" className="bmx-btn bmx-btn--clair" onClick={imprimerRapport} disabled={enCours}>
                  <Printer size={16} /> {t('Imprimer')}
                </button>
                {!valide && (
                  <button type="button" className="bmx-btn bmx-btn--principal" onClick={valider} disabled={enCours}>
                    {action === 'valider' ? <Loader2 size={16} className="bmr-tourne" /> : <ShieldCheck size={16} />} {t('Valider le rapport')}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
      {rapport && !valide && !edition && !chargement && action !== 'generer' && (
        <label className="bmr-case bmr-case--barre">
          <input type="checkbox" checked={completerBon} onChange={(e) => setCompleterBon(e.target.checked)} />
          {t('Compléter effet, cause et remède du bon s’ils sont vides')}
        </label>
      )}

      <div className="bmr-fond">
        {erreur && <p className="bmr-alerte bmr-alerte--erreur"><AlertTriangle size={16} /> {erreur}</p>}
        {rapport?.avertissement && !erreur && <p className="bmr-alerte"><AlertTriangle size={16} /> {t(rapport.avertissement)}</p>}

        {chargement ? (
          <div className="bmr-feuille bmr-feuille--etat"><Loader2 size={22} className="bmr-tourne" /> {t('Chargement...')}</div>
        ) : action === 'generer' ? (
          <div className="bmr-feuille bmr-feuille--etat">
            <Sparkles size={26} className="bmr-pulse" />
            <strong>{t('Rédaction du rapport en cours…')}</strong>
            <span>{t("L'assistant relit les tâches, les pièces et la discussion. Cela prend quelques secondes.")}</span>
          </div>
        ) : !rapport ? (
          <div className="bmr-feuille bmr-feuille--etat">
            <FileText size={26} />
            <p>{t("Le bon est effectué : l'assistant peut rédiger son rapport d'intervention. Vous le relirez avant de le valider.")}</p>
            <div className="bmr-barre-actions">
              {selectLangue}
              <button type="button" className="bmx-btn bmx-btn--principal" onClick={generer} disabled={enCours}>
                <Sparkles size={17} /> {t('Générer le rapport')}
              </button>
            </div>
          </div>
        ) : (
          <article className={`bmr-feuille${edition ? ' is-edition' : ''}`} dir={dirRapport}>
            <header className="bmr-feuille-tete">
              <div>
                <span className="bmr-feuille-surtitre">{t("Rapport d'intervention")}</span>
                <h2>{equipementNom || bon?.titre || t('Bon #{id}', { id: bon?.id })}</h2>
              </div>
              <div className="bmr-feuille-ref">
                <strong>{bon?.num || t('Bon #{id}', { id: bon?.id })}</strong>
                <span className={`bmr-tampon ${valide ? 'is-valide' : ''}`}>{valide ? t('Validé') : t('Brouillon')}</span>
              </div>
            </header>
            {infosBon.length > 0 && (
              <dl className="bmr-feuille-infos">
                {infosBon.map((x) => <div key={x.label}><dt>{x.label}</dt><dd>{x.valeur}</dd></div>)}
              </dl>
            )}

            <section className="bmr-sec">
              <h3>{t('Résumé')}</h3>
              {edition ? zone('resume', 3, t('Résumé')) : texteOuVide(c.resume)}
            </section>

            <section className="bmr-sec">
              <h3>{t('Diagnostic et réparation')}</h3>
              <div className="bmr-diag">
                <div><h4>{t('Panne constatée')}</h4>{edition ? zone('panneConstatee', 3, t('Panne constatée')) : texteOuVide(c.panneConstatee)}</div>
                <div><h4>{t('Cause identifiée')}</h4>{edition ? zone('causeIdentifiee', 3, t('Cause identifiée')) : texteOuVide(c.causeIdentifiee)}</div>
                <div><h4>{t('Remède')}</h4>{edition ? zone('remede', 3, t('Remède')) : texteOuVide(c.remede)}</div>
              </div>
            </section>

            <section className="bmr-sec">
              <h3>{t('Tâches réalisées')} {(rapport.tachesRealisees || []).length > 0 && <span className="bmr-compte">{rapport.tachesRealisees.length}</span>}</h3>
              {(rapport.tachesRealisees || []).length === 0 ? <p className="bmr-non-renseigne">{t('Aucune tâche effectuée.')}</p> : (
                <ol className="bmr-doc-taches">
                  {rapport.tachesRealisees.map((x) => {
                    const com = c.commentairesTaches?.[String(x.id)];
                    const details = [x.intervenant, x.dateFin ? dateHeure(x.dateFin) : '', duree(x.tempsPasseSecondes)].filter(Boolean).join(' · ');
                    return (
                      <li key={x.id}>
                        <span className="bmr-tache-nom">{x.designation}</span>
                        {details && <span className="bmr-tache-details">{details}</span>}
                        {edition ? (
                          <textarea className="bmr-saisie" rows={2} value={edition.commentairesTaches?.[String(x.id)] || ''} placeholder={t('Commentaire sur cette tâche…')}
                            onChange={(e) => changerCommentaire(x.id, e.target.value)} dir={dirRapport} aria-label={t('Commentaire sur « {nom} »', { nom: x.designation })} />
                        ) : com && <span className="bmr-tache-commentaire">{com}</span>}
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            <section className="bmr-sec">
              <h3>{t('Pièces')} {(rapport.pieces || []).length > 0 && <span className="bmr-compte">{rapport.pieces.length}</span>}</h3>
              {(rapport.pieces || []).length === 0 ? <p className="bmr-non-renseigne">{t('Aucun article demandé ou commandé.')}</p> : (
                <table className="bmr-doc-table">
                  <thead>
                    <tr>
                      <th>{t('Désignation')}</th>
                      <th className="bmr-num">{t('Qté')}</th>
                      <th>{t('Unité')}</th>
                      <th>{t('Document')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rapport.pieces.map((x, i) => (
                      <tr key={`${x.designation}-${x.document}-${i}`}>
                        <td>
                          <span className="bmr-piece-nom">{x.designation}</span>
                          {(x.code || x.tache) && <span className="bmr-tache-details">{[x.code && t('Code {code}', { code: x.code }), x.tache].filter(Boolean).join(' · ')}</span>}
                        </td>
                        <td className="bmr-num">{x.quantite != null ? x.quantite.toLocaleString(locale()) : '—'}</td>
                        <td>{x.unite || '—'}</td>
                        <td>
                          {x.type && <span className={`bmr-piece-type bmr-piece-type--${x.type === 'Commandé' ? 'cmd' : 'dem'}`}>{t(x.type)}</span>}
                          <span className="bmr-tache-details">{[x.document, x.dateDocument ? dateCourte(x.dateDocument) : ''].filter(Boolean).join(' · ')}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="bmr-sec">
              <h3>{t('Contrôles et remise en service')}</h3>
              {edition ? zone('controlesEtRemiseEnService', 2, t('Contrôles et remise en service')) : texteOuVide(c.controlesEtRemiseEnService)}
            </section>

            <section className="bmr-sec">
              <h3>{t('Observations')}</h3>
              {edition ? (
                <div className="bmr-observations-edition">
                  <EditeurRiche
                    variante="bloc"
                    valeurInitiale={observationsDepart}
                    label={t('Observations')}
                    dir={dirRapport || 'auto'}
                    onModifie={(html) => setEdition((x) => ({ ...x, observations: html }))}
                    onErreur={(texte) => setErreur(texte)}
                  />
                </div>
              ) : htmlUtile(c.observations || '')
                ? <div className="bmr-observations rl-contenu" dangerouslySetInnerHTML={{ __html: nettoyerHtml(c.observations) }} />
                : <p className="bmr-non-renseigne">{t('Non renseigné')}</p>}
            </section>

            {(edition || c.recommandations?.length > 0) && (
              <section className="bmr-sec">
                <h3>{t('Recommandations')} {edition && <em className="bmr-aide">{t('(une ligne par recommandation)')}</em>}</h3>
                {edition ? zone('recommandations', 3, t('Recommandations')) : <ul className="bmr-doc-liste">{c.recommandations.map((x, i) => <li key={i}>{x}</li>)}</ul>}
              </section>
            )}

            <footer className="bmr-feuille-pied">
              <div>{t('Technicien')}</div>
              <div>{t('Responsable maintenance')}</div>
            </footer>
          </article>
        )}
      </div>
    </section>
  );
}

// function Bloc({ icone: Icone, titre, texte, liste, large, accent }) {
//   const vide = liste ? liste.length === 0 : !texte;
//   return (
//     <div className={`bmr-bloc${large ? ' bmr-bloc--large' : ''}${accent ? ' bmr-bloc--accent' : ''}`}>
//       <h3><Icone size={15} /> {titre}</h3>
//       {vide ? <p className="bmr-non-renseigne">{t('Non renseigné')}</p>
//         : liste ? <ul>{liste.map((x, i) => <li key={i}>{x}</li>)}</ul>
//           : <p>{texte}</p>}
//     </div>
//   );
// }

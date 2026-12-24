import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, ChevronDown, ChevronRight, Loader2, /* PackageCheck, */ Plus, Save, Trash2, Undo2, X } from 'lucide-react';
import parametreService from '../../../services/parametreService';
import installationService from '../../../services/installationService';
import { obtenirEquipements } from '../../../store/referentiels';
import { Onglets } from '../../commun';
import { ETAPES_INSTALLATION } from '../Installations/etapesInstallation';
import { t } from '../../../i18n';
import { arbreFamilles, lignesArbre, basculerDansSet } from '../../../utils/arbreFamilles';
import { messageErreur } from './parametresCommun';

const MAX_POINTS = 30;
const vide = () => Object.fromEntries(ETAPES_INSTALLATION.map((e) => [e.cle, []]));
const nettoyer = (etapes) => Object.fromEntries(ETAPES_INSTALLATION.map((e) => [e.cle, (etapes[e.cle] || []).map((p) => p.trim()).filter(Boolean)]));
const MAX_CHAMPS = 15;
const TYPES_CHAMP = [
  { v: 'texte', l: 'Texte' },
  { v: 'date', l: 'Date' },
  { v: 'nombre', l: 'Nombre' },
  { v: 'zone', l: 'Texte long' },
];
const videChamps = () => Object.fromEntries(ETAPES_INSTALLATION.map((e) => [e.cle, []]));
const nettoyerChamps = (champs) => Object.fromEntries(ETAPES_INSTALLATION.map((e) => [e.cle, (champs[e.cle] || [])
  .map((c) => ({ nom: c.nom || '', label: (c.label || '').trim(), type: c.type || 'texte' }))
  .filter((c) => c.label)]));
const copieChamps = (base) => Object.fromEntries(ETAPES_INSTALLATION.map((e) => [e.cle, (base?.[e.cle] || []).map((c) => ({ ...c }))]));
const nbPoints = (etapes) => ETAPES_INSTALLATION.reduce((n, e) => n + (etapes?.[e.cle]?.length || 0), 0);

// Check-lists des 5 étapes d'installation : par défaut, par famille ou pour un équipement précis.
// Une étape laissée vide reprend la liste du niveau au-dessus (équipement → famille → défaut).
export function ChecklistsInstallationVue({ prestataireId }) {
  const [familles, setFamilles] = useState(null);
  const [equipements, setEquipements] = useState([]);
  const [reglages, setReglages] = useState(null); // { cible: reglage }
  const [choix, setChoix] = useState('defaut');
  const [etape, setEtape] = useState(ETAPES_INSTALLATION[0].cle);
  const [brouillon, setBrouillon] = useState(vide);
  const [champs, setChamps] = useState(videChamps);
  const [oblig, setOblig] = useState({}); // étape → obligatoire (true) ou facultative (false) ; absente = niveau au-dessus
  const [filtre, setFiltre] = useState('');
  const [rechercheEq, setRechercheEq] = useState('');
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const [info, setInfo] = useState('');

  const charger = () => {
    installationService.checklists()
      .then((l) => { setErreur(''); setReglages(Object.fromEntries((l || []).map((r) => [r.cible, r]))); })
      .catch(() => { setReglages({}); setErreur(t('Impossible de charger les check-lists.')); });
  };
  useEffect(charger, []);
  useEffect(() => {
    let annule = false;
    parametreService.getFamillesCubix(prestataireId)
      .then((l) => { if (!annule) setFamilles(l.filter((f) => f.id != null)); })
      .catch(() => { if (!annule) setFamilles([]); });
    obtenirEquipements().then((l) => { if (!annule) setEquipements(l || []); }).catch(() => {});
    return () => { annule = true; };
  }, [prestataireId]);

  const defaut = reglages?.defaut?.etapes || {};
  const propre = reglages?.[choix];
  const estEq = choix.startsWith('eq-');
  const equipement = estEq ? equipements.find((e) => `eq-${e.id}` === choix) : null;
  const nomCible = choix === 'defaut' ? null
    : estEq ? (equipement ? [equipement.designation, equipement.marque, equipement.modele].filter(Boolean).join(' · ') : propre?.nom || `#${choix.slice(3)}`)
      : (familles || []).find((f) => String(f.id) === choix)?.nom || propre?.nom || `#${choix}`;

  // liste reprise quand l'étape est vide : la famille de l'équipement si elle a la sienne, sinon le défaut
  const reprise = (cle) => {
    if (choix === 'defaut') return [];
    const fam = estEq && equipement?.articleFamilleId != null ? reglages?.[String(equipement.articleFamilleId)] : null;
    if (fam?.etapes?.[cle]?.length) return { points: fam.etapes[cle], source: t('famille {nom}', { nom: fam.nom || `#${fam.id}` }) };
    return { points: defaut[cle] || [], source: t('check-list par défaut') };
  };

  // brouillon repris à chaque changement de choix ou après rechargement des réglages
  const [synchro, setSynchro] = useState({ choix: null, reglages: null });
  if (reglages && (synchro.choix !== choix || synchro.reglages !== reglages)) {
    setSynchro({ choix, reglages });
    const base = choix === 'defaut' ? defaut : (reglages[choix]?.etapes || {});
    setBrouillon(Object.fromEntries(ETAPES_INSTALLATION.map((e) => [e.cle, [...(base[e.cle] || [])]])));
    setOblig({ ...((choix === 'defaut' ? reglages.defaut?.obligatoires : reglages[choix]?.obligatoires) || {}) });
    setChamps(copieChamps(choix === 'defaut' ? reglages.defaut?.champs : reglages[choix]?.champs));
    if (synchro.choix !== choix) setInfo('');
  }

  const reference = choix === 'defaut' ? defaut : (propre?.etapes || {});
  const obligReference = (choix === 'defaut' ? reglages?.defaut?.obligatoires : propre?.obligatoires) || {};
  const normOblig = (o) => JSON.stringify(ETAPES_INSTALLATION.map((e) => (o[e.cle] == null ? null : Boolean(o[e.cle]))));
  const champsReference = (choix === 'defaut' ? reglages?.defaut?.champs : propre?.champs) || {};
  const modifie = JSON.stringify(nettoyer(brouillon)) !== JSON.stringify(nettoyer(reference)) || normOblig(oblig) !== normOblig(obligReference)
    || JSON.stringify(nettoyerChamps(champs)) !== JSON.stringify(nettoyerChamps(champsReference));
  const champsEtape = champs[etape] || [];
  const changerChamps = (f) => setChamps((c) => ({ ...c, [etape]: f(c[etape] || []) }));
  const deplacerChamp = (i, sens) => changerChamps((l) => {
    const n = [...l];
    const j = i + sens;
    if (j < 0 || j >= n.length) return l;
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });
  // champs repris quand l'étape n'en a pas : ceux de la famille de l'équipement, sinon ceux par défaut
  const repriseChamps = (cle) => {
    const fam = estEq && equipement?.articleFamilleId != null ? reglages?.[String(equipement.articleFamilleId)] : null;
    if (fam?.champs?.[cle]?.length) return { champs: fam.champs[cle], source: t('famille {nom}', { nom: fam.nom || `#${fam.id}` }) };
    return { champs: reglages?.defaut?.champs?.[cle] || [], source: t('liste par défaut') };
  };
  // obligatoire hérité quand l'étape n'a pas de réglage à ce niveau : famille de l'équipement, sinon défaut
  const obligHerite = (cle) => {
    const fam = estEq && equipement?.articleFamilleId != null ? reglages?.[String(equipement.articleFamilleId)] : null;
    if (fam?.obligatoires?.[cle] != null) return fam.obligatoires[cle];
    return reglages?.defaut?.obligatoires?.[cle] !== false;
  };
  const points = brouillon[etape] || [];
  const changerPoints = (f) => setBrouillon((b) => ({ ...b, [etape]: f(b[etape] || []) }));
  const deplacer = (i, sens) => changerPoints((l) => {
    const n = [...l];
    const j = i + sens;
    if (j < 0 || j >= n.length) return l;
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });

  const enregistrer = async (etapes, obligatoires = oblig, champsAEnvoyer = champs) => {
    setOccupe(true);
    setErreur('');
    try {
      const propres = nettoyer(etapes);
      const o = Object.fromEntries(Object.entries(obligatoires).filter(([, v]) => v != null));
      const c = nettoyerChamps(champsAEnvoyer);
      const nbChamps = Object.values(c).reduce((n, l) => n + l.length, 0);
      await installationService.enregistrerChecklist(choix, nomCible, propres, o, c);
      setInfo(nbPoints(propres) > 0 || Object.keys(o).length > 0 || nbChamps > 0 ? t('Check-list enregistrée.') : t('Ce choix reprend maintenant la check-list du niveau au-dessus.'));
      charger();
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setOccupe(false);
    }
  };

  const arbre = useMemo(() => arbreFamilles(familles), [familles]);
  const [ouverts, setOuverts] = useState(() => new Set());
  const plier = basculerDansSet(setOuverts);
  const liste = lignesArbre(arbre, ouverts, filtre);
  const cliquerFamille = (f) => {
    if (!f.virtuel) setChoix(String(f.id));
    if (f.enfants.length > 0 && (f.virtuel || choix === String(f.id) || !ouverts.has(String(f.id)))) plier(f.id);
  };

  // équipements ayant une check-list propre, puis résultats de la recherche
  const eqReglees = Object.values(reglages || {}).filter((r) => r.type === 'EQUIPEMENT');
  const q = rechercheEq.trim().toLowerCase();
  const eqTrouves = q.length < 2 ? [] : equipements
    .filter((e) => !reglages?.[`eq-${e.id}`] && [e.designation, e.marque, e.modele, e.numPiece, e.codeBarre].filter(Boolean).join(' ').toLowerCase().includes(q))
    .slice(0, 8);
  const nomEq = (id, secours) => {
    const e = equipements.find((x) => x.id === id);
    return e ? [e.designation, e.modele].filter(Boolean).join(' · ') : secours || `#${id}`;
  };

  const ongletsEtapes = ETAPES_INSTALLATION.map((e) => ({
    cle: e.cle, label: (oblig[e.cle] ?? (choix === 'defaut' ? true : obligHerite(e.cle))) === false ? `${t(e.label)} · ${t('facultative')}` : t(e.label), icone: e.icone,
    n: (brouillon[e.cle] || []).filter((p) => p.trim()).length || null,
  }));
  const r = reprise(etape);

  return (
    <div className="ps-mc">
      {/* <h3 className="ps-carte-titre ps-mc-titre">
        <PackageCheck size={15} aria-hidden="true" /> {t('Check-lists des installations')}
      </h3> */}
      {erreur && <p className="ps-cp-erreur" role="alert">{erreur}</p>}
      {reglages === null ? (
        <p className="ps-mc-vide"><Loader2 size={15} className="ps-tourne" /> {t('Chargement…')}</p>
      ) : (
        <div className="ps-ck">
          <div className="ps-ck-familles">
            <input className="ps-cp-input" type="search" value={filtre} onChange={(e) => setFiltre(e.target.value)}
              placeholder={t('Rechercher une famille…')} aria-label={t('Rechercher une famille…')} />
            <ul>
              <li>
                <button type="button" className={`ps-ck-famille ${choix === 'defaut' ? 'is-actif' : ''}`} onClick={() => setChoix('defaut')}>
                  <strong>{t('Par défaut (toutes les familles)')}</strong>
                  <small>{t('{n} point(s)', { n: nbPoints(defaut) })}</small>
                </button>
              </li>
              {familles === null && <li className="ps-mc-vide"><Loader2 size={14} className="ps-tourne" /></li>}
              {liste.map(({ noeud: f, niveau, ouvert }) => {
                const c = reglages[String(f.id)];
                return (
                  <li key={f.id} className={niveau > 0 ? 'ps-ck-fils' : 'ps-ck-parent'} style={{ '--niveau': niveau }}>
                    <button type="button" className={`ps-ck-famille ${choix === String(f.id) ? 'is-actif' : ''}`}
                      onClick={() => cliquerFamille(f)} aria-expanded={f.enfants.length > 0 ? ouvert : undefined}>
                      <span className="ps-ck-famille-nom">
                        {f.enfants.length > 0
                          ? (ouvert ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />)
                          : niveau > 0 ? <span className="ps-ck-puce" aria-hidden="true" /> : null}
                        {f.nom || f.code || `#${f.id}`}
                      </span>
                      <small className={c ? 'is-propre' : ''}>
                        {f.virtuel ? t('{n} sous-famille(s)', { n: f.enfants.length }) : c ? t('{n} point(s)', { n: nbPoints(c.etapes) }) : t('par défaut')}
                      </small>
                    </button>
                  </li>
                );
              })}
            </ul>

            <span className="ps-ck-groupe">{t('Équipements')}</span>
            <input className="ps-cp-input" type="search" value={rechercheEq} onChange={(e) => setRechercheEq(e.target.value)}
              placeholder={t('Ajouter un équipement…')} aria-label={t('Ajouter un équipement…')} />
            {(eqTrouves.length > 0 || eqReglees.length > 0 || (estEq && !propre)) && (
              <ul>
                {estEq && !propre && (
                  <li><button type="button" className="ps-ck-famille is-actif"><span className="ps-ck-famille-nom">{nomCible}</span><small>{t('nouveau')}</small></button></li>
                )}
                {eqReglees.map((rg) => (
                  <li key={rg.cible}>
                    <button type="button" className={`ps-ck-famille ${choix === rg.cible ? 'is-actif' : ''}`} onClick={() => setChoix(rg.cible)}>
                      <span className="ps-ck-famille-nom">{nomEq(rg.id, rg.nom)}</span>
                      <small className="is-propre">{t('{n} point(s)', { n: nbPoints(rg.etapes) })}</small>
                    </button>
                  </li>
                ))}
                {eqTrouves.map((e) => (
                  <li key={e.id}>
                    <button type="button" className="ps-ck-famille" onClick={() => { setChoix(`eq-${e.id}`); setRechercheEq(''); }}>
                      <span className="ps-ck-famille-nom"><Plus size={13} aria-hidden="true" /> {[e.designation, e.modele].filter(Boolean).join(' · ')}</span>
                      <small>{e.numPiece || ''}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="ps-ck-edition">
            <h4>
              {choix === 'defaut' ? t('Check-list par défaut') : estEq ? t('Équipement {nom}', { nom: nomCible }) : t('Famille {nom}', { nom: nomCible })}
              {choix !== 'defaut' && !propre && <small>{t('Pas encore de liste propre : chaque étape reprend la liste du niveau au-dessus. Ajoutez des points pour en faire une propre.')}</small>}
            </h4>
            <Onglets actif={etape} onChanger={setEtape} ariaLabel={t('Étapes de l’installation')} onglets={ongletsEtapes} className="ps-onglets" />
            <div className="ps-ck-oblig">
              {etape === 'mise_en_service' ? (
                <span>{t('La mise en service est toujours obligatoire.')}</span>
              ) : choix === 'defaut' ? (
                <label className="ps-ck-oblig__case">
                  <input type="checkbox" checked={oblig[etape] !== false} onChange={(e) => setOblig((o) => ({ ...o, [etape]: e.target.checked }))} />
                  <span>{t('Étape obligatoire')}</span>
                  <small>{t('Décochée : l’étape peut être passée (sans objet) avec une raison.')}</small>
                </label>
              ) : (
                <label className="ps-ck-oblig__choix">
                  <span>{t('Étape obligatoire')}</span>
                  <select value={oblig[etape] == null ? '' : oblig[etape] ? 'oui' : 'non'}
                    onChange={(e) => setOblig((o) => ({ ...o, [etape]: e.target.value === '' ? null : e.target.value === 'oui' }))}>
                    <option value="">{t('Comme le niveau au-dessus ({v})', { v: obligHerite(etape) ? t('obligatoire') : t('facultative') })}</option>
                    <option value="oui">{t('Obligatoire')}</option>
                    <option value="non">{t('Facultative (peut être passée)')}</option>
                  </select>
                </label>
              )}
            </div>
            <section className="ps-ck-bloc">
            <header className="ps-ck-bloc__tete">
              <span>{t('Points à cocher')}</span>
              <small>{t('{n} / {max}', { n: points.filter((p) => p.trim()).length, max: MAX_POINTS })}</small>
            </header>
            {points.length === 0 && choix !== 'defaut' && (
              <div className="ps-ck-reprise">
                <span>{t('Étape vide : elle reprend la {source}.', { source: r.source })}</span>
                {r.points.length > 0 && <ul>{r.points.map((p) => <li key={p}>{t(p)}</li>)}</ul>}
                {r.points.length > 0 && (
                  <button type="button" className="ps-action" onClick={() => changerPoints(() => r.points.map((p) => t(p)))}>
                    <Plus size={14} /> {t('Copier ces points pour les modifier')}
                  </button>
                )}
              </div>
            )}
            <ol className="ps-ck-questions">
              {points.map((pt, i) => (
                <li key={i}>
                  <input className="ps-cp-input" value={pt} maxLength={250} aria-label={t('Point {n}', { n: i + 1 })}
                    onChange={(e) => changerPoints((l) => l.map((x, k) => (k === i ? e.target.value : x)))} />
                  <button type="button" className="ps-icone-btn" onClick={() => deplacer(i, -1)} disabled={i === 0} title={t('Monter')} aria-label={t('Monter')}><ArrowUp size={14} /></button>
                  <button type="button" className="ps-icone-btn" onClick={() => deplacer(i, 1)} disabled={i === points.length - 1} title={t('Descendre')} aria-label={t('Descendre')}><ArrowDown size={14} /></button>
                  <button type="button" className="ps-icone-btn" onClick={() => changerPoints((l) => l.filter((_, k) => k !== i))} title={t('Supprimer')} aria-label={t('Supprimer')}><Trash2 size={14} /></button>
                </li>
              ))}
            </ol>
            <button type="button" className="ps-action ps-ck-ajout" onClick={() => changerPoints((l) => [...l, ''])} disabled={points.length >= MAX_POINTS}>
              <Plus size={14} /> {t('Ajouter un point')}
            </button>
            </section>

            <section className="ps-ck-bloc">
            <header className="ps-ck-bloc__tete">
              <span>{t('Champs à remplir')}</span>
              <small>{t('{n} / {max}', { n: champsEtape.filter((c) => (c.label || '').trim()).length, max: MAX_CHAMPS })}</small>
            </header>
            {champsEtape.length === 0 && choix !== 'defaut' && (() => {
              const rc = repriseChamps(etape);
              return (
                <div className="ps-ck-reprise">
                  <span>{t('Aucun champ propre : l’étape reprend la {source}.', { source: rc.source })}</span>
                  {rc.champs.length > 0 && <ul>{rc.champs.map((c) => <li key={c.nom}>{t(c.label)}</li>)}</ul>}
                  {rc.champs.length > 0 && (
                    <button type="button" className="ps-action" onClick={() => changerChamps(() => rc.champs.map((c) => ({ ...c, label: t(c.label) })))}>
                      <Plus size={14} /> {t('Copier ces champs pour les modifier')}
                    </button>
                  )}
                </div>
              );
            })()}
            {champsEtape.length === 0 && choix === 'defaut' && <p className="ps-mc-vide">{t('Aucun champ à remplir pour cette étape.')}</p>}
            <ol className="ps-ck-questions">
              {champsEtape.map((c, i) => (
                <li key={i}>
                  <input className="ps-cp-input" value={c.label} maxLength={120} aria-label={t('Champ {n}', { n: i + 1 })}
                    placeholder={t('Libellé du champ')}
                    onChange={(e) => changerChamps((l) => l.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} />
                  <select className="ps-cp-input ps-ck-type" value={c.type || 'texte'} aria-label={t('Type du champ')}
                    onChange={(e) => changerChamps((l) => l.map((x, k) => (k === i ? { ...x, type: e.target.value } : x)))}>
                    {TYPES_CHAMP.map((ty) => <option key={ty.v} value={ty.v}>{t(ty.l)}</option>)}
                  </select>
                  <button type="button" className="ps-icone-btn" onClick={() => deplacerChamp(i, -1)} disabled={i === 0} title={t('Monter')} aria-label={t('Monter')}><ArrowUp size={14} /></button>
                  <button type="button" className="ps-icone-btn" onClick={() => deplacerChamp(i, 1)} disabled={i === champsEtape.length - 1} title={t('Descendre')} aria-label={t('Descendre')}><ArrowDown size={14} /></button>
                  <button type="button" className="ps-icone-btn" onClick={() => changerChamps((l) => l.filter((_, k) => k !== i))} title={t('Supprimer')} aria-label={t('Supprimer')}><Trash2 size={14} /></button>
                </li>
              ))}
            </ol>
            <button type="button" className="ps-action ps-ck-ajout" onClick={() => changerChamps((l) => [...l, { nom: '', label: '', type: 'texte' }])} disabled={champsEtape.length >= MAX_CHAMPS}>
              <Plus size={14} /> {t('Ajouter un champ')}
            </button>
            </section>

            <div className="ps-cp-barre ps-ck-pied">
              {choix !== 'defaut' && points.length > 0 && (
                <button type="button" className="ps-action" onClick={() => changerPoints(() => [])}>
                  <X size={14} /> {t('Vider l’étape (reprendre le niveau au-dessus)')}
                </button>
              )}
              <button type="button" className="ps-btn ps-btn--primary" disabled={occupe || !modifie} onClick={() => enregistrer(brouillon)}>
                {occupe ? <Loader2 size={15} className="ps-tourne" /> : <Save size={15} />} {t('Enregistrer')}
              </button>
              {choix !== 'defaut' && propre && (
                <button type="button" className="ps-action" disabled={occupe} onClick={() => enregistrer(vide(), {}, videChamps())}>
                  <Undo2 size={14} /> {t('Supprimer la liste propre')}
                </button>
              )}
              {choix === 'defaut' && (
                <button type="button" className="ps-action" disabled={occupe} onClick={() => enregistrer(vide(), {}, videChamps())}
                  title={t('Remet les points et les champs proposés à l’origine par la GMAO.')}>
                  <Undo2 size={14} /> {t('Revenir aux points d’origine')}
                </button>
              )}
              {info && <span className="ps-ck-info" role="status"><CheckCircle2 size={14} /> {info}</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

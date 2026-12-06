import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown, FlaskConical, Gauge, History, Loader2, Pencil, Plus, Save, Timer, Trash2, TrendingUp, Zap,
} from 'lucide-react';
import { Modale } from '../../commun';
import maintenanceConditionnelleService from '../../../services/maintenanceConditionnelleService';
import liaisonAgentService from '../../../services/liaisonAgentService';
import { t, locale } from '../../../i18n';
import { lireRequete, obtenirGammes } from '../../../store/referentiels';

export const MODES = [
  { value: 'SEUIL', icone: Gauge, label: 'Seuil', aide: 'La moyenne sur quelques heures dépasse une valeur (une pointe isolée ne compte pas).' },
  { value: 'TENDANCE', icone: TrendingUp, label: 'Tendance', aide: 'La valeur monte (ou baisse) chaque jour depuis plusieurs jours : une dérive lente.' },
  { value: 'COMPTEUR', icone: Timer, label: 'Compteur', aide: 'Tous les X (heures de fonctionnement, cycles…) depuis la dernière intervention.' },
];

export const ETATS_REGLE = {
  OK: { ton: 'ok', label: 'Normal' },
  ATTEINTE: { ton: 'attention', label: 'Condition atteinte' },
  BON_EN_COURS: { ton: 'action', label: 'Bon en cours' },
  DONNEES_INSUFFISANTES: { ton: 'neutre', label: 'Pas assez de mesures' },
  DESACTIVEE: { ton: 'neutre', label: 'Désactivée' },
};
const ETAT_INCONNU = { ton: 'info', label: 'Pas encore évaluée' };

const ETATS_DECLENCHEMENT = {
  EN_COURS: { ton: 'action', label: 'En cours' },
  EFFECTUE: { ton: 'ok', label: 'Effectué' },
  ANNULE: { ton: 'neutre', label: 'Annulé' },
};

const URGENCES = [
  { value: '', label: '— Non renseignée —' },
  { value: 1, label: 'Faible' },
  { value: 2, label: 'Moyenne' },
  { value: 3, label: 'Élevée' },
  { value: 4, label: 'Urgente' },
];
const TYPES_BON = [
  { value: 3, label: 'Préventif' },
  { value: 2, label: 'Correctif' },
  { value: 1, label: 'Curatif' },
  { value: 5, label: 'Autre' },
];
const FENETRES = [1, 2, 6, 12, 24, 48];

const vide = {
  libelle: '', liaisonId: '', mode: 'SEUIL', operateur: 'SUP', seuil: '', fenetreHeures: 6,
  joursAnalyse: 3, variationMin: '', valeurReference: '', urgenceBon: '', typeBon: 3, actif: true,
  sourceCompteur: 'APPAREIL', seuilMarche: '', gammeId: '',
};

const SOURCES_COMPTEUR = [
  { value: 'APPAREIL', label: 'Compteur de l’appareil' },
  { value: 'HEURES', label: 'Heures de marche' },
  { value: 'CYCLES', label: 'Cycles (arrêt → marche)' },
];
const uniteCompteur = (f, uniteSonde) => (f.mode !== 'COMPTEUR' || f.sourceCompteur === 'APPAREIL' || !f.sourceCompteur
  ? uniteSonde : f.sourceCompteur === 'CYCLES' ? t('cycle(s)') : 'h');

const nombre = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
export const fmt = (v, max = 2) => (v == null ? '—' : Number(v).toLocaleString(locale(), { maximumFractionDigits: max }));
const dateHeure = (iso) => (iso
  ? new Date(iso).toLocaleString(locale(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
  : '');
const NOMS_SONDES = { ZIGBEE: 'Zigbee', RS485: 'RS485', MQTT: 'MQTT', BACNET: 'BACnet', OPCUA: 'OPC UA' };
const nomSonde = (l) => `${l.libelle || l.type}${l.type ? ` (${NOMS_SONDES[l.type] || l.type})` : ''}`;
const uniteSonde = (l) => (l?.unite || (l?.type === 'ZIGBEE' ? '°C' : ''));

function phrase(f, unite) {
  const u = unite ? ` ${unite}` : '';
  if (f.mode === 'SEUIL') {
    if (f.seuil === '') return '';
    return t(f.operateur === 'INF'
      ? 'Un bon sera créé si la moyenne sur {h} h passe sous {v}.'
      : 'Un bon sera créé si la moyenne sur {h} h dépasse {v}.', { h: f.fenetreHeures, v: `${fmt(f.seuil)}${u}` });
  }
  if (f.mode === 'TENDANCE') {
    const base = t(f.operateur === 'INF'
      ? 'Un bon sera créé si la moyenne journalière baisse {j} jours de suite'
      : 'Un bon sera créé si la moyenne journalière monte {j} jours de suite', { j: f.joursAnalyse || 3 });
    return nombre(f.variationMin) > 0 ? `${base} ${t('d’au moins {v} au total.', { v: `${fmt(f.variationMin)}${u}` })}` : `${base}.`;
  }
  if (f.seuil === '') return '';
  if (f.sourceCompteur === 'HEURES') {
    return t('Un bon sera créé toutes les {v} de marche depuis la dernière intervention.', { v: `${fmt(f.seuil)}${u}` });
  }
  return t('Un bon sera créé toutes les {v} depuis la dernière intervention.', { v: `${fmt(f.seuil)}${u}` });
}

export default function EquipementMaintenanceConditionnelle({ equipementId, Bloc, Pastille }) {
  const navigate = useNavigate();
  const [regles, setRegles] = useState([]);
  const [sondes, setSondes] = useState([]);
  const [historique, setHistorique] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [form, setForm] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const [aSupprimer, setASupprimer] = useState(null);
  const [tests, setTests] = useState({});
  const [voirHistorique, setVoirHistorique] = useState(false);
  const [gammes, setGammes] = useState([]);
  useEffect(() => {
    obtenirGammes().then((l) => setGammes((l || []).filter((g) => g.statut === 'VALIDEE'))).catch(() => setGammes([]));
  }, []);

  const charger = () => {
    setChargement(true);
    Promise.all([
      lireRequete('reglesConditionnelles', { equipementId: equipementId }).catch(() => []),
      liaisonAgentService.parEquipement(equipementId).catch(() => []),
      maintenanceConditionnelleService.declenchements(equipementId).catch(() => []),
    ]).then(([r, l, h]) => {
      setRegles(r);
      setSondes(l.filter((x) => Object.keys(NOMS_SONDES).includes(x.type)));
      setHistorique(h);
    }).finally(() => setChargement(false));
  };
  useEffect(charger, [equipementId]);

  const sondeChoisie = useMemo(() => sondes.find((s) => String(s.id) === String(form?.liaisonId)), [sondes, form?.liaisonId]);
  const uniteDeLaSonde = uniteSonde(sondeChoisie);
  const unite = form ? uniteCompteur(form, uniteDeLaSonde) : uniteDeLaSonde;
  const compteurCalcule = form?.mode === 'COMPTEUR' && form.sourceCompteur && form.sourceCompteur !== 'APPAREIL';

  const ouvrir = (r) => {
    setErreur('');
    if (!r) {
      setForm({ ...vide, liaisonId: sondes.length === 1 ? sondes[0].id : '' });
      return;
    }
    setForm({
      ...vide,
      ...Object.fromEntries(Object.entries(r).filter(([, v]) => v != null)),
      seuil: r.seuil ?? '', variationMin: r.variationMin ?? '', valeurReference: r.valeurReference ?? '',
      urgenceBon: r.urgenceBon ?? '', typeBon: r.typeBon ?? 3,
      fenetreHeures: r.fenetreHeures ?? 6, joursAnalyse: r.joursAnalyse ?? 3,
      sourceCompteur: r.sourceCompteur || 'APPAREIL', seuilMarche: r.seuilMarche ?? '', gammeId: r.gammeId ?? '',
    });
  };
  const maj = (champ, valeur) => setForm((f) => ({ ...f, [champ]: valeur }));

  const enregistrer = async (e) => {
    e.preventDefault();
    setEnvoi(true);
    setErreur('');
    const f = form;
    try {
      await maintenanceConditionnelleService.enregistrer({
        id: f.id, libelle: f.libelle, liaisonId: nombre(f.liaisonId), mode: f.mode, operateur: f.operateur,
        seuil: nombre(f.seuil), fenetreHeures: nombre(f.fenetreHeures), joursAnalyse: nombre(f.joursAnalyse),
        variationMin: nombre(f.variationMin), valeurReference: nombre(f.valeurReference),
        urgenceBon: nombre(f.urgenceBon), typeBon: nombre(f.typeBon), actif: f.actif,
        sourceCompteur: f.mode === 'COMPTEUR' ? f.sourceCompteur : null,
        seuilMarche: f.mode === 'COMPTEUR' && f.sourceCompteur !== 'APPAREIL' ? nombre(f.seuilMarche) : null,
        gammeId: f.mode === 'COMPTEUR' ? nombre(f.gammeId) : null,
      });
      setForm(null);
      charger();
    } catch (err) {
      setErreur(err?.response?.data?.message || t('Enregistrement impossible.'));
    } finally {
      setEnvoi(false);
    }
  };

  const supprimer = async (r) => {
    try {
      const res = await maintenanceConditionnelleService.supprimer(r.id);
      setASupprimer(null);
      if (res && res.supprimee === false) setErreur(t('Cette règle a déjà créé des bons : elle a été désactivée pour garder son historique.'));
      charger();
    } catch {
      setErreur(t('Suppression impossible.'));
    }
  };

  const tester = async (r) => {
    setTests((x) => ({ ...x, [r.id]: { enCours: true } }));
    try {
      const resultat = await maintenanceConditionnelleService.tester(r.id);
      setTests((x) => ({ ...x, [r.id]: { resultat } }));
    } catch {
      setTests((x) => ({ ...x, [r.id]: { resultat: { etat: 'DONNEES_INSUFFISANTES', message: t('Test impossible.') } } }));
    }
  };

  const evaluer = async (r) => {
    setTests((x) => ({ ...x, [r.id]: { enCours: true } }));
    try {
      const resultat = await maintenanceConditionnelleService.evaluer(r.id);
      setTests((x) => ({ ...x, [r.id]: { resultat } }));
      charger();
    } catch (err) {
      setTests((x) => ({ ...x, [r.id]: { resultat: { etat: 'DONNEES_INSUFFISANTES', message: err?.response?.data?.message || t('Évaluation impossible.') } } }));
    }
  };

  const champ = (libelle, contenu) => (
    <label>
      {libelle}
      {contenu}
    </label>
  );
  const fermerFormulaire = () => { if (!envoi) { setForm(null); setErreur(''); } };

  const avecUnite = (input) => (unite ? <span className="eq-mc-unite">{input}<span>{unite}</span></span> : input);

  const formulaire = form && (
    <form id="mc-formulaire" className="eq-doc-form eq-mc-form" onSubmit={enregistrer} noValidate>
      <div className="eq-cnx-ligne">
        {champ(`${t('Nom de la règle')} *`, (
          <input value={form.libelle} onChange={(e) => maj('libelle', e.target.value)} placeholder={t('Ex. surchauffe moteur, vidange compresseur…')} />
        ))}
        {champ(`${t('Sonde')} *`, (
          <select value={form.liaisonId} onChange={(e) => maj('liaisonId', e.target.value)}>
            <option value="">{sondes.length ? t('— Choisir —') : t('Aucune sonde de mesure sur cet équipement')}</option>
            {sondes.map((s) => (
              <option key={s.id} value={s.id}>
                {nomSonde(s)}{s.derniereValeur != null ? ` — ${fmt(s.derniereValeur)} ${uniteSonde(s)}` : ''}
              </option>
            ))}
          </select>
        ))}
      </div>

      <div className="eq-mc-modes" role="radiogroup" aria-label={t('Type de règle')}>
        {MODES.map((m) => {
          const Icone = m.icone;
          return (
            <button key={m.value} type="button" role="radio" aria-checked={form.mode === m.value}
              className={`eq-mc-mode ${form.mode === m.value ? 'is-actif' : ''}`} onClick={() => maj('mode', m.value)}>
              <Icone size={18} aria-hidden="true" />
              <strong>{t(m.label)}</strong>
            </button>
          );
        })}
      </div>

      {form.mode === 'SEUIL' && (
        <div className="eq-lia-grille">
          {champ(t('Quand la moyenne est'), (
            <select value={form.operateur} onChange={(e) => maj('operateur', e.target.value)}>
              <option value="SUP">{t('au-dessus de')}</option>
              <option value="INF">{t('en dessous de')}</option>
            </select>
          ))}
          {champ(`${t('Seuil')} *`, avecUnite(<input type="number" step="any" value={form.seuil} onChange={(e) => maj('seuil', e.target.value)} />))}
          {champ(t('Moyenne calculée sur'), (
            <select value={form.fenetreHeures} onChange={(e) => maj('fenetreHeures', e.target.value)}>
              {FENETRES.map((h) => <option key={h} value={h}>{t('{n} h', { n: h })}</option>)}
            </select>
          ))}
        </div>
      )}

      {form.mode === 'TENDANCE' && (
        <div className="eq-lia-grille">
          {champ(t('Sens'), (
            <select value={form.operateur} onChange={(e) => maj('operateur', e.target.value)}>
              <option value="SUP">{t('La valeur monte')}</option>
              <option value="INF">{t('La valeur baisse')}</option>
            </select>
          ))}
          {champ(t('Jours de suite'), <input type="number" min="1" max="30" value={form.joursAnalyse} onChange={(e) => maj('joursAnalyse', e.target.value)} />)}
          {champ(t('Variation minimum au total'), avecUnite(<input type="number" step="any" min="0" value={form.variationMin} onChange={(e) => maj('variationMin', e.target.value)} placeholder="0" />))}
        </div>
      )}

      {form.mode === 'COMPTEUR' && (<>
        <div className="eq-lia-grille eq-mc-grille-2">
          {champ(t('Source du compteur'), (
            <select value={form.sourceCompteur} onChange={(e) => maj('sourceCompteur', e.target.value)}>
              {SOURCES_COMPTEUR.map((x) => <option key={x.value} value={x.value}>{t(x.label)}</option>)}
            </select>
          ))}
          {compteurCalcule
            ? champ(`${t('En marche au-dessus de')} *`, (uniteDeLaSonde
              ? <span className="eq-mc-unite"><input type="number" step="any" value={form.seuilMarche} onChange={(e) => maj('seuilMarche', e.target.value)} /><span>{uniteDeLaSonde}</span></span>
              : <input type="number" step="any" value={form.seuilMarche} onChange={(e) => maj('seuilMarche', e.target.value)} />))
            : champ(t('Valeur au dernier entretien'), avecUnite(
              <input type="number" step="any" value={form.valeurReference} onChange={(e) => maj('valeurReference', e.target.value)}
                placeholder={sondeChoisie?.derniereValeur != null ? fmt(sondeChoisie.derniereValeur) : ''} />,
            ))}
        </div>
        <div className="eq-lia-grille eq-mc-grille-2">
          {champ(`${t('Intervalle')} *`, avecUnite(<input type="number" step="any" min="0" value={form.seuil} onChange={(e) => maj('seuil', e.target.value)} placeholder="500" />))}
          {champ(t('Gamme du bon'), (
            <select value={form.gammeId} onChange={(e) => maj('gammeId', e.target.value)}>
              <option value="">{t('— Aucune —')}</option>
              {gammes.map((g) => <option key={g.id} value={g.id}>{`${g.code} · ${g.libelle}`}</option>)}
            </select>
          ))}
        </div>
      </>)}

      {phrase(form, unite) && <p className="eq-mc-phrase"><Zap size={15} aria-hidden="true" /> {phrase(form, unite)}</p>}

      <div className="eq-lia-grille eq-mc-grille-2">
        {champ(t('Type du bon créé'), (
          <select value={form.typeBon} onChange={(e) => maj('typeBon', e.target.value)}>
            {TYPES_BON.map((x) => <option key={x.value} value={x.value}>{t(x.label)}</option>)}
          </select>
        ))}
        {champ(t('Urgence du bon'), (
          <select value={form.urgenceBon} onChange={(e) => maj('urgenceBon', e.target.value)}>
            {URGENCES.map((x) => <option key={x.value} value={x.value}>{t(x.label)}</option>)}
          </select>
        ))}
      </div>
      <label className="eq-cnx-case">
        <input type="checkbox" checked={form.actif !== false} onChange={(e) => maj('actif', e.target.checked)} />
        {t('Règle active (vérifiée automatiquement)')}
      </label>

      {erreur && <p className="eq-erreur" role="alert">{erreur}</p>}
    </form>
  );

  const fenetre = (
    <Modale
      ouvert={Boolean(form)}
      onFermer={fermerFormulaire}
      icone={Gauge}
      surtitre={t('Maintenance conditionnelle')}
      titre={form?.id ? t('Modifier la règle') : t('Nouvelle règle')}
      taille="lg"
      className="eq-theme eq-mc-modale"
      pied={(
        <>
          <button type="button" className="cm-btn" onClick={fermerFormulaire}>{t('Annuler')}</button>
          <button type="submit" form="mc-formulaire" className="cm-btn cm-btn--principal" disabled={envoi}>
            {envoi ? <Loader2 size={16} className="cf-tourne" /> : <Save size={16} />} {t('Enregistrer')}
          </button>
        </>
      )}
    >
      {formulaire}
    </Modale>
  );

  const resultatTest = (r) => {
    const test = tests[r.id];
    if (!test) return null;
    if (test.enCours) return <p className="eq-mc-test"><Loader2 size={14} className="eq-tourne" /> {t('Calcul…')}</p>;
    const res = test.resultat;
    const e = ETATS_REGLE[res.etat] || ETAT_INCONNU;
    return (
      <div className={`eq-mc-test eq-ton--${e.ton}`} role="status">
        <Pastille ton={e.ton}>{t(e.label)}</Pastille>
        <span dir="auto">{res.message}</span>
        {res.etat === 'ATTEINTE' && !res.bonId && (
          <button type="button" className="eq-lien" onClick={() => evaluer(r)}>{t('Créer le bon maintenant')}</button>
        )}
        {res.bonId && (
          <button type="button" className="eq-lien" onClick={() => navigate(`/bons-maintenance?id=${res.bonId}`)}>
            {t('Ouvrir le bon n° {n}', { n: res.bonNum })}
          </button>
        )}
      </div>
    );
  };

  const liste = (
    <ul className="eq-lia-liste eq-mc-liste">
      {regles.map((r) => {
        const e = ETATS_REGLE[r.dernierEtat] || ETAT_INCONNU;
        const pct = r.progression != null ? Math.min(100, Math.round(r.progression * 100)) : null;
        const ecart = r.derniereValeur != null && r.valeurReference != null ? r.derniereValeur - r.valeurReference : null;
        return (
          <li key={r.id} className={`eq-ton--${e.ton}`}>
            <div className="eq-lia-tete">
              <strong>{r.libelle}</strong>
              <Pastille ton={e.ton}>{t(e.label)}</Pastille>
            </div>
            <span className="eq-lia-detail">
              {[t(MODES.find((m) => m.value === r.mode)?.label || r.mode), r.resume, r.liaisonLibelle || r.liaisonType].filter(Boolean).join(' · ')}
            </span>
            {r.mode === 'COMPTEUR' && pct != null && (
              <div className="eq-mc-jauge" role="img" aria-label={t('{p} % de l’intervalle', { p: pct })}>
                <span className="eq-mc-jauge__piste"><span style={{ width: `${pct}%` }} data-plein={pct >= 100 ? '1' : undefined} /></span>
                <span className="eq-mc-jauge__txt" dir="ltr">{fmt(ecart, 1)} / {fmt(r.seuil)} {r.unite} · {pct} %</span>
              </div>
            )}
            {r.dernierMessage && (
              <span className="eq-lia-etat" dir="auto">{r.dernierMessage}{r.derniereEvaluation ? ` · ${dateHeure(r.derniereEvaluation)}` : ''}</span>
            )}
            {r.bonEnCoursId && (
              <button type="button" className="eq-lien eq-mc-bon" onClick={() => navigate(`/bons-maintenance?id=${r.bonEnCoursId}`)}>
                {t('Ouvrir le bon n° {n}', { n: r.bonEnCoursNum })}
              </button>
            )}
            {resultatTest(r)}
            <div className="eq-lia-actions">
              {aSupprimer === r.id ? (
                <span className="eq-doc-confirmer">
                  <button type="button" className="eq-lien eq-lien--alerte" onClick={() => supprimer(r)}>{t('Supprimer')}</button>
                  <button type="button" className="eq-lien" onClick={() => setASupprimer(null)}>{t('Annuler')}</button>
                </span>
              ) : (
                <>
                  <button type="button" className="eq-lien" onClick={() => tester(r)} disabled={r.actif === false}>
                    <FlaskConical size={14} /> {t('Tester')}
                  </button>
                  <button type="button" className="eq-lien" onClick={() => ouvrir(r)}><Pencil size={14} /> {t('Modifier')}</button>
                  <button type="button" className="eq-ico" onClick={() => setASupprimer(r.id)} aria-label={t('Supprimer la règle')} title={t('Supprimer la règle')}><Trash2 size={15} /></button>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <Bloc
      titre={t('Maintenance conditionnelle')}
      icone={Gauge}
      action={!chargement && (
        <button type="button" className="eq-lien" onClick={() => ouvrir(null)}>
          <Plus size={15} /> {t('Ajouter')}
        </button>
      )}
    >
      {chargement ? (
        <p className="eq-vide-texte"><Loader2 size={15} className="eq-tourne" /> {t('Chargement…')}</p>
      ) : regles.length === 0 ? (
        <p className="eq-vide-texte">{t('Aucune règle de maintenance conditionnelle.')}</p>
      ) : liste}

      {historique.length > 0 && (
        <div className="eq-mc-historique">
          <button type="button" className="eq-lien" onClick={() => setVoirHistorique((v) => !v)} aria-expanded={voirHistorique}>
            <History size={14} /> {t('Bons créés par ces règles ({n})', { n: historique.length })}
            <ChevronDown size={14} className={voirHistorique ? 'eq-mc-tourne' : ''} />
          </button>
          {voirHistorique && (
            <ul>
              {historique.map((d) => {
                const e = ETATS_DECLENCHEMENT[d.etat] || ETATS_DECLENCHEMENT.EN_COURS;
                return (
                  <li key={d.id}>
                    <span className="eq-mc-historique__tete">
                      <span>{dateHeure(d.dateDeclenchement)}</span>
                      <strong>{d.regleLibelle}</strong>
                      <Pastille ton={e.ton}>{t(e.label)}</Pastille>
                      {d.bonMaintenanceId && (
                        <button type="button" className="eq-lien" onClick={() => navigate(`/bons-maintenance?id=${d.bonMaintenanceId}`)}>
                          {t('Bon n° {n}', { n: d.bonMaintenanceNum })}
                        </button>
                      )}
                    </span>
                    {d.explication && <span className="eq-mc-historique__txt" dir="auto">{d.explication}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      {erreur && !form && <p className="eq-erreur" role="alert">{erreur}</p>}
      {fenetre}
    </Bloc>
  );
}

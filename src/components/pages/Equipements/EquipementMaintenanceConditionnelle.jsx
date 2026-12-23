import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle, ArrowLeft, ArrowRight, CalendarClock, ChevronDown, ClipboardList, FlaskConical, Gauge, History, Link2, Loader2, Pencil, Plus, Radio,
  Save, Timer, Trash2, TrendingUp, Zap,
} from 'lucide-react';
import { Modale } from '../../commun';
import maintenanceConditionnelleService from '../../../services/maintenanceConditionnelleService';
import liaisonAgentService from '../../../services/liaisonAgentService';
import { t, locale } from '../../../i18n';
import { lireRequete, obtenirGammes, obtenirReferentiel } from '../../../store/referentiels';

export const MODES = [
  { value: 'SEUIL', icone: Gauge, label: 'Seuil', aide: 'La moyenne sur quelques heures dépasse une valeur (une pointe isolée ne compte pas).' },
  { value: 'TENDANCE', icone: TrendingUp, label: 'Tendance', aide: 'La valeur monte (ou baisse) chaque jour depuis plusieurs jours : une dérive lente.' },
  { value: 'COMPTEUR', icone: Timer, label: 'Compteur', aide: 'Tous les X (heures de fonctionnement, cycles…) depuis la dernière intervention.' },
];

export const ETATS_REGLE = {
  OK: { ton: 'ok', label: 'Normal' },
  ATTEINTE: { ton: 'attention', label: 'Condition atteinte' },
  BON_EN_COURS: { ton: 'action', label: 'Bon en cours' },
  DEMANDE_EN_ATTENTE: { ton: 'attention', label: 'Demande à valider' },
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
  sourceCompteur: 'APPAREIL', seuilMarche: '', gammeId: '', delaiMaxJours: '',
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
const dateJour = (iso) => (iso
  ? new Date(iso).toLocaleDateString(locale(), { day: '2-digit', month: 'short', year: 'numeric' })
  : '');
// vert sous 80 %, orange de 80 à 100 %, rouge à partir de 100 %
const niveau = (p) => (p == null ? 'vert' : p >= 1 ? 'rouge' : p >= 0.8 ? 'orange' : 'vert');
const ETATS_A_EXPLIQUER = ['DONNEES_INSUFFISANTES', 'ATTEINTE'];
// sections du formulaire, comme les autres formulaires de la GMAO
const SECTIONS_FORM = [
  { cle: 'regle', icone: Radio, label: 'Règle', description: 'Ce qui est surveillé et la façon de le surveiller.' },
  { cle: 'condition', icone: Gauge, label: 'Condition', description: 'Le moment où le bon doit être créé.' },
  { cle: 'bon', icone: ClipboardList, label: 'Bon créé', description: 'Le bon de maintenance ouvert automatiquement.' },
];
const SECTION_DU_CHAMP = { libelle: 'regle', liaisonId: 'regle', seuil: 'condition', seuilMarche: 'condition', delaiMaxJours: 'condition' };
const NOMS_SONDES = { ZIGBEE: 'Zigbee', RS485: 'RS485', MQTT: 'MQTT', BACNET: 'BACnet', OPCUA: 'OPC UA', SNMP: 'SNMP' };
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
  const calendrier = nombre(f.delaiMaxJours) > 0
    ? ` ${t('Ou au plus tard tous les {j} jours, même si le compteur n’est pas atteint.', { j: nombre(f.delaiMaxJours) })}` : '';
  if (f.sourceCompteur === 'HEURES') {
    return t('Un bon sera créé toutes les {v} de marche depuis la dernière intervention.', { v: `${fmt(f.seuil)}${u}` }) + calendrier;
  }
  return t('Un bon sera créé toutes les {v} depuis la dernière intervention.', { v: `${fmt(f.seuil)}${u}` }) + calendrier;
}

export default function EquipementMaintenanceConditionnelle({ equipementId, Bloc, Pastille }) {
  const navigate = useNavigate();
  const [regles, setRegles] = useState([]);
  const [sondes, setSondes] = useState([]);
  const [historique, setHistorique] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [form, setForm] = useState(null);
  const [section, setSection] = useState('regle');
  const [etapeMax, setEtapeMax] = useState(0);
  const [erreurs, setErreurs] = useState({});
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const [aSupprimer, setASupprimer] = useState(null);
  const [tests, setTests] = useState({});
  const [voirHistorique, setVoirHistorique] = useState(false);
  const [gammes, setGammes] = useState([]);
  // Paramètres › Planification : une règle atteinte crée d'abord une réclamation à valider (par défaut)
  const [demandeAValider, setDemandeAValider] = useState(true);
  useEffect(() => {
    obtenirReferentiel('parametres')
      .then((params) => {
        // Paramètres › Détection automatique des réclamations : « À valider » ou « Bon direct »
        const p = (params || []).find((x) => x.cle === 'detection.conditionnelle.mode');
        setDemandeAValider(!p || String(p.valeur) !== 'BON_DIRECT');
      })
      .catch(() => setDemandeAValider(true));
  }, []);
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
    setErreurs({});
    setSection('regle');
    setEtapeMax(r ? SECTIONS_FORM.length - 1 : 0);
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
      delaiMaxJours: r.delaiMaxJours ?? '',
    });
  };
  const maj = (champ, valeur) => {
    setForm((f) => ({ ...f, [champ]: valeur }));
    setErreurs((x) => (x[champ] ? { ...x, [champ]: undefined } : x));
  };

  const verifier = (f) => {
    const e = {};
    if (!f.libelle.trim()) e.libelle = t('Donnez un nom à la règle.');
    if (!f.liaisonId) e.liaisonId = t('Choisissez la sonde à surveiller.');
    if ((f.mode === 'SEUIL' || f.mode === 'COMPTEUR') && nombre(f.seuil) == null) {
      e.seuil = f.mode === 'SEUIL' ? t('Indiquez le seuil.') : t('Indiquez l’intervalle du compteur.');
    }
    if (f.mode === 'COMPTEUR' && f.sourceCompteur !== 'APPAREIL' && nombre(f.seuilMarche) == null) {
      e.seuilMarche = t('Indiquez la valeur à partir de laquelle l’appareil est en marche.');
    }
    const d = nombre(f.delaiMaxJours);
    if (f.mode === 'COMPTEUR' && d != null && (d < 1 || d > 3650)) e.delaiMaxJours = t('Entre 1 et 3650 jours.');
    return e;
  };

  const enregistrer = async (e) => {
    e?.preventDefault?.();
    if (!form.id && indexSection < SECTIONS_FORM.length - 1) { suivant(); return; }
    const f = form;
    const trouvees = verifier(f);
    const premier = Object.keys(trouvees)[0];
    if (premier) {
      setErreurs(trouvees);
      setSection(SECTION_DU_CHAMP[premier] || 'regle');
      setErreur(t('Corrigez les champs signalés.'));
      return;
    }
    setEnvoi(true);
    setErreur('');
    try {
      await maintenanceConditionnelleService.enregistrer({
        id: f.id, libelle: f.libelle, liaisonId: nombre(f.liaisonId), mode: f.mode, operateur: f.operateur,
        seuil: nombre(f.seuil), fenetreHeures: nombre(f.fenetreHeures), joursAnalyse: nombre(f.joursAnalyse),
        variationMin: nombre(f.variationMin), valeurReference: nombre(f.valeurReference),
        urgenceBon: nombre(f.urgenceBon), typeBon: nombre(f.typeBon), actif: f.actif,
        sourceCompteur: f.mode === 'COMPTEUR' ? f.sourceCompteur : null,
        seuilMarche: f.mode === 'COMPTEUR' && f.sourceCompteur !== 'APPAREIL' ? nombre(f.seuilMarche) : null,
        gammeId: f.mode === 'COMPTEUR' ? nombre(f.gammeId) : null,
        delaiMaxJours: f.mode === 'COMPTEUR' ? nombre(f.delaiMaxJours) : null,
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
      // l'état et la date d'évaluation de la règle sont enregistrés : on les relit
      charger();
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

  const champ = (nom, libelle, contenu, { requis = false, aide = '', pleine = false } = {}) => (
    <div className={`cf-champ ${pleine ? 'cf-champ--pleine' : ''} ${erreurs[nom] ? 'a-erreur' : ''}`}>
      <label htmlFor={`mc-${nom}`} className="cf-label">
        {libelle}{requis && <span className="cf-requis" aria-hidden="true">*</span>}
      </label>
      {contenu}
      {(erreurs[nom] || aide) && <p className={erreurs[nom] ? 'cf-erreur' : 'cf-aide'}>{erreurs[nom] || aide}</p>}
    </div>
  );
  const fermerFormulaire = () => { if (!envoi) { setForm(null); setErreur(''); setErreurs({}); } };
  const versLiaisons = () => {
    fermerFormulaire();
    const titre = t('Liaison avec l’agent');
    const bloc = [...document.querySelectorAll('section.eq-bloc')].find((b) => b.querySelector('h2')?.textContent?.includes(titre));
    bloc?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const avecUnite = (input) => (unite ? <span className="eq-mc-unite">{input}<span>{unite}</span></span> : input);
  const sansSonde = !chargement && sondes.length === 0;
  const sectionCourante = SECTIONS_FORM.find((x) => x.cle === section) || SECTIONS_FORM[0];
  const indexSection = SECTIONS_FORM.indexOf(sectionCourante);

  const formulaire = form && (
    <form id="mc-formulaire" onSubmit={enregistrer} noValidate>
      <div className="cm-section-tete">
        <h3>{t(sectionCourante.label)}</h3>
        <p>{t(sectionCourante.description)}</p>
      </div>
      {erreur && <p className="cm-alerte" role="alert"><AlertCircle size={16} aria-hidden="true" /> {erreur}</p>}

      {section === 'regle' && (<>
        {sansSonde && (
          <div className="eq-mc-sans-sonde" role="note">
            <Radio size={18} aria-hidden="true" />
            <div>
              <strong>{t('Cet équipement n’a pas encore de sonde de mesure.')}</strong>
              <p>{t('Une règle surveille les valeurs envoyées par une liaison de l’agent (RS485, Zigbee, MQTT, BACnet ou OPC UA). Ajoutez d’abord une liaison dans le bloc « Liaison avec l’agent ».')}</p>
              <button type="button" className="cm-btn" onClick={versLiaisons}><Link2 size={15} /> {t('Aller à « Liaison avec l’agent »')}</button>
            </div>
          </div>
        )}
        <div className="cf-grille">
          {champ('libelle', t('Nom de la règle'), (
            <input id="mc-libelle" value={form.libelle} onChange={(e) => maj('libelle', e.target.value)} placeholder={t('Ex. surchauffe moteur, vidange compresseur…')} />
          ), { requis: true })}
          {champ('liaisonId', t('Sonde (mesure surveillée)'), (
            <select id="mc-liaisonId" value={form.liaisonId} onChange={(e) => maj('liaisonId', e.target.value)} disabled={sansSonde}>
              <option value="">{sondes.length ? t('— Choisir —') : t('Aucune sonde sur cet équipement')}</option>
              {sondes.map((s) => (
                <option key={s.id} value={s.id}>
                  {nomSonde(s)}{s.derniereValeur != null ? ` — ${fmt(s.derniereValeur)} ${uniteSonde(s)}` : ''}
                </option>
              ))}
            </select>
          ), { requis: true, aide: t('Le capteur ou le compteur dont les valeurs sont lues par l’agent.') })}
          <div className="cf-champ cf-champ--pleine">
            <span className="cf-label">{t('Type de règle')}</span>
            <div className="eq-mc-modes" role="radiogroup" aria-label={t('Type de règle')}>
              {MODES.map((m) => {
                const Icone = m.icone;
                return (
                  <button key={m.value} type="button" role="radio" aria-checked={form.mode === m.value}
                    className={`eq-mc-mode ${form.mode === m.value ? 'is-actif' : ''}`} onClick={() => maj('mode', m.value)}>
                    <Icone size={18} aria-hidden="true" />
                    <strong>{t(m.label)}</strong>
                    <span>{t(m.aide)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </>)}

      {section === 'condition' && (<>
        <div className="cf-grille">
          {form.mode === 'SEUIL' && (<>
            {champ('operateur', t('Quand la moyenne est'), (
              <select id="mc-operateur" value={form.operateur} onChange={(e) => maj('operateur', e.target.value)}>
                <option value="SUP">{t('au-dessus de')}</option>
                <option value="INF">{t('en dessous de')}</option>
              </select>
            ))}
            {champ('seuil', t('Seuil'), avecUnite(<input id="mc-seuil" type="number" step="any" value={form.seuil} onChange={(e) => maj('seuil', e.target.value)} />), { requis: true })}
            {champ('fenetreHeures', t('Moyenne calculée sur'), (
              <select id="mc-fenetreHeures" value={form.fenetreHeures} onChange={(e) => maj('fenetreHeures', e.target.value)}>
                {FENETRES.map((h) => <option key={h} value={h}>{t('{n} h', { n: h })}</option>)}
              </select>
            ), { aide: t('Une pointe isolée ne déclenche rien : seule la moyenne compte.') })}
          </>)}

          {form.mode === 'TENDANCE' && (<>
            {champ('operateur', t('Sens'), (
              <select id="mc-operateur" value={form.operateur} onChange={(e) => maj('operateur', e.target.value)}>
                <option value="SUP">{t('La valeur monte')}</option>
                <option value="INF">{t('La valeur baisse')}</option>
              </select>
            ))}
            {champ('joursAnalyse', t('Jours de suite'), <input id="mc-joursAnalyse" type="number" min="1" max="30" value={form.joursAnalyse} onChange={(e) => maj('joursAnalyse', e.target.value)} />)}
            {champ('variationMin', t('Variation minimum au total'), avecUnite(<input id="mc-variationMin" type="number" step="any" min="0" value={form.variationMin} onChange={(e) => maj('variationMin', e.target.value)} placeholder="0" />))}
          </>)}

          {form.mode === 'COMPTEUR' && (<>
            {champ('sourceCompteur', t('Source du compteur'), (
              <select id="mc-sourceCompteur" value={form.sourceCompteur} onChange={(e) => maj('sourceCompteur', e.target.value)}>
                {SOURCES_COMPTEUR.map((x) => <option key={x.value} value={x.value}>{t(x.label)}</option>)}
              </select>
            ))}
            {compteurCalcule
              ? champ('seuilMarche', t('En marche au-dessus de'), (uniteDeLaSonde
                ? <span className="eq-mc-unite"><input id="mc-seuilMarche" type="number" step="any" value={form.seuilMarche} onChange={(e) => maj('seuilMarche', e.target.value)} /><span>{uniteDeLaSonde}</span></span>
                : <input id="mc-seuilMarche" type="number" step="any" value={form.seuilMarche} onChange={(e) => maj('seuilMarche', e.target.value)} />), { requis: true })
              : champ('valeurReference', t('Valeur au dernier entretien'), avecUnite(
                <input id="mc-valeurReference" type="number" step="any" value={form.valeurReference} onChange={(e) => maj('valeurReference', e.target.value)}
                  placeholder={sondeChoisie?.derniereValeur != null ? fmt(sondeChoisie.derniereValeur) : ''} />,
              ), { aide: t('Vide : la valeur actuelle du compteur sert de départ.') })}
            {champ('seuil', t('Intervalle'), avecUnite(<input id="mc-seuil" type="number" step="any" min="0" value={form.seuil} onChange={(e) => maj('seuil', e.target.value)} placeholder="500" />), { requis: true })}
            {champ('delaiMaxJours', t('Ou au plus tard tous les'), (
              <span className="eq-mc-unite">
                <input id="mc-delaiMaxJours" type="number" min="1" max="3650" step="1" value={form.delaiMaxJours}
                  onChange={(e) => maj('delaiMaxJours', e.target.value)} placeholder={t('Facultatif')} />
                <span>{t('jours')}</span>
              </span>
            ), { aide: t('Le bon est créé même si le compteur n’avance plus.') })}
          </>)}
        </div>
        {phrase(form, unite) && <p className="eq-mc-phrase"><Zap size={15} aria-hidden="true" /> {phrase(form, unite)}</p>}
      </>)}

      {section === 'bon' && (
        <div className="cf-grille">
          {champ('typeBon', t('Type du bon créé'), (
            <select id="mc-typeBon" value={form.typeBon} onChange={(e) => maj('typeBon', e.target.value)}>
              {TYPES_BON.map((x) => <option key={x.value} value={x.value}>{t(x.label)}</option>)}
            </select>
          ))}
          {champ('urgenceBon', t('Urgence du bon'), (
            <select id="mc-urgenceBon" value={form.urgenceBon} onChange={(e) => maj('urgenceBon', e.target.value)}>
              {URGENCES.map((x) => <option key={x.value} value={x.value}>{t(x.label)}</option>)}
            </select>
          ))}
          {form.mode === 'COMPTEUR' && champ('gammeId', t('Gamme du bon'), (
            <select id="mc-gammeId" value={form.gammeId} onChange={(e) => maj('gammeId', e.target.value)}>
              <option value="">{t('— Aucune —')}</option>
              {gammes.map((g) => <option key={g.id} value={g.id}>{`${g.code} · ${g.libelle}`}</option>)}
            </select>
          ), { aide: t('Ses tâches sont reprises dans le bon.'), pleine: true })}
          <div className="cf-champ cf-champ--pleine">
            <label className="cf-case">
              <input type="checkbox" checked={form.actif !== false} onChange={(e) => maj('actif', e.target.checked)} />
              <span>{t('Règle active (vérifiée automatiquement)')}</span>
            </label>
          </div>
        </div>
      )}
    </form>
  );

  // assistant par étapes, comme la réclamation : on ne passe à l'étape suivante que si celle-ci est complète
  const suivant = () => {
    const trouvees = Object.fromEntries(Object.entries(verifier(form)).filter(([nom]) => (SECTION_DU_CHAMP[nom] || 'regle') === section));
    if (Object.keys(trouvees).length) {
      setErreurs((x) => ({ ...x, ...trouvees }));
      setErreur(t('Corrigez les champs signalés.'));
      return;
    }
    setErreur('');
    const i = Math.min(indexSection + 1, SECTIONS_FORM.length - 1);
    setEtapeMax((m) => Math.max(m, i));
    setSection(SECTIONS_FORM[i].cle);
  };
  const precedent = () => { setErreur(''); setSection(SECTIONS_FORM[Math.max(0, indexSection - 1)].cle); };
  const creation = !form?.id;
  const derniere = indexSection === SECTIONS_FORM.length - 1;

  const sectionsModale = SECTIONS_FORM.map((x, i) => ({
    ...x, label: t(x.label),
    erreur: Object.entries(erreurs).some(([nom, m]) => m && (SECTION_DU_CHAMP[nom] || 'regle') === x.cle),
    accessible: !creation || i <= etapeMax,
    fait: i < etapeMax && i !== indexSection,
  }));

  const fenetre = (
    <Modale
      ouvert={Boolean(form)}
      onFermer={fermerFormulaire}
      fermerSurFond={false}
      icone={Gauge}
      surtitre={t('Maintenance conditionnelle')}
      titre={form?.id ? t('Modifier la règle') : t('Nouvelle règle')}
      taille="lg"
      className="eq-mc-modale"
      etapes
      sections={sectionsModale}
      sectionActive={section}
      onSection={(cle) => { setErreur(''); setSection(cle); }}
      infoPied={t('Étape {n} / {total}', { n: indexSection + 1, total: SECTIONS_FORM.length })}
      pied={(
        <>
          <button type="button" className="cm-btn cm-btn--lien" onClick={fermerFormulaire} disabled={envoi}>{t('Annuler')}</button>
          {indexSection > 0 && (
            <button type="button" className="cm-btn" onClick={precedent} disabled={envoi}>
              <ArrowLeft size={16} /> {t('Précédent')}
            </button>
          )}
          {!derniere && (
            <button type="button" className={`cm-btn ${creation ? 'cm-btn--principal' : ''}`} onClick={suivant} disabled={envoi}>
              {t('Suivant')} <ArrowRight size={16} />
            </button>
          )}
          {(derniere || !creation) && (
            <button type="submit" form="mc-formulaire" className="cm-btn cm-btn--principal" disabled={envoi || sansSonde}
              title={sansSonde ? t('Ajoutez d’abord une sonde de mesure à cet équipement.') : undefined}>
              {envoi ? <Loader2 size={16} className="cf-tourne" /> : <Save size={16} />} {creation ? t('Créer la règle') : t('Enregistrer')}
            </button>
          )}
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
          <button type="button" className="eq-lien" onClick={() => evaluer(r)}>
            {demandeAValider ? t('Créer la demande maintenant') : t('Créer le bon maintenant')}
          </button>
        )}
        {res.bonId && (
          <button type="button" className="eq-lien" onClick={() => navigate(`/bons-maintenance?id=${res.bonId}`)}>
            {t('Ouvrir le bon n° {n}', { n: res.bonNum })}
          </button>
        )}
      </div>
    );
  };

  const jauge = (cle, icone, titre, p, texte) => {
    const Icone = icone;
    const pct = Math.min(100, Math.round((p || 0) * 100));
    return (
      <div key={cle} className={`eq-mc-jauge eq-mc-jauge--${niveau(p)}`}>
        <span className="eq-mc-jauge__titre"><Icone size={13} aria-hidden="true" /> {titre}</span>
        <span className="eq-mc-jauge__piste" role="img" aria-label={t('{p} % de l’intervalle', { p: pct })}>
          <span style={{ width: `${pct}%` }} />
        </span>
        <span className="eq-mc-jauge__txt" dir="auto">{texte}</span>
      </div>
    );
  };

  const echeances = (r) => {
    const items = [];
    if (r.dateEstimee) items.push({ cle: 'estimee', date: r.dateEstimee, label: t('au rythme actuel') });
    if (r.echeanceCalendrier) items.push({ cle: 'calendrier', date: r.echeanceCalendrier, label: t('délai maximum') });
    if (!items.length) {
      return r.mode === 'COMPTEUR'
        ? <p className="eq-mc-echeance eq-mc-echeance--vide">{t('Date estimée : disponible après un jour de mesures.')}</p>
        : null;
    }
    const premiere = items.reduce((a, b) => (new Date(b.date) < new Date(a.date) ? b : a));
    return (
      <p className="eq-mc-echeance">
        <CalendarClock size={14} aria-hidden="true" />
        <span>{t('Prochaine échéance')}</span>
        {items.map((x) => (
          <span key={x.cle} className={x === premiere ? 'eq-mc-echeance__date is-premiere' : 'eq-mc-echeance__date'}>
            <strong>{dateJour(x.date)}</strong> <small>{x.label}</small>
          </span>
        ))}
      </p>
    );
  };

  const liste = (
    <ul className="eq-lia-liste eq-mc-liste">
      {regles.map((r) => {
        const e = ETATS_REGLE[r.dernierEtat] || ETAT_INCONNU;
        const mode = MODES.find((m) => m.value === r.mode);
        const IconeMode = mode?.icone || Gauge;
        const compteur = r.mode === 'COMPTEUR';
        const ecart = r.derniereValeur != null && r.valeurReference != null ? Math.max(0, r.derniereValeur - r.valeurReference) : null;
        const reste = ecart != null && r.seuil != null ? Math.max(0, r.seuil - ecart) : null;
        const joursEcoules = r.progressionTemps != null && r.delaiMaxJours ? Math.min(r.delaiMaxJours, Math.round(r.progressionTemps * r.delaiMaxJours)) : null;
        const voirMessage = r.dernierMessage && (!compteur || ETATS_A_EXPLIQUER.includes(r.dernierEtat));
        return (
          <li key={r.id} className={`eq-mc-carte eq-ton--${e.ton}`}>
            <div className="eq-mc-carte__tete">
              <span className="eq-mc-carte__icone" title={t(mode?.label || r.mode)}><IconeMode size={16} aria-hidden="true" /></span>
              <span className="eq-mc-carte__titre">
                <strong>{r.libelle}</strong>
                <small>{[t(mode?.label || r.mode), r.liaisonLibelle || r.liaisonType].filter(Boolean).join(' · ')}</small>
              </span>
              <Pastille ton={e.ton}>{t(e.label)}</Pastille>
            </div>
            <p className="eq-mc-carte__regle" dir="auto">{r.resume}</p>

            {compteur && r.actif !== false && (r.progressionCompteur != null || joursEcoules != null) && (
              <div className="eq-mc-jauges">
                {r.progressionCompteur != null && jauge('compteur', Timer, t('Compteur'), r.progressionCompteur,
                  `${fmt(ecart, 1)} / ${fmt(r.seuil)} ${r.unite || ''} · ${t('reste {n}', { n: `${fmt(reste, 1)} ${r.unite || ''}`.trim() })}`)}
                {joursEcoules != null && jauge('calendrier', CalendarClock, t('Calendrier'), r.progressionTemps,
                  `${joursEcoules} / ${r.delaiMaxJours} ${t('jours')} · ${t('reste {n}', { n: `${r.delaiMaxJours - joursEcoules} ${t('jours')}` })}`)}
              </div>
            )}
            {compteur && r.actif !== false && !r.bonEnCoursId && !r.demandeEnCoursId && echeances(r)}

            {voirMessage && <p className="eq-mc-carte__message" dir="auto">{r.dernierMessage}</p>}
            {r.bonEnCoursId && (
              <button type="button" className="eq-lien eq-mc-bon" onClick={() => navigate(`/bons-maintenance?id=${r.bonEnCoursId}`)}>
                {t('Ouvrir le bon n° {n}', { n: r.bonEnCoursNum })}
              </button>
            )}
            {r.demandeEnCoursId && (
              <button type="button" className="eq-lien eq-mc-bon" onClick={() => navigate(`/reclamations?id=${r.demandeEnCoursId}`)}>
                {t('Valider la réclamation n° {n}', { n: r.demandeEnCoursNum })}
              </button>
            )}
            {resultatTest(r)}
            <div className="eq-mc-carte__pied">
              <span className="eq-mc-carte__mesure">
                {r.derniereEvaluation && (r.derniereValeur != null
                  ? t('Dernière mesure : {v} · {d}', { v: `${fmt(r.derniereValeur, 1)} ${r.unite || ''}`.trim(), d: dateHeure(r.derniereEvaluation) })
                  : t('Vérifiée le {d}', { d: dateHeure(r.derniereEvaluation) }))}
              </span>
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
            </div>
          </li>
        );
      })}
    </ul>
  );

  // sans sonde de mesure, la maintenance conditionnelle n'a pas de sens : le bloc n'est pas affiché
  // (sauf s'il reste d'anciennes règles, pour pouvoir les voir et les supprimer)
  if (!chargement && sondes.length === 0 && regles.length === 0) return null;

  return (
    <Bloc
      titre={t('Maintenance conditionnelle')}
      icone={Gauge}
      action={!chargement && (
        // <button type="button" className="eq-lien" onClick={() => ouvrir(null)}>
        //   <Plus size={15} /> {t('Ajouter')}
        // </button>
        <button type="button" className="eqa-btn eqa-btn--plein" onClick={() => ouvrir(null)}>
          <Plus size={16} /> {t('Ajouter')}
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
            <History size={14} /> {t('Bons et demandes créés par ces règles ({n})', { n: historique.length })}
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
                      {d.reclamationId && (
                        <button type="button" className="eq-lien" onClick={() => navigate(`/reclamations?id=${d.reclamationId}`)}>
                          {t('Réclamation n° {n}', { n: d.reclamationNum })}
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

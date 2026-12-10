import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cable, Check, EyeOff, Loader2, RefreshCw, TriangleAlert } from 'lucide-react';
import identiteAppareilService from '../../../services/identiteAppareilService';
import ChampEquipement from '../../ui/ChampEquipement/ChampEquipement';
import { Badge } from '../../commun/TableauBord';
import { ilYa } from '../../ui/Veille/Veille';
import { t } from '../../../i18n';
import { Panneau, Vide } from './Supervision';
import { SOURCES_IDENTITE, detailsAppareil, nomAppareil } from './identiteAppareil';

/** Appareils dont l'agent a relevé l'identité (USB, Modbus, SNMP) : à rattacher à un équipement et valider. */
export default function AppareilsDetectes({ rafraichir, ouvert, onBasculer }) {
  const navigate = useNavigate();
  const [liste, setListe] = useState(null);
  const [nbValides, setNbValides] = useState(0);
  const [indisponible, setIndisponible] = useState(false);
  const [choix, setChoix] = useState({});
  const [envoi, setEnvoi] = useState(null);
  const [erreur, setErreur] = useState('');
  const [minutes, setMinutes] = useState(null);
  const [surveillance, setSurveillance] = useState(null); // { nom, faits } : actions faites à la validation
  const [recherche, setRecherche] = useState(null); // { attente } puis { info }
  const minuterie = useRef(null);

  const charger = useCallback(() => {
    identiteAppareilService.liste({ statut: 'A_VALIDER' })
      .then((l) => { setListe(l); setIndisponible(false); })
      .catch(() => { setListe([]); setIndisponible(true); });
    identiteAppareilService.liste({ statut: 'VALIDEE' }).then((l) => setNbValides(l.length)).catch(() => setNbValides(0));
  }, []);
  useEffect(() => { charger(); }, [charger, rafraichir]);
  useEffect(() => {
    identiteAppareilService.reglageRecherche().then((r) => setMinutes(r?.minutes ?? 5)).catch(() => setMinutes(null));
    return () => clearTimeout(minuterie.current);
  }, []);

  const changerIntervalle = async (m) => {
    const avant = minutes;
    setMinutes(m);
    try { await identiteAppareilService.modifierIntervalle(m); } catch { setMinutes(avant); setErreur(t('Intervalle non enregistré.')); }
  };
  // les agents reçoivent la demande à leur prochain signal (chaque minute) : la liste est relue après 75 s
  const rechercher = async () => {
    setErreur('');
    try {
      const r = await identiteAppareilService.rechercherMaintenant();
      if (!r?.agents) { setRecherche({ info: t('Aucun agent en ligne : la recherche n’a pas pu être lancée.') }); return; }
      setRecherche({ attente: true, info: t('Recherche lancée sur {n} agent(s) en ligne : résultat dans une minute environ.', { n: r.agents }) });
      clearTimeout(minuterie.current);
      minuterie.current = setTimeout(() => { charger(); setRecherche({ info: t('Liste mise à jour.') }); }, 75000);
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Recherche impossible.'));
    }
  };

  const agir = async (i, action) => {
    setEnvoi(i.id);
    setErreur('');
    try {
      if (action === 'valider') {
        const r = await identiteAppareilService.valider(i.id, choix[i.id] || i.lotArticleImmobilistationId);
        setSurveillance(r?.surveillance?.length ? { nom: nomAppareil(i), faits: r.surveillance } : null);
      }
      else await identiteAppareilService.ignorer(i.id);
      charger();
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Action impossible.'));
    } finally {
      setEnvoi(null);
    }
  };

  if (!liste) return null;

  return (
    <Panneau className="sv-l12" titre={t('Appareils détectés')} ouvert={ouvert} onBasculer={onBasculer}
      aide={t('Identité relevée automatiquement par les agents : câbles et appareils USB, identification Modbus (fonction 43), description SNMP des appareils réseau. Rattachez chaque appareil à son équipement puis validez.')}
      meta={liste.length ? t('{n} à valider', { n: liste.length }) : t('{n} validé(s)', { n: nbValides })} corpsClass="sv-sans-marge"
      action={(
        <div className="sv-recherche">
          {minutes != null && (
            <label className="sv-recherche__intervalle" title={t('Les agents relisent tout seuls leurs appareils USB à cet intervalle.')}>
              <span>{t('Recherche auto')}</span>
              <select value={minutes} onChange={(e) => changerIntervalle(Number(e.target.value))} aria-label={t('Intervalle de la recherche automatique')}>
                {[...new Set([1, 2, 5, 10, 15, 30, 60, 120, 240, 720, 1440, minutes])].sort((a, b) => a - b).map((m) => (
                  <option key={m} value={m}>{m < 60 ? t('toutes les {n} min', { n: m }) : t('toutes les {n} h', { n: m / 60 })}</option>
                ))}
              </select>
            </label>
          )}
          <button type="button" className="rv2-btn" onClick={rechercher} disabled={recherche?.attente}
            title={t('Les agents en ligne relisent tout de suite leurs appareils USB, réseau (SNMP) et Modbus.')}>
            {recherche?.attente ? <Loader2 size={14} className="sv-tourne" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />}
            {t('Rechercher maintenant')}
          </button>
        </div>
      )}>
      {recherche?.info && <p className="sv-recherche__info" role="status">{recherche.info}</p>}
      {surveillance && (
        <div className="sv-surveillance" role="status">
          <strong>{t('{n} validé — surveillance lancée :', { n: surveillance.nom })}</strong>
          <ul>{surveillance.faits.map((s) => <li key={s}>{s}</li>)}</ul>
          <button type="button" className="sv-agents__lien" onClick={() => setSurveillance(null)}>{t('Fermer')}</button>
        </div>
      )}
      {liste.length === 0 && (
        <Vide>
          {indisponible
            ? t('Liste indisponible : redémarrez le backend GMAO.')
            : t('Aucun nouvel appareil à valider. Les agents (version 0.0.3 ou plus) relèvent tout seuls l’identité des appareils USB, Modbus et réseau (SNMP).')}
        </Vide>
      )}
      <ul className="sv-identites">
        {liste.map((i) => {
          const src = SOURCES_IDENTITE[i.source] || SOURCES_IDENTITE.USB;
          const Ic = src.icone;
          const equipement = choix[i.id] || i.lotArticleImmobilistationId;
          return (
            <li key={i.id}>
              <span className="sv-identites__icone" data-ton={src.ton}><Ic size={16} aria-hidden="true" /></span>
              <div className="sv-identites__corps">
                <div className="sv-identites__tete">
                  <strong>{nomAppareil(i)}</strong>
                  <Badge ton={src.ton}>{t(src.label)}</Badge>
                  {i.precedent && <Badge ton="ambre">{t('A changé')}</Badge>}
                  <span className="sv-discret">{ilYa(i.derniereDetection)}</span>
                </div>
                <span className="sv-identites__details">{detailsAppareil(i)}</span>
                {i.precedent && (
                  <span className="sv-identites__ecart">
                    <TriangleAlert size={13} aria-hidden="true" />
                    {t('Avant : {a}', { a: [i.precedent.fabricant, i.precedent.modele, i.precedent.numeroSerie && t('n° {s}', { s: i.precedent.numeroSerie })].filter(Boolean).join(' ') || '—' })}
                  </span>
                )}
                {i.ecartFiche && (
                  <span className="sv-identites__ecart">
                    <TriangleAlert size={13} aria-hidden="true" />
                    {t('Différent de la fiche : {f}', { f: [i.ficheMarque, i.ficheModele].filter(Boolean).join(' ') })}
                  </span>
                )}
              </div>
              <div className="sv-identites__equipement">
                {i.lotArticleImmobilistationId && !choix[i.id] ? (
                  <button type="button" className="sv-identites__lien" onClick={() => navigate(`/equipement/${i.lotArticleImmobilistationId}?onglet=supervision`)}>
                    {i.equipementNom || t('Équipement n° {n}', { n: i.lotArticleImmobilistationId })}
                  </button>
                ) : (
                  <ChampEquipement value={choix[i.id] || ''} placeholder={t('Rattacher à…')}
                    onEquipementChoisi={(e) => setChoix((c) => ({ ...c, [i.id]: Number(e.id) }))} />
                )}
              </div>
              <div className="sv-identites__actions">
                {i.source === 'USB' && i.port && equipement && (
                  <button type="button" className="rv2-btn" title={t('Créer la liaison avec ce port sur la fiche de l’équipement')}
                    onClick={() => navigate(`/equipement/${equipement}?onglet=supervision&liaisonPort=${encodeURIComponent(i.port || '')}&liaisonAgent=${encodeURIComponent(i.agentNom)}`)}>
                    <Cable size={14} aria-hidden="true" /> {t('Créer la liaison')}
                  </button>
                )}
                <button type="button" className="rv2-btn sv-identites__valider" disabled={!equipement || envoi === i.id}
                  title={equipement ? t('Valider et rattacher à cet équipement') : t('Choisissez d’abord l’équipement')}
                  onClick={() => agir(i, 'valider')}>
                  <Check size={14} aria-hidden="true" /> {t('Valider')}
                </button>
                <button type="button" className="rv2-btn" disabled={envoi === i.id} onClick={() => agir(i, 'ignorer')}>
                  <EyeOff size={14} aria-hidden="true" /> {t('Ignorer')}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {erreur && <p className="tb-message tb-message--erreur">{erreur}</p>}
    </Panneau>
  );
}

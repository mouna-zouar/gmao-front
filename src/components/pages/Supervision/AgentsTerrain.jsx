import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Loader2, Plus, RefreshCw, Search, ServerCog, X } from 'lucide-react';
import { t, locale } from '../../../i18n';
import { ilYa } from '../../ui/Veille/Veille';
import { Badge } from '../../commun/TableauBord';
import identiteAppareilService from '../../../services/identiteAppareilService';
import { Panneau, Vide } from './Supervision';
import { SOURCES_IDENTITE, nomAppareil } from './identiteAppareil';

const TON_ETAT = { EN_LIGNE: 'vert', ATTENDU: 'gris' };
const FILTRES_ETAT = [
  { cle: 'tous', label: 'Tous' },
  { cle: 'EN_LIGNE', label: 'En ligne' },
  { cle: 'ARRETE', label: 'Arrêtés' },
  { cle: 'ATTENDU', label: 'À installer' },
];
const sansAccent = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const STATUTS_VUS = { A_VALIDER: { label: 'À valider', ton: 'ambre' }, VALIDEE: { label: 'Validé', ton: 'vert' } };

/** Liste des agents de terrain (déplacée de la Supervision vers Paramétrages › Connexion des équipements),
 *  avec, sous chaque agent, les appareils qu'il a détectés (à valider et validés) et un bouton « Rechercher ». */
export default function AgentsTerrain({ agents, className = 'sv-l12', onAjouter, onAnnulerInvitation, ouvert, onBasculer }) {
  const navigate = useNavigate();
  const liste = agents || [];
  const [identites, setIdentites] = useState([]);
  const [deplies, setDeplies] = useState(() => new Set());
  const [recherches, setRecherches] = useState({}); // id agent → { attente, message, erreur }
  const minuteries = useRef({});
  const [recherche, setRecherche] = useState('');
  const [filtreEtat, setFiltreEtat] = useState('tous');

  const chargerIdentites = useCallback(() => {
    identiteAppareilService.liste().then((l) => setIdentites((l || []).filter((i) => STATUTS_VUS[i.statut]))).catch(() => {});
  }, []);
  useEffect(() => {
    chargerIdentites();
    const m = minuteries.current;
    return () => Object.values(m).forEach(clearTimeout);
  }, [chargerIdentites]);
  // la liste des agents est relue chaque minute par la page : on relit aussi leurs appareils
  useEffect(() => { chargerIdentites(); }, [agents, chargerIdentites]);

  const appareilsDe = (a) => identites.filter((i) => String(i.agentNom || '').toLowerCase() === String(a.nom || '').toLowerCase());
  // filtre : état choisi, puis texte cherché dans le nom, le PC, l'adresse et les appareils détectés
  const etatDe = (a) => (a.etat === 'EN_LIGNE' || a.etat === 'ATTENDU' ? a.etat : 'ARRETE');
  const q = sansAccent(recherche.trim());
  const visibles = liste.filter((a) => (filtreEtat === 'tous' || etatDe(a) === filtreEtat)
    && (!q || sansAccent([a.nom, a.hote, a.adresse, ...appareilsDe(a).map((i) => `${nomAppareil(i)} ${i.numeroSerie || ''}`)].join(' ')).includes(q)));
  const compte = (cle) => (cle === 'tous' ? liste.length : liste.filter((a) => etatDe(a) === cle).length);
  const basculer = (id) => setDeplies((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  // l'agent reçoit la demande à son prochain signal (chaque minute) : ses appareils sont relus après 75 s
  const rechercher = async (a) => {
    setRecherches((r) => ({ ...r, [a.id]: { attente: true, message: t('Recherche demandée : résultat dans une minute environ.') } }));
    try {
      await identiteAppareilService.rechercherSurAgent(a.id);
      clearTimeout(minuteries.current[a.id]);
      minuteries.current[a.id] = setTimeout(() => {
        chargerIdentites();
        setDeplies((s) => new Set(s).add(a.id));
        setRecherches((r) => ({ ...r, [a.id]: { message: t('Appareils mis à jour.') } }));
      }, 75000);
    } catch (e) {
      setRecherches((r) => ({ ...r, [a.id]: { erreur: true, message: e?.response?.data?.message || t('Recherche impossible.') } }));
    }
  };

  return (
    <Panneau className={className} titre={t('Agents de terrain')}
      ouvert={ouvert} onBasculer={onBasculer} actionToujours
      meta={ouvert === false ? t('{n} agent(s) · {e} en ligne', { n: liste.length, e: liste.filter((a) => a.etat === 'EN_LIGNE').length }) : null}
      aide={t('Programmes installés sur les PC d’atelier : ils testent les équipements et envoient un signal chaque minute.')}
      action={onAjouter && (
        <button type="button" className="rv2-btn sv-agents__ajout" onClick={onAjouter} title={t('Ajouter un agent')} aria-label={t('Ajouter un agent')}>
          <Plus size={14} aria-hidden="true" /> {t('Ajouter')}
        </button>
      )}>
      {liste.length > 0 && (
        <div className="sv-agents__outils">
          <label className="sv-agents__recherche">
            <Search size={14} aria-hidden="true" />
            <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)}
              placeholder={t('Rechercher un agent, un PC, une adresse ou un appareil…')} aria-label={t('Rechercher un agent')} />
            {recherche && (
              <button type="button" onClick={() => setRecherche('')} aria-label={t('Effacer la recherche')} title={t('Effacer la recherche')}>
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </label>
          <div className="sv-agents__etats" role="group" aria-label={t('Filtrer par état')}>
            {FILTRES_ETAT.map((f) => (
              <button key={f.cle} type="button" className={`sv-agents__etat ${filtreEtat === f.cle ? 'is-actif' : ''}`}
                aria-pressed={filtreEtat === f.cle} onClick={() => setFiltreEtat(f.cle)}>
                {t(f.label)} <b>{compte(f.cle)}</b>
              </button>
            ))}
          </div>
          {(q || filtreEtat !== 'tous') && <span className="sv-agents__trouves">{t('{n} agent(s) trouvé(s)', { n: visibles.length })}</span>}
        </div>
      )}
      {liste.length > 0 && visibles.length === 0 && <Vide>{t('Aucun agent ne correspond à cette recherche.')}</Vide>}
      {liste.length ? (
        <ul className="sv-agents">
          {visibles.map((a) => {
            const enLigne = a.etat === 'EN_LIGNE';
            const attendu = a.etat === 'ATTENDU';
            const appareils = appareilsDe(a);
            const nbAValider = appareils.filter((i) => i.statut === 'A_VALIDER').length;
            const deplie = deplies.has(a.id);
            const r = recherches[a.id];
            return (
              <li key={a.id} className={`sv-agents__ligne sv-agents__ligne--${enLigne ? 'ok' : attendu ? 'attente' : 'ko'}`}>
                <ServerCog size={16} className={enLigne ? 'sv-ok' : attendu ? 'sv-neutre' : 'sv-ko'} aria-hidden="true" />
                <div>
                  <strong>{a.nom}</strong>
                  {attendu ? (
                    <span>
                      {a.invitationExpireLe
                        ? t('Code valable jusqu’au {d}', { d: new Date(a.invitationExpireLe).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) })
                        : t('Code utilisé ou expiré · en attente du premier signal')}
                      {onAnnulerInvitation && (<>
                        {' · '}
                        <button type="button" className="sv-agents__lien" onClick={() => onAnnulerInvitation(a)}>{t('Annuler')}</button>
                      </>)}
                    </span>
                  ) : (<>
                    <span>{[a.hote, a.adresse].filter(Boolean).join(' · ')}</span>
                    <span>{t('{n} équipement(s) testé(s)', { n: a.equipementsSurveilles ?? 0 })} · {t('signal {d}', { d: ilYa(a.derniereActivite) || '—' })}</span>
                    <span className="sv-agents__appareils-ligne">
                      <button type="button" className="sv-agents__lien sv-agents__deplier" onClick={() => basculer(a.id)} aria-expanded={deplie}
                        disabled={appareils.length === 0}>
                        {appareils.length > 0 && (deplie ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />)}
                        {appareils.length === 0
                          ? t('Aucun appareil détecté')
                          : t('{n} appareil(s) détecté(s) · {v} à valider · {o} validé(s)', { n: appareils.length, v: nbAValider, o: appareils.length - nbAValider })}
                      </button>
                      {r?.message && <small className={r.erreur ? 'sv-agents__msg sv-agents__msg--ko' : 'sv-agents__msg'}>{r.message}</small>}
                    </span>
                    {deplie && appareils.length > 0 && (
                      <ul className="sv-agents__appareils">
                        {appareils.map((i) => {
                          const src = SOURCES_IDENTITE[i.source] || SOURCES_IDENTITE.USB;
                          const Ic = src.icone;
                          const st = STATUTS_VUS[i.statut];
                          return (
                            <li key={i.id}>
                              <Ic size={13} aria-hidden="true" />
                              <span className="sv-agents__appareil-nom">{nomAppareil(i)}</span>
                              <Badge ton={src.ton}>{t(src.label)}</Badge>
                              <Badge ton={st.ton}>{t(st.label)}</Badge>
                              {i.lotArticleImmobilistationId && (
                                <button type="button" className="sv-agents__lien" onClick={() => navigate(`/equipement/${i.lotArticleImmobilistationId}?onglet=supervision`)}>
                                  {i.equipementNom || t('Équipement n° {n}', { n: i.lotArticleImmobilistationId })}
                                </button>
                              )}
                              <small>{ilYa(i.derniereDetection)}</small>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </>)}
                </div>
                <div className="sv-agents__droite">
                  {enLigne && (
                    <button type="button" className="rv2-btn sv-agents__rechercher" onClick={() => rechercher(a)} disabled={r?.attente}
                      title={t('Cet agent relit tout de suite ses appareils USB, réseau (SNMP) et Modbus.')}>
                      {r?.attente ? <Loader2 size={13} className="sv-tourne" aria-hidden="true" /> : <RefreshCw size={13} aria-hidden="true" />}
                      {t('Rechercher')}
                    </button>
                  )}
                  <Badge ton={TON_ETAT[a.etat] || 'rouge'}>{attendu ? t('À installer') : enLigne ? t('En ligne') : t('Arrêté')}</Badge>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <Vide>{t('Aucun agent pour l’instant : « Ajouter un agent » donne le code à saisir dans l’installateur.')}</Vide>}
    </Panneau>
  );
}

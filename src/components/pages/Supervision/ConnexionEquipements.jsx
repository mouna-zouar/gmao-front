import { useCallback, useEffect, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import modeleAppareilService from '../../../services/modeleAppareilService';
import { lireRequete } from '../../../store/referentiels';
import { t } from '../../../i18n';
import AgentsTerrain from './AgentsTerrain';
import AppareilsDetectes from './AppareilsDetectes';
import InviterAgent from './InviterAgent';
import './Supervision.css';
import '../TableauDeBord/TableauDeBord.css';

/**
 * Supervision › onglet « Agents et appareils » : agents de terrain et appareils détectés.
 * L'onglet « En direct » garde l'état en temps réel et les alertes.
 */
export default function ConnexionEquipements() {
  const [agents, setAgents] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [majLe, setMajLe] = useState(null);
  const [invitation, setInvitation] = useState(false);
  const [agentsOuverts, setAgentsOuverts] = useState(true);
  const [appareilsOuverts, setAppareilsOuverts] = useState(true);

  const lire = (forcer) => lireRequete('supervision', { heures: 24 }, { forcer }).then((d) => {
    setAgents(d?.agents || []);
    setErreur(null);
    setMajLe(Date.now());
  }).catch((e) => setErreur(e?.response?.data?.message || t('Impossible de charger les agents.')));
  const charger = useCallback((forcer = false) => lire(forcer), []);
  useEffect(() => {
    let actif = true;
    lireRequete('supervision', { heures: 24 }).then((d) => {
      if (!actif) return;
      setAgents(d?.agents || []);
      setMajLe(Date.now());
    }).catch((e) => { if (actif) setErreur(e?.response?.data?.message || t('Impossible de charger les agents.')); });
    return () => { actif = false; };
  }, []);
  useEffect(() => {
    const minuterie = setInterval(() => { if (!document.hidden) charger(true); }, 60 * 1000);
    return () => clearInterval(minuterie);
  }, [charger]);

  const annulerInvitation = useCallback(async (a) => {
    try { await modeleAppareilService.annulerInvitation(a.id); } catch { /* déjà annulée */ }
    charger(true);
  }, [charger]);

  return (
    <div className="tb-container sv-page sv-v2 tbd-neo sv-neo">
      {erreur && <p className="sv-erreur" role="alert">{erreur}</p>}
      <div className="sv-grille-panneaux">
        {agents == null ? (
          <div className="sv-l12 sv-chargement"><LoaderCircle size={18} className="sv-tourne" aria-hidden="true" /> {t('Chargement…')}</div>
        ) : (
          <AgentsTerrain agents={agents} onAjouter={() => setInvitation(true)} onAnnulerInvitation={annulerInvitation}
            ouvert={agentsOuverts} onBasculer={() => setAgentsOuverts((v) => !v)} />
        )}
        <AppareilsDetectes rafraichir={majLe} ouvert={appareilsOuverts} onBasculer={() => setAppareilsOuverts((v) => !v)} />
      </div>
      {invitation && <InviterAgent ouvert onFermer={() => setInvitation(false)} onInvite={() => charger(true)} />}
    </div>
  );
}
